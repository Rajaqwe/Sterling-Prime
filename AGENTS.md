# AGENTS.md — Sterling Prime

This repository contains the static Sterling Prime website (`https://mysterling.in/`), deployed via Cloudflare Pages (`.github/workflows/deploy.yml`).

## Local Validation Command

Run the exact same validation suite executed by GitHub Actions (`.github/workflows/ci.yml` and `.github/workflows/deploy.yml`) before pushing changes or opening a pull request:

```bash
python3 scripts/validate.py
```

- **Prerequisites**: Preinstalled Python 3 and Node.js (`node`). Zero external packages or `npm install` steps are required.
- **Exit codes**: Exits `0` when all checks pass and `1` on the first failure (identical to CI).

## What `scripts/validate.py` Checks

1. **`index.html` integrity and deploy markers**: Non-empty file, closing `</head>` and `</html>` tags, and preservation of the gifting brief heading marker required by `.github/workflows/deploy.yml`.
2. **JavaScript syntax**: Runs `node --check` on `catalog_data.js`, `product_descriptions.js`, `product_images.js`, and `assets/chat/butterfly-dots.js`.
3. **JSON validity**: Parses `product_images.json` with Python's `json` module.
4. **Catalogue integrity**: Confirms non-zero product count, zero duplicate Product IDs, sync between `catalog_data.js`, `product_images.json`, and `product_images.js`, and on-disk existence of all referenced `products/thumbs/` and `products/full/` image files.
5. **Cloudflare Pages staging dry-run**: Verifies all required deploy files exist, all referenced product images exist on disk, and the staged `.cloudflare-pages` file count stays strictly below Cloudflare's 20,000-file limit without mutating the working tree.

## Repository Guardrails

- Do not remove or alter the `<section class="cta brief" id="brief"><h2 class="rv">Plan your gifting in 30 seconds</h2>` marker in `index.html` without updating `.github/workflows/deploy.yml` and `scripts/validate.py`.
- Keep total staged files (required root files + `assets/` + referenced `products/thumbs/` and `products/full/` images) below 20,000.
- Do not delete legacy `raw images/` or previous HTML backup files unless explicitly requested (see `README.md`).
