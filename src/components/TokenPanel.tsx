import { formatPrice, type TokenMeta } from '../data/tokens';
import type { AlertEvent, AlertType, PriceInfo, PricePoint, TokenConfig } from '../types';
import { PriceSparkline } from './PriceSparkline';
import { RangeEditor } from './RangeEditor';

interface TokenPanelProps {
  meta: TokenMeta;
  info: PriceInfo | null;
  config: TokenConfig;
  points: PricePoint[];
  error?: string;
  lastAlert?: AlertEvent;
  onToggleMonitor: (enabled: boolean) => void;
  onToggleRange: (side: AlertType, enabled: boolean) => void;
  onRangeValue: (side: AlertType, field: 'min' | 'max', value: string) => void;
}

export function TokenPanel({
  meta,
  info,
  config,
  points,
  error,
  lastAlert,
  onToggleMonitor,
  onToggleRange,
  onRangeValue,
}: TokenPanelProps) {
  const change = info?.changeRatio ?? 0;

  return (
    <article className={`token-panel ${config.enabled ? '' : 'is-off'}`}>
      <header className="token-head">
        <div className="token-avatar">{meta.id.charAt(0)}</div>
        <div className="token-title">
          <h3>{meta.id}</h3>
          <span>{meta.symbol} · 实时价格</span>
        </div>
        <div className="token-price">
          <strong>{info ? `$${formatPrice(info.price)}` : '--'}</strong>
          <span className={change >= 0 ? 'delta-up' : 'delta-down'}>
            {info ? `${change >= 0 ? '+' : ''}${change.toFixed(2)}%` : '等待数据'}
          </span>
        </div>
      </header>

      <div className="token-meta-row">
        <label className="switch switch-label">
          <input
            type="checkbox"
            checked={config.enabled}
            onChange={(event) => onToggleMonitor(event.target.checked)}
          />
          <span className="switch-track" />
          <span className="switch-text">监控{config.enabled ? '开启' : '关闭'}</span>
        </label>
        <span className="meta-chip">24h 高 ${info ? formatPrice(info.high24h) : '--'}</span>
        <span className="meta-chip">低 ${info ? formatPrice(info.low24h) : '--'}</span>
        <a className="source-link" href={meta.sourceUrl} target="_blank" rel="noreferrer">
          源站 ↗
        </a>
      </div>

      {error && <div className="token-error">拉取失败：{error}</div>}

      <PriceSparkline points={points} />

      <div className="range-grid">
        <RangeEditor
          type="buy"
          range={config.buy}
          currentPrice={info?.price ?? null}
          onToggle={(enabled) => onToggleRange('buy', enabled)}
          onMinChange={(value) => onRangeValue('buy', 'min', value)}
          onMaxChange={(value) => onRangeValue('buy', 'max', value)}
        />
        <RangeEditor
          type="sell"
          range={config.sell}
          currentPrice={info?.price ?? null}
          onToggle={(enabled) => onToggleRange('sell', enabled)}
          onMinChange={(value) => onRangeValue('sell', 'min', value)}
          onMaxChange={(value) => onRangeValue('sell', 'max', value)}
        />
      </div>

      {lastAlert && (
        <footer className="token-foot">
          最近提醒：{lastAlert.token} {lastAlert.type === 'buy' ? '买进' : '卖出'} ·{' '}
          {new Date(lastAlert.at).toLocaleString('zh-CN', { hour12: false })}
        </footer>
      )}
    </article>
  );
}
