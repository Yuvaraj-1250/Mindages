# MindPages Architecture & Dependency Plan

## 1. Architectural Principles

- **Offline-first & local storage:** Zero mandatory cloud services or user accounts.
- **Single source of truth:** Mind Map, Outliner, Gantt, and Pitch Mode operate on the same normalized `MindPagesProject` document store—never duplicated models.
- **Decoupled subsystems:** Presentation components (`src/components/`) never mutate raw state directly; all edits flow through transaction commands in `src/core/engine.mjs`.
- **Safe native boundary:** All filesystem, ZIP `.mpages` packaging, atomic writes, autosave, and recovery operations run in Rust (`src-tauri/src/storage.rs`).

## 2. Subsystem Map (26 Subsystems)

| # | Subsystem | Module Path | Responsibility |
|---|---|---|---|
| 1 | Application Shell | `src/App.tsx`, `src-tauri/src/main.rs` | Window chrome, 7-tab PowerPoint-style ribbon, panels |
| 2 | Project Manager | `src/core/engine.mjs`, `src-tauri/src/storage.rs` | Multi-project lifecycle, `.mpages` open/save/merge |
| 3 | Page Manager | `src/core/engine.mjs` | Multi-page CRUD, reorder, duplicate, thumbnails |
| 4 | Document Engine | `src/core/types.ts`, `src/core/engine.mjs` | Normalized UUID store, schema versioning (`1.0.0`) |
| 5 | Graph Engine | `src/core/engine.mjs` | Hierarchy tree, cycle detection, cross-links |
| 6 | Structure Renderer Registry | `src/core/engine.mjs` | Pluggable layout & renderer registry for 10 structures |
| 7 | Layout Engine | `src/core/engine.mjs` | Radial, Logic, Brace, Org, Tree, Timeline, Fishbone, Tree Table, Matrix, Grid |
| 8 | Rich-Text Editor | `src/components/RichTextEditor.tsx` (Tiptap) | ProseMirror JSON rich text inside topics & floating text |
| 9 | Mathematical Engine | `src/components/MathNode.tsx` (KaTeX) | LaTeX source storage, KaTeX SVG/HTML preview, equation cache |
| 10 | Media Manager | `src-tauri/src/storage.rs` | Embedded `assets/images/`, `assets/audio/`, `assets/attachments/` |
| 11 | Floating Object Engine | `src/core/types.ts` | Independent text, image, equation, shape, drawing, table objects |
| 12 | Relationship Engine | `src/core/types.ts` | Non-hierarchical curved/straight labeled connectors |
| 13 | Zone & Boundary Engine | `src/core/types.ts` | Visual boundaries, branch summaries, independent zones |
| 14 | Task & Gantt Engine | `src/core/engine.mjs` | Topic task metadata, duration/dependencies, Gantt timeline |
| 15 | Presentation Engine | `src/core/types.ts` | Pitch Mode auto/manual frames, zoom transitions, PDF slides |
| 16 | Outliner Engine | `src/App.tsx` | Synchronized hierarchical outline view over shared store |
| 17 | Theme Engine | `src/core/types.ts` | Light, Dark, Minimal, Engineering, custom palettes & hand-drawn mode |
| 18 | Template Engine | `templates/` inside `.mpages` | Reusable page & project blueprints |
| 19 | Search Engine | `src/core/engine.mjs` | Local full-text & faceted filtering (label, marker, task status, LaTeX) |
| 20 | Import/Export Engine | `src/core/engine.mjs` | OPML 2.0, Markdown, CSV, SVG, PNG, PDF Mode A/B, DOCX, XLSX, TextBundle |
| 21 | Clipboard Manager | `src-tauri/` + Web Clipboard API | Unicode, HTML, images, Word-compatible paste routing |
| 22 | Undo/Redo Manager | `src/core/engine.mjs` | Bounded transaction stack with named commands |
| 23 | Autosave & Recovery | `src-tauri/src/storage.rs` | Atomic temp-write + rename, rolling backups, crash recovery |
| 24 | Settings Manager | `src-tauri/` | Persistent app preferences, shortcuts, saved layouts |
| 25 | Optional Integrations | `src/integrations/` (future) | Opt-in AI adapters, local web clipper, future sync |
| 26 | Windows Packaging | `src-tauri/tauri.conf.json` | NSIS `.exe` + MSI bundles, `.mpages` file association |

## 3. Native `.mpages` Package Schema

```text
ProjectName.mpages (ZIP, Deflate)
├── manifest.json          # schemaVersion, appVersion, projectId, createdAt, updatedAt, pageOrder
├── project.json           # Project metadata, themes, markers, templates, pitch frames
├── pages/
│   └── <page-uuid>.json   # Topics, structures, floating objects, zones, boundaries, summaries, relationships
├── assets/
│   ├── images/
│   ├── audio/
│   ├── attachments/
│   └── illustrations/
├── metadata/
│   └── search-index.json
└── history/
    └── snapshots/
```

## 4. Evaluated Dependency Stack (MIT / Apache-2.0 / BSD)

- **Desktop:** `@tauri-apps/api` v2, `tauri` v2 (MIT/Apache-2.0)
- **Frontend:** `react` 18, `typescript` 5, `vite` 5, `tailwindcss` 3, `lucide-react` (MIT/ISC)
- **Canvas & Graph:** `@xyflow/react` + custom SVG layer for high-density maps & specialized structures (Fishbone, Brace, Timeline)
- **Rich Text:** `@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/extension-table`, `@tiptap/extension-task-list` (MIT)
- **Math:** `katex` (MIT) with optional `mathjax-full` fallback for unsupported LaTeX packages
- **Rust Backend:** `serde`, `serde_json`, `zip`, `uuid`, `chrono`, `thiserror`, `tempfile` (MIT/Apache-2.0)
- **Export Adapters:** `jspdf` / `svg2pdf.js` (vector PDF Mode A & B), `docx` (DOCX), `exceljs` (XLSX), native OPML 2.0 XML parser/serializer.
