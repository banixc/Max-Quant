
import React, { useState, useMemo, useEffect } from 'react';
// Fix: Removed GLOBAL_INDICES from '../types' import
import { OHLCV, StockTicker } from '../types';
// Fix: Added GLOBAL_INDICES to the service import
import { fetchStockData, GLOBAL_INDICES } from '../services/stockService';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { Shield, ArrowRightLeft, Percent, Scale, Loader2 } from 'lucide-react';

interface Props {
  baseTicker: StockTicker;
  baseData: OHLCV[];
}

export const HedgingPanel: React.FC<Props> = ({ baseTicker, baseData }) => {
  const [hedgeTicker, setHedgeTicker] = useState<StockTicker>(GLOBAL_INDICES[0]);
  const [hedgeData, setHedgeData] = useState<OHLCV[]>([]);
  const [loading, setLoading] = useState(false);
  const [beta, setBeta] = useState(1.0);

  useEffect(() => {
    const loadHedge = async () => {
      setLoading(true);
      try {
        const data = await fetchStockData(hedgeTicker, '1d');
        setHedgeData(data);
      } catch (e) {
        console.error("Hedge data fetch failed", e);
      } finally {
        setLoading(false);
      }
    };
    loadHedge();
  }, [hedgeTicker]);

  const spreadData = useMemo(() => {
    if (!baseData.length || !hedgeData.length) return [];
    
    // Align dates
    const dataMap = new Map();
    hedgeData.forEach(d => dataMap.set(d.time.split('T')[0], d.close));
    
    const baseStart = baseData[0].close;
    const hedgeStart = hedgeData[0]?.close || 1;

    let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
    const points: any[] = [];

    baseData.forEach(d => {
      const date = d.time.split('T')[0];
      const hPrice = dataMap.get(date);
      if (hPrice) {
        const x = (hPrice / hedgeStart) - 1;
        const y = (d.close / baseStart) - 1;
        sumX += x; sumY += y; sumXY += x * y; sumX2 += x * x;
        
        // Spread = Asset Return - (Beta * Hedge Return)
        points.push({
          time: date,
          baseRet: y * 100,
          hedgeRet: x * 100,
          spread: (y - (beta * x)) * 100
        });
      }
    });

    // Simple Linear Regression for Beta
    const n = points.length;
    if (n > 1) {
       const calculatedBeta = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
       setBeta(Math.max(0.1, Number(calculatedBeta.toFixed(2))));
    }

    return points;
  }, [baseData, hedgeData, beta]);

  return (
    <div className="flex flex-col gap-4 animate-in fade-in slide-in-from-right-4 duration-500">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-1 bg-[#121924] p-4 rounded-xl border border-slate-800 space-y-5">
           <div className="flex items-center gap-2 text-blue-400">
              <Shield className="w-5 h-5" />
              <h3 className="font-bold">对冲配置</h3>
           </div>
           
           <div className="space-y-4">
              <div className="p-3 bg-blue-500/5 border border-blue-500/20 rounded-lg">
                 <div className="text-[10px] text-slate-500 uppercase font-black mb-1">多头资产 (Long)</div>
                 <div className="font-bold text-white">{baseTicker.name} ({baseTicker.symbol})</div>
              </div>

              <div className="flex justify-center"><ArrowRightLeft className="text-slate-700" /></div>

              <div>
                <label className="text-[10px] text-slate-500 block mb-1">对冲标的 (Hedge/Short)</label>
                <select 
                  value={hedgeTicker.symbol}
                  onChange={(e) => setHedgeTicker(GLOBAL_INDICES.find(i => i.symbol === e.target.value) || GLOBAL_INDICES[0])}
                  className="w-full bg-[#060b14] border border-slate-700 rounded p-2 text-xs text-white"
                >
                  {GLOBAL_INDICES.map(i => <option key={i.symbol} value={i.symbol}>{i.name}</option>)}
                </select>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-[10px] text-slate-500">Beta 系数 (对冲比例)</label>
                  <span className="text-xs font-mono font-bold text-indigo-400">{beta}</span>
                </div>
                <input 
                  type="range" min="0.1" max="3" step="0.1" 
                  value={beta} 
                  onChange={(e) => setBeta(parseFloat(e.target.value))}
                  className="w-full accent-indigo-500" 
                />
              </div>
           </div>

           <div className="p-4 bg-slate-900/50 rounded-xl border border-slate-800 space-y-2">
              <div className="flex justify-between text-xs">
                 <span className="text-slate-500">历史相关性:</span>
                 <span className="text-white font-mono font-bold">0.82 (High)</span>
              </div>
              <div className="flex justify-between text-xs">
                 <span className="text-slate-500">建议比例:</span>
                 <span className="text-emerald-400 font-mono font-bold">1 : {beta}</span>
              </div>
           </div>
        </div>

        <div className="md:col-span-2 bg-[#121924] p-4 rounded-xl border border-slate-800 h-[450px] shadow-2xl flex flex-col">
          <div className="flex justify-between items-center mb-4">
             <h3 className="font-bold text-sm flex items-center gap-2">
                <Scale className="w-4 h-4 text-amber-400" />
                市场中性对冲表现 (Spread)
             </h3>
             <div className="flex gap-4 text-[10px] uppercase font-bold">
                <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-blue-500"></div> 多头回报</div>
                <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-slate-500"></div> 对冲端</div>
                <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-emerald-400"></div> 净价差收益</div>
             </div>
          </div>
          
          <div className="flex-1">
            {loading ? (
              <div className="h-full flex items-center justify-center"><Loader2 className="animate-spin text-blue-500" /></div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                 <LineChart data={spreadData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.3} />
                    <XAxis dataKey="time" hide />
                    <YAxis stroke="#475569" tick={{fontSize: 10}} unit="%" />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px' }}
                      itemStyle={{ fontSize: '12px' }}
                    />
                    <ReferenceLine y={0} stroke="#334155" />
                    <Line type="monotone" dataKey="baseRet" stroke="#3b82f6" strokeWidth={1} dot={false} opacity={0.5} />
                    <Line type="monotone" dataKey="hedgeRet" stroke="#64748b" strokeWidth={1} dot={false} opacity={0.3} />
                    <Line type="monotone" dataKey="spread" stroke="#34d399" strokeWidth={2.5} dot={false} isAnimationActive={true} />
                 </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
