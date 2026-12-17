export interface Totals {
  requests: number | null;
  errors: number | null;
  errorRate: number | null;
}

export interface Service {
  id: string;
  name: string;
}

export interface Trend {
  currentRate: number;
  previousRate: number;
  change: number;
  currentErrors: number;
}

export interface ServiceUsage extends Service, Totals {
  reportingDays: number;
  trend: Trend | null;
}

export interface DailyUsage extends Totals {
  date: string;
  reportingServices: number;
}

export interface Quality {
  inputRows: number;
  invalidRows: number;
  duplicateRows: number;
  conflictingDays: number;
}

export interface Dashboard {
  dataset: {
    start: string | null;
    end: string | null;
    services: Service[];
    quality: Quality;
    isSample: boolean;
  };
  range: { start: string | null; end: string | null; days: number };
  summary: Totals & {
    reportingServices: number;
    selectedServices: number;
    reportingDays: number;
    coveredServiceDays: number;
    expectedServiceDays: number;
  };
  daily: DailyUsage[];
  services: ServiceUsage[];
  insight: (ServiceUsage & { trend: Trend }) | null;
}
