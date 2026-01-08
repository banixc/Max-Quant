
import React, { useState, useMemo, useEffect } from 'react';
import { ComprehensiveAnalysis, SignalType, WyckoffPhase, AIWeights, AIStrategyKey, ChartMarker } from '../types';
import { 
  Activity, TrendingUp, TrendingDown, BrainCircuit, Layers, 
  RotateCcw, SlidersHorizontal, Check, Zap, Target, 
  Cpu, Wallet, Eye, Radar, Lightbulb, ChevronLeft, ShieldCheck,
  Binary, Gauge, Workflow, Box, Waves, Scale, BarChart2,
  GitMerge, GaugeCircle
} from 'lucide-react';

interface Props {
  analysis: ComprehensiveAnalysis | null;
  loading: boolean;
  tickerName: string;
  onStartAnalysis: (customWeights?: AIWeights, holdingCost?: number) => void;
  onMarkersUpdate?: (markers: ChartMarker[]) => void;
  onResetAnalysis?: () => void;
  optimizedWeights?: AIWeights;
  externalWeightMode?: 'standard' | 'optimized' | 'custom';
  onWeightModeReset?: () => void;
}

const STRATEGY_LABELS: Record<AIStrategyKey, string> = {
  wyckoff: '威科夫博弈',
  smc: 'SMC 订单流',
  elliott: '波浪动能',
  statArb: '统计套利',
  mlTrend: 'ML 预测',
  chanLun: '缠论结构',
  momentum: '动量趋势'
};

const DEFAULT_WEIGHTS: AIWeights = { wyckoff: 15, smc: 15, elliott: 15, statArb: 15, mlTrend: 15, chanLun: 15, momentum: 10 };

export const WyckoffPanel: React.FC<Props> = ({ 
  analysis, loading, tickerName, onStartAnalysis, onMarkersUpdate, onResetAnalysis,
  optimizedWeights, externalWeightMode, onWeightModeReset
}) => {
  const [activeTab, setActiveTab] = useState<'summary' | 'wyckoff' | 'smc' | 'quant' | 'advanced'>('summary');
  const [weightMode, setWeightMode] = useState<'standard' | 'optimized' | 'custom'>('standard');
  const [activeStrategies, setActiveStrategies] = useState<AIStrategyKey[]>(['wyckoff', 'smc', 'elliott', 'statArb', 'mlTrend', 'chanLun', 'momentum']);
  const [currentWeights, setCurrentWeights] = useState<AIWeights>(DEFAULT_WEIGHTS);
  const [holdingCost, setHoldingCost] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (externalWeightMode === 'optimized' && optimizedWeights) {
      applyPreset('optimized', optimizedWeights);
      if (onWeightModeReset) onWeightModeReset();
    }
  }, [externalWeightMode, optimizedWeights, onWeightModeReset]);

  useEffect(() => {
    setActiveTab('summary');
    setWeightMode('standard');
    setCurrentWeights(DEFAULT_WEIGHTS);
    setActiveStrategies(['wyckoff', 'smc', 'elliott', 'statArb', 'mlTrend', 'chanLun', 'momentum']);
    setHoldingCost(undefined);
  }, [tickerName]);

  const applyPreset = (mode: 'standard' | 'optimized', customData?: AIWeights) => {
    setWeightMode(mode);
    if (mode === 'standard') {
      setCurrentWeights(DEFAULT_WEIGHTS);
      setActiveStrategies(['wyckoff', 'smc', 'elliott', 'statArb', 'mlTrend', 'chanLun', 'momentum']);
    } else if (mode === 'optimized' && (customData || optimizedWeights)) {
      const data = customData || optimizedWeights!;
      setCurrentWeights(data);
      const newActive = (Object.keys(data) as AIStrategyKey[]).filter(key => data[key] > 0);
      setActiveStrategies(newActive);
    }
  };

  useEffect(() => {
    if (!analysis || !onMarkersUpdate) return;
    
    // Global Markers
    const markers: ChartMarker[] = [
      { type: 'line', value: analysis.keyLevels.resistance, label: 'RESIST', color: '#f43f5e', axis: 'y' },
      { type: 'line', value: analysis.keyLevels.support, label: 'SUPP', color: '#10b981', axis: 'y' },
    ];

    if (activeTab === 'wyckoff') {
        analysis.wyckoff.detectedEvents.forEach(evt => {
            if (evt.date && evt.name) markers.push({ type: 'line', axis: 'x', value: evt.date, label: evt.name, color: '#f59e0b', dashed: true });
        });
    } else if (activeTab === 'smc') {
        if (analysis.smc.obLevel && analysis.smc.orderBlock !== 'N/A') {
            const obPrice = analysis.smc.obLevel;
            const isBullish = analysis.smc.trend.includes('Bullish');
            markers.push({ type: 'area', axis: 'y', value: obPrice * 0.99, valueEnd: obPrice * 1.01, label: 'ORDER BLOCK', color: isBullish ? '#0ea5e9' : '#f43f5e' });
            markers.push({ type: 'line', axis: 'y', value: obPrice, label: 'OB LEVEL', color: isBullish ? '#0ea5e9' : '#f43f5e', dashed: true });
        }
        if (analysis.smc.liquiditySweep) markers.push({ type: 'line', axis: 'y', value: analysis.keyLevels.support * 0.995, label: 'SWEEP', color: '#8b5cf6', dashed: true });
    } else if (activeTab === 'quant') {
        if (analysis.elliott?.targetPrice) markers.push({ type: 'line', axis: 'y', value: analysis.elliott.targetPrice, label: `WAVE TARGET`, color: '#d946ef', dashed: true });
        if (analysis.statArb?.fairValue) markers.push({ type: 'line', axis: 'y', value: analysis.statArb.fairValue, label: 'FAIR VALUE', color: '#14b8a6', dashed: true });
        if (analysis.suggestedEntry.takeProfit) markers.push({ type: 'line', axis: 'y', value: analysis.suggestedEntry.takeProfit, label: 'ML TARGET', color: '#6366f1', dashed: true });
    } else if (activeTab === 'advanced') {
        // ChanLun Markers
        if (analysis.chanLun?.keyFractalPrice) {
            markers.push({ type: 'line', axis: 'y', value: analysis.chanLun.keyFractalPrice, label: '分型关键位', color: '#ec4899', dashed: true });
        }
        // Momentum Markers
        if (analysis.momentum?.breakoutLevel) {
            markers.push({ type: 'line', axis: 'y', value: analysis.momentum.breakoutLevel, label: 'MOMENTUM BREAK', color: '#f97316', dashed: false });
        }
    } else if (activeTab === 'summary') {
        if (analysis.suggestedEntry.takeProfit > 0) markers.push({ type: 'line', value: analysis.suggestedEntry.takeProfit, label: 'TARGET', color: '#3b82f6', dashed: true, axis: 'y' });
    }

    onMarkersUpdate(markers);
  }, [analysis, activeTab, onMarkersUpdate]);

  if (loading) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 bg-[#0f172a] rounded-xl border border-slate-800 shadow-2xl relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-blue-500/5 to-transparent animate-pulse pointer-events-none"></div>
        <BrainCircuit className="w-16 h-16 text-blue-500 animate-spin-slow mb-4" />
        <p className="text-blue-400 text-xs font-black uppercase tracking-[0.3em] text-center italic">多维策略矩阵拟合中...</p>
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="h-full flex flex-col p-6 bg-[#0f172a] rounded-xl border border-slate-800 space-y-6 overflow-y-auto custom-scrollbar shadow-2xl">
        <div className="text-center space-y-2 shrink-0 py-4 border-b border-slate-800/50">
           <Cpu className="w-8 h-8 text-blue-400 mx-auto" />
           <h3 className="text-white font-black text-lg uppercase italic tracking-tighter">机构专家策略终端</h3>
           <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest">Advanced Alpha Terminal</p>
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5 px-1">
             <label className="text-[10px] text-slate-500 font-black uppercase tracking-widest flex items-center gap-2"><Wallet className="w-3.5 h-3.5 text-blue-400" /> 模拟持仓基准 (Cost)</label>
             <input type="number" value={holdingCost || ''} onChange={(e) => setHoldingCost(e.target.value ? parseFloat(e.target.value) : undefined)} className="w-full bg-[#060b14] border border-slate-700 rounded-xl px-4 py-3 text-sm text-white focus:border-blue-500 outline-none placeholder:text-slate-700 font-mono shadow-inner" placeholder="输入持仓均价激活风险控制" />
          </div>

          <div className="flex items-center justify-between px-1">
             <label className="text-[10px] text-slate-500 font-black uppercase tracking-widest">因子引擎配置</label>
             <div className="flex gap-1.5">
                <button onClick={() => applyPreset('standard')} className={`px-2.5 py-1 rounded border text-[9px] font-black uppercase transition-all ${weightMode === 'standard' ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-900 border-slate-800 text-slate-500'}`}>标 准</button>
                <button onClick={() => applyPreset('optimized')} disabled={!optimizedWeights} className={`px-2.5 py-1 rounded border text-[9px] font-black uppercase transition-all ${weightMode === 'optimized' ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-900 border-slate-800 text-slate-500'}`}>AI 寻优</button>
             </div>
          </div>

          <div className="bg-[#060b14] p-4 rounded-2xl border border-slate-800/80 space-y-4 shadow-inner">
             {(Object.keys(STRATEGY_LABELS) as AIStrategyKey[]).map(key => {
               const isActive = activeStrategies.includes(key);
               return (
                 <div key={key} className={`space-y-1 transition-all ${isActive ? 'opacity-100' : 'opacity-40'}`}>
                    <div className="flex justify-between items-center text-[10px]">
                       <button onClick={() => {
                          setWeightMode('custom');
                          setActiveStrategies(prev => prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]);
                       }} className="flex items-center gap-2 font-black">{isActive ? <Check className="w-3.5 h-3.5 text-blue-500" /> : <div className="w-3.5 h-3.5 border border-slate-700 rounded" />} {STRATEGY_LABELS[key]}</button>
                       <span className="font-mono text-blue-400">{currentWeights[key]}%</span>
                    </div>
                    {isActive && <input type="range" min="0" max="100" step="5" value={currentWeights[key]} onChange={(e) => {
                      setWeightMode('custom');
                      setCurrentWeights(p => ({...p, [key]: parseInt(e.target.value)}));
                    }} className="w-full h-1 bg-slate-800 rounded-lg appearance-none accent-blue-500" />}
                 </div>
               );
             })}
          </div>
        </div>
        <button onClick={() => onStartAnalysis(currentWeights, holdingCost)} className="w-full py-4 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl font-black text-sm uppercase tracking-[0.2em] mt-auto shadow-xl transition-all active:scale-95 flex items-center justify-center gap-2">
           <Zap className="w-4 h-4 fill-current" /> 启动深度拟合
        </button>
      </div>
    );
  }

  return (
    <div className="bg-[#0f172a] rounded-xl border border-slate-800 overflow-hidden flex flex-col h-full shadow-2xl">
      <div className="px-3 py-4 border-b border-slate-800 flex justify-between items-center bg-slate-900/40 shrink-0">
        <button onClick={onResetAnalysis} className="flex items-center gap-1 px-2 py-1.5 text-[10px] font-black text-slate-400 hover:text-white rounded-lg transition-all group">
          <ChevronLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" /> 返回
        </button>
        <span className="text-[10px] font-black text-blue-400 font-mono tracking-widest uppercase truncate max-w-[120px]">{tickerName} 机构决策流</span>
        <button onClick={() => onStartAnalysis(undefined)} className="p-2 bg-slate-800/50 hover:bg-slate-700 rounded-lg text-slate-400 transition-colors"><RotateCcw className="w-3.5 h-3.5" /></button>
      </div>

      <div className="flex border-b border-slate-800 bg-slate-900/20 shrink-0 text-[10px] font-black uppercase overflow-x-auto no-scrollbar">
        <button onClick={() => setActiveTab('summary')} className={`flex-1 py-3.5 px-3 whitespace-nowrap transition-all relative ${activeTab === 'summary' ? 'text-blue-400 bg-slate-800/30' : 'text-slate-500'}`}>
           博弈结论
           {activeTab === 'summary' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 animate-in fade-in"></div>}
        </button>
        <button onClick={() => setActiveTab('wyckoff')} className={`flex-1 py-3.5 px-3 whitespace-nowrap transition-all relative ${activeTab === 'wyckoff' ? 'text-amber-400 bg-amber-500/5' : 'text-slate-500'}`}>
           威科夫
           {activeTab === 'wyckoff' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-amber-500 animate-in fade-in"></div>}
        </button>
        <button onClick={() => setActiveTab('smc')} className={`flex-1 py-3.5 px-3 whitespace-nowrap transition-all relative ${activeTab === 'smc' ? 'text-cyan-400 bg-cyan-500/5' : 'text-slate-500'}`}>
           SMC
           {activeTab === 'smc' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-cyan-500 animate-in fade-in"></div>}
        </button>
        <button onClick={() => setActiveTab('quant')} className={`flex-1 py-3.5 px-3 whitespace-nowrap transition-all relative ${activeTab === 'quant' ? 'text-indigo-400 bg-indigo-500/5' : 'text-slate-500'}`}>
           智能预测
           {activeTab === 'quant' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-500 animate-in fade-in"></div>}
        </button>
        <button onClick={() => setActiveTab('advanced')} className={`flex-1 py-3.5 px-3 whitespace-nowrap transition-all relative ${activeTab === 'advanced' ? 'text-pink-400 bg-pink-500/5' : 'text-slate-500'}`}>
           缠论/动量
           {activeTab === 'advanced' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-pink-500 animate-in fade-in"></div>}
        </button>
      </div>

      <div className="p-4 flex-1 overflow-y-auto custom-scrollbar bg-[#0a0f1c]">
        {activeTab === 'summary' && (
          <div className="space-y-4 pb-4 animate-in slide-in-from-bottom-2 duration-300">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-rose-500/5 border border-rose-500/20 rounded-xl space-y-1">
                 <div className="text-rose-500 text-[9px] font-black uppercase flex items-center gap-1"><ShieldCheck className="w-3 h-3" /> 机构阻力位</div>
                 <div className="text-sm font-mono font-black text-white">{analysis.keyLevels.resistance.toFixed(2)}</div>
              </div>
              <div className="p-3 bg-emerald-500/5 border border-emerald-500/20 rounded-xl space-y-1">
                 <div className="text-emerald-500 text-[9px] font-black uppercase flex items-center gap-1"><Target className="w-3 h-3" /> 机构吸筹位</div>
                 <div className="text-sm font-mono font-black text-white">{analysis.keyLevels.support.toFixed(2)}</div>
              </div>
            </div>

            {(analysis.overallSignal === SignalType.BUY || analysis.overallSignal === SignalType.SELL) ? (
              <div className={`p-4 rounded-2xl border ${analysis.overallSignal === SignalType.BUY ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-rose-500/10 border-rose-500/30'} space-y-4 shadow-lg`}>
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                   <div className={`flex items-center gap-2 ${analysis.overallSignal === SignalType.BUY ? 'text-emerald-400' : 'text-rose-400'}`}><Zap className="w-4 h-4 fill-current" /><span className="text-[10px] font-black uppercase tracking-widest">机构指令触发</span></div>
                   <div className="text-[9px] font-black opacity-60">信心指数: {Math.round(analysis.confidence * 100)}%</div>
                </div>
                <div className="space-y-3">
                  <div><div className="text-[9px] text-slate-500 uppercase font-black">建议交易区间</div><div className="text-base font-black text-white italic tracking-tighter">{analysis.suggestedEntry.priceRange}</div></div>
                  <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 space-y-1"><div className="text-blue-400 text-[9px] font-black uppercase">趋势逻辑点位</div><p className="text-[11px] text-slate-300 italic font-medium leading-relaxed">"{analysis.suggestedEntry.trendJudgement}"</p></div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><span className="text-[8px] text-slate-500 uppercase font-black">预期止盈 (TP)</span><div className="text-sm font-mono font-black text-blue-400">{analysis.suggestedEntry.takeProfit || '--'}</div></div>
                    <div><span className="text-[8px] text-slate-500 uppercase font-black">严格止损 (SL)</span><div className="text-sm font-mono font-black text-rose-500">{analysis.suggestedEntry.stopLoss || '--'}</div></div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-4 bg-blue-500/10 border border-blue-500/30 rounded-2xl space-y-4 shadow-lg">
                <div className="flex items-center justify-between border-b border-blue-500/20 pb-2">
                   <div className="flex items-center gap-2 text-blue-400"><Radar className="w-4 h-4" /><span className="text-[10px] font-black uppercase tracking-widest">博弈观望监控</span></div>
                </div>
                <div className="space-y-3">
                  <div><div className="text-[9px] text-slate-500 font-black">核心监测因子</div><div className="flex flex-wrap gap-1.5 mt-1.5">{analysis.observationSetup?.keyIndicators?.map((ind, i) => (<span key={i} className="px-2 py-0.5 bg-blue-500/10 border border-blue-500/20 text-blue-300 text-[8px] font-black rounded uppercase">{ind}</span>))}</div></div>
                  <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 space-y-1"><div className="text-blue-400 text-[9px] font-black">关键触发水位</div><div className="text-[11px] font-bold text-white italic">{analysis.observationSetup?.monitoringLevels}</div></div>
                  <div className="p-3 bg-indigo-500/10 border border-indigo-500/30 rounded-xl space-y-1"><div className="text-indigo-400 text-[8px] font-black">趋势反转逻辑条件</div><p className="text-[11px] text-slate-200 italic font-medium leading-relaxed">"{analysis.observationSetup?.trendTriggerCondition}"</p></div>
                </div>
              </div>
            )}

            <div className={`p-5 rounded-2xl border-2 flex flex-col items-center gap-2 shadow-xl ${analysis.overallSignal === SignalType.BUY ? 'bg-emerald-500/5 border-emerald-500/30 text-emerald-400' : analysis.overallSignal === SignalType.SELL ? 'bg-rose-500/5 border-rose-500/30 text-rose-400' : 'bg-slate-800/5 border-slate-700/30 text-slate-400'}`}>
               <span className="text-[10px] font-black uppercase opacity-50 tracking-[0.3em]">多因子综合共振</span>
               <span className="text-5xl font-black italic tracking-tighter">{analysis.overallSignal}</span>
            </div>

            <div className="p-4 bg-slate-900/40 rounded-2xl border border-slate-800 space-y-2">
                <div className="text-[8px] text-slate-500 uppercase font-black mb-1 flex items-center gap-1"><Lightbulb className="w-3 h-3 text-amber-400" /> 策略主管综述 (Executive Summary)</div>
                <p className="text-[11px] text-slate-300 italic leading-relaxed font-medium">"{analysis.summary}"</p>
            </div>
          </div>
        )}
        
        {activeTab === 'wyckoff' && (
          <div className="space-y-4 animate-in slide-in-from-bottom-2 duration-300">
            <div className="p-5 bg-amber-600/5 border border-amber-500/20 rounded-2xl space-y-3">
              <div className="flex items-center gap-2 text-amber-400">
                 <Binary className="w-4 h-4" />
                 <h4 className="text-[11px] font-black uppercase tracking-widest">威科夫相位判定</h4>
              </div>
              <div className="text-sm font-black text-amber-400 border-b border-amber-500/10 pb-2 italic tracking-tighter">{analysis.wyckoff.phase}</div>
              <p className="text-slate-300 text-[11px] leading-relaxed font-medium font-sans">"{analysis.wyckoff.reasoning}"</p>
            </div>
            {analysis.wyckoff.detectedEvents.length > 0 && (
                <div className="space-y-2">
                    <h5 className="text-[9px] font-black uppercase text-slate-500 px-1">关键事件时间轴</h5>
                    {analysis.wyckoff.detectedEvents.map((evt, i) => (
                        <div key={i} className="flex justify-between items-center p-2.5 bg-slate-900 border border-slate-800 rounded-lg">
                            <span className="text-[10px] font-bold text-amber-500">{evt.name}</span>
                            <span className="text-[10px] font-mono text-slate-400">{evt.date}</span>
                        </div>
                    ))}
                </div>
            )}
          </div>
        )}

        {activeTab === 'smc' && (
          <div className="space-y-4 animate-in slide-in-from-bottom-2 duration-300">
             <div className="p-4 bg-cyan-500/10 border border-cyan-500/20 rounded-2xl space-y-2">
                <div className="text-[10px] font-black text-cyan-400 uppercase tracking-widest flex items-center gap-2"><Gauge className="w-4 h-4" /> SMC 结构状态</div>
                <div className="text-sm font-black text-white italic">{analysis.smc.structure}</div>
                <div className="flex justify-between items-center text-[9px] pt-2 border-t border-cyan-500/10">
                   <span className="text-slate-500 uppercase font-black">流动性清算 (Sweep)</span>
                   <span className={`font-black ${analysis.smc.liquiditySweep ? 'text-emerald-400' : 'text-slate-600'}`}>{analysis.smc.liquiditySweep ? '已探测 (YES)' : '未发现 (NO)'}</span>
                </div>
             </div>
             <div className="p-4 bg-slate-900/50 border border-slate-800 rounded-2xl space-y-2">
                <div className="text-[9px] text-slate-500 font-black uppercase flex items-center gap-1"><Box className="w-3.5 h-3.5" /> 机构订单块 (Order Block)</div>
                <div className="text-[10px] font-mono text-slate-300 bg-black/30 p-2 rounded-lg leading-relaxed">{analysis.smc.orderBlock}</div>
             </div>
          </div>
        )}

        {activeTab === 'quant' && (
          <div className="space-y-4 animate-in slide-in-from-bottom-2 duration-300">
             {/* Elliott Wave Section */}
             {analysis.elliott && (
                <div className="p-4 bg-fuchsia-500/5 border border-fuchsia-500/20 rounded-2xl space-y-3">
                   <div className="flex items-center gap-2 text-fuchsia-400">
                      <Waves className="w-4 h-4" />
                      <h4 className="text-[11px] font-black uppercase tracking-widest">艾略特波浪周期</h4>
                   </div>
                   <div className="text-sm font-black text-white italic">{analysis.elliott.waveCount}</div>
                   <div className="p-2 bg-slate-950/40 rounded border border-slate-800/50 text-[10px] text-slate-300">
                      <span className="text-fuchsia-500 font-bold">NEXT:</span> {analysis.elliott.nextMove}
                   </div>
                </div>
             )}

             {/* Stat Arb Section */}
             {analysis.statArb && (
                <div className="p-4 bg-teal-500/5 border border-teal-500/20 rounded-2xl space-y-3">
                   <div className="flex justify-between items-center text-teal-400">
                       <div className="flex items-center gap-2">
                          <Scale className="w-4 h-4" />
                          <h4 className="text-[11px] font-black uppercase tracking-widest">统计套利模型</h4>
                       </div>
                       <div className="text-[10px] font-mono font-bold bg-teal-500/10 px-2 py-0.5 rounded">Z: {analysis.statArb.zScore?.toFixed(2)}</div>
                   </div>
                   <div className="text-[10px] text-slate-300 leading-relaxed italic">
                      {analysis.statArb.meanReversionPotential}
                   </div>
                </div>
             )}

            {/* ML Section */}
            {analysis.mlTrend && (
               <div className="p-4 bg-indigo-500/5 border border-indigo-500/20 rounded-2xl space-y-3">
                  <div className="flex justify-between items-center">
                     <div className="text-[10px] font-black text-indigo-400 uppercase tracking-widest flex items-center gap-2"><Workflow className="w-4 h-4" /> ML 神经网络推演</div>
                     <div className="text-[10px] font-mono font-black text-indigo-500 bg-indigo-500/10 px-2 py-0.5 rounded-full">{Math.round(analysis.mlTrend.probability * 100)}% 确定性</div>
                  </div>
                  <div className="text-base font-black text-white italic tracking-tighter">{analysis.mlTrend.prediction}</div>
                  <div className="flex flex-wrap gap-1.5">
                     {analysis.mlTrend.keyDrivers.map((d: string, i: number) => (<span key={i} className="px-2 py-0.5 bg-slate-800 text-[9px] font-bold text-slate-500 rounded uppercase border border-slate-700">{d}</span>))}
                  </div>
               </div>
            )}
          </div>
        )}

        {activeTab === 'advanced' && (
          <div className="space-y-4 animate-in slide-in-from-bottom-2 duration-300">
             {/* ChanLun (缠论) Section */}
             {analysis.chanLun && (
                <div className="p-4 bg-pink-500/5 border border-pink-500/20 rounded-2xl space-y-3">
                   <div className="flex items-center gap-2 text-pink-400">
                      <GitMerge className="w-4 h-4" />
                      <h4 className="text-[11px] font-black uppercase tracking-widest">缠中说禅 (ChanLun)</h4>
                   </div>
                   <div className="text-sm font-black text-white italic">{analysis.chanLun.structure || '结构成型中'}</div>
                   <div className="grid grid-cols-2 gap-2 mt-1">
                      <div className="p-2 bg-slate-950/40 rounded border border-slate-800/50 text-[10px] text-slate-300">
                         <span className="text-pink-500 font-bold block mb-0.5">中枢状态</span> 
                         {analysis.chanLun.pivotStatus}
                      </div>
                      <div className="p-2 bg-slate-950/40 rounded border border-slate-800/50 text-[10px] text-slate-300">
                         <span className="text-pink-500 font-bold block mb-0.5">关键分型</span> 
                         {analysis.chanLun.keyFractalPrice ? analysis.chanLun.keyFractalPrice.toFixed(2) : '--'}
                      </div>
                   </div>
                </div>
             )}

             {/* Momentum Section */}
             {analysis.momentum && (
                <div className="p-4 bg-orange-500/5 border border-orange-500/20 rounded-2xl space-y-3">
                   <div className="flex items-center gap-2 text-orange-400">
                      <GaugeCircle className="w-4 h-4" />
                      <h4 className="text-[11px] font-black uppercase tracking-widest">动量交易 (Momentum)</h4>
                   </div>
                   <div className="text-sm font-black text-white italic">{analysis.momentum.trendStrength || '动能积蓄'}</div>
                   <div className="text-[10px] text-slate-300 leading-relaxed italic border-l-2 border-orange-500/30 pl-2">
                      {analysis.momentum.rocStatus}
                   </div>
                   {analysis.momentum.breakoutLevel && (
                      <div className="flex justify-between items-center text-[9px] pt-1 border-t border-orange-500/10">
                        <span className="text-slate-500 uppercase font-black">潜在突破位 (Breakout)</span>
                        <span className="text-orange-400 font-mono font-bold">{analysis.momentum.breakoutLevel.toFixed(2)}</span>
                      </div>
                   )}
                </div>
             )}
          </div>
        )}
      </div>
    </div>
  );
};
