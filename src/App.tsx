import React, { useMemo, useState } from 'react';
import {
  STRUCTURES,
  addChildTopic,
  addSiblingTopic,
  computeStructureLayout,
  createPage,
  createProject,
  deleteTopicSubtree,
  exportPageToMarkdown,
  exportPageToOpml,
  getPage,
  searchProject,
} from './core/engine.mjs';
import type { MindPagesProject, RibbonTab, StructureType, WorkspaceMode } from './core/types';

const RIBBON_TABS: RibbonTab[] = ['Home', 'Insert', 'Structure', 'Design', 'View', 'Plan', 'Export'];

export function App() {
  const [project, setProject] = useState<MindPagesProject>(() => {
    const p = createProject('MindPages Engineering Notes') as MindPagesProject;
    const page = getPage(p);
    const rootId = page.rootTopicIds[0];
    const c1 = addChildTopic(page, rootId, 'Control Systems', {
      equations: [{ id: 'eq-1', latex: 'G(s) = \\frac{Y(s)}{U(s)}', displayMode: false }],
      task: { status: 'in_progress', priority: 'high', startDate: '2026-12-08', dueDate: '2026-12-15', progress: 45 },
    });
    addChildTopic(page, c1.id, 'Laplace Transforms');
    addChildTopic(page, rootId, 'Project Timeline', {
      task: { status: 'todo', priority: 'medium', startDate: '2026-12-16', dueDate: '2026-12-22', progress: 10 },
    });
    return p;
  });

  const [activeTab, setActiveTab] = useState<RibbonTab>('Home');
  const [mode, setMode] = useState<WorkspaceMode>('canvas');
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(
    () => project.pages[0].rootTopicIds[0]
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [statusBanner, setStatusBanner] = useState('Offline local workspace ready (.mpages)');

  const activePage = getPage(project);
  const selectedTopic = selectedTopicId ? activePage.topics[selectedTopicId] : null;
  const layout = useMemo(() => computeStructureLayout(activePage), [activePage]);
  const searchHits = useMemo(
    () => (searchQuery.trim() ? searchProject(project, { query: searchQuery }) : []),
    [project, searchQuery]
  );

  const mutateProject = (fn: (draft: MindPagesProject) => void, banner?: string) => {
    setProject((prev) => {
      const next = structuredClone(prev);
      fn(next);
      next.updatedAt = new Date().toISOString();
      return next;
    });
    if (banner) setStatusBanner(banner);
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-50 text-slate-900">
      {/* PowerPoint-inspired Top Ribbon */}
      {mode !== 'zen' && (
        <header className="border-b border-slate-200 bg-white">
          <div className="flex items-center justify-between px-4 py-1.5 text-sm">
            <div className="flex items-center gap-4">
              <span className="font-semibold text-blue-700">MindPages</span>
              <nav className="flex gap-1">
                {RIBBON_TABS.map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`rounded px-2.5 py-1 text-xs font-medium ${
                      activeTab === tab ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </nav>
            </div>
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search topics, notes, LaTeX..."
              className="w-64 rounded border border-slate-300 px-2.5 py-1 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 bg-slate-50 px-4 py-2 text-xs">
            {activeTab === 'Home' && (
              <>
                <button
                  onClick={() =>
                    selectedTopicId &&
                    mutateProject((p) => {
                      const created = addChildTopic(getPage(p), selectedTopicId, 'Child Topic');
                      setSelectedTopicId(created.id);
                    }, 'Added child topic')
                  }
                  className="rounded bg-white px-2.5 py-1 shadow-sm ring-1 ring-slate-200 hover:bg-blue-50"
                >
                  + Child Topic (Tab)
                </button>
                <button
                  onClick={() =>
                    selectedTopicId &&
                    mutateProject((p) => {
                      const created = addSiblingTopic(getPage(p), selectedTopicId, 'Sibling Topic');
                      setSelectedTopicId(created.id);
                    }, 'Added sibling topic')
                  }
                  className="rounded bg-white px-2.5 py-1 shadow-sm ring-1 ring-slate-200 hover:bg-blue-50"
                >
                  + Sibling (Enter)
                </button>
                <button
                  onClick={() =>
                    selectedTopicId &&
                    mutateProject((p) => {
                      deleteTopicSubtree(getPage(p), selectedTopicId);
                      setSelectedTopicId(getPage(p).rootTopicIds[0] ?? null);
                    }, 'Deleted topic subtree')
                  }
                  className="rounded bg-white px-2.5 py-1 text-red-600 shadow-sm ring-1 ring-slate-200 hover:bg-red-50"
                >
                  Delete
                </button>
              </>
            )}

            {activeTab === 'Structure' &&
              STRUCTURES.map((st) => (
                <button
                  key={st}
                  onClick={() =>
                    mutateProject((p) => {
                      getPage(p).structure = st as StructureType;
                    }, `Switched layout to ${st}`)
                  }
                  className={`rounded px-2.5 py-1 capitalize ${
                    activePage.structure === st
                      ? 'bg-blue-600 text-white'
                      : 'bg-white ring-1 ring-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {st}
                </button>
              ))}

            {activeTab === 'View' &&
              (['canvas', 'outliner', 'gantt', 'pitch', 'zen'] as WorkspaceMode[]).map((m) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={`rounded px-2.5 py-1 capitalize ${
                    mode === m ? 'bg-blue-600 text-white' : 'bg-white ring-1 ring-slate-200'
                  }`}
                >
                  {m}
                </button>
              ))}

            {activeTab === 'Export' && (
              <>
                <button
                  onClick={() => {
                    const { warnings } = exportPageToOpml(activePage);
                    setStatusBanner(
                      warnings.length ? `OPML exported (${warnings.length} warnings)` : 'OPML 2.0 ready'
                    );
                  }}
                  className="rounded bg-white px-2.5 py-1 shadow-sm ring-1 ring-slate-200"
                >
                  Export OPML 2.0
                </button>
                <button
                  onClick={() => {
                    exportPageToMarkdown(activePage);
                    setStatusBanner('Markdown outline generated');
                  }}
                  className="rounded bg-white px-2.5 py-1 shadow-sm ring-1 ring-slate-200"
                >
                  Export Markdown
                </button>
              </>
            )}
          </div>
        </header>
      )}

      {/* Main 3-Pane Workspace */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Page Sidebar */}
        {mode !== 'zen' && (
          <aside className="w-56 border-r border-slate-200 bg-white p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Pages</span>
              <button
                onClick={() =>
                  mutateProject((p) => {
                    const np = createPage(`Page ${p.pages.length + 1}`, 'mindmap', 'New Page');
                    p.pages.push(np);
                    p.activePageId = np.id;
                    setSelectedTopicId(np.rootTopicIds[0]);
                  }, 'Created new page')
                }
                className="rounded bg-blue-600 px-2 py-0.5 text-xs text-white"
              >
                + Page
              </button>
            </div>
            <div className="space-y-1">
              {project.pages.map((p) => (
                <button
                  key={p.id}
                  onClick={() =>
                    mutateProject((draft) => {
                      draft.activePageId = p.id;
                      setSelectedTopicId(p.rootTopicIds[0] ?? null);
                    })
                  }
                  className={`block w-full rounded px-2.5 py-2 text-left text-xs ${
                    p.id === project.activePageId
                      ? 'bg-blue-50 font-medium text-blue-700 ring-1 ring-blue-200'
                      : 'hover:bg-slate-100'
                  }`}
                >
                  <div>{p.name}</div>
                  <div className="text-[10px] capitalize text-slate-400">{p.structure}</div>
                </button>
              ))}
            </div>
          </aside>
        )}

        {/* Central Workspace */}
        <main className="relative flex-1 overflow-auto bg-slate-100 p-6">
          {mode === 'zen' && (
            <button
              onClick={() => setMode('canvas')}
              className="fixed right-4 top-4 rounded bg-slate-900 px-3 py-1 text-xs text-white"
            >
              Exit Zen Mode
            </button>
          )}

          {mode === 'canvas' || mode === 'zen' || mode === 'pitch' ? (
            <svg className="h-full w-full min-h-[560px]" viewBox="-450 -300 1100 680">
              {Object.values(activePage.topics).map((topic) => {
                if (!topic.parentId) return null;
                const a = layout.get(topic.parentId);
                const b = layout.get(topic.id);
                if (!a || !b) return null;
                return (
                  <path
                    key={`edge-${topic.id}`}
                    d={`M ${a.x + a.width / 2} ${a.y + a.height / 2} C ${(a.x + b.x) / 2 + 90} ${a.y + a.height / 2}, ${(a.x + b.x) / 2 + 90} ${b.y + b.height / 2}, ${b.x + b.width / 2} ${b.y + b.height / 2}`}
                    fill="none"
                    stroke="#64748b"
                    strokeWidth={2}
                  />
                );
              })}
              {Array.from(layout.values()).map((pos) => {
                const topic = activePage.topics[pos.id];
                if (!topic) return null;
                const selected = topic.id === selectedTopicId;
                return (
                  <g
                    key={topic.id}
                    transform={`translate(${pos.x}, ${pos.y})`}
                    onClick={() => setSelectedTopicId(topic.id)}
                    style={{ cursor: 'pointer' }}
                  >
                    <rect
                      width={pos.width}
                      height={pos.height}
                      rx={10}
                      fill={selected ? '#dbeafe' : '#ffffff'}
                      stroke={selected ? '#2563eb' : '#cbd5e1'}
                      strokeWidth={selected ? 2.5 : 1.5}
                    />
                    <text x={12} y={26} fontSize={13} fill="#0f172a">
                      {topic.title.slice(0, 22)}
                    </text>
                  </g>
                );
              })}
            </svg>
          ) : mode === 'outliner' ? (
            <div className="mx-auto max-w-2xl rounded bg-white p-6 shadow-sm">
              <h2 className="mb-4 text-sm font-semibold text-slate-700">Outliner — {activePage.name}</h2>
              {Object.values(activePage.topics).map((t) => (
                <div
                  key={t.id}
                  onClick={() => setSelectedTopicId(t.id)}
                  className={`cursor-pointer rounded px-2 py-1 text-sm ${
                    t.id === selectedTopicId ? 'bg-blue-50 font-medium text-blue-700' : ''
                  }`}
                >
                  • {t.title}
                </div>
              ))}
            </div>
          ) : (
            <div className="mx-auto max-w-3xl rounded bg-white p-6 shadow-sm">
              <h2 className="mb-4 text-sm font-semibold text-slate-700">Gantt Tasks — {activePage.name}</h2>
              {Object.values(activePage.topics)
                .filter((t) => t.task)
                .map((t) => (
                  <div key={t.id} className="mb-2 flex items-center justify-between border-b pb-2 text-xs">
                    <span className="font-medium">{t.title}</span>
                    <span>
                      {t.task?.startDate} → {t.task?.dueDate} ({t.task?.progress ?? 0}%)
                    </span>
                  </div>
                ))}
            </div>
          )}
        </main>

        {/* Right Contextual Inspector */}
        {mode !== 'zen' && (
          <aside className="w-72 border-l border-slate-200 bg-white p-4 text-xs">
            <h3 className="mb-3 font-semibold uppercase tracking-wide text-slate-500">Inspector</h3>
            {selectedTopic ? (
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-slate-500">Topic Title</label>
                  <input
                    value={selectedTopic.title}
                    onChange={(e) =>
                      mutateProject((p) => {
                        getPage(p).topics[selectedTopic.id].title = e.target.value;
                      })
                    }
                    className="w-full rounded border border-slate-300 px-2 py-1"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-500">Notes</label>
                  <textarea
                    rows={4}
                    value={selectedTopic.notes || ''}
                    onChange={(e) =>
                      mutateProject((p) => {
                        getPage(p).topics[selectedTopic.id].notes = e.target.value;
                      })
                    }
                    className="w-full rounded border border-slate-300 px-2 py-1"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-500">LaTeX Equations ({selectedTopic.equations.length})</label>
                  {selectedTopic.equations.map((eq) => (
                    <code key={eq.id} className="block rounded bg-slate-100 p-1.5 font-mono text-[11px]">
                      {eq.latex}
                    </code>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-slate-400">Select a topic to inspect properties.</p>
            )}

            {searchHits.length > 0 && (
              <div className="mt-6 border-t pt-3">
                <div className="mb-1 font-semibold text-slate-600">Search Hits ({searchHits.length})</div>
                {searchHits.map((h) => (
                  <div key={h.topicId} className="truncate py-0.5 text-blue-600">
                    {h.pageName}: {h.title}
                  </div>
                ))}
              </div>
            )}
          </aside>
        )}
      </div>

      <footer className="flex items-center justify-between border-t border-slate-200 bg-white px-4 py-1 text-[11px] text-slate-500">
        <span>{statusBanner}</span>
        <span>Structure: {activePage.structure} · Mode: {mode}</span>
      </footer>
    </div>
  );
}

export default App;
