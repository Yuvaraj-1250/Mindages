# MindPages

Offline-first Windows desktop application for visual thinking, mind mapping, engineering notes, LaTeX mathematics, and project planning.

## Stack

- **Desktop Shell & Backend:** Tauri 2 + Rust (`src-tauri/`)
- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS (`src/`)
- **Core Engine:** Pure ES/TypeScript document model, layout engine (10 structures), OPML/Markdown/CSV adapters, transaction undo/redo, search, and project merge (`src/core/`)
- **Storage Format:** Versioned ZIP-based `.mpages` package with atomic writes and path-traversal validation

> **Note:** PPTX import/export and Microsoft Office automation are explicitly excluded by design.

## Quick Verification (Node 18+)

Run the automated core engine test suite without external dependencies:

```bash
node --test tests/engine.test.mjs
```

## Windows Development & `.exe` Installer Build

See [docs/WINDOWS_BUILD_GUIDE.md](docs/WINDOWS_BUILD_GUIDE.md) for full Windows 10/11 prerequisites, PowerShell commands, NSIS `.exe` / MSI build steps, and verification checklist.

## Documentation

- [Architecture & Dependency Plan](docs/ARCHITECTURE.md)
- [Windows Build & Release Guide](docs/WINDOWS_BUILD_GUIDE.md)
- [Technical Barriers & Alternatives](docs/LIMITATIONS_AND_ALTERNATIVES.md)
- [Live Feature Tracker](docs/FEATURE_TRACKER.md)
