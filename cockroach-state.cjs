const { Pool } = require('pg');
const { groups, validEntry, validDayUpdate, applyDayUpdate } = require('./state.cjs');
const { setTimeout: delay } = require('node:timers/promises');

async function openCockroachState(connectionString) {
  const uri = new URL(connectionString);
  if (!['postgres:', 'postgresql:'].includes(uri.protocol) ||
      uri.searchParams.get('sslmode') !== 'verify-full') {
    throw new Error('DATABASE_URL must use PostgreSQL and sslmode=verify-full');
  }
  const pool = new Pool({ connectionString, max: 4, connectionTimeoutMillis: 10000, idleTimeoutMillis: 30000 });
  pool.on('error', err => console.error('Idle database connection failed:', err.code || 'unknown'));
  try {
    await pool.query(`CREATE TABLE IF NOT EXISTS trip_state (
      group_name TEXT NOT NULL, entry_key TEXT NOT NULL, value TEXT NOT NULL,
      PRIMARY KEY (group_name, entry_key)
    )`);
  } catch (err) {
    await pool.end();
    throw err;
  }

  async function transaction(work) {
    for (let attempt = 0; ; attempt++) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN ISOLATION LEVEL SERIALIZABLE');
        const result = await work(client);
        await client.query('COMMIT');
        return result;
      } catch (err) {
        try { await client.query('ROLLBACK'); } catch {}
        if (err.code !== '40001' || attempt >= 5) throw err;
      } finally {
        client.release();
      }
      await delay(20 * 2 ** attempt + Math.random() * 30);
    }
  }

  const upsert = 'INSERT INTO trip_state (group_name, entry_key, value) VALUES ($1, $2, $3) ON CONFLICT (group_name, entry_key) DO UPDATE SET value = excluded.value';
  async function snapshot() {
    const state = Object.fromEntries(groups.map(group => [group, {}]));
    const result = await pool.query('SELECT group_name, entry_key, value FROM trip_state');
    for (const { group_name, entry_key, value } of result.rows) {
      if (Object.hasOwn(state, group_name) && value !== 'null') {
        Object.defineProperty(state[group_name], entry_key, { value: JSON.parse(value), enumerable: true, configurable: true, writable: true });
      }
    }
    return state;
  }
  async function importBrowser(payload) {
    await transaction(async client => {
      for (const group of groups) {
        if (group === 'view' || !payload[group] || typeof payload[group] !== 'object' || Array.isArray(payload[group])) continue;
        for (const [key, value] of Object.entries(payload[group])) {
          if (validEntry(group, key, value)) {
            await client.query('INSERT INTO trip_state (group_name, entry_key, value) VALUES ($1, $2, $3) ON CONFLICT (group_name, entry_key) DO NOTHING', [group, key, JSON.stringify(value)]);
          }
        }
      }
    });
    return snapshot();
  }
  async function update({ group, key, value, mode = 'set' }) {
    if (mode === 'set') {
      if (group === 'days' || !validEntry(group, key, value)) return false;
      await transaction(client => client.query(upsert, [group, key, JSON.stringify(value)]));
      return true;
    }
    if (!validDayUpdate(group, key, value, mode)) return false;
    await transaction(async client => {
      const result = await client.query('SELECT value FROM trip_state WHERE group_name = $1 AND entry_key = $2 FOR UPDATE', [group, key]);
      const day = JSON.parse(result.rows[0]?.value ?? '{}');
      applyDayUpdate(day, value, mode);
      await client.query(upsert, [group, key, JSON.stringify(day)]);
    });
    return true;
  }
  return { snapshot, importBrowser, update, close: () => pool.end(), health: async () => { await pool.query('SELECT 1'); } };
}
module.exports = { openCockroachState };
