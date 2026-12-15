const path = require('path');
const express = require('express');
const cors = require('cors');
const { db, initDatabase, isCloudTurso } = require('./database');
const bookingRoutes = require('./routes/bookingRoutes');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const FRONTEND_DIR = path.join(__dirname, '../frontend');

app.use(cors());
app.use(express.json());
app.use(express.static(FRONTEND_DIR));

app.get('/api/health', async (_req, res) => {
  try {
    await db.execute('SELECT 1');
    res.json({
      status: 'ok',
      database: isCloudTurso ? 'turso' : 'local-libsql',
    });
  } catch (error) {
    console.error('Healthcheck failed:', error.message);
    res.status(500).json({ status: 'error' });
  }
});

app.use('/api/bookings', bookingRoutes);

app.use((_req, res) => {
  res.sendFile(path.join(FRONTEND_DIR, 'index.html'));
});

async function startServer() {
  try {
    await initDatabase();
    app.listen(PORT, () => {
      const mode = isCloudTurso ? 'Turso Cloud' : 'Local LibSQL fallback (set TURSO_DATABASE_URL in backend/.env for Turso Cloud)';
      console.log(`T-Pass server running at http://localhost:${PORT} [${mode}]`);
    });
  } catch (error) {
    console.error('Failed to initialize server:', error.message);
    process.exit(1);
  }
}

startServer();
