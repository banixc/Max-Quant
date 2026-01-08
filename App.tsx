
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { AVAILABLE_TICKERS, GLOBAL_INDICES, fetchStockData, searchStocks } from './services/stockService';
import { analyzeWyckoff } from './services/geminiService';
import { authService } from './services/authService';
import { MarketRegion, StockTicker, OHLCV, WyckoffAnalysis, StockInterval, StockRange, IndicatorSettings, PriceAlert, AppNotification, MainView, AIWeights, UserProfile, ChartMarker } from './types';
import { StockChart } from './components/CandlestickChart';
import { WyckoffPanel } from './components/WyckoffPanel';
import { AlertsDialog } from './components/AlertsDialog';
import { ToastContainer } from './components/Toast';
import { BacktestEngine } from './components/BacktestEngine';
import { AuthDialog } from './components/AuthDialog';
import { AdminPanel } from './components/AdminPanel';
import { IndicatorSettingsDialog } from './components/IndicatorSettingsDialog';
import { Search, Loader2, Bell, Heart, Cpu, BarChart3, Activity, User, LogOut, ShieldAlert, Settings2, Globe, Plus, AlertCircle, RefreshCw, Settings, ChevronLeft, ChevronRight, X, ShieldCheck, Zap, TrendingUp, Layers, Shield } from 'lucide-react';

const DEFAULT_INDICATORS: IndicatorSettings = {
  ma: true,
  maPeriods: [5, 10, 20],
  ema: false,
  emaPeriods: [5, 10, 20, 50, 120, 250],
  sar: false,
  sarParams: { step: 0.02, maxStep: 0.2 },
  boll: false,
  bollParams: { period: 20, stdDev: 2 },
  rsi: false,
  rsiPeriods: [6, 12, 24],
  macd: false,
  macdParams: { fast: 12, slow: 26, signal: 9 },
  kdj: false,
  kdjParams: { n: 9, m1: 3, m2: 3 },
  volProfile: false,
  activeSubCharts: []
};

const DEFAULT_FAVORITES = AVAILABLE_TICKERS.map(t => t.symbol);

const BrandLogo: React.FC<{ isAnalyzing?: boolean }> = ({ isAnalyzing }) => (
  <div className="relative group cursor-pointer">
    <div className={`absolute -inset-1 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-lg blur opacity-20 group-hover:opacity-40 transition duration-500 ${isAnalyzing ? 'animate-pulse opacity-50' : ''}`}></div>
    <div className="relative flex items-center justify-center w-9 h-9 sm:w-11 sm:h-11 bg-[#0f172a] border border-blue-500/20 rounded-lg shadow-2xl overflow-hidden">
      <div className="absolute inset-1.5 bg-gradient-to-br from-blue-500/10 to-indigo-700/10" style={{ clipPath: 'polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)' }}></div>
      <svg viewBox="0 0 24 24" className={`relative z-10 w-6 h-6 sm:w-7 sm:h-7 transition-all duration-700 ${isAnalyzing ? 'scale-90' : 'group-hover:scale-110'}`} fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M4 18V6L12 14L20 6V18" stroke="url(#mq-gradient-blue)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={isAnalyzing ? 'animate-pulse' : ''} />
        <circle cx="16" cy="16" r="4" stroke="currentColor" strokeWidth="2" className="text-blue-400" />
        <path d="M19 19L21 21" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="text-blue-400" />
        <defs><linearGradient id="mq-gradient-blue" x1="4" y1="6" x2="20" y2="18" gradientUnits="userSpaceOnUse"><stop stopColor="#3b82f6" /><stop offset="1" stopColor="#6366f1" /></linearGradient></defs>
      </svg>
      {isAnalyzing && <div className="absolute inset-0 bg-gradient-to-b from-transparent via-blue-500/20 to-transparent h-1/2 w-full animate-bounce opacity-50"></div>}
      <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[radial-gradient(#3b82f6_1px,transparent_1px)] [background-size:4px_4px]"></div>
    </div>
  </div>
);

const App: React.FC = () => {
  const [user, setUser] = useState<UserProfile | null>(authService.getCurrentUser());
  const [selectedTicker, setSelectedTicker] = useState<StockTicker>(AVAILABLE_TICKERS[0]);
  const [stockData, setStockData] = useState<OHLCV[]>([]);
  const [analysis, setAnalysis] = useState<WyckoffAnalysis | null>(null);
  const [activeMarkers, setActiveMarkers] = useState<ChartMarker[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'watchlist' | 'market'>('watchlist');
  const [mainView, setMainView] = useState<MainView>('analysis');
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);
  const [isAlertsOpen, setIsAlertsOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [favorites, setFavorites] = useState<string[]>(DEFAULT_FAVORITES);
  
  const [tickerMetadata, setTickerMetadata] = useState<Record<string, StockTicker>>(() => {
    const initial: Record<string, StockTicker> = {};
    [...AVAILABLE_TICKERS, ...GLOBAL_INDICES].forEach(t => { initial[t.symbol] = t; });
    return initial;
  });
  
  const [selectedInterval, setSelectedInterval] = useState<StockInterval>('1d');
  const [selectedRange, setSelectedRange] = useState<StockRange | undefined>(undefined);
  const [indicators, setIndicators] = useState<IndicatorSettings>(DEFAULT_INDICATORS);
  const [localTickerWeights, setLocalTickerWeights] = useState<Record<string, AIWeights>>({});
  const [panelWeightMode, setPanelWeightMode] = useState<'standard' | 'optimized' | 'custom'>('standard');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<StockTicker[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    const updatePending = () => {
      if (user && user.role === 'admin') setPendingCount(authService.getPendingUsers().length);
    };
    updatePending();
    const intervalId = setInterval(updatePending, 30000); 
    return () => clearInterval(intervalId);
  }, [user]);

  useEffect(() => {
    if (user) {
      setFavorites(user.settings.favorites || DEFAULT_FAVORITES);
      setIndicators(user.settings.indicators || DEFAULT_INDICATORS);
      setLocalTickerWeights(user.settings.tickerWeights || {});
    }
  }, [user]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (searchQuery.trim().length > 0) {
        setIsSearching(true);
        try {
          const results = await searchStocks(searchQuery);
          setSearchResults(results);
          setTickerMetadata(prev => {
            const next = { ...prev };
            results.forEach(r => { next[r.symbol] = r; });
            return next;
          });
        } catch (err) { console.error("Search failed", err); }
        finally { setIsSearching(false); }
      } else { setSearchResults([]); }
    }, 400);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const toggleIndicator = (key: keyof IndicatorSettings) => {
    const subCharts = ['rsi', 'macd', 'kdj'];
    setIndicators(prev => {
      const isActive = !prev[key as any];
      if (subCharts.includes(key as string)) {
        let newActiveSubCharts = [...prev.activeSubCharts];
        if (isActive) { if (!newActiveSubCharts.includes(key as any)) newActiveSubCharts.push(key as any); }
        else { newActiveSubCharts = newActiveSubCharts.filter(item => item !== key); }
        return { ...prev, [key]: isActive, activeSubCharts: newActiveSubCharts as any };
      }
      return { ...prev, [key]: isActive };
    });
  };

  const handleSaveIndicators = (newSettings: IndicatorSettings) => {
    setIndicators(newSettings);
    setNotifications(prev => [...prev, { id: Math.random().toString(), title: '配置已更新', message: '指标参数已成功同步', type: 'success' }]);
  };

  const loadTickerData = useCallback(async (ticker: StockTicker, tf: StockInterval, range?: StockRange) => {
    setLoadingData(true);
    setError(null);
    setAnalysis(null); 
    setActiveMarkers([]);
    try {
      const data = await fetchStockData(ticker, tf, range);
      setStockData(data);
      setLastUpdated(new Date());
    } catch { setError("行情服务器繁忙，请刷新重试"); }
    finally { setLoadingData(false); }
  }, []);

  useEffect(() => {
    if (mainView === 'analysis') loadTickerData(selectedTicker, selectedInterval, selectedRange);
  }, [selectedTicker, selectedInterval, selectedRange, mainView, loadTickerData]);

  const toggleFavorite = () => {
    const isFav = favorites.includes(selectedTicker.symbol);
    const newFavorites = isFav ? favorites.filter(s => s !== selectedTicker.symbol) : [...favorites, selectedTicker.symbol];
    setFavorites(newFavorites);
    setNotifications(prev => [...prev, { id: Math.random().toString(), title: isFav ? '移出自选' : '加入自选', message: `${selectedTicker.symbol} 操作成功`, type: 'info' }]);
  };

  const handleStartAnalysis = async (customWeights?: AIWeights, holdingCost?: number) => {
    if (!stockData || stockData.length < 30) {
      setNotifications(prev => [...prev, { id: Math.random().toString(), title: '分析失败', message: '数据样本不足', type: 'warning' }]);
      return;
    }
    setAnalyzing(true);
    try {
      const result = await analyzeWyckoff(selectedTicker.symbol, stockData, holdingCost);
      if (customWeights) result.weights = customWeights;
      setAnalysis(result);
      if (result.summary.includes("重试")) {
         setNotifications(prev => [...prev, { id: Math.random().toString(), title: '配额提醒', message: result.summary, type: 'warning' }]);
      } else {
         setNotifications(prev => [...prev, { id: Math.random().toString(), title: '分析完成', message: '专家级策略拟合报告已就绪', type: 'success' }]);
      }
    } catch (err: any) {
      setNotifications(prev => [...prev, { id: Math.random().toString(), title: '系统忙', message: '分析引擎请求过于频繁，请稍后再试。', type: 'warning' }]);
    } finally { setAnalyzing(false); }
  };

  const handleResetAnalysis = useCallback(() => {
    setAnalysis(null);
    setActiveMarkers([]);
  }, []);

  // Handle Deploy from Backtest Engine to Analysis Terminal
  const handleOptimizationDeploy = useCallback((optimizedWeights: AIWeights) => {
    setLocalTickerWeights(prev => ({ ...prev, [selectedTicker.symbol]: optimizedWeights }));
    setMainView('analysis');
    setPanelWeightMode('optimized');
    setNotifications(prev => [...prev, { id: Math.random().toString(), title: '策略部署成功', message: 'AI 优化因子已加载到分析终端，请点击“启动深度拟合”使用', type: 'success' }]);
  }, [selectedTicker.symbol]);

  const handleManualFetchInBacktest = useCallback(async (symbol: string, interval: StockInterval, range: StockRange) => {
    const ticker = tickerMetadata[symbol];
    if (ticker) {
      await loadTickerData(ticker, interval, range);
    }
  }, [tickerMetadata, loadTickerData]);

  const currentPrice = stockData.length > 0 ? stockData[stockData.length - 1].close : 0;
  const isSelectedFavorite = favorites.includes(selectedTicker.symbol);
  const tickerOptimizedWeights = useMemo(() => localTickerWeights[selectedTicker.symbol], [selectedTicker.symbol, localTickerWeights]);
  const intervalOptions: StockInterval[] = ['1m', '5m', '15m', '30m', '1h', '2h', '3h', '4h', '1d', '1wk'];
  
  const watchlistItems = useMemo(() => favorites.map(symbol => tickerMetadata[symbol] || { symbol, name: symbol, region: MarketRegion.OTHER, currency: '--' }), [favorites, tickerMetadata]);

  return (
    <div className="min-h-screen bg-[#060b14] text-slate-200 font-sans flex flex-col overflow-hidden">
      <ToastContainer notifications={notifications} onDismiss={(id) => setNotifications(p => p.filter(n => n.id !== id))} />
      <AuthDialog isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} onSuccess={setUser} />
      <AdminPanel isOpen={isAdminOpen && user?.role === 'admin'} onClose={() => setIsAdminOpen(false)} />
      <IndicatorSettingsDialog isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} settings={indicators} onSave={handleSaveIndicators} />
      <AlertsDialog isOpen={isAlertsOpen} onClose={() => setIsAlertsOpen(false)} alerts={alerts} currentSymbol={selectedTicker.symbol} currentPrice={currentPrice} onAddAlert={() => {}} onRemoveAlert={() => {}} analysis={analysis} />

      <header className="bg-[#121924] border-b border-slate-800 h-14 flex items-center justify-between px-3 sm:px-4 shrink-0 shadow-lg z-40">
        <div className="flex items-center gap-2 sm:gap-6 overflow-hidden">
          <div className="flex items-center gap-4 shrink-0">
            <BrandLogo isAnalyzing={analyzing} />
            <div className="flex flex-col">
              <h1 className="text-base sm:text-lg font-black tracking-tighter text-white uppercase truncate hidden sm:block italic leading-none">Max Quant</h1>
              <span className="text-[8px] font-bold text-blue-500 uppercase tracking-[0.2em] mt-1 hidden sm:block opacity-80">Quantum Alpha Terminal</span>
            </div>
          </div>
          <nav className="flex gap-1 sm:gap-4 text-xs sm:text-sm font-bold h-full shrink-0 ml-2">
            <button onClick={() => setMainView('analysis')} className={`flex items-center gap-1.5 px-2 sm:px-3 transition-all ${mainView === 'analysis' ? 'text-blue-400 border-b-2 border-blue-500 h-14 bg-blue-500/5' : 'text-slate-400 hover:text-white h-14'}`}>
              <Activity className="w-4 h-4" /> <span>策略分析</span>
            </button>
            <button onClick={() => setMainView('backtest')} className={`flex items-center gap-1.5 px-2 sm:px-3 transition-all ${mainView === 'backtest' ? 'text-blue-400 border-b-2 border-blue-500 h-14 bg-blue-500/5' : 'text-slate-400 hover:text-white h-14'}`}>
              <BarChart3 className="w-4 h-4" /> <span>量化回测</span>
            </button>
          </nav>
        </div>
        
        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
           {user ? (
              <div className="flex items-center gap-2 sm:gap-3">
                 {user.role === 'admin' && (
                    <button onClick={() => setIsAdminOpen(true)} className="relative flex items-center gap-2 px-3 py-1.5 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 rounded-lg text-xs font-black text-blue-400 transition-all group">
                      <ShieldCheck className="w-4 h-4 group-hover:scale-110 transition-transform" />
                      <span className="hidden sm:inline">终端控制台</span>
                      {pendingCount > 0 && <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-rose-500 text-white text-[10px] flex items-center justify-center rounded-full font-black animate-pulse">{pendingCount}</span>}
                    </button>
                 )}
                 <div className="flex flex-col items-end mr-1 hidden sm:flex">
                    <span className="text-[10px] font-black text-white leading-none tracking-tight">{user.username}</span>
                    <span className={`text-[8px] font-bold uppercase ${user.role === 'admin' ? 'text-blue-500' : 'text-slate-500'}`}>{user.role}</span>
                 </div>
                 <button onClick={() => { authService.logout(); setUser(null); }} className="p-2 text-slate-500 hover:text-rose-500 bg-slate-800/50 rounded-lg transition-colors"><LogOut className="w-4 h-4" /></button>
              </div>
            ) : (
              <button onClick={() => setIsAuthOpen(true)} className="px-3 sm:px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-black shadow-lg shadow-blue-600/20 transition-all">
                <User className="w-3.5 h-3.5 sm:mr-2 inline" /> <span className="hidden sm:inline">登录 Alpha 席位</span>
              </button>
            )}
        </div>
      </header>

      <main className="flex-1 p-1 sm:p-2 grid grid-cols-1 lg:grid-cols-12 gap-1 sm:gap-2 overflow-hidden">
        <div className="lg:col-span-2 bg-[#121924] rounded-xl border border-slate-800 flex flex-col shadow-xl overflow-hidden order-first h-48 lg:h-auto shrink-0">
          <div className="p-2 border-b border-slate-800 shrink-0">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-500" />
              <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="检索标的代码/名称" className="w-full bg-[#060b14] border border-slate-700 rounded-lg pl-8 pr-8 py-2 text-xs text-white focus:border-blue-500 outline-none transition-all placeholder:text-slate-700 font-medium" />
            </div>
          </div>
          <div className="flex border-b border-slate-800 shrink-0">
            <button onClick={() => { setActiveTab('watchlist'); setSearchQuery(''); }} className={`flex-1 py-2.5 text-[10px] font-black uppercase tracking-widest ${activeTab === 'watchlist' && !searchQuery ? 'text-blue-400 bg-blue-500/5 border-b-2 border-blue-500' : 'text-slate-500'}`}>自选</button>
            <button onClick={() => { setActiveTab('market'); setSearchQuery(''); }} className={`flex-1 py-2.5 text-[10px] font-black uppercase tracking-widest ${activeTab === 'market' && !searchQuery ? 'text-blue-400 bg-blue-500/5 border-b-2 border-blue-500' : 'text-slate-500'}`}>核心指数</button>
          </div>
          <div className="flex-1 overflow-y-auto custom-scrollbar">
            {searchQuery ? (
              isSearching ? <div className="p-4 flex flex-col items-center justify-center text-slate-600 gap-2"><Loader2 className="w-4 h-4 animate-spin" /><span className="text-[10px] font-bold uppercase">正在检索全网数据...</span></div> :
              searchResults.length > 0 ? searchResults.map(t => (
                <div key={t.symbol} onClick={() => { setSelectedTicker(t); setSearchQuery(''); }} className={`p-3 border-b border-slate-800/50 cursor-pointer hover:bg-slate-800/80 transition-all ${selectedTicker.symbol === t.symbol ? 'bg-blue-900/30 border-l-4 border-l-blue-500' : ''}`}>
                   <div className="flex justify-between items-start"><div className="text-xs font-black text-slate-200">{t.symbol}</div><div className="text-[8px] px-1 bg-slate-800 rounded text-slate-500 font-bold">{t.region}</div></div>
                   <div className="text-[10px] text-slate-500 truncate mt-1">{t.name}</div>
                </div>
              )) : <div className="p-6 text-center text-[10px] text-slate-600 font-bold uppercase">未匹配标的</div>
            ) : (
              (activeTab === 'watchlist' ? watchlistItems : GLOBAL_INDICES).map(t => (
                <div key={t.symbol} onClick={() => setSelectedTicker(t)} className={`p-3 border-b border-slate-800/50 cursor-pointer hover:bg-slate-800/80 transition-all ${selectedTicker.symbol === t.symbol ? 'bg-blue-900/30 border-l-4 border-l-blue-500' : ''}`}>
                   <div className="text-xs font-black text-slate-200">{t.symbol}</div>
                   <div className="text-[10px] text-slate-500 mt-0.5">{t.name}</div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-10 flex flex-col gap-1 sm:gap-2 overflow-hidden">
          {mainView === 'analysis' ? (
            <div className="grid grid-cols-1 lg:grid-cols-10 gap-2 h-full overflow-hidden">
              <div className="lg:col-span-7 flex flex-col gap-1 sm:gap-2 overflow-hidden">
                <div className="bg-[#121924] p-1 rounded-xl border border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center gap-1 sm:justify-between shadow-md overflow-hidden shrink-0">
                  <div className="flex items-center overflow-x-auto no-scrollbar scroll-smooth gap-1 p-1">
                    {intervalOptions.map(tf => (
                      <button key={tf} onClick={() => setSelectedInterval(tf)} className={`px-4 py-1.5 text-[10px] font-black rounded-lg transition-all shrink-0 ${selectedInterval === tf ? 'bg-blue-600 text-white shadow-lg' : 'text-slate-500 hover:bg-slate-800'}`}>{tf.toUpperCase()}</button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1 p-1 sm:bg-transparent rounded-lg sm:rounded-none">
                    <div className="flex-1 overflow-x-auto no-scrollbar scroll-smooth flex gap-1 items-center">
                      {['ma', 'ema', 'boll', 'rsi', 'macd', 'kdj', 'sar'].map(ind => (
                        <button key={ind} onClick={() => toggleIndicator(ind as any)} className={`px-3 py-1.5 text-[10px] font-bold rounded-lg transition-all shrink-0 ${indicators[ind as keyof IndicatorSettings] ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' : 'text-slate-500 hover:bg-slate-800 border border-transparent'}`}>{ind.toUpperCase()}</button>
                      ))}
                    </div>
                    <button onClick={() => setIsSettingsOpen(true)} className="p-2 text-slate-500 hover:text-white transition-colors shrink-0"><Settings className="w-4 h-4" /></button>
                  </div>
                </div>

                <div className="bg-[#121924] p-3 sm:p-5 rounded-xl border border-slate-800 flex flex-col flex-1 shadow-2xl overflow-hidden min-h-0 relative">
                  <div className="flex justify-between items-start mb-2 sm:mb-4 shrink-0 z-10">
                    <div className="flex items-center gap-2 sm:gap-4">
                       <h2 className="text-lg sm:text-2xl font-black text-white tracking-tighter truncate">{selectedTicker.name} <span className="text-[10px] sm:text-sm font-mono text-slate-600 block sm:inline">{selectedTicker.symbol}</span></h2>
                       <button onClick={toggleFavorite} className={`p-1.5 sm:p-2 rounded-full transition-all ${isSelectedFavorite ? 'text-rose-500' : 'text-slate-700 hover:text-slate-500'}`}><Heart className={`w-5 h-5 sm:w-6 h-6 ${isSelectedFavorite ? 'fill-current' : ''}`} /></button>
                    </div>
                    <div className="text-right">
                       <div className="text-xl sm:text-3xl font-mono font-black text-white tracking-tighter">{currentPrice ? currentPrice.toFixed(2) : '--'}</div>
                       <div className="text-[8px] sm:text-[10px] text-slate-500 font-bold uppercase tracking-[0.2em] italic">Alpha Stream Live</div>
                    </div>
                  </div>
                  <div className="flex-1 min-h-0">
                    {loadingData ? <div className="h-full flex flex-col items-center justify-center text-blue-500"><Loader2 className="w-12 h-12 animate-spin" /></div> :
                     error ? <div className="h-full flex flex-col items-center justify-center text-rose-500 gap-3"><AlertCircle className="w-10 h-10" /><p className="text-xs sm:text-sm font-bold px-6 text-center">{error}</p><button onClick={() => loadTickerData(selectedTicker, selectedInterval)} className="px-6 py-2 bg-slate-800 rounded-lg text-xs font-black"><RefreshCw className="w-4 h-4 mr-2 inline" /> 重新引导流</button></div> :
                     <StockChart data={stockData} analysis={analysis} indicators={indicators} markers={activeMarkers} ticker={selectedTicker.symbol} />}
                  </div>
                  <div className="absolute top-0 right-0 p-1 opacity-20 pointer-events-none select-none">
                     <span className="text-[6px] font-black uppercase text-slate-700">Max Quant Professional Edition</span>
                  </div>
                </div>
              </div>
              <div className="lg:col-span-3 h-full overflow-hidden shrink-0">
                <WyckoffPanel 
                  analysis={analysis} 
                  loading={analyzing} 
                  tickerName={selectedTicker.symbol} 
                  onStartAnalysis={handleStartAnalysis} 
                  onMarkersUpdate={setActiveMarkers}
                  onResetAnalysis={handleResetAnalysis}
                  optimizedWeights={tickerOptimizedWeights} 
                  externalWeightMode={panelWeightMode} 
                  onWeightModeReset={() => setPanelWeightMode('standard')} 
                />
              </div>
            </div>
          ) : (
            <BacktestEngine data={stockData} ticker={selectedTicker.symbol} tickerName={selectedTicker.name} interval={selectedInterval} loadingData={loadingData} loadError={error} lastUpdated={lastUpdated} onOptimize={handleOptimizationDeploy} onRangeChange={setSelectedRange} onIntervalChange={setSelectedInterval} onFetchData={handleManualFetchInBacktest} />
          )}
        </div>
      </main>
    </div>
  );
};

export default App;
