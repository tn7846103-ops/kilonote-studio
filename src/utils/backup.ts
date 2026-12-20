import {
  clearAllData,
  getAllAssets,
  getAllFlashcards,
  getAllFolders,
  getAllNotebooks,
  getAllPages,
  getDb,
  getSettings,
} from '../db/storage';
import { AssetRecord, BackupBundle, SerializedAssetRecord } from '../types/models';

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function exportWorkspaceBackup(): Promise<{
  notebookCount: number;
  pageCount: number;
  assetCount: number;
}> {
  const [folders, notebooks, pages, assets, flashcards, settings] = await Promise.all([
    getAllFolders(),
    getAllNotebooks(),
    getAllPages(),
    getAllAssets(),
    getAllFlashcards(),
    getSettings(),
  ]);

  const serializedAssets: SerializedAssetRecord[] = assets.map((a) => ({
    id: a.id,
    kind: a.kind,
    mimeType: a.mimeType,
    name: a.name,
    dataBase64: arrayBufferToBase64(a.data),
    width: a.width,
    height: a.height,
    pageCount: a.pageCount,
    createdAt: a.createdAt,
  }));

  const bundle: BackupBundle = {
    app: 'KiloNote Studio',
    version: 1,
    exportedAt: Date.now(),
    folders,
    notebooks,
    pages,
    assets: serializedAssets,
    flashcards,
    settings,
  };

  const json = JSON.stringify(bundle);
  const blob = new Blob([json], { type: 'application/json' });
  const dateStr = new Date().toISOString().slice(0, 10);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `kilonote-backup-${dateStr}.kilonote.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return {
    notebookCount: notebooks.length,
    pageCount: pages.length,
    assetCount: assets.length,
  };
}

export async function importWorkspaceBackup(
  file: File,
  mode: 'merge' | 'replace'
): Promise<{ notebookCount: number; pageCount: number; flashcardCount: number }> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<BackupBundle>;

  if (
    parsed.app !== 'KiloNote Studio' ||
    !Array.isArray(parsed.notebooks) ||
    !Array.isArray(parsed.pages)
  ) {
    throw new Error('File sao lưu không đúng định dạng KiloNote Studio.');
  }

  if (mode === 'replace') {
    await clearAllData();
  }

  const db = await getDb();
  const tx = db.transaction(
    ['folders', 'notebooks', 'pages', 'assets', 'flashcards', 'settings'],
    'readwrite'
  );

  for (const folder of parsed.folders ?? []) {
    await tx.objectStore('folders').put(folder);
  }
  for (const nb of parsed.notebooks) {
    await tx.objectStore('notebooks').put(nb);
  }
  for (const page of parsed.pages) {
    await tx.objectStore('pages').put(page);
  }
  for (const sa of parsed.assets ?? []) {
    const asset: AssetRecord = {
      id: sa.id,
      kind: sa.kind,
      mimeType: sa.mimeType,
      name: sa.name,
      data: base64ToArrayBuffer(sa.dataBase64),
      width: sa.width,
      height: sa.height,
      pageCount: sa.pageCount,
      createdAt: sa.createdAt,
    };
    await tx.objectStore('assets').put(asset);
  }
  for (const fc of parsed.flashcards ?? []) {
    await tx.objectStore('flashcards').put(fc);
  }
  if (parsed.settings) {
    await tx.objectStore('settings').put(parsed.settings);
  }

  await tx.done;

  return {
    notebookCount: parsed.notebooks.length,
    pageCount: parsed.pages.length,
    flashcardCount: parsed.flashcards?.length ?? 0,
  };
}
