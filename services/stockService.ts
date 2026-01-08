
import { MarketRegion, OHLCV, StockTicker, StockInterval, StockRange } from '../types';

export const AVAILABLE_TICKERS: StockTicker[] = [
  { symbol: 'US.NVDA', name: '英伟达', region: MarketRegion.US, currency: 'USD' },
  { symbol: 'US.TSLA', name: '特斯拉', region: MarketRegion.US, currency: 'USD' },
  { symbol: 'US.AAPL', name: '苹果', region: MarketRegion.US, currency: 'USD' },
  { symbol: 'US.MSFT', name: '微软', region: MarketRegion.US, currency: 'USD' },
  { symbol: 'US.AMZN', name: '亚马逊', region: MarketRegion.US, currency: 'USD' },
  { symbol: 'US.GOOGL', name: '谷歌', region: MarketRegion.US, currency: 'USD' },
  { symbol: 'US.META', name: 'Meta', region: MarketRegion.US, currency: 'USD' },
];

export const GLOBAL_INDICES: StockTicker[] = [
  { symbol: 'US.^GSPC', name: '标普500指数', region: MarketRegion.US, currency: 'USD' },
  { symbol: 'US.^DJI', name: '道琼斯指数', region: MarketRegion.US, currency: 'USD' },
  { symbol: 'US.^IXIC', name: '纳斯达克指数', region: MarketRegion.US, currency: 'USD' },
  { symbol: 'HK.^HSI', name: '恒生指数', region: MarketRegion.HK, currency: 'HKD' },
  { symbol: 'HK.^HSTECH', name: '恒生科技指数', region: MarketRegion.HK, currency: 'HKD' },
  { symbol: 'CN.000001.SS', name: '上证指数', region: MarketRegion.CN, currency: 'CNY' },
  { symbol: 'CN.399001.SZ', name: '深证成指', region: MarketRegion.CN, currency: 'CNY' },
  { symbol: 'JP.^N225', name: '日经225', region: MarketRegion.JP, currency: 'JPY' },
  { symbol: 'US.NQ=F', name: '纳指100期货', region: MarketRegion.US, currency: 'USD' },
  { symbol: 'COMM.XAUUSD=X', name: '现货黄金', region: MarketRegion.COMMODITY, currency: 'USD' },
  { symbol: 'CRYPTO.BTC-USD', name: '比特币', region: MarketRegion.CRYPTO, currency: 'USD' },
];

// --- 1. Symbol Mapping Logic (App <-> Yahoo) ---

/**
 * 将 App 内部代号 (如 HK.0700) 转换为 Yahoo API 所需代号 (如 0700.HK)
 */
const toYahooSymbol = (internalSymbol: string): string => {
  if (!internalSymbol) return '';

  // 1. 处理指数 (通常含 ^)
  // App 中可能是 US.^GSPC, HK.^HSI
  if (internalSymbol.includes('^')) {
      const parts = internalSymbol.split('.');
      return parts[parts.length - 1]; // 取最后一部分，如 ^GSPC
  }

  // 2. 处理加密货币和期货
  if (internalSymbol.includes('=F') || internalSymbol.includes('=X')) {
      const parts = internalSymbol.split('.');
      return parts[parts.length - 1];
  }

  // 3. 处理区域前缀
  // 移除 US. 前缀 (US.AAPL -> AAPL)
  if (internalSymbol.startsWith('US.')) {
      return internalSymbol.replace('US.', '');
  }

  // 港股: HK.0700 -> 0700.HK
  if (internalSymbol.startsWith('HK.')) {
      let code = internalSymbol.replace('HK.', '');
      // 移除可能已存在的 .HK (防止重复)
      code = code.replace('.HK', '');
      // Yahoo 港股通常是4位数字，前补0
      return `${code.padStart(4, '0')}.HK`;
  }

  // A股: CN.600519 -> 600519.SS
  if (internalSymbol.startsWith('CN.')) {
      const code = internalSymbol.replace('CN.', '');
      // 如果已经带有 .SS 或 .SZ 后缀，直接使用
      if (code.includes('.SS') || code.includes('.SZ')) return code;
      // 否则默认尝试 SS (虽然不严谨，但在 fetch 阶段通常由 Search 结果提供完整后缀)
      return `${code}.SS`; 
  }

  // 日股: JP.7203 -> 7203.T
  if (internalSymbol.startsWith('JP.')) {
      const code = internalSymbol.replace('JP.', '');
      return code.includes('.T') ? code : `${code}.T`;
  }

  // 加密货币: CRYPTO.BTC-USD -> BTC-USD
  if (internalSymbol.startsWith('CRYPTO.')) {
      return internalSymbol.replace('CRYPTO.', '');
  }

  // 默认直接返回
  return internalSymbol;
};

/**
 * 将 Yahoo 搜索结果 (如 0700.HK) 转换为 App 内部格式 (如 HK.0700)
 */
const fromYahooSymbol = (yahooSymbol: string, quoteType?: string): { symbol: string, region: MarketRegion } => {
    let region = MarketRegion.US;
    let symbol = yahooSymbol;

    if (yahooSymbol.endsWith('.HK')) {
        region = MarketRegion.HK;
        // 0700.HK -> HK.0700
        symbol = `HK.${yahooSymbol.replace('.HK', '')}`;
    } else if (yahooSymbol.endsWith('.SS') || yahooSymbol.endsWith('.SZ')) {
        region = MarketRegion.CN;
        // 600519.SS -> CN.600519.SS (保留后缀以区分交易所)
        symbol = `CN.${yahooSymbol}`; 
    } else if (yahooSymbol.endsWith('.T')) {
        region = MarketRegion.JP;
        symbol = `JP.${yahooSymbol.replace('.T', '')}`;
    } else if (quoteType === 'CRYPTOCURRENCY') {
        region = MarketRegion.CRYPTO;
        symbol = `CRYPTO.${yahooSymbol}`;
    } else if (yahooSymbol.startsWith('^')) {
        if (yahooSymbol === '^HSI') { region = MarketRegion.HK; symbol = 'HK.^HSI'; }
        else if (yahooSymbol === '^N225') { region = MarketRegion.JP; symbol = 'JP.^N225'; }
        else if (yahooSymbol.includes('.SS')) { region = MarketRegion.CN; symbol = `CN.${yahooSymbol}`; }
        else { region = MarketRegion.US; symbol = `US.${yahooSymbol}`; }
    } else {
        // 默认为美股
        region = MarketRegion.US;
        symbol = `US.${yahooSymbol}`;
    }
    return { symbol, region };
};

// --- 2. Network / Proxy Service ---

async function fetchViaProxy(targetUrl: string): Promise<any> {
    const encodedUrl = encodeURIComponent(targetUrl);
    
    // 定义代理列表 (优先级从高到低)
    const strategies = [
        // 1. Corsproxy.io: 通常最快，支持直接透传
        { url: `https://corsproxy.io/?${encodedUrl}`, type: 'direct' },
        // 2. AllOrigins: 备用，非常稳定，返回 raw 内容
        { url: `https://api.allorigins.win/raw?url=${encodedUrl}`, type: 'direct' }
    ];

    for (const strat of strategies) {
        try {
            const res = await fetch(strat.url);
            if (!res.ok) continue;
            
            const data = await res.json();
            // 简单的 Yahoo 错误检查
            if (data.chart && data.chart.error) throw new Error(data.chart.error.code);
            return data;
        } catch (e) {
            console.warn(`Proxy ${strat.url} failed, switching...`);
        }
    }
    throw new Error("无法连接到行情数据源，请检查网络或稍后重试");
}

// --- 3. Exported Services ---

export const searchStocks = async (query: string): Promise<StockTicker[]> => {
  if (!query || query.trim().length === 0) return [];

  // 清理用户可能手动输入的前缀，让 Yahoo 进行原生搜索
  const cleanQuery = query.replace(/^(US\.|HK\.|CN\.|JP\.|CRYPTO\.)/i, '');

  // 使用 v1 search 接口
  // quotesCount=20: 获取足够多的结果
  // newsCount=0: 不需要新闻
  const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${cleanQuery}&quotesCount=20&newsCount=0&enableFuzzyQuery=true`;

  try {
    const data = await fetchViaProxy(url);
    if (!data || !data.quotes) return [];

    return data.quotes
      .filter((q: any) => 
         q.symbol && 
         (q.quoteType === 'EQUITY' || q.quoteType === 'ETF' || q.quoteType === 'INDEX' || q.quoteType === 'CRYPTOCURRENCY' || q.quoteType === 'FUTURE')
      )
      .map((q: any) => {
        const { symbol, region } = fromYahooSymbol(q.symbol, q.quoteType);
        return {
          symbol,
          name: q.shortname || q.longname || q.symbol,
          region,
          currency: q.currency || 'USD'
        };
      });
  } catch (err) {
    console.error("Search failed:", err);
    return [];
  }
};

export const fetchStockData = async (ticker: StockTicker, interval: StockInterval = '1d', range?: StockRange): Promise<OHLCV[]> => {
  const yahooSymbol = toYahooSymbol(ticker.symbol);
  
  // Yahoo 不支持 2h/3h/4h，统一请求 1h，前端可自行聚合(目前简化处理)
  let requestInterval = interval;
  if (['2h', '3h', '4h'].includes(interval)) requestInterval = '1h';

  // 智能 Range 选择，防止请求过多无用数据导致超时
  let requestRange = range || '1y';
  if (!range) {
      if (['1m'].includes(interval)) requestRange = '7d'; // 1m 数据限制7天
      else if (['5m', '15m', '30m'].includes(interval)) requestRange = '1mo'; // 分钟级数据限制1月
      else if (['1h'].includes(interval)) requestRange = '1y'; // 小时级数据
      else requestRange = '2y'; // 日线及以上
  }

  // V8 Chart API
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${yahooSymbol}?interval=${requestInterval}&range=${requestRange}&events=div,split`;

  try {
    const data = await fetchViaProxy(url);
    const result = data.chart?.result?.[0];

    if (!result) throw new Error("Yahoo API returned empty result");

    const timestamps = result.timestamp || [];
    const quote = result.indicators?.quote?.[0];

    if (!quote) throw new Error("Missing quote data");

    const ohlcv: OHLCV[] = [];
    for (let i = 0; i < timestamps.length; i++) {
      if (timestamps[i] && quote.open[i] != null && quote.close[i] != null) {
        ohlcv.push({
          time: new Date(timestamps[i] * 1000).toISOString(),
          open: Number(quote.open[i]),
          high: Number(quote.high[i]),
          low: Number(quote.low[i]),
          close: Number(quote.close[i]),
          volume: Number(quote.volume[i] || 0)
        });
      }
    }

    // 简单处理 2h/3h/4h 的聚合逻辑 (如果需要)
    if (['2h', '3h', '4h'].includes(interval) && ohlcv.length > 0) {
        const h = parseInt(interval.replace('h', ''));
        const aggregated: OHLCV[] = [];
        for (let i = 0; i < ohlcv.length; i += h) {
            const chunk = ohlcv.slice(i, i + h);
            if (chunk.length === 0) continue;
            aggregated.push({
                time: chunk[0].time,
                open: chunk[0].open,
                high: Math.max(...chunk.map(c => c.high)),
                low: Math.min(...chunk.map(c => c.low)),
                close: chunk[chunk.length - 1].close,
                volume: chunk.reduce((sum, c) => sum + c.volume, 0)
            });
        }
        return aggregated;
    }

    return ohlcv;
  } catch (err) {
    console.error(`Fetch failed for ${ticker.symbol}:`, err);
    throw err;
  }
};
