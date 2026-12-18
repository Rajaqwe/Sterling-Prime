#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const zlib = require('zlib');

const BUCKET_COUNT = 36;
const ROOT_DIR = path.resolve(__dirname, '..');
const SOURCE_FILE = path.join(ROOT_DIR, 'product_descriptions.js');
const OUT_DIR = path.join(ROOT_DIR, 'descriptions');

function normDescId(id) {
  return id ? String(id).trim().toLowerCase() : '';
}

function fnv1a32(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function descBucketIndex(normId) {
  return fnv1a32(normId) % BUCKET_COUNT;
}

function median(sorted) {
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function main() {
  if (!fs.existsSync(SOURCE_FILE)) {
    throw new Error(`Missing source file: ${SOURCE_FILE}`);
  }

  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(SOURCE_FILE, 'utf8'), ctx, {
    filename: 'product_descriptions.js',
  });

  // Intentionally read only window.PRODUCT_DESCRIPTIONS_BY_ID and drop unused window.PRODUCT_DESCRIPTIONS.
  const byId = ctx.window.PRODUCT_DESCRIPTIONS_BY_ID;
  if (!byId || typeof byId !== 'object') {
    throw new Error('window.PRODUCT_DESCRIPTIONS_BY_ID not found in product_descriptions.js');
  }

  const buckets = Array.from({ length: BUCKET_COUNT }, () => Object.create(null));
  const seen = new Set();

  for (const [rawKey, value] of Object.entries(byId)) {
    const idK = normDescId(rawKey);
    if (!idK) continue;
    if (seen.has(idK)) {
      throw new Error(`Duplicate normalized product ID encountered: ${idK}`);
    }
    seen.add(idK);
    const idx = descBucketIndex(idK);
    buckets[idx][idK] = value;
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const existing of fs.readdirSync(OUT_DIR)) {
    if (existing.endsWith('.json')) {
      fs.unlinkSync(path.join(OUT_DIR, existing));
    }
  }

  const rawSizes = [];
  const gzSizes = [];
  const counts = [];

  for (let i = 0; i < BUCKET_COUNT; i++) {
    const sortedObj = {};
    const keys = Object.keys(buckets[i]).sort();
    for (const k of keys) {
      sortedObj[k] = buckets[i][k];
    }
    const json = JSON.stringify(sortedObj);
    const buf = Buffer.from(json, 'utf8');
    const gz = zlib.gzipSync(buf, { level: 6 });

    const filename = `${String(i).padStart(2, '0')}.json`;
    fs.writeFileSync(path.join(OUT_DIR, filename), buf);

    rawSizes.push(buf.length);
    gzSizes.push(gz.length);
    counts.push(keys.length);
  }

  const sortedRaw = [...rawSizes].sort((a, b) => a - b);
  const sortedGz = [...gzSizes].sort((a, b) => a - b);
  const totalRaw = rawSizes.reduce((a, b) => a + b, 0);
  const totalGz = gzSizes.reduce((a, b) => a + b, 0);

  console.log(`Sharded ${seen.size} descriptions into ${BUCKET_COUNT} buckets in ${path.relative(ROOT_DIR, OUT_DIR)}/`);
  console.log(`Keys per bucket: min=${Math.min(...counts)}, max=${Math.max(...counts)}`);
  console.log(
    `Raw bytes:  total=${totalRaw}, min=${sortedRaw[0]}, median=${median(sortedRaw)}, max=${sortedRaw[sortedRaw.length - 1]}`
  );
  console.log(
    `Gzip bytes: total=${totalGz}, min=${sortedGz[0]}, median=${median(sortedGz)}, max=${sortedGz[sortedGz.length - 1]}`
  );
}

main();
