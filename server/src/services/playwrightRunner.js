/**
 * Playwright Runner Service — Core test execution engine.
 * Takes user-written Playwright code, executes it in a real browser,
 * and streams step-by-step results back via a callback.
 *
 * The user's code receives a `page` object (already navigated or ready)
 * and can use all Playwright Page methods directly.
 */

import { chromium } from 'playwright';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ARTIFACTS_DIR = path.join(__dirname, '..', '..', 'artifacts');

// Ensure artifacts directories exist
for (const sub of ['screenshots', 'videos']) {
  const dir = path.join(ARTIFACTS_DIR, sub);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

/**
 * Execute user-provided Playwright code in a sandboxed browser context.
 *
 * @param {object} options
 * @param {string} options.code — The Playwright JS code (has access to `page`, `context`, `browser`)
 * @param {string} options.targetUrl — Starting URL to navigate to (optional, user code can goto themselves)
 * @param {object} options.settings — App settings (headless, timeout, video, screenshot prefs)
 * @param {function} options.onStep — Callback for each step: (step) => void
 * @param {AbortSignal} options.signal — AbortController signal to cancel execution
 * @returns {object} Run result { id, status, duration_ms, steps, error_message, screenshot_path, video_path }
 */
export async function executeTest({ code, targetUrl, settings = {}, onStep, signal }) {
  const runId = uuidv4();
  const steps = [];
  const startTime = Date.now();

  const headless = settings.browser_headless !== 'false';
  const timeout = parseInt(settings.default_timeout) || 30000;
  const recordVideo = settings.video_recording === 'true';
  const screenshotOnFail = settings.screenshot_on_failure !== 'false';

  let browser = null;
  let context = null;
  let page = null;
  let status = 'passed';
  let errorMessage = null;
  let screenshotPath = null;
  let videoPath = null;

  function addStep(type, message, data = {}) {
    const step = {
      index: steps.length,
      type,
      message,
      timestamp: Date.now() - startTime,
      ...data,
    };
    steps.push(step);
    if (onStep) {
      try { onStep(step); } catch {}
    }
  }

  try {
    // Check if cancelled before starting
    if (signal?.aborted) throw new Error('Test cancelled before starting');

    // Launch browser
    addStep('info', 'Launching browser...');
    browser = await chromium.launch({
      headless,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    // Create context with optional video recording
    const contextOptions = {
      viewport: { width: 1280, height: 720 },
    };

    if (recordVideo) {
      contextOptions.recordVideo = {
        dir: path.join(ARTIFACTS_DIR, 'videos'),
        size: { width: 1280, height: 720 },
      };
    }

    context = await browser.newContext(contextOptions);
    context.setDefaultTimeout(timeout);
    page = await context.newPage();

    addStep('success', 'Browser launched successfully');

    // Set up console log capture from the page
    page.on('console', (msg) => {
      const type = msg.type();
      if (type === 'error') {
        addStep('error', `[Console Error] ${msg.text()}`);
      } else {
        addStep('log', `[Console] ${msg.text()}`);
      }
    });

    // Set up page error capture
    page.on('pageerror', (err) => {
      addStep('error', `[Page Error] ${err.message}`);
    });

    // Navigate to target URL if provided
    if (targetUrl && targetUrl !== 'https://' && targetUrl.startsWith('http')) {
      addStep('info', `Navigating to ${targetUrl}...`);
      await page.goto(targetUrl, { waitUntil: 'domcontentloaded' });
      addStep('success', `Loaded ${targetUrl}`);
    }

    // Build the execution wrapper
    // The user's code gets access to: page, context, browser, expect-like helpers
    addStep('info', 'Executing test code...');

    // Create a helper for assertions that report steps
    const assert = {
      equal(actual, expected, message) {
        if (actual === expected) {
          addStep('success', message || `Assert: ${actual} === ${expected}`);
        } else {
          throw new Error(message || `Assertion failed: expected "${expected}" but got "${actual}"`);
        }
      },
      truthy(value, message) {
        if (value) {
          addStep('success', message || `Assert: value is truthy`);
        } else {
          throw new Error(message || `Assertion failed: expected truthy value but got "${value}"`);
        }
      },
      contains(haystack, needle, message) {
        if (String(haystack).includes(needle)) {
          addStep('success', message || `Assert: "${needle}" found in text`);
        } else {
          throw new Error(message || `Assertion failed: "${needle}" not found in "${haystack}"`);
        }
      },
    };

    // Wrap page methods to auto-report steps
    const trackedPage = createTrackedPage(page, addStep);

    // Execute the user's code using AsyncFunction constructor
    const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
    const userFn = new AsyncFunction(
      'page', 'context', 'browser', 'assert', 'addStep',
      code
    );

    // Set up abort listener
    let abortHandler;
    if (signal) {
      abortHandler = () => {
        throw new Error('Test cancelled by user');
      };
      signal.addEventListener('abort', abortHandler, { once: true });
    }

    await userFn(trackedPage, context, browser, assert, addStep);

    if (signal) signal.removeEventListener('abort', abortHandler);

    addStep('success', 'Test completed successfully');

  } catch (err) {
    if (signal?.aborted) {
      status = 'error';
      errorMessage = 'Test cancelled by user';
      addStep('error', 'Test cancelled by user');
    } else {
      status = 'failed';
      errorMessage = err.message;
      addStep('error', `Test failed: ${err.message}`);
    }

    // Screenshot on failure
    if (screenshotOnFail && page) {
      try {
        const screenshotFile = `fail-${runId}.png`;
        screenshotPath = path.join(ARTIFACTS_DIR, 'screenshots', screenshotFile);
        await page.screenshot({ path: screenshotPath, fullPage: true });
        addStep('info', `Failure screenshot saved`);
      } catch (screenshotErr) {
        addStep('warning', `Could not capture screenshot: ${screenshotErr.message}`);
        screenshotPath = null;
      }
    }
  } finally {
    // Close browser and collect video
    try {
      if (recordVideo && page) {
        const video = page.video();
        if (video) {
          await context.close();
          videoPath = await video.path();
          context = null;
        }
      }
      if (context) await context.close();
      if (browser) await browser.close();
    } catch {}

    addStep('info', 'Browser closed');
  }

  const duration = Date.now() - startTime;
  addStep('info', `Total duration: ${duration}ms`);

  return {
    id: runId,
    status,
    duration_ms: duration,
    steps,
    error_message: errorMessage,
    screenshot_path: screenshotPath,
    video_path: videoPath,
  };
}

/**
 * Wraps a Playwright Page object to automatically log actions as steps.
 * This gives the user real-time feedback on what their code is doing.
 */
function createTrackedPage(page, addStep) {
  return new Proxy(page, {
    get(target, prop) {
      const original = target[prop];

      if (typeof original !== 'function') return original;

      // Track key navigation/interaction methods
      const trackedMethods = {
        goto: (args) => `Navigating to ${args[0]}`,
        click: (args) => `Clicking ${args[0]}`,
        fill: (args) => `Filling ${args[0]} with "${args[1]}"`,
        type: (args) => `Typing "${args[1]}" into ${args[0]}`,
        press: (args) => `Pressing ${args[1]} on ${args[0]}`,
        check: (args) => `Checking ${args[0]}`,
        uncheck: (args) => `Unchecking ${args[0]}`,
        selectOption: (args) => `Selecting option in ${args[0]}`,
        waitForSelector: (args) => `Waiting for ${args[0]}`,
        waitForURL: (args) => `Waiting for URL ${args[0]}`,
        waitForTimeout: (args) => `Waiting ${args[0]}ms`,
        screenshot: () => `Taking screenshot`,
        goBack: () => `Going back`,
        goForward: () => `Going forward`,
        reload: () => `Reloading page`,
      };

      if (trackedMethods[prop]) {
        return async (...args) => {
          const description = trackedMethods[prop](args);
          addStep('info', description);
          try {
            const result = await original.apply(target, args);
            addStep('success', `Done: ${description}`);
            return result;
          } catch (err) {
            addStep('error', `Failed: ${description} — ${err.message}`);
            throw err;
          }
        };
      }

      // For locator() — return a tracked locator
      if (prop === 'locator') {
        return (...args) => {
          const locator = original.apply(target, args);
          return createTrackedLocator(locator, args[0], addStep);
        };
      }

      return original.bind(target);
    },
  });
}

/**
 * Wraps a Playwright Locator to log interactions.
 */
function createTrackedLocator(locator, selector, addStep) {
  return new Proxy(locator, {
    get(target, prop) {
      const original = target[prop];

      if (typeof original !== 'function') return original;

      const trackedMethods = {
        click: () => `Clicking "${selector}"`,
        fill: (args) => `Filling "${selector}" with "${args[0]}"`,
        type: (args) => `Typing "${args[0]}" into "${selector}"`,
        press: (args) => `Pressing ${args[0]} on "${selector}"`,
        check: () => `Checking "${selector}"`,
        uncheck: () => `Unchecking "${selector}"`,
        selectOption: (args) => `Selecting "${args[0]}" in "${selector}"`,
        textContent: () => `Getting text from "${selector}"`,
        innerText: () => `Getting inner text from "${selector}"`,
        inputValue: () => `Getting input value from "${selector}"`,
        isVisible: () => `Checking visibility of "${selector}"`,
        isEnabled: () => `Checking if "${selector}" is enabled`,
        waitFor: () => `Waiting for "${selector}"`,
        count: () => `Counting "${selector}" elements`,
        hover: () => `Hovering over "${selector}"`,
        focus: () => `Focusing "${selector}"`,
        scrollIntoViewIfNeeded: () => `Scrolling "${selector}" into view`,
      };

      if (trackedMethods[prop]) {
        return async (...args) => {
          const description = trackedMethods[prop](args);
          addStep('info', description);
          try {
            const result = await original.apply(target, args);
            addStep('success', `Done: ${description}`);
            return result;
          } catch (err) {
            addStep('error', `Failed: ${description} — ${err.message}`);
            throw err;
          }
        };
      }

      // Chain locator methods that return new locators
      if (['first', 'last', 'nth', 'locator', 'filter', 'getByRole', 'getByText', 'getByLabel', 'getByPlaceholder', 'getByTestId'].includes(prop)) {
        return (...args) => {
          const newLocator = original.apply(target, args);
          const newSelector = `${selector} > ${prop}(${args.map(a => JSON.stringify(a)).join(', ')})`;
          return createTrackedLocator(newLocator, newSelector, addStep);
        };
      }

      return typeof original === 'function' ? original.bind(target) : original;
    },
  });
}
