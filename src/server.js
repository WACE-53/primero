import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { getAllReports, getSessionById, updatePillars } from './db.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Obtener sesiones activas para el live form
app.get('/api/session/:userId', async (req, res) => {
  try {
    const session = await getSessionById(req.params.userId);
    if (!session) return res.status(404).json({ error: 'Sesión no encontrada' });
    res.json(session);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener sesión' });
  }
});

// Actualización manual de pilares (desde el frontend)
app.post('/api/session/:userId', async (req, res) => {
  try {
    await updatePillars(req.params.userId, req.body.pillars);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Error al actualizar pilares' });
  }
});

// Endpoint para obtener los reportes (fichas técnicas)
app.get('/api/reports', async (req, res) => {
  try {
    const reports = await getAllReports();
    res.json(reports);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener reportes' });
  }
});

export function startServer() {
  app.listen(PORT, () => {
    console.log(`🌐 Dashboard API activa en http://localhost:${PORT}`);
  });
}
