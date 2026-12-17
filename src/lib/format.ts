export const number = new Intl.NumberFormat('en-US');
export const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat('en-US', { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const fullDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

export const tabulate = (value: number | null) => value === null ? '—' : number.format(value);
export const rate = (value: number | null) => value === null ? '—' : percent.format(value);
export const points = (value: number) => `${value >= .00005 ? '+' : value <= -.00005 ? '−' : ''}${(Math.abs(value) * 100).toFixed(2)} pp`;

export function formatRange(start: string, end: string, withYear = true) {
  return (withYear ? fullDate : shortDate).formatRange(new Date(start), new Date(end)).replace(/\s*–\s*/g, '–');
}

export function offsetDate(date: string, days: number) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}
