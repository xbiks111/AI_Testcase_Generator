'use strict';

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const DEFAULT_DB = {
  requirements: [],
  testPlans: [],
  scenarios: [],
  testCases: [],
  defects: [],
  nextIds: {
    requirement: 1,
    testPlan: 1,
    scenario: 1,
    testCase: 1,
    defect: 1
  }
};

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function load() {
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    save(DEFAULT_DB);
    return JSON.parse(JSON.stringify(DEFAULT_DB));
  }
  try {
    const data = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    const merged = { ...JSON.parse(JSON.stringify(DEFAULT_DB)), ...data };
    merged.nextIds = { ...DEFAULT_DB.nextIds, ...(data.nextIds || {}) };
    return merged;
  } catch (e) {
    return JSON.parse(JSON.stringify(DEFAULT_DB));
  }
}

function save(db) {
  ensureDataDir();
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
}

function nextId(db, key) {
  const id = db.nextIds[key] || 1;
  db.nextIds[key] = id + 1;
  return id;
}

function uuid() {
  return 'xxxxxxxxxxxx4xxxyxxxxxxxxxxxxxxx'
    .replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
}

module.exports = { load, save, nextId, uuid, DB_FILE };
