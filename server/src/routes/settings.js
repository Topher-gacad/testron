/**
 * Settings API routes.
 * GET/PUT application settings (AI provider, browser config, etc.)
 */

import { Router } from 'express';
import { getDb } from '../db/schema.js';

const router = Router();

// GET /api/settings — Retrieve all settings as key-value object
router.get('/', (req, res) => {
  try {
    const db = getDb();
    const rows = db.prepare('SELECT key, value FROM settings').all();
    const settings = {};
    for (const row of rows) {
      settings[row.key] = row.value;
    }
    res.json(settings);
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// PUT /api/settings — Update one or more settings
router.put('/', (req, res) => {
  try {
    const db = getDb();
    const updates = req.body;

    if (!updates || typeof updates !== 'object') {
      return res.status(400).json({ error: true, message: 'Request body must be a JSON object of key-value pairs' });
    }

    const upsert = db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    );

    const updateMany = db.transaction((entries) => {
      for (const [key, value] of entries) {
        upsert.run(key, String(value));
      }
    });

    updateMany(Object.entries(updates));

    // Return updated settings
    const rows = db.prepare('SELECT key, value FROM settings').all();
    const settings = {};
    for (const row of rows) {
      settings[row.key] = row.value;
    }
    res.json(settings);
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

export default router;
