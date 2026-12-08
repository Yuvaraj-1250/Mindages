export type UUID = string;

export type StructureType =
  | 'mindmap'
  | 'logic'
  | 'brace'
  | 'org'
  | 'tree'
  | 'timeline'
  | 'fishbone'
  | 'tree-table'
  | 'matrix'
  | 'grid';

export type WorkspaceMode = 'canvas' | 'outliner' | 'gantt' | 'pitch' | 'zen';

export type RibbonTab =
  | 'Home'
  | 'Insert'
  | 'Structure'
  | 'Design'
  | 'View'
  | 'Plan'
  | 'Export';

export interface RichTextDoc {
  type: 'doc';
  content: Array<Record<string, unknown>>;
}

export interface EquationData {
  id: UUID;
  latex: string;
  displayMode: boolean;
}

export interface TaskMeta {
  startDate?: string; // YYYY-MM-DD
  dueDate?: string;   // YYYY-MM-DD
  durationDays?: number;
  priority?: 'low' | 'medium' | 'high' | 'critical';
  progress?: number;  // 0..100
  status?: 'todo' | 'in_progress' | 'blocked' | 'done';
  assignee?: string;
  milestone?: boolean;
  dependencies?: UUID[];
}

export interface TopicLink {
  kind: 'url' | 'email' | 'file' | 'folder' | 'page' | 'topic';
  target: string;
  label?: string;
}

export interface TopicNode {
  id: UUID;
  parentId: UUID | null;
  childrenIds: UUID[];
  title: string;
  richText?: RichTextDoc;
  notes?: string;
  equations: EquationData[];
  labels: string[];
  markers: string[];
  links: TopicLink[];
  collapsed: boolean;
  zoneId?: UUID;
  task?: TaskMeta;
  manualPosition?: { x: number; y: number };
  style?: {
    fill?: string;
    stroke?: string;
    textColor?: string;
    fontFamily?: string;
    fontSize?: number;
    shape?: 'rounded' | 'rect' | 'ellipse' | 'diamond' | 'underline';
  };
}

export interface Relationship {
  id: UUID;
  sourceId: UUID;
  targetId: UUID;
  label?: string;
  style: 'curved' | 'straight';
  color?: string;
  thickness?: number;
  arrowEnd: boolean;
}

export interface Boundary {
  id: UUID;
  topicIds: UUID[];
  label?: string;
  shape: 'rounded' | 'cloud' | 'dashed';
  color: string;
}

export interface Summary {
  id: UUID;
  parentTopicId: UUID;
  startIndex: number;
  endIndex: number;
  text: string;
}

export interface Zone {
  id: UUID;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  collapsed: boolean;
}

export type FloatingObjectType =
  | 'text'
  | 'image'
  | 'equation'
  | 'shape'
  | 'connector'
  | 'drawing'
  | 'table'
  | 'annotation';

export interface FloatingObject {
  id: UUID;
  type: FloatingObjectType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
  locked: boolean;
  visible: boolean;
  content: Record<string, unknown>;
}

export interface PitchFrame {
  id: UUID;
  title: string;
  targetTopicId?: UUID;
  zoom: number;
  order: number;
}

export interface Page {
  id: UUID;
  name: string;
  structure: StructureType;
  rootTopicIds: UUID[];
  topics: Record<UUID, TopicNode>;
  relationships: Relationship[];
  boundaries: Boundary[];
  summaries: Summary[];
  zones: Zone[];
  floatingObjects: FloatingObject[];
  pitchFrames: PitchFrame[];
}

export interface ThemeConfig {
  id: string;
  name: string;
  mode: 'light' | 'dark' | 'minimal' | 'engineering';
  canvasBackground: string;
  branchPalette: string[];
  handDrawn: boolean;
  defaultFont: string;
}

export interface MindPagesProject {
  schemaVersion: '1.0.0';
  id: UUID;
  name: string;
  createdAt: string;
  updatedAt: string;
  activePageId: UUID;
  activeThemeId: string;
  themes: ThemeConfig[];
  pages: Page[];
}

export interface LayoutNodePosition {
  id: UUID;
  x: number;
  y: number;
  width: number;
  height: number;
  depth: number;
}
