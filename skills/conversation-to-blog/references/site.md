# Jaehoon's blog conventions

Repository: `https://github.com/ShinyJay2/ShinyJay2.github.io`, default branch `main`.

Locate the checkout through the current workspace and verify its Git remote. In this repository, the site root contains `posts/`, `assets/`, `scripts/`, and `package.json`; the skill is under `skills/conversation-to-blog/`. Do not assume a machine-specific path. For another blog, adapt the paths and renderer to its existing conventions.

## Source format

- `posts/<lowercase-hyphenated-slug>.md`, YAML frontmatter with `title`, quoted ISO `date`, `category`, `description`, and `draft: false` for inclusion.
- Use `source_url` for migrated published content. Existing internal conversation identifiers are optional provenance metadata, not visible article copy.
- Current categories include `Unsupervised Learning`, `Reinforcement Learning`, and `Language Models`. Choose by subject, not by which conversation supplied it.
- `series` and numeric `part` group a series in reading order. Preserve existing part numbers. A3C, IMPALA, and PPO are standalone articles in the Reinforcement Learning category; do not attach them to the eight-part series. Extend a series with related chapters when requested. The blog index lists newest chapters first; previous/next links follow ascending part numbers.
- Display math uses fenced `math` blocks. Inline math uses `\(...\)`. Convert the conversation's `\[...\]` blocks to fenced `math` without changing the TeX.
- Academic pseudocode uses fenced `algorithm` JSON: `title`, optional `inputs`, and `lines` as `[indentDepth, text]` pairs. These fields support Markdown emphasis and `$...$` math. JSON backslashes must be escaped. Executable Python remains a normal code block.
- Promote numbered bold section titles to headings while preserving their text. Keep generous section spacing and the existing font. Metadata is separated by layout spacing, never punctuation badges.

## Visualizations and build

`scripts/build.mjs` uses marked, gray-matter, and local KaTeX. `assets/site.css` supplies the site palette and typography. Visualizations follow [the visual design rules](visual-design.md) and run on the shared engine in `assets/figures.js`. Each post's figures live in one module, for example `assets/fig-rl-a.js`, `assets/fig-la-a.js`, `assets/fig-lora.js`, `assets/fig-fa.js`, `assets/fig-dev.js`, with pure calculations in modules such as `assets/rl-math.js`, `assets/explainer-math.js`, `assets/flash-attention-math.js`, and `assets/quantization-math.js`. Place a figure with `<div data-figure="NAME" data-module="fig-FILE"></div>`; the build adds the engine to pages that need it and versions asset URLs by content hash. Reuse a figure only when it teaches the new article's subject; otherwise add one to a module for that post.

Run `node scripts/build.mjs` from the checkout root. Generated `dist/` is ignored by Git. The preview script serves `dist/` at `http://127.0.0.1:4173`; do not start another server if that port already serves the correct checkout.

The GitHub Actions workflow `.github/workflows/pages.yml` (verify its actual filename) installs dependencies, builds, uploads `dist`, and deploys to GitHub Pages. Confirm Pages uses the workflow before claiming a successful deployment. Never put credentials or raw conversation snapshots in the repository.
