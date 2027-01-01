# Changelog

All notable changes to **ATIF Viewer** will be documented in this file.

## [1.0.2] - 2027-01-01

### Improved
- **Sticky expanded step headers**: Expanded step cards now keep their header bar (`#id`, role badge, indicators, local timestamp, duration, jump-to-source icon, and collapse chevron) pinned to the top of the viewport while scrolling through long messages or tool outputs.
- **Smart scroll-anchor restoration on collapse**: Collapsing a tall step after scrolling past its top edge automatically restores the viewport cleanly to that step's header.

## [1.0.1] - 2026-12-30

### Changed
- Changed project license from MIT to **MITNC-1.1 (MIT + No Capture License)** (`SPDX-License-Identifier: LicenseRef-MITNC-1.1`) and updated `package.json` (`SEE LICENSE IN LICENSE`) and documentation accordingly.

## [1.0.0] - 2026-12-29

Initial open-source release of **ATIF Viewer** (`liaohch3.atif-viewer`), evolved from the original concept of `waldekmastykarz/vsc-atifviz` on a React 19 + TypeScript + Vite architecture.

### Added
- Support for **ATIF v1.0–v1.8** (`.json` single/array, embedded `subagent_trajectories`, `audio` content parts) and **ATIF v2.0** (`.atif.jsonl` consolidated multi-trajectory NDJSON and `.atif-e.jsonl` streaming event logs with `response_id` folding, branch splitting, and crash-tolerant trailing line handling).
- **Markdown rendering & syntax highlighting** (`marked` + `highlight.js` + `DOMPurify` strict sanitization) with one-click Markdown / Raw toggle and Light/Dark theme colors.
- **Single-pass escape / unescape toggle** on tool arguments, observation results, and JSON code blocks.
- **Per-step local system timestamps** (`HH:mm:ss` or `MM-DD HH:mm:ss` across multiple days, full `YYYY-MM-DD HH:mm:ss` tooltip) alongside relative step duration.
- **Automatic anomaly & error detection** across structured fields and observation outputs with anti-false-positive rules and one-click **Errors only** filtering.
- **Responsive Outline sidebar** (docked on `≥ 1024px`, slide-over drawer with backdrop on `< 1024px`), **Expand all / Collapse all**, **Role** filter pills, **Next error** jump, and keyboard shortcuts (`j`/`k`, `Enter`/`o`, `/`, `Esc`).
- **Jump to source line** for every step across both JSON (including nested `subagent_trajectories`) and JSONL documents.
- **Multimodal rendering** for workspace images (with fullscreen Lightbox), inline base64 data URIs, and audio playback.
- **Bilingual UI** (English / Simplified Chinese) following VS Code display language or manual toggle.
- **Security hardening**: strict CSP (no `'unsafe-inline'`), `atifViewer.allowExternalMedia` defaulting to `false`, and dev-only local file middleware gated behind `ATIF_DEV_LOCAL=1` and `.json`/`.jsonl` extensions.
