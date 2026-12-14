// Data access. Pages ask this module, so the sample data and the API are
// interchangeable (DATA_SOURCE in .env). The generator never connects to the
// database: only crv.api does.
import { config } from '../config.js';

let provider;

export async function data() {
  if (!provider) {
    if (config.dataSource === 'sample') {
      provider = (await import('./sample.js')).default;
    } else if (config.dataSource === 'api') {
      const { createApiProvider } = await import('./api.js');
      provider = createApiProvider({ url: config.api.url, key: config.api.key });
    } else {
      throw new Error(`Unknown DATA_SOURCE "${config.dataSource}" (expected sample or api)`);
    }
  }
  return provider;
}
