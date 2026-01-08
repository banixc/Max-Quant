
import React, { useState, useMemo, useEffect } from 'react';
import { OHLCV, BacktestResult, AIWeights, AIStrategyKey, StockRange, StockInterval } from '../types';
import { runBacktest } from '../services/backtestService';
import { suggestOptimizedWeights } from '../services/geminiService';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Line, Legend, ComposedChart, Scatter, Bar, Cell } from 'recharts';
import { Play, TrendingUp, BarChart3, History, Settings2, ShieldAlert, Zap, Target, CheckSquare, Square, BrainCircuit, Sparkles, Save, RotateCcw, RefreshCw, Calendar, Loader2, AlertCircle, Trophy, TrendingDown, ClipboardList, LineChart as LucideLineChart, Download, ArrowUp, ArrowDown, Rocket, Layers, ChevronDown } from 'lucide-react';

interface Props {
  data: OHLCV[];
  ticker: string;
  tickerName: string;
  interval: StockInterval;
  loadingData: boolean;
  loadError?: string | null;
  lastUpdated?: Date;
  onOptimize: (weights: AIWeights) => void; // Remapped to "Deploy" action
  onRangeChange: (range: StockRange) => void;
  onIntervalChange: (interval: StockInterval) => void;
  onFetchData: (ticker: string, interval: StockInterval, range: StockRange) => void;
}

interface HistoryItem {
  id: string;
  timestamp: number;
  pnl: number;
  winRate: number;
  weights: AIWeights;
  activeStrategies: AIStrategyKey[];
  metrics: any; // Keep full metrics
}

const STRATEGY_LABELS: Record<AIStrategyKey, string> = {
  wyckoff: '威科夫模型',
  smc: 'SMC/ICT 结构',
  elliott: '艾略特波浪',
  statArb: '统计套利',
  mlTrend: 'ML 预测',
  chanLun: '缠论 (ChanLun)',
  momentum: '动量交易'
};

const RANGE_LABELS: Record<string, string> = {
  '1d': '1 天', '5d': '5 天', '7d': '7 天', '1mo': '1 个月', '3mo': '3 个月', '6mo': '6 个月', '1y': '1 年', '2y': '2 年', '5y': '5 年', 'max': '最大历史'
};

const formatChartTime = (timeStr: string) => {
  const d = new Date(timeStr);
  if (isNaN(d.getTime())) return timeStr;
  return d.toLocaleDateString(undefined, { month: '2-digit', day: '2-digit' }) + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const BacktestCandlestick = (props: any) => {
  const { x, y, width, height, payload } = props;
  if (!payload) return null;
  const { open, close, high, low } = payload;
  const isBullish = close >= open;
  const color = isBullish ? '#10b981' : '#f43f5e';
  const strokeColor = isBullish ? '#059669' : '#e11d48';
  if (high === low) return null;
  const pixelPerUnit = height / (high - low);
  const yOpen = y + (high - open) * pixelPerUnit;
  const yClose = y + (high - close) * pixelPerUnit;
  const bodyTop = Math.min(yOpen, yClose);
  const bodyHeight = Math.max(1, Math.abs(yOpen - yClose));
  return (
    <g>
      <line x1={x + width / 2} y1={y} x2={x + width / 2} y2={y + height} stroke={strokeColor} strokeWidth={1} />
      <rect x={x} y={bodyTop} width={width} height={bodyHeight} fill={color} stroke={strokeColor} strokeWidth={0.5} />
    </g>
  );
};

const TradeMarker = (props: any) => {
  const { cx, cy, type } = props;
  if (!cx || !cy) return null;
  const isBuy = type === 'BUY';
  return (
    <g transform={`translate(${cx - 8}, ${isBuy ? cy + 4 : cy - 20})`}>
      <path d={isBuy ? "M8 0L16 12H0L8 0Z" : "M0 0H16L8 12L0 0Z"} fill={isBuy ? "#10b981" : "#f43f5e"} />
      <text x="8" y={isBuy ? 22 : -4} fill={isBuy ? "#10b981" : "#f43f5e"} fontSize="9" fontWeight="black" textAnchor="middle">{isBuy ? 'BUY' : 'SELL'}</text>
    </g>
  );
};

export const BacktestEngine: React.FC<Props> = ({ 
  data, ticker, tickerName, interval, loadingData, loadError, lastUpdated, 
  onOptimize, onRangeChange, onIntervalChange, onFetchData
}) => {
  const [activeStrategies, setActiveStrategies] = useState<AIStrategyKey[]>(['wyckoff', 'smc', 'mlTrend', 'chanLun', 'momentum']);
  const [weights, setWeights] = useState<AIWeights>({ wyckoff: 15, smc: 15, elliott: 15, statArb: 15, mlTrend: 15, chanLun: 15, momentum: 10 });
  const [result, setResult] = useState<BacktestResult | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [aiSuggestion, setAiSuggestion] = useState<{ weights: AIWeights; reasoning: string } | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [selectedRange, setSelectedRange] = useState<StockRange>(['1m', '5m', '15m', '30m'].includes(interval) ? '5d' : '1y');
  const [isBacktesting, setIsBacktesting] = useState(false);
  const [aiModel, setAiModel] = useState<'fast' | 'think'>('fast');

  useEffect(() => {
    // Reset state when ticker changes
    setResult(null);
    setAiSuggestion(null);
    setHistory([]); 
  }, [ticker]);

  const availableRanges = useMemo(() => {
    if (interval === '1m') return ['1d', '5d', '7d'];
    if (['5m', '15m', '30m'].includes(interval)) return ['1d', '5d', '1mo'];
    if (['1h', '2h', '3h', '4h'].includes(interval)) return ['1mo', '3mo', '6mo', '1y', '2y'];
    return ['1mo', '3mo', '6mo', '1y', '2y', '5y', 'max'];
  }, [interval]);

  const handleRun = async (overrideWeights?: AIWeights, overrideActive?: AIStrategyKey[]) => {
    const finalActive = overrideActive || activeStrategies;
    const finalWeights = overrideWeights || weights;

    if (finalActive.length === 0 || !data || data.length < 30) return;
    setIsBacktesting(true);
    setResult(null);
    setAiSuggestion(null);

    // 模拟计算延迟
    setTimeout(async () => {
      try {
        const res = runBacktest(data, finalActive, finalWeights);
        setResult(res);
        
        // 创建历史记录
        const newHistoryItem: HistoryItem = {
          id: Math.random().toString(36).substr(2, 9),
          timestamp: Date.now(),
          pnl: res.metrics.totalReturn,
          winRate: res.metrics.winRate,
          weights: { ...finalWeights },
          activeStrategies: [...finalActive],
          metrics: res.metrics
        };
        
        // 更新历史，传递给 AI 使用
        setHistory(prevHistory => {
            const nextHistory = [newHistoryItem, ...prevHistory]; // 保存完整历史以便 AI 分析
            
            // 异步触发 AI 分析，确保使用的是最新的历史上下文 (包含刚刚产生的结果)
            if (res.metrics.totalTrades > 0) {
              setLoadingAi(true);
              suggestOptimizedWeights(ticker, res.metrics, res.trades, finalActive, nextHistory.slice(0, 10), aiModel)
                .then(suggestion => {
                   setAiSuggestion(suggestion);
                })
                .catch(e => console.error("AI 寻优失败", e))
                .finally(() => setLoadingAi(false));
            }
            return nextHistory;
        });

      } finally {
        setIsBacktesting(false);
      }
    }, 600);
  };

  const handleApplyAiWeights = () => {
    if (!aiSuggestion) return;
    setWeights(aiSuggestion.weights);
    // 自动激活权重 > 0 的策略
    const newActive = (Object.keys(aiSuggestion.weights) as AIStrategyKey[]).filter(k => aiSuggestion.weights[k] > 0);
    setActiveStrategies(newActive);
    // 用户点击后，不自动运行，而是更新 UI 让用户点击“启动回测”以确认
  };

  const handleRestoreHistory = (item: HistoryItem) => {
    setWeights(item.weights);
    setActiveStrategies(item.activeStrategies);
    // 仅恢复设置，让用户决定是否运行或部署
  };

  const combinedData = useMemo(() => {
    if (!result || result.pnlData.length === 0 || !data) return [];
    const initialEquity = 100000;
    const tradeMap = new Map<string, any>(result.trades.map(t => [t.time, t]));
    const priceMap = new Map<string, OHLCV>(data.map(d => [d.time, d]));

    return result.pnlData.map((d) => {
      const pricePoint = priceMap.get(d.time);
      const trade = tradeMap.get(d.time);
      const point: any = { 
        time: d.time, 
        strategy: Number(((d.equity - initialEquity) / initialEquity * 100).toFixed(2)),
        open: pricePoint?.open || 0, high: pricePoint?.high || 0, low: pricePoint?.low || 0, close: pricePoint?.close || 0,
        candleRange: [pricePoint?.low || 0, pricePoint?.high || 0]
      };
      if (trade) {
        if (trade.type === 'BUY') point.buyMarker = point.low;
        else if (trade.type === 'SELL') point.sellMarker = point.high;
      }
      return point;
    });
  }, [result, data]);

  const chartMargin = { top: 10, right: 10, left: 0, bottom: 0 };
  const yAxisWidth = 60;

  return (
    <div className="flex flex-col gap-3 h-full animate-in fade-in duration-500 overflow-hidden pb-4">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2 shrink-0">
         <MetricCard label="累计盈亏" value={result ? `${result.metrics.totalReturn.toFixed(2)}%` : '--'} trend={result ? result.metrics.totalReturn >= 0 ? 'up' : 'down' : 'none'} icon={TrendingUp} />
         <MetricCard label="核心胜率" value={result ? `${result.metrics.winRate.toFixed(1)}%` : '--'} icon={Target} color="blue" />
         <MetricCard label="最大回撤" value={result ? `${result.metrics.maxDrawdown.toFixed(2)}%` : '--'} icon={TrendingDown} color="rose" />
         <MetricCard label="夏普比率" value={result ? result.metrics.sharpeRatio.toFixed(2) : '--'} icon={ShieldAlert} />
         <MetricCard label="交易次数" value={result ? result.metrics.totalTrades : '--'} icon={History} />
      </div>

      <div className="flex flex-col lg:grid lg:grid-cols-4 gap-3 flex-1 min-h-0 overflow-hidden">
        <div className="lg:col-span-1 bg-[#121924] p-4 rounded-xl border border-slate-800 space-y-5 shadow-xl overflow-y-auto custom-scrollbar flex flex-col">
          <div className="flex items-center justify-between shrink-0">
            <h3 className="font-bold text-[10px] uppercase tracking-widest text-blue-400 flex items-center gap-2"><Settings2 className="w-4 h-4" /> 寻优因子分配</h3>
          </div>
          
          <div className="space-y-4 flex-1 overflow-y-auto pr-1">
             <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[9px] text-slate-500 font-bold uppercase">K线周期</label>
                <select value={interval} onChange={(e) => onIntervalChange(e.target.value as any)} className="w-full bg-[#060b14] border border-slate-700 rounded px-2 py-1.5 text-[10px] text-white">
                  {['30m', '1h', '1d'].map(tf => <option key={tf} value={tf}>{tf.toUpperCase()}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[9px] text-slate-500 font-bold uppercase">时间跨度</label>
                <select value={selectedRange} onChange={(e) => setSelectedRange(e.target.value as StockRange)} className="w-full bg-[#060b14] border border-slate-700 rounded px-2 py-1.5 text-[10px] text-white">
                  {availableRanges.map(r => <option key={r} value={r}>{RANGE_LABELS[r] || r}</option>)}
                </select>
              </div>
            </div>
            
            <button onClick={() => onFetchData(ticker, interval, selectedRange)} disabled={loadingData} className="w-full py-2 bg-slate-800 text-xs font-black rounded-lg text-blue-400 border border-slate-700 hover:bg-slate-700 transition-colors">
              {loadingData ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : '更新历史数据流'}
            </button>

            <div className="space-y-2 pt-2 border-t border-slate-800/50">
              <label className="text-[9px] text-slate-500 font-bold uppercase block mb-2">多因子权重配置</label>
              {(Object.keys(STRATEGY_LABELS) as AIStrategyKey[]).map(key => (
                <div key={key} className="space-y-1 group">
                  <div className="flex justify-between items-center">
                    <button onClick={() => setActiveStrategies(prev => prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key])} className={`flex items-center gap-2 text-[10px] font-bold ${activeStrategies.includes(key) ? 'text-slate-200' : 'text-slate-600'}`}>
                      {activeStrategies.includes(key) ? <CheckSquare className="w-3.5 h-3.5 text-blue-500" /> : <Square className="w-3.5 h-3.5" />}
                      {STRATEGY_LABELS[key]}
                    </button>
                    <span className="font-mono text-[10px] text-blue-400">{activeStrategies.includes(key) ? weights[key] : 0}%</span>
                  </div>
                  {activeStrategies.includes(key) && <input type="range" min="0" max="100" step="5" value={weights[key]} onChange={(e) => setWeights(p => ({...p, [key]: parseInt(e.target.value)}))} className="w-full h-1 bg-slate-800 rounded appearance-none accent-blue-500" />}
                </div>
              ))}
            </div>
            
            <div className="space-y-2 border-t border-slate-800/50 pt-3">
              <label className="text-[9px] text-slate-500 font-bold uppercase block mb-1">AI 优化模型</label>
              <div className="grid grid-cols-2 gap-2">
                  <button 
                    onClick={() => setAiModel('fast')} 
                    className={`py-2 rounded-lg text-[10px] font-bold border transition-all flex items-center justify-center gap-1.5 ${aiModel === 'fast' ? 'bg-blue-600/20 border-blue-500 text-blue-400' : 'bg-[#060b14] border-slate-700 text-slate-500 hover:text-slate-300'}`}
                  >
                    <Zap className="w-3 h-3" /> 极速 (Flash)
                  </button>
                  <button 
                    onClick={() => setAiModel('think')} 
                    className={`py-2 rounded-lg text-[10px] font-bold border transition-all flex items-center justify-center gap-1.5 ${aiModel === 'think' ? 'bg-indigo-600/20 border-indigo-500 text-indigo-400' : 'bg-[#060b14] border-slate-700 text-slate-500 hover:text-slate-300'}`}
                  >
                    <BrainCircuit className="w-3 h-3" /> 深度 (Pro)
                  </button>
              </div>
            </div>

            <button onClick={() => handleRun()} disabled={!data || data.length < 30 || loadingData || isBacktesting || activeStrategies.length === 0} className="w-full bg-blue-600 hover:bg-blue-500 text-white py-3.5 rounded-xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-all shadow-xl active:scale-95">
              {isBacktesting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              {isBacktesting ? '启动回测 (Run)' : '启动回测'}
            </button>

            <button onClick={() => onOptimize(weights)} className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-3.5 rounded-xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-all shadow-xl active:scale-95">
              <Rocket className="w-3.5 h-3.5" />
              部署到终端
            </button>

            {/* 历史记录模块 */}
            {history.length > 0 && (
              <div className="mt-4 space-y-2 border-t border-slate-800/50 pt-4">
                  <h4 className="text-[9px] text-slate-500 font-bold uppercase tracking-widest flex items-center gap-2">
                    <History className="w-3 h-3" /> 回测历史存档 (点击恢复)
                  </h4>
                  <div className="space-y-1.5">
                    {history.map(item => (
                        <div key={item.id} onClick={() => handleRestoreHistory(item)} className="group flex items-center justify-between p-2 bg-slate-900/50 hover:bg-slate-800 border border-slate-800/50 rounded-lg cursor-pointer transition-all">
                          <div className="flex flex-col">
                              <span className="text-[10px] text-slate-400 font-mono">{new Date(item.timestamp).toLocaleTimeString()}</span>
                              <div className="flex gap-2 text-[9px]">
                                <span className={item.pnl >= 0 ? 'text-emerald-500' : 'text-rose-500'}>P&L: {item.pnl.toFixed(2)}%</span>
                                {/* Changed Sharpe to Win Rate here */}
                                <span className="text-blue-500">Win: {item.metrics.winRate.toFixed(1)}%</span>
                              </div>
                          </div>
                          <div className="flex flex-col items-end">
                              <RotateCcw className="w-3 h-3 text-slate-600 group-hover:text-white transition-colors" />
                              <span className="text-[8px] text-slate-600 mt-1">恢复此配置</span>
                          </div>
                        </div>
                    ))}
                  </div>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-3 flex flex-col gap-3 overflow-hidden">
          <div className="bg-[#121924] p-5 rounded-xl border border-slate-800 flex flex-col flex-1 shadow-2xl overflow-hidden relative">
            <div className="absolute top-0 right-0 p-3 flex gap-2 pointer-events-none">
              <span className="text-xs font-black text-slate-600 uppercase tracking-widest">{tickerName} ({ticker})</span>
            </div>
            
            {!result ? (
               <div className="h-full flex flex-col items-center justify-center text-slate-700 opacity-30 space-y-4">
                  <BarChart3 className="w-16 h-16" />
                  <p className="text-xs font-black uppercase tracking-widest">请拉取数据并运行回测以查看实战效果</p>
                  <p className="text-[10px] font-bold">{tickerName} ({ticker})</p>
               </div>
            ) : (
              <div className="flex flex-col h-full gap-4 overflow-y-auto custom-scrollbar">
                 <div className="h-[250px] shrink-0 border border-slate-800/50 rounded-lg p-2 bg-[#060b14]/50">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={combinedData} syncId="backtestSync" margin={chartMargin}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.1} />
                        <XAxis dataKey="time" hide />
                        <YAxis orientation="right" width={yAxisWidth} stroke="#475569" tick={{fontSize: 10}} tickFormatter={(v) => `${v}%`} axisLine={false} />
                        <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155' }} labelFormatter={formatChartTime} isAnimationActive={false} />
                        <Area name="累计净值" type="monotone" dataKey="strategy" stroke="#3b82f6" strokeWidth={2} fillOpacity={0.1} fill="#3b82f6" isAnimationActive={false} />
                      </ComposedChart>
                    </ResponsiveContainer>
                 </div>
                 <div className="h-[250px] shrink-0 border border-slate-800/50 rounded-lg p-2 bg-[#060b14]/50">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={combinedData} syncId="backtestSync" margin={chartMargin}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.1} />
                        <XAxis dataKey="time" tickFormatter={formatChartTime} stroke="#475569" tick={{fontSize: 9}} minTickGap={60} axisLine={false} />
                        <YAxis orientation="right" width={yAxisWidth} domain={['auto', 'auto']} stroke="#475569" tick={{fontSize: 10}} axisLine={false} />
                        <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155' }} labelFormatter={formatChartTime} isAnimationActive={false} />
                        <Bar name="价格K线" dataKey="candleRange" shape={<BacktestCandlestick />} isAnimationActive={false} />
                        <Scatter name="买入点" dataKey="buyMarker" shape={(p:any) => <TradeMarker {...p} type="BUY" />} />
                        <Scatter name="卖出点" dataKey="sellMarker" shape={(p:any) => <TradeMarker {...p} type="SELL" />} />
                      </ComposedChart>
                    </ResponsiveContainer>
                 </div>
              </div>
            )}
          </div>
          
          {/* AI 优化模块 */}
          {loadingAi ? (
             <div className="p-4 bg-blue-500/10 border border-blue-500/20 rounded-xl flex flex-col items-center justify-center gap-2 animate-pulse shrink-0">
                <Sparkles className="w-5 h-5 text-blue-400 animate-spin" />
                <span className="text-[10px] font-bold text-blue-400 uppercase">
                    {aiModel === 'think' ? '华尔街量化顾问正在推演多维策略路径（深度思考中）...' : '极速引擎正在快速迭代策略因子...'}
                </span>
             </div>
          ) : aiSuggestion && (
             <div className="p-4 bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-indigo-500/30 rounded-xl space-y-3 animate-in slide-in-from-bottom shrink-0">
                <div className="flex items-center gap-2 text-indigo-400">
                   <BrainCircuit className="w-4 h-4" />
                   <h4 className="text-[10px] font-black uppercase tracking-widest">AI 策略进化建议 ({aiModel === 'think' ? '深度版' : '极速版'})</h4>
                </div>
                <p className="text-[10px] text-slate-300 leading-relaxed font-medium bg-slate-900/50 p-3 rounded-lg border border-slate-700/50 whitespace-pre-wrap">
                   {aiSuggestion.reasoning}
                </p>
                <div className="grid grid-cols-1 gap-2">
                   <button onClick={handleApplyAiWeights} className="py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 transition-all">
                      <RefreshCw className="w-3 h-3" /> 验证新策略 (应用参数)
                   </button>
                </div>
             </div>
          )}
        </div>
      </div>
    </div>
  );
};

const MetricCard = ({ label, value, trend = 'none', icon: Icon, color = 'blue' }: any) => {
  const colorClasses: Record<string, string> = {
    blue: 'text-blue-400',
    rose: 'text-rose-400',
    emerald: 'text-emerald-400'
  };
  return (
    <div className="bg-[#121924] p-4 rounded-xl border border-slate-800 flex flex-col gap-1 shadow-lg border-b-2 border-b-slate-800 hover:border-b-blue-500 transition-colors">
       <div className="flex items-center gap-1.5">
          <Icon className={`w-3 h-3 ${colorClasses[color]}`} />
          <span className="text-[9px] text-slate-500 font-black uppercase tracking-widest">{label}</span>
       </div>
       <div className={`text-xl font-black font-mono tracking-tight ${trend === 'up' ? 'text-emerald-400' : trend === 'down' ? 'text-rose-400' : 'text-white'}`}>{value}</div>
    </div>
  );
};
