export type TokenId = 'Dev' | 'TB' | 'WIUM';
export type AlertType = 'buy' | 'sell';
export type ViewId = 'overview' | TokenId | 'history' | 'settings';

/** 单向阈值：buy = 买入下限，sell = 卖出上限；只比对小数点后前四位 */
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
