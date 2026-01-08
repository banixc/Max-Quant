
import { OHLCV, BacktestResult, AIWeights, AIStrategyKey } from '../types';
import { calculateSMA, calculateEMA, calculateRSI, calculateMACD, calculateROC, calculateFractals } from './indicatorService';

const getWyckoffSignal = (data: OHLCV[], i: number, sma20: (number | null)[]) => {
  const current = data[i];
  const prev = data[i-1];
  if (!sma20[i]) return 0;
  if (current.close > sma20[i]! && current.close > current.open && current.volume > (prev?.volume || 0)) return 1;
  if (current.close < sma20[i]! && current.close < current.open && current.volume > (prev?.volume || 0)) return -1;
  return 0;
};

const getSMCSignal = (data: OHLCV[], i: number) => {
  const current = data[i];
  const lookback = data.slice(Math.max(0, i-5), i);
  if (lookback.length === 0) return 0;
  const localLow = Math.min(...lookback.map(d => d.low));
  const localHigh = Math.max(...lookback.map(d => d.high));
  if (current.close > localHigh && current.open < (data[i-1]?.close || 0)) return 1;
  if (current.close < localLow && current.open > (data[i-1]?.close || 0)) return -1;
  return 0;
};

const getElliottSignal = (data: OHLCV[], i: number, macdHist: (number | null)[]) => {
  if (!macdHist[i] || !macdHist[i-1]) return 0;
  if (macdHist[i]! > 0 && macdHist[i]! > macdHist[i-1]!) return 1;
  if (macdHist[i]! < 0 && macdHist[i]! < macdHist[i-1]!) return -1;
  return 0;
};

const getStatArbSignal = (data: OHLCV[], i: number, sma50: (number | null)[]) => {
  if (!sma50[i]) return 0;
  const price = data[i].close;
  const mean = sma50[i]!;
  const diff = (price - mean) / mean;
  if (diff < -0.05) return 1;
  if (diff > 0.05) return -1;
  return 0;
};

const getMLSimSignal = (data: OHLCV[], i: number, rsi: (number | null)[]) => {
  if (!rsi[i] || !data[i-1]) return 0;
  if (rsi[i]! > 55 && data[i].close > data[i-1].close) return 1;
  if (rsi[i]! < 45 && data[i].close < data[i-1].close) return -1;
  return 0;
};

// ChanLun Strategy (Simplified): Based on Bill Williams Fractals as proxy for "Fen Xing"
// Buy if price closes above the last "Top Fractal" (Breakout of valid top)
// Sell if price closes below the last "Bottom Fractal"
const getChanLunSignal = (data: OHLCV[], i: number, isTop: boolean[], isBottom: boolean[]) => {
  // Find last fractal
  let lastTopPrice = 0;
  let lastBottomPrice = 0;
  
  // Look back 20 periods for recent fractals
  for (let k = i - 2; k >= Math.max(0, i - 20); k--) {
    if (isTop[k] && lastTopPrice === 0) lastTopPrice = data[k].high;
    if (isBottom[k] && lastBottomPrice === 0) lastBottomPrice = data[k].low;
    if (lastTopPrice > 0 && lastBottomPrice > 0) break;
  }

  if (lastTopPrice > 0 && data[i].close > lastTopPrice) return 1; // Breakout Buy
  if (lastBottomPrice > 0 && data[i].close < lastBottomPrice) return -1; // Breakdown Sell
  
  return 0;
};

// Momentum Strategy: Based on ROC and Trend Alignment
const getMomentumSignal = (data: OHLCV[], i: number, roc: (number | null)[], sma20: (number | null)[]) => {
  if (!roc[i] || !sma20[i]) return 0;
  const rocVal = roc[i]!;
  const price = data[i].close;
  const ma = sma20[i]!;
  
  // Strong Momentum Up: ROC > 0 and Price > MA
  if (rocVal > 2 && price > ma) return 1;
  // Strong Momentum Down: ROC < 0 and Price < MA
  if (rocVal < -2 && price < ma) return -1;
  
  return 0;
};

export const runBacktest = (
  data: OHLCV[], 
  activeStrategies: AIStrategyKey[],
  weights: AIWeights
): BacktestResult => {
  const initialBalance = 100000;
  let balance = initialBalance;
  let positionSize = 0; // 当前持股数量
  const pnlData: any[] = [];
  const trades: any[] = [];
  
  if (!data || data.length < 50) {
    return {
      pnlData: [],
      trades: [],
      metrics: { totalReturn: 0, winRate: 0, maxDrawdown: 0, sharpeRatio: 0, totalTrades: 0 },
      optimizedWeights: { ...weights }
    };
  }

  const sma20 = calculateSMA(data, 20);
  const sma50 = calculateSMA(data, 50);
  const { histogram: macdHist } = calculateMACD(data);
  const rsi = calculateRSI(data, 14);
  const roc = calculateROC(data, 10);
  const { isTop, isBottom } = calculateFractals(data);

  const lookback = 50;
  let peakEquity = initialBalance;
  let maxDDPercent = 0;
  const dailyReturns: number[] = [];

  for (let i = lookback; i < data.length; i++) {
    const currentPrice = data[i].close;
    let combinedScore = 0;
    let totalActiveWeight = 0;

    activeStrategies.forEach(key => {
      let signalValue = 0;
      switch(key) {
        case 'wyckoff': signalValue = getWyckoffSignal(data, i, sma20); break;
        case 'smc': signalValue = getSMCSignal(data, i); break;
        case 'elliott': signalValue = getElliottSignal(data, i, macdHist); break;
        case 'statArb': signalValue = getStatArbSignal(data, i, sma50); break;
        case 'mlTrend': signalValue = getMLSimSignal(data, i, rsi); break;
        case 'chanLun': signalValue = getChanLunSignal(data, i, isTop, isBottom); break;
        case 'momentum': signalValue = getMomentumSignal(data, i, roc, sma20); break;
      }
      const weight = weights[key] || 0;
      combinedScore += signalValue * (weight / 100);
      totalActiveWeight += (weight / 100);
    });

    // Normalize signal if total weight > 0, otherwise 0
    const normalizedSignal = totalActiveWeight > 0 ? combinedScore / totalActiveWeight : 0;
    
    // 交易决策逻辑 (Threshold 0.4)
    if (normalizedSignal > 0.4 && positionSize === 0) {
      // 买入：全仓
      positionSize = balance / currentPrice;
      balance = 0;
      trades.push({ type: 'BUY', price: currentPrice, time: data[i].time, reason: "多因子共振看多" });
    } else if (normalizedSignal < -0.4 && positionSize > 0) {
      // 卖出：清仓
      const saleValue = positionSize * currentPrice;
      const profit = saleValue - (trades[trades.length - 1].price * positionSize);
      balance = saleValue;
      positionSize = 0;
      trades.push({ type: 'SELL', price: currentPrice, time: data[i].time, pnl: profit, reason: "趋势转弱或卖空信号" });
    }

    const currentEquity = balance + (positionSize * currentPrice);
    
    // 更新净值数据
    pnlData.push({ time: data[i].time, balance, equity: currentEquity });

    // 计算最大回撤 (Peak to Trough)
    if (currentEquity > peakEquity) peakEquity = currentEquity;
    const currentDD = ((peakEquity - currentEquity) / peakEquity) * 100;
    if (currentDD > maxDDPercent) maxDDPercent = currentDD;

    // 记录收益率用于夏普比率计算
    if (pnlData.length > 1) {
      const prevEquity = pnlData[pnlData.length - 2].equity;
      const r = (currentEquity - prevEquity) / prevEquity;
      dailyReturns.push(r);
    }
  }

  const finalPrice = data[data.length - 1].close;
  const finalEquity = balance + (positionSize * finalPrice);
  const totalReturn = ((finalEquity - initialBalance) / initialBalance) * 100;
  
  const closedTrades = trades.filter(t => t.type === 'SELL');
  const wonTrades = closedTrades.filter(t => t.pnl > 0).length;
  const winRate = closedTrades.length > 0 ? (wonTrades / closedTrades.length) * 100 : 0;

  // 夏普比率计算 (Sharpe Ratio = (Mean Return - Risk Free) / StdDev)
  let sharpeRatio = 0;
  if (dailyReturns.length > 1) {
    const mean = dailyReturns.reduce((a, b) => a + b, 0) / dailyReturns.length;
    const variance = dailyReturns.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / (dailyReturns.length - 1);
    const stdDev = Math.sqrt(variance);
    if (stdDev > 0) {
      // 假设无风险利率为 0，且按 252 个交易日年化
      sharpeRatio = (mean / stdDev) * Math.sqrt(252);
    }
  }

  return {
    pnlData,
    trades,
    metrics: {
      totalReturn,
      winRate,
      maxDrawdown: maxDDPercent,
      sharpeRatio,
      totalTrades: trades.length
    },
    optimizedWeights: { ...weights }
  };
};
