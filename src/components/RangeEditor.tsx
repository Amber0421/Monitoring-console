import { formatPrice } from '../data/tokens';
import { hitThreshold, truncate4 } from '../services/rules';
import type { AlertRule, AlertType } from '../types';

interface RangeEditorProps {
  type: AlertType;
  rule: AlertRule;
  currentPrice: number | null;
  onToggle: (enabled: boolean) => void;
  onThresholdChange: (value: string) => void;
}

export function RangeEditor({
  type,
  rule,
  currentPrice,
  onToggle,
  onThresholdChange,
}: RangeEditorProps) {
  const raw = Number(rule.threshold);
  const valid = rule.threshold.trim() !== '' && Number.isFinite(raw);
  const hit = valid && currentPrice !== null && hitThreshold(currentPrice, rule.threshold);
  const p4 = currentPrice === null || !Number.isFinite(currentPrice) ? null : truncate4(currentPrice);
  const label = type === 'buy' ? '买入下限' : '卖出上限';
  const hint =
    type === 'buy'
      ? '价格前四位 ≥ 下限 → 推送「XX 买进！！！」'
      : '价格前四位 ≥ 上限 → 推送「XX 卖出！！！」';

  return (
    <section className={`range-card ${type}`}>
      <header className="range-head">
        <div>
          <h4>{type === 'buy' ? '买入提醒' : '卖出提醒'}</h4>
          <span className="range-sub">{hint}</span>
        </div>
        <label className="switch" title={rule.enabled ? '关闭提醒' : '开启提醒'}>
          <input
            type="checkbox"
            checked={rule.enabled}
            onChange={(event) => onToggle(event.target.checked)}
          />
          <span className="switch-track" />
        </label>
      </header>

      <div className="range-inputs single">
        <label>
          <span>{label}</span>
          <input
            type="number"
            inputMode="decimal"
            step="any"
            placeholder="0.0000"
            value={rule.threshold}
            onChange={(event) => onThresholdChange(event.target.value)}
          />
        </label>
      </div>

      <footer className="range-foot">
        {hit && rule.enabled ? (
          <span className="range-hit">已命中 · 实时价前四位 ${p4?.toFixed(4)}</span>
        ) : (
          <span>
            当前价 {currentPrice === null ? '--' : `$${formatPrice(currentPrice)}`}
            {p4 !== null ? ` · 前四位 $${p4.toFixed(4)}` : ''}
          </span>
        )}
      </footer>
    </section>
  );
}
