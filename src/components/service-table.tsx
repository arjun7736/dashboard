import { useState } from 'react';
import type { Dashboard, ServiceUsage } from '../shared';
import { points, rate, tabulate } from '../lib/format';
import { Icon } from './icon';

const serviceIcons: Record<string, string> = {
  'payments api': 'card', identity: 'lock', search: 'search', checkout: 'cart',
  notifications: 'bell', reporting: 'report', 'file storage': 'storage',
  'payments-api': 'card', 'auth-api': 'lock', reports: 'report', ledger: 'report',
  'media-resize': 'box', 'web-gateway': 'activity',
};

const columns = [
  ['name', 'Service'], ['errorRate', 'Error rate'], ['trend', '7-day change'],
  ['requests', 'Requests'], ['errors', 'Failed requests'],
] as const;

type SortKey = (typeof columns)[number][0];
type Sort = { key: SortKey; ascending: boolean };

function compare(a: ServiceUsage, b: ServiceUsage, { key, ascending }: Sort) {
  const direction = ascending ? 1 : -1;
  if (key === 'name') return direction * a.name.localeCompare(b.name);
  const aValue = key === 'trend' ? a.trend?.change ?? null : a[key];
  const bValue = key === 'trend' ? b.trend?.change ?? null : b[key];
  if (aValue === null && bValue === null) return a.name.localeCompare(b.name);
  if (aValue === null) return 1;
  if (bValue === null) return -1;
  return direction * (aValue - bValue) || a.name.localeCompare(b.name);
}

function TrendValue({ trend }: { trend: NonNullable<ServiceUsage['trend']> }) {
  const direction = trend.change >= .00005 ? 'up' : trend.change <= -.00005 ? 'down' : '';
  return (
    <span className={`trend ${direction}`} title={`${rate(trend.previousRate)} to ${rate(trend.currentRate)}`}>
      {direction && <Icon name={direction === 'up' ? 'arrowUp' : 'arrowDown'} />}{points(trend.change)}
    </span>
  );
}

export function ServiceTable({ data, onSelect, onReset }: { data: Dashboard; onSelect: (service: string) => void; onReset: () => void }) {
  const [sort, setSort] = useState<Sort>({ key: 'errorRate', ascending: false });
  const rows = [...data.services].sort((a, b) => compare(a, b, sort));

  return (
    <section className="panel services-panel" id="services" aria-labelledby="services-title" tabIndex={-1}>
      <div className="panel-heading">
        <h2 id="services-title">Service breakdown</h2><span className="service-count">{rows.length} {rows.length === 1 ? 'service' : 'services'}</span>
      </div>
      <div className="table-scroll" tabIndex={0} role="region" aria-label="Per-service results">
        <table>
          <thead><tr>{columns.map(([key, title]) => {
            const active = key === sort.key;
            return (
              <th key={key} scope="col" className={key === 'name' ? undefined : 'numeric'} aria-sort={active ? (sort.ascending ? 'ascending' : 'descending') : undefined}>
                <button type="button" data-sort={key} title={key === 'trend' ? 'Latest seven days versus the prior seven, in percentage points' : undefined} onClick={() => setSort({ key, ascending: active ? !sort.ascending : key === 'name' })}>
                  {title} <Icon name={active ? (sort.ascending ? 'arrowUp' : 'arrowDown') : 'sort'} />
                </button>
              </th>
            );
          })}</tr></thead>
          <tbody id="service-rows">{rows.map(row => (
            <tr key={row.id} className={row.id === data.insight?.id ? 'alert-service' : undefined}>
              <th scope="row">
                <button className="service-link" type="button" title={`${row.reportingDays} of ${data.range.days} days reporting`} onClick={() => onSelect(row.id)}>
                  <Icon name={serviceIcons[row.id] ?? 'box'} />{row.name}
                </button>
              </th>
              <td className="numeric">{rate(row.errorRate)}</td>
              <td className="numeric" title={row.trend ? undefined : 'Requires two complete weeks and at least 1,000 requests in each week.'}>{row.trend ? <TrendValue trend={row.trend} /> : '—'}</td>
              <td className="numeric">{tabulate(row.requests)}</td><td className="numeric">{tabulate(row.errors)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      {!rows.length && <div className="table-empty" id="table-empty"><p>No services match your filters.</p><button type="button" id="clear-filters" onClick={onReset}>Clear filters</button></div>}
    </section>
  );
}
