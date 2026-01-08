
import React, { useState } from 'react';
import { PriceAlert, WyckoffAnalysis } from '../types';
import { Bell, Trash2, Plus, Target, X } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  alerts: PriceAlert[];
  currentSymbol: string;
  currentPrice: number;
  onAddAlert: (alert: Omit<PriceAlert, 'id' | 'createdAt'>) => void;
  onRemoveAlert: (id: string) => void;
  analysis: WyckoffAnalysis | null;
}

export const AlertsDialog: React.FC<Props> = ({ 
  isOpen, onClose, alerts, currentSymbol, currentPrice, onAddAlert, onRemoveAlert, analysis 
}) => {
  const [targetPrice, setTargetPrice] = useState<string>(currentPrice.toString());
  const [label, setLabel] = useState('');
  
  if (!isOpen) return null;

  const currentSymbolAlerts = alerts.filter(a => a.symbol === currentSymbol);
  
  const handleAdd = () => {
    const price = parseFloat(targetPrice);
    if (isNaN(price)) return;
    
    // Automatically determine condition based on current price
    const condition = price > currentPrice ? 'above' : 'below';
    const conditionText = condition === 'above' ? '突破' : '跌破';
    
    onAddAlert({
      symbol: currentSymbol,
      targetPrice: price,
      condition,
      label: label || `价格${conditionText} ${price}`,
      active: true
    });
    setLabel('');
  };

  const handleAddWyckoff = () => {
    if (!analysis) return;
    
    // Support Alert
    onAddAlert({
      symbol: currentSymbol,
      targetPrice: analysis.keyLevels.support,
      condition: 'below',
      label: '跌破威科夫支撑位',
      active: true
    });

    // Resistance Alert
    onAddAlert({
      symbol: currentSymbol,
      targetPrice: analysis.keyLevels.resistance,
      condition: 'above',
      label: '突破威科夫阻力位',
      active: true
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-[#1e293b] border border-slate-600 rounded-xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
        
        <div className="p-4 border-b border-slate-700 flex justify-between items-center bg-[#0f172a]/50">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Bell className="w-5 h-5 text-indigo-400" />
            价格预警 <span className="text-slate-400 font-normal text-sm">({currentSymbol})</span>
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto custom-scrollbar flex-1">
          {/* Add New Alert Form */}
          <div className="space-y-3 bg-[#0f172a]/30 p-4 rounded-lg border border-slate-700/50">
             <div className="flex justify-between items-center text-xs text-slate-400 mb-1">
                <span>当前价格</span>
                <span className="font-mono text-white text-sm">{currentPrice.toFixed(2)}</span>
             </div>
             
             <div className="grid grid-cols-2 gap-3">
               <div>
                  <label className="text-xs text-slate-400 block mb-1.5">目标价格</label>
                  <input 
                    type="number" 
                    value={targetPrice}
                    onChange={(e) => setTargetPrice(e.target.value)}
                    className="w-full bg-[#0f172a] border border-slate-600 rounded px-3 py-2 text-sm text-white focus:border-indigo-500 outline-none transition-colors"
                    placeholder="0.00"
                  />
               </div>
               <div>
                  <label className="text-xs text-slate-400 block mb-1.5">备注 (选填)</label>
                  <input 
                    type="text" 
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    className="w-full bg-[#0f172a] border border-slate-600 rounded px-3 py-2 text-sm text-white focus:border-indigo-500 outline-none transition-colors"
                    placeholder="例如: 止损位"
                  />
               </div>
             </div>
             
             <button 
                onClick={handleAdd}
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold py-2.5 rounded shadow-lg shadow-indigo-500/20 flex items-center justify-center gap-2 transition-all mt-2"
             >
               <Plus className="w-4 h-4" /> 创建预警
             </button>
             
             {analysis && (
               <button 
                  onClick={handleAddWyckoff}
                  className="w-full bg-[#1e293b] hover:bg-slate-700 border border-slate-600 text-slate-300 text-xs font-medium py-2 rounded flex items-center justify-center gap-2 transition-colors"
               >
                 <Target className="w-3 h-3" /> 一键追踪威科夫关键位
               </button>
             )}
          </div>

          {/* Active Alerts List */}
          <div>
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">监控中的预警</h3>
            {currentSymbolAlerts.length === 0 ? (
              <div className="text-center py-8 text-slate-600 text-sm">
                暂无针对 {currentSymbol} 的预警
              </div>
            ) : (
              <div className="space-y-2">
                {currentSymbolAlerts.map(alert => (
                  <div key={alert.id} className="flex items-center justify-between p-3 bg-[#0f172a]/40 rounded border border-slate-700/50 hover:border-slate-600 transition-colors">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`text-xs px-2 py-0.5 rounded font-mono font-bold ${alert.condition === 'above' ? 'bg-emerald-900/30 text-emerald-400 border border-emerald-800/50' : 'bg-rose-900/30 text-rose-400 border border-rose-800/50'}`}>
                          {alert.condition === 'above' ? '>' : '<'} {alert.targetPrice}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 mt-1">{alert.label}</div>
                    </div>
                    
                    <button 
                      onClick={() => onRemoveAlert(alert.id)}
                      className="p-2 text-slate-500 hover:text-rose-400 hover:bg-rose-900/20 rounded transition-colors"
                      title="删除预警"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
