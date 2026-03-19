/**
 * AI Provider Service — Unified interface for Qwen (Ollama) and Claude (Anthropic) API.
 * Handles prompt construction, API calls, and response parsing.
 * Used to generate Playwright test code from page HTML.
 */

/**
 * Generate Playwright test code from a page's HTML structure.
 *
 * @param {object} options
 * @param {string} options.html — Simplified HTML of the target page
 * @param {string} options.url — The page URL
 * @param {string} options.userPrompt — Optional extra instructions from the user
 * @param {object} options.settings — App settings (provider, model, keys, host)
 * @returns {object} { code, description, steps }
 */
export async function generateTestCode({ html, url, userPrompt, settings }) {
  const provider = settings.ai_provider;

  if (provider === 'ollama') {
    return await callOllama({ html, url, userPrompt, settings });
  }

  if (provider === 'claude') {
    return await callClaude({ html, url, userPrompt, settings });
  }

  throw new Error('No AI provider configured. Go to Settings and select Qwen or Claude.');
}

/**
 * Call Ollama (Qwen) running locally or on LAN.
 */
async function callOllama({ html, url, userPrompt, settings }) {
  const host = settings.ollama_host || 'http://localhost:11434';
  const model = settings.ollama_model || 'qwen2.5-coder:14b';

  const prompt = buildPrompt(html, url, userPrompt);

  const response = await fetch(`${host}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      prompt,
      stream: false,
      options: {
        temperature: 0.3,
        num_predict: 4096,
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => 'Unknown error');
    throw new Error(`Ollama request failed (${response.status}): ${errText}`);
  }

  const data = await response.json();
  return parseAIResponse(data.response || '');
}

/**
 * Call Claude via Anthropic API.
 */
async function callClaude({ html, url, userPrompt, settings }) {
  const apiKey = settings.claude_api_key;
  const model = settings.claude_model || 'claude-sonnet-4-20250514';

  if (!apiKey) {
    throw new Error('Claude API key not configured. Go to Settings to add it.');
  }

  const prompt = buildPrompt(html, url, userPrompt);

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: 4096,
      temperature: 0.3,
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
    }),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(`Claude API error (${response.status}): ${errData.error?.message || 'Unknown error'}`);
  }

  const data = await response.json();
  const text = data.content?.[0]?.text || '';
  return parseAIResponse(text);
}

/**
 * Build the prompt that instructs the AI to generate Playwright test code.
 * This prompt is used for both Qwen and Claude.
 */
function buildPrompt(html, url, userPrompt) {
  return `You are a QA test automation expert. Generate Playwright test code for the following web page.

PAGE URL: ${url}

PAGE HTML (simplified):
\`\`\`html
${html}
\`\`\`

${userPrompt ? `USER INSTRUCTIONS: ${userPrompt}` : 'Generate comprehensive tests for all interactive elements found on this page.'}

RULES:
1. Write JavaScript code that uses the Playwright 'page' object (already available, do NOT import anything).
2. Use these selectors in order of preference: #id, getByRole, getByText, getByLabel, getByPlaceholder, CSS selectors.
3. Include realistic sample data for form inputs (real-looking names, emails, passwords — not "test123").
4. Add 'addStep(type, message)' calls to report progress. Types: 'info', 'success', 'error'.
5. Use 'assert.equal(actual, expected, message)', 'assert.truthy(value, message)', or 'assert.contains(text, needle, message)' for verification.
6. Start with page.goto('${url}') as the first line.
7. Handle waits properly — use waitForURL, waitFor, or waitForTimeout after navigation/clicks.
8. Do NOT use require(), import, or test() wrappers. Just plain async code that uses 'page'.
9. Add comments explaining what each section tests.

RESPONSE FORMAT:
Return ONLY a JSON object with this exact structure (no markdown, no extra text):
{
  "description": "Brief description of what this test covers",
  "steps": ["Step 1 description", "Step 2 description", "..."],
  "code": "the complete playwright code here"
}`;
}

/**
 * Parse the AI's response text into structured { code, description, steps }.
 * Handles both clean JSON and markdown-wrapped responses.
 */
function parseAIResponse(text) {
  // Try to extract JSON from the response
  let jsonStr = text.trim();

  // Remove markdown code fences if present
  const jsonMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (jsonMatch) {
    jsonStr = jsonMatch[1].trim();
  }

  // Try to find JSON object in the response
  const objectMatch = jsonStr.match(/\{[\s\S]*\}/);
  if (objectMatch) {
    jsonStr = objectMatch[0];
  }

  try {
    const parsed = JSON.parse(jsonStr);
    return {
      code: parsed.code || '',
      description: parsed.description || 'AI-generated test',
      steps: parsed.steps || [],
    };
  } catch {
    // If JSON parsing fails, try to extract code block from the text
    const codeMatch = text.match(/```(?:javascript|js)?\s*([\s\S]*?)```/);
    if (codeMatch) {
      return {
        code: codeMatch[1].trim(),
        description: 'AI-generated test',
        steps: [],
      };
    }

    // Last resort — if it looks like code, use the whole thing
    if (text.includes('page.') || text.includes('await ')) {
      return {
        code: text.trim(),
        description: 'AI-generated test',
        steps: [],
      };
    }

    throw new Error('Could not parse AI response into test code. Raw response: ' + text.substring(0, 500));
  }
}

/**
 * Check if an AI provider is available and responding.
 *
 * @param {object} settings
 * @returns {object} { available, provider, message }
 */
export async function checkAIStatus(settings) {
  const provider = settings.ai_provider;

  if (provider === 'none' || !provider) {
    return { available: false, provider: 'none', message: 'No AI provider configured' };
  }

  if (provider === 'ollama') {
    try {
      const host = settings.ollama_host || 'http://localhost:11434';
      const res = await fetch(`${host}/api/tags`, { signal: AbortSignal.timeout(5000) });
      if (!res.ok) throw new Error('Bad response');
      const data = await res.json();
      const model = settings.ollama_model || 'qwen2.5-coder:14b';
      const hasModel = data.models?.some((m) => m.name.includes(model.split(':')[0]));
      return {
        available: hasModel,
        provider: 'ollama',
        message: hasModel ? `Qwen ready (${model})` : `Model "${model}" not found in Ollama`,
      };
    } catch (err) {
      return { available: false, provider: 'ollama', message: `Cannot connect to Ollama: ${err.message}` };
    }
  }

  if (provider === 'claude') {
    if (!settings.claude_api_key) {
      return { available: false, provider: 'claude', message: 'Claude API key not set' };
    }
    return { available: true, provider: 'claude', message: `Claude ready (${settings.claude_model || 'claude-sonnet-4-20250514'})` };
  }

  return { available: false, provider, message: 'Unknown provider' };
}
