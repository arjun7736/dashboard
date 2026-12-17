import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDashboard, loadDataset } from '../usage.js';

const header = 'date,service,requests,errors\n';

function dashboard(rows: string[], filters?: Parameters<typeof buildDashboard>[1]) {
  return buildDashboard(loadDataset(header + rows.join('\n')), filters);
}

test('normalizes service labels and excludes invalid, duplicate, and conflicting records', () => {
  const result = dashboard([
    '2026-11-01,Payments API,100,2',
    '2026-11-01,  payments   api  ,100,2',
    '2026-11-02,Payments API,110,9',
    '2026-11-02,Payments API,120,9',
    '2026-11-02,Payments API,110,9',
    '2026-11-03,"Cache, East",235,2',
    '2026-11-04,"Cache, East",0,0',
    '2026-11-04,Payments API,,1',
    '2026-11-04,Payments API,9,12',
    '2026-11-31,Payments API,100,1',
  ]);
  assert.equal(result.dataset.services.length, 2);
  assert.deepEqual(result.dataset.quality, { inputRows: 10, invalidRows: 3, duplicateRows: 1, conflictingDays: 1 });
  assert.equal(result.summary.requests, 335);
  assert.equal(result.summary.errors, 4);
  assert.equal(result.summary.errorRate, 4 / 335);
  assert.equal(result.summary.coveredServiceDays, 3);
  assert.equal(result.summary.expectedServiceDays, 8);
  assert.equal(result.daily[1].requests, null);
  assert.equal(result.daily[3].requests, 0);
  assert.equal(result.daily[3].errorRate, null);
});

test('scopes totals, coverage and search to the inclusive date range and service filters', () => {
  const rows = [
    '2026-11-01,Payments API,100,2', '2026-11-02,Payments API,110,4',
    '2026-11-02,Reporting,800,9', '2026-11-03,Reporting,900,9',
  ];
  const result = dashboard(rows, { start: '2026-11-02', end: '2026-11-02', service: 'PAYMENTS API', q: ' pay ' });
  assert.deepEqual(result.range, { start: '2026-11-02', end: '2026-11-02', days: 1 });
  assert.equal(result.summary.requests, 110);
  assert.equal(result.summary.expectedServiceDays, 1);
  assert.equal(result.services[0].id, 'payments api');
  const unmatched = dashboard(rows, { service: 'reporting', q: 'pay' });
  assert.deepEqual(unmatched.services, []);
  assert.equal(unmatched.summary.requests, null);
});

test('flags a rise only with two complete and sufficiently sampled weeks inside the selection', () => {
  const rows = Array.from({ length: 14 }, (_, offset) => {
    const day = String(offset + 1).padStart(2, '0');
    const errors = offset < 7 ? 1 : 7;
    return [`2026-11-${day},Payments API,1000,${errors}`, `2026-11-${day},Low traffic,9,${errors}`];
  }).flat();
  const result = dashboard(rows);
  assert.equal(result.insight?.id, 'payments api');
  assert.equal(result.insight?.trend.previousRate, .001);
  assert.equal(result.insight?.trend.currentRate, .007);
  assert.equal(result.services.find(service => service.id === 'low traffic')?.trend, null);
  assert.equal(dashboard(rows, { start: '2026-11-02' }).insight, null);
  assert.equal(dashboard(rows.filter(row => !row.startsWith('2026-11-05,Payments'))).insight, null);
});

test('reports empty datasets and rejects invalid filters', () => {
  const result = dashboard([]);
  assert.equal(result.range.days, 0);
  assert.equal(result.summary.requests, null);
  assert.deepEqual(result.daily, []);

  const rows = ['2026-11-01,Payments API,100,2', '2026-11-30,Payments API,100,2'];
  assert.throws(() => dashboard(rows, { end: '2026-11-31' }), /valid calendar dates/);
  assert.throws(() => dashboard(rows, { start: '2026-11-02', end: '2026-11-01' }), /on or before/);
  assert.throws(() => dashboard(rows, { service: 'unknown' }), /Unknown service/);
  assert.throws(() => dashboard(rows, { start: '2026-10-28' }), /within the available dataset/);
});

test('accepts CRLF, a UTF-8 BOM, reordered columns and escaped quotes', () => {
  const csv = '\uFEFFerrors,requests,service,date,notes\r\n1,52,"Search ""East""",2026-11-01,"first\r\nsecond"\r\n';
  const result = buildDashboard(loadDataset(csv));
  assert.equal(result.services[0].name, 'Search "East"');
  assert.equal(result.summary.requests, 52);
  assert.throws(() => loadDataset(header + '2026-11-01,"Unclosed'), /Malformed CSV/);
});

test('reads JSON usage rows and applies the same quality rules as CSV', () => {
  const rows = [
    { date: '2026-10-12', service: 'payments-api', requests: 90, errors: 1, p95_ms: null, cost_usd: -10 },
    { date: '2026-10-12', service: 'Payments-API', requests: 90, errors: 1 },
    { date: '2026-10-13', service: 'payments-api', requests: 100, errors: 2 },
    { date: '2026-10-13', service: 'Payments-API', requests: 800, errors: 3 },
    { date: '2026-10-14', service: 'payments-api', requests: null, errors: 0 },
    null,
  ];
  const result = buildDashboard(loadDataset(JSON.stringify(rows), { format: 'json' }));
  assert.deepEqual(result.dataset.quality, { inputRows: 6, invalidRows: 2, duplicateRows: 1, conflictingDays: 1 });
  assert.equal(result.summary.requests, 90);
  assert.equal(result.summary.coveredServiceDays, 1);
  assert.equal(result.daily[1].requests, null);
  assert.throws(() => loadDataset('{}', { format: 'json' }), /array of usage records/);
});
