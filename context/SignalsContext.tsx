
import React, { createContext, useContext, useEffect, useReducer, useRef } from 'react';
import { AssetConfig, MarketData, Signal, TimeFrame, AssetType, StrategyParams, SignalStatus, SignalType, EmailConfig, TechnicalIndicators } from '../types';
import { INITIAL_ASSETS, DEFAULT_STRATEGY, STRATEGIES } from '../services/marketEngine';
import { supabase, isConfigured as isSupabaseConfigured } from '../services/supabaseClient';

interface ScanLog {
  id: string;
  timestamp: number;
  asset: string;
  status: 'SUCCESS' | 'REJECTED' | 'ERROR';
  reason: string;
}

interface SignalsState {
  assets: AssetConfig[];
  marketData: Record<string, any>; 
  signals: Signal[];       
  history: Signal[];       
  mutedAssets: Record<string, number>; 
  isEngineRunning: boolean;
  isLoading: boolean;
  activeStrategy: StrategyParams;
  scanProgress: number; 
  lastScanTime: number;
  scanLogs: ScanLog[];
  botStatus: 'ACTIVE' | 'OFFLINE' | 'IDLE';
  emailConfig: EmailConfig;
}

type Action =
  | { type: 'SET_SIGNALS'; payload: Signal[] }
  | { type: 'SET_HISTORY'; payload: Signal[] }
  | { type: 'SET_BOT_STATUS'; payload: 'ACTIVE' | 'OFFLINE' | 'IDLE' }
  | { type: 'SET_LAST_SCAN'; payload: number }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'TOGGLE_ASSET'; payload: string }
  | { type: 'SET_ENGINE'; payload: boolean }
  | { type: 'SET_STRATEGY'; payload: StrategyParams }
  | { type: 'SET_SCAN_PROGRESS'; payload: number }
  | { type: 'ADD_SCAN_LOG'; payload: ScanLog }
  | { type: 'MUTE_ASSET'; payload: { symbol: string, expiry: number } }
  | { type: 'UPDATE_MARKET_DATA'; payload: { symbol: string, data: any } }
  | { type: 'UPDATE_EMAIL_CONFIG'; payload: EmailConfig }
  | { type: 'RESET_DEFAULTS' };

const signalsReducer = (state: SignalsState, action: Action): SignalsState => {
  switch (action.type) {
    case 'SET_SIGNALS': return { ...state, signals: action.payload };
    case 'SET_HISTORY': return { ...state, history: action.payload };
    case 'SET_BOT_STATUS': return { ...state, botStatus: action.payload };
    case 'SET_LAST_SCAN': return { ...state, lastScanTime: action.payload };
    case 'SET_LOADING': return { ...state, isLoading: action.payload };
    case 'SET_ENGINE': return { ...state, isEngineRunning: action.payload };
    case 'SET_SCAN_PROGRESS': return { ...state, scanProgress: action.payload };
    case 'SET_STRATEGY': return { ...state, activeStrategy: action.payload };
    case 'MUTE_ASSET': return { ...state, mutedAssets: { ...state.mutedAssets, [action.payload.symbol]: action.payload.expiry } };
    case 'ADD_SCAN_LOG': return { ...state, scanLogs: [action.payload, ...state.scanLogs].slice(0, 50) };
    case 'UPDATE_MARKET_DATA': return { ...state, marketData: { ...state.marketData, [action.payload.symbol]: action.payload.data } };
    case 'UPDATE_EMAIL_CONFIG': return { ...state, emailConfig: action.payload };
    case 'TOGGLE_ASSET': return { ...state, assets: state.assets.map(a => a.symbol === action.payload ? { ...a, active: !a.active } : a) };
    case 'RESET_DEFAULTS': return { ...state, assets: INITIAL_ASSETS, activeStrategy: DEFAULT_STRATEGY };
    default: return state;
  }
};

const SignalsContext = createContext<any>(null);

export const SignalsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(signalsReducer, {
    assets: INITIAL_ASSETS,
    marketData: {},
    signals: [],
    history: [],
    mutedAssets: {},
    isEngineRunning: true, // Le moniteur est toujours prêt en PROD
    isLoading: true,
    activeStrategy: DEFAULT_STRATEGY,
    scanProgress: 0,
    lastScanTime: 0,
    scanLogs: [],
    botStatus: 'IDLE',
    emailConfig: { enabled: false, serviceId: '', templateId: '', publicKey: '', targetEmail: '' }
  });

  const loadInitialData = async () => {
    if (!isSupabaseConfigured) return;
    try {
      // Chargement des signaux
      const { data: sigs } = await supabase.from('signals').select('*');
      if (sigs) dispatch({ type: 'SET_SIGNALS', payload: sigs.map(s => s.content) });

      // Chargement de l'historique récent
      const { data: hist } = await supabase.from('history').select('*').limit(20).order('closed_at', { ascending: false });
      if (hist) dispatch({ type: 'SET_HISTORY', payload: hist.map(h => h.content) });

      // Chargement des snapshots de marché (Prix/Indicateurs)
      const { data: snaps } = await supabase.from('market_snapshots').select('*');
      if (snaps) {
        snaps.forEach(snap => {
          dispatch({ type: 'UPDATE_MARKET_DATA', payload: { 
            symbol: snap.symbol, 
            data: { price: snap.price, lastIndicators: snap.indicators, timestamp: snap.timestamp } 
          }});
        });
      }

      // Heartbeat du Bot
      const { data: hb } = await supabase.from('scan_logs').select('*').eq('id', 'LATEST_HEARTBEAT').single();
      if (hb) {
        dispatch({ type: 'SET_LAST_SCAN', payload: hb.timestamp });
        dispatch({ type: 'SET_SCAN_PROGRESS', payload: parseInt(hb.timeframe) || 0 });
        const isLive = (Date.now() - hb.timestamp) < (15 * 60 * 1000);
        dispatch({ type: 'SET_BOT_STATUS', payload: isLive ? 'ACTIVE' : 'OFFLINE' });
      }
    } catch (e) { console.error("PROD SYNC ERROR:", e); }
    dispatch({ type: 'SET_LOADING', payload: false });
  };

  useEffect(() => {
    loadInitialData();

    if (isSupabaseConfigured) {
      // Pipeline Realtime complet
      const channel = supabase.channel('prod-monitor')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'signals' }, () => loadInitialData())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'history' }, () => loadInitialData())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'market_snapshots' }, (payload) => {
            const snap = payload.new;
            dispatch({ type: 'UPDATE_MARKET_DATA', payload: { 
                symbol: snap.symbol, 
                data: { price: snap.price, lastIndicators: snap.indicators, timestamp: snap.timestamp } 
            }});
        })
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'scan_logs' }, (payload) => {
            if (payload.new.id === 'LATEST_HEARTBEAT') {
                dispatch({ type: 'SET_LAST_SCAN', payload: payload.new.timestamp });
                dispatch({ type: 'SET_SCAN_PROGRESS', payload: parseInt(payload.new.timeframe) || 0 });
                dispatch({ type: 'SET_BOT_STATUS', payload: 'ACTIVE' });
            } else {
                dispatch({ type: 'ADD_SCAN_LOG', payload: { id: payload.new.id, timestamp: payload.new.timestamp, asset: payload.new.asset, status: payload.new.status, reason: payload.new.message } });
            }
        })
        .subscribe();
      return () => { supabase.removeChannel(channel); };
    }
  }, []);

  return (
    <SignalsContext.Provider value={{ 
      ...state, 
      refresh: loadInitialData,
      toggleAsset: (symbol: string) => dispatch({ type: 'TOGGLE_ASSET', payload: symbol }),
      toggleEngine: () => dispatch({ type: 'SET_ENGINE', payload: !state.isEngineRunning }),
      setStrategy: (id: string) => {
        const s = STRATEGIES.find(x => x.id === id);
        if (s) dispatch({ type: 'SET_STRATEGY', payload: s });
      },
      deleteSignal: async (id: string, symbol: string) => {
          if (isSupabaseConfigured) await supabase.from('signals').delete().eq('id', id);
          dispatch({ type: 'MUTE_ASSET', payload: { symbol, expiry: Date.now() + 1800000 } });
      }
    }}>
      {children}
    </SignalsContext.Provider>
  );
};

export const useSignals = () => useContext(SignalsContext);
