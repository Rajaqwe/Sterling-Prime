#!/usr/bin/env node
'use strict';

/**
 * Verifies per-category description JSON coverage and static guardrails in index.html
 * and product_descriptions.js.
 *
 * Exits with code 0 on success, or non-zero on any failure.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const CATALOG_PATH = path.join(ROOT, 'catalog_data.js');
const DESCRIPTIONS_JS_PATH = path.join(ROOT, 'product_descriptions.js');
const INDEX_HTML_PATH = path.join(ROOT, 'index.html');
const DESCRIPTIONS_DIR = path.join(ROOT, 'descriptions');

function loadGlobalScript(filePath) {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(filePath, 'utf8'), ctx, { filename: filePath });
  return ctx.window;
}

function main() {
  const errors = [];

  const catalog = loadGlobalScript(CATALOG_PATH).CATALOG_DATA;
  const descJsRaw = fs.readFileSync(DESCRIPTIONS_JS_PATH, 'utf8');
  const byId = loadGlobalScript(DESCRIPTIONS_JS_PATH).PRODUCT_DESCRIPTIONS_BY_ID;
  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');

  assert(Array.isArray(catalog) && catalog.length > 0, 'catalog_data.js must export window.CATALOG_DATA');
  assert(byId && typeof byId === 'object', 'product_descriptions.js must export window.PRODUCT_DESCRIPTIONS_BY_ID');

  // 1. Verify product_descriptions.js does not contain the unused duplicate global.
  if (/^\s*window\.PRODUCT_DESCRIPTIONS\s*=/m.test(descJsRaw)) {
    errors.push('product_descriptions.js still contains the unused window.PRODUCT_DESCRIPTIONS duplicate.');
  }

  // 2. Verify all category JSON files exist and match unique category slugs in catalog_data.js.
  const expectedSlugs = new Set(catalog.map(d => d.category_slug || d.category).filter(Boolean));
  if (!fs.existsSync(DESCRIPTIONS_DIR)) {
    errors.push('descriptions/ directory does not exist.');
  } else {
    const actualFiles = fs.readdirSync(DESCRIPTIONS_DIR).filter(f => f.endsWith('.json'));
    const actualSlugs = new Set(actualFiles.map(f => f.replace(/\.json$/, '')));
    for (const slug of expectedSlugs) {
      if (!actualSlugs.has(slug)) {
        errors.push(`Missing category file: descriptions/${slug}.json`);
      }
    }
    for (const slug of actualSlugs) {
      if (!expectedSlugs.has(slug)) {
        errors.push(`Unexpected extra category file: descriptions/${slug}.json`);
      }
    }

    // 3. Verify 100% ID coverage and exact description match for every catalog_data.js product.
    const chunkCache = new Map();
    let missingCount = 0;
    let mismatchCount = 0;
    for (const item of catalog) {
      const slug = item.category_slug || item.category;
      if (!slug) {
        errors.push(`Catalog item ${item.id} has no category_slug or category.`);
        continue;
      }
      if (!chunkCache.has(slug)) {
        const filePath = path.join(DESCRIPTIONS_DIR, `${slug}.json`);
        if (fs.existsSync(filePath)) {
          chunkCache.set(slug, JSON.parse(fs.readFileSync(filePath, 'utf8')));
        } else {
          chunkCache.set(slug, null);
        }
      }
      const chunk = chunkCache.get(slug);
      if (!chunk || !Object.prototype.hasOwnProperty.call(chunk, item.id)) {
        missingCount++;
        if (missingCount <= 5) {
          errors.push(`Missing product ID ${item.id} in descriptions/${slug}.json`);
        }
      } else if (chunk[item.id] !== byId[item.id]) {
        mismatchCount++;
        if (mismatchCount <= 5) {
          errors.push(`Description mismatch for product ID ${item.id} in descriptions/${slug}.json`);
        }
      }
    }
    if (missingCount > 5) {
      errors.push(`...and ${missingCount - 5} more missing product IDs.`);
    }
    if (mismatchCount > 5) {
      errors.push(`...and ${mismatchCount - 5} more mismatched product descriptions.`);
    }
  }

  // 4. Verify index.html static guardrails:
  //    - No buildNormMap() duplication.
  //    - ensureDescriptions() does not re-index P globally (no P.forEach / makeSearchText).
  if (/\bbuildNormMap\s*\(/.test(html) || /\bconst\s+buildNormMap\b/.test(html)) {
    errors.push('index.html must not define or call buildNormMap().');
  }

  const ensureMatch = html.match(/function\s+ensureDescriptions\s*\([^)]*\)\s*\{[\s\S]*?\n\}/);
  if (!ensureMatch) {
    errors.push('Could not locate function ensureDescriptions(...) in index.html.');
  } else {
    const fnBody = ensureMatch[0];
    if (/\bP\.forEach\b/.test(fnBody)) {
      errors.push('ensureDescriptions() must not iterate P.forEach globally.');
    }
    if (/\bmakeSearchText\b/.test(fnBody)) {
      errors.push('ensureDescriptions() must not call makeSearchText() to re-index P.');
    }
    if (/\bP\.find\b/.test(fnBody)) {
      errors.push('ensureDescriptions() must not run linear P.find() scan.');
    }
  }

  if (errors.length > 0) {
    console.error('Verification FAILED:');
    for (const err of errors) {
      console.error('  - ' + err);
    }
    process.exit(1);
  }

  console.log(`Verification PASSED: ${expectedSlugs.size} category JSON files, ${catalog.length}/${catalog.length} product IDs matched exactly, and index.html guardrails satisfied.`);
}

main();
