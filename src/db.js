import { Low } from 'lowdb';
import { JSONFile } from 'lowdb/node';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const file = join(__dirname, '../db.json');

const adapter = new JSONFile(file);
const defaultData = { sessions: {}, reports: [] };
const db = new Low(adapter, defaultData);

export async function initDb() {
  await db.read();
  db.data ||= defaultData;
  await db.write();
}

/**
 * Obtiene o crea una sesión para un usuario.
 * @param {string} userId - ID del usuario de Telegram.
 */
export async function getSession(userId) {
  await db.read();
  if (!db.data.sessions[userId]) {
    db.data.sessions[userId] = {
      history: [],
      pillars: {
        infra: null,
        pagos: null,
        carga: null,
        escala: null
      },
      lastUpdate: new Date()
    };
    await db.write();
  }
  return db.data.sessions[userId];
}

/**
 * Actualiza el historial de una sesión.
 * @param {string} userId 
 * @param {Object} message 
 */
export async function updateHistory(userId, message) {
  await db.read();
  const session = db.data.sessions[userId];
  session.history.push(message);
  // Mantener solo los últimos 10 mensajes para contexto
  if (session.history.length > 20) session.history.shift();
  session.lastUpdate = new Date();
  await db.write();
}

/**
 * Guarda un reporte final.
 * @param {Object} report 
 */
export async function saveReport(report) {
  await db.read();
  db.data.reports.push({
    ...report,
    id: Date.now(),
    date: new Date()
  });
  await db.write();
}

/**
 * Limpia la sesión después de un reporte exitoso.
 * @param {string} userId 
 */
export async function clearSession(userId) {
  await db.read();
  delete db.data.sessions[userId];
  await db.write();
}

/**
 * Actualiza los pilares de una sesión de forma manual.
 * @param {string} userId 
 * @param {Object} pillars 
 */
export async function updatePillars(userId, pillars) {
  await db.read();
  if (db.data.sessions[userId]) {
    db.data.sessions[userId].pillars = {
      ...db.data.sessions[userId].pillars,
      ...pillars
    };
    db.data.sessions[userId].lastUpdate = new Date();
    await db.write();
  }
}

/**
 * Obtiene una sesión específica.
 */
export async function getSessionById(userId) {
  await db.read();
  return db.data.sessions[userId];
}

/**
 * Obtiene todos los reportes (para el dashboard).
 */
export async function getAllReports() {
  await db.read();
  return db.data.reports;
}

export { db };
