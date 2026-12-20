import { openDB, DBSchema, IDBPDatabase } from 'idb';
import {
  AssetRecord,
  DEFAULT_PAGE_HEIGHT,
  DEFAULT_PAGE_WIDTH,
  Flashcard,
  Folder,
  Notebook,
  Page,
  UserSettings,
} from '../types/models';
import { DEFAULT_HIGHLIGHTER_COLORS, DEFAULT_PEN_COLORS } from '../constants/templates';

interface KiloNoteDB extends DBSchema {
  folders: {
    key: string;
    value: Folder;
  };
  notebooks: {
    key: string;
    value: Notebook;
    indexes: { 'by-folder': string };
  };
  pages: {
    key: string;
    value: Page;
    indexes: { 'by-notebook': string };
  };
  assets: {
    key: string;
    value: AssetRecord;
  };
  flashcards: {
    key: string;
    value: Flashcard;
    indexes: { 'by-notebook': string };
  };
  settings: {
    key: string;
    value: UserSettings;
  };
}

const DB_NAME = 'kilonote-studio-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<KiloNoteDB>> | null = null;

export function getDb(): Promise<IDBPDatabase<KiloNoteDB>> {
  if (!dbPromise) {
    dbPromise = openDB<KiloNoteDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('folders')) {
          db.createObjectStore('folders', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('notebooks')) {
          const store = db.createObjectStore('notebooks', { keyPath: 'id' });
          store.createIndex('by-folder', 'folderId');
        }
        if (!db.objectStoreNames.contains('pages')) {
          const store = db.createObjectStore('pages', { keyPath: 'id' });
          store.createIndex('by-notebook', 'notebookId');
        }
        if (!db.objectStoreNames.contains('assets')) {
          db.createObjectStore('assets', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('flashcards')) {
          const store = db.createObjectStore('flashcards', { keyPath: 'id' });
          store.createIndex('by-notebook', 'notebookId');
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

// ---------- Folders ----------
export async function getAllFolders(): Promise<Folder[]> {
  const db = await getDb();
  const list = await db.getAll('folders');
  return list.sort((a, b) => a.createdAt - b.createdAt);
}

export async function saveFolder(folder: Folder): Promise<void> {
  const db = await getDb();
  await db.put('folders', folder);
}

export async function deleteFolder(folderId: string): Promise<void> {
  const db = await getDb();
  const notebooks = await db.getAll('notebooks');
  const tx = db.transaction(['folders', 'notebooks'], 'readwrite');
  for (const nb of notebooks) {
    if (nb.folderId === folderId) {
      await tx.objectStore('notebooks').put({ ...nb, folderId: null });
    }
  }
  await tx.objectStore('folders').delete(folderId);
  await tx.done;
}

// ---------- Notebooks ----------
export async function getAllNotebooks(): Promise<Notebook[]> {
  const db = await getDb();
  const list = await db.getAll('notebooks');
  return list.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getNotebook(id: string): Promise<Notebook | undefined> {
  const db = await getDb();
  return db.get('notebooks', id);
}

export async function saveNotebook(notebook: Notebook): Promise<void> {
  const db = await getDb();
  await db.put('notebooks', notebook);
}

export async function deleteNotebookCascade(notebookId: string): Promise<void> {
  const db = await getDb();
  const pages = await db.getAllFromIndex('pages', 'by-notebook', notebookId);
  const cards = await db.getAllFromIndex('flashcards', 'by-notebook', notebookId);
  const assetIdsToCheck = new Set<string>();
  for (const p of pages) {
    if (p.pdfBg) assetIdsToCheck.add(p.pdfBg.assetId);
    for (const img of p.images) assetIdsToCheck.add(img.assetId);
  }

  const tx = db.transaction(['notebooks', 'pages', 'flashcards'], 'readwrite');
  await tx.objectStore('notebooks').delete(notebookId);
  for (const p of pages) {
    await tx.objectStore('pages').delete(p.id);
  }
  for (const c of cards) {
    await tx.objectStore('flashcards').delete(c.id);
  }
  await tx.done;

  // Clean up unreferenced assets
  if (assetIdsToCheck.size > 0) {
    const remainingPages = await db.getAll('pages');
    const stillUsed = new Set<string>();
    for (const p of remainingPages) {
      if (p.pdfBg) stillUsed.add(p.pdfBg.assetId);
      for (const img of p.images) stillUsed.add(img.assetId);
    }
    const assetTx = db.transaction('assets', 'readwrite');
    for (const aid of assetIdsToCheck) {
      if (!stillUsed.has(aid)) {
        await assetTx.store.delete(aid);
      }
    }
    await assetTx.done;
  }
}

// ---------- Pages ----------
export async function getAllPages(): Promise<Page[]> {
  const db = await getDb();
  return db.getAll('pages');
}

export async function getPagesByNotebook(notebookId: string): Promise<Page[]> {
  const db = await getDb();
  const pages = await db.getAllFromIndex('pages', 'by-notebook', notebookId);
  return pages.sort((a, b) => a.order - b.order);
}

export async function getPage(pageId: string): Promise<Page | undefined> {
  const db = await getDb();
  return db.get('pages', pageId);
}

export async function savePage(page: Page): Promise<void> {
  const db = await getDb();
  await db.put('pages', page);
}

export async function savePages(pages: Page[]): Promise<void> {
  const db = await getDb();
  const tx = db.transaction('pages', 'readwrite');
  for (const p of pages) {
    await tx.store.put(p);
  }
  await tx.done;
}

export async function deletePage(pageId: string): Promise<void> {
  const db = await getDb();
  await db.delete('pages', pageId);
}

// ---------- Assets ----------
export async function getAllAssets(): Promise<AssetRecord[]> {
  const db = await getDb();
  return db.getAll('assets');
}

export async function saveAsset(asset: AssetRecord): Promise<void> {
  const db = await getDb();
  await db.put('assets', asset);
}

export async function getAsset(assetId: string): Promise<AssetRecord | undefined> {
  const db = await getDb();
  return db.get('assets', assetId);
}

export async function deleteAsset(assetId: string): Promise<void> {
  const db = await getDb();
  await db.delete('assets', assetId);
}

// ---------- Flashcards ----------
export async function getAllFlashcards(): Promise<Flashcard[]> {
  const db = await getDb();
  const cards = await db.getAll('flashcards');
  return cards.sort((a, b) => b.createdAt - a.createdAt);
}

export async function getFlashcardsByNotebook(notebookId: string): Promise<Flashcard[]> {
  const db = await getDb();
  const cards = await db.getAllFromIndex('flashcards', 'by-notebook', notebookId);
  return cards.sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveFlashcard(card: Flashcard): Promise<void> {
  const db = await getDb();
  await db.put('flashcards', card);
}

export async function deleteFlashcard(cardId: string): Promise<void> {
  const db = await getDb();
  await db.delete('flashcards', cardId);
}

// ---------- Settings ----------
export const DEFAULT_SETTINGS: UserSettings = {
  id: 'default',
  lastNotebookId: null,
  penColorPalette: [...DEFAULT_PEN_COLORS],
  highlighterPalette: [...DEFAULT_HIGHLIGHTER_COLORS],
  defaultPen: {
    style: 'fountain',
    color: '#1F2421',
    widths: [1.8, 3.2, 6],
    activeWidthSlot: 1,
  },
  defaultHighlighter: {
    color: '#FDE047',
    width: 20,
    opacity: 0.42,
    straightLine: true,
  },
};

export async function getSettings(): Promise<UserSettings> {
  const db = await getDb();
  const found = await db.get('settings', 'default');
  return found ?? DEFAULT_SETTINGS;
}

export async function saveSettings(settings: UserSettings): Promise<void> {
  const db = await getDb();
  await db.put('settings', settings);
}

// ---------- Bulk ops ----------
export async function clearAllData(): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(
    ['folders', 'notebooks', 'pages', 'assets', 'flashcards', 'settings'],
    'readwrite'
  );
  await Promise.all([
    tx.objectStore('folders').clear(),
    tx.objectStore('notebooks').clear(),
    tx.objectStore('pages').clear(),
    tx.objectStore('assets').clear(),
    tx.objectStore('flashcards').clear(),
    tx.objectStore('settings').clear(),
  ]);
  await tx.done;
}

// ---------- Initial Sample Data ----------
export async function seedInitialDataIfEmpty(): Promise<boolean> {
  const db = await getDb();
  const existingNotebooks = await db.count('notebooks');
  if (existingNotebooks > 0) return false;

  const now = Date.now();
  const studyFolderId = 'folder_hoc_tap';
  const personalFolderId = 'folder_ca_nhan';
  const sampleNbId = 'nb_huong_dan_kilonote';
  const page1Id = 'page_sample_1';
  const page2Id = 'page_sample_2';

  const folders: Folder[] = [
    { id: studyFolderId, name: 'Học tập', color: '#0F766E', createdAt: now - 2000 },
    { id: personalFolderId, name: 'Cá nhân', color: '#D97706', createdAt: now - 1000 },
  ];

  const notebook: Notebook = {
    id: sampleNbId,
    title: 'Sổ tay Mẫu — Hướng dẫn KiloNote',
    folderId: studyFolderId,
    coverId: 'pastel-mint',
    defaultTemplate: 'cornell',
    defaultPaperColor: 'cream',
    tags: ['hướng dẫn', 'mẫu', 'cornell'],
    favorite: true,
    hasPdf: false,
    createdAt: now,
    updatedAt: now,
    pageCount: 2,
  };

  const page1: Page = {
    id: page1Id,
    notebookId: sampleNbId,
    order: 0,
    template: 'cornell',
    paperColor: 'cream',
    width: DEFAULT_PAGE_WIDTH,
    height: DEFAULT_PAGE_HEIGHT,
    bookmarked: true,
    tags: ['bắt-đầu', 'tính-năng'],
    strokes: [
      // Gentle decorative underline under header
      {
        id: 'st_sample_1',
        tool: 'highlighter',
        penStyle: 'ballpoint',
        color: '#FDE047',
        width: 22,
        opacity: 0.45,
        createdAt: now,
        points: [
          { x: 56, y: 66, pressure: 0.6, timestamp: now },
          { x: 470, y: 66, pressure: 0.6, timestamp: now + 100 },
        ],
      },
      // Sample quick wave doodle in notes area
      {
        id: 'st_sample_2',
        tool: 'pen',
        penStyle: 'fountain',
        color: '#0F766E',
        width: 3,
        opacity: 1,
        createdAt: now,
        points: [
          { x: 268, y: 492, pressure: 0.4, timestamp: now },
          { x: 310, y: 476, pressure: 0.65, timestamp: now + 20 },
          { x: 356, y: 500, pressure: 0.72, timestamp: now + 40 },
          { x: 405, y: 478, pressure: 0.58, timestamp: now + 60 },
          { x: 455, y: 495, pressure: 0.45, timestamp: now + 80 },
          { x: 510, y: 482, pressure: 0.35, timestamp: now + 100 },
        ],
      },
    ],
    shapes: [
      {
        id: 'sh_sample_1',
        type: 'roundRect',
        x1: 258,
        y1: 230,
        x2: 734,
        y2: 332,
        strokeColor: '#0F766E',
        strokeWidth: 2,
        fillColor: '#E6F5F1',
        dashed: false,
        opacity: 1,
      },
      {
        id: 'sh_sample_2',
        type: 'arrow',
        x1: 245,
        y1: 540,
        x2: 318,
        y2: 540,
        strokeColor: '#EA580C',
        strokeWidth: 2.5,
        fillColor: null,
        dashed: false,
        opacity: 1,
      },
    ],
    textBoxes: [
      {
        id: 'tb_sample_title',
        x: 56,
        y: 36,
        width: 560,
        height: 52,
        text: 'Chào mừng đến với KiloNote Studio',
        fontSize: 28,
        fontFamily: '"Patrick Hand", cursive, sans-serif',
        color: '#1E463B',
        bgColor: 'transparent',
        bold: true,
        italic: false,
        align: 'left',
      },
      {
        id: 'tb_sample_cue',
        x: 42,
        y: 138,
        width: 170,
        height: 220,
        text: 'Gợi ý chính:\n• Thước kẻ bám mép\n• Khóa thu phóng\n• Băng che ôn bài\n• Flashcards\n• Nhập / Xuất PDF',
        fontSize: 15,
        fontFamily: '"Be Vietnam Pro", system-ui, sans-serif',
        color: '#334155',
        bgColor: 'transparent',
        bold: false,
        italic: false,
        align: 'left',
      },
      {
        id: 'tb_sample_box',
        x: 274,
        y: 246,
        width: 444,
        height: 74,
        text: 'Mẹo nhanh: Bấm nút Thước kẻ ở thanh trên để kéo/xoay thước. Khi dùng Bút hoặc Bút nhớ gần mép thước, nét sẽ tự bám thẳng tắp!',
        fontSize: 15,
        fontFamily: '"Be Vietnam Pro", system-ui, sans-serif',
        color: '#134E4A',
        bgColor: 'transparent',
        bold: false,
        italic: false,
        align: 'left',
      },
      {
        id: 'tb_sample_tape_hint',
        x: 262,
        y: 360,
        width: 470,
        height: 36,
        text: 'Bấm vào băng che bên dưới (chế độ Học / Bàn tay) để thử lật đáp án:',
        fontSize: 15,
        fontFamily: '"Be Vietnam Pro", system-ui, sans-serif',
        color: '#1F2421',
        bgColor: 'transparent',
        bold: true,
        italic: false,
        align: 'left',
      },
      {
        id: 'tb_sample_ans1',
        x: 262,
        y: 404,
        width: 420,
        height: 36,
        text: 'Định luật II Newton:   F = m × a   (N)',
        fontSize: 17,
        fontFamily: '"Be Vietnam Pro", system-ui, sans-serif',
        color: '#0F172A',
        bgColor: 'transparent',
        bold: true,
        italic: false,
        align: 'left',
      },
      {
        id: 'tb_sample_ans2',
        x: 262,
        y: 524,
        width: 460,
        height: 44,
        text: 'Bấm biểu tượng Ổ khóa trên thanh zoom để cố định trang giấy khi viết.',
        fontSize: 15,
        fontFamily: '"Be Vietnam Pro", system-ui, sans-serif',
        color: '#475569',
        bgColor: 'transparent',
        bold: false,
        italic: true,
        align: 'left',
      },
      {
        id: 'tb_sample_summary',
        x: 52,
        y: 966,
        width: 688,
        height: 92,
        text: 'Tóm tắt trang 1:\nMọi ghi chú, ảnh, PDF và Flashcard đều tự động lưu trong trình duyệt (IndexedDB). Bạn có thể sao lưu ra file .kilonote.json ở Kệ sổ tay hoặc xuất toàn bộ sổ ra file PDF.',
        fontSize: 14,
        fontFamily: '"Be Vietnam Pro", system-ui, sans-serif',
        color: '#334155',
        bgColor: 'transparent',
        bold: false,
        italic: false,
        align: 'left',
      },
    ],
    images: [],
    stickers: [
      {
        id: 'stk_sample_1',
        stickerId: 'badge-tip',
        x: 616,
        y: 34,
        width: 112,
        height: 42,
        rotation: -6,
      },
      {
        id: 'stk_sample_2',
        stickerId: 'icon-star',
        x: 700,
        y: 214,
        width: 48,
        height: 48,
        rotation: 12,
      },
      {
        id: 'stk_sample_3',
        stickerId: 'icon-bulb',
        x: 112,
        y: 378,
        width: 58,
        height: 58,
        rotation: -4,
      },
    ],
    tapes: [
      {
        id: 'tape_sample_1',
        x: 422,
        y: 398,
        width: 186,
        height: 36,
        styleId: 'washi-pink',
        revealed: false,
        label: 'Bấm để xem',
      },
      {
        id: 'tape_sample_2',
        x: 34,
        y: 526,
        width: 196,
        height: 38,
        styleId: 'mint-tape',
        revealed: false,
        label: 'Đáp án mẫu',
      },
    ],
    updatedAt: now,
  };

  const page2: Page = {
    id: page2Id,
    notebookId: sampleNbId,
    order: 1,
    template: 'grid',
    paperColor: 'white',
    width: DEFAULT_PAGE_WIDTH,
    height: DEFAULT_PAGE_HEIGHT,
    bookmarked: false,
    tags: ['caro', 'sticker'],
    strokes: [],
    shapes: [
      {
        id: 'sh_p2_1',
        type: 'rect',
        x1: 68,
        y1: 128,
        x2: 372,
        y2: 332,
        strokeColor: '#3B82F6',
        strokeWidth: 2,
        fillColor: '#EFF6FF',
        dashed: true,
        opacity: 1,
      },
    ],
    textBoxes: [
      {
        id: 'tb_p2_1',
        x: 68,
        y: 58,
        width: 480,
        height: 46,
        text: 'Trang 2 — Giấy Caro & Ghi chú tự do',
        fontSize: 25,
        fontFamily: '"Patrick Hand", cursive, sans-serif',
        color: '#1E293B',
        bgColor: 'transparent',
        bold: true,
        italic: false,
        align: 'left',
      },
      {
        id: 'tb_p2_2',
        x: 92,
        y: 162,
        width: 252,
        height: 138,
        text: 'Thử nghiệm:\n• Chọn công cụ Lasso để khoanh và di chuyển đối tượng\n• Dán ảnh trực tiếp bằng Ctrl+V\n• Mở ngăn Flashcard bên phải để ôn thẻ lật 3D',
        fontSize: 15,
        fontFamily: '"Be Vietnam Pro", system-ui, sans-serif',
        color: '#1E3A8A',
        bgColor: 'transparent',
        bold: false,
        italic: false,
        align: 'left',
      },
    ],
    images: [],
    stickers: [
      {
        id: 'stk_p2_1',
        stickerId: 'sticky-yellow',
        x: 456,
        y: 140,
        width: 170,
        height: 170,
        rotation: 4,
      },
      {
        id: 'stk_p2_2',
        stickerId: 'washi-teal',
        x: 466,
        y: 124,
        width: 150,
        height: 32,
        rotation: -3,
      },
      {
        id: 'stk_p2_3',
        stickerId: 'badge-done',
        x: 560,
        y: 56,
        width: 136,
        height: 44,
        rotation: 6,
      },
    ],
    tapes: [],
    updatedAt: now,
  };

  const flashcards: Flashcard[] = [
    {
      id: 'fc_sample_1',
      notebookId: sampleNbId,
      pageId: page1Id,
      front: 'Làm sao để kẻ đường thẳng bám sát thước kẻ?',
      back: 'Bật công cụ Thước kẻ ở thanh trên, xoay đến góc mong muốn (tự hút 0°/45°/90°), sau đó đặt Bút hoặc Bút nhớ gần mép trên/dưới thước rồi kéo.',
      tags: ['hướng dẫn'],
      rating: 'new',
      reviews: 0,
      lastReviewedAt: null,
      createdAt: now,
    },
    {
      id: 'fc_sample_2',
      notebookId: sampleNbId,
      pageId: page1Id,
      front: 'Nút Khóa thu phóng dùng để làm gì?',
      back: 'Cố định mức zoom và vị trí cuộn của trang giấy, ngăn thao tác cuộn/chụm tay vô tình làm trượt trang khi đang viết.',
      tags: ['hướng dẫn'],
      rating: 'new',
      reviews: 0,
      lastReviewedAt: null,
      createdAt: now + 10,
    },
    {
      id: 'fc_sample_3',
      notebookId: sampleNbId,
      pageId: page2Id,
      front: 'Cách sao lưu toàn bộ sổ tay sang máy khác?',
      back: 'Về Kệ sổ tay -> nhấn "Sao lưu JSON" để tải về file .kilonote.json (bao gồm cả ảnh và PDF). Dùng "Khôi phục JSON" để gộp hoặc thay thế dữ liệu.',
      tags: ['sao lưu'],
      rating: 'new',
      reviews: 0,
      lastReviewedAt: null,
      createdAt: now + 20,
    },
  ];

  const tx = db.transaction(
    ['folders', 'notebooks', 'pages', 'flashcards', 'settings'],
    'readwrite'
  );
  for (const f of folders) await tx.objectStore('folders').put(f);
  await tx.objectStore('notebooks').put(notebook);
  await tx.objectStore('pages').put(page1);
  await tx.objectStore('pages').put(page2);
  for (const fc of flashcards) await tx.objectStore('flashcards').put(fc);
  await tx.objectStore('settings').put(DEFAULT_SETTINGS);
  await tx.done;
  return true;
}
