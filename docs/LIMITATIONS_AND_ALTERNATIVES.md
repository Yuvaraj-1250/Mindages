# Technical Barriers, Limitations & Alternatives

Per Section 26 (Technical Barrier and Alternative Policy), every technical barrier and chosen mitigation is documented explicitly below.

## 1. Windows `.exe` Compilation & Clean-VM Verification (Environment Barrier)

- **Barrier:** This build session ran inside an offline Linux (`x86_64`) sandbox without Windows 10/11, Visual Studio C++ Build Tools, Rust/Cargo, WebView2 Runtime, or NSIS.
- **Impact:** The Windows `.exe` / `.msi` installer cannot be compiled, signed, installed, or executed inside this sandbox.
- **Mitigation:** Produced the complete Tauri 2 + Rust + React + TypeScript project scaffold with configured `tauri.conf.json` (NSIS + MSI + `.mpages` file association), atomic Rust `.mpages` storage module, verified pure-JS/TS core engine + automated test suite (`node --test`), and exact PowerShell build instructions in `docs/WINDOWS_BUILD_GUIDE.md`.

## 2. Complex Multi-Structure Layouts

- **Barrier:** No single open-source graph library natively lays out Mind Map, Logic Chart, Brace Map, Org Chart, Tree Chart, Timeline, Fishbone, Tree Table, Matrix, and Grid simultaneously.
- **Alternative Selected:** Implemented a unified `StructureLayoutRegistry` in `src/core/engine.mjs` that maps the single shared `TopicNode` tree onto dedicated deterministic layout algorithms for all 10 structures without duplicating or mutating semantic hierarchy.

## 3. Engineering Equations inside Rich Text & PDF Export

- **Barrier:** Standard HTML rich-text editors treat math as opaque text or rasterized images.
- **Alternative Selected:** Store canonical LaTeX source on both inline rich-text equation nodes and floating `EquationObject` items, render via KaTeX in the UI (with optional MathJax fallback for niche packages), and preserve vector paths during SVG/PDF export.

## 4. High-Volume Maps (1,000+ Topics)

- **Barrier:** Rendering thousands of heavy React/Tiptap DOM editors simultaneously degrades pan/zoom frame rates.
- **Alternative Selected:** Render non-editing nodes via lightweight SVG/Canvas geometry and mount the full Tiptap editor lazily only on the actively edited topic.

## 5. OPML Lossy Conversion

- **Barrier:** OPML 2.0 only represents hierarchical outline titles, notes, and basic attributes—it cannot encode LaTeX equations, zones, boundaries, Gantt dependencies, or floating objects.
- **Alternative Selected:** `exportToOpml()` generates valid OPML 2.0 XML and returns an explicit `warnings[]` array listing every non-representable feature so the UI can warn the user prior to export.
