export type PaperTemplate =
  | 'blank'
  | 'ruled'
  | 'wide-ruled'
  | 'grid'
  | 'dotted'
  | 'cornell'
  | 'todo';

export type PaperColor = 'white' | 'cream' | 'warm' | 'mint' | 'dark';

export type PenStyle = 'ballpoint' | 'fountain' | 'brush' | 'pencil';

export type EraserMode = 'stroke' | 'partial';

export type ShapeType =
  | 'line'
  | 'arrow'
  | 'rect'
  | 'roundRect'
  | 'ellipse'
  | 'triangle'
  | 'star';

export type ToolType =
  | 'pen'
  | 'highlighter'
  | 'laser'
  | 'eraser'
  | 'lasso'
  | 'shape'
  | 'text'
  | 'image'
  | 'sticker'
  | 'tape'
  | 'hand';

export type FlashcardRating = 'new' | 'again' | 'good' | 'easy';

export interface Folder {
  id: string;
  name: string;
  color: string;
  createdAt: number;
}

export interface Notebook {
  id: string;
  title: string;
  folderId: string | null;
  coverId: string;
  defaultTemplate: PaperTemplate;
  defaultPaperColor: PaperColor;
  tags: string[];
  favorite: boolean;
  hasPdf: boolean;
  createdAt: number;
  updatedAt: number;
  pageCount: number;
}

export interface StrokePoint {
  x: number;
  y: number;
  pressure: number;
  timestamp: number;
}

export interface Stroke {
  id: string;
  tool: 'pen' | 'highlighter';
  penStyle: PenStyle;
  color: string;
  width: number;
  opacity: number;
  points: StrokePoint[];
  createdAt: number;
}

export interface ShapeItem {
  id: string;
  type: ShapeType;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  strokeColor: string;
  strokeWidth: number;
  fillColor: string | null;
  dashed: boolean;
  opacity: number;
}

export interface TextBoxItem {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  fontSize: number;
  fontFamily: string;
  color: string;
  bgColor: string;
  bold: boolean;
  italic: boolean;
  align: 'left' | 'center' | 'right';
}

export interface ImageItem {
  id: string;
  assetId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
}

export interface StickerItem {
  id: string;
  stickerId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
}

export interface StudyTapeItem {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  styleId: string;
  revealed: boolean;
  label?: string;
}

export interface PdfBackgroundRef {
  assetId: string;
  pageIndex: number;
}

export interface Page {
  id: string;
  notebookId: string;
  order: number;
  template: PaperTemplate;
  paperColor: PaperColor;
  width: number;
  height: number;
  bookmarked: boolean;
  tags: string[];
  pdfBg?: PdfBackgroundRef;
  strokes: Stroke[];
  shapes: ShapeItem[];
  textBoxes: TextBoxItem[];
  images: ImageItem[];
  stickers: StickerItem[];
  tapes: StudyTapeItem[];
  updatedAt: number;
}

export interface AssetRecord {
  id: string;
  kind: 'image' | 'pdf';
  mimeType: string;
  name: string;
  data: ArrayBuffer;
  width?: number;
  height?: number;
  pageCount?: number;
  createdAt: number;
}

export interface Flashcard {
  id: string;
  notebookId: string;
  pageId: string | null;
  front: string;
  back: string;
  tags: string[];
  rating: FlashcardRating;
  reviews: number;
  lastReviewedAt: number | null;
  createdAt: number;
}

export interface RulerState {
  visible: boolean;
  x: number;
  y: number;
  angle: number; // degrees
  length: number;
  height: number;
}

export interface PenConfig {
  style: PenStyle;
  color: string;
  widths: [number, number, number];
  activeWidthSlot: 0 | 1 | 2;
}

export interface HighlighterConfig {
  color: string;
  width: number;
  opacity: number;
  straightLine: boolean;
}

export interface LaserConfig {
  color: string;
  width: number;
  durationSec: number; // 2..15 seconds
}

export interface LaserStroke {
  id: string;
  color: string;
  width: number;
  durationMs: number;
  points: StrokePoint[];
  finishedAt: number | null;
}

export interface EraserConfig {
  mode: EraserMode;
  size: number;
}

export interface ShapeConfig {
  type: ShapeType;
  strokeColor: string;
  strokeWidth: number;
  fillEnabled: boolean;
  fillColor: string;
  dashed: boolean;
}

export interface UserSettings {
  id: 'default';
  lastNotebookId: string | null;
  penColorPalette: string[];
  highlighterPalette: string[];
  defaultPen: PenConfig;
  defaultHighlighter: HighlighterConfig;
}

export interface SerializedAssetRecord {
  id: string;
  kind: 'image' | 'pdf';
  mimeType: string;
  name: string;
  dataBase64: string;
  width?: number;
  height?: number;
  pageCount?: number;
  createdAt: number;
}

export interface BackupBundle {
  app: 'KiloNote Studio';
  version: 1;
  exportedAt: number;
  folders: Folder[];
  notebooks: Notebook[];
  pages: Page[];
  assets: SerializedAssetRecord[];
  flashcards: Flashcard[];
  settings?: UserSettings;
}

export interface SelectionState {
  kind: 'none' | 'text' | 'image' | 'sticker' | 'tape' | 'lasso';
  id?: string;
  strokeIds?: string[];
  shapeIds?: string[];
  textBoxIds?: string[];
  imageIds?: string[];
  stickerIds?: string[];
  tapeIds?: string[];
  bounds?: { x: number; y: number; width: number; height: number };
}

export const DEFAULT_PAGE_WIDTH = 794; // A4 @ 96 DPI
export const DEFAULT_PAGE_HEIGHT = 1123;
