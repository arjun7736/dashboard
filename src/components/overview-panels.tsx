import type { RefObject } from 'react';
import type { Dashboard } from '../shared';
import { compact, formatRange, number, offsetDate, points, rate, tabulate } from '../lib/format';
import { Icon } from './icon';

export function SummaryCards({ summary }: { summary: Dashboard['summary'] }) {
  const { requests, errors, errorRate, reportingDays, selectedServices, reportingServices, expectedServiceDays, coveredServiceDays } = summary;
  return (
    <section className="metrics" aria-label="Key metrics">
      <article className="metric-card metric-card-traffic">
        <div className="metric-heading"><Icon name="activity" className="metric-icon metric-traffic" /><h2>Total requests</h2></div>
        <div className="metric-value" id="requests-value" title={requests === null ? undefined : `${number.format(requests)} requests`}>
          {requests !== null && requests >= 100_000 ? compact.format(requests) : tabulate(requests)}
        </div>
        <p className="metric-detail">{requests === null ? 'No requests reported' : `${number.format(Math.round(requests / reportingDays))} per reporting day`}</p>
      </article>
      <article className="metric-card">
        <div className="metric-heading"><Icon name="target" className="metric-icon metric-error" /><h2>Error rate</h2></div>
        <div className="metric-value" id="errors-value">{rate(errorRate)}</div>
        <p className="metric-detail">{errors === null ? 'No error counts reported' : `${number.format(errors)} failed requests`}</p>
      </article>
      <article className="metric-card">
        <div className="metric-heading"><Icon name="services" className="metric-icon metric-services" /><h2>Services reporting</h2></div>
        <div className="metric-value" id="services-value">{selectedServices ? <>{reportingServices}<small> / {selectedServices}</small></> : '—'}</div>
        <div className={`coverage${coveredServiceDays < expectedServiceDays ? ' partial' : ''}`}>
          <p className="metric-detail">{expectedServiceDays ? `${coveredServiceDays} of ${expectedServiceDays} service-days covered` : 'No service-days selected'}</p>
          {!!expectedServiceDays && <progress id="coverage-meter" max={1} value={coveredServiceDays / expectedServiceDays} aria-label="Share of service-days covered" />}
        </div>
      </article>
    </section>
  );
}

export function ReliabilityAlert({ data, onView }: { data: Dashboard; onView?: (service: string) => void }) {
  const { insight: alert, range, summary, services } = data;
  const comparable = services.some(service => service.trend !== null);
  return (
    <section className="panel insight" id="insight-panel" aria-labelledby="insight-heading" data-tone={alert ? 'warning' : comparable ? 'clear' : 'neutral'}>
      <div className="insight-heading"><Icon name={alert ? 'alert' : comparable ? 'check' : 'activity'} className="insight-icon" /><h2 id="insight-heading">Reliability alert</h2></div>
      {alert && range.end ? (
        <div id="insight">
          <h3 id="insight-title">{alert.name} error rate is rising</h3>
          <dl className="comparison">
            <div><dt>{formatRange(offsetDate(range.end, -13), offsetDate(range.end, -7), false)}</dt><dd id="previous-rate">{rate(alert.trend.previousRate)}</dd></div>
            <div><dt>{formatRange(offsetDate(range.end, -6), range.end, false)}</dt><dd id="current-rate">{rate(alert.trend.currentRate)}</dd></div>
          </dl>
          <p className="insight-detail"><Icon name="arrowUp" /><span id="insight-detail">{points(alert.trend.change)}</span><span>vs. prior week</span></p>
        </div>
      ) : (
        <div className="insight-empty">
          <h3 id="insight-empty-title">{comparable ? 'No alerts in this range' : 'Weekly comparison unavailable'}</h3>
          <p>{comparable ? 'Eligible services stayed below the 0.30 percentage-point alert threshold.' : summary.selectedServices ? 'An alert requires two complete weeks with at least 1,000 requests each.' : 'Select a service to review its weekly error rate.'}</p>
        </div>
      )}
      {alert && onView && <button className="insight-action" id="insight-action" type="button" onClick={() => onView(alert.id)}>View service <Icon name="arrowRight" /></button>}
    </section>
  );
}

export function DataQuality({ data, dialog }: { data: Dashboard; dialog: RefObject<HTMLDialogElement | null> }) {
  const { dataset, summary } = data;
  const { quality } = dataset;
  const source = dataset.isSample ? 'Sample dataset' : 'Usage dataset';
  const dates = dataset.start && dataset.end ? ` · ${formatRange(dataset.start, dataset.end)} · UTC` : '';
  const rows: [string, number][] = [
    ['Input rows', quality.inputRows], ['Invalid rows skipped', quality.invalidRows],
    ['Identical duplicates removed', quality.duplicateRows], ['Conflicting service-days excluded', quality.conflictingDays],
  ];
  return (
    <dialog id="data-dialog" ref={dialog} aria-labelledby="data-title">
      <div className="dialog-content">
        <div className="dialog-heading">
          <div><h2 id="data-title">Data quality</h2><p>{source + dates}</p></div>
          <form method="dialog"><button className="icon-button" type="submit" aria-label="Close data quality"><Icon name="close" /></button></form>
        </div>
        <dl className="quality-list">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{number.format(value)}</dd></div>)}</dl>
        <p id="quality-coverage">Current selection covers {summary.coveredServiceDays} of {summary.expectedServiceDays} expected service-days.</p>
        <p>Error rates divide total failed requests by total requests. Totals include the records received, and missing service-days reduce coverage.</p>
        <p>The alert compares the latest seven days in the selection with the previous seven. It flags increases of at least 0.30 percentage points when the service reported every day and had at least 1,000 requests in each week.</p>
      </div>
    </dialog>
  );
}
