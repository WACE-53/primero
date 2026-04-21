import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import {
  getAllReports, getAllSessions, getSessionById, updatePillars,
  getAllCompanies, getCompanyVisits, getAllAssets, addAsset
} from './db.js';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = path.join(__dirname, '../uploads');
const ALLOWED_ORIGINS = new Set(
  (process.env.DASHBOARD_ALLOWED_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
);
const ALLOWED_FILE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
]);

function sanitizeFilename(fileName) {
  const extension = path.extname(fileName || '');
  const baseName = path.basename(fileName || 'archivo', extension);
  const safeBase = baseName.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/_+/g, '_').slice(0, 60) || 'archivo';
  const safeExtension = extension.replace(/[^a-zA-Z0-9.]/g, '').slice(0, 10);
  return `${Date.now()}-${safeBase}${safeExtension}`;
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const unique = sanitizeFilename(file.originalname);
    cb(null, unique);
  }
});
const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_FILE_TYPES.has(file.mimetype)) {
      return cb(new Error('Tipo de archivo no permitido'));
    }
    cb(null, true);
  }
});

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || ALLOWED_ORIGINS.has(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Origen no permitido por CORS'));
  }
}));
app.use(express.json());
app.use('/uploads', express.static(UPLOADS_DIR, {
  setHeaders: (res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
  }
}));

// ─── SESSIONS ────────────────────────────────────────────────────────────────

app.get('/api/sessions', (req, res) => {
  res.json(getAllSessions());
});

app.get('/api/session/:userId', (req, res) => {
  const session = getSessionById(req.params.userId);
  if (!session) return res.status(404).json({ error: 'Sesión no encontrada' });
  res.json(session);
});

app.post('/api/session/:userId', (req, res) => {
  try {
    updatePillars(req.params.userId, req.body.pillars);
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Error al actualizar pilares' });
  }
});

// ─── REPORTS ─────────────────────────────────────────────────────────────────

app.get('/api/reports', (req, res) => {
  res.json(getAllReports());
});

// ─── COMPANIES & VISITS ───────────────────────────────────────────────────────

app.get('/api/companies', (req, res) => {
  res.json(getAllCompanies());
});

app.get('/api/companies/:name/visits', (req, res) => {
  res.json(getCompanyVisits(req.params.name));
});

// ─── ASSETS ──────────────────────────────────────────────────────────────────

app.get('/api/assets', (req, res) => {
  res.json(getAllAssets());
});

app.post('/api/assets', upload.single('file'), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Archivo requerido' });
    const { name, description } = req.body;
    if (!name) return res.status(400).json({ error: 'name es requerido' });
    addAsset({
      name,
      description,
      filePath: req.file.path,
      fileType: req.file.mimetype,
      storedName: req.file.filename,
      originalName: req.file.originalname,
    });
    res.json({ success: true, file: req.file.filename });
  } catch (error) {
    const statusCode = error.message === 'Tipo de archivo no permitido' ? 400 : 500;
    res.status(statusCode).json({ error: error.message || 'Error al guardar asset' });
  }
});

export function startServer() {
  app.listen(PORT, () => {
    console.log(`🌐 Dashboard API activa en http://localhost:${PORT}`);
  });
}
