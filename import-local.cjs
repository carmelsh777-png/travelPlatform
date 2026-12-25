const { DatabaseSync } = require('node:sqlite');
const { groups, validEntry } = require('./state.cjs');
const { openCockroachState } = require('./cockroach-state.cjs');
async function main() {
  if (!process.env.DATABASE_URL || !process.argv[2]) {
    throw new Error('Set DATABASE_URL securely and pass the path to the existing trip.sqlite file.');
  }
  const db = new DatabaseSync(process.argv[2], { readOnly: true });
  const payload = Object.fromEntries(groups.map(group => [group, {}]));
  let count = 0;
  try {
    for (const { group_name, entry_key, value } of db.prepare('SELECT group_name, entry_key, value FROM trip_state').all()) {
      if (group_name === 'view' || !Object.hasOwn(payload, group_name)) continue;
      const item = JSON.parse(value);
      if (!validEntry(group_name, entry_key, item)) continue;
      Object.defineProperty(payload[group_name], entry_key, { value: item, enumerable: true });
      count++;
    }
  } finally { db.close(); }
  const state = await openCockroachState(process.env.DATABASE_URL);
  try {
    await state.importBrowser(payload);
    console.log('Processed ' + count + ' local entries; existing cloud entries preserved.');
  } finally { await state.close(); }
}
main().catch(error => { console.error('Import failed:', error.code || error.name); process.exitCode = 1; });
