
import React, { createContext, useContext, useEffect, useReducer, useRef } from 'react';
import { AssetConfig, MarketData, Signal, TimeFrame, AssetType, StrategyParams, SignalStatus, SignalType, EmailConfig, TechnicalIndicators } from '../types';
import { calculateIndicators, analyzeMarket, INITIAL_ASSETS, DEFAULT_STRATEGY } from '../services/marketEngine';
import { fetchYahooData } from '../services/yahooService';
import { fetchBinanceData } from '../services/binanceService';
import { supabase, isConfigured as isSupabaseConfigured } from '../services/supabaseClient';

interface SignalsState {
  assets: AssetConfig[];
  marketData: Record<string, any>; 
  signals: Signal[];       
  history: Signal[];       
  isEngineRunning: boolean;
  isLoading: boolean;
  lastScanTime: number;
  botStatus: 'ACTIVE' | 'OFFLINE' | 'IDLE';
}

type Action =
  | { type: 'REFRESH_DATA' }
  | { type: 'SET_SIGNALS'; payload: Signal[] }
  | { type: 'SET_HISTORY'; payload: Signal[] }
  | { type: 'SET_BOT_STATUS'; payload: 'ACTIVE' | 'OFFLINE' | 'IDLE' }
  | { type: 'SET_LAST_SCAN'; payload: number }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'TOGGLE_ASSET'; payload: string }
  | { type: 'SET_ENGINE'; payload: boolean };

const initialState: SignalsState = {
  assets: INITIAL_ASSETS,
  marketData: {},
  signals: [],
  history: [],
  isEngineRunning: false,
  isLoading: true,
  lastScanTime: 0,
  botStatus: 'IDLE'
};

const signalsReducer = (state: SignalsState, action: Action): SignalsState => {
  switch (action.type) {
    case 'SET_SIGNALS': return { ...state, signals: action.payload };
    case 'SET_HISTORY': return { ...state, history: action.payload };
    case 'SET_BOT_STATUS': return { ...state, botStatus: action.payload };
    case 'SET_LAST_SCAN': return { ...state, lastScanTime: action.payload };
    case 'SET_LOADING': return { ...state, isLoading: action.payload };
    case 'SET_ENGINE': return { ...state, isEngineRunning: action.payload };
    case 'TOGGLE_ASSET': 
      return { ...state, assets: state.assets.map(a => a.symbol === action.payload ? { ...a, active: !a.active } : a) };
    default: return state;
  }
};

const SignalsContext = createContext<any>(null);

export const SignalsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(signalsReducer, initialState);

  const loadData = async () => {
    if (!isSupabaseConfigured) return;
    
    const { data: sigs } = await supabase.from('signals').select('*');
    if (sigs) dispatch({ type: 'SET_SIGNALS', payload: sigs.map(s => s.content) });

    const { data: hist } = await supabase.from('history').select('*').order('closed_at', { ascending: false });
    if (hist) dispatch({ type: 'SET_HISTORY', payload: hist.map(h => h.content) });

    const { data: logs } = await supabase.from('scan_logs').select('*').order('timestamp', { ascending: false }).limit(1);
    if (logs && logs[0]) {
      dispatch({ type: 'SET_LAST_SCAN', payload: logs[0].timestamp });
      const isRecent = (Date.now() - logs[0].timestamp) < (45 * 60 * 1000); 
      dispatch({ type: 'SET_BOT_STATUS', payload: isRecent ? 'ACTIVE' : 'OFFLINE' });
    }
  };

  useEffect(() => {
    loadData();
    dispatch({ type: 'SET_LOADING', payload: false });

    // Abonnement Realtime pour mettre à jour le dashboard dès que GitHub Bot finit son travail
    if (isSupabaseConfigured) {
      const channel = supabase.channel('db-changes')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'signals' }, loadData)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'history' }, loadData)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'scan_logs' }, loadData)
        .subscribe();
      
      return () => { supabase.removeChannel(channel); };
    }
  }, []);

  return (
    <SignalsContext.Provider value={{ 
      ...state, 
      refresh: loadData,
      toggleAsset: (symbol: string) => dispatch({ type: 'TOGGLE_ASSET', payload: symbol }),
      toggleEngine: () => dispatch({ type: 'SET_ENGINE', payload: !state.isEngineRunning })
    }}>
      {children}
    </SignalsContext.Provider>
  );
};

export const useSignals = () => useContext(SignalsContext);
