# Repository Guidelines

## Local Verification

Run the same checks locally that CI runs on pull requests:

```bash
python3 -m unittest discover -s tests
python3 scripts/stage_pages.py
```

- `python3 -m unittest discover -s tests` runs the unit test suite for the Cloudflare Pages staging script.
- `python3 scripts/stage_pages.py` stages the site into `.cloudflare-pages` (override with `--output-dir`), verifies local `href`/`src` links in `index.html`, warns at 18,000 staged files, and fails at 20,000 files. Remove `.cloudflare-pages` before committing if you run it against the repository root.
