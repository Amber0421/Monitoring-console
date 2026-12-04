export type TokenId = 'Dev' | 'TB' | 'WIUM';
export type AlertType = 'buy' | 'sell';
export type ViewId = 'overview' | TokenId | 'history' | 'settings';

export interface AlertRange {
  enabled: boolean;
  min: string;
  max: string;
}

export interface TokenConfig {
  enabled: boolean;
  buy: AlertRange;
  sell: AlertRange;
}

export interface AppConfig {
  tokens: Record<TokenId, TokenConfig>;
  pollIntervalMs: number;
  cooldownMinutes: number;
  sidebarCollapsed: boolean;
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
