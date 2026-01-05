
import { createClient } from '@supabase/supabase-js';
import { fetchYahooData } from '../services/yahooService';
import { fetchBinanceData } from '../services/binanceService';
import { calculateIndicators, analyzeMarket, INITIAL_ASSETS, DEFAULT_STRATEGY } from '../services/marketEngine';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.VITE_SUPABASE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error("❌ Variables Supabase manquantes.");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function performScan() {
  const activeAssets = INITIAL_ASSETS.filter(a => a.active);
  console.log(`[${new Date().toLocaleTimeString()}] Début du scan sur ${activeAssets.length} actifs...`);

  for (const asset of activeAssets) {
    try {
      const data = asset.type === 'CRYPTO' 
        ? await fetchBinanceData(asset.symbol) 
        : await fetchYahooData(asset.symbol);

      if (!data) continue;

      const ind = calculateIndicators(data.history, data.highs, data.lows, data.opens, data.volumes, DEFAULT_STRATEGY, asset.symbol);
      if (!ind) continue;

      const { data: existing } = await supabase.from('signals').select('*').eq('asset', asset.symbol).single();

      if (existing) {
        const sig = existing.content;
        const currentPrice = data.price;
        const isBuy = sig.type === 'LONG';
        const exitPrice = sig.indicators.chandelierExit;

        if ((isBuy && currentPrice <= exitPrice) || (!isBuy && currentPrice >= exitPrice)) {
          console.log(`🚩 FERMETURE : ${asset.symbol} à ${currentPrice}`);
          const pnl = (isBuy ? (currentPrice - sig.priceAtSignal) : (sig.priceAtSignal - currentPrice)) / Math.abs(sig.priceAtSignal - sig.tradeSetup.stopLoss);
          const closedSignal = { ...sig, status: pnl > 0 ? 'WIN' : 'LOSS', closePrice: currentPrice, closedAt: Date.now(), pnl: pnl - 0.05 };
          
          await supabase.from('signals').delete().eq('id', existing.id);
          await supabase.from('history').insert({ id: existing.id, asset: asset.symbol, pnl: closedSignal.pnl, content: closedSignal });
        }
      } else {
        const { signal: result } = analyzeMarket(asset.symbol, data.price, ind, DEFAULT_STRATEGY);
        if (result) {
          console.log(`🎯 SIGNAL DETECTE : ${asset.symbol} ${result.type}`);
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
      // On ignore silencieusement les erreurs réseaux temporaires pour ne pas stopper la boucle
    }
  }

  // Mise à jour du "Heartbeat" (Battement de coeur)
  await supabase.from('scan_logs').upsert({
    id: 'LATEST_HEARTBEAT',
    timestamp: Date.now(),
    asset: 'GITHUB_BOT',
    timeframe: '1m_loop',
    status: 'SUCCESS',
    message: `Bot actif. Scan effectué à ${new Date().toLocaleTimeString()}`
  });
}

async function runLoop() {
  const startTime = Date.now();
  const MAX_DURATION = 9 * 60 * 1000; // 9 minutes maximum pour éviter de chevaucher le prochain job GitHub

  console.log("🚀 Lancement de la boucle infinie (9 minutes)...");

  while (Date.now() - startTime < MAX_DURATION) {
    const cycleStart = Date.now();
    await performScan();
    
    const elapsed = Date.now() - cycleStart;
    const waitTime = Math.max(0, 60000 - elapsed); // Attendre pour compléter 1 minute exacte
    
    if (waitTime > 0) {
      console.log(`😴 Sommeil de ${Math.round(waitTime/1000)}s avant prochain passage...`);
      await delay(waitTime);
    }
  }

  console.log("🏁 Fin de la session de 9 minutes. Passage de relais au prochain job GitHub.");
}

runLoop();
