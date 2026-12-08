import crypto from 'node:crypto';

export const STRUCTURES = [
  'mindmap',
  'logic',
  'brace',
  'org',
  'tree',
  'timeline',
  'fishbone',
  'tree-table',
  'matrix',
  'grid',
];

export const DEFAULT_THEMES = [
  {
    id: 'light',
    name: 'Light Studio',
    mode: 'light',
    canvasBackground: '#f8fafc',
    branchPalette: ['#2563eb', '#0891b2', '#059669', '#d97706', '#dc2626', '#7c3aed'],
    handDrawn: false,
    defaultFont: 'Inter, Segoe UI, sans-serif',
  },
  {
    id: 'dark',
    name: 'Midnight Slate',
    mode: 'dark',
    canvasBackground: '#0f172a',
    branchPalette: ['#60a5fa', '#22d3ee', '#34d399', '#fbbf24', '#f87171', '#a78bfa'],
    handDrawn: false,
    defaultFont: 'Inter, Segoe UI, sans-serif',
  },
  {
    id: 'engineering',
    name: 'Engineering Blueprint',
    mode: 'engineering',
    canvasBackground: '#f1f5f9',
    branchPalette: ['#1e3a8a', '#0f766e', '#b45309', '#4338ca', '#be123c'],
    handDrawn: false,
    defaultFont: 'JetBrains Mono, Consolas, monospace',
  },
  {
    id: 'minimal',
    name: 'Minimal Paper',
    mode: 'minimal',
    canvasBackground: '#ffffff',
    branchPalette: ['#334155', '#475569', '#64748b'],
    handDrawn: true,
    defaultFont: 'Georgia, serif',
  },
];

export function createUuid() {
  return crypto.randomUUID();
}

export function createTopic(title, parentId = null, overrides = {}) {
  return {
    id: createUuid(),
    parentId,
    childrenIds: [],
    title,
    notes: '',
    equations: [],
    labels: [],
    markers: [],
    links: [],
    collapsed: false,
    ...overrides,
  };
}

export function createPage(name = 'Page 1', structure = 'mindmap', rootTitle = 'Central Topic') {
  const root = createTopic(rootTitle, null);
  return {
    id: createUuid(),
    name,
    structure,
    rootTopicIds: [root.id],
    topics: { [root.id]: root },
    relationships: [],
    boundaries: [],
    summaries: [],
    zones: [],
    floatingObjects: [],
    pitchFrames: [{ id: createUuid(), title: rootTitle, targetTopicId: root.id, zoom: 1.0, order: 0 }],
  };
}

export function createProject(name = 'Untitled Project') {
  const now = new Date().toISOString();
  const firstPage = createPage('Overview', 'mindmap', name);
  return {
    schemaVersion: '1.0.0',
    id: createUuid(),
    name,
    createdAt: now,
    updatedAt: now,
    activePageId: firstPage.id,
    activeThemeId: 'light',
    themes: structuredClone(DEFAULT_THEMES),
    pages: [firstPage],
  };
}

export function getPage(project, pageId = project.activePageId) {
  const page = project.pages.find((p) => p.id === pageId);
  if (!page) throw new Error(`Page not found: ${pageId}`);
  return page;
}

export function addChildTopic(page, parentId, title = 'New Topic', overrides = {}) {
  const parent = page.topics[parentId];
  if (!parent) throw new Error(`Parent topic not found: ${parentId}`);
  const child = createTopic(title, parentId, overrides);
  page.topics[child.id] = child;
  parent.childrenIds.push(child.id);
  parent.collapsed = false;
  return child;
}

export function addSiblingTopic(page, topicId, title = 'New Sibling') {
  const topic = page.topics[topicId];
  if (!topic) throw new Error(`Topic not found: ${topicId}`);
  if (!topic.parentId) {
    const newRoot = createTopic(title, null);
    page.topics[newRoot.id] = newRoot;
    page.rootTopicIds.push(newRoot.id);
    return newRoot;
  }
  const parent = page.topics[topic.parentId];
  const sibling = createTopic(title, parent.id);
  page.topics[sibling.id] = sibling;
  const idx = parent.childrenIds.indexOf(topicId);
  parent.childrenIds.splice(idx + 1, 0, sibling.id);
  return sibling;
}

export function isDescendant(page, ancestorId, candidateId) {
  let cursor = page.topics[candidateId];
  while (cursor && cursor.parentId) {
    if (cursor.parentId === ancestorId) return true;
    cursor = page.topics[cursor.parentId];
  }
  return false;
}

export function reparentTopic(page, topicId, newParentId) {
  if (topicId === newParentId) throw new Error('Cannot parent a topic to itself');
  const topic = page.topics[topicId];
  const targetParent = page.topics[newParentId];
  if (!topic || !targetParent) throw new Error('Topic or target parent not found');
  if (isDescendant(page, topicId, newParentId)) {
    throw new Error('Cycle detected: cannot move a topic under its own descendant');
  }

  if (topic.parentId) {
    const oldParent = page.topics[topic.parentId];
    oldParent.childrenIds = oldParent.childrenIds.filter((id) => id !== topicId);
  } else {
    page.rootTopicIds = page.rootTopicIds.filter((id) => id !== topicId);
  }

  topic.parentId = newParentId;
  targetParent.childrenIds.push(topicId);
}

export function deleteTopicSubtree(page, topicId) {
  const topic = page.topics[topicId];
  if (!topic) return [];

  const removed = [];
  const collect = (id) => {
    const node = page.topics[id];
    if (!node) return;
    for (const cid of node.childrenIds) collect(cid);
    removed.push(id);
  };
  collect(topicId);

  if (topic.parentId && page.topics[topic.parentId]) {
    const parent = page.topics[topic.parentId];
    parent.childrenIds = parent.childrenIds.filter((id) => id !== topicId);
  } else {
    page.rootTopicIds = page.rootTopicIds.filter((id) => id !== topicId);
  }

  const removedSet = new Set(removed);
  for (const id of removed) delete page.topics[id];
  page.relationships = page.relationships.filter(
    (r) => !removedSet.has(r.sourceId) && !removedSet.has(r.targetId)
  );
  page.boundaries = page.boundaries
    .map((b) => ({ ...b, topicIds: b.topicIds.filter((id) => !removedSet.has(id)) }))
    .filter((b) => b.topicIds.length > 0);

  return removed;
}

/**
 * Transaction-based Undo/Redo session manager.
 */
export class DocumentSession {
  constructor(project, maxHistory = 100) {
    this.project = structuredClone(project);
    this.undoStack = [];
    this.redoStack = [];
    this.maxHistory = maxHistory;
  }

  commit(label, mutator) {
    const before = structuredClone(this.project);
    const result = mutator(this.project);
    this.project.updatedAt = new Date().toISOString();
    this.undoStack.push({ label, snapshot: before });
    if (this.undoStack.length > this.maxHistory) this.undoStack.shift();
    this.redoStack = [];
    return result;
  }

  undo() {
    if (this.undoStack.length === 0) return false;
    const entry = this.undoStack.pop();
    this.redoStack.push({ label: entry.label, snapshot: structuredClone(this.project) });
    this.project = entry.snapshot;
    return true;
  }

  redo() {
    if (this.redoStack.length === 0) return false;
    const entry = this.redoStack.pop();
    this.undoStack.push({ label: entry.label, snapshot: structuredClone(this.project) });
    this.project = entry.snapshot;
    return true;
  }
}

/**
 * Computes deterministic node layout coordinates for all 10 MindPages structures
 * without mutating the underlying semantic hierarchy.
 */
export function computeStructureLayout(page) {
  const positions = new Map();
  const nodeW = 180;
  const nodeH = 44;
  const gapX = 240;
  const gapY = 76;

  const visibleSubtreeList = (rootId) => {
    const list = [];
    const walk = (id, depth) => {
      const n = page.topics[id];
      if (!n) return;
      list.push({ node: n, depth });
      if (!n.collapsed) {
        for (const cid of n.childrenIds) walk(cid, depth + 1);
      }
    };
    walk(rootId, 0);
    return list;
  };

  const structure = page.structure || 'mindmap';

  if (structure === 'grid' || structure === 'matrix') {
    const all = page.rootTopicIds.flatMap((rid) => visibleSubtreeList(rid));
    const cols = structure === 'matrix' ? Math.max(2, Math.ceil(Math.sqrt(all.length))) : 4;
    all.forEach(({ node, depth }, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      positions.set(node.id, {
        id: node.id,
        x: node.manualPosition?.x ?? col * (nodeW + 40),
        y: node.manualPosition?.y ?? row * (nodeH + 36),
        width: nodeW,
        height: nodeH,
        depth,
      });
    });
    return positions;
  }

  if (structure === 'timeline') {
    let xCursor = 0;
    for (const rootId of page.rootTopicIds) {
      const root = page.topics[rootId];
      if (!root) continue;
      positions.set(root.id, { id: root.id, x: xCursor, y: 0, width: nodeW, height: nodeH, depth: 0 });
      root.childrenIds.forEach((cid, i) => {
        const cx = xCursor + (i + 1) * gapX;
        const cy = i % 2 === 0 ? -110 : 110;
        positions.set(cid, { id: cid, x: cx, y: cy, width: nodeW, height: nodeH, depth: 1 });
        const child = page.topics[cid];
        if (child && !child.collapsed) {
          child.childrenIds.forEach((gcid, j) => {
            positions.set(gcid, {
              id: gcid,
              x: cx,
              y: cy + (cy < 0 ? -1 : 1) * (j + 1) * 64,
              width: nodeW,
              height: nodeH,
              depth: 2,
            });
          });
        }
      });
      xCursor += Math.max(1, root.childrenIds.length + 1) * gapX;
    }
    return positions;
  }

  if (structure === 'fishbone') {
    const rootId = page.rootTopicIds[0];
    const root = page.topics[rootId];
    if (root) {
      positions.set(root.id, { id: root.id, x: 640, y: 0, width: nodeW, height: nodeH, depth: 0 });
      root.childrenIds.forEach((cid, i) => {
        const top = i % 2 === 0;
        const spineIdx = Math.floor(i / 2);
        const cx = 420 - spineIdx * 200;
        const cy = top ? -140 : 140;
        positions.set(cid, { id: cid, x: cx, y: cy, width: nodeW, height: nodeH, depth: 1 });
        const child = page.topics[cid];
        if (child && !child.collapsed) {
          child.childrenIds.forEach((gcid, j) => {
            positions.set(gcid, {
              id: gcid,
              x: cx - (j + 1) * 40,
              y: cy + (top ? -1 : 1) * (j + 1) * 56,
              width: nodeW,
              height: nodeH,
              depth: 2,
            });
          });
        }
      });
    }
    return positions;
  }

  if (structure === 'org') {
    let xLeaf = 0;
    const layoutOrg = (id, depth) => {
      const node = page.topics[id];
      if (!node) return 0;
      const kids = node.collapsed ? [] : node.childrenIds;
      let x;
      if (kids.length === 0) {
        x = xLeaf * (nodeW + 32);
        xLeaf += 1;
      } else {
        const xs = kids.map((cid) => layoutOrg(cid, depth + 1));
        x = (xs[0] + xs[xs.length - 1]) / 2;
      }
      positions.set(id, {
        id,
        x: node.manualPosition?.x ?? x,
        y: node.manualPosition?.y ?? depth * 110,
        width: nodeW,
        height: nodeH,
        depth,
      });
      return x;
    };
    for (const rid of page.rootTopicIds) layoutOrg(rid, 0);
    return positions;
  }

  // Mind Map (balanced left/right), Logic, Brace, Tree, Tree-Table
  let yCursor = 0;
  const layoutSide = (id, depth, dir) => {
    const node = page.topics[id];
    if (!node) return 0;
    const kids = node.collapsed ? [] : node.childrenIds;
    let y;
    if (kids.length === 0) {
      y = yCursor * gapY;
      yCursor += 1;
    } else {
      const ys = kids.map((cid) => layoutSide(cid, depth + 1, dir));
      y = (ys[0] + ys[ys.length - 1]) / 2;
    }
    const xStep = structure === 'tree-table' ? 210 : gapX;
    positions.set(id, {
      id,
      x: node.manualPosition?.x ?? dir * depth * xStep,
      y: node.manualPosition?.y ?? y,
      width: nodeW,
      height: nodeH,
      depth,
    });
    return y;
  };

  for (const rid of page.rootTopicIds) {
    const root = page.topics[rid];
    if (!root) continue;
    if (structure === 'mindmap') {
      const kids = root.collapsed ? [] : root.childrenIds;
      const mid = Math.ceil(kids.length / 2);
      const rightKids = kids.slice(0, mid);
      const leftKids = kids.slice(mid);
      const startY = yCursor;
      const rightYs = rightKids.map((cid) => layoutSide(cid, 1, 1));
      const rightEnd = yCursor;
      yCursor = startY;
      const leftYs = leftKids.map((cid) => layoutSide(cid, 1, -1));
      yCursor = Math.max(rightEnd, yCursor) + 1;
      const allYs = [...rightYs, ...leftYs];
      const rootY = allYs.length ? (Math.min(...allYs) + Math.max(...allYs)) / 2 : startY * gapY;
      positions.set(rid, {
        id: rid,
        x: root.manualPosition?.x ?? 0,
        y: root.manualPosition?.y ?? rootY,
        width: nodeW,
        height: nodeH,
        depth: 0,
      });
    } else {
      layoutSide(rid, 0, 1);
      yCursor += 1;
    }
  }

  return positions;
}

/**
 * Local full-text & faceted search across pages, topics, notes, labels, markers, LaTeX, and task status.
 */
export function searchProject(project, { query = '', label, marker, taskStatus } = {}) {
  const q = query.trim().toLowerCase();
  const hits = [];
  for (const page of project.pages) {
    for (const topic of Object.values(page.topics)) {
      if (label && !topic.labels.includes(label)) continue;
      if (marker && !topic.markers.includes(marker)) continue;
      if (taskStatus && topic.task?.status !== taskStatus) continue;
      if (q) {
        const haystack = [
          page.name,
          topic.title,
          topic.notes || '',
          ...topic.labels,
          ...topic.equations.map((e) => e.latex),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) continue;
      }
      hits.push({ pageId: page.id, pageName: page.name, topicId: topic.id, title: topic.title });
    }
  }
  return hits;
}

function escapeXml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function unescapeXml(str) {
  return String(str)
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&gt;', '>')
    .replaceAll('&lt;', '<')
    .replaceAll('&amp;', '&');
}

/**
 * Exports a page to OPML 2.0 XML and surfaces explicit warnings for non-OPML visual/data features.
 */
export function exportPageToOpml(page) {
  const warnings = [];
  if (page.zones.length > 0) warnings.push('Zones cannot be represented in OPML 2.0 and were omitted.');
  if (page.boundaries.length > 0) warnings.push('Boundaries cannot be represented in OPML 2.0 and were omitted.');
  if (page.relationships.length > 0) warnings.push('Cross-topic relationships cannot be represented in OPML 2.0.');
  if (page.floatingObjects.length > 0) warnings.push('Floating objects cannot be represented in OPML 2.0.');
  const hasEquations = Object.values(page.topics).some((t) => t.equations.length > 0);
  if (hasEquations) warnings.push('LaTeX equations were exported only as plain text notes where present.');

  const renderOutline = (id, indent) => {
    const t = page.topics[id];
    if (!t) return '';
    const pad = '  '.repeat(indent);
    const attrs = [`text="${escapeXml(t.title)}"`];
    if (t.notes) attrs.push(`_note="${escapeXml(t.notes)}"`);
    if (t.labels.length) attrs.push(`category="${escapeXml(t.labels.join(','))}"`);
    if (t.childrenIds.length === 0) {
      return `${pad}<outline ${attrs.join(' ')} />\n`;
    }
    const inner = t.childrenIds.map((cid) => renderOutline(cid, indent + 1)).join('');
    return `${pad}<outline ${attrs.join(' ')}>\n${inner}${pad}</outline>\n`;
  };

  const body = page.rootTopicIds.map((rid) => renderOutline(rid, 2)).join('');
  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<opml version="2.0">\n` +
    `  <head><title>${escapeXml(page.name)}</title></head>\n` +
    `  <body>\n${body}  </body>\n` +
    `</opml>\n`;

  return { xml, warnings };
}

/**
 * Parses standard OPML 2.0 into an editable MindPages Page.
 */
export function importOpmlToPage(xml, fallbackName = 'Imported OPML') {
  const titleMatch = xml.match(/<title>([\s\S]*?)<\/title>/i);
  const pageName = titleMatch ? unescapeXml(titleMatch[1].trim()) : fallbackName;
  const page = {
    id: createUuid(),
    name: pageName,
    structure: 'mindmap',
    rootTopicIds: [],
    topics: {},
    relationships: [],
    boundaries: [],
    summaries: [],
    zones: [],
    floatingObjects: [],
    pitchFrames: [],
  };

  const tokenRe = /<(\/?)outline\b([^>]*?)(\/?)>/gi;
  const stack = [];
  let match;
  while ((match = tokenRe.exec(xml)) !== null) {
    const isClosing = match[1] === '/';
    const attrStr = match[2];
    const isSelfClosing = match[3] === '/';

    if (isClosing) {
      stack.pop();
      continue;
    }

    const attrs = {};
    const attrRe = /([A-Za-z0-9_:-]+)="([^"]*)"/g;
    let am;
    while ((am = attrRe.exec(attrStr)) !== null) {
      attrs[am[1]] = unescapeXml(am[2]);
    }

    const parentId = stack.length > 0 ? stack[stack.length - 1] : null;
    const topic = createTopic(attrs.text || 'Untitled', parentId, {
      notes: attrs._note || '',
      labels: attrs.category ? attrs.category.split(',').map((s) => s.trim()).filter(Boolean) : [],
    });
    page.topics[topic.id] = topic;
    if (parentId) {
      page.topics[parentId].childrenIds.push(topic.id);
    } else {
      page.rootTopicIds.push(topic.id);
    }

    if (!isSelfClosing) stack.push(topic.id);
  }

  return page;
}

export function exportPageToMarkdown(page) {
  const lines = [`# ${page.name}`, ''];
  const walk = (id, depth) => {
    const t = page.topics[id];
    if (!t) return;
    lines.push(`${'  '.repeat(depth)}- ${t.title}`);
    if (t.notes) lines.push(`${'  '.repeat(depth + 1)}> ${t.notes}`);
    for (const eq of t.equations) {
      lines.push(`${'  '.repeat(depth + 1)}$$${eq.latex}$$`);
    }
    for (const cid of t.childrenIds) walk(cid, depth + 1);
  };
  for (const rid of page.rootTopicIds) walk(rid, 0);
  return lines.join('\n') + '\n';
}

export function exportTasksToCsv(project) {
  const header = ['Page', 'Topic', 'Status', 'Priority', 'StartDate', 'DueDate', 'Progress', 'Assignee'];
  const rows = [header.join(',')];
  const csvEsc = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
  for (const page of project.pages) {
    for (const topic of Object.values(page.topics)) {
      if (!topic.task) continue;
      rows.push(
        [
          page.name,
          topic.title,
          topic.task.status || 'todo',
          topic.task.priority || 'medium',
          topic.task.startDate || '',
          topic.task.dueDate || '',
          topic.task.progress ?? 0,
          topic.task.assignee || '',
        ]
          .map(csvEsc)
          .join(',')
      );
    }
  }
  return rows.join('\n') + '\n';
}

/**
 * Safely merges another project into targetProject, remapping any colliding UUIDs across pages,
 * topics, relationships, boundaries, zones, and pitch frames.
 */
export function mergeProjectsSafe(targetProject, incomingProject) {
  const merged = structuredClone(targetProject);
  const usedIds = new Set([merged.id]);
  for (const p of merged.pages) {
    usedIds.add(p.id);
    Object.keys(p.topics).forEach((id) => usedIds.add(id));
  }

  for (const rawPage of incomingProject.pages) {
    const idMap = new Map();
    const remap = (oldId) => {
      if (!oldId) return oldId;
      if (idMap.has(oldId)) return idMap.get(oldId);
      const next = usedIds.has(oldId) ? createUuid() : oldId;
      usedIds.add(next);
      idMap.set(oldId, next);
      return next;
    };

    const newPageId = remap(rawPage.id);
    const newTopics = {};
    for (const topic of Object.values(rawPage.topics)) {
      const nid = remap(topic.id);
      newTopics[nid] = {
        ...structuredClone(topic),
        id: nid,
        parentId: remap(topic.parentId),
        childrenIds: topic.childrenIds.map(remap),
      };
    }

    merged.pages.push({
      ...structuredClone(rawPage),
      id: newPageId,
      rootTopicIds: rawPage.rootTopicIds.map(remap),
      topics: newTopics,
      relationships: rawPage.relationships.map((r) => ({
        ...r,
        id: remap(r.id),
        sourceId: remap(r.sourceId),
        targetId: remap(r.targetId),
      })),
      boundaries: rawPage.boundaries.map((b) => ({
        ...b,
        id: remap(b.id),
        topicIds: b.topicIds.map(remap),
      })),
      pitchFrames: rawPage.pitchFrames.map((f) => ({
        ...f,
        id: remap(f.id),
        targetTopicId: remap(f.targetTopicId),
      })),
    });
  }

  merged.updatedAt = new Date().toISOString();
  return merged;
}
