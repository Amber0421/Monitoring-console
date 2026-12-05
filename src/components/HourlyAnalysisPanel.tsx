import { formatPrice } from '../data/tokens';
import { analyzeHour } from '../services/analysis';
import type { HourBucket, HourlyAnalysis, TokenId } from '../types';

interface HourlyAnalysisPanelProps {
  token: TokenId;
  analyses: HourlyAnalysis[];
  bucket: HourBucket;
}

function formatHour(timestamp: number): string {
  return new Date(timestamp).toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function ReportBody({ report }: { report: HourlyAnalysis }) {
  return (
    <div className="analysis-body">
      <div className="analysis-ohlc">
        <span>开 <b>${formatPrice(report.open)}</b></span>
        <span>收 <b>${formatPrice(report.close)}</b></span>
        <span>高 <b>${formatPrice(report.high)}</b></span>
        <span>低 <b>${formatPrice(report.low)}</b></span>
        <span className={report.changeRatio >= 0 ? 'delta-up' : 'delta-down'}>
          {report.changeRatio >= 0 ? '+' : ''}{report.changeRatio.toFixed(2)}%
        </span>
      </div>
      <div className="analysis-grid">
        <div>
          <span>压力区间</span>
          <strong>${formatPrice(report.resistance[0])} ~ ${formatPrice(report.resistance[1])}</strong>
        </div>
        <div>
          <span>支撑区间</span>
          <strong>${formatPrice(report.support[0])} ~ ${formatPrice(report.support[1])}</strong>
        </div>
        <div>
          <span>买入参考区间</span>
          <strong>${formatPrice(report.buyRange[0])} ~ ${formatPrice(report.buyRange[1])}</strong>
        </div>
        <div>
          <span>卖出参考区间</span>
          <strong>${formatPrice(report.sellRange[0])} ~ ${formatPrice(report.sellRange[1])}</strong>
        </div>
      </div>
      <p className="analysis-advice">{report.advice}</p>
      <p className="analysis-disclaimer">非投资建议 · 仅技术展示</p>
    </div>
  );
}

export function HourlyAnalysisPanel({ token, analyses, bucket }: HourlyAnalysisPanelProps) {
  const live = bucket.prices.length >= 2 ? analyzeHour(token, bucket) : null;

  return (
    <section className="analysis-panel">
      <header className="analysis-head">
        <h4>小时分析</h4>
        <span>基于本机每秒采集价按小时聚合</span>
      </header>

      <div className="analysis-card is-live">
        <div className="analysis-time">
          当前小时（进行中） · {formatHour(bucket.hourStart || Date.now())} · {bucket.prices.length} 点
        </div>
        {live ? (
          <ReportBody report={live} />
        ) : (
          <p className="analysis-empty">采样不足，等待更多价格点…</p>
        )}
      </div>

      <h5 className="analysis-subtitle">历史小时报告（{analyses.length}）</h5>
      {analyses.length === 0 ? (
        <p className="analysis-empty">暂无历史报告，跨小时后自动生成并持久化。</p>
      ) : (
        <div className="analysis-history">
          {analyses.map((report) => (
            <details key={report.id} className="analysis-report">
              <summary>
                <span>{formatHour(report.hourStart)}</span>
                <span className={report.changeRatio >= 0 ? 'delta-up' : 'delta-down'}>
                  {report.changeRatio >= 0 ? '+' : ''}{report.changeRatio.toFixed(2)}%
                </span>
                <span className="report-samples">{report.sampleCount} 点</span>
              </summary>
              <ReportBody report={report} />
            </details>
          ))}
        </div>
      )}
    </section>
  );
}
