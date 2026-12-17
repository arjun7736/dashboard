import { readFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { loadDataset } from '../usage';

export async function readUsageDataset() {
  const source = process.env.USAGE_DATA_FILE;
  if (!source) {
    const data = await readFile(resolve('data/service-usage.json'), 'utf8');
    return loadDataset(data, { format: 'json' });
  }

  // An override is provided by the server operator at runtime.
  const data = await readFile(/* turbopackIgnore: true */ source, 'utf8');
  return loadDataset(data, {
    format: extname(source).toLowerCase() === '.json' ? 'json' : 'csv',
    isSample: resolve(/* turbopackIgnore: true */ source) === resolve('data/usage.csv'),
  });
}
