
import React, { useState } from 'react';
import { IndicatorSettings } from '../types';
import { X, Settings2, Check, RotateCcw, Info, BarChart, Activity, Layers } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  settings: IndicatorSettings;
  onSave: (newSettings: IndicatorSettings) => void;
}

export const IndicatorSettingsDialog: React.FC<Props> = ({ isOpen, onClose, settings, onSave }) => {
  const [maInput, setMaInput] = useState(settings.maPeriods.join(', '));
  const [emaInput, setEmaInput] = useState(settings.emaPeriods.join(', '));
  const [rsiInput, setRsiInput] = useState(settings.rsiPeriods.join(', '));
  const [macd, setMacd] = useState(settings.macdParams);
  const [kdj, setKdj] = useState(settings.kdjParams);
  const [boll, setBoll] = useState(settings.bollParams);
  const [sar, setSar] = useState(settings.sarParams);

  if (!isOpen) return null;

  const handleSave = () => {
    const parsePeriods = (input: string, max: number = 6) => 
      input.split(',')
        .map(s => parseInt(s.trim()))
        .filter(n => !isNaN(n) && n > 0 && n < 500)
        .slice(0, max);

    onSave({
      ...settings,
      maPeriods: parsePeriods(maInput),
      emaPeriods: parsePeriods(emaInput),
      rsiPeriods: parsePeriods(rsiInput, 3),
      macdParams: macd,
      kdjParams: kdj,
      bollParams: boll,
      sarParams: sar
    });
    onClose();
  };

  const resetToDefault = () => {
    setMaInput('5, 10, 20');
    setEmaInput('5, 10, 20, 50, 120, 250');
    setRsiInput('6, 12, 24');
    setMacd({ fast: 12, slow: 26, signal: 9 });
    setKdj({ n: 9, m1: 3, m2: 3 });
    setBoll({ period: 20, stdDev: 2 });
    setSar({ step: 0.02, maxStep: 0.2 });
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto">
      <div className="bg-[#121924] border border-slate-700 w-full max-w-lg rounded-2xl shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col my-auto max-h-[90vh]">
        <div className="p-5 border-b border-slate-800 flex justify-between items-center bg-slate-900/50 shrink-0">
          <h2 className="text-sm font-black text-white flex items-center gap-2">
            <Settings2 className="w-4 h-4 text-blue-500" />
            技术指标高级参数定制
          </h2>
          <button onClick={onClose} className="p-1 text-slate-500 hover:text-white transition-colors"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-6 space-y-8 overflow-y-auto custom-scrollbar">
          {/* Moving Averages */}
          <section className="space-y-4">
            <h3 className="text-[10px] text-blue-400 font-black uppercase tracking-widest flex items-center gap-2">
              <Layers className="w-3 h-3" /> 移动平均线 (Trend)
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[9px] text-slate-500 font-bold mb-1.5 block">MA 周期 (逗号分隔)</label>
                <input type="text" value={maInput} onChange={e => setMaInput(e.target.value)} className="w-full bg-[#060b14] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:border-blue-500 outline-none" />
              </div>
              <div>
                <label className="text-[9px] text-slate-500 font-bold mb-1.5 block">EMA 周期 (逗号分隔)</label>
                <input type="text" value={emaInput} onChange={e => setEmaInput(e.target.value)} className="w-full bg-[#060b14] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:border-blue-500 outline-none" />
              </div>
            </div>
          </section>

          {/* Oscillators */}
          <section className="space-y-4">
            <h3 className="text-[10px] text-amber-400 font-black uppercase tracking-widest flex items-center gap-2">
              <Activity className="w-3 h-3" /> 摆动指标 (Oscillators)
            </h3>
            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-3">
                 <label className="text-[9px] text-slate-500 font-bold block">MACD (快, 慢, 信号)</label>
                 <div className="flex gap-2">
                    <input type="number" value={macd.fast} onChange={e => setMacd({...macd, fast: parseInt(e.target.value)})} className="w-full bg-[#060b14] border border-slate-700 rounded px-2 py-1.5 text-xs text-white" />
                    <input type="number" value={macd.slow} onChange={e => setMacd({...macd, slow: parseInt(e.target.value)})} className="w-full bg-[#060b14] border border-slate-700 rounded px-2 py-1.5 text-xs text-white" />
                    <input type="number" value={macd.signal} onChange={e => setMacd({...macd, signal: parseInt(e.target.value)})} className="w-full bg-[#060b14] border border-slate-700 rounded px-2 py-1.5 text-xs text-white" />
                 </div>
              </div>
              <div className="space-y-3">
                 <label className="text-[9px] text-slate-500 font-bold block">KDJ (N, M1, M2)</label>
                 <div className="flex gap-2">
                    <input type="number" value={kdj.n} onChange={e => setKdj({...kdj, n: parseInt(e.target.value)})} className="w-full bg-[#060b14] border border-slate-700 rounded px-2 py-1.5 text-xs text-white" />
                    <input type="number" value={kdj.m1} onChange={e => setKdj({...kdj, m1: parseInt(e.target.value)})} className="w-full bg-[#060b14] border border-slate-700 rounded px-2 py-1.5 text-xs text-white" />
                    <input type="number" value={kdj.m2} onChange={e => setKdj({...kdj, m2: parseInt(e.target.value)})} className="w-full bg-[#060b14] border border-slate-700 rounded px-2 py-1.5 text-xs text-white" />
                 </div>
              </div>
            </div>
            <div>
              <label className="text-[9px] text-slate-500 font-bold mb-1.5 block">RSI 周期 (最多3组)</label>
              <input type="text" value={rsiInput} onChange={e => setRsiInput(e.target.value)} className="w-full bg-[#060b14] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:border-blue-500 outline-none" />
            </div>
          </section>

          {/* Channels & Volatility */}
          <section className="space-y-4">
            <h3 className="text-[10px] text-emerald-400 font-black uppercase tracking-widest flex items-center gap-2">
              <BarChart className="w-3 h-3" /> 通道与波动率 (Volatility)
            </h3>
            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-3">
                 <label className="text-[9px] text-slate-500 font-bold block">BOLL (周期, 标准差)</label>
                 <div className="flex gap-2">
                    <input type="number" value={boll.period} onChange={e => setBoll({...boll, period: parseInt(e.target.value)})} className="w-full bg-[#060b14] border border-slate-700 rounded px-2 py-1.5 text-xs text-white" />
                    <input type="number" value={boll.stdDev} onChange={e => setBoll({...boll, stdDev: parseFloat(e.target.value)})} className="w-full bg-[#060b14] border border-slate-700 rounded px-2 py-1.5 text-xs text-white" />
                 </div>
              </div>
              <div className="space-y-3">
                 <label className="text-[9px] text-slate-500 font-bold block">SAR (步长, 最大步长)</label>
                 <div className="flex gap-2">
                    <input type="number" step="0.01" value={sar.step} onChange={e => setSar({...sar, step: parseFloat(e.target.value)})} className="w-full bg-[#060b14] border border-slate-700 rounded px-2 py-1.5 text-xs text-white" />
                    <input type="number" step="0.1" value={sar.maxStep} onChange={e => setSar({...sar, maxStep: parseFloat(e.target.value)})} className="w-full bg-[#060b14] border border-slate-700 rounded px-2 py-1.5 text-xs text-white" />
                 </div>
              </div>
            </div>
          </section>
        </div>

        <div className="p-6 border-t border-slate-800 flex gap-3 shrink-0 bg-slate-900/20">
          <button onClick={resetToDefault} className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2">
            <RotateCcw className="w-3.5 h-3.5" /> 恢复系统默认
          </button>
          <button onClick={handleSave} className="flex-1 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20">
            <Check className="w-3.5 h-3.5" /> 保存并应用配置
          </button>
        </div>
      </div>
    </div>
  );
};
