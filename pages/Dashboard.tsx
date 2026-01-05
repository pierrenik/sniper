
import React, { useMemo } from 'react';
import { useSignals } from '../context/SignalsContext';
import SignalCard from '../components/SignalCard';
import { Activity, ShieldCheck, Github, Clock, Globe, Zap, CheckCircle2, AlertTriangle } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

const Dashboard: React.FC = () => {
  const { signals, history, botStatus, lastScanTime, isLoading } = useSignals();

  const winRate = useMemo(() => {
    if (history.length === 0) return 0;
    const wins = history.filter((s: any) => s.status === 'WIN').length;
    return (wins / history.length) * 100;
  }, [history]);

  if (isLoading) return <div className="p-20 text-center animate-pulse text-slate-500 font-bold">INITIALISATION DU TERMINAL...</div>;

  return (
    <div className="space-y-8 pb-20">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-black text-white flex items-center gap-3">
            <span className="bg-gradient-to-r from-cyan-400 to-blue-600 bg-clip-text text-transparent">QUANTUM</span> SNIPER
            <div className={`px-3 py-1 rounded-full border text-[10px] flex items-center gap-2 font-black ${botStatus === 'ACTIVE' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-rose-500/10 border-rose-500/20 text-rose-500'}`}>
              <Github className="w-3 h-3" />
              GITHUB BOT: {botStatus}
            </div>
          </h1>
          <p className="text-slate-500 text-sm font-medium mt-1 flex items-center gap-2">
            <Globe className="w-4 h-4" /> Trading Systématique Cloud 24/7
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs font-bold text-slate-400 bg-slate-900/50 p-4 rounded-2xl border border-slate-800">
          <Clock className="w-4 h-4 text-cyan-500" />
          Dernier Scan : {lastScanTime > 0 ? formatDistanceToNow(lastScanTime, { addSuffix: true }) : 'En attente...'}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-slate-900 border border-slate-800 p-6 rounded-3xl relative overflow-hidden group">
          <Activity className="absolute -right-4 -bottom-4 w-24 h-24 text-white opacity-5" />
          <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Signaux Ouverts</h3>
          <div className="text-4xl font-black text-white">{signals.length}</div>
          <p className="text-[10px] text-slate-500 mt-2 font-bold">Surveillance GitHub active</p>
        </div>
        
        <div className="bg-slate-900 border border-slate-800 p-6 rounded-3xl relative overflow-hidden">
          <CheckCircle2 className="absolute -right-4 -bottom-4 w-24 h-24 text-emerald-500 opacity-5" />
          <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Taux de Réussite</h3>
          <div className="text-4xl font-black text-emerald-400">{winRate.toFixed(1)}%</div>
          <p className="text-[10px] text-slate-500 mt-2 font-bold">Sur {history.length} trades archivés</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-6 rounded-3xl relative overflow-hidden">
          <ShieldCheck className="absolute -right-4 -bottom-4 w-24 h-24 text-cyan-500 opacity-5" />
          <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Mode Sniper</h3>
          <div className="text-4xl font-black text-cyan-400">V15.5</div>
          <p className="text-[10px] text-slate-500 mt-2 font-bold">Stratégie Trend-Following MTF</p>
        </div>
      </div>

      {botStatus === 'OFFLINE' && (
        <div className="bg-rose-500/10 border border-rose-500/20 p-4 rounded-2xl flex items-center gap-4 animate-pulse">
          <AlertTriangle className="w-6 h-6 text-rose-500" />
          <div className="text-xs text-rose-200">
            <span className="font-black block uppercase mb-0.5">Attention : Bot GitHub déconnecté</span>
            Le dernier scan remonte à plus de 45 minutes. Vérifiez vos "Actions" sur GitHub.
          </div>
        </div>
      )}

      <div className="space-y-6">
        <h2 className="text-xs font-black text-slate-500 uppercase tracking-widest border-b border-slate-800 pb-4">Opportunités en cours</h2>
        {signals.length === 0 ? (
          <div className="py-20 flex flex-col items-center text-center opacity-50">
            <Zap className="w-12 h-12 mb-4 text-slate-700" />
            <p className="text-xs font-bold text-slate-500">Aucun signal détecté par le bot pour le moment.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {signals.map((s: any) => <SignalCard key={s.id} signal={s} />)}
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
