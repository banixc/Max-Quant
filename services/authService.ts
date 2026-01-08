
import { UserProfile, UserSettings, UserStatus, IndicatorSettings, AIWeights } from '../types';

const USERS_KEY = 'maxquant_official_db_v3'; 
const SESSION_KEY = 'maxquant_active_session';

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

const DEFAULT_FAVORITES = ['US.NVDA', 'US.TSLA', 'US.AAPL', 'US.MSFT', 'US.AMZN', 'US.GOOGL', 'US.META'];

const getDB = (): Record<string, any> => {
  const db = localStorage.getItem(USERS_KEY);
  let parsedDB: Record<string, any> = {};
  
  if (db) {
    try {
      parsedDB = JSON.parse(db);
    } catch (e) {
      parsedDB = {};
    }
  }

  // 核心逻辑：确保 maxzhao 是唯一的超级管理员
  if (!parsedDB['maxzhao']) {
    parsedDB['maxzhao'] = {
      password: 'Zmax19852',
      profile: {
        username: 'maxzhao',
        role: 'admin', // 只有 maxzhao 拥有此权限
        status: 'approved',
        createdAt: Date.now(),
        settings: {
          favorites: [...DEFAULT_FAVORITES],
          indicators: { ...DEFAULT_INDICATORS },
          tickerWeights: {}
        }
      }
    };
    localStorage.setItem(USERS_KEY, JSON.stringify(parsedDB));
  }
  
  return parsedDB;
};

export const authService = {
  register: (username: string, password: string): { success: boolean, message: string } => {
    const db = getDB();
    const normalizedUsername = username.toLowerCase().trim();
    
    if (normalizedUsername === 'maxzhao') return { success: false, message: '该保留用户名不可被注册' };
    if (db[normalizedUsername]) return { success: false, message: '用户名已存在' };
    
    // 严格限制：所有新注册申请必须是 user 角色，且必须经过 maxzhao 审批
    db[normalizedUsername] = {
      password,
      profile: {
        username: normalizedUsername,
        role: 'user', // 强制设置为 user
        status: 'pending', // 强制设为待审批
        createdAt: Date.now(),
        settings: {
          favorites: [...DEFAULT_FAVORITES],
          indicators: { ...DEFAULT_INDICATORS },
          tickerWeights: {}
        }
      }
    };
    localStorage.setItem(USERS_KEY, JSON.stringify(db));
    return { success: true, message: '申请提交成功，请等待管理员 maxzhao 审批' };
  },

  login: (username: string, password: string): { success: boolean, profile?: UserProfile, message: string } => {
    const db = getDB();
    const normalizedUsername = username.toLowerCase().trim();
    const user = db[normalizedUsername];
    
    if (!user || user.password !== password) return { success: false, message: '用户名或密码错误' };
    if (user.profile.status === 'pending') return { success: false, message: '您的账号申请正在排队中，请联系管理员 maxzhao' };
    if (user.profile.status === 'rejected') return { success: false, message: '申请未通过，请咨询管理员' };

    localStorage.setItem(SESSION_KEY, normalizedUsername);
    return { success: true, profile: user.profile, message: '欢迎进入终端' };
  },

  logout: () => {
    localStorage.removeItem(SESSION_KEY);
  },

  getCurrentUser: (): UserProfile | null => {
    const username = localStorage.getItem(SESSION_KEY);
    if (!username) return null;
    const db = getDB();
    return db[username]?.profile || null;
  },

  updateSettings: (username: string, settings: Partial<UserSettings>) => {
    const db = getDB();
    if (!db[username]) return;
    db[username].profile.settings = { ...db[username].profile.settings, ...settings };
    localStorage.setItem(USERS_KEY, JSON.stringify(db));
  },

  getPendingUsers: (): UserProfile[] => {
    const db = getDB();
    return Object.values(db)
      .map((u: any) => u.profile)
      .filter((p: UserProfile) => p.status === 'pending');
  },

  approveUser: (username: string, status: UserStatus) => {
    const db = getDB();
    if (db[username]) {
      // 禁止修改管理员权限
      if (username === 'maxzhao') return;
      db[username].profile.status = status;
      localStorage.setItem(USERS_KEY, JSON.stringify(db));
    }
  }
};
