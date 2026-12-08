# MindPages Live Feature Tracker

| Phase | Scope | Status | Verification |
|---|---|---|---|
| Phase 1 — Foundation | Tauri 2 + Rust + React + TS scaffold, 7-tab Ribbon, Page Sidebar, Canvas, Inspector | Implemented (Scaffold) | Type definitions & React shell created; requires `npm install` + `cargo build` on Windows |
| Phase 2 — Core Document & Graph Engine | Project/Page/Topic models, hierarchy ops, cycle guard, transaction Undo/Redo | **Implemented & Tested** | Passing `node --test tests/engine.test.mjs` |
| Phase 3 — Mapping Structures (All 10) | Mind Map, Logic, Brace, Org, Tree, Timeline, Fishbone, Tree Table, Matrix, Grid | **Implemented & Tested** | Layout coordinates verified for all 10 structures in unit tests |
| Phase 4 — Advanced Organisation | Zones, Boundaries, Summaries, Labels, Markers, Relationships, Topic Links | **Schema & Core Ops Tested** | Data model & search/filter ops verified; interactive drag handles pending Phase 4 UI |
| Phase 5 — Content Engine | Rich text JSON, Notes, LaTeX Equations, Floating Objects, Attachments, Audio | Schema & UI Stubs | Requires `npm install` (Tiptap + KaTeX) and Rust audio crate integration |
| Phase 6 — Navigation & Modes | Outliner, Zen Mode, Focus Mode, Quick Entry, Search & Filters | **Core Search/Outliner Ready** | Search & faceted filters verified in unit tests; Outliner/Zen wired in `App.tsx` |
| Phase 7 — Project Planning | Task metadata, dates, duration, dependencies, Gantt timeline | **Schema & Calculation Tested** | Task status/progress & CSV export verified; interactive Gantt drag pending |
| Phase 8 — Presentation | Pitch Mode frames, ordering, presenter navigation | Schema & Mode Wired | Frame sequencing wired in `App.tsx`; PDF presentation export pending Phase 11 |
| Phase 9 — Design & Customisation | Light/Dark/Minimal/Engineering themes, templates | Theme Registry Ready | Theme definitions in `src/core/types.ts` |
| Phase 10 — Storage (`.mpages`) | Versioned ZIP archive, atomic save, path-traversal guard, recovery, project merge | **Rust Module + Merge Tested** | Project merge UUID remapping & ZIP structure verified; Rust compile pending Windows toolchain |
| Phase 11 — Import & Export | OPML 2.0 (with warnings), Markdown, CSV, SVG; PDF/DOCX/XLSX adapters | **OPML/MD/CSV Tested** | OPML round-trip + lossy warnings verified in unit tests; PDF/DOCX/XLSX adapters planned |
| Phase 12 — Optional Integrations | Opt-in AI provider interface, web clipper, future sync | Planned | Intentionally decoupled from offline core |
| Phase 13 — Windows Release | NSIS `.exe` & MSI installer, checksums, clean Windows VM verification | **Pending Windows Build Machine** | `tauri.conf.json` & PowerShell build guide ready |
