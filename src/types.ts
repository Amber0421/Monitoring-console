export type TokenId = 'Dev' | 'TB' | 'WIUM';
export type AlertType = 'buy' | 'sell';
export type ViewId = 'overview' | TokenId | 'history' | 'settings';

/** 用户设置的买入价 / 卖出价，小数位数由输入动态决定 */
export interface AlertRule {
  enabled: boolean;
  threshold: string;
}

export interface TokenConfig {
  enabled: boolean;
  buy: AlertRule;
  sell: AlertRule;
}

export interface AppConfig {
  tokens: Record<TokenId, TokenConfig>;
  pollIntervalMs: number;
  cooldownMinutes: number;
  /** 冷却开关：关闭后仅按「状态翻转」防重复，不限制间隔 */
  cooldownEnabled: boolean;
  sidebarCollapsed: boolean;
  /** Android 前台服务保活，熄屏锁屏仍持续轮询 */
  foregroundService: boolean;
}

export interface PriceInfo {
  price: number;
  changeRatio: number;
  high24h: number;
  low24h: number;
  symbol: string;
  updatedAt: number;
}

export interface AlertState {
  lastBuyAlertAt?: number;
  lastSellAlertAt?: number;
  lastInBuyRange?: boolean;
  lastInSellRange?: boolean;
}

export interface AlertEvent {
  id: string;
  token: TokenId;
  type: AlertType;
  price: number;
  at: number;
}

export interface PricePoint {
  p: number;
  t: number;
}

export type PriceHistory = Record<TokenId, PricePoint[]>;

/** 当前小时的价格采样桶（供小时聚合使用） */
export interface HourBucket {
  hourStart: number;
  prices: number[];
}

export type HourBuckets = Record<TokenId, HourBucket>;

/** 每小时分析结果 */
export interface HourlyAnalysis {
  id: string;
  token: TokenId;
  hourStart: number;
  open: number;
  close: number;
  high: number;
  low: number;
  changeRatio: number;
  resistance: [number, number];
  support: [number, number];
  buyRange: [number, number];
  sellRange: [number, number];
  advice: string;
  sampleCount: number;
  createdAt: number;
}
