import { Settings, DEFAULT_SECTIONS } from '../models/Settings.js';

// Always read from Mongo: the limit and store state apply instantly, with no redeploy and no stale cache.
export async function getSettings() {
  let s = await Settings.findOne({ key: 'main' });
  if (!s) {
    s = await Settings.findOneAndUpdate(
      { key: 'main' },
      { $setOnInsert: { key: 'main', sections: DEFAULT_SECTIONS } },
      { upsert: true, new: true }
    );
  }
  return s;
}
