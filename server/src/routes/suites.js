/**
 * Test suites API routes.
 * CRUD operations for organizing test cases into logical groups.
 */

import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../db/schema.js';

const router = Router();

// GET /api/suites — List all suites with test count
router.get('/', (req, res) => {
  try {
    const db = getDb();
    const suites = db.prepare(`
      SELECT s.*, COUNT(t.id) as test_count
      FROM test_suites s
      LEFT JOIN test_cases t ON t.suite_id = s.id
      GROUP BY s.id
      ORDER BY s.updated_at DESC
    `).all();
    res.json(suites);
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// GET /api/suites/:id — Get a suite with its tests
router.get('/:id', (req, res) => {
  try {
    const db = getDb();
    const suite = db.prepare('SELECT * FROM test_suites WHERE id = ?').get(req.params.id);

    if (!suite) {
      return res.status(404).json({ error: true, message: 'Suite not found' });
    }

    const tests = db.prepare(
      'SELECT * FROM test_cases WHERE suite_id = ? ORDER BY updated_at DESC'
    ).all(req.params.id);

    res.json({ ...suite, tests });
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// POST /api/suites — Create a new suite
router.post('/', (req, res) => {
  try {
    const db = getDb();
    const { name, description, target_url } = req.body;

    if (!name || !target_url) {
      return res.status(400).json({
        error: true,
        message: 'name and target_url are required',
      });
    }

    const id = uuidv4();
    db.prepare(`
      INSERT INTO test_suites (id, name, description, target_url)
      VALUES (?, ?, ?, ?)
    `).run(id, name, description || '', target_url);

    const suite = db.prepare('SELECT * FROM test_suites WHERE id = ?').get(id);
    res.status(201).json(suite);
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// PUT /api/suites/:id — Update a suite
router.put('/:id', (req, res) => {
  try {
    const db = getDb();
    const existing = db.prepare('SELECT * FROM test_suites WHERE id = ?').get(req.params.id);

    if (!existing) {
      return res.status(404).json({ error: true, message: 'Suite not found' });
    }

    const { name, description, target_url } = req.body;

    db.prepare(`
      UPDATE test_suites
      SET name = ?, description = ?, target_url = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      name || existing.name,
      description !== undefined ? description : existing.description,
      target_url || existing.target_url,
      req.params.id
    );

    const updated = db.prepare('SELECT * FROM test_suites WHERE id = ?').get(req.params.id);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// DELETE /api/suites/:id — Delete a suite (tests become unassigned)
router.delete('/:id', (req, res) => {
  try {
    const db = getDb();
    const result = db.prepare('DELETE FROM test_suites WHERE id = ?').run(req.params.id);

    if (result.changes === 0) {
      return res.status(404).json({ error: true, message: 'Suite not found' });
    }
    res.json({ success: true, message: 'Suite deleted' });
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

export default router;
