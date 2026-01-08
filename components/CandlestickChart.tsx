
import React, { useMemo, useState, useEffect, useRef, useCallback } from 'react';
import {
  ComposedChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  ReferenceLine,
  Label,
  ReferenceArea,
  Area,
  Scatter,
  Brush
} from 'recharts';
import { OHLCV, WyckoffAnalysis, IndicatorSettings, ChartMarker } from '../types';
import { calculateSMA, calculateEMA, calculateBollingerBands, calculateRSI, calculateMACD, calculateKDJ, calculateSAR } from '../services/indicatorService';
import { AlertCircle, RefreshCw, ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';

interface CandlestickChartProps {
  data: OHLCV[];
  analysis: WyckoffAnalysis | null;
  indicators: IndicatorSettings;
  markers?: ChartMarker[];
  ticker?: string;
}

// 统一回归传统配色：上涨为极光绿，下跌为红色
const COLOR_UP = '#10b981'; 
const COLOR_DOWN = '#f43f5e'; 
const COLOR_STROKE_UP = '#059669'; 
const COLOR_STROKE_DOWN = '#e11d48'; 

const Candlestick = (props: any) => {
  const { x, y, width, height, payload } = props;
  if (!payload) return null;
  const { open, close, high, low } = payload;
  const isBullish = close >= open;
  const color = isBullish ? COLOR_UP : COLOR_DOWN; 
  const strokeColor = isBullish ? COLOR_STROKE_UP : COLOR_STROKE_DOWN;
  if (high === low) return null;
  const pixelPerUnit = height / (high - low);
  const yOpen = y + (high - open) * pixelPerUnit;
  const yClose = y + (high - close) * pixelPerUnit;
  const bodyTop = Math.min(yOpen, yClose);
  const bodyHeight = Math.max(1, Math.abs(yOpen - yClose));
  return (
    <g>
      <line x1={x + width / 2} y1={y} x2={x + width / 2} y2={y + height} stroke={strokeColor} strokeWidth={1.5} />
      <rect x={x} y={bodyTop} width={width} height={bodyHeight} fill={color} stroke={strokeColor} strokeWidth={1} />
    </g>
  );
};

const formatDateFull = (str: string) => {
  if (!str) return '';
  const d = new Date(str);
  if (isNaN(d.getTime())) return str;
  return d.toLocaleDateString(undefined, {month: '2-digit', day: '2-digit'}) + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

const formatVolume = (val: number) => {
  if (val >= 1000000) return (val / 1000000).toFixed(2) + 'M';
  if (val >= 1000) return (val / 1000).toFixed(2) + 'K';
  return val.toFixed(0);
};

const CustomTooltip = ({ active, payload, type = 'main' }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    const isUp = data.close >= data.open;
    const colorClass = isUp ? 'text-emerald-400' : 'text-rose-400';

    return (
      <div className="bg-[#0f172a]/95 border border-slate-600 p-3 rounded-lg shadow-2xl backdrop-blur-sm z-50 min-w-[200px] pointer-events-none border-l-4 border-l-blue-500">
        <p className="text-slate-300 font-bold mb-2 text-[10px] border-b border-slate-700 pb-1 font-mono uppercase tracking-tighter">{formatDateFull(data.time)}</p>
        <div className="flex flex-col gap-1 text-[10px]">
          {type === 'main' && (
            <>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                  <div className="flex justify-between gap-2"><span className="text-slate-500 font-bold">OPEN:</span><span className="font-mono font-bold text-white">{data.open.toFixed(2)}</span></div>
                  <div className="flex justify-between gap-2"><span className="text-slate-500 font-bold">HIGH:</span><span className="font-mono font-bold text-white">{data.high.toFixed(2)}</span></div>
                  <div className="flex justify-between gap-2"><span className="text-slate-500 font-bold">LOW:</span><span className="font-mono font-bold text-white">{data.low.toFixed(2)}</span></div>
                  <div className="flex justify-between gap-2"><span className="text-slate-500 font-bold">CLOSE:</span><span className={`font-mono font-bold ${colorClass}`}>{data.close.toFixed(2)}</span></div>
              </div>
              <div className="flex justify-between gap-2 mt-1 pt-1 border-t border-slate-800">
                <span className="text-slate-500 font-bold uppercase">VOLUME:</span>
                <span className="font-mono font-bold text-blue-400">{formatVolume(data.volume)}</span>
              </div>
            </>
          )}
          {type === 'vol' && (
            <div className="flex justify-between gap-2">
              <span className="text-slate-500 font-bold uppercase">VOLUME:</span>
              <span className="font-mono font-bold text-blue-400">{formatVolume(data.volume)}</span>
            </div>
          )}
          {payload.map((p: any, i: number) => {
            const ignoreKeys = ['价格', 'vol', 'candleRange', 'bollRange', 'volume'];
            if (ignoreKeys.includes(p.name) || ignoreKeys.includes(p.dataKey)) return null;
            
            let displayVal = p.value;
            if (Array.isArray(displayVal)) {
              displayVal = displayVal.map(v => typeof v === 'number' ? v.toFixed(2) : v).join(' - ');
            } else if (typeof displayVal === 'number') {
              displayVal = displayVal.toFixed(2);
            }

            return (
              <div key={i} className="flex justify-between gap-2">
                <span className="text-slate-500 font-bold uppercase" style={{ color: p.color }}>{p.name}:</span>
                <span className="font-mono font-bold text-white">{displayVal}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }
  return null;
};

export const StockChart: React.FC<CandlestickChartProps> = ({ data, analysis, indicators, markers = [], ticker }) => {
  const [viewRange, setViewRange] = useState({ startIndex: 0, endIndex: 0 });
  const [isMobile, setIsMobile] = useState(window.innerWidth < 640);
  const prevTickerRef = useRef<string | undefined>(ticker);
  
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const processedData = useMemo(() => {
    if (!data || data.length === 0) return [];
    let result = data.map(d => ({ ...d, candleRange: [d.low, d.high] as [number, number], color: d.close > d.open ? COLOR_UP : COLOR_DOWN }));
    
    if (indicators.ma) {
      indicators.maPeriods?.forEach(p => {
        const ma = calculateSMA(data, p);
        result = result.map((item, i) => ({ ...item, [`ma${p}`]: ma[i] }));
      });
    }
    if (indicators.ema) {
      indicators.emaPeriods?.forEach(p => {
        const ema = calculateEMA(data, p);
        result = result.map((item, i) => ({ ...item, [`ema${p}`]: ema[i] }));
      });
    }
    if (indicators.sar) {
      const sar = calculateSAR(data, indicators.sarParams.step, indicators.sarParams.maxStep);
      result = result.map((item, i) => ({ ...item, sarVal: sar[i] }));
    }
    if (indicators.boll) {
      const { upper, middle, lower } = calculateBollingerBands(data, indicators.bollParams.period, indicators.bollParams.stdDev);
      result = result.map((item, i) => ({ ...item, bollUpper: upper[i], bollMiddle: middle[i], bollLower: lower[i], bollRange: [lower[i], upper[i]] }));
    }
    if (indicators.rsi) {
      indicators.rsiPeriods.forEach(p => {
         const rsi = calculateRSI(data, p);
         result = result.map((item, i) => ({ ...item, [`rsi${p}`]: rsi[i] }));
      });
    }
    if (indicators.macd) {
      const { macd, signal, histogram } = calculateMACD(data, indicators.macdParams.fast, indicators.macdParams.slow, indicators.macdParams.signal);
      result = result.map((item, i) => ({ ...item, macdLine: macd[i], macdSignal: signal[i], macdHist: histogram[i] }));
    }
    if (indicators.kdj) {
      const { K, D, J } = calculateKDJ(data, indicators.kdjParams.n, indicators.kdjParams.m1, indicators.kdjParams.m2);
      result = result.map((item, i) => ({ ...item, kdjK: K[i], kdjD: D[i], kdjJ: J[i] }));
    }
    return result;
  }, [data, indicators]);

  useEffect(() => {
    if (data.length > 0) {
      const isTickerChanged = prevTickerRef.current !== ticker;
      const isRangeUninitialized = viewRange.endIndex === 0;

      if (isTickerChanged || isRangeUninitialized) {
        const initialVisible = Math.min(data.length, 100);
        const start = Math.max(0, data.length - initialVisible);
        const end = data.length - 1;
        setViewRange({ startIndex: start, endIndex: end });
        prevTickerRef.current = ticker;
      }
    }
  }, [ticker, data.length]); 

  const viewData = useMemo(() => {
    if (processedData.length === 0) return [];
    const start = Math.max(0, viewRange.startIndex);
    const end = Math.min(processedData.length - 1, viewRange.endIndex);
    return processedData.slice(start, end + 1);
  }, [processedData, viewRange]);

  const handleBrushChange = useCallback((range: any) => {
    if (range && typeof range.startIndex === 'number' && typeof range.endIndex === 'number') {
      setViewRange({ startIndex: range.startIndex, endIndex: range.endIndex });
    }
  }, []);

  const zoom = (factor: number) => {
    const currentCount = viewRange.endIndex - viewRange.startIndex + 1;
    const newCount = Math.max(10, Math.floor(currentCount * factor));
    const mid = Math.floor((viewRange.startIndex + viewRange.endIndex) / 2);
    let newStart = Math.max(0, mid - Math.floor(newCount / 2));
    let newEnd = Math.min(data.length - 1, newStart + newCount - 1);
    setViewRange({ startIndex: newStart, endIndex: newEnd });
  };

  const chartMargin = { top: 10, right: isMobile ? 5 : 40, left: 0, bottom: 0 };
  const yAxisWidth = isMobile ? 40 : 60;
  const fontSize = isMobile ? 9 : 10;
  
  const minPrice = useMemo(() => viewData.length > 0 ? Math.min(...viewData.map(d => d.low)) * 0.995 : 0, [viewData]);
  const maxPrice = useMemo(() => viewData.length > 0 ? Math.max(...viewData.map(d => d.high)) * 1.005 : 100, [viewData]);

  if (!data || data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center w-full h-full bg-[#121924] rounded border border-slate-800 text-slate-500 gap-4 min-h-[400px]">
        <AlertCircle className="w-12 h-12 opacity-40" />
        <button onClick={() => window.location.reload()} className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black shadow-lg shadow-blue-500/20 flex items-center gap-2">
          <RefreshCw className="w-4 h-4" /> 重新加载图表
        </button>
      </div>
    );
  }

  const MA_COLORS = ["#f59e0b", "#a855f7", "#3b82f6", "#ec4899", "#22d3ee", "#84cc16"];
  const EMA_COLORS = ["#fb923c", "#f472b6", "#60a5fa", "#4ade80", "#c084fc", "#94a3b8"];

  return (
    <div className="flex flex-col w-full bg-[#121924] rounded border border-slate-800 p-1 relative group shadow-2xl h-full select-none overflow-hidden">
      <div className="absolute top-4 left-4 z-20 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
        <button onClick={() => zoom(0.7)} className="p-2 bg-slate-800/80 hover:bg-blue-600 text-white rounded-lg shadow-lg border border-slate-700" title="放大">
          <ZoomIn className="w-4 h-4" />
        </button>
        <button onClick={() => zoom(1.4)} className="p-2 bg-slate-800/80 hover:bg-blue-600 text-white rounded-lg shadow-lg border border-slate-700" title="缩小">
          <ZoomOut className="w-4 h-4" />
        </button>
        <button onClick={() => setViewRange({ startIndex: Math.max(0, data.length - 100), endIndex: data.length - 1 })} className="p-2 bg-slate-800/80 hover:bg-blue-600 text-white rounded-lg shadow-lg border border-slate-700" title="重置视角">
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>

      <div className="flex flex-col w-full h-full">
        <div className="flex-[4] min-h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={processedData} margin={chartMargin} syncId="analysisSync">
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.15} />
              <XAxis dataKey="time" hide />
              <YAxis yAxisId="price" domain={[minPrice, maxPrice]} stroke="#94a3b8" tick={{fontSize, fill: '#64748b'}} width={yAxisWidth} orientation="right" tickFormatter={(val) => val.toFixed(2)} axisLine={false} />
              <Tooltip content={<CustomTooltip type="main" />} isAnimationActive={false} />
              
              {markers.map((m, idx) => {
                const axis = m.axis || 'y';
                if (axis === 'x') {
                    // Time-based marker (Vertical Line)
                    // We need to find the closest data point if the date string is not exact,
                    // but Recharts ReferenceLine X requires the exact value if categorical.
                    // Assuming data.time matches m.value format (YYYY-MM-DD...) or simple string match.
                    return (
                        <ReferenceLine key={`x-line-${idx}`} x={m.value} stroke={m.color} strokeDasharray={m.dashed ? "3 3" : undefined} strokeWidth={1.5} yAxisId="price">
                            <Label value={m.label} position="insideTopLeft" fill={m.color} fontSize={9} fontWeight="black" className="uppercase bg-[#0f172a] p-1" />
                        </ReferenceLine>
                    );
                } else if (m.type === 'line') {
                  // Price-based marker (Horizontal Line)
                  return (
                    <ReferenceLine key={`y-line-${idx}`} yAxisId="price" y={m.value} stroke={m.color} strokeDasharray={m.dashed ? "5 5" : undefined} strokeWidth={2}>
                      <Label value={m.label} position="insideRight" fill={m.color} fontSize={9} fontWeight="black" className="uppercase" />
                    </ReferenceLine>
                  );
                } else {
                  // Area marker (Horizontal Zone)
                  return (
                    <ReferenceArea key={`area-${idx}`} yAxisId="price" y1={m.value} y2={m.valueEnd} fill={m.color} fillOpacity={0.15} strokeOpacity={0} />
                  );
                }
              })}

              {indicators.boll && (
                <>
                  <Area yAxisId="price" dataKey="bollRange" stroke="none" fill="#3b82f6" fillOpacity={0.03} />
                  <Line name="BOLL UPPER" yAxisId="price" type="monotone" dataKey="bollUpper" stroke="#60a5fa" strokeWidth={1} dot={false} strokeDasharray="3 3" isAnimationActive={false} />
                  <Line name="BOLL LOWER" yAxisId="price" type="monotone" dataKey="bollLower" stroke="#60a5fa" strokeWidth={1} dot={false} strokeDasharray="3 3" isAnimationActive={false} />
                  <Line name="BOLL MID" yAxisId="price" type="monotone" dataKey="bollMiddle" stroke="#3b82f6" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                </>
              )}
              {indicators.sar && <Scatter name="SAR" yAxisId="price" dataKey="sarVal" fill="#818cf8" shape="circle" isAnimationActive={false} />}
              
              {indicators.ma && indicators.maPeriods?.map((p, idx) => (
                <Line key={`ma-${p}`} name={`MA${p}`} yAxisId="price" type="monotone" dataKey={`ma${p}`} stroke={MA_COLORS[idx % MA_COLORS.length]} strokeWidth={1.2} dot={false} isAnimationActive={false} />
              ))}
              
              {indicators.ema && indicators.emaPeriods?.map((p, idx) => (
                <Line key={`ema-${p}`} name={`EMA${p}`} yAxisId="price" type="monotone" dataKey={`ema${p}`} stroke={EMA_COLORS[idx % EMA_COLORS.length]} strokeWidth={1.2} dot={false} strokeDasharray="4 2" isAnimationActive={false} />
              ))}

              <Bar name="价格" yAxisId="price" dataKey="candleRange" shape={<Candlestick />} barSize={6} isAnimationActive={false} />
              <Brush dataKey="time" height={0} startIndex={viewRange.startIndex} endIndex={viewRange.endIndex} onChange={handleBrushChange} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="h-[80px] border-t border-slate-700/20 bg-[#0f172a]/20 relative">
          <div className="absolute top-1 left-2 z-10 pointer-events-none">
            <span className="text-[9px] font-black text-slate-500 uppercase tracking-tighter">VOLUME</span>
          </div>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={processedData} margin={chartMargin} syncId="analysisSync">
              <XAxis dataKey="time" hide />
              <YAxis orientation="right" stroke="#64748b" width={yAxisWidth} tick={{fontSize, fill: '#475569'}} axisLine={false} tickFormatter={(val) => (val >= 1000000 ? (val/1000000).toFixed(1) + 'M' : (val/1000).toFixed(0) + 'K')} />
              <Tooltip content={<CustomTooltip type="vol" />} isAnimationActive={false} />
              <Bar name="vol" dataKey="volume" barSize={6} isAnimationActive={false}>
                {processedData.map((entry: any, index: number) => <Cell key={`vol-${index}`} fill={entry.close >= entry.open ? COLOR_UP : COLOR_DOWN} opacity={0.4} />)}
              </Bar>
              <Brush dataKey="time" height={0} startIndex={viewRange.startIndex} endIndex={viewRange.endIndex} onChange={handleBrushChange} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {indicators.activeSubCharts.map((type) => {
          let label = '';
          let color = '#94a3b8';
          if (type === 'rsi') {
            label = `RSI (${indicators.rsiPeriods.join(', ')})`;
            color = '#facc15';
          } else if (type === 'macd') {
            label = `MACD (${indicators.macdParams.fast}, ${indicators.macdParams.slow}, ${indicators.macdParams.signal})`;
            color = '#3b82f6';
          } else if (type === 'kdj') {
            label = `KDJ (${indicators.kdjParams.n}, ${indicators.kdjParams.m1}, ${indicators.kdjParams.m2})`;
            color = '#a855f7';
          }

          return (
            <div key={type} className="h-[100px] border-t border-slate-700/20 pt-1 bg-[#0f172a]/30 relative">
              <div className="absolute top-1 left-2 z-10 pointer-events-none">
                <span className="text-[9px] font-black uppercase tracking-tighter" style={{ color }}>{label}</span>
              </div>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={processedData} margin={chartMargin} syncId="analysisSync">
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.05} />
                  <XAxis dataKey="time" hide />
                  <YAxis stroke="#94a3b8" tick={{fontSize, fill: '#475569'}} width={yAxisWidth} orientation="right" domain={type === 'rsi' ? [0, 100] : ['auto', 'auto']} axisLine={false} />
                  <Tooltip content={<CustomTooltip type="sub" />} isAnimationActive={false} />
                  
                  {type === 'rsi' && indicators.rsiPeriods.map((p, idx) => (
                    <Line key={p} name={`RSI${p}`} type="monotone" dataKey={`rsi${p}`} stroke={["#ffffff", "#facc15", "#a855f7"][idx % 3]} strokeWidth={1.2} dot={false} isAnimationActive={false} />
                  ))}
                  
                  {type === 'macd' && (
                    <>
                      <Bar name="MACD_HIST" dataKey="macdHist" barSize={3} isAnimationActive={false}>
                        {processedData.map((entry: any, index: number) => <Cell key={`hist-${index}`} fill={entry.macdHist > 0 ? COLOR_UP : COLOR_DOWN} opacity={0.6} />)}
                      </Bar>
                      <Line name="MACD" type="monotone" dataKey="macdLine" stroke="#facc15" strokeWidth={1} dot={false} isAnimationActive={false} />
                      <Line name="SIGNAL" type="monotone" dataKey="macdSignal" stroke="#3b82f6" strokeWidth={1} dot={false} isAnimationActive={false} />
                    </>
                  )}

                  {type === 'kdj' && (
                    <>
                      <Line name="K" type="monotone" dataKey="kdjK" stroke="#ffffff" strokeWidth={1} dot={false} isAnimationActive={false} />
                      <Line name="D" type="monotone" dataKey="kdjD" stroke="#facc15" strokeWidth={1} dot={false} isAnimationActive={false} />
                      <Line name="J" type="monotone" dataKey="kdjJ" stroke="#a855f7" strokeWidth={1} dot={false} isAnimationActive={false} />
                    </>
                  )}
                  
                  <Brush dataKey="time" height={0} startIndex={viewRange.startIndex} endIndex={viewRange.endIndex} onChange={handleBrushChange} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          );
        })}

        <div className="h-[24px] mt-1 mb-1">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ left: 0, right: yAxisWidth, top: 0, bottom: 0 }}>
              <Brush dataKey="time" height={24} stroke="#10b981" fill="#0f172a" fillOpacity={0.8} startIndex={viewRange.startIndex} endIndex={viewRange.endIndex} onChange={handleBrushChange} tickFormatter={() => ''}>
                <ComposedChart>
                  <Area dataKey="close" fill="#10b981" fillOpacity={0.1} stroke="none" />
                </ComposedChart>
              </Brush>
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
