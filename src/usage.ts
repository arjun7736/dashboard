import type { Dashboard, Quality, Service, ServiceUsage, Totals, Trend } from './shared.js';

const DAY = 86_400_000;
const MIN_WEEKLY_REQUESTS = 1_000;
const RISE_THRESHOLD = 0.003;
const columns = ['date', 'service', 'requests', 'errors'] as const;

type Counts = { requests: number; errors: number };
type InputRecord = Partial<Record<(typeof columns)[number], unknown>>;
type Dataset = {
  samples: Map<string, Map<number, Counts>>;
  services: Service[];
  start: number | null;
  end: number | null;
  quality: Quality;
  isSample: boolean;
};

export function parseDate(text: string): number {
  const time = Date.parse(text + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) ||
      !Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== text) {
    throw new Error('Dates must be valid calendar dates in YYYY-MM-DD format.');
  }
  return time;
}

function iso(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

function parseCount(input: unknown): number {
  const value = typeof input === 'string' && /^\d+$/.test(input.trim()) ? Number(input) : input;
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : NaN;
}

function cleanLabel(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

// A sticky match consumes one CSV field and its delimiter, including quoted line breaks.
function* csvRows(input: string): Generator<string[]> {
  const text = input.replace(/^\uFEFF/, '');
  const field = /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r\n|\n|\r|$)/y;
  let row: string[] = [];
  let cursor = 0;
  while (cursor < text.length) {
    field.lastIndex = cursor;
    const match = field.exec(text);
    if (!match) throw new Error('Malformed CSV field. Check field quotes and delimiters.');
    cursor = field.lastIndex;
    row.push(match[1]?.replace(/""/g, '"') ?? match[2]);
    if (match[3] !== ',') {
      if (row.length > 1 || row[0].trim()) yield row;
      row = [];
    }
  }
  if (row.length) yield [...row, ''];
}

function* csvRecords(csv: string): Generator<InputRecord> {
  const rows = csvRows(csv);
  const header = rows.next().value;
  const [dateIndex, serviceIndex, requestIndex, errorIndex] = columns.map(column => header?.indexOf(column) ?? -1);
  if (!header || [dateIndex, serviceIndex, requestIndex, errorIndex].includes(-1)) {
    throw new Error('CSV must include date, service, requests, and errors columns.');
  }
  for (const row of rows) {
    yield row.length === header.length ? {
      date: row[dateIndex], service: row[serviceIndex], requests: row[requestIndex], errors: row[errorIndex],
    } : {};
  }
}

function jsonRecords(input: string): InputRecord[] {
  const records: unknown = JSON.parse(input.replace(/^\uFEFF/, ''));
  if (!Array.isArray(records)) throw new Error('JSON must contain an array of usage records.');
  return records.map((row: unknown) =>
    row !== null && typeof row === 'object' && !Array.isArray(row) ? row as InputRecord : {});
}

export function loadDataset(input: string, { format = 'csv', isSample = false }: {
  format?: 'csv' | 'json'; isSample?: boolean;
} = {}): Dataset {
  const rows = format === 'json' ? jsonRecords(input) : csvRecords(input);
  const quality = { inputRows: 0, invalidRows: 0, duplicateRows: 0, conflictingDays: 0 };
  const names = new Map<string, string>();
  const samples: Dataset['samples'] = new Map();
  const conflicts = new Map<string, Set<number>>();
  let start: number | null = null;
  let end: number | null = null;

  for (const row of rows) {
    quality.inputRows++;
    const name = typeof row.service === 'string' ? cleanLabel(row.service) : '';
    const id = name.toLowerCase();
    const requests = parseCount(row.requests);
    const errors = parseCount(row.errors);
    if (!name || typeof row.date !== 'string' || !Number.isFinite(requests) || !Number.isFinite(errors) || errors > requests) {
      quality.invalidRows++;
      continue;
    }
    let date: number;
    try {
      date = parseDate(row.date.trim());
    } catch {
      quality.invalidRows++;
      continue;
    }
    start = Math.min(start ?? date, date);
    end = Math.max(end ?? date, date);
    if (!names.has(id)) names.set(id, name);
    let serviceSamples = samples.get(id);
    if (!serviceSamples) {
      serviceSamples = new Map();
      samples.set(id, serviceSamples);
    }
    if (conflicts.get(id)?.has(date)) continue;
    const existing = serviceSamples.get(date);
    if (!existing) {
      serviceSamples.set(date, { requests, errors });
    } else if (existing.requests === requests && existing.errors === errors) {
      quality.duplicateRows++;
    } else {
      serviceSamples.delete(date);
      if (!conflicts.has(id)) conflicts.set(id, new Set());
      conflicts.get(id)!.add(date);
      quality.conflictingDays++;
    }
  }

  const services = Array.from(names, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  return { samples, services, start, end, quality, isSample };
}

function summarize(samples: Counts[]): Totals {
  if (!samples.length) return { requests: null, errors: null, errorRate: null };
  let requests = 0;
  let errors = 0;
  for (const sample of samples) {
    requests += sample.requests;
    errors += sample.errors;
  }
  return { requests, errors, errorRate: requests ? errors / requests : null };
}

function compareWeeks(samples: Map<number, Counts>, end: number): Trend | null {
  const weeks = [[], []] as Counts[][];
  for (let offset = 0; offset < 14; offset++) {
    const sample = samples.get(end - offset * DAY);
    if (!sample) return null;
    weeks[Math.floor(offset / 7)].push(sample);
  }
  const [current, previous] = weeks.map(summarize);
  if ((current.requests ?? 0) < MIN_WEEKLY_REQUESTS || (previous.requests ?? 0) < MIN_WEEKLY_REQUESTS) return null;
  const currentRate = current.errorRate!;
  const previousRate = previous.errorRate!;
  return { currentRate, previousRate, change: currentRate - previousRate, currentErrors: current.errors! };
}

export function buildDashboard(dataset: Dataset, filters: { start?: string; end?: string; service?: string; q?: string } = {}): Dashboard {
  const start = filters.start ? parseDate(filters.start) : dataset.start;
  const end = filters.end ? parseDate(filters.end) : dataset.end;
  if (start !== null && end !== null && start > end) throw new Error('Start date must be on or before end date.');
  for (const bound of [start, end]) {
    if (bound !== null && (dataset.start === null || dataset.end === null || bound < dataset.start || bound > dataset.end)) {
      throw new Error('Dates must be within the available dataset.');
    }
  }

  const service = cleanLabel(filters.service ?? '').toLowerCase();
  if (service && !dataset.services.some(candidate => candidate.id === service)) throw new Error('Unknown service.');
  const query = cleanLabel(filters.q ?? '').toLowerCase();
  const selected = dataset.services.filter(candidate => (!service || service === candidate.id) && candidate.id.includes(query));
  const days = start !== null && end !== null ? (end - start) / DAY + 1 : 0;
  const byDay = new Map<number, Counts[]>();
  const services = selected.map<ServiceUsage>(candidate => {
    const samples = dataset.samples.get(candidate.id)!;
    const inRange: Counts[] = [];
    for (const [date, sample] of samples) {
      if (start === null || end === null || date < start || date > end) continue;
      inRange.push(sample);
      if (!byDay.has(date)) byDay.set(date, []);
      byDay.get(date)!.push(sample);
    }
    return {
      ...candidate, ...summarize(inRange), reportingDays: inRange.length,
      trend: end !== null && days >= 14 ? compareWeeks(samples, end) : null,
    };
  });

  const rising = services.filter((row): row is ServiceUsage & { trend: Trend } => row.trend !== null && row.trend.change >= RISE_THRESHOLD - 1e-12);
  rising.sort((a, b) => b.trend.change - a.trend.change || b.trend.currentErrors - a.trend.currentErrors);
  const allSamples = [...byDay.values()].flat();
  const daily = Array.from({ length: days }, (_, offset) => {
    const day = start! + offset * DAY;
    const samples = byDay.get(day) ?? [];
    return { date: iso(day), ...summarize(samples), reportingServices: samples.length };
  });
  return {
    dataset: {
      start: dataset.start === null ? null : iso(dataset.start),
      end: dataset.end === null ? null : iso(dataset.end),
      services: dataset.services, quality: dataset.quality, isSample: dataset.isSample,
    },
    range: { start: start === null ? null : iso(start), end: end === null ? null : iso(end), days },
    summary: {
      ...summarize(allSamples), reportingServices: services.filter(row => row.reportingDays > 0).length,
      selectedServices: selected.length, reportingDays: byDay.size,
      coveredServiceDays: allSamples.length, expectedServiceDays: selected.length * days,
    },
    services, daily, insight: rising[0] ?? null,
  };
}
