'use client';

import { useEffect, useRef, useState } from 'react';
import type { Dashboard as UsageData } from '../shared';
import { formatRange } from '../lib/format';
import { ChartPanel } from './chart-panel';
import { UsageFilters } from './filters';
import { Icon } from './icon';
import { DataQuality, ReliabilityAlert, SummaryCards } from './overview-panels';
import { ServiceTable } from './service-table';
import type { Metric } from './usage-chart';

const defaults = { start: '', end: '', service: '', q: '' };
type Filters = typeof defaults;
type View = 'overview' | 'services';

function WorkspaceNavigation({ dataset, view, onView, onQuality }: {
  dataset: UsageData['dataset'] | undefined;
  view: View;
  onView: (view: View) => void;
  onQuality: () => void;
}) {
  return (
    <aside className="sidebar" aria-label="Workspace sidebar">
      <a className="brand" href="#overview" aria-label="Relay overview" onClick={() => onView('overview')}>
        <Icon name="relay" className="brand-mark" /><span>Relay<span className="brand-period">.</span></span>
      </a>
      <nav className="navigation" aria-label="Workspace">
        <a className={`nav-link${view === 'overview' ? ' active' : ''}`} href="#overview" aria-current={view === 'overview' ? 'location' : undefined} onClick={() => onView('overview')}><Icon name="overview" />Overview</a>
        <a className={`nav-link${view === 'services' ? ' active' : ''}`} href="#services" aria-current={view === 'services' ? 'location' : undefined} onClick={() => onView('services')}><Icon name="services" />Services</a>
        <button className="nav-link" type="button" disabled={!dataset} onClick={onQuality}><Icon name="database" />Data quality</button>
      </nav>
      <div className="sidebar-footer">
        <Icon name="calendar" className="sidebar-footer-icon" />
        <div><strong>Usage dataset</strong><span>{dataset?.start && dataset.end ? formatRange(dataset.start, dataset.end) : 'Daily reporting · UTC'}</span></div>
      </div>
    </aside>
  );
}

export function Dashboard({ initialData }: { initialData: UsageData | null }) {
  const [data, setData] = useState(initialData);
  const [view, setView] = useState<View>('overview');
  const [metric, setMetric] = useState<Metric>('requests');
  const [search, setSearch] = useState('');
  const [selection, setSelection] = useState<{ filters: Filters; defer: boolean } | null>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(!initialData);
  const service = useRef<HTMLSelectElement>(null);
  const quality = useRef<HTMLDialogElement>(null);
  const filters = selection?.filters ?? defaults;
  const canReset = Boolean(filters.service || filters.q ||
    (filters.start && filters.start !== data?.dataset.start) || (filters.end && filters.end !== data?.dataset.end));

  useEffect(() => {
    function syncHash() { setView(location.hash === '#services' ? 'services' : 'overview'); }
    syncHash();
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  useEffect(() => {
    if (!selection) return;
    const { filters: nextFilters, defer } = selection;
    const controller = new AbortController();
    const { signal } = controller;

    async function updateUsage() {
      try {
        const query = new URLSearchParams();
        for (const [key, value] of Object.entries(nextFilters)) if (value) query.set(key, value);
        const response = await fetch(`/api/usage?${query}`, { signal });
        if (!response.ok) throw new Error('Usage data could not be loaded.');
        const result: UsageData = await response.json();
        if (!signal.aborted) setData(result);
      } catch {
        if (!signal.aborted) setFailed(true);
      } finally {
        if (!signal.aborted) setPending(false);
      }
    }

    if (!defer) void updateUsage();
    const timer = defer ? window.setTimeout(updateUsage, 130) : undefined;
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [selection]);

  function updateFilters(patch: Partial<Filters>, defer = false) {
    setFailed(false);
    setPending(true);
    setSelection(previous => ({ filters: { ...(previous?.filters ?? defaults), ...patch }, defer }));
  }

  function resetFilters() {
    setSearch('');
    service.current?.focus();
    updateFilters(defaults);
  }

  function drillDown(id: string, showErrors = false) {
    if (showErrors) setMetric('errorRate');
    setSearch('');
    setView('overview');
    window.history.replaceState(null, '', '#overview');
    window.scrollTo(0, 0);
    service.current?.focus({ preventScroll: true });
    updateFilters({ service: id, q: '' });
  }

  function openQuality() { quality.current?.showModal(); }

  const noRecords = data && !data.dataset.services.length;
  const notice = failed ? 'Usage data could not be loaded.' : noRecords ? 'The dataset has no valid usage records. See Data quality for details.' : !data ? 'Loading usage data…' : '';

  return (
    <>
      <a className="skip-link" href="#overview">Skip to dashboard</a>
      <WorkspaceNavigation dataset={data?.dataset} view={view} onView={setView} onQuality={openQuality} />
      <div className="workspace">
        <header className="topbar">
          <div className="breadcrumbs"><span>Workspace</span><Icon name="chevronRight" /><strong>{view === 'services' ? 'Services' : 'Overview'}</strong></div>
          {data && <button type="button" className="source-badge" onClick={openQuality}><Icon name="database" /><span>{data.dataset.isSample ? 'Sample data' : 'Usage data'}</span><Icon name="chevronRight" /></button>}
        </header>
        <main id="overview" tabIndex={-1}>
          <div className="page-heading">
            <div className="hero-pattern" aria-hidden="true"><span /><span /><span /></div>
            <h1>Operations overview</h1><p>Daily traffic, errors, and reporting across your services.</p>
          </div>
          <UsageFilters
            data={data} service={filters.service} search={search} canReset={canReset} serviceRef={service}
            onService={value => updateFilters({ service: value })} onDate={(start, end) => updateFilters({ start, end })}
            onSearch={value => { setSearch(value); updateFilters({ q: value.trim() }, true); }} onReset={resetFilters}
          />
          <div id="notice" className={`notice${failed ? ' error' : ''}`} role="status" hidden={!notice}>
            {notice}{failed && <button type="button" onClick={() => updateFilters({})}>Retry</button>}
          </div>
          {data && !failed && !noRecords && (
            <section id="dashboard" aria-label="Usage dashboard" aria-busy={pending}>
              <SummaryCards summary={data.summary} />
              <div className="monitor-grid">
                <ReliabilityAlert data={data} onView={filters.service ? undefined : id => drillDown(id, true)} />
                <ChartPanel data={data} metric={metric} onMetric={setMetric} />
              </div>
              <ServiceTable data={data} onSelect={drillDown} onReset={resetFilters} />
            </section>
          )}
        </main>
      </div>
      {data && <DataQuality data={data} dialog={quality} />}
    </>
  );
}
