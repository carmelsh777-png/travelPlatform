const { mkdirSync } = require('node:fs');
const { dirname } = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { currencies, people, maxAmount, ofirShare } = require('./public/expense-model.js');

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isText = (value, limit) => typeof value === 'string' && value.length <= limit;
const date = /^20\d{2}-\d{2}-\d{2}$/;
const pinId = /^[a-z][a-z0-9_-]{0,63}$/;
const groups = ['pins', 'transfers', 'days', 'tasks', 'view', 'expenses'];
const tripDay = n => Number.isInteger(n) && n >= 0 && n <= 45;

function validEntry(group, key, value) {
  if (typeof key !== 'string') return false;
  switch (group) {
    case 'pins': {
      if (!/^p[a-z0-9]{8,63}$/.test(key)) return false;
      if (value === null) return true;
      if (!isObject(value) || !Array.isArray(value.place) || value.place.length < 5) return false;
      const [name, subtitle, lat, lon, country] = value.place;
      return isText(name, 70) && name.trim() !== '' && isText(subtitle, 450) &&
        Number.isFinite(lat) && Math.abs(lat) <= 85 && Number.isFinite(lon) && Math.abs(lon) <= 180 &&
        ['cn', 'vn'].includes(country) && tripDay(value.day) &&
        (value.note === undefined || isText(value.note, 450)) &&
        (value.image === undefined || isText(value.image, 4096) && (!value.image || /^https?:\/\//i.test(value.image)));
    }
    case 'transfers':
      return /^20\d{2}-\d{2}-\d{2}:(flight|ground|train|ferry):[a-z0-9_-]+:[a-z0-9_-]+$/.test(key) &&
        isObject(value) && Object.entries(value).every(([field, text]) =>
          ['operator', 'number', 'departure', 'arrival', 'departurePoint', 'arrivalPoint', 'status', 'reference', 'note'].includes(field) && isText(text, 450));
    case 'days':
      return date.test(key) && isObject(value) &&
        Object.keys(value).every(field => ['open', 'description', 'comments'].includes(field)) &&
        (value.open === undefined || typeof value.open === 'boolean') &&
        (value.description === undefined || value.description === null || isText(value.description, 3000)) &&
        (value.comments === undefined || Array.isArray(value.comments) && value.comments.every(comment => isText(comment, 1500)));
    case 'tasks':
      return date.test(key) && typeof value === 'boolean';
    case 'expenses':
      return /^e[a-f0-9]{32}$/.test(key) && (value === null || isObject(value) &&
        isText(value.title, 120) && value.title.trim() !== '' && tripDay(value.day) &&
        Object.hasOwn(currencies, value.currency) && Object.hasOwn(people, value.payer) &&
        Number.isSafeInteger(value.amount) && value.amount > 0 && value.amount <= maxAmount &&
        value.ofir === ofirShare(value.amount, value.split, value.ofir));
    case 'view':
      if (key === 'expenseDay') return value === 'all' || tripDay(value);
      return key === 'current' && isObject(value) && ['all', 'cn', 'vn'].includes(value.country) &&
        tripDay(value.day) && tripDay(value.stay) && !(value.day && value.stay) &&
        (value.pin === null || typeof value.pin === 'string' && pinId.test(value.pin)) &&
        ['map', 'route', 'travel'].includes(value.tab) && ['trip', 'calendar', 'expenses'].includes(value.page);
    default:
      return false;
  }
}

function validDayUpdate(group, key, value, mode) {
  return group === 'days' && typeof key === 'string' && date.test(key) &&
    (mode === 'details' && isObject(value) && typeof value.open === 'boolean' &&
      (value.description === null || isText(value.description, 3000)) ||
     mode === 'comment' && isText(value, 1500) && value.trim() !== '');
}

function applyDayUpdate(day, value, mode) {
  if (mode === 'details') {
    day.open = value.open;
    day.description = value.description;
  } else {
    day.comments = [...(day.comments || []), value];
  }
}

function openState(file) {
  mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS trip_state (
      group_name TEXT NOT NULL, entry_key TEXT NOT NULL, value TEXT NOT NULL,
      PRIMARY KEY (group_name, entry_key)
    )`);
  const read = db.prepare('SELECT value FROM trip_state WHERE group_name = ? AND entry_key = ?');
  const all = db.prepare('SELECT group_name, entry_key, value FROM trip_state');
  const write = db.prepare('INSERT INTO trip_state VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET value = excluded.value');
  const importEntry = db.prepare('INSERT OR IGNORE INTO trip_state VALUES (?, ?, ?)');

  function snapshot() {
    const state = Object.fromEntries(groups.map(group => [group, {}]));
    for (const { group_name, entry_key, value } of all.iterate()) {
      if (value !== 'null') state[group_name][entry_key] = JSON.parse(value);
    }
    return state;
  }

  function importBrowser(payload) {
    db.exec('BEGIN IMMEDIATE');
    try {
      for (const group of groups) {
        if (group === 'view' || !isObject(payload[group])) continue;
        for (const [key, value] of Object.entries(payload[group])) {
          if (validEntry(group, key, value)) importEntry.run(group, key, JSON.stringify(value));
        }
      }
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    return snapshot();
  }

  function update({ group, key, value, mode = 'set' }) {
    if (mode === 'set') {
      if (group === 'days' || !validEntry(group, key, value)) return false;
      write.run(group, key, JSON.stringify(value));
      return true;
    }
    if (!validDayUpdate(group, key, value, mode)) return false;
    db.exec('BEGIN IMMEDIATE');
    try {
      const day = JSON.parse(read.get(group, key)?.value ?? '{}');
      applyDayUpdate(day, value, mode);
      write.run(group, key, JSON.stringify(day));
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    return true;
  }

  return { snapshot, importBrowser, update };
}

module.exports = { isObject, openState, groups, validEntry, validDayUpdate, applyDayUpdate };
