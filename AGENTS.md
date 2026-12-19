# AGENTS.md

## Repository Overview

`Rajaqwe/Sterling-Prime` is a standalone static website served via GitHub Pages and Cloudflare Pages.
Keep the repository free of Node.js tooling (do not introduce `package.json` or `node_modules`).

## Protected and Excluded Files

- **Legacy rollback assets** — Do not delete or reformat `raw images/`, `index-backup-before-restore-2026-11-24.html`, or `index-v2-final-inline.html`.
- **Compact catalog bundles** — Do not reformat `catalog_data.js`, `product_descriptions.js`, `product_images.js`, or `product_images.json`. `audit/apply_category_corrections.py` enforces exact SHA-256 hashes on `catalog_data.js`.
- **Deployment staging** — Do not alter the staging file list in `.github/workflows/deploy.yml` without verifying that config files are excluded from `.cloudflare-pages`.

## Local Setup

Install `pre-commit` and `ruff` with Python 3.12+, then enable the git hooks:

```bash
python -m pip install --upgrade pre-commit ruff
pre-commit install
```

## Verification Commands

Run the exact checks enforced by `.github/workflows/lint.yml` from the repository root before opening a pull request:

```bash
pre-commit run --all-files --show-diff-on-failure
ruff check .
```

All checks run in strict mode and must exit with code `0`.
