import Database from 'better-sqlite3';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_PATH = join(__dirname, '../nucleo.db');

let db;

const DEFAULT_PILLARS = Object.freeze({
  infra: null,
  pagos: null,
  carga: null,
  escala: null,
});

const DEFAULT_INTAKE = Object.freeze({
  step: 'company',
  company_name: null,
  company_code: null,
  project_type: null,
  business_goal: null,
  infra: null,
  payments: null,
  data_load: null,
  scale: null,
  urgency: null,
  notes: [],
  confirmation_ready: false,
});

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

function ensureColumn(tableName, columnName, definition) {
  const columns = db.prepare(`PRAGMA table_info(${tableName})`).all();
  if (!columns.some((column) => column.name === columnName)) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${definition}`);
  }
}

function mapAssetRow(row) {
  if (!row) return row;
  const storedName = row.stored_name || row.file_path?.replace(/\\/g, '/').split('/').pop() || null;
  return {
    ...row,
    stored_name: storedName,
    file_url: storedName ? `/uploads/${encodeURIComponent(storedName)}` : null,
  };
}

export function initDb() {
  db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      user_id TEXT PRIMARY KEY,
      user_name TEXT,
      history TEXT NOT NULL DEFAULT '[]',
      pillars TEXT NOT NULL DEFAULT '{"infra":null,"pagos":null,"carga":null,"escala":null}',
      last_update TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    );

    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vendor TEXT,
      business TEXT,
      content TEXT,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    );

    CREATE TABLE IF NOT EXISTS companies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      sector TEXT,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    );

    CREATE TABLE IF NOT EXISTS visits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER NOT NULL REFERENCES companies(id),
      vendor_id TEXT NOT NULL,
      vendor_name TEXT NOT NULL,
      summary TEXT,
      visited_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    );

    CREATE TABLE IF NOT EXISTS assets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      file_path TEXT NOT NULL,
      file_type TEXT,
      created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
    );
  `);

  ensureColumn('sessions', 'company_name', 'company_name TEXT');
  ensureColumn('sessions', 'company_code', 'company_code TEXT');
  ensureColumn('sessions', 'intake', `intake TEXT NOT NULL DEFAULT '${JSON.stringify(DEFAULT_INTAKE)}'`);
  ensureColumn('assets', 'stored_name', 'stored_name TEXT');
  ensureColumn('assets', 'original_name', 'original_name TEXT');

  console.log('🗄️  Base de datos SQLite lista.');
}

// ─── SESSIONS ────────────────────────────────────────────────────────────────

export function getSession(userId, userName = null) {
  let session = db.prepare('SELECT * FROM sessions WHERE user_id = ?').get(userId);
  if (!session) {
    db.prepare(`
      INSERT INTO sessions (user_id, user_name, history, pillars, intake)
      VALUES (?, ?, ?, ?, ?)
    `).run(userId, userName, '[]', JSON.stringify(DEFAULT_PILLARS), JSON.stringify(DEFAULT_INTAKE));
    session = db.prepare('SELECT * FROM sessions WHERE user_id = ?').get(userId);
  } else if (!session.user_name && userName) {
    db.prepare('UPDATE sessions SET user_name = ?, last_update = CURRENT_TIMESTAMP WHERE user_id = ?')
      .run(userName, userId);
    session = db.prepare('SELECT * FROM sessions WHERE user_id = ?').get(userId);
  }
  return {
    ...session,
    history: JSON.parse(session.history),
    pillars: JSON.parse(session.pillars),
    intake: session.intake ? JSON.parse(session.intake) : cloneJson(DEFAULT_INTAKE),
  };
}

export function getSessionById(userId) {
  const session = db.prepare('SELECT * FROM sessions WHERE user_id = ?').get(userId);
  if (!session) return null;
  return {
    ...session,
    history: JSON.parse(session.history),
    pillars: JSON.parse(session.pillars),
    intake: session.intake ? JSON.parse(session.intake) : cloneJson(DEFAULT_INTAKE),
  };
}

export function updateHistory(userId, message) {
  const session = db.prepare('SELECT history FROM sessions WHERE user_id = ?').get(userId);
  if (!session) return;
  const history = JSON.parse(session.history);
  history.push(message);
  if (history.length > 20) history.shift();
  db.prepare('UPDATE sessions SET history = ?, last_update = CURRENT_TIMESTAMP WHERE user_id = ?')
    .run(JSON.stringify(history), userId);
}

export function setSessionCompany(userId, { companyName, companyCode }) {
  const session = db.prepare('SELECT intake FROM sessions WHERE user_id = ?').get(userId);
  const intake = session?.intake ? JSON.parse(session.intake) : cloneJson(DEFAULT_INTAKE);
  const nextIntake = {
    ...intake,
    company_name: companyName || null,
    company_code: companyCode || null,
  };
  db.prepare(`
    UPDATE sessions
    SET company_name = ?, company_code = ?, intake = ?, last_update = CURRENT_TIMESTAMP
    WHERE user_id = ?
  `).run(companyName || null, companyCode || null, JSON.stringify(nextIntake), userId);
}

export function updatePillars(userId, pillars) {
  const session = db.prepare('SELECT pillars, intake FROM sessions WHERE user_id = ?').get(userId);
  if (!session) return;
  const current = JSON.parse(session.pillars);
  const updated = { ...current, ...pillars };
  const intake = session.intake ? JSON.parse(session.intake) : cloneJson(DEFAULT_INTAKE);
  const nextIntake = {
    ...intake,
    infra: pillars.infra ?? intake.infra,
    payments: pillars.pagos ?? intake.payments,
    data_load: pillars.carga ?? intake.data_load,
    scale: pillars.escala ?? intake.scale,
  };
  db.prepare('UPDATE sessions SET pillars = ?, intake = ?, last_update = CURRENT_TIMESTAMP WHERE user_id = ?')
    .run(JSON.stringify(updated), JSON.stringify(nextIntake), userId);
}

export function updateIntake(userId, partialIntake) {
  const session = db.prepare('SELECT intake, pillars FROM sessions WHERE user_id = ?').get(userId);
  if (!session) return null;

  const currentIntake = session.intake ? JSON.parse(session.intake) : cloneJson(DEFAULT_INTAKE);
  const nextIntake = {
    ...currentIntake,
    ...partialIntake,
  };
  const currentPillars = JSON.parse(session.pillars);
  const nextPillars = {
    ...currentPillars,
    infra: nextIntake.infra ?? currentPillars.infra,
    pagos: nextIntake.payments ?? currentPillars.pagos,
    carga: nextIntake.data_load ?? currentPillars.carga,
    escala: nextIntake.scale ?? currentPillars.escala,
  };

  db.prepare(`
    UPDATE sessions
    SET intake = ?, pillars = ?, company_name = ?, company_code = ?, last_update = CURRENT_TIMESTAMP
    WHERE user_id = ?
  `).run(
    JSON.stringify(nextIntake),
    JSON.stringify(nextPillars),
    nextIntake.company_name || null,
    nextIntake.company_code || null,
    userId,
  );

  return nextIntake;
}

export function clearSession(userId) {
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
}

export function getAllSessions() {
  return db.prepare('SELECT user_id, user_name, pillars, last_update FROM sessions ORDER BY last_update DESC').all()
    .map(s => ({ ...s, pillars: JSON.parse(s.pillars) }));
}

// ─── REPORTS ─────────────────────────────────────────────────────────────────

export function saveReport({ vendor, business, content }) {
  db.prepare('INSERT INTO reports (vendor, business, content) VALUES (?, ?, ?)')
    .run(vendor || null, business || null, content);
}

export function getAllReports() {
  return db.prepare('SELECT * FROM reports ORDER BY created_at DESC').all();
}

// ─── COMPANIES & VISITS ───────────────────────────────────────────────────────

export function findOrCreateCompany(name, sector = null) {
  let company = db.prepare('SELECT * FROM companies WHERE name = ? COLLATE NOCASE').get(name);
  if (!company) {
    db.prepare('INSERT INTO companies (name, sector) VALUES (?, ?)').run(name, sector);
    company = db.prepare('SELECT * FROM companies WHERE name = ? COLLATE NOCASE').get(name);
  }
  return company;
}

export function registerVisit({ companyId, vendorId, vendorName, summary = null }) {
  db.prepare(`
    INSERT INTO visits (company_id, vendor_id, vendor_name, summary)
    VALUES (?, ?, ?, ?)
  `).run(companyId, vendorId, vendorName, summary);
}

export function getCompanyVisits(companyName) {
  return db.prepare(`
    SELECT v.vendor_name, v.summary, v.visited_at, c.name as company_name
    FROM visits v
    JOIN companies c ON c.id = v.company_id
    WHERE c.name = ? COLLATE NOCASE
    ORDER BY v.visited_at DESC
  `).all(companyName);
}

export function getAllCompanies() {
  return db.prepare(`
    SELECT c.*, COUNT(v.id) as visit_count, MAX(v.visited_at) as last_visit
    FROM companies c
    LEFT JOIN visits v ON v.company_id = c.id
    GROUP BY c.id
    ORDER BY c.name
  `).all();
}

// ─── ASSETS ──────────────────────────────────────────────────────────────────

export function getAllAssets() {
  return db.prepare('SELECT * FROM assets ORDER BY name').all().map(mapAssetRow);
}

export function searchAssets(query) {
  return db.prepare(`
    SELECT * FROM assets
    WHERE name LIKE ? OR description LIKE ?
    ORDER BY name
  `).all(`%${query}%`, `%${query}%`).map(mapAssetRow);
}

export function addAsset({ name, description, filePath, fileType, storedName = null, originalName = null }) {
  db.prepare(`
    INSERT INTO assets (name, description, file_path, file_type, stored_name, original_name)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(name, description || null, filePath, fileType || null, storedName, originalName);
}
