import { useEffect, useRef, useState, type FormEvent, type RefObject } from 'react';
import type { Dashboard } from '../shared';
import { formatRange, offsetDate } from '../lib/format';
import { Icon } from './icon';

type DateFilterProps = {
  dataset: Dashboard['dataset'] | undefined;
  range: Dashboard['range'] | undefined;
  onChange: (start: string, end: string) => void;
};

function DateFilter({ dataset, range, onChange }: DateFilterProps) {
  const [open, setOpen] = useState(false);
  const picker = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const startInput = useRef<HTMLInputElement>(null);
  const endInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !picker.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  function apply(start: string, end: string) {
    setOpen(false);
    button.current?.focus();
    onChange(start, end);
  }

  function preset(days?: number) {
    if (!dataset?.start || !dataset.end) return;
    const { start, end } = dataset;
    const from = days ? offsetDate(end, 1 - days) : start;
    apply(from > start ? from : start, end);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!startInput.current || !endInput.current) return;
    const { value: start } = startInput.current;
    const { value: end } = endInput.current;
    if (start > end) {
      endInput.current.setCustomValidity('End date must be on or after the start date.');
      endInput.current.reportValidity();
      return;
    }
    apply(start, end);
  }

  return (
    <div className="date-filter" ref={picker}>
      <button className="control date-button" id="date-button" ref={button} type="button" aria-expanded={open} aria-controls="date-panel" disabled={!dataset?.start || !dataset.end} onClick={() => setOpen(!open)}>
        <Icon name="calendar" /><span id="date-label">{range?.start && range.end ? formatRange(range.start, range.end) : 'Date range'}</span><Icon name="chevronDown" className="chevron" />
      </button>
      {open && (
        <form id="date-panel" className="date-panel" onSubmit={submit} onChange={() => endInput.current?.setCustomValidity('')}>
          <div className="date-presets" role="group" aria-label="Date presets">
            <button type="button" data-days="7" onClick={() => preset(7)}>Last 7 days</button>
            <button type="button" data-days="14" onClick={() => preset(14)}>Last 14 days</button>
            <button type="button" data-days="all" onClick={() => preset()}>Full range</button>
          </div>
          <div className="date-fields">
            <label>Start date<input ref={startInput} name="start" type="date" defaultValue={range?.start ?? ''} min={dataset?.start ?? undefined} max={dataset?.end ?? undefined} required /></label>
            <label>End date<input ref={endInput} name="end" type="date" defaultValue={range?.end ?? ''} min={dataset?.start ?? undefined} max={dataset?.end ?? undefined} required /></label>
          </div>
          <button className="primary-button" type="submit">Apply range</button>
        </form>
      )}
    </div>
  );
}

export function UsageFilters({ data, service, search, canReset, serviceRef, onService, onSearch, onDate, onReset }: {
  data: Dashboard | null;
  service: string;
  search: string;
  canReset: boolean;
  serviceRef: RefObject<HTMLSelectElement | null>;
  onService: (value: string) => void;
  onSearch: (value: string) => void;
  onDate: DateFilterProps['onChange'];
  onReset: () => void;
}) {
  const services = data?.dataset.services ?? [];
  return (
    <div className="toolbar" role="group" aria-label="Usage filters">
      <div className="filters">
        <DateFilter dataset={data?.dataset} range={data?.range} onChange={onDate} />
        <label className="control select-control">
          <Icon name="services" /><span className="sr-only">Service</span>
          <select id="service-filter" ref={serviceRef} value={service} disabled={!services.length} onChange={event => onService(event.target.value)}>
            <option value="">All services</option>
            {services.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
          </select>
          <Icon name="chevronDown" className="chevron" />
        </label>
      </div>
      <div className="filters search-filters">
        <button className="reset-button" id="reset-filters" type="button" hidden={!canReset} onClick={onReset}>Reset filters</button>
        <label className="control search-control">
          <Icon name="search" /><span className="sr-only">Search services</span>
          <input id="service-search" type="search" value={search} placeholder="Search services…" autoComplete="off" disabled={!services.length} onChange={event => onSearch(event.target.value)} />
        </label>
      </div>
    </div>
  );
}
