
import { createClient } from '@supabase/supabase-js';
import { fetchYahooData } from '../services/yahooService.js';
import { fetchBinanceData } from '../services/binanceService.js';
import { calculateIndicators, analyzeMarket, INITIAL_ASSETS, DEFAULT_STRATEGY } from '../services/marketEngine.js';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.VITE_SUPABASE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error("❌ Variables Supabase manquantes dans GitHub Secrets.");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function performScan() {
  const activeAssets = INITIAL_ASSETS.filter(a => a.active);
  const total = activeAssets.length;
  console.log(`[PROD] Démarrage du cycle : ${total} actifs...`);

  let count = 0;
  for (const asset of activeAssets) {
    count++;
    try {
      const data = asset.type === 'CRYPTO' 
        ? await fetchBinanceData(asset.symbol) 
        : await fetchYahooData(asset.symbol);

      if (!data) continue;

      const ind = calculateIndicators(data.history, data.highs, data.lows, data.opens, data.volumes, DEFAULT_STRATEGY, asset.symbol);
      
      // 1. PUBLICATION DU SNAPSHOT (Affichage matrice)
      await supabase.from('market_snapshots').upsert({
        symbol: asset.symbol,
        price: data.price,
        indicators: ind,
        timestamp: Date.now()
      });

      // 2. PUBLICATION DU HEARTBEAT (Progression UI)
      const progress = Math.floor((count / total) * 100);
      await supabase.from('scan_logs').upsert({
        id: 'LATEST_HEARTBEAT',
        timestamp: Date.now(),
        asset: 'GITHUB_BOT',
        timeframe: `${progress}%`,
        status: 'SUCCESS',
        message: `Analyse en cours : ${asset.symbol}`
      });

      if (!ind) continue;

      // 3. GESTION DES SIGNAUX
      const { data: existingSigs } = await supabase.from('signals').select('*').eq('asset', asset.symbol);
      const existing = existingSigs?.[0];

      if (existing) {
        const sig = existing.content;
        const currentPrice = data.price;
        const isBuy = sig.type === 'LONG';
        const exitPrice = sig.indicators.chandelierExit;

        if ((isBuy && currentPrice <= exitPrice) || (!isBuy && currentPrice >= exitPrice)) {
          const pnl = (isBuy ? (currentPrice - sig.priceAtSignal) : (sig.priceAtSignal - currentPrice)) / Math.abs(sig.priceAtSignal - sig.tradeSetup.stopLoss);
          const closedSignal = { ...sig, status: pnl > 0 ? 'WIN' : 'LOSS', closePrice: currentPrice, closedAt: Date.now(), pnl: pnl - 0.05 };
          
          await supabase.from('signals').delete().eq('id', existing.id);
          await supabase.from('history').insert({ id: existing.id, asset: asset.symbol, pnl: closedSignal.pnl, content: closedSignal });
        }
      } else {
        const { signal: result } = analyzeMarket(asset.symbol, data.price, ind, DEFAULT_STRATEGY);
        if (result) {
          const newSignal = {
            id: Math.random().toString(36).substring(2) + Date.now().toString(36),
            asset: asset.symbol,
            type: result.type,
            timestamp: Date.now(),
            priceAtSignal: data.price,
            indicators: ind,
            tradeSetup: result.tradeSetup,
            status: 'OPEN',
            winProbability: result.winProbability,
            estimatedDuration: result.estimatedDuration,
            reasoning: result.reasoning,
            scoreBreakdown: result.scoreBreakdown
          };
          await supabase.from('signals').insert({ id: newSignal.id, asset: asset.symbol, timeframe: '15m', content: newSignal });
        }
      }
    } catch (e) {
      console.error(`[ERR] ${asset.symbol}:`, e.message);
    }
    // Petit délai pour éviter le spam API
    await delay(500);
  }
}

async function runLoop() {
  const startTime = Date.now();
  const MAX_DURATION = 9 * 60 * 1000; // Limite de 9 minutes par Action

  while (Date.now() - startTime < MAX_DURATION) {
    const cycleStart = Date.now();
    await performScan();
    const cycleTime = Date.now() - cycleStart;
    const waitTime = Math.max(0, 60000 - cycleTime); 
    console.log(`Cycle terminé en ${Math.round(cycleTime/1000)}s. Attente de ${Math.round(waitTime/1000)}s.`);
    await delay(waitTime);
  }
}

runLoop();
