#!/usr/bin/env node
'use strict';

/**
 * Generates static per-category description JSON files under descriptions/<category_slug>.json
 * from catalog_data.js and product_descriptions.js, strips the unused duplicate
 * window.PRODUCT_DESCRIPTIONS line from product_descriptions.js, and verifies 100% ID coverage.
 *
 * Usage:
 *   node scripts/generate_descriptions.js
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const zlib = require('zlib');

const ROOT = path.resolve(__dirname, '..');
const CATALOG_PATH = path.join(ROOT, 'catalog_data.js');
const DESCRIPTIONS_JS_PATH = path.join(ROOT, 'product_descriptions.js');
const OUT_DIR = path.join(ROOT, 'descriptions');

function loadGlobalScript(filePath) {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(filePath, 'utf8'), ctx, { filename: filePath });
  return ctx.window;
}

function main() {
  const catalogWin = loadGlobalScript(CATALOG_PATH);
  const descWin = loadGlobalScript(DESCRIPTIONS_JS_PATH);

  const catalog = catalogWin.CATALOG_DATA;
  const byId = descWin.PRODUCT_DESCRIPTIONS_BY_ID;

  if (!Array.isArray(catalog) || catalog.length === 0) {
    throw new Error('catalog_data.js did not expose a non-empty window.CATALOG_DATA array.');
  }
  if (!byId || typeof byId !== 'object') {
    throw new Error('product_descriptions.js did not expose window.PRODUCT_DESCRIPTIONS_BY_ID.');
  }

  const byCategory = new Map();
  const missingIds = [];
  const missingSlugs = [];

  for (const item of catalog) {
    const slug = item.category_slug || item.category;
    if (!slug) {
      missingSlugs.push(item.id);
      continue;
    }
    if (!Object.prototype.hasOwnProperty.call(byId, item.id)) {
      missingIds.push(item.id);
      continue;
    }
    if (!byCategory.has(slug)) {
      byCategory.set(slug, Object.create(null));
    }
    byCategory.get(slug)[item.id] = byId[item.id];
  }

  if (missingSlugs.length > 0) {
    throw new Error(`Found ${missingSlugs.length} catalog items without a category slug (e.g. ${missingSlugs.slice(0, 5).join(', ')}).`);
  }
  if (missingIds.length > 0) {
    throw new Error(`Found ${missingIds.length} catalog IDs missing from PRODUCT_DESCRIPTIONS_BY_ID (e.g. ${missingIds.slice(0, 5).join(', ')}).`);
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });

  // Remove any stale JSON files that no longer match an active category slug.
  const validFilenames = new Set([...byCategory.keys()].map(s => `${s}.json`));
  for (const entry of fs.readdirSync(OUT_DIR)) {
    if (entry.endsWith('.json') && !validFilenames.has(entry)) {
      fs.unlinkSync(path.join(OUT_DIR, entry));
    }
  }

  let totalRaw = 0;
  let totalGzip = 0;
  let maxRaw = { slug: '', bytes: 0 };
  let totalEntries = 0;

  for (const slug of [...byCategory.keys()].sort()) {
    const obj = byCategory.get(slug);
    const json = JSON.stringify(obj);
    const outPath = path.join(OUT_DIR, `${slug}.json`);
    fs.writeFileSync(outPath, json, 'utf8');

    const rawBytes = Buffer.byteLength(json, 'utf8');
    const gzipBytes = zlib.gzipSync(json).length;
    totalRaw += rawBytes;
    totalGzip += gzipBytes;
    totalEntries += Object.keys(obj).length;
    if (rawBytes > maxRaw.bytes) {
      maxRaw = { slug, bytes: rawBytes };
    }
  }

  // Strip the unused window.PRODUCT_DESCRIPTIONS duplicate line from product_descriptions.js
  // while keeping window.PRODUCT_DESCRIPTIONS_BY_ID intact in the repository root.
  const rawDescJs = fs.readFileSync(DESCRIPTIONS_JS_PATH, 'utf8');
  const lines = rawDescJs.split(/\r?\n/);
  const filteredLines = lines.filter(line => !/^\s*window\.PRODUCT_DESCRIPTIONS\s*=/.test(line));
  if (filteredLines.length !== lines.length) {
    const stripped = filteredLines.join('\n').replace(/\n*$/, '\n');
    fs.writeFileSync(DESCRIPTIONS_JS_PATH, stripped, 'utf8');
    console.log(`Stripped unused window.PRODUCT_DESCRIPTIONS line from product_descriptions.js (${Buffer.byteLength(rawDescJs, 'utf8')} -> ${Buffer.byteLength(stripped, 'utf8')} bytes).`);
  }

  // Re-read generated files to verify 100% exact ID and value coverage.
  let verifiedCount = 0;
  for (const item of catalog) {
    const slug = item.category_slug || item.category;
    const chunk = JSON.parse(fs.readFileSync(path.join(OUT_DIR, `${slug}.json`), 'utf8'));
    if (!Object.prototype.hasOwnProperty.call(chunk, item.id) || chunk[item.id] !== byId[item.id]) {
      throw new Error(`Verification failed for product ${item.id} in descriptions/${slug}.json`);
    }
    verifiedCount++;
  }

  const fileCount = byCategory.size;
  console.log(`Generated ${fileCount} category JSON files under descriptions/ covering ${verifiedCount}/${catalog.length} products.`);
  console.log(`Total entries: ${totalEntries}, avg raw: ${(totalRaw / fileCount / 1024).toFixed(1)} KB, avg gzip: ${(totalGzip / fileCount / 1024).toFixed(1)} KB, max raw: ${(maxRaw.bytes / 1024).toFixed(1)} KB (${maxRaw.slug}).`);
}

main();
