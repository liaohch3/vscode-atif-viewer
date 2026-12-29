# Contributing to ATIF Viewer

Thank you for your interest in improving **ATIF Viewer**!

## Development Setup

```bash
npm ci
npm run typecheck
npm test
npm run build
```

### Standalone Webview Dev Preview

```bash
npm run dev:webview
```

Open the printed localhost URL with optional query flags:
- `?theme=light` or `?theme=dark`
- `?lang=en` or `?lang=zh-CN`
- `?file=sample-trajectory.json` (or `sample-trajectory.atif.jsonl`, `sample-events.atif-e.jsonl`)

### Packaging a Local VSIX

```bash
npm run package
```

## Pull Request Guidelines

- Keep `shared/` pure TypeScript (no DOM or `vscode` imports) so unit tests stay fast in Node.
- Avoid inline React `style={{...}}` props to preserve the strict webview Content Security Policy.
- Add or update unit tests in `tests/` for parser, anomaly detector, formatter, filter, or i18n changes.
- Ensure `npm run typecheck`, `npm test`, and `npm run build` all pass before opening a PR.

## Reporting Security Issues

Please report any security concerns via a private advisory or by opening a minimal issue without sensitive trajectory data.
