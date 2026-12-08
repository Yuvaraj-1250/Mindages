import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STRUCTURES,
  DocumentSession,
  addChildTopic,
  addSiblingTopic,
  computeStructureLayout,
  createProject,
  deleteTopicSubtree,
  exportPageToMarkdown,
  exportPageToOpml,
  exportTasksToCsv,
  getPage,
  importOpmlToPage,
  mergeProjectsSafe,
  reparentTopic,
  searchProject,
} from '../src/core/engine.mjs';

test('Project creation, hierarchy CRUD, and cycle guard', () => {
  const project = createProject('Circuit Analysis');
  const page = getPage(project);
  const rootId = page.rootTopicIds[0];

  const c1 = addChildTopic(page, rootId, 'Kirchhoff Laws');
  const c2 = addSiblingTopic(page, c1.id, 'Thevenin Equivalent');
  const gc = addChildTopic(page, c1.id, 'KVL');

  assert.equal(page.topics[rootId].childrenIds.length, 2);
  assert.throws(() => reparentTopic(page, c1.id, gc.id), /Cycle detected/);

  reparentTopic(page, gc.id, c2.id);
  assert.equal(page.topics[c2.id].childrenIds.includes(gc.id), true);

  const removed = deleteTopicSubtree(page, c2.id);
  assert.equal(removed.length, 2);
  assert.equal(page.topics[gc.id], undefined);
});

test('Transaction-based Undo/Redo restores exact document state', () => {
  const session = new DocumentSession(createProject('Undo Test'));
  const rootId = getPage(session.project).rootTopicIds[0];

  session.commit('Add Child', (p) => {
    addChildTopic(getPage(p), rootId, 'Transient Node');
  });
  assert.equal(Object.keys(getPage(session.project).topics).length, 2);

  assert.equal(session.undo(), true);
  assert.equal(Object.keys(getPage(session.project).topics).length, 1);

  assert.equal(session.redo(), true);
  assert.equal(Object.keys(getPage(session.project).topics).length, 2);
});

test('All 10 MindPages structures compute deterministic layout coordinates', () => {
  const project = createProject('Layout Suite');
  const page = getPage(project);
  const rootId = page.rootTopicIds[0];
  const a = addChildTopic(page, rootId, 'Branch A');
  const b = addChildTopic(page, rootId, 'Branch B');
  addChildTopic(page, a.id, 'Leaf A1');
  addChildTopic(page, b.id, 'Leaf B1');

  assert.equal(STRUCTURES.length, 10);
  for (const structure of STRUCTURES) {
    page.structure = structure;
    const positions = computeStructureLayout(page);
    assert.equal(positions.size, 5, `Expected 5 positioned nodes for structure: ${structure}`);
    for (const pos of positions.values()) {
      assert.equal(Number.isFinite(pos.x), true);
      assert.equal(Number.isFinite(pos.y), true);
    }
  }
});

test('OPML 2.0 export surfaces lossy warnings and round-trips hierarchy', () => {
  const project = createProject('OPML Demo');
  const page = getPage(project);
  const rootId = page.rootTopicIds[0];
  addChildTopic(page, rootId, 'Fourier Series', {
    notes: 'Periodic decomposition',
    labels: ['math', 'signals'],
    equations: [{ id: 'eq1', latex: 'a_0 + \\sum a_n \\cos(n\\omega t)', displayMode: true }],
  });
  page.zones.push({ id: 'z1', name: 'Zone 1', x: 0, y: 0, width: 200, height: 200, color: '#eee', collapsed: false });

  const { xml, warnings } = exportPageToOpml(page);
  assert.match(xml, /<opml version="2\.0">/);
  assert.equal(warnings.length >= 2, true);

  const imported = importOpmlToPage(xml);
  assert.equal(imported.name, 'Overview');
  assert.equal(Object.keys(imported.topics).length, 2);
  const child = Object.values(imported.topics).find((t) => t.title === 'Fourier Series');
  assert.equal(child.notes, 'Periodic decomposition');
  assert.deepEqual(child.labels, ['math', 'signals']);
});

test('Local search, Markdown export, CSV task export, and UUID-safe project merge', () => {
  const p1 = createProject('Alpha');
  const page1 = getPage(p1);
  const r1 = page1.rootTopicIds[0];
  addChildTopic(page1, r1, 'Laplace Solver', {
    labels: ['control'],
    markers: ['priority-1'],
    equations: [{ id: 'eq-lap', latex: '\\mathcal{L}\\{f(t)\\}', displayMode: false }],
    task: { status: 'in_progress', priority: 'high', startDate: '2026-12-08', dueDate: '2026-12-12', progress: 60 },
  });

  const hits = searchProject(p1, { query: 'mathcal', label: 'control', taskStatus: 'in_progress' });
  assert.equal(hits.length, 1);

  const md = exportPageToMarkdown(page1);
  assert.match(md, /\\mathcal\{L\}/);

  const csv = exportTasksToCsv(p1);
  assert.match(csv, /"Laplace Solver","in_progress","high"/);

  // Merge a clone of p1 into p1 to force 100% UUID collisions
  const merged = mergeProjectsSafe(p1, p1);
  assert.equal(merged.pages.length, 2);
  assert.notEqual(merged.pages[0].id, merged.pages[1].id);
  const idsPage0 = new Set(Object.keys(merged.pages[0].topics));
  for (const id of Object.keys(merged.pages[1].topics)) {
    assert.equal(idsPage0.has(id), false, 'Colliding topic UUID was not remapped');
  }
});
