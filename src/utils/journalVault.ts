import {
  Notebook,
  NotePage,
  PageTheme,
  STANDARD_PAGE_HEIGHT,
  STANDARD_PAGE_WIDTH,
} from '../types/notebook';
import { getTemplateMeta } from './pageTemplates';
import { getMeta, setMeta } from './storage';

export const VAULT_META_KEY = 'privateJournalVaultV1';
export const VAULT_PBKDF2_ITERATIONS = 210_000;

export type JournalTemplateId = 'journal' | 'journal-planner' | 'diary' | 'mindfulness';

export interface JournalTemplateOption {
  id: JournalTemplateId;
  title: string;
  shortLabel: string;
  inspiredBy: string;
  description: string;
  sections: string[];
}

export const JOURNAL_TEMPLATE_OPTIONS: JournalTemplateOption[] = [
  {
    id: 'journal',
    title: 'Morning & Evening Gratitude',
    shortLabel: 'Gratitude',
    inspiredBy: 'Day One · Five Minute Journal',
    description:
      'Start with morning intentions and three gratitudes, reflect freely, and close with evening wins.',
    sections: ['Mood & Weather', 'Morning Intentions', 'Three Gratitudes', 'Evening Wins'],
  },
  {
    id: 'journal-planner',
    title: 'Daily Time-Block & Habits',
    shortLabel: 'Time-Block',
    inspiredBy: 'GoodNotes · Noteshelf',
    description:
      'All-in-one daily spread pairing 06:00–21:00 hourly blocks with top priorities, habit checks, and hydration.',
    sections: ['Daily Highlight', 'Hourly Schedule', 'Top 3 Priorities', 'Habit Anchors'],
  },
  {
    id: 'diary',
    title: 'Classic Dated Diary',
    shortLabel: 'Diary',
    inspiredBy: 'Journey · Day One',
    description:
      'Clean editorial diary sheet with date, weather & mood dots, generous warm ruled space, and a one-line memory.',
    sections: ['Date & Weather', 'Mood Check', 'Ruled Writing Space', 'One-Line Memory'],
  },
  {
    id: 'mindfulness',
    title: 'Mindfulness & Brain Dump',
    shortLabel: 'Mindfulness',
    inspiredBy: 'Stoic',
    description:
      'Check energy and mood, separate what you can control, clear your head on a dot-grid canvas, and reframe.',
    sections: ['Energy & Mood', 'Control Check', 'Brain Dump Canvas', 'Evening Reframe'],
  },
];

export interface EncryptedVaultRecord {
  version: 1;
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  saltB64: string;
  ivB64: string;
  ciphertextB64: string;
  hint?: string;
  updatedAt: number;
}

export interface PrivateVaultPayload {
  version: 1;
  defaultTemplate: JournalTemplateId;
  defaultTheme: PageTheme;
  defaultCustomBgColor?: string;
  defaultNotebookId?: string;
  notebooks: Notebook[];
}

export interface UnlockedVaultSession {
  key: CryptoKey | null;
  payload: PrivateVaultPayload;
  record: EncryptedVaultRecord;
}

function getNativeVaultBridge() {
  if (typeof window === 'undefined') return null;
  return window.vellumDesktop?.vault ?? null;
}

export function lockNativeVaultKey(): void {
  const nativeVault = getNativeVaultBridge();
  if (!nativeVault) return;
  nativeVault.lock().catch(() => {});
}

export class InvalidVaultPasswordError extends Error {
  constructor(message = 'Incorrect vault password. Please try again.') {
    super(message);
    this.name = 'InvalidVaultPasswordError';
  }
}

export function isJournalTemplateId(value: string): value is JournalTemplateId {
  return (
    value === 'journal' ||
    value === 'journal-planner' ||
    value === 'diary' ||
    value === 'mindfulness'
  );
}

export function getJournalTemplateOption(id: JournalTemplateId): JournalTemplateOption {
  return JOURNAL_TEMPLATE_OPTIONS.find((opt) => opt.id === id) ?? JOURNAL_TEMPLATE_OPTIONS[0];
}

export function validateVaultPassword(password: string): { ok: boolean; error?: string } {
  if (typeof password !== 'string' || password.length < 4) {
    return { ok: false, error: 'Use at least 4 characters for your vault password.' };
  }
  if (!password.trim()) {
    return { ok: false, error: 'Password cannot be only spaces.' };
  }
  return { ok: true };
}

export function isEncryptedVaultRecord(value: unknown): value is EncryptedVaultRecord {
  if (!value || typeof value !== 'object') return false;
  const r = value as Partial<EncryptedVaultRecord>;
  return (
    r.version === 1 &&
    r.kdf === 'PBKDF2-SHA256' &&
    typeof r.iterations === 'number' &&
    r.iterations >= 1000 &&
    typeof r.saltB64 === 'string' &&
    r.saltB64.length > 0 &&
    typeof r.ivB64 === 'string' &&
    r.ivB64.length > 0 &&
    typeof r.ciphertextB64 === 'string' &&
    r.ciphertextB64.length > 0
  );
}

function getCryptoSubtle(): SubtleCrypto {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj?.subtle) {
    throw new Error('Secure Web Crypto encryption is unavailable in this environment.');
  }
  return cryptoObj.subtle;
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
  }
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  if (typeof Buffer !== 'undefined') {
    const buf = Buffer.from(b64, 'base64');
    const out = new Uint8Array(new ArrayBuffer(buf.length));
    out.set(buf);
    return out;
  }
  const binary = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function randomBytes(length: number): Uint8Array<ArrayBuffer> {
  const buf = new Uint8Array(new ArrayBuffer(length));
  globalThis.crypto.getRandomValues(buf);
  return buf;
}

export async function deriveVaultAesKey(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations = VAULT_PBKDF2_ITERATIONS
): Promise<CryptoKey> {
  const subtle = getCryptoSubtle();
  const encoder = new TextEncoder();
  const encodedPassword = encoder.encode(password);
  const keyMaterial = await subtle.importKey(
    'raw',
    encodedPassword,
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

function normalizeVaultPayload(raw: PrivateVaultPayload): PrivateVaultPayload {
  const defaultTemplate = isJournalTemplateId(raw.defaultTemplate) ? raw.defaultTemplate : 'journal';
  const defaultTheme: PageTheme = raw.defaultTheme || 'warm-paper';
  const notebooks = Array.isArray(raw.notebooks)
    ? raw.notebooks.map((nb) => ({
        ...nb,
        isPrivateJournal: true as const,
      }))
    : [];
  const defaultNotebookId =
    typeof raw.defaultNotebookId === 'string' &&
    notebooks.some((nb) => !nb.trashedAt && nb.id === raw.defaultNotebookId)
      ? raw.defaultNotebookId
      : undefined;
  return {
    version: 1,
    defaultTemplate,
    defaultTheme,
    ...(defaultTheme === 'custom' && raw.defaultCustomBgColor
      ? { defaultCustomBgColor: raw.defaultCustomBgColor }
      : {}),
    ...(defaultNotebookId ? { defaultNotebookId } : {}),
    notebooks,
  };
}

export async function encryptVaultPayload(
  key: CryptoKey,
  payload: PrivateVaultPayload,
  saltB64: string,
  iterations = VAULT_PBKDF2_ITERATIONS,
  hint?: string
): Promise<EncryptedVaultRecord> {
  const subtle = getCryptoSubtle();
  const iv = randomBytes(12);
  const normalized = normalizeVaultPayload(payload);
  const encoded = new TextEncoder().encode(JSON.stringify(normalized));
  const cipherBuffer = await subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
    },
    key,
    encoded
  );

  const trimmedHint = hint?.trim();
  return {
    version: 1,
    kdf: 'PBKDF2-SHA256',
    iterations,
    saltB64,
    ivB64: bytesToBase64(iv),
    ciphertextB64: bytesToBase64(new Uint8Array(cipherBuffer)),
    ...(trimmedHint ? { hint: trimmedHint } : {}),
    updatedAt: Date.now(),
  };
}

export async function decryptVaultPayload(
  key: CryptoKey,
  record: EncryptedVaultRecord
): Promise<PrivateVaultPayload> {
  const subtle = getCryptoSubtle();
  const iv = base64ToBytes(record.ivB64);
  const cipherBytes = base64ToBytes(record.ciphertextB64);
  try {
    const plainBuffer = await subtle.decrypt(
      {
        name: 'AES-GCM',
        iv,
      },
      key,
      cipherBytes
    );
    const decoded = new TextDecoder().decode(plainBuffer);
    const parsed = JSON.parse(decoded) as PrivateVaultPayload;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.notebooks)) {
      throw new InvalidVaultPasswordError('Unable to read encrypted journal data.');
    }
    return normalizeVaultPayload(parsed);
  } catch (err) {
    if (err instanceof InvalidVaultPasswordError) throw err;
    throw new InvalidVaultPasswordError();
  }
}

export function formatLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDateKey(dateKey: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const dt = new Date(year, month, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== month || dt.getDate() !== day) {
    return null;
  }
  return dt;
}

export function formatDisplayDateLabel(dateKey: string): string {
  const dt = parseLocalDateKey(dateKey);
  if (!dt) return dateKey;
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatMonthYearLabel(year: number, monthZeroIndexed: number): string {
  const dt = new Date(year, monthZeroIndexed, 1);
  return dt.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function createDailyJournalPage(
  dateKey: string,
  template: JournalTemplateId,
  theme: PageTheme,
  customBgColor?: string
): NotePage {
  const meta = getTemplateMeta(template);
  const now = Date.now();
  return {
    id: `jpage-${dateKey}-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    width: STANDARD_PAGE_WIDTH,
    height: STANDARD_PAGE_HEIGHT,
    template,
    theme,
    ...(theme === 'custom' && customBgColor ? { customBgColor } : {}),
    lineSpacingPx: meta.defaultSpacingPx,
    marginLeftPx: meta.defaultMarginPx,
    strokes: [],
    images: [],
    label: formatDisplayDateLabel(dateKey),
    entryDate: dateKey,
  };
}

export function createPrivateJournalNotebook(
  title: string,
  template: JournalTemplateId,
  theme: PageTheme,
  customBgColor?: string,
  initialDateKey: string = formatLocalDateKey()
): Notebook {
  const now = Date.now();
  const initialPage = createDailyJournalPage(initialDateKey, template, theme, customBgColor);
  return {
    id: `jnb-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    title: title.trim() || 'Daily Journal',
    createdAt: now,
    updatedAt: now,
    defaultTemplate: template,
    defaultTheme: theme,
    ...(theme === 'custom' && customBgColor ? { defaultCustomBgColor: customBgColor } : {}),
    defaultPageWidth: STANDARD_PAGE_WIDTH,
    defaultPageHeight: STANDARD_PAGE_HEIGHT,
    coverId: 'plum-velvet',
    isPrivateJournal: true,
    pages: [initialPage],
  };
}

export function findAllDailyJournalEntries(
  notebooks: Notebook[],
  dateKey: string
): Array<{ notebook: Notebook; page: NotePage }> {
  const matches: Array<{ notebook: Notebook; page: NotePage }> = [];
  for (const nb of notebooks) {
    if (nb.trashedAt) continue;
    const match = nb.pages.find((p) => p.entryDate === dateKey);
    if (match) {
      matches.push({ notebook: nb, page: match });
    }
  }
  return matches;
}

export function findDailyJournalEntry(
  notebooks: Notebook[],
  dateKey: string,
  notebookId?: string
): { notebook: Notebook; page: NotePage } | null {
  if (notebookId) {
    const targetNb = notebooks.find((nb) => !nb.trashedAt && nb.id === notebookId);
    if (!targetNb) return null;
    const match = targetNb.pages.find((p) => p.entryDate === dateKey);
    return match ? { notebook: targetNb, page: match } : null;
  }
  for (const nb of notebooks) {
    if (nb.trashedAt) continue;
    const match = nb.pages.find((p) => p.entryDate === dateKey);
    if (match) {
      return { notebook: nb, page: match };
    }
  }
  return null;
}

export function resolvePreferredJournalNotebook(
  payload: PrivateVaultPayload,
  notebookIdOverride?: string
): Notebook | undefined {
  const activeNotebooks = payload.notebooks.filter((nb) => !nb.trashedAt);
  if (activeNotebooks.length === 0) return undefined;
  if (notebookIdOverride) {
    const byOverride = activeNotebooks.find((nb) => nb.id === notebookIdOverride);
    if (byOverride) return byOverride;
  }
  if (payload.defaultNotebookId) {
    const byDefault = activeNotebooks.find((nb) => nb.id === payload.defaultNotebookId);
    if (byDefault) return byDefault;
  }
  return activeNotebooks[0];
}

export function findOrCreateDailyJournalEntry(
  payload: PrivateVaultPayload,
  dateKey: string,
  options?: {
    templateOverride?: JournalTemplateId;
    themeOverride?: PageTheme;
    customBgColorOverride?: string;
    notebookId?: string;
  }
): {
  payload: PrivateVaultPayload;
  notebookId: string;
  pageId: string;
  created: boolean;
} {
  const targetNb = resolvePreferredJournalNotebook(payload, options?.notebookId);
  const existing = targetNb
    ? findDailyJournalEntry(payload.notebooks, dateKey, targetNb.id)
    : findDailyJournalEntry(payload.notebooks, dateKey);

  if (existing) {
    const nextPayload =
      payload.defaultNotebookId !== existing.notebook.id
        ? { ...payload, defaultNotebookId: existing.notebook.id }
        : payload;
    return {
      payload: nextPayload,
      notebookId: existing.notebook.id,
      pageId: existing.page.id,
      created: false,
    };
  }

  const targetBookTemplate =
    targetNb && isJournalTemplateId(targetNb.defaultTemplate)
      ? targetNb.defaultTemplate
      : undefined;
  const template =
    options?.templateOverride ?? targetBookTemplate ?? payload.defaultTemplate ?? 'journal';
  const theme = options?.themeOverride ?? targetNb?.defaultTheme ?? payload.defaultTheme ?? 'warm-paper';
  const customBg =
    theme === 'custom'
      ? options?.customBgColorOverride ??
        targetNb?.defaultCustomBgColor ??
        payload.defaultCustomBgColor
      : undefined;

  if (!targetNb) {
    const newNb = createPrivateJournalNotebook('Daily Journal', template, theme, customBg, dateKey);
    return {
      payload: {
        ...payload,
        defaultNotebookId: newNb.id,
        notebooks: [newNb, ...payload.notebooks],
      },
      notebookId: newNb.id,
      pageId: newNb.pages[0].id,
      created: true,
    };
  }

  const newPage = createDailyJournalPage(dateKey, template, theme, customBg);
  // Keep dated entries ordered chronologically while leaving undated pages untouched
  const nextPages = [...targetNb.pages];
  let insertAt = nextPages.length;
  for (let i = 0; i < nextPages.length; i++) {
    const d = nextPages[i].entryDate;
    if (d && d > dateKey) {
      insertAt = i;
      break;
    }
  }
  nextPages.splice(insertAt, 0, newPage);

  const nextNotebooks = payload.notebooks.map((nb) =>
    nb.id === targetNb.id
      ? {
          ...nb,
          updatedAt: Date.now(),
          pages: nextPages,
          isPrivateJournal: true,
        }
      : nb
  );

  return {
    payload: {
      ...payload,
      defaultNotebookId: targetNb.id,
      notebooks: nextNotebooks,
    },
    notebookId: targetNb.id,
    pageId: newPage.id,
    created: true,
  };
}

export interface CalendarDayEntryRef {
  notebookId: string;
  pageId: string;
  notebookTitle: string;
  template: NotePage['template'];
  hasContent: boolean;
}

export interface CalendarDayCell {
  dateKey: string;
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  entries: CalendarDayEntryRef[];
}

function pageHasJournalContent(page: NotePage): boolean {
  return (
    page.strokes.length > 0 ||
    page.images.length > 0 ||
    Boolean(page.texts && page.texts.some((t) => t.content.trim().length > 0)) ||
    Boolean(page.stickyNotes && page.stickyNotes.some((s) => s.content.trim().length > 0))
  );
}

export function buildCalendarMonthGrid(
  year: number,
  monthZeroIndexed: number,
  notebooks: Notebook[],
  todayKey: string = formatLocalDateKey()
): CalendarDayCell[] {
  const entryMap = new Map<string, CalendarDayEntryRef[]>();
  for (const nb of notebooks) {
    if (nb.trashedAt) continue;
    for (const p of nb.pages) {
      if (!p.entryDate) continue;
      const list = entryMap.get(p.entryDate) ?? [];
      list.push({
        notebookId: nb.id,
        pageId: p.id,
        notebookTitle: nb.title,
        template: p.template,
        hasContent: pageHasJournalContent(p),
      });
      entryMap.set(p.entryDate, list);
    }
  }

  const firstOfMonth = new Date(year, monthZeroIndexed, 1);
  const startOffset = firstOfMonth.getDay(); // 0=Sun..6=Sat
  const gridStart = new Date(year, monthZeroIndexed, 1 - startOffset);

  const cells: CalendarDayCell[] = [];
  for (let i = 0; i < 42; i++) {
    const dt = new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + i
    );
    const dateKey = formatLocalDateKey(dt);
    cells.push({
      dateKey,
      dayNumber: dt.getDate(),
      isCurrentMonth: dt.getMonth() === monthZeroIndexed && dt.getFullYear() === year,
      isToday: dateKey === todayKey,
      entries: entryMap.get(dateKey) ?? [],
    });
  }
  return cells;
}

export function countTotalJournalEntries(notebooks: Notebook[]): number {
  let count = 0;
  for (const nb of notebooks) {
    if (nb.trashedAt) continue;
    count += nb.pages.filter((p) => Boolean(p.entryDate)).length;
  }
  return count;
}

export function stripPrivateNotebooksFromPublicList(notebooks: Notebook[]): Notebook[] {
  return notebooks.filter((nb) => !nb.isPrivateJournal);
}

export async function loadEncryptedVaultRecord(): Promise<EncryptedVaultRecord | null> {
  const raw = await getMeta<unknown>(VAULT_META_KEY);
  return isEncryptedVaultRecord(raw) ? raw : null;
}

export async function setupJournalVault(
  password: string,
  options?: {
    hint?: string;
    defaultTemplate?: JournalTemplateId;
    defaultTheme?: PageTheme;
    defaultCustomBgColor?: string;
    initialDateKey?: string;
  }
): Promise<UnlockedVaultSession> {
  const validation = validateVaultPassword(password);
  if (!validation.ok) {
    throw new Error(validation.error);
  }

  const defaultTemplate = options?.defaultTemplate ?? 'journal';
  const defaultTheme = options?.defaultTheme ?? 'warm-paper';
  const initialDateKey = options?.initialDateKey ?? formatLocalDateKey();
  const starterNotebook = createPrivateJournalNotebook(
    'Daily Journal',
    defaultTemplate,
    defaultTheme,
    options?.defaultCustomBgColor,
    initialDateKey
  );

  const payload: PrivateVaultPayload = {
    version: 1,
    defaultTemplate,
    defaultTheme,
    ...(defaultTheme === 'custom' && options?.defaultCustomBgColor
      ? { defaultCustomBgColor: options.defaultCustomBgColor }
      : {}),
    notebooks: [starterNotebook],
  };

  const nativeVault = getNativeVaultBridge();
  if (nativeVault) {
    const normalized = normalizeVaultPayload(payload);
    const rawRecord = await nativeVault.setup({
      password,
      payloadJson: JSON.stringify(normalized),
      iterations: VAULT_PBKDF2_ITERATIONS,
      hint: options?.hint,
    });
    if (!isEncryptedVaultRecord(rawRecord)) {
      throw new Error('Unable to create encrypted journal vault.');
    }
    await setMeta(VAULT_META_KEY, rawRecord);
    return { key: null, payload: normalized, record: rawRecord };
  }

  const salt = randomBytes(16);
  const saltB64 = bytesToBase64(salt);
  const key = await deriveVaultAesKey(password, salt, VAULT_PBKDF2_ITERATIONS);
  const record = await encryptVaultPayload(
    key,
    payload,
    saltB64,
    VAULT_PBKDF2_ITERATIONS,
    options?.hint
  );
  await setMeta(VAULT_META_KEY, record);

  return { key, payload, record };
}

export async function unlockJournalVault(
  password: string,
  recordOverride?: EncryptedVaultRecord | null
): Promise<UnlockedVaultSession> {
  const record = recordOverride ?? (await loadEncryptedVaultRecord());
  if (!record) {
    throw new Error('No Private Journal Vault exists yet.');
  }
  const nativeVault = getNativeVaultBridge();
  if (nativeVault) {
    try {
      const plaintext = await nativeVault.unlock({ password, record });
      const parsed = JSON.parse(plaintext) as PrivateVaultPayload;
      if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.notebooks)) {
        throw new InvalidVaultPasswordError('Unable to read encrypted journal data.');
      }
      return { key: null, payload: normalizeVaultPayload(parsed), record };
    } catch (err) {
      if (err instanceof InvalidVaultPasswordError) throw err;
      const msg = typeof err === 'string' ? err : err instanceof Error ? err.message : '';
      throw new InvalidVaultPasswordError(
        msg || 'Incorrect vault password. Please try again.'
      );
    }
  }
  const salt = base64ToBytes(record.saltB64);
  const key = await deriveVaultAesKey(password, salt, record.iterations);
  const payload = await decryptVaultPayload(key, record);
  return { key, payload, record };
}

export async function saveJournalVault(
  key: CryptoKey | null,
  payload: PrivateVaultPayload,
  prevRecord: EncryptedVaultRecord
): Promise<EncryptedVaultRecord> {
  const nativeVault = getNativeVaultBridge();
  if (nativeVault && !key) {
    const normalized = normalizeVaultPayload(payload);
    const rawRecord = await nativeVault.encryptSession({
      payloadJson: JSON.stringify(normalized),
      saltB64: prevRecord.saltB64,
      iterations: prevRecord.iterations,
      hint: prevRecord.hint,
    });
    if (!isEncryptedVaultRecord(rawRecord)) {
      throw new Error('Unable to save encrypted journal vault.');
    }
    await setMeta(VAULT_META_KEY, rawRecord);
    return rawRecord;
  }
  if (!key) {
    throw new Error('Private Journal Vault is locked.');
  }
  const nextRecord = await encryptVaultPayload(
    key,
    payload,
    prevRecord.saltB64,
    prevRecord.iterations,
    prevRecord.hint
  );
  await setMeta(VAULT_META_KEY, nextRecord);
  return nextRecord;
}

export async function changeVaultPassword(
  currentRecord: EncryptedVaultRecord,
  currentPassword: string,
  newPassword: string,
  nextHint?: string
): Promise<UnlockedVaultSession> {
  const validation = validateVaultPassword(newPassword);
  if (!validation.ok) {
    throw new Error(validation.error);
  }
  const nativeVault = getNativeVaultBridge();
  if (nativeVault) {
    const res = await nativeVault.changePassword({
      currentRecord,
      currentPassword,
      newPassword,
      nextHint,
    });
    if (!isEncryptedVaultRecord(res.record)) {
      throw new Error('Unable to update vault password.');
    }
    const parsed = JSON.parse(res.payloadJson) as PrivateVaultPayload;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.notebooks)) {
      throw new InvalidVaultPasswordError('Unable to read encrypted journal data.');
    }
    await setMeta(VAULT_META_KEY, res.record);
    return { key: null, payload: normalizeVaultPayload(parsed), record: res.record };
  }
  const { payload } = await unlockJournalVault(currentPassword, currentRecord);
  const newSalt = randomBytes(16);
  const newSaltB64 = bytesToBase64(newSalt);
  const newKey = await deriveVaultAesKey(newPassword, newSalt, VAULT_PBKDF2_ITERATIONS);
  const nextRecord = await encryptVaultPayload(
    newKey,
    payload,
    newSaltB64,
    VAULT_PBKDF2_ITERATIONS,
    nextHint !== undefined ? nextHint : currentRecord.hint
  );
  await setMeta(VAULT_META_KEY, nextRecord);
  return { key: newKey, payload, record: nextRecord };
}
