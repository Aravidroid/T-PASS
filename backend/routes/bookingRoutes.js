const express = require('express');
const crypto = require('crypto');
const { db } = require('../database');

const router = express.Router();

function isValidOwnerKey(providedKey, configuredKey) {
  const providedBuf = Buffer.from(providedKey, 'utf8');
  const configuredBuf = Buffer.from(configuredKey, 'utf8');
  if (providedBuf.length !== configuredBuf.length) return false;
  return crypto.timingSafeEqual(providedBuf, configuredBuf);
}

function requireOwner(req, res, next) {
  const configuredKey = (process.env.OWNER_KEY || '').trim();
  if (!configuredKey) {
    return res.status(503).json({
      error: 'Owner access is disabled. Set OWNER_KEY in environment variables.',
    });
  }

  const providedKey = String(req.get('x-owner-key') || '').trim();
  if (!providedKey || !isValidOwnerKey(providedKey, configuredKey)) {
    return res.status(401).json({ error: 'Invalid owner key.' });
  }

  return next();
}

function generatePassCode() {
  const token = crypto.randomBytes(3).toString('hex').toUpperCase();
  const suffix = crypto.randomInt(100, 999);
  return `TP-${token}-${suffix}`;
}

function mapBookingRow(row) {
  return {
    id: Number(row.id),
    passCode: row.pass_code,
    name: row.passenger_name || '',
    whatsapp: row.whatsapp_number || '',
    destination: row.destination,
    date: row.travel_date,
    time: row.travel_time,
    passOption: row.pass_option || '1',
    status: row.status,
    createdAt: row.created_at,
  };
}

function parseTimeRange(value) {
  const parts = String(value || '').split(/\s*[–-]\s*/);
  if (parts.length !== 2) return null;
  const [start, end] = parts;
  if (!TIME_REGEX.test(start) || !TIME_REGEX.test(end)) return null;
  return { start, end };
}

function getTodayISODate() {
  const timeZone = (process.env.APP_TIMEZONE || '').trim() || 'Asia/Taipei';
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

async function cleanupExpiredBookings() {
  const today = getTodayISODate();
  const result = await db.execute({
    sql: 'DELETE FROM bookings WHERE travel_date < ?',
    args: [today],
  });
  if (result.rowsAffected > 0) {
    console.log(`Cleared ${result.rowsAffected} expired booking(s) before ${today}.`);
  }
  return Number(result.rowsAffected || 0);
}

router.get('/', async (_req, res) => {
  try {
    await cleanupExpiredBookings();
    const result = await db.execute(
      'SELECT id, pass_code, passenger_name, whatsapp_number, destination, travel_date, travel_time, pass_option, status, created_at FROM bookings ORDER BY id DESC LIMIT 12'
    );
    res.json({ bookings: result.rows.map(mapBookingRow) });
  } catch (error) {
    console.error('Failed to fetch bookings:', error.message);
    res.status(500).json({ error: 'Unable to load bookings right now.' });
  }
});

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

router.post('/', async (req, res) => {
  const { name, whatsapp, date, fromTime, toTime, destination, passOption } = req.body || {};

  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanWhatsapp = typeof whatsapp === 'string' ? whatsapp.trim() : '';
  const cleanDate = typeof date === 'string' ? date.trim() : '';
  const cleanFrom = typeof fromTime === 'string' ? fromTime.trim() : '';
  const cleanTo = typeof toTime === 'string' ? toTime.trim() : '';
  const cleanDestination = typeof destination === 'string' ? destination.trim() : '';
  const cleanOption = String(passOption ?? '1').trim();

  if (cleanName.length < 2 || cleanName.length > 80) {
    return res.status(400).json({ error: 'Please enter your name (2–80 characters).' });
  }

  if (!/^\+?\d{7,15}$/.test(cleanWhatsapp.replace(/[\s()-]/g, ''))) {
    return res.status(400).json({ error: 'Please enter a valid WhatsApp number.' });
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
    return res.status(400).json({ error: 'Please select a valid travel date.' });
  }

  if (!TIME_REGEX.test(cleanFrom) || !TIME_REGEX.test(cleanTo)) {
    return res.status(400).json({ error: 'Please select valid From and To times.' });
  }

  if (cleanTo <= cleanFrom) {
    return res.status(400).json({ error: 'To time must be later than From time.' });
  }

  if (cleanOption !== '1' && cleanOption !== '2') {
    return res.status(400).json({ error: 'Please select option 1 or 2.' });
  }

  const cleanTime = `${cleanFrom} – ${cleanTo}`;

  if (cleanDestination.length < 2 || cleanDestination.length > 80) {
    return res.status(400).json({ error: 'Please enter a valid destination (2–80 characters).' });
  }

  try {
    await cleanupExpiredBookings();

    const existing = await db.execute({
      sql: 'SELECT travel_time FROM bookings WHERE travel_date = ?',
      args: [cleanDate],
    });

    const hasOverlap = existing.rows.some((row) => {
      const range = parseTimeRange(row.travel_time);
      if (!range) return false;
      return cleanFrom < range.end && cleanTo > range.start;
    });

    if (hasOverlap) {
      return res.status(409).json({
        error: 'This time slot is already booked. Please choose another time.',
      });
    }

    const passCode = generatePassCode();
    const insertResult = await db.execute({
      sql: `
        INSERT INTO bookings (pass_code, passenger_name, whatsapp_number, destination, travel_date, travel_time, pass_option, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'CONFIRMED')
      `,
      args: [passCode, cleanName, cleanWhatsapp, cleanDestination, cleanDate, cleanTime, cleanOption],
    });

    const insertedId = Number(insertResult.lastInsertRowid);
    const created = await db.execute({
      sql: 'SELECT id, pass_code, passenger_name, whatsapp_number, destination, travel_date, travel_time, pass_option, status, created_at FROM bookings WHERE id = ?',
      args: [insertedId],
    });

    const booking = created.rows[0]
      ? mapBookingRow(created.rows[0])
      : {
          id: insertedId,
          passCode,
          name: cleanName,
          whatsapp: cleanWhatsapp,
          destination: cleanDestination,
          date: cleanDate,
          time: cleanTime,
          passOption: cleanOption,
          status: 'CONFIRMED',
          createdAt: new Date().toISOString(),
        };

    return res.status(201).json({ booking });
  } catch (error) {
    console.error('Failed to create booking:', error.message);
    return res.status(500).json({ error: 'Unable to complete booking right now.' });
  }
});

router.post('/owner/verify', requireOwner, (_req, res) => {
  res.json({ ok: true });
});

router.delete('/:id', requireOwner, async (req, res) => {
  const bookingId = Number(req.params.id);
  if (!Number.isInteger(bookingId) || bookingId <= 0) {
    return res.status(400).json({ error: 'Invalid booking ID.' });
  }

  try {
    const result = await db.execute({
      sql: 'DELETE FROM bookings WHERE id = ?',
      args: [bookingId],
    });

    if (!result.rowsAffected) {
      return res.status(404).json({ error: 'Booking not found.' });
    }

    return res.json({ deletedId: bookingId });
  } catch (error) {
    console.error('Failed to delete booking:', error.message);
    return res.status(500).json({ error: 'Unable to delete booking right now.' });
  }
});

module.exports = router;
