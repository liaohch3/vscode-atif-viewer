# ATIF Viewer

[![VS Code Marketplace](https://vsmarketplacebadges.dev/version-short/liaohch3.atif-viewer.svg?color=007ACC&label=VS%20Code%20Marketplace)](https://marketplace.visualstudio.com/items?itemName=liaohch3.atif-viewer)
[![Open VSX](https://img.shields.io/open-vsx/v/liaohch3/atif-viewer?label=Open%20VSX&color=a60ee5)](https://open-vsx.org/extension/liaohch3/atif-viewer)
[![License: MITNC-1.1](https://img.shields.io/badge/License-MITNC--1.1-red.svg)](LICENSE)
[![CI](https://github.com/liaohch3/vscode-atif-viewer/actions/workflows/ci.yml/badge.svg)](https://github.com/liaohch3/vscode-atif-viewer/actions/workflows/ci.yml)
[![ATIF](https://img.shields.io/badge/ATIF-v1.0%E2%80%93v2.0-2aa198.svg)](https://atif.harborframework.com/)

[English](README.md) | [简体中文](README.zh-CN.md)

**ATIF Viewer** is an interactive VS Code extension for exploring **Agent Trajectory Interchange Format (ATIF v1.0–v2.0)** `.json` and `.jsonl` files as a rich, navigable timeline.

Built with **TypeScript**, **React 19**, **Vite**, **marked**, **highlight.js**, and **DOMPurify**.

![ATIF Viewer Light Theme](docs/screenshots/preview-light.png)

![ATIF Viewer Dark Theme](docs/screenshots/preview-dark.png)

## Features

- **ATIF v1.0–v1.8 & v2.0 support**:
  - Single-document & array `.json` trajectories (including ATIF v1.7 embedded `subagent_trajectories` and ATIF v1.8 `audio` content parts).
  - ATIF v2.0 consolidated `.atif.jsonl` multi-trajectory NDJSON (`meta`, `session`, `trajectory`, `step`, `compaction`, `approval`, `executor`, `canonical` actions, and lineage roles such as `retry`, `rewind`, `fork`, `compaction`).
  - ATIF v2.0 streaming event logs `.atif-e.jsonl` with automatic `response_id` folding, `action` output merging, branch splitting, and crash-tolerant trailing line handling.
- **Markdown rendering & syntax highlighting**: Toggle between GFM Markdown (`highlight.js` + strict `DOMPurify` sanitization) and raw text for messages and reasoning traces.
- **One-click escape / unescape toggle**: Code blocks containing escaped sequences (`\n`, `\t`, `\"`, `\r\n`, `\uXXXX`) display a compact newline toggle button next to Copy. Click once to view real line breaks (single-pass unescape preserves `\\n` literals), click again to restore raw escaped JSON.
- **Per-step local system timestamps**: Every step shows its wall-clock time in your local system timezone (`HH:mm:ss`, or `MM-DD HH:mm:ss` when spanning multiple days) next to relative duration, with a full `YYYY-MM-DD HH:mm:ss` tooltip.
- **Automatic error & anomaly detection**: Highlights structured errors (`step.error`, `stop_reason`, `action.errored`, non-zero `exit_code`, rejected/timed-out approvals) and observation output errors (non-zero exit codes, timeouts, Python tracebacks, `npm ERR!`, JSON error flags). Filter to failures with one click via **Errors** / **Errors only**.
- **Quick navigation, bulk controls & responsive Outline**:
  - **Expand all / Collapse all**, **Role** pills (`system` / `user` / `agent`), **Tool** & **Skill** pills, utility step toggle, and full-text search.
  - Docked right-hand **Outline** sidebar on wide editors (`≥ 1024px`); automatically collapses into a clean slide-over drawer on narrow panes (`< 1024px`).
- **Jump to JSON/JSONL source line**: Click the jump icon on any step card to open the raw source file beside the preview and center directly on that step's exact line number.
- **Multimodal media rendering**: Renders local workspace images (with fullscreen Lightbox preview), inline base64 data URIs, and ATIF v1.8/v2.0 `<audio>` players.
- **Bilingual UI (English / 简体中文)**: Automatically follows VS Code's display language or toggles manually via settings or the toolbar button.
- **Strict CSP & native Light/Dark theming**: Zero `'unsafe-inline'`, no runtime third-party dependencies, and crisp styling for both Light and Dark VS Code themes.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `j` / `↓` | Focus next visible step |
| `k` / `↑` | Focus previous visible step |
| `Enter` / `o` | Expand or collapse focused step |
| `/` | Focus search input |
| `Esc` | Close drawer / lightbox or clear focus |

## Configuration

| Setting | Default | Description |
| --- | --- | --- |
| `atifViewer.showUtilitySteps` | `true` | Show utility steps (`extra.utility: true`) by default. |
| `atifViewer.language` | `"auto"` | Display language (`"auto"`, `"en"`, `"zh-CN"`). |
| `atifViewer.renderMarkdown` | `true` | Render messages and reasoning as Markdown by default. |
| `atifViewer.showOutline` | `true` | Show the docked step outline sidebar on wide editors (`≥ 1024px`). |
| `atifViewer.allowExternalMedia` | `false` | Allow reading local media files outside the active workspace or trajectory directory (up to 10 MB). |

## Installation

### From VS Code Marketplace

Install directly from the **[VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=liaohch3.atif-viewer)**, search for **ATIF Viewer** in VS Code Extensions, or run:

```bash
code --install-extension liaohch3.atif-viewer
```

### From Open VSX Registry (Cursor / Windsurf / VSCodium / Antigravity)

Install from the **[Open VSX Registry](https://open-vsx.org/extension/liaohch3/atif-viewer)**, or search for **ATIF Viewer** in your editor's Extensions panel.

### From GitHub Releases

Download the latest `.vsix` from [Releases](https://github.com/liaohch3/vscode-atif-viewer/releases) and install:

```bash
code --install-extension atif-viewer-1.0.1.vsix
```

After installation, open any `.json` or `.jsonl` ATIF file and click the **ATIF Viewer** icon in the editor title bar (or run **ATIF Viewer: Open Trajectory** from the Command Palette).

### Build from Source

```bash
git clone https://github.com/liaohch3/vscode-atif-viewer.git
cd vscode-atif-viewer
npm ci
npm run typecheck
npm test
npm run build
npm run package
```

## Inspiration & Acknowledgements

ATIF Viewer was inspired by and evolved from the open-source MIT-licensed extension **[ATIF Preview (`waldekmastykarz/vsc-atifviz`)](https://github.com/waldekmastykarz/vsc-atifviz)**.

Building on that original concept and core skill-path detection pattern, ATIF Viewer is rebuilt with a **React 19 + TypeScript + Vite** architecture and adds:
- ATIF v1.8 & ATIF v2.0 (`.atif.jsonl` and streaming `.atif-e.jsonl`) support
- Safe GFM Markdown rendering with theme-aware syntax highlighting
- One-click escape/unescape toggle for escaped JSON request & response bodies
- Per-step local system wall-clock timestamps
- Automatic anomaly & failure detection with one-click filtering
- Responsive docked/drawer Outline sidebar, bulk expand/collapse, role filters, and keyboard navigation
- Exact jump-to-source line mapping across nested subagents
- Multimodal image Lightbox & audio playback
- Bilingual English / Simplified Chinese UI and strict CSP hardening

Thanks also to the **[Harbor / ATIF Specification](https://atif.harborframework.com/)** maintainers for standardizing agent trajectory interchange.

## License

[MITNC-1.1 (MIT + No Capture)](LICENSE) © 2026 liaohch3
