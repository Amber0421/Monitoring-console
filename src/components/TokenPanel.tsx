import { useState } from 'react';
import { formatPrice, type TokenMeta } from '../data/tokens';
import type {
  AlertEvent,
  AlertType,
  HourBucket,
  HourlyAnalysis,
  PriceInfo,
  PricePoint,
  TokenConfig,
} from '../types';
import { HourlyAnalysisPanel } from './HourlyAnalysisPanel';
import { PriceSparkline } from './PriceSparkline';
import { RangeEditor } from './RangeEditor';

interface TokenPanelProps {
  meta: TokenMeta;
  info: PriceInfo | null;
  config: TokenConfig;
  points: PricePoint[];
  analyses: HourlyAnalysis[];
  bucket: HourBucket;
  error?: string;
  lastAlert?: AlertEvent;
  onToggleMonitor: (enabled: boolean) => void;
  onToggleRange: (side: AlertType, enabled: boolean) => void;
  onRangeValue: (side: AlertType, value: string) => void;
}

export function TokenPanel({
  meta,
  info,
  config,
  points,
  analyses,
  bucket,
  error,
  lastAlert,
  onToggleMonitor,
  onToggleRange,
  onRangeValue,
}: TokenPanelProps) {
  const [tab, setTab] = useState<'monitor' | 'analysis'>('monitor');
  const change = info?.changeRatio ?? 0;

  return (
    <article className={`token-panel ${config.enabled ? '' : 'is-off'}`}>
      <header className="token-head">
        <div className="token-avatar">{meta.id.charAt(0)}</div>
        <div className="token-title">
          <h3>{meta.id}</h3>
          <span>{meta.symbol} · 每秒刷新的实时价格</span>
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

      <div className="panel-tabs" role="tablist" aria-label={`${meta.id} 详情标签`}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'monitor'}
          className={tab === 'monitor' ? 'is-active' : ''}
          onClick={() => setTab('monitor')}
        >
          监控设置
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'analysis'}
          className={tab === 'analysis' ? 'is-active' : ''}
          onClick={() => setTab('analysis')}
        >
          小时分析
        </button>
      </div>

      {tab === 'monitor' ? (
        <>
          <PriceSparkline points={points} />
          <div className="range-grid">
            <RangeEditor
              type="buy"
              rule={config.buy}
              currentPrice={info?.price ?? null}
              onToggle={(enabled) => onToggleRange('buy', enabled)}
              onThresholdChange={(value) => onRangeValue('buy', value)}
            />
            <RangeEditor
              type="sell"
              rule={config.sell}
              currentPrice={info?.price ?? null}
              onToggle={(enabled) => onToggleRange('sell', enabled)}
              onThresholdChange={(value) => onRangeValue('sell', value)}
            />
          </div>
          {lastAlert && (
            <footer className="token-foot">
              最近提醒：{lastAlert.token} {lastAlert.type === 'buy' ? '买进' : '卖出'} ·{' '}
              {new Date(lastAlert.at).toLocaleString('zh-CN', { hour12: false })}
            </footer>
          )}
        </>
      ) : (
        <HourlyAnalysisPanel token={meta.id} analyses={analyses} bucket={bucket} />
      )}
    </article>
  );
}
