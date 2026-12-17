import { readUsageDataset } from '../../../lib/usage-dataset';
import { buildDashboard } from '../../../usage';

const headers = { 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' };

export async function GET(request: Request) {
  let dataset: Awaited<ReturnType<typeof readUsageDataset>>;
  try {
    dataset = await readUsageDataset();
  } catch (error) {
    console.error('Unable to load Relay usage data.', error);
    return Response.json({ error: 'Usage data could not be loaded.' }, { status: 500, headers });
  }

  const query = new URL(request.url).searchParams;
  try {
    const data = buildDashboard(dataset, {
      start: query.get('start') ?? undefined,
      end: query.get('end') ?? undefined,
      service: query.get('service') ?? undefined,
      q: query.get('q') ?? undefined,
    });
    return Response.json(data, { headers });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : 'Invalid usage query.' }, { status: 400, headers });
  }
}
