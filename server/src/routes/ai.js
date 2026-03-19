/**
 * AI generation API routes.
 * Endpoints for generating test code from URLs using Qwen or Claude.
 */

import { Router } from 'express';
import { getDb } from '../db/schema.js';
import { generateTestCode, checkAIStatus } from '../services/aiProvider.js';
import { scrapePage } from '../services/pageScraper.js';

const router = Router();

// GET /api/ai/status — Check if AI provider is available
router.get('/status', async (req, res) => {
  try {
    const db = getDb();
    const rows = db.prepare('SELECT key, value FROM settings').all();
    const settings = {};
    for (const row of rows) settings[row.key] = row.value;

    const status = await checkAIStatus(settings);
    res.json(status);
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// POST /api/ai/generate — Generate test code from a URL
router.post('/generate', async (req, res) => {
  try {
    const { url, prompt } = req.body;

    if (!url) {
      return res.status(400).json({ error: true, message: 'URL is required' });
    }

    // Get settings
    const db = getDb();
    const rows = db.prepare('SELECT key, value FROM settings').all();
    const settings = {};
    for (const row of rows) settings[row.key] = row.value;

    // Check AI is configured
    if (settings.ai_provider === 'none' || !settings.ai_provider) {
      return res.status(400).json({
        error: true,
        message: 'No AI provider configured. Go to Settings and select Qwen (Ollama) or Claude.',
      });
    }

    // Step 1: Scrape the page
    const pageData = await scrapePage(url);

    // Step 2: Generate test code
    const result = await generateTestCode({
      html: pageData.html,
      url: pageData.url,
      userPrompt: prompt,
      settings,
    });

    res.json({
      ...result,
      pageTitle: pageData.title,
      pageUrl: pageData.url,
      formsFound: pageData.forms.length,
      buttonsFound: pageData.buttons.length,
      inputsFound: pageData.inputs.length,
      linksFound: pageData.links.length,
    });
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

// POST /api/ai/analyze — Just analyze a page without generating code
router.post('/analyze', async (req, res) => {
  try {
    const { url } = req.body;

    if (!url) {
      return res.status(400).json({ error: true, message: 'URL is required' });
    }

    const pageData = await scrapePage(url);
    res.json(pageData);
  } catch (err) {
    res.status(500).json({ error: true, message: err.message });
  }
});

export default router;
