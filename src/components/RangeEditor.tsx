import { formatPrice } from '../data/tokens';
import { decimalPlaces, truncateTo } from '../services/rules';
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
  const valid = rule.threshold.trim() !== '' && Number.isFinite(Number(rule.threshold));
  const digits = decimalPlaces(rule.threshold);
  const target = valid ? truncateTo(Number(rule.threshold), digits) : null;
  const current = currentPrice !== null && Number.isFinite(currentPrice)
    ? truncateTo(currentPrice, digits)
    : null;
  const hit = target !== null && current !== null &&
    (type === 'buy' ? current <= target : current >= target);
  const label = type === 'buy' ? '买入价' : '卖出价';
  const hint =
    type === 'buy'
      ? '实时价截取到同位数 ≤ 设置价 → 推送「XX 买进！！！」'
      : '实时价截取到同位数 ≥ 设置价 → 推送「XX 卖出！！！」';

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
          <span>{label}{valid ? `（按 ${digits} 位小数比对）` : ''}</span>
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
          <span className="range-hit">
            已命中 · 实时价截取 {digits} 位 ${current?.toFixed(digits)}
          </span>
        ) : (
          <span>
            当前价 {currentPrice === null ? '--' : `$${formatPrice(currentPrice)}`}
            {current !== null ? ` · 截取 ${digits} 位 $${current.toFixed(digits)}` : ''}
          </span>
        )}
      </footer>
    </section>
  );
}
