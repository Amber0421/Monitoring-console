import { formatPrice } from '../data/tokens';
import type { AlertRange, AlertType } from '../types';

interface RangeEditorProps {
  type: AlertType;
  range: AlertRange;
  currentPrice: number | null;
  onToggle: (enabled: boolean) => void;
  onMinChange: (value: string) => void;
  onMaxChange: (value: string) => void;
}

export function RangeEditor({
  type,
  range,
  currentPrice,
  onToggle,
  onMinChange,
  onMaxChange,
}: RangeEditorProps) {
  const lo = Number(range.min);
  const hi = Number(range.max);
  const valid = range.min.trim() !== '' && range.max.trim() !== '' &&
    Number.isFinite(lo) && Number.isFinite(hi);
  const reversed = valid && lo > hi;
  const hit =
    valid && currentPrice !== null &&
    currentPrice >= Math.min(lo, hi) && currentPrice <= Math.max(lo, hi);

  return (
    <section className={`range-card ${type}`}>
      <header className="range-head">
        <div>
          <h4>{type === 'buy' ? '买入提醒' : '卖出提醒'}</h4>
          <span className="range-sub">价格落入区间时推送</span>
        </div>
        <label className="switch" title={range.enabled ? '关闭提醒' : '开启提醒'}>
          <input
            type="checkbox"
            checked={range.enabled}
            onChange={(event) => onToggle(event.target.checked)}
          />
          <span className="switch-track" />
        </label>
      </header>

      <div className="range-inputs">
        <label>
          <span>下限</span>
          <input
            type="number"
            inputMode="decimal"
            step="any"
            placeholder="0.0000"
            value={range.min}
            onChange={(event) => onMinChange(event.target.value)}
          />
        </label>
        <span className="range-dash">~</span>
        <label>
          <span>上限</span>
          <input
            type="number"
            inputMode="decimal"
            step="any"
            placeholder="0.0000"
            value={range.max}
            onChange={(event) => onMaxChange(event.target.value)}
          />
        </label>
      </div>

      <footer className="range-foot">
        {reversed ? (
          <span className="range-warn">下限大于上限，将按自动校正后的区间判断</span>
        ) : hit && range.enabled ? (
          <span className="range-hit">当前价在区间内</span>
        ) : (
          <span>当前价 {currentPrice === null ? '--' : `$${formatPrice(currentPrice)}`}</span>
        )}
      </footer>
    </section>
  );
}
