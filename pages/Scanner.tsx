
import React, { useRef, useEffect } from 'react';
import { useSignals } from '../context/SignalsContext';
import { Radar, Activity, CheckCircle2, AlertTriangle, Wifi, WifiOff, RefreshCcw, Power, Clock, VolumeX, ShieldCheck, Zap, Terminal, Github } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

const formatSymbol = (symbol: string) => {
  return symbol.replace('=X', '').replace('=F', '');
};

const Scanner: React.FC = () => {
  const { assets, marketData, isEngineRunning, scanProgress, lastScanTime, toggleEngine, mutedAssets = {}, activeStrategy, scanLogs = [], botStatus } = useSignals();
  const logContainerRef = useRef<HTMLDivElement>(null);

  const activeAssets = assets.filter(a => a.active);

  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = 0;
    }
  }, [scanLogs]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-20">
      
      {/* Header Panel : Cloud Monitor Edition */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl relative overflow-hidden">
         <div className="absolute top-0 right-0 p-8 opacity-5"><Github className="w-24 h-24" /></div>
         
         <div className="flex flex-col md:flex-row justify-between items-center gap-8 relative z-10">
            
            <div className="flex items-center gap-6">
               <div className={`w-16 h-16 rounded-2xl flex items-center justify-center ${botStatus === 'ACTIVE' ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20' : 'bg-slate-800 text-slate-500 border border-slate-700'}`}>
                  <Radar className={`w-8 h-8 ${botStatus === 'ACTIVE' ? 'animate-pulse' : ''}`} />
               </div>
               <div>
                  <h1 className="text-2xl font-black text-white flex items-center gap-3">
                     Scanner Matrix V15
                     <span className={`text-[10px] px-2.5 py-1 rounded-lg border uppercase font-black tracking-widest ${botStatus === 'ACTIVE' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border-rose-500/20'}`}>
                        {botStatus === 'ACTIVE' ? 'Cloud Link: Online' : 'Cloud Link: Offline'}
                     </span>
                  </h1>
                  <p className="text-xs text-slate-500 font-bold uppercase tracking-widest mt-1 flex items-center gap-2">
                     <Github className="w-3 h-3" /> GitHub Actions Engine • Precision 1-Min
                  </p>
               </div>
            </div>

            <div className="flex-1 max-w-md w-full bg-slate-950/50 p-6 rounded-2xl border border-slate-800">
                <div className="flex justify-between text-[10px] text-slate-400 mb-3 font-black uppercase tracking-widest">
                    <span className="flex items-center gap-2"><Activity className="w-3 h-3 text-cyan-500" /> Progression du Cycle Cloud</span>
                    <span className="text-cyan-400">{scanProgress}%</span>
                </div>
                <div className="h-2.5 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                    <div 
                        className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 transition-all duration-700 ease-out shadow-[0_0_15px_rgba(6,182,212,0.4)]"
                        style={{ width: `${scanProgress}%` }}
                    />
                </div>
                <div className="text-right mt-2 flex justify-end">
                     <span className="text-[10px] text-slate-600 font-bold flex items-center gap-1.5">
                        <Clock className="w-3 h-3" />
                        Dernier battement : {lastScanTime > 0 ? formatDistanceToNow(lastScanTime, { addSuffix: true }) : 'En attente...'}
                     </span>
                </div>
            </div>

            <button 
               onClick={toggleEngine}
               className={`flex items-center gap-3 px-8 py-4 rounded-2xl font-black transition-all shadow-xl active:scale-95 border uppercase text-xs tracking-widest ${
                  isEngineRunning 
                  ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20 hover:bg-cyan-500/20' 
                  : 'bg-slate-800 text-slate-400 border-slate-700'
               }`}
            >
               <Power className="w-5 h-5" />
               {isEngineRunning ? 'Monitoring Active' : 'Monitoring Paused'}
            </button>
         </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Matrix Grid (Left) */}
        <div className="lg:col-span-3 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-5">
          {activeAssets.map(asset => {
              const data = marketData[asset.symbol];
              const cooldownExpiry = mutedAssets[asset.symbol];
              const isMuted = cooldownExpiry && Date.now() < cooldownExpiry;
              
              const hasData = !!data && !data.error;
              const isError = !!data && data.error;
              
              const ind = data?.lastIndicators;
              const mtfOk = ind?.mtfAlignment?.isAligned;
              const adx = ind?.adx || 0;
              const adxOk = adx >= activeStrategy.adxThreshold;

              return (
                  <div key={asset.symbol} className={`bg-slate-900 border rounded-[2rem] p-6 flex flex-col gap-4 transition-all relative overflow-hidden group ${
                      isMuted ? 'border-rose-500/20 bg-rose-500/5 opacity-60 grayscale' :
                      hasData 
                      ? 'border-slate-800 hover:border-cyan-500/40 shadow-lg hover:shadow-cyan-500/5' 
                      : isError ? 'border-rose-500/50 bg-rose-500/5' : 'border-slate-800/50 opacity-70'
                  }`}>
                      {hasData && (
                          <div className={`absolute top-0 left-0 w-full h-1.5 ${mtfOk && adxOk ? 'bg-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.5)]' : 'bg-slate-800'}`} />
                      )}

                      <div className="flex justify-between items-center">
                          <span className={`font-black text-base tracking-tight ${isMuted ? 'text-rose-400' : 'text-white'}`}>{formatSymbol(asset.symbol)}</span>
                          {isMuted ? (
                              <VolumeX className="w-4 h-4 text-rose-500" />
                          ) : hasData ? (
                              <div className="flex items-center gap-2">
                                  <span className="text-[10px] font-black text-slate-500 uppercase tracking-tighter">{asset.type}</span>
                                  <div className={`w-2 h-2 rounded-full ${mtfOk && adxOk ? 'bg-emerald-500 animate-ping' : 'bg-slate-700'}`} />
                              </div>
                          ) : (
                              <WifiOff className="w-4 h-4 text-slate-700" />
                          )}
                      </div>
                      
                      <div className="flex justify-between items-end">
                          <div className="text-xl font-mono font-black text-slate-100">
                              {hasData ? (
                                  data.price.toFixed(data.price < 10 ? 4 : 2)
                              ) : isError ? (
                                  <span className="text-rose-500 text-xs uppercase">Timeout</span>
                              ) : (
                                  <RefreshCcw className="w-5 h-5 animate-spin text-slate-800" />
                              )}
                          </div>
                          <div className={`text-[10px] font-black px-2 py-1 rounded-lg border uppercase tracking-widest ${mtfOk ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-slate-950 text-slate-600 border-slate-800'}`}>
                              MTF: {mtfOk ? 'OK' : 'WAIT'}
                          </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 mt-2 pt-4 border-t border-slate-800/80">
                          <div className="flex flex-col gap-1">
                              <span className="text-[9px] text-slate-500 font-black uppercase tracking-tighter">ADX Momentum</span>
                              <div className="flex items-center gap-1.5">
                                  <Zap className={`w-3.5 h-3.5 ${adxOk ? 'text-cyan-400' : 'text-slate-700'}`} />
                                  <span className={`text-xs font-mono font-black ${adxOk ? 'text-white' : 'text-slate-600'}`}>
                                      {adx.toFixed(1)}
                                  </span>
                              </div>
                          </div>
                          <div className="flex flex-col gap-1 items-end">
                              <span className="text-[9px] text-slate-500 font-black uppercase tracking-tighter">Sentiment</span>
                              <span className={`text-[10px] font-black uppercase tracking-widest ${ind?.trendContext === 'BULLISH' ? 'text-emerald-500' : 'text-rose-500'}`}>
                                  {ind?.trendContext || '...'}
                              </span>
                          </div>
                      </div>

                      {isMuted && (
                          <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-[1px] flex flex-col items-center justify-center p-4 text-center">
                              <span className="text-rose-500 font-black text-[10px] uppercase border border-rose-500/30 px-3 py-1.5 rounded-xl bg-slate-900 shadow-2xl">Asset Muted</span>
                              <span className="text-[8px] text-slate-500 font-bold uppercase mt-1">Cooldown: {Math.ceil((cooldownExpiry - Date.now())/60000)}m</span>
                          </div>
                      )}
                  </div>
              );
          })}
        </div>

        {/* Console Logs (Right) */}
        <div className="bg-slate-950 border border-slate-800 rounded-[2rem] flex flex-col h-[600px] lg:h-auto shadow-2xl relative overflow-hidden">
           <div className="p-5 bg-slate-900/50 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Terminal className="w-5 h-5 text-cyan-400" />
                <span className="text-[10px] font-black text-white uppercase tracking-widest">Bot Diagnostics</span>
              </div>
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
           </div>
           <div ref={logContainerRef} className="flex-1 overflow-y-auto p-6 space-y-3 font-mono text-[10px] scroll-smooth">
              {scanLogs.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-700 italic gap-4">
                    <Activity className="w-8 h-8 opacity-20" />
                    En attente du flux Cloud...
                </div>
              ) : (
                scanLogs.map((log: any) => (
                  <div key={log.id} className={`p-3 rounded-xl border transition-all ${
                    log.status === 'SUCCESS' ? 'bg-emerald-500/5 border-emerald-500/10 text-emerald-400/80' :
                    log.status === 'ERROR' ? 'bg-rose-500/5 border-rose-500/10 text-rose-400/80' :
                    'bg-slate-900 border-slate-800 text-slate-500'
                  }`}>
                    <div className="flex justify-between mb-1.5 opacity-60 text-[8px] font-black uppercase">
                      <span>{new Date(log.timestamp).toLocaleTimeString()}</span>
                      <span className="bg-slate-950 px-1.5 py-0.5 rounded text-slate-400">{log.asset}</span>
                    </div>
                    <p className="leading-relaxed font-medium">{log.message || log.reason}</p>
                  </div>
                ))
              )}
           </div>
           <div className="p-4 bg-slate-900/30 border-t border-slate-800 text-center">
               <span className="text-[8px] font-black text-slate-600 uppercase tracking-tighter">Secure Monitoring Tunnel V15.5</span>
           </div>
        </div>
      </div>
    </div>
  );
};

export default Scanner;
