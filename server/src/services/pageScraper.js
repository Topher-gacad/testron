/**
 * Page Scraper Service — Uses Playwright to load a page and extract
 * a simplified HTML structure that the AI can understand.
 * Strips scripts, styles, and non-essential attributes to keep
 * the HTML compact enough for the AI context window.
 */

import { chromium } from 'playwright';

/**
 * Load a URL and extract simplified HTML suitable for AI analysis.
 *
 * @param {string} url — The page URL to scrape
 * @param {object} options
 * @param {function} options.onStatus — Status callback
 * @returns {object} { html, title, url: finalUrl, forms, links, buttons, inputs }
 */
export async function scrapePage(url, { onStatus } = {}) {
  let browser = null;

  try {
    onStatus?.('Launching browser to analyze page...');
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
    });
    const page = await context.newPage();

    onStatus?.(`Loading ${url}...`);
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });

    // Wait a bit for dynamic content
    await page.waitForTimeout(2000);

    onStatus?.('Analyzing page structure...');

    // Extract simplified HTML and page metadata
    const pageData = await page.evaluate(() => {
      // Helper: get simplified attributes for an element
      function getAttrs(el) {
        const keep = ['id', 'class', 'type', 'name', 'placeholder', 'href', 'src', 'alt',
          'value', 'role', 'aria-label', 'data-testid', 'for', 'action', 'method',
          'required', 'disabled', 'checked', 'selected', 'readonly', 'onclick'];
        const attrs = {};
        for (const attr of keep) {
          if (el.hasAttribute(attr)) {
            let val = el.getAttribute(attr);
            // Truncate long class lists
            if (attr === 'class' && val.length > 100) {
              val = val.substring(0, 100) + '...';
            }
            // Skip javascript: hrefs but keep onclick info
            if (attr === 'href' && val.startsWith('javascript:')) {
              val = 'javascript:...';
            }
            attrs[attr] = val;
          }
        }
        return attrs;
      }

      // Helper: simplify an element tree (recursive, depth-limited)
      function simplify(el, depth = 0) {
        if (depth > 8) return null;
        if (!el || !el.tagName) return null;

        const tag = el.tagName.toLowerCase();

        // Skip invisible and non-useful elements
        if (['script', 'style', 'noscript', 'svg', 'path', 'meta', 'link'].includes(tag)) {
          return null;
        }

        const style = window.getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') {
          return null;
        }

        const attrs = getAttrs(el);
        const children = [];

        for (const child of el.children) {
          const simplified = simplify(child, depth + 1);
          if (simplified) children.push(simplified);
        }

        // Get direct text content (not from children)
        let text = '';
        for (const node of el.childNodes) {
          if (node.nodeType === 3) { // Text node
            const t = node.textContent.trim();
            if (t) text += t + ' ';
          }
        }
        text = text.trim();

        // Skip empty containers with no useful info
        if (!text && children.length === 0 && Object.keys(attrs).length === 0) {
          return null;
        }

        return { tag, attrs, text: text || undefined, children: children.length > 0 ? children : undefined };
      }

      // Helper: convert simplified tree back to HTML string
      function toHtml(node, indent = 0) {
        if (!node) return '';
        const pad = '  '.repeat(indent);
        const attrStr = Object.entries(node.attrs || {})
          .map(([k, v]) => `${k}="${v}"`)
          .join(' ');

        const openTag = attrStr ? `<${node.tag} ${attrStr}>` : `<${node.tag}>`;

        if (!node.children && !node.text) {
          return `${pad}${openTag}</${node.tag}>`;
        }

        let inner = '';
        if (node.text) {
          inner += node.text;
        }
        if (node.children) {
          inner += '\n' + node.children.map(c => toHtml(c, indent + 1)).filter(Boolean).join('\n');
          inner += '\n' + pad;
        }

        return `${pad}${openTag}${inner}</${node.tag}>`;
      }

      // Extract page info
      const title = document.title;
      const bodyTree = simplify(document.body);
      const html = toHtml(bodyTree);

      // Extract interactive elements summary
      const forms = Array.from(document.querySelectorAll('form')).map(f => ({
        action: f.action,
        method: f.method,
        id: f.id,
        inputs: Array.from(f.querySelectorAll('input, select, textarea')).map(i => ({
          tag: i.tagName.toLowerCase(),
          type: i.type,
          name: i.name,
          id: i.id,
          placeholder: i.placeholder,
          required: i.required,
        })),
      }));

      const buttons = Array.from(document.querySelectorAll('button, [role="button"], input[type="submit"]'))
        .map(b => ({
          text: b.textContent?.trim().substring(0, 50),
          type: b.type,
          id: b.id,
          class: b.className?.substring(0, 80),
        }))
        .filter(b => b.text);

      const links = Array.from(document.querySelectorAll('a[href]'))
        .map(a => ({
          text: a.textContent?.trim().substring(0, 50),
          href: a.href,
        }))
        .filter(l => l.text && !l.href.startsWith('javascript:'))
        .slice(0, 30); // Limit to 30 links

      const inputs = Array.from(document.querySelectorAll('input, select, textarea'))
        .map(i => ({
          tag: i.tagName.toLowerCase(),
          type: i.type,
          name: i.name,
          id: i.id,
          placeholder: i.placeholder,
          required: i.required,
          label: i.id ? document.querySelector(`label[for="${i.id}"]`)?.textContent?.trim() : null,
        }));

      return { html, title, forms, buttons, links, inputs };
    });

    const finalUrl = page.url();
    await context.close();

    onStatus?.('Page analysis complete');

    // Truncate HTML if too long (keep under ~8000 chars for AI context)
    let html = pageData.html;
    if (html.length > 8000) {
      html = html.substring(0, 8000) + '\n<!-- ... truncated for AI context -->';
    }

    return {
      html,
      title: pageData.title,
      url: finalUrl,
      forms: pageData.forms,
      buttons: pageData.buttons,
      links: pageData.links,
      inputs: pageData.inputs,
    };
  } catch (err) {
    throw new Error(`Failed to analyze page: ${err.message}`);
  } finally {
    if (browser) await browser.close();
  }
}
