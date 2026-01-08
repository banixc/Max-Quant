

export enum MarketRegion {
  US = 'US',
  HK = 'HK',
  CN = 'CN', 
  JP = 'JP',
  CRYPTO = 'CRYPTO',
  COMMODITY = 'COMMODITY',
  OTHER = 'OTHER'
}

export interface StockTicker {
  symbol: string;
  name: string;
  region: MarketRegion;
  currency: string;
}

export interface OHLCV {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export enum WyckoffPhase {
  PhaseA = '阶段 A (停止行为)',
  PhaseB = '阶段 B (建立原因)',
  PhaseC = '阶段 C (测试)',
  PhaseD = '阶段 D (区间内趋势)',
  PhaseE = '阶段 E (趋势)',
  Unknown = '分析中...'
}

export enum SignalType {
  BUY = 'BUY',
  SELL = 'SELL',
  WAIT = 'WAIT'
}

export interface AIWeights {
  wyckoff: number;
  smc: number;
  elliott: number;
  statArb: number;
  mlTrend: number;
  chanLun: number;   // New: 缠论
  momentum: number;  // New: 动量
}

export interface IndicatorSettings {
  ma: boolean;
  maPeriods: number[];
  ema: boolean;
  emaPeriods: number[];
  sar: boolean;
  sarParams: { step: number; maxStep: number };
  boll: boolean;
  bollParams: { period: number; stdDev: number };
  rsi: boolean;
  rsiPeriods: number[];
  macd: boolean;
  macdParams: { fast: number; slow: number; signal: number };
  kdj: boolean;
  kdjParams: { n: number; m1: number; m2: number };
  volProfile: boolean;
  activeSubCharts: ('rsi' | 'macd' | 'kdj')[];
}

export interface ChartMarker {
  type: 'line' | 'area';
  axis?: 'x' | 'y'; // New: Support X-axis markers (time) or Y-axis markers (price)
  value?: number | string; // Value can be number (price) or string (date)
  valueEnd?: number | string;
  label: string;
  color: string;
  dashed?: boolean;
}

export interface UserSettings {
  favorites: string[];
  indicators: IndicatorSettings;
  tickerWeights: Record<string, AIWeights>;
  knownTickers?: Record<string, StockTicker>; 
}

export type UserStatus = 'pending' | 'approved' | 'rejected';

export interface UserProfile {
  username: string;
  role: 'admin' | 'user';
  status: UserStatus;
  createdAt: number;
  settings: UserSettings;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: 'success' | 'warning' | 'info';
}

export interface ComprehensiveAnalysis {
  overallSignal: SignalType;
  confidence: number;
  summary: string;
  wyckoff: {
    phase: WyckoffPhase;
    reasoning: string;
    detectedEvents: Array<{ name: string; date: string }>;
  };
  smc: {
    trend: string;
    orderBlock: string;
    fvg: boolean;
    structure: string;
    liquiditySweep: boolean;
    obLevel?: number; // Estimated price level of OB
  };
  elliott: {
    waveCount: string;
    nextMove: string;
    targetPrice?: number;
  };
  statArb: {
    zScore: number;
    meanReversionPotential: string;
    fairValue?: number;
  };
  mlTrend: {
    prediction: string;
    probability: number;
    keyDrivers: string[];
    predictedTarget?: number;
  };
  // New Strategy: ChanLun (缠论)
  chanLun: {
    structure: string; // e.g., "底分型形成", "向上一笔"
    pivotStatus: string; // e.g., "中枢震荡", "三类买点"
    keyFractalPrice?: number; // 关键顶底分型价格
  };
  // New Strategy: Momentum (动量)
  momentum: {
    rocStatus: string; // Rate of Change status
    trendStrength: string;
    breakoutLevel?: number; // Potential breakout price
  };
  keyLevels: {
    support: number;
    resistance: number;
    pivot: number;
    institutionalOB?: number;
  };
  suggestedEntry: {
    priceRange: string;
    rationale: string;
    trendJudgement: string; 
    stopLoss: number;
    takeProfit: number;
    confidenceScore: number;
    entryLow?: number;
    entryHigh?: number;
  };
  observationSetup?: {
    keyIndicators: string[]; 
    monitoringLevels: string; 
    trendTriggerCondition: string; 
  };
  holdingAdvice?: {
    status: string;
    action: string;
    holdRange: string;
    addPositionRange: string;
    addCondition: string;
    reducePositionRange: string;
    reduceCondition: string;
    exitConditions: string;
    riskWarning: string;
  };
  weights?: AIWeights;
}

export type WyckoffAnalysis = ComprehensiveAnalysis;
export type StockInterval = '1m' | '5m' | '10m' | '15m' | '30m' | '1h' | '2h' | '3h' | '4h' | '1d' | '1wk' | '1mo';
export type StockRange = '1d' | '5d' | '7d' | '1mo' | '3mo' | '6mo' | '1y' | '2y' | '5y' | '10y' | 'max';
export type MainView = 'analysis' | 'backtest';
export type AIStrategyKey = keyof AIWeights;

export interface BacktestResult {
  pnlData: { time: string; balance: number; equity: number }[];
  trades: any[];
  metrics: {
    totalReturn: number;
    winRate: number;
    maxDrawdown: number;
    sharpeRatio: number;
    totalTrades: number;
  };
  optimizedWeights: AIWeights;
}

export interface PriceAlert {
  id: string;
  symbol: string;
  targetPrice: number;
  condition: 'above' | 'below';
  label: string;
  active: boolean;
  createdAt: number;
}