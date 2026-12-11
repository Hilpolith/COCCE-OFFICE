export const STORAGE_KEY = 'cocce-office-local-preview-v1';

export type ThemeId = 'mono' | 'dark' | 'light' | 'midnight' | 'amber' | 'aurora' | 'lavender';
export type WorkspaceKind = 'Business' | 'School' | 'Institute' | 'Team' | 'Personal';

export interface OfficeWorkspace {
  id: string;
  name: string;
  kind: WorkspaceKind;
  country: string;
  currency: 'TZS';
  createdAt: string;
}

export interface OfficeDocument {
  id: string;
  workspaceId: string | null;
  title: string;
  content: string;
  richText?: string;
  createdAt: string;
  updatedAt: string;
}

export type OfficeSheetChartType = 'bar' | 'line';
export interface OfficeSheetChart {
  id: string;
  title: string;
  type: OfficeSheetChartType;
  range: string;
  createdAt: string;
}

export type OfficeCellNumberFormat = 'general' | 'number' | 'currency' | 'percent';
export interface OfficeCellStyle {
  bold?: boolean;
  italic?: boolean;
  fontColor?: string;
  fillColor?: string;
  numberFormat?: OfficeCellNumberFormat;
}

export interface OfficeWorksheet {
  id: string;
  name: string;
  cells: Record<string, string>;
  cellStyles?: Record<string, OfficeCellStyle>;
  charts?: OfficeSheetChart[];
}

export interface OfficeWorkbook {
  id: string;
  workspaceId: string | null;
  title: string;
  worksheets: OfficeWorksheet[];
  activeWorksheetId: string;
  createdAt: string;
  updatedAt: string;
}

export interface PreviewState {
  version: 1;
  theme: ThemeId;
  themeExplicitlySelected?: boolean;
  accent: string;
  activeWorkspaceId: string | null;
  workspaces: OfficeWorkspace[];
  documents: OfficeDocument[];
  workbooks: OfficeWorkbook[];
}

export type StorageReader = Pick<Storage, 'getItem'>;
export type StorageWriter = Pick<Storage, 'setItem'>;

export const DEFAULT_STATE: PreviewState = {
  version: 1,
  theme: 'mono',
  themeExplicitlySelected: false,
  accent: '#d8d8d8',
  activeWorkspaceId: null,
  workspaces: [],
  documents: [],
  workbooks: [],
};

let idCounter = 0;
const makeId = () => globalThis.crypto?.randomUUID?.() ?? `local-${Date.now()}-${++idCounter}`;
const storageWriteCompatible = new WeakMap<object, boolean>();

function isTheme(value: unknown): value is ThemeId {
  return ['mono', 'dark', 'light', 'midnight', 'amber', 'aurora', 'lavender'].includes(String(value));
}

function isWorkspace(value: unknown): value is OfficeWorkspace {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<OfficeWorkspace>;
  return typeof candidate.id === 'string'
    && typeof candidate.name === 'string'
    && typeof candidate.kind === 'string'
    && typeof candidate.createdAt === 'string'
    && candidate.currency === 'TZS';
}

function isDocument(value: unknown): value is OfficeDocument {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<OfficeDocument>;
  return typeof candidate.id === 'string'
    && typeof candidate.title === 'string'
    && typeof candidate.content === 'string'
    && typeof candidate.createdAt === 'string'
    && typeof candidate.updatedAt === 'string'
    && (candidate.workspaceId === null || typeof candidate.workspaceId === 'string');
}

function isValidSheetChartRange(value: string): boolean {
  const match = /^([A-L])([1-9]|1\d|2[0-4]):([A-L])([1-9]|1\d|2[0-4])$/.exec(value);
  if (!match) return false;
  const startColumn = match[1].charCodeAt(0) - 64;
  const startRow = Number(match[2]);
  const endColumn = match[3].charCodeAt(0) - 64;
  const endRow = Number(match[4]);
  return endColumn > startColumn && endRow > startRow;
}

function isWorksheet(value: unknown): value is OfficeWorksheet {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<OfficeWorksheet>;
  if (typeof candidate.id !== 'string' || typeof candidate.name !== 'string' || !candidate.cells || typeof candidate.cells !== 'object' || Array.isArray(candidate.cells)) return false;
  const cellsValid = Object.entries(candidate.cells).every(([key, cell]) => /^[A-Z]{1,3}[1-9]\d*$/.test(key) && typeof cell === 'string');
  const charts = (candidate as OfficeWorksheet).charts;
  const cellStyles = (candidate as OfficeWorksheet).cellStyles;
  const stylesValid = cellStyles === undefined || (!!cellStyles && typeof cellStyles === 'object' && !Array.isArray(cellStyles)
    && Object.keys(cellStyles).length <= 288 && Object.entries(cellStyles).every(([address, style]) =>
      /^[A-L](?:[1-9]|1\\d|2[0-4])$/.test(address) && !!style && typeof style === 'object' && !Array.isArray(style)
      && Object.keys(style).every((key) => ['bold','italic','fontColor','fillColor','numberFormat'].includes(key))
      && (style.bold === undefined || typeof style.bold === 'boolean')
      && (style.italic === undefined || typeof style.italic === 'boolean')
      && (style.fontColor === undefined || (typeof style.fontColor === 'string' && /^#[0-9a-f]{6}$/i.test(style.fontColor)))
      && (style.fillColor === undefined || (typeof style.fillColor === 'string' && /^#[0-9a-f]{6}$/i.test(style.fillColor)))
      && (style.numberFormat === undefined || ['general','number','currency','percent'].includes(style.numberFormat))));
  return cellsValid && stylesValid && (charts === undefined || (Array.isArray(charts) && charts.length <= 20 && charts.every((chart) =>
    !!chart && typeof chart.id === 'string' && typeof chart.title === 'string' && chart.title.length > 0 && chart.title.length <= 80
    && (chart.type === 'bar' || chart.type === 'line')
    && isValidSheetChartRange(chart.range)
    && typeof chart.createdAt === 'string')));
}

function isWorkbook(value: unknown): value is OfficeWorkbook {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<OfficeWorkbook>;
  if (typeof candidate.id !== 'string' || typeof candidate.title !== 'string'
    || typeof candidate.createdAt !== 'string' || typeof candidate.updatedAt !== 'string'
    || !(candidate.workspaceId === null || typeof candidate.workspaceId === 'string')
    || !Array.isArray(candidate.worksheets) || candidate.worksheets.length === 0
    || !candidate.worksheets.every(isWorksheet) || typeof candidate.activeWorksheetId !== 'string') return false;
  return candidate.worksheets.some((worksheet) => worksheet.id === candidate.activeWorksheetId);
}

export function readPreviewState(storage: StorageReader): PreviewState {
  let raw: string | null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    storageWriteCompatible.set(storage as object, false);
    return { ...DEFAULT_STATE, workspaces: [], documents: [], workbooks: [] };
  }
  if (!raw) {
    storageWriteCompatible.set(storage as object, true);
    return { ...DEFAULT_STATE, workspaces: [], documents: [], workbooks: [] };
  }
  let parsed: unknown;
  try { parsed = JSON.parse(raw); }
  catch {
    storageWriteCompatible.set(storage as object, false);
    return { ...DEFAULT_STATE, workspaces: [], documents: [], workbooks: [] };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || (parsed as { version?: unknown }).version !== 1) {
    storageWriteCompatible.set(storage as object, false);
    return { ...DEFAULT_STATE, workspaces: [], documents: [], workbooks: [] };
  }
  storageWriteCompatible.set(storage as object, true);
  const value = parsed as Partial<PreviewState>;
  const workspaces = Array.isArray(value.workspaces) ? value.workspaces.filter(isWorkspace) : [];
  const documents = Array.isArray(value.documents) ? value.documents.filter(isDocument).map((document) => {
    const { richText, ...plainDocument } = document;
    return typeof richText === 'string' ? { ...plainDocument, richText } : plainDocument;
  }) : [];
  // Older v1 browser data predates Sheets; treating its missing collection as empty preserves local drafts.
  const workbooks = Array.isArray(value.workbooks) ? value.workbooks.filter(isWorkbook) : [];
  const activeWorkspaceId = typeof value.activeWorkspaceId === 'string'
    && workspaces.some((workspace) => workspace.id === value.activeWorkspaceId)
    ? value.activeWorkspaceId
    : null;
  const accent = typeof value.accent === 'string' && /^#[0-9a-fA-F]{6}$/.test(value.accent)
    ? value.accent
    : DEFAULT_STATE.accent;
  const storedTheme = isTheme(value.theme) ? value.theme : DEFAULT_STATE.theme;
  const themeExplicitlySelected = value.themeExplicitlySelected === true;
  const theme = !themeExplicitlySelected && (storedTheme === 'dark' || storedTheme === 'light') ? 'mono' : storedTheme;
  return {
    version: 1,
    theme,
    themeExplicitlySelected,
    accent,
    activeWorkspaceId,
    workspaces,
    documents,
    workbooks,
  };
}

export function writePreviewState(storage: StorageReader & StorageWriter, state: PreviewState): void {
  if (state.version !== 1) throw new Error('This application can only write local data version 1.');
  let allowed = storageWriteCompatible.get(storage as object);
  if (allowed === undefined) {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) allowed = true;
    else {
      try {
        const parsed: unknown = JSON.parse(raw);
        allowed = Boolean(parsed && typeof parsed === 'object' && !Array.isArray(parsed) && (parsed as { version?: unknown }).version === 1);
      } catch { allowed = false; }
    }
    storageWriteCompatible.set(storage as object, allowed);
  }
  if (!allowed) throw new Error('Saved browser data uses an unsupported or unreadable format; it was preserved and changes were not saved.');
  storage.setItem(STORAGE_KEY, JSON.stringify(state));
  storageWriteCompatible.set(storage as object, true);
}

export function addWorkspace(
  state: PreviewState,
  input: { name: string; kind: WorkspaceKind; country?: string },
  now = new Date(),
): PreviewState {
  const name = input.name.trim();
  if (!name) return state;
  const workspace: OfficeWorkspace = {
    id: makeId(),
    name,
    kind: input.kind,
    country: input.country?.trim() || 'Tanzania',
    currency: 'TZS',
    createdAt: now.toISOString(),
  };
  return {
    ...state,
    workspaces: [workspace, ...state.workspaces],
    activeWorkspaceId: workspace.id,
  };
}

export function addDocument(state: PreviewState, now = new Date()): { state: PreviewState; document: OfficeDocument } {
  const iso = now.toISOString();
  const document: OfficeDocument = {
    id: makeId(),
    workspaceId: state.activeWorkspaceId,
    title: 'Untitled document',
    content: '',
    createdAt: iso,
    updatedAt: iso,
  };
  return { state: { ...state, documents: [document, ...state.documents] }, document };
}

export function updateDocument(
  state: PreviewState,
  documentId: string,
  patch: Partial<Pick<OfficeDocument, 'title' | 'content' | 'richText'>>,
  now = new Date(),
): PreviewState {
  return {
    ...state,
    documents: state.documents.map((document) => document.id === documentId
      ? { ...document, ...patch, updatedAt: now.toISOString() }
      : document),
  };
}

export function removeDocument(state: PreviewState, documentId: string): PreviewState {
  return { ...state, documents: state.documents.filter((document) => document.id !== documentId) };
}

export function addWorkbook(state: PreviewState, title = 'Untitled spreadsheet', now = new Date()): { state: PreviewState; workbook: OfficeWorkbook } {
  const iso = now.toISOString();
  const worksheet: OfficeWorksheet = { id: makeId(), name: 'Sheet 1', cells: {} };
  const workbook: OfficeWorkbook = {
    id: makeId(),
    workspaceId: state.activeWorkspaceId,
    title: title.trim() || 'Untitled spreadsheet',
    worksheets: [worksheet],
    activeWorksheetId: worksheet.id,
    createdAt: iso,
    updatedAt: iso,
  };
  return { state: { ...state, workbooks: [workbook, ...state.workbooks] }, workbook };
}

export function updateWorkbook(
  state: PreviewState,
  workbookId: string,
  patch: Partial<Pick<OfficeWorkbook, 'title' | 'activeWorksheetId'>>,
  now = new Date(),
): PreviewState {
  return {
    ...state,
    workbooks: state.workbooks.map((workbook) => workbook.id === workbookId
      ? { ...workbook, ...patch, updatedAt: now.toISOString() }
      : workbook),
  };
}

export function addWorksheetChart(
  state: PreviewState,
  workbookId: string,
  worksheetId: string,
  input: Pick<OfficeSheetChart, 'title' | 'type' | 'range'>,
  now = new Date(),
): PreviewState {
  const workbook = state.workbooks.find((item) => item.id === workbookId);
  const worksheet = workbook?.worksheets.find((item) => item.id === worksheetId);
  if (!workbook || !worksheet || (worksheet.charts?.length ?? 0) >= 20
    || typeof input.title !== 'string' || input.title.trim().length < 1 || input.title.trim().length > 80
    || !['bar', 'line'].includes(input.type)
    || !isValidSheetChartRange(input.range)) return state;
  const chart: OfficeSheetChart = {
    id: makeId(),
    title: input.title.trim(),
    type: input.type,
    range: input.range,
    createdAt: now.toISOString(),
  };
  const updatedAt = now.toISOString();
  return {
    ...state,
    workbooks: state.workbooks.map((item) => item.id !== workbookId ? item : {
      ...item,
      updatedAt,
      worksheets: item.worksheets.map((sheet) => sheet.id === worksheetId
        ? { ...sheet, charts: [...(sheet.charts ?? []), chart] }
        : sheet),
    }),
  };
}

export function removeWorksheetChart(
  state: PreviewState,
  workbookId: string,
  worksheetId: string,
  chartId: string,
  now = new Date(),
): PreviewState {
  return {
    ...state,
    workbooks: state.workbooks.map((item) => item.id !== workbookId ? item : {
      ...item,
      updatedAt: now.toISOString(),
      worksheets: item.worksheets.map((sheet) => sheet.id !== worksheetId ? sheet : {
        ...sheet,
        charts: (sheet.charts ?? []).filter((chart) => chart.id !== chartId),
      }),
    }),
  };
}

export function updateWorksheetCells(
  state: PreviewState,
  workbookId: string,
  worksheetId: string,
  cells: Record<string, string>,
  now = new Date(),
): PreviewState {
  return {
    ...state,
    workbooks: state.workbooks.map((workbook) => workbook.id !== workbookId ? workbook : {
      ...workbook,
      updatedAt: now.toISOString(),
      worksheets: workbook.worksheets.map((worksheet) => worksheet.id === worksheetId ? { ...worksheet, cells } : worksheet),
    }),
  };
}

export function updateWorksheetCell(
  state: PreviewState,
  workbookId: string,
  worksheetId: string,
  address: string,
  value: string,
  now = new Date(),
): PreviewState {
  const workbook = state.workbooks.find((item) => item.id === workbookId);
  const worksheet = workbook?.worksheets.find((item) => item.id === worksheetId);
  if (!workbook || !worksheet || !/^[A-Z]{1,3}[1-9]\d*$/.test(address)) return state;
  const cells = { ...worksheet.cells };
  if (value === '') delete cells[address];
  else cells[address] = value;
  return updateWorksheetCells(state, workbookId, worksheetId, cells, now);
}

export function updateWorksheetCellStyles(
  state: PreviewState,
  workbookId: string,
  worksheetId: string,
  addresses: string[],
  patch: Partial<OfficeCellStyle>,
  now = new Date(),
): PreviewState {
  const workbook = state.workbooks.find((item) => item.id === workbookId);
  const worksheet = workbook?.worksheets.find((item) => item.id === worksheetId);
  if (!workbook || !worksheet || !Array.isArray(addresses) || addresses.length < 1 || addresses.length > 288
    || addresses.some((address) => !/^[A-L](?:[1-9]|1\\d|2[0-4])$/.test(address))) return state;
  for (const [key, value] of Object.entries(patch)) {
    if (!['bold','italic','fontColor','fillColor','numberFormat'].includes(key)) return state;
    if (value === undefined || value === '') continue;
    if ((key === 'bold' || key === 'italic') && typeof value !== 'boolean') return state;
    if ((key === 'fontColor' || key === 'fillColor') && (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value))) return state;
    if (key === 'numberFormat' && !['general','number','currency','percent'].includes(String(value))) return state;
  }
  const styles = { ...(worksheet.cellStyles ?? {}) };
  for (const address of new Set(addresses)) {
    const next = { ...(styles[address] ?? {}) } as Record<string, unknown>;
    for (const [key, value] of Object.entries(patch)) {
      if (!['bold','italic','fontColor','fillColor','numberFormat'].includes(key)) return state;
      if (value === undefined || value === '') delete next[key];
      else next[key] = value;
    }
    if (Object.keys(next).length) styles[address] = next as OfficeCellStyle;
    else delete styles[address];
  }
  return {
    ...state,
    workbooks: state.workbooks.map((item) => item.id !== workbookId ? item : {
      ...item,
      updatedAt: now.toISOString(),
      worksheets: item.worksheets.map((sheet) => sheet.id === worksheetId
        ? { ...sheet, cellStyles: Object.keys(styles).length ? styles : undefined }
        : sheet),
    }),
  };
}

export function addWorksheet(state: PreviewState, workbookId: string, now = new Date()): { state: PreviewState; worksheet: OfficeWorksheet | null } {
  const workbook = state.workbooks.find((item) => item.id === workbookId);
  if (!workbook) return { state, worksheet: null };
  const usedNames = new Set(workbook.worksheets.map((worksheet) => worksheet.name));
  let next = workbook.worksheets.length + 1;
  while (usedNames.has(`Sheet ${next}`)) next += 1;
  const worksheet: OfficeWorksheet = { id: makeId(), name: `Sheet ${next}`, cells: {} };
  const updatedAt = now.toISOString();
  return {
    state: {
      ...state,
      workbooks: state.workbooks.map((item) => item.id === workbookId ? {
        ...item,
        activeWorksheetId: worksheet.id,
        worksheets: [...item.worksheets, worksheet],
        updatedAt,
      } : item),
    },
    worksheet,
  };
}

export function selectWorksheet(state: PreviewState, workbookId: string, worksheetId: string, now = new Date()): PreviewState {
  const workbook = state.workbooks.find((item) => item.id === workbookId);
  if (!workbook?.worksheets.some((worksheet) => worksheet.id === worksheetId)) return state;
  return updateWorkbook(state, workbookId, { activeWorksheetId: worksheetId }, now);
}

export function removeWorkbook(state: PreviewState, workbookId: string): PreviewState {
  return { ...state, workbooks: state.workbooks.filter((workbook) => workbook.id !== workbookId) };
}

export function selectWorkspace(state: PreviewState, workspaceId: string | null): PreviewState {
  if (workspaceId !== null && !state.workspaces.some((workspace) => workspace.id === workspaceId)) return state;
  return { ...state, activeWorkspaceId: workspaceId };
}
