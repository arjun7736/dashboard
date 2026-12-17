import { Dashboard } from '../components/dashboard';
import { readUsageDataset } from '../lib/usage-dataset';
import { buildDashboard } from '../usage';

export const dynamic = 'force-dynamic';

export default async function OverviewPage() {
  try {
    const data = buildDashboard(await readUsageDataset());
    return <Dashboard initialData={data} />;
  } catch (error) {
    console.error('Unable to load Relay usage data.', error);
    return <Dashboard initialData={null} />;
  }
}
