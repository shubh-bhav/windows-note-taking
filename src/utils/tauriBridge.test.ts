import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TauriWindowLike,
  createTauriDesktopBridge,
  installTauriDesktopBridge,
  isTauriRuntime,
} from './tauriBridge';
import { VellumDesktopBridge, arrayBufferToBase64 } from './storage';

test('installTauriDesktopBridge leaves Electron and browser runtimes untouched', () => {
  const browserWin: TauriWindowLike = {};
  assert.equal(isTauriRuntime(browserWin), false);
  assert.equal(installTauriDesktopBridge(browserWin), false);
  assert.equal(browserWin.vellumDesktop, undefined);

  const existingElectron = { isDesktop: true } as VellumDesktopBridge;
  const electronWin: TauriWindowLike = {
    vellumDesktop: existingElectron,
    __TAURI_INTERNALS__: {
      invoke: async <T>() => undefined as T,
    },
  };
  assert.equal(installTauriDesktopBridge(electronWin), false);
  assert.equal(electronWin.vellumDesktop, existingElectron);
});

test('installTauriDesktopBridge registers bridge when Tauri runtime is present', () => {
  const win: TauriWindowLike = {
    __TAURI__: {
      core: {
        invoke: async <T>() => ({ mode: 'default', folderPath: null }) as T,
      },
    },
  };
  assert.equal(isTauriRuntime(win), true);
  assert.equal(installTauriDesktopBridge(win), true);
  assert.equal(win.vellumDesktop?.isDesktop, true);
});

test('createTauriDesktopBridge maps all storage, meta, binary PDF, and dialog commands', async () => {
  const calls: Array<{ cmd: string; args?: Record<string, unknown> }> = [];
  const pdfBytes = new Uint8Array([37, 80, 68, 70, 45, 49, 46, 55]);
  const pdfBase64 = arrayBufferToBase64(pdfBytes.buffer);

  const bridge = createTauriDesktopBridge(async <T>(cmd: string, args?: Record<string, unknown>) => {
    calls.push({ cmd, args });
    if (cmd === 'get_pdf_asset') {
      return { id: 'a1', name: 'doc.pdf', dataBase64: pdfBase64 } as T;
    }
    if (cmd === 'get_meta') {
      return null as T;
    }
    if (cmd === 'open_document_file') {
      return {
        canceled: false,
        filePath: 'C:\\Notes\\doc.pdf',
        name: 'doc.pdf',
        mimeType: 'application/pdf',
        dataBase64: pdfBase64,
      } as T;
    }
    if (cmd === 'save_export_file') {
      return { canceled: false, filePath: 'C:\\Notes\\out.pdf' } as T;
    }
    return undefined as T;
  });

  await bridge.savePdfAsset({ id: 'a1', name: 'doc.pdf', data: pdfBytes });
  assert.equal(calls[0].cmd, 'save_pdf_asset');
  assert.deepEqual(calls[0].args, {
    payload: { id: 'a1', name: 'doc.pdf', dataBase64: pdfBase64 },
  });

  const fetched = await bridge.getPdfAsset('a1');
  assert.ok(fetched);
  assert.equal(fetched.name, 'doc.pdf');
  assert.deepEqual(Array.from(fetched.data), Array.from(pdfBytes));

  assert.equal(await bridge.getMeta('missing'), undefined);

  const exported = await bridge.saveExportFile!({
    kind: 'pdf',
    suggestedName: 'notes.pdf',
    data: pdfBytes,
  });
  assert.equal(exported.filePath, 'C:\\Notes\\out.pdf');

  await bridge.saveExportFile!({
    kind: 'note',
    suggestedName: 'backup.note',
    data: '{"hello":"world"}',
  });
  assert.deepEqual(calls[calls.length - 1].args, {
    payload: {
      kind: 'note',
      suggestedName: 'backup.note',
      textData: '{"hello":"world"}',
    },
  });

  const opened = await bridge.openDocumentFile!({ kind: 'pdf' });
  assert.equal(opened.canceled, false);
  if (!opened.canceled) {
    assert.equal(opened.name, 'doc.pdf');
    assert.deepEqual(Array.from(opened.data), Array.from(pdfBytes));
  }

  assert.ok(bridge.vault);
  await bridge.vault.setup({ password: 'pw', payloadJson: '{}', iterations: 210_000 });
  await bridge.vault.unlock({ password: 'pw', record: {} });
  await bridge.vault.encryptSession({ payloadJson: '{}', saltB64: 'c2FsdA==', iterations: 210_000 });
  await bridge.vault.changePassword({ currentRecord: {}, currentPassword: 'pw', newPassword: 'pw2' });
  await bridge.vault.lock();
  assert.deepEqual(
    calls.slice(-5).map((c) => c.cmd),
    ['vault_setup', 'vault_unlock', 'vault_encrypt_session', 'vault_change_password', 'vault_lock']
  );
});
