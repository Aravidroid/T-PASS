const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const tursoUrl = process.env.TURSO_DATABASE_URL && process.env.TURSO_DATABASE_URL.trim();
const tursoAuthToken = process.env.TURSO_AUTH_TOKEN && process.env.TURSO_AUTH_TOKEN.trim();

const isCloudTurso = Boolean(tursoUrl);
let clientInstance = null;

function getClient() {
  if (clientInstance) return clientInstance;

  if (isCloudTurso) {
    const { createClient } = require('@libsql/client/web');
    clientInstance = createClient({
      url: tursoUrl,
      ...(tursoAuthToken ? { authToken: tursoAuthToken } : {}),
    });
    return clientInstance;
  }

  if (process.env.VERCEL) {
    throw new Error(
      'TURSO_DATABASE_URL is not configured. Add TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in Vercel Environment Variables.'
    );
  }

  const { createClient } = require('@libsql/client');
  clientInstance = createClient({
    url: `file:${path.join(__dirname, 'tpass-local.db')}`,
  });
  return clientInstance;
}

const db = {
  execute(stmt) {
    return getClient().execute(stmt);
  },
};

async function initDatabase() {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pass_code TEXT NOT NULL UNIQUE,
      passenger_name TEXT NOT NULL DEFAULT '',
      whatsapp_number TEXT NOT NULL DEFAULT '',
      destination TEXT NOT NULL,
      travel_date TEXT NOT NULL,
      travel_time TEXT NOT NULL,
      pass_option TEXT NOT NULL DEFAULT '1',
      status TEXT NOT NULL DEFAULT 'CONFIRMED',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  const migrations = [
    "ALTER TABLE bookings ADD COLUMN pass_option TEXT NOT NULL DEFAULT '1'",
    "ALTER TABLE bookings ADD COLUMN passenger_name TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE bookings ADD COLUMN whatsapp_number TEXT NOT NULL DEFAULT ''",
  ];

  for (const sql of migrations) {
    try {
      await db.execute(sql);
    } catch (error) {
      if (!/duplicate column name/i.test(error.message)) {
        throw error;
      }
    }
  }

  await db.execute(
    'CREATE INDEX IF NOT EXISTS idx_bookings_travel_date ON bookings (travel_date)'
  );
}

module.exports = {
  db,
  initDatabase,
  isCloudTurso,
};
