/**
 * Test cases API routes.
 * CRUD operations for test cases and their organization into suites.
 */

import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../db/schema.js';

const router = Router();

// GET /api/tests — List all test cases
router.get('/', (req, res) => {
  try {
    const db = getDb();
    const tests = db.prepare(`
      SELECT t.*, s.name as suite_name
      FROM test_cases t
      LEFT JOIN test_suites s ON t.suite_id = s.id
      ORDER BY t.updated_at DESC
    `).all();
    res.json(tests);
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// GET /api/tests/:id — Get a single test case
router.get('/:id', (req, res) => {
  try {
    const db = getDb();
    const test = db.prepare(`
      SELECT t.*, s.name as suite_name
      FROM test_cases t
      LEFT JOIN test_suites s ON t.suite_id = s.id
      WHERE t.id = ?
    `).get(req.params.id);

    if (!test) {
      return res.status(404).json({ error: true, message: 'Test case not found' });
    }
    res.json(test);
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// POST /api/tests — Create a new test case
router.post('/', (req, res) => {
  try {
    const db = getDb();
    const { name, description, code, target_url, suite_id } = req.body;

    if (!name || !code || !target_url) {
      return res.status(400).json({
        error: true,
        message: 'name, code, and target_url are required',
      });
    }

    const id = uuidv4();
    db.prepare(`
      INSERT INTO test_cases (id, suite_id, name, description, code, target_url)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, suite_id || null, name, description || '', code, target_url);

    const test = db.prepare('SELECT * FROM test_cases WHERE id = ?').get(id);
    res.status(201).json(test);
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// PUT /api/tests/:id — Update a test case
router.put('/:id', (req, res) => {
  try {
    const db = getDb();
    const existing = db.prepare('SELECT * FROM test_cases WHERE id = ?').get(req.params.id);

    if (!existing) {
      return res.status(404).json({ error: true, message: 'Test case not found' });
    }

    const { name, description, code, target_url, suite_id } = req.body;

    db.prepare(`
      UPDATE test_cases
      SET name = ?, description = ?, code = ?, target_url = ?, suite_id = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      name || existing.name,
      description !== undefined ? description : existing.description,
      code || existing.code,
      target_url || existing.target_url,
      suite_id !== undefined ? suite_id : existing.suite_id,
      req.params.id
    );

    const updated = db.prepare('SELECT * FROM test_cases WHERE id = ?').get(req.params.id);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// DELETE /api/tests/:id — Delete a test case
router.delete('/:id', (req, res) => {
  try {
    const db = getDb();
    const result = db.prepare('DELETE FROM test_cases WHERE id = ?').run(req.params.id);

    if (result.changes === 0) {
      return res.status(404).json({ error: true, message: 'Test case not found' });
    }
    res.json({ success: true, message: 'Test case deleted' });
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

export default router;
