// Data access. Pages ask this module, never the database directly, so the
// sample data and the crv database are interchangeable (DATA_SOURCE in .env).
import { config } from '../config.js';

let provider;

export async function data() {
  if (!provider) {
    if (config.dataSource === 'sample') {
      provider = (await import('./sample.js')).default;
    } else if (config.dataSource === 'db') {
      throw new Error('DATA_SOURCE=db is not implemented yet; use DATA_SOURCE=sample');
    } else {
      throw new Error(`Unknown DATA_SOURCE "${config.dataSource}" (expected sample or db)`);
    }
  }
  return provider;
}
