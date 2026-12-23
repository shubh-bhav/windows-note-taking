import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EncryptedVaultRecord,
  InvalidVaultPasswordError,
  PrivateVaultPayload,
  buildCalendarMonthGrid,
  countTotalJournalEntries,
  createPrivateJournalNotebook,
  decryptVaultPayload,
  deriveVaultAesKey,
  encryptVaultPayload,
  findAllDailyJournalEntries,
  findDailyJournalEntry,
  findOrCreateDailyJournalEntry,
  formatDisplayDateLabel,
  formatLocalDateKey,
  isEncryptedVaultRecord,
  stripPrivateNotebooksFromPublicList,
  validateVaultPassword,
} from './journalVault';

test('encrypts and decrypts PrivateVaultPayload with AES-GCM and rejects wrong passwords', async () => {
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(new ArrayBuffer(16)));
  const saltB64 = Buffer.from(salt).toString('base64');
  const key = await deriveVaultAesKey('my-secret-pass', salt, 10_000);

  const nb = createPrivateJournalNotebook('Personal Diary', 'diary', 'warm-paper', undefined, '2026-12-14');
  const payload: PrivateVaultPayload = {
    version: 1,
    defaultTemplate: 'diary',
    defaultTheme: 'warm-paper',
    notebooks: [nb],
  };

  const record: EncryptedVaultRecord = await encryptVaultPayload(
    key,
    payload,
    saltB64,
    10_000,
    'Favorite pet'
  );
  assert.equal(isEncryptedVaultRecord(record), true);
  assert.equal(record.hint, 'Favorite pet');
  assert.equal(record.ciphertextB64.includes('Personal Diary'), false);

  // Decrypt with right password
  const sameKey = await deriveVaultAesKey('my-secret-pass', salt, 10_000);
  const decrypted = await decryptVaultPayload(sameKey, record);
  assert.equal(decrypted.notebooks.length, 1);
  assert.equal(decrypted.notebooks[0].title, 'Personal Diary');
  assert.equal(decrypted.notebooks[0].isPrivateJournal, true);
  assert.equal(decrypted.notebooks[0].pages[0].entryDate, '2026-12-14');

  // Wrong password throws InvalidVaultPasswordError
  const wrongKey = await deriveVaultAesKey('wrong-password', salt, 10_000);
  await assert.rejects(
    () => decryptVaultPayload(wrongKey, record),
    (err: unknown) => err instanceof InvalidVaultPasswordError
  );
});

test('findOrCreateDailyJournalEntry reuses existing date and inserts missing dates chronologically', () => {
  const nb = createPrivateJournalNotebook('Daily Journal', 'journal', 'warm-paper', undefined, '2026-12-12');
  const payload: PrivateVaultPayload = {
    version: 1,
    defaultTemplate: 'journal',
    defaultTheme: 'warm-paper',
    notebooks: [nb],
  };

  // Existing date returns same page without creating duplicate
  const hit = findOrCreateDailyJournalEntry(payload, '2026-12-12');
  assert.equal(hit.created, false);
  assert.equal(hit.pageId, nb.pages[0].id);

  // Future date appends chronologically
  const addedLater = findOrCreateDailyJournalEntry(hit.payload, '2026-12-14', {
    templateOverride: 'mindfulness',
  });
  assert.equal(addedLater.created, true);
  const pagesAfterLater = addedLater.payload.notebooks[0].pages;
  assert.equal(pagesAfterLater.length, 2);
  assert.equal(pagesAfterLater[1].entryDate, '2026-12-14');
  assert.equal(pagesAfterLater[1].template, 'mindfulness');

  // Earlier/middle date inserts cleanly between Dec 12 and Dec 14
  const addedMiddle = findOrCreateDailyJournalEntry(addedLater.payload, '2026-12-13', {
    templateOverride: 'journal-planner',
  });
  assert.equal(addedMiddle.created, true);
  assert.deepEqual(
    addedMiddle.payload.notebooks[0].pages.map((p) => p.entryDate),
    ['2026-12-12', '2026-12-13', '2026-12-14']
  );
});

test('buildCalendarMonthGrid produces 42 cells with mapped journal entries and counts', () => {
  const nb = createPrivateJournalNotebook('Journal', 'journal', 'warm-paper', undefined, '2026-12-14');
  const payload: PrivateVaultPayload = {
    version: 1,
    defaultTemplate: 'journal',
    defaultTheme: 'warm-paper',
    notebooks: [nb],
  };
  const updated = findOrCreateDailyJournalEntry(payload, '2026-12-03').payload;
  const grid = buildCalendarMonthGrid(2026, 11, updated.notebooks, '2026-12-14');

  assert.equal(grid.length, 42);
  const todayCell = grid.find((c) => c.dateKey === '2026-12-14');
  assert.ok(todayCell);
  assert.equal(todayCell.isToday, true);
  assert.equal(todayCell.entries.length, 1);

  const dec3Cell = grid.find((c) => c.dateKey === '2026-12-03');
  assert.ok(dec3Cell);
  assert.equal(dec3Cell.entries.length, 1);
  assert.equal(countTotalJournalEntries(updated.notebooks), 2);
});

test('validates passwords and strips private journals from public notebook lists', () => {
  assert.equal(validateVaultPassword('123').ok, false);
  assert.equal(validateVaultPassword('    ').ok, false);
  assert.equal(validateVaultPassword('safe-pass').ok, true);

  assert.equal(formatLocalDateKey(new Date(2026, 11, 14)), '2026-12-14');
  assert.ok(formatDisplayDateLabel('2026-12-14').includes('2026'));

  const pub = { ...createPrivateJournalNotebook('Public Study', 'diary', 'pure-white'), isPrivateJournal: false };
  const priv = createPrivateJournalNotebook('Secret', 'journal', 'warm-paper');
  const filtered = stripPrivateNotebooksFromPublicList([pub, priv]);
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].title, 'Public Study');
});

test('supports separate same-date entries per journal book and persists defaultNotebookId in encrypted payload', async () => {
  const decemberDiary = createPrivateJournalNotebook(
    'December Diary',
    'diary',
    'warm-paper',
    undefined,
    '2026-12-23'
  );
  const habitTracker = createPrivateJournalNotebook(
    'Habit Tracker',
    'journal-planner',
    'pure-white',
    undefined,
    '2026-12-22'
  );

  const payload: PrivateVaultPayload = {
    version: 1,
    defaultTemplate: 'diary',
    defaultTheme: 'warm-paper',
    defaultNotebookId: decemberDiary.id,
    notebooks: [decemberDiary, habitTracker],
  };

  // Strict per-book lookup: Habit Tracker does not yet have Dec 23
  assert.ok(findDailyJournalEntry(payload.notebooks, '2026-12-23', decemberDiary.id));
  assert.equal(findDailyJournalEntry(payload.notebooks, '2026-12-23', habitTracker.id), null);

  // Creating Dec 23 inside Habit Tracker keeps December Diary's Dec 23 untouched,
  // uses Habit Tracker's own defaultTemplate, and updates defaultNotebookId.
  const created = findOrCreateDailyJournalEntry(payload, '2026-12-23', {
    notebookId: habitTracker.id,
  });
  assert.equal(created.created, true);
  assert.equal(created.notebookId, habitTracker.id);
  assert.equal(created.payload.defaultNotebookId, habitTracker.id);

  const updatedHabit = created.payload.notebooks.find((n) => n.id === habitTracker.id)!;
  const updatedDiary = created.payload.notebooks.find((n) => n.id === decemberDiary.id)!;
  const habitDec23 = updatedHabit.pages.find((p) => p.entryDate === '2026-12-23')!;
  const diaryDec23 = updatedDiary.pages.find((p) => p.entryDate === '2026-12-23')!;

  assert.equal(habitDec23.template, 'journal-planner');
  assert.equal(diaryDec23.template, 'diary');
  assert.notEqual(habitDec23.id, diaryDec23.id);

  // Both entries appear together in unified calendar lookup and month grid
  const allDec23 = findAllDailyJournalEntries(created.payload.notebooks, '2026-12-23');
  assert.equal(allDec23.length, 2);

  const grid = buildCalendarMonthGrid(2026, 11, created.payload.notebooks, '2026-12-23');
  const dec23Cell = grid.find((c) => c.dateKey === '2026-12-23');
  assert.ok(dec23Cell);
  assert.equal(dec23Cell.entries.length, 2);
  assert.equal(countTotalJournalEntries(created.payload.notebooks), 3);

  // defaultNotebookId survives encrypt/decrypt round-trip
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(new ArrayBuffer(16)));
  const saltB64 = Buffer.from(salt).toString('base64');
  const key = await deriveVaultAesKey('multi-book-pass', salt, 10_000);
  const record = await encryptVaultPayload(key, created.payload, saltB64, 10_000);
  const decrypted = await decryptVaultPayload(key, record);
  assert.equal(decrypted.defaultNotebookId, habitTracker.id);
});

