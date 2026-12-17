import { useEffect, useRef } from 'react';
import type { Dashboard } from '../shared';
import { UsageChart, type Metric } from './usage-chart';

export function ChartPanel({ data, metric, onMetric }: { data: Dashboard; metric: Metric; onMetric: (value: Metric) => void }) {
  const { daily, summary: { selectedServices } } = data;
  const canvas = useRef<HTMLCanvasElement>(null);
  const tooltip = useRef<HTMLDivElement>(null);
  const empty = useRef<HTMLDivElement>(null);
  const live = useRef<HTMLDivElement>(null);
  const chart = useRef<UsageChart | null>(null);

  useEffect(() => {
    if (!canvas.current || !tooltip.current || !empty.current || !live.current) return;
    const instance = new UsageChart(canvas.current, tooltip.current, empty.current, live.current);
    chart.current = instance;
    return () => { instance.destroy(); chart.current = null; };
  }, []);

  useEffect(() => {
    chart.current?.update(daily, metric, selectedServices);
  }, [daily, metric, selectedServices]);

  const description = metric === 'requests' ? 'Daily request volume' : 'Daily share of failed requests';
  const partial = daily.some(day => day[metric] !== null && day.reportingServices < selectedServices);
  return (
    <section className="panel traffic-panel" id="traffic-panel" aria-labelledby="traffic-title" data-chart-metric={metric}>
      <div className="panel-heading">
        <div><h2 id="traffic-title">Usage over time</h2><p>{description}</p></div>
        <div className="chart-modes" role="group" aria-label="Chart metric">
          <button type="button" data-metric="requests" aria-pressed={metric === 'requests'} onClick={() => onMetric('requests')}>Requests</button>
          <button type="button" data-metric="errorRate" aria-pressed={metric === 'errorRate'} onClick={() => onMetric('errorRate')}>Error rate</button>
        </div>
      </div>
      <div className="chart-wrap">
        <canvas id="usage-chart" ref={canvas} tabIndex={0} aria-label={`${description} chart. Use the left and right arrow keys for daily values.`} />
        <div className="chart-tooltip" id="chart-tooltip" ref={tooltip} hidden />
        <div className="chart-empty" ref={empty} hidden />
        <div className="sr-only" role="status" ref={live} />
      </div>
      {partial && <div className="chart-footer"><span className="hollow-dot" />Partial coverage</div>}
    </section>
  );
}
