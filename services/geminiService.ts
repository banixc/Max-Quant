
import { GoogleGenAI, Type } from "@google/genai";
import { OHLCV, ComprehensiveAnalysis, WyckoffPhase, SignalType, AIWeights, AIStrategyKey } from "../types";
import { detectSupportResistance, calculatePivotPoints, calculateRSI } from "./indicatorService";

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// 移除超时控制，允许长时间等待 AI 思考
async function generateWithRetry(ai: any, model: string, contents: any, config: any, retries = 1): Promise<any> {
  for (let i = 0; i <= retries; i++) {
    try {
      // 直接等待 Promise 结果，不设 Time Limit
      const response = await ai.models.generateContent({
        model,
        contents,
        config
      });
      return response;
    } catch (error: any) {
      const errorMsg = error?.message?.toLowerCase() || "";
      const isRateLimit = errorMsg.includes('429') || errorMsg.includes('quota') || errorMsg.includes('resource_exhausted');
      
      if (isRateLimit && i < retries) {
        const delay = Math.pow(2, i) * 2000 + Math.random() * 1000;
        console.warn(`检测到 API 频率限制 (429)。正在进行第 ${i + 1} 次重试，等待 ${Math.round(delay)}ms...`);
        await sleep(delay);
        continue;
      }
      throw error;
    }
  }
}

export const analyzeWyckoff = async (
  symbol: string, 
  data: OHLCV[], 
  holdingCost?: number
): Promise<ComprehensiveAnalysis> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const recentData = data.slice(-60);
  const pivots = calculatePivotPoints(recentData);
  const techSR = detectSupportResistance(recentData, 3);
  const rsi = calculateRSI(recentData, 14);
  const currentRsi = rsi[rsi.length - 1] || 50;
  const currentPrice = data[data.length - 1].close;
  
  const technicalContext = `
    【机构级盘面参数】：
    - 现价: ${currentPrice.toFixed(2)}
    - 账户成本: ${holdingCost ? holdingCost.toFixed(2) : '未设定'}
    - 算法阻力/支撑: ${techSR.resistance.toFixed(2)} / ${techSR.support.toFixed(2)}
    - 枢轴点 P: ${pivots?.P.toFixed(2)}
    - 动能指标 RSI(14): ${currentRsi.toFixed(2)}
  `;

  const compressedData = recentData.map(d => ({ 
    t: d.time.split('T')[0], 
    o: d.open, 
    h: d.high, 
    l: d.low, 
    c: d.close, 
    v: d.volume 
  }));

  const userPrompt = `标的 ID：${symbol}
    时序数据(60周期)：${JSON.stringify(compressedData)}
    ${technicalContext}`;

  const systemInstruction = `你是一位顶级华尔街机构交易策略主管（Head of Trading）。你精通多维技术分析，包括：威科夫（Wyckoff）、SMC（Smart Money Concepts）、波浪理论（Elliott Wave）、缠论（ChanLun）以及动量交易（Momentum Trading）。
    你的任务是分析提供的60周期K线数据，从多个维度识别“聪明钱”动向。
    
    分析准则：
    1. 威科夫 & SMC：识别吸筹/派发、订单块(OB)与流动性。
    2. **缠论 (ChanLun)**：识别K线包含关系后的顶/底分型，判断当前是在“一笔”上涨还是下跌中，以及是否存在“中枢”震荡。寻找三类买卖点。
    3. **动量 (Momentum)**：基于价格速度和RSI判断趋势强度，识别突破是否有效。
    4. 结论输出：
       - BUY/SELL：必须给出精准的 priceRange (建议入场区) 和 trendJudgement (趋势确认逻辑)。
       - WAIT：必须给出监控关键位。
    5. 风格：专业、客观、严谨。使用中文，严格返回 JSON。`;

  try {
    const response = await generateWithRetry(ai, "gemini-3-pro-preview", userPrompt, {
      systemInstruction,
      thinkingConfig: { thinkingBudget: 2048 },
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          overallSignal: { type: Type.STRING, enum: Object.values(SignalType) },
          confidence: { type: Type.NUMBER },
          summary: { type: Type.STRING },
          wyckoff: {
            type: Type.OBJECT,
            properties: {
              phase: { type: Type.STRING, enum: Object.values(WyckoffPhase) },
              reasoning: { type: Type.STRING },
              detectedEvents: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { name: { type: Type.STRING }, date: { type: Type.STRING } } } }
            },
            required: ['phase', 'reasoning']
          },
          smc: {
            type: Type.OBJECT,
            properties: { trend: { type: Type.STRING }, structure: { type: Type.STRING }, orderBlock: { type: Type.STRING }, liquiditySweep: { type: Type.BOOLEAN }, obLevel: { type: Type.NUMBER } },
            required: ['trend', 'structure', 'orderBlock']
          },
          elliott: { type: Type.OBJECT, properties: { waveCount: { type: Type.STRING }, nextMove: { type: Type.STRING }, targetPrice: { type: Type.NUMBER } } },
          statArb: { type: Type.OBJECT, properties: { zScore: { type: Type.NUMBER }, meanReversionPotential: { type: Type.STRING }, fairValue: { type: Type.NUMBER } } },
          mlTrend: { type: Type.OBJECT, properties: { prediction: { type: Type.STRING }, probability: { type: Type.NUMBER }, keyDrivers: { type: Type.ARRAY, items: { type: Type.STRING } }, predictedTarget: { type: Type.NUMBER } } },
          chanLun: { 
            type: Type.OBJECT, 
            properties: { 
              structure: { type: Type.STRING }, 
              pivotStatus: { type: Type.STRING },
              keyFractalPrice: { type: Type.NUMBER } 
            } 
          },
          momentum: { 
            type: Type.OBJECT, 
            properties: { 
              rocStatus: { type: Type.STRING }, 
              trendStrength: { type: Type.STRING },
              breakoutLevel: { type: Type.NUMBER }
            } 
          },
          keyLevels: { type: Type.OBJECT, properties: { support: { type: Type.NUMBER }, resistance: { type: Type.NUMBER }, pivot: { type: Type.NUMBER } } },
          suggestedEntry: {
            type: Type.OBJECT,
            properties: { priceRange: { type: Type.STRING }, trendJudgement: { type: Type.STRING }, rationale: { type: Type.STRING }, stopLoss: { type: Type.NUMBER }, takeProfit: { type: Type.NUMBER }, confidenceScore: { type: Type.NUMBER } },
            required: ['priceRange', 'trendJudgement', 'rationale', 'stopLoss', 'takeProfit', 'confidenceScore']
          },
          observationSetup: {
             type: Type.OBJECT,
             properties: { keyIndicators: { type: Type.ARRAY, items: { type: Type.STRING } }, monitoringLevels: { type: Type.STRING }, trendTriggerCondition: { type: Type.STRING } }
          }
        },
        required: ["overallSignal", "confidence", "summary", "wyckoff", "smc", "keyLevels", "suggestedEntry"]
      }
    });

    const cleanedJson = (response.text || "").replace(/```json/g, "").replace(/```/g, "").trim();
    return JSON.parse(cleanedJson) as ComprehensiveAnalysis;

  } catch (error: any) {
    const errorMsg = error?.message?.toLowerCase() || "";
    const isQuota = errorMsg.includes('429') || errorMsg.includes('quota') || errorMsg.includes('resource_exhausted');
    
    return {
      overallSignal: SignalType.WAIT, 
      confidence: 0, 
      summary: isQuota ? "免费分析通道由于访问人数过多暂时拥堵，请等待1-2分钟后重试。" : ("分析服务异常: " + (error?.message || "网络错误")),
      wyckoff: { phase: WyckoffPhase.Unknown, reasoning: "分析挂起", detectedEvents: [] },
      smc: { trend: 'neutral', orderBlock: 'N/A', fvg: false, structure: 'Unknown', liquiditySweep: false },
      elliott: { waveCount: 'N/A', nextMove: 'N/A' },
      statArb: { zScore: 0, meanReversionPotential: 'N/A' },
      mlTrend: { prediction: 'N/A', probability: 0, keyDrivers: [] },
      chanLun: { structure: 'N/A', pivotStatus: 'N/A' },
      momentum: { rocStatus: 'N/A', trendStrength: 'N/A' },
      keyLevels: { support: techSR.support, resistance: techSR.resistance, pivot: pivots?.P || 0 },
      suggestedEntry: { priceRange: "--", trendJudgement: "等待重试", rationale: isQuota ? "触发频率限制" : "解析异常", stopLoss: 0, takeProfit: 0, confidenceScore: 0 },
      observationSetup: { keyIndicators: ["系统配额"], monitoringLevels: "N/A", trendTriggerCondition: "等待流量释放" }
    };
  }
};

export const suggestOptimizedWeights = async (
  symbol: string, 
  metrics: any, 
  trades: any[], 
  activeStrategies: AIStrategyKey[],
  historyContext: any[] = [],
  modelType: 'fast' | 'think' = 'fast'
): Promise<{ weights: AIWeights; reasoning: string }> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const modelName = modelType === 'think' ? 'gemini-3-pro-preview' : 'gemini-3-flash-preview';

  // 构建进化历史上下文，让 AI 理解调优轨迹，实现迭代进化
  const historyStr = historyContext.length > 0 
    ? historyContext.slice(0, 5).map((h, i) => 
        `   [回测轮次 #${historyContext.length - i}] 
        权重配置: ${JSON.stringify(h.weights)} 
        -> 结果: 胜率=${h.winRate.toFixed(1)}%, 收益=${h.pnl.toFixed(2)}%, 回撤=${h.metrics?.maxDrawdown?.toFixed(2) || 0}%, 夏普=${h.metrics?.sharpeRatio?.toFixed(2) || 0}`
      ).join('\n')
    : "   [初始轮次] (暂无历史记录，这是第一次尝试)";

  const availableStrategies = ['wyckoff', 'smc', 'elliott', 'statArb', 'mlTrend', 'chanLun', 'momentum'];

  const prompt = `
  【资产对象】：${symbol}
  【当前回测绩效 (基准)】：
     - 胜率: ${metrics?.winRate?.toFixed(2)}% (目标 > 80%)
     - 总收益: ${metrics?.totalReturn?.toFixed(2)}% (目标 最大化)
     - 最大回撤: ${metrics?.maxDrawdown?.toFixed(2)}% (目标 最小化)
     - 夏普比率: ${metrics?.sharpeRatio?.toFixed(2)}
     - 交易次数: ${metrics?.totalTrades}
  
  【进化历史 (学习调优轨迹)】：
  ${historyStr}

  【当前活跃策略池】：${activeStrategies.join(', ')}

  【任务目标】：
  作为华尔街顶级量化策略主管，请基于上述历史轨迹，进行下一轮策略权重的**进化与变异**。
  
  **优化优先级 (从高到低，严格执行)**：
  1. **[核心指标] 胜率 (Win Rate)**：这是最高优先级。
     - 如果当前胜率 < 65%，**必须**彻底重构权重，哪怕牺牲所有超额收益。
     - 如果某个策略导致胜率波动，请降低其权重或剔除。
     - 你的首要任务是打造一个高胜率的稳定策略。
  2. **高盈利 (Total Return)**：在胜率稳健的前提下，才考虑提升收益。
  3. **低回撤 (Low Drawdown)**：控制风险。
  4. **高夏普 (Sharpe Ratio)**：最后考虑。

  **操作权限**：
  - **动态剪枝**：如果某个策略（如 momentum）导致了高回撤或低胜率，请大胆将其权重降为 0 或剔除。
  - **策略引入**：如果判断需要引入新的策略（在 ${availableStrategies.join(', ')} 中），请分配权重。
  - **权重归一**：新的权重组合总和建议接近 100。

  请输出新的权重配置方案和详细的推演逻辑。`;
  
  const config = { 
      systemInstruction: `你是一位拥有20年经验的顶级对冲基金量化策略架构师。
      你的核心理念是：**胜率即正义 (Win Rate is King)**。
      
      思维逻辑：
      1. **回顾**：分析历史调优记录。比如：“上一次增加了动量因子导致胜率下降，这次必须削减它”。
      2. **诊断**：判断当前市场特征。
      3. **决策**：生成一组新的权重，一切为了提高胜率。如果牺牲了收益率但提高了胜率，这被视为成功的调整。
      
      输出要求：
      - **Reasoning (中文)**：必须包含三个段落：
        (1) **历史归因**：基于历史记录，点评上一轮表现的原因。
        (2) **市场定性**：判断该标的更适合哪类策略。
        (3) **进化策略**：解释本轮调整的具体意图。
      - **JSON 格式**：严格返回 JSON。`,
      
      thinkingConfig: modelType === 'fast' ? { thinkingBudget: 0 } : { thinkingBudget: 2048 },
      
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          weights: { 
            type: Type.OBJECT, 
            properties: { 
              wyckoff: { type: Type.INTEGER }, 
              smc: { type: Type.INTEGER }, 
              elliott: { type: Type.INTEGER }, 
              statArb: { type: Type.INTEGER }, 
              mlTrend: { type: Type.INTEGER },
              chanLun: { type: Type.INTEGER },
              momentum: { type: Type.INTEGER }
            } 
          },
          reasoning: { type: Type.STRING }
        }
      }
    };

  const processResponse = (response: any) => {
    const cleanedJson = (response.text || "").replace(/```json/g, "").replace(/```/g, "").trim();
    const parsed = JSON.parse(cleanedJson);
    const finalWeights = { wyckoff: 0, smc: 0, elliott: 0, statArb: 0, mlTrend: 0, chanLun: 0, momentum: 0 };
    Object.keys(finalWeights).forEach(k => {
        if (parsed.weights && parsed.weights[k] !== undefined) {
            finalWeights[k as AIStrategyKey] = parsed.weights[k];
        }
    });
    return { weights: finalWeights, reasoning: parsed.reasoning || "优化完成" };
  };

  try {
    const response = await generateWithRetry(ai, modelName, prompt, config, 1);
    return processResponse(response);
  } catch (err: any) {
    console.warn("Optimization failed", err);
    return { 
        weights: { wyckoff: 15, smc: 15, elliott: 15, statArb: 15, mlTrend: 15, chanLun: 15, momentum: 10 }, 
        reasoning: `量化顾问服务连接中断 (${err.message})。请稍后重试或切换至极速模式。` 
    };
  }
};
