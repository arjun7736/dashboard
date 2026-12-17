import type { DailyUsage } from '../shared';

export type Metric = 'requests' | 'errorRate';

const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const number = new Intl.NumberFormat('en-US');
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const percent = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 2 });
const colors = {
  requests: { line: '#7447df', fill: '#9f7af94f', end: '#9f7af905', guide: '#9d81c7' },
  errorRate: { line: '#bd4762', fill: '#e98eac50', end: '#e98eac05', guide: '#c58594' },
};

type Point = { x: number; y: number; index: number };

function tickStep(maximum: number) {
  const raw = (maximum || 1) / 4;
  const power = 10 ** Math.floor(Math.log10(raw));
  return ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(step => step >= raw / power) ?? 10) * power;
}

export class UsageChart {
  private rows: DailyUsage[] = [];
  private metric: Metric = 'requests';
  private serviceCount = 0;
  private active: number | null = null;
  private points = new Map<number, Point>();
  private coordinates: number[] = [];
  private context: CanvasRenderingContext2D;
  private listeners = new AbortController();
  private observer: ResizeObserver;

  constructor(
    private canvas: HTMLCanvasElement,
    private tooltip: HTMLElement,
    private empty: HTMLElement,
    private live: HTMLElement,
  ) {
    this.context = canvas.getContext('2d')!;
    this.observer = new ResizeObserver(() => this.draw());
    this.observer.observe(canvas);
    const options = { signal: this.listeners.signal };
    const inspectPointer = (event: PointerEvent) => {
      const offset = event.clientX - canvas.getBoundingClientRect().left;
      if (!this.coordinates.length) return;
      const nearest = this.coordinates.reduce((best, x, index) => (
        Math.abs(x - offset) < Math.abs(this.coordinates[best] - offset) ? index : best
      ), 0);
      this.inspect(nearest);
    };
    canvas.addEventListener('pointermove', inspectPointer, options);
    canvas.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'touch') return;
      canvas.focus({ preventScroll: true });
      inspectPointer(event);
    }, options);
    canvas.addEventListener('pointerleave', event => {
      if (event.pointerType !== 'touch') this.inspect(null);
    }, options);
    canvas.addEventListener('blur', () => this.inspect(null), options);
    canvas.addEventListener('focus', () => this.inspect(this.rows.length - 1), options);
    canvas.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key) || this.empty.hidden === false) return;
      event.preventDefault();
      const last = this.rows.length - 1;
      const current = this.active ?? last;
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? last : current + (event.key === 'ArrowLeft' ? -1 : 1);
      this.inspect(Math.max(0, Math.min(last, next)));
    }, options);
  }

  destroy() {
    this.listeners.abort();
    this.observer.disconnect();
  }

  update(rows: DailyUsage[], metric: Metric, serviceCount: number) {
    this.rows = rows;
    this.metric = metric;
    this.serviceCount = serviceCount;
    this.active = null;
    const label = metric === 'requests' ? 'Daily requests' : 'Daily error rate';
    this.canvas.setAttribute('aria-label', `${label} chart. Use the left and right arrow keys for daily values.`);
    this.live.textContent = '';
    this.draw();
  }

  private inspect(index: number | null) {
    if (this.active === index) return;
    this.active = index;
    this.draw();
  }

  private draw() {
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (!width || !height) return;
    const scale = devicePixelRatio || 1;
    if (this.canvas.width !== Math.round(width * scale)) this.canvas.width = Math.round(width * scale);
    if (this.canvas.height !== Math.round(height * scale)) this.canvas.height = Math.round(height * scale);
    const ctx = this.context;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, width, height);
    this.points.clear();
    this.coordinates = [];
    this.tooltip.hidden = true;

    const observed = this.rows.map(row => row[this.metric]).filter(value => value !== null);
    this.empty.hidden = observed.length > 0;
    this.canvas.tabIndex = observed.length ? 0 : -1;
    this.canvas.setAttribute('aria-hidden', String(!observed.length));
    if (!observed.length) {
      this.empty.textContent = this.serviceCount ? 'No values for this selection.' : 'No services match your filters.';
      return;
    }

    const left = width < 500 ? 42 : 52;
    const right = width - 19;
    const top = 13;
    const bottom = height - 28;
    const maximum = observed.reduce((max, value) => Math.max(max, value), 0);
    const step = tickStep(maximum || (this.metric === 'errorRate' ? .01 : 4));
    const ceiling = step * 4;
    ctx.font = '11px Inter, "Adwaita Sans", system-ui, sans-serif';
    ctx.fillStyle = '#6b617e';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#e9e2f1';
    ctx.lineWidth = 1;
    for (let tick = 0; tick <= 4; tick++) {
      const y = bottom - tick / 4 * (bottom - top);
      const value = tick * step;
      ctx.fillText(this.metric === 'errorRate' ? percent.format(value) : compact.format(value), left - 9, y);
      ctx.setLineDash(tick ? [3, 4] : []);
      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    const last = this.rows.length - 1;
    const plotWidth = right - left;
    this.coordinates = this.rows.map((_, index) => left + (last ? index / last : 0.5) * plotWidth);
    const labels = Math.min(this.rows.length, width < 480 ? 4 : width < 720 ? 6 : 7);
    for (let i = 0; i < labels; i++) {
      const index = labels === 1 ? 0 : Math.round(i * last / (labels - 1));
      ctx.textAlign = index === 0 && last ? 'left' : index === last && last ? 'right' : 'center';
      ctx.fillText(shortDate.format(new Date(this.rows[index].date)), this.coordinates[index], bottom + 17);
    }

    const segments: Point[][] = [];
    let segment: Point[] = [];
    for (const [index, row] of this.rows.entries()) {
      const value = row[this.metric];
      if (value === null) {
        if (segment.length) segments.push(segment);
        segment = [];
        continue;
      }
      const point = { x: this.coordinates[index], y: bottom - value / ceiling * (bottom - top), index };
      this.points.set(index, point);
      segment.push(point);
    }
    if (segment.length) segments.push(segment);

    const palette = colors[this.metric];
    const fill = ctx.createLinearGradient(0, top, 0, bottom);
    fill.addColorStop(0, palette.fill);
    fill.addColorStop(1, palette.end);
    ctx.lineJoin = ctx.lineCap = 'round';
    for (const line of segments) {
      const first = line[0];
      const end = line[line.length - 1];
      const path = new Path2D();
      path.moveTo(first.x, first.y);
      for (const point of line.slice(1)) path.lineTo(point.x, point.y);
      const area = new Path2D(path);
      area.lineTo(end.x, bottom);
      area.lineTo(first.x, bottom);
      area.closePath();
      ctx.fillStyle = fill;
      ctx.fill(area);
      ctx.strokeStyle = palette.line;
      ctx.lineWidth = 2.75;
      ctx.stroke(path);
      if (line.length === 1) this.dot(first, 3.5, false);
      for (const point of line) {
        if (this.rows[point.index].reportingServices < this.serviceCount) this.dot(point, 3);
      }
    }
    const endpoint = this.points.get(last);
    if (endpoint && this.rows[last].reportingServices === this.serviceCount) this.dot(endpoint, 3.5, false);
    if (this.active !== null) this.drawTooltip(width, top, bottom, this.active);
  }

  private dot(point: Point, radius: number, hollow = true) {
    const ctx = this.context;
    const color = colors[this.metric].line;
    ctx.fillStyle = hollow ? '#fff' : color;
    ctx.strokeStyle = hollow ? color : '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  private drawTooltip(width: number, top: number, bottom: number, index: number) {
    const row = this.rows[index];
    if (!row) return;
    const x = this.coordinates[index];
    const ctx = this.context;
    ctx.strokeStyle = colors[this.metric].guide;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.stroke();
    ctx.setLineDash([]);
    const point = this.points.get(index);
    if (point) this.dot(point, 4.5);

    const date = document.createElement('strong');
    date.textContent = shortDate.format(new Date(row.date));
    const value = document.createElement('span');
    if (this.metric === 'requests') value.textContent = row.requests === null ? 'No request data' : `${number.format(row.requests)} requests`;
    else value.textContent = row.errorRate === null ? 'Error rate unavailable' : `${percent.format(row.errorRate)} error rate`;
    const coverage = document.createElement('span');
    coverage.textContent = `${row.reportingServices} of ${this.serviceCount} services reporting`;
    this.tooltip.replaceChildren(date, value, coverage);
    this.tooltip.hidden = false;
    const edge = this.tooltip.offsetWidth;
    this.tooltip.style.left = `${Math.max(0, Math.min(width - edge, x + edge + 10 <= width ? x + 10 : x - edge - 10))}px`;
    this.tooltip.style.top = '6px';
    if (this.canvas === document.activeElement) {
      this.live.textContent = `${date.textContent}. ${value.textContent}. ${coverage.textContent}.`;
    }
  }
}
