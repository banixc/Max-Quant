
import { OHLCV } from '../types';

export const calculateSMA = (data: OHLCV[], period: number): (number | null)[] => {
  return data.map((_, index) => {
    if (index < period - 1) return null;
    const slice = data.slice(index - period + 1, index + 1);
    const sum = slice.reduce((acc, curr) => acc + curr.close, 0);
    return sum / period;
  });
};

export const calculateEMA = (data: OHLCV[], period: number): (number | null)[] => {
  const k = 2 / (period + 1);
  const emaArray: (number | null)[] = [];
  let prevEma = data[0].close;

  for (let i = 0; i < data.length; i++) {
    if (i === 0) {
      emaArray.push(prevEma);
      continue;
    }
    const ema = (data[i].close * k) + (prevEma * (1 - k));
    emaArray.push(ema);
    prevEma = ema;
  }
  return emaArray;
};

export const calculateSAR = (data: OHLCV[], step: number = 0.02, maxStep: number = 0.2): (number | null)[] => {
  if (data.length < 2) return new Array(data.length).fill(null);
  
  const sar: (number | null)[] = new Array(data.length).fill(null);
  let isLong = data[1].close > data[0].close;
  let acceleration = step;
  let extremePoint = isLong ? data[0].high : data[0].low;
  let lastSar = isLong ? data[0].low : data[0].high;

  sar[0] = lastSar;

  for (let i = 1; i < data.length; i++) {
    let currentSar = lastSar + acceleration * (extremePoint - lastSar);

    if (isLong) {
      if (data[i].low < currentSar) {
        isLong = false;
        currentSar = extremePoint;
        extremePoint = data[i].low;
        acceleration = step;
      } else {
        if (data[i].high > extremePoint) {
          extremePoint = data[i].high;
          acceleration = Math.min(acceleration + step, maxStep);
        }
      }
    } else {
      if (data[i].high > currentSar) {
        isLong = true;
        currentSar = extremePoint;
        extremePoint = data[i].high;
        acceleration = step;
      } else {
        if (data[i].low < extremePoint) {
          extremePoint = data[i].low;
          acceleration = Math.min(acceleration + step, maxStep);
        }
      }
    }

    sar[i] = currentSar;
    lastSar = currentSar;
  }
  return sar;
};

export const calculateBollingerBands = (data: OHLCV[], period: number = 20, multiplier: number = 2) => {
  const sma = calculateSMA(data, period);
  const upper: (number | null)[] = [];
  const lower: (number | null)[] = [];
  const middle = sma;

  data.forEach((_, index) => {
    if (index < period - 1 || sma[index] === null) {
      upper.push(null);
      lower.push(null);
      return;
    }

    const slice = data.slice(index - period + 1, index + 1);
    const mean = sma[index]!;
    const squaredDiffs = slice.map(d => Math.pow(d.close - mean, 2));
    const variance = squaredDiffs.reduce((acc, curr) => acc + curr, 0) / period;
    const stdDev = Math.sqrt(variance);

    upper.push(mean + multiplier * stdDev);
    lower.push(mean - multiplier * stdDev);
  });

  return { upper, middle, lower };
};

export const calculateRSI = (data: OHLCV[], period: number = 14): (number | null)[] => {
  const result: (number | null)[] = new Array(data.length).fill(null);
  if (data.length <= period) return result;

  let avgGain = 0;
  let avgLoss = 0;

  for (let i = 1; i <= period; i++) {
      const change = data[i].close - data[i-1].close;
      if (change > 0) avgGain += change;
      else avgLoss += Math.abs(change);
  }
  avgGain /= period;
  avgLoss /= period;
  
  if (avgLoss === 0) result[period] = 100;
  else result[period] = 100 - (100 / (1 + (avgGain/avgLoss)));

  for (let i = period + 1; i < data.length; i++) {
      const change = data[i].close - data[i-1].close;
      const gain = change > 0 ? change : 0;
      const loss = change < 0 ? Math.abs(change) : 0;

      avgGain = ((avgGain * (period - 1)) + gain) / period;
      avgLoss = ((avgLoss * (period - 1)) + loss) / period;

      if (avgLoss === 0) result[i] = 100;
      else {
          const rs = avgGain / avgLoss;
          result[i] = 100 - (100 / (1 + rs));
      }
  }

  return result;
};

export const calculateMACD = (data: OHLCV[], fast: number = 12, slow: number = 26, signal: number = 9) => {
  const emaFast = calculateEMA(data, fast);
  const emaSlow = calculateEMA(data, slow);
  
  const macdLine: (number | null)[] = [];
  const histogram: (number | null)[] = [];

  for (let i = 0; i < data.length; i++) {
    if (emaFast[i] !== null && emaSlow[i] !== null) {
      macdLine.push(emaFast[i]! - emaSlow[i]!);
    } else {
      macdLine.push(null);
    }
  }

  const calculateArrayEMA = (arr: (number | null)[], p: number): (number | null)[] => {
     const k = 2 / (p + 1);
     const result: (number | null)[] = [];
     let firstValFound = false;
     let prevEma = 0;

     for(let i=0; i<arr.length; i++) {
         if (arr[i] === null) {
             result.push(null);
             continue;
         }
         if (!firstValFound) {
             prevEma = arr[i]!;
             result.push(prevEma);
             firstValFound = true;
         } else {
             const ema = (arr[i]! * k) + (prevEma * (1 - k));
             result.push(ema);
             prevEma = ema;
         }
     }
     return result;
  }

  const signalLineRaw = calculateArrayEMA(macdLine, signal);

  for (let i = 0; i < data.length; i++) {
      if (macdLine[i] !== null && signalLineRaw[i] !== null) {
          histogram.push(macdLine[i]! - signalLineRaw[i]!);
      } else {
          histogram.push(null);
      }
  }

  return { macd: macdLine, signal: signalLineRaw, histogram };
};

export const calculateKDJ = (data: OHLCV[], period: number = 9, m1: number = 3, m2: number = 3) => {
    const K: number[] = [];
    const D: number[] = [];
    const J: number[] = [];
    
    let k = 50;
    let d = 50;

    for (let i = 0; i < data.length; i++) {
        if (i < period - 1) {
            K.push(50);
            D.push(50);
            J.push(50);
            continue;
        }
        
        const slice = data.slice(i - period + 1, i + 1);
        const lowN = Math.min(...slice.map(item => item.low));
        const highN = Math.max(...slice.map(item => item.high));
        
        let rsv = 50;
        if (highN !== lowN) {
            rsv = ((data[i].close - lowN) / (highN - lowN)) * 100;
        }

        k = ((m1 - 1) / m1) * k + (1 / m1) * rsv;
        d = ((m2 - 1) / m2) * d + (1 / m2) * k;
        let j = 3 * k - 2 * d;

        K.push(k);
        D.push(d);
        J.push(j);
    }
    return { K, D, J };
};

export const calculatePivotPoints = (data: OHLCV[]) => {
  if (data.length < 2) return null;
  const prev = data[data.length - 2];
  const P = (prev.high + prev.low + prev.close) / 3;
  const R1 = (2 * P) - prev.low;
  const S1 = (2 * P) - prev.high;
  const R2 = P + (prev.high - prev.low);
  const S2 = P - (prev.high - prev.low);
  const R3 = prev.high + 2 * (P - prev.low);
  const S3 = prev.low - 2 * (prev.high - P);
  
  return { P, R1, S1, R2, S2, R3, S3 };
};

export const detectSupportResistance = (data: OHLCV[], sensitivity: number = 2) => {
  if (data.length < 10) return { support: 0, resistance: 0 };
  
  const highs = data.map(d => d.high);
  const lows = data.map(d => d.low);
  
  const peaks: number[] = [];
  const troughs: number[] = [];
  
  for (let i = sensitivity; i < data.length - sensitivity; i++) {
    const currentHigh = highs[i];
    const currentLow = lows[i];
    
    let isPeak = true;
    let isTrough = true;
    
    for (let j = 1; j <= sensitivity; j++) {
      if (highs[i-j] >= currentHigh || highs[i+j] >= currentHigh) isPeak = false;
      if (lows[i-j] <= currentLow || lows[i+j] <= currentLow) isTrough = false;
    }
    
    if (isPeak) peaks.push(currentHigh);
    if (isTrough) troughs.push(currentLow);
  }
  
  const currentPrice = data[data.length - 1].close;
  
  const resistanceCandidates = peaks.filter(p => p > currentPrice).sort((a, b) => a - b);
  const resistance = resistanceCandidates.length > 0 ? resistanceCandidates[0] : Math.max(...highs);
  
  const supportCandidates = troughs.filter(t => t < currentPrice).sort((a, b) => b - a);
  const support = supportCandidates.length > 0 ? supportCandidates[0] : Math.min(...lows);
  
  return { support, resistance };
};

// New: Rate of Change (ROC) for Momentum Strategy
export const calculateROC = (data: OHLCV[], period: number = 10): (number | null)[] => {
  return data.map((d, i) => {
    if (i < period) return null;
    const prevClose = data[i - period].close;
    if (prevClose === 0) return 0;
    return ((d.close - prevClose) / prevClose) * 100;
  });
};

// New: Basic Fractal (Bill Williams) Detection for ChanLun Approximation (Top/Bottom Fen Xing)
// Returns { isTop: boolean[], isBottom: boolean[] }
export const calculateFractals = (data: OHLCV[]) => {
  const isTop = new Array(data.length).fill(false);
  const isBottom = new Array(data.length).fill(false);
  
  if (data.length < 5) return { isTop, isBottom };

  // Need 5 bars: 2 left, 1 middle, 2 right
  for (let i = 2; i < data.length - 2; i++) {
    const high = data[i].high;
    const low = data[i].low;
    
    // Top Fractal (顶分型近似): High > Left 2 Highs AND High > Right 2 Highs
    if (high > data[i-1].high && high > data[i-2].high && high > data[i+1].high && high > data[i+2].high) {
      isTop[i] = true;
    }

    // Bottom Fractal (底分型近似): Low < Left 2 Lows AND Low < Right 2 Lows
    if (low < data[i-1].low && low < data[i-2].low && low < data[i+1].low && low < data[i+2].low) {
      isBottom[i] = true;
    }
  }
  
  return { isTop, isBottom };
};
