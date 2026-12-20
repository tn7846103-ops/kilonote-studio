import { PaperColor, PaperTemplate, PenStyle, ShapeType } from '../types/models';

export interface CoverDesign {
  id: string;
  name: string;
  bg: string;
  accent: string;
  spine: string;
  textColor: string;
  pattern: 'minimal' | 'grid' | 'stripes' | 'dots' | 'arch' | 'wave';
}

export const COVER_DESIGNS: CoverDesign[] = [
  {
    id: 'pastel-mint',
    name: 'Bạc hà pastel',
    bg: '#CBE8DC',
    accent: '#4C9A82',
    spine: '#98CCB8',
    textColor: '#1E463B',
    pattern: 'grid',
  },
  {
    id: 'sakura',
    name: 'Hoa anh đào',
    bg: '#F8D9E0',
    accent: '#C96C84',
    spine: '#E7B0BD',
    textColor: '#5B2534',
    pattern: 'dots',
  },
  {
    id: 'kraft',
    name: 'Giấy Kraft',
    bg: '#D6B995',
    accent: '#7D5A3B',
    spine: '#B5926B',
    textColor: '#3E2B1B',
    pattern: 'stripes',
  },
  {
    id: 'midnight-navy',
    name: 'Xanh đêm',
    bg: '#1F2F46',
    accent: '#D4A857',
    spine: '#142032',
    textColor: '#F5EFE0',
    pattern: 'arch',
  },
  {
    id: 'sage-grid',
    name: 'Xanh xô thơm',
    bg: '#D3DBC8',
    accent: '#5C6F4D',
    spine: '#AAB79A',
    textColor: '#2D3A24',
    pattern: 'grid',
  },
  {
    id: 'lavender',
    name: 'Oải hương',
    bg: '#DED5F2',
    accent: '#7661A8',
    spine: '#BEB0DF',
    textColor: '#362958',
    pattern: 'wave',
  },
  {
    id: 'terracotta',
    name: 'Đất nung',
    bg: '#E2A48E',
    accent: '#8E412E',
    spine: '#C67E66',
    textColor: '#4A1F14',
    pattern: 'arch',
  },
  {
    id: 'sky-blue',
    name: 'Bầu trời',
    bg: '#CBE1F4',
    accent: '#4276A8',
    spine: '#9FC2E0',
    textColor: '#1B3857',
    pattern: 'dots',
  },
  {
    id: 'cream-minimal',
    name: 'Kem tối giản',
    bg: '#F3ECE0',
    accent: '#8A7B67',
    spine: '#DFD2BE',
    textColor: '#3A3228',
    pattern: 'minimal',
  },
  {
    id: 'obsidian',
    name: 'Đen Obsidian',
    bg: '#23262A',
    accent: '#63C2B2',
    spine: '#15171A',
    textColor: '#EEF2F6',
    pattern: 'stripes',
  },
];

export interface PaperColorConfig {
  id: PaperColor;
  name: string;
  bg: string;
  line: string;
  lineStrong: string;
  margin: string;
  text: string;
  isDark: boolean;
}

export const PAPER_COLORS: Record<PaperColor, PaperColorConfig> = {
  white: {
    id: 'white',
    name: 'Trắng sáng',
    bg: '#FFFFFF',
    line: '#E2E8F0',
    lineStrong: '#CBD5E1',
    margin: '#F1A7A7',
    text: '#1E293B',
    isDark: false,
  },
  cream: {
    id: 'cream',
    name: 'Kem dịu mắt',
    bg: '#FCF8EE',
    line: '#E7DFCE',
    lineStrong: '#D4C8AF',
    margin: '#E5A39B',
    text: '#2B2620',
    isDark: false,
  },
  warm: {
    id: 'warm',
    name: 'Vàng ấm',
    bg: '#F7EFE0',
    line: '#DFD3BD',
    lineStrong: '#C8B99D',
    margin: '#D99187',
    text: '#2F271E',
    isDark: false,
  },
  mint: {
    id: 'mint',
    name: 'Bạc hà nhạt',
    bg: '#F2F9F5',
    line: '#D0E5D9',
    lineStrong: '#B4D3C1',
    margin: '#DC9FA6',
    text: '#1E3328',
    isDark: false,
  },
  dark: {
    id: 'dark',
    name: 'Nền tối',
    bg: '#1E2228',
    line: '#2E343E',
    lineStrong: '#3F4755',
    margin: '#784C52',
    text: '#F1F5F9',
    isDark: true,
  },
};

export const PAPER_COLOR_LIST: PaperColorConfig[] = Object.values(PAPER_COLORS);

export const PAPER_TEMPLATES: { id: PaperTemplate; name: string; desc: string }[] = [
  { id: 'blank', name: 'Trắng trơn', desc: 'Tự do phác thảo' },
  { id: 'ruled', name: 'Kẻ ngang', desc: 'Ghi chép hàng ngày (28px)' },
  { id: 'wide-ruled', name: 'Kẻ ngang thưa', desc: 'Chữ viết thoáng (38px)' },
  { id: 'grid', name: 'Caro ô vuông', desc: 'Toán, biểu đồ, kỹ thuật' },
  { id: 'dotted', name: 'Chấm Dot', desc: 'Bullet journal & sơ đồ' },
  { id: 'cornell', name: 'Cornell', desc: 'Ghi chú học tập hiệu quả' },
  { id: 'todo', name: 'Checklist', desc: 'Danh sách việc cần làm' },
];

export const DEFAULT_PEN_COLORS = [
  '#1F2421',
  '#1D4ED8',
  '#0F766E',
  '#DC2626',
  '#7C3AED',
  '#EA580C',
  '#DB2777',
  '#F8FAFC',
];

export const DEFAULT_HIGHLIGHTER_COLORS = [
  '#FDE047',
  '#86EFAC',
  '#93C5FD',
  '#F9A8D4',
  '#FDBA74',
  '#D8B4FE',
];

export const DEFAULT_LASER_COLORS = [
  '#FF2D55',
  '#00E5FF',
  '#FFD60A',
  '#30D158',
  '#BF5AF2',
  '#FF6B00',
];

export const PEN_STYLES: { id: PenStyle; name: string; desc: string }[] = [
  { id: 'ballpoint', name: 'Bút bi', desc: 'Nét đều, rõ ràng' },
  { id: 'fountain', name: 'Bút máy', desc: 'Thanh đậm theo lực/tốc độ' },
  { id: 'brush', name: 'Bút lông', desc: 'Mềm mại, biểu cảm' },
  { id: 'pencil', name: 'Bút chì', desc: 'Vân chì phác thảo' },
];

export const SHAPE_TYPES: { id: ShapeType; name: string }[] = [
  { id: 'line', name: 'Đường thẳng' },
  { id: 'arrow', name: 'Mũi tên' },
  { id: 'rect', name: 'Chữ nhật' },
  { id: 'roundRect', name: 'Bo góc' },
  { id: 'ellipse', name: 'Hình elip' },
  { id: 'triangle', name: 'Tam giác' },
  { id: 'star', name: 'Ngôi sao' },
];

export const FONT_FAMILIES = [
  { label: 'Hiện đại (Be Vietnam Pro)', value: '"Be Vietnam Pro", system-ui, sans-serif' },
  { label: 'Viết tay (Patrick Hand)', value: '"Patrick Hand", cursive, sans-serif' },
  { label: 'Cổ điển (Georgia)', value: 'Georgia, Cambria, serif' },
  { label: 'Mã lệnh (Monospace)', value: 'ui-monospace, SFMono-Regular, Consolas, monospace' },
];

export interface TapeStyle {
  id: string;
  name: string;
  bg: string;
  stripe?: string;
  dot?: string;
  border: string;
  textColor: string;
  pattern: 'solid' | 'stripe' | 'dot';
}

export const TAPE_STYLES: TapeStyle[] = [
  {
    id: 'pastel-yellow',
    name: 'Vàng pastel',
    bg: '#FDE68A',
    border: '#EAB308',
    textColor: '#713F12',
    pattern: 'solid',
  },
  {
    id: 'washi-pink',
    name: 'Hồng washi',
    bg: '#FBCFE8',
    stripe: 'rgba(219, 39, 119, 0.16)',
    border: '#EC4899',
    textColor: '#831843',
    pattern: 'stripe',
  },
  {
    id: 'mint-tape',
    name: 'Xanh bạc hà',
    bg: '#A7F3D0',
    border: '#10B981',
    textColor: '#064E3B',
    pattern: 'solid',
  },
  {
    id: 'lavender-tape',
    name: 'Tím oải hương',
    bg: '#DDD6FE',
    dot: 'rgba(109, 40, 217, 0.25)',
    border: '#8B5CF6',
    textColor: '#4C1D95',
    pattern: 'dot',
  },
  {
    id: 'cream-stripe',
    name: 'Sọc kem',
    bg: '#F5EBDC',
    stripe: 'rgba(146, 108, 69, 0.22)',
    border: '#B48A5E',
    textColor: '#5C3D1E',
    pattern: 'stripe',
  },
  {
    id: 'sky-dot',
    name: 'Chấm bi xanh',
    bg: '#BAE6FD',
    dot: 'rgba(2, 132, 199, 0.25)',
    border: '#0EA5E9',
    textColor: '#0C4A6E',
    pattern: 'dot',
  },
];

export function getTapeStyle(id: string): TapeStyle {
  return TAPE_STYLES.find((t) => t.id === id) ?? TAPE_STYLES[0];
}

export function getCoverDesign(id: string): CoverDesign {
  return COVER_DESIGNS.find((c) => c.id === id) ?? COVER_DESIGNS[0];
}

export interface StickerDef {
  id: string;
  name: string;
  category: 'note' | 'badge' | 'icon' | 'tape';
  defaultWidth: number;
  defaultHeight: number;
  svg: string;
}

export const STICKER_CATALOG: StickerDef[] = [
  {
    id: 'sticky-yellow',
    name: 'Giấy nhớ vàng',
    category: 'note',
    defaultWidth: 140,
    defaultHeight: 140,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140"><rect x="6" y="10" width="128" height="124" rx="6" fill="#FEF08A" stroke="#EAB308" stroke-width="2"/><rect x="44" y="2" width="52" height="18" rx="3" fill="#FDE047" opacity="0.75"/><line x1="20" y1="48" x2="120" y2="48" stroke="#EAB308" stroke-width="1.5" opacity="0.35"/><line x1="20" y1="74" x2="120" y2="74" stroke="#EAB308" stroke-width="1.5" opacity="0.35"/><line x1="20" y1="100" x2="96" y2="100" stroke="#EAB308" stroke-width="1.5" opacity="0.35"/></svg>`,
  },
  {
    id: 'sticky-pink',
    name: 'Giấy nhớ hồng',
    category: 'note',
    defaultWidth: 140,
    defaultHeight: 140,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140"><rect x="6" y="10" width="128" height="124" rx="6" fill="#FCE7F3" stroke="#F472B6" stroke-width="2"/><rect x="44" y="2" width="52" height="18" rx="3" fill="#F9A8D4" opacity="0.75"/><line x1="20" y1="48" x2="120" y2="48" stroke="#EC4899" stroke-width="1.5" opacity="0.28"/><line x1="20" y1="74" x2="120" y2="74" stroke="#EC4899" stroke-width="1.5" opacity="0.28"/><line x1="20" y1="100" x2="96" y2="100" stroke="#EC4899" stroke-width="1.5" opacity="0.28"/></svg>`,
  },
  {
    id: 'sticky-mint',
    name: 'Giấy nhớ xanh',
    category: 'note',
    defaultWidth: 140,
    defaultHeight: 140,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140"><rect x="6" y="10" width="128" height="124" rx="6" fill="#D1FAE5" stroke="#34D399" stroke-width="2"/><rect x="44" y="2" width="52" height="18" rx="3" fill="#6EE7B7" opacity="0.7"/><line x1="20" y1="48" x2="120" y2="48" stroke="#10B981" stroke-width="1.5" opacity="0.28"/><line x1="20" y1="74" x2="120" y2="74" stroke="#10B981" stroke-width="1.5" opacity="0.28"/><line x1="20" y1="100" x2="96" y2="100" stroke="#10B981" stroke-width="1.5" opacity="0.28"/></svg>`,
  },
  {
    id: 'sticky-lavender',
    name: 'Giấy nhớ tím',
    category: 'note',
    defaultWidth: 140,
    defaultHeight: 140,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140"><rect x="6" y="10" width="128" height="124" rx="6" fill="#EDE9FE" stroke="#A78BFA" stroke-width="2"/><rect x="44" y="2" width="52" height="18" rx="3" fill="#C4B5FD" opacity="0.75"/><circle cx="24" cy="48" r="3" fill="#8B5CF6" opacity="0.5"/><circle cx="24" cy="74" r="3" fill="#8B5CF6" opacity="0.5"/><circle cx="24" cy="100" r="3" fill="#8B5CF6" opacity="0.5"/></svg>`,
  },
  {
    id: 'washi-pink',
    name: 'Washi hồng',
    category: 'tape',
    defaultWidth: 150,
    defaultHeight: 34,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 34"><polygon points="4,4 146,4 142,10 147,17 141,24 146,30 4,30 8,24 2,17 8,10" fill="#F9A8D4" opacity="0.8"/><path d="M20 4 L10 30 M40 4 L30 30 M60 4 L50 30 M80 4 L70 30 M100 4 L90 30 M120 4 L110 30" stroke="#FFFFFF" stroke-width="4" opacity="0.55"/></svg>`,
  },
  {
    id: 'washi-teal',
    name: 'Washi ngọc',
    category: 'tape',
    defaultWidth: 150,
    defaultHeight: 34,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 34"><polygon points="4,4 146,4 142,10 147,17 141,24 146,30 4,30 8,24 2,17 8,10" fill="#5EEAD4" opacity="0.8"/><circle cx="24" cy="17" r="4" fill="#FFFFFF" opacity="0.65"/><circle cx="50" cy="17" r="4" fill="#FFFFFF" opacity="0.65"/><circle cx="76" cy="17" r="4" fill="#FFFFFF" opacity="0.65"/><circle cx="102" cy="17" r="4" fill="#FFFFFF" opacity="0.65"/><circle cx="128" cy="17" r="4" fill="#FFFFFF" opacity="0.65"/></svg>`,
  },
  {
    id: 'washi-amber',
    name: 'Washi vàng',
    category: 'tape',
    defaultWidth: 150,
    defaultHeight: 34,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 34"><polygon points="4,4 146,4 142,10 147,17 141,24 146,30 4,30 8,24 2,17 8,10" fill="#FCD34D" opacity="0.82"/><line x1="12" y1="12" x2="138" y2="12" stroke="#FFFFFF" stroke-width="2" stroke-dasharray="6 6" opacity="0.75"/><line x1="12" y1="22" x2="138" y2="22" stroke="#FFFFFF" stroke-width="2" stroke-dasharray="6 6" opacity="0.75"/></svg>`,
  },
  {
    id: 'badge-important',
    name: 'Quan trọng!',
    category: 'badge',
    defaultWidth: 128,
    defaultHeight: 42,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 42"><rect x="2" y="2" width="124" height="38" rx="19" fill="#FEE2E2" stroke="#EF4444" stroke-width="2.5"/><text x="64" y="26" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="700" fill="#B91C1C">QUAN TRỌNG!</text></svg>`,
  },
  {
    id: 'badge-remember',
    name: 'Ghi nhớ',
    category: 'badge',
    defaultWidth: 112,
    defaultHeight: 40,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 112 40"><rect x="2" y="2" width="108" height="36" rx="10" fill="#DBEAFE" stroke="#3B82F6" stroke-width="2.5"/><text x="56" y="25" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="700" fill="#1D4ED8">GHI NHỚ</text></svg>`,
  },
  {
    id: 'badge-exam',
    name: 'Đề thi',
    category: 'badge',
    defaultWidth: 100,
    defaultHeight: 40,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 40"><rect x="2" y="2" width="96" height="36" rx="8" fill="#FEF3C7" stroke="#F59E0B" stroke-width="2.5"/><text x="50" y="25" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="700" fill="#B45309">ĐỀ THI</text></svg>`,
  },
  {
    id: 'badge-done',
    name: 'Hoàn thành',
    category: 'badge',
    defaultWidth: 122,
    defaultHeight: 40,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 122 40"><rect x="2" y="2" width="118" height="36" rx="18" fill="#D1FAE5" stroke="#10B981" stroke-width="2.5"/><text x="61" y="25" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="700" fill="#047857">HOÀN THÀNH</text></svg>`,
  },
  {
    id: 'badge-tip',
    name: 'Mẹo hay',
    category: 'badge',
    defaultWidth: 104,
    defaultHeight: 40,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 104 40"><rect x="2" y="2" width="100" height="36" rx="18" fill="#EDE9FE" stroke="#8B5CF6" stroke-width="2.5"/><text x="52" y="25" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="700" fill="#6D28D9">MẸO HAY</text></svg>`,
  },
  {
    id: 'badge-review',
    name: 'Ôn lại',
    category: 'badge',
    defaultWidth: 96,
    defaultHeight: 40,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 40"><rect x="2" y="2" width="92" height="36" rx="8" fill="#FFEDD5" stroke="#F97316" stroke-width="2.5"/><text x="48" y="25" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="700" fill="#C2410C">ÔN LẠI</text></svg>`,
  },
  {
    id: 'icon-star',
    name: 'Ngôi sao',
    category: 'icon',
    defaultWidth: 64,
    defaultHeight: 64,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M32 5 L40 22 L59 24 L45 38 L49 57 L32 47 L15 57 L19 38 L5 24 L24 22 Z" fill="#FDE047" stroke="#EAB308" stroke-width="3" stroke-linejoin="round"/></svg>`,
  },
  {
    id: 'icon-heart',
    name: 'Trái tim',
    category: 'icon',
    defaultWidth: 64,
    defaultHeight: 64,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M32 54 C32 54 9 39 9 21 C9 13 15 8 22 8 C27 8 30 11 32 15 C34 11 37 8 42 8 C49 8 55 13 55 21 C55 39 32 54 32 54 Z" fill="#FB7185" stroke="#E11D48" stroke-width="3" stroke-linejoin="round"/></svg>`,
  },
  {
    id: 'icon-bulb',
    name: 'Ý tưởng',
    category: 'icon',
    defaultWidth: 64,
    defaultHeight: 64,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M32 8 C21 8 14 16 14 26 C14 33 18 39 23 42 L23 49 L41 49 L41 42 C46 39 50 33 50 26 C50 16 43 8 32 8 Z" fill="#FEF08A" stroke="#CA8A04" stroke-width="3"/><rect x="24" y="49" width="16" height="6" rx="2" fill="#94A3B8"/><line x1="32" y1="2" x2="32" y2="5" stroke="#EAB308" stroke-width="3" stroke-linecap="round"/><line x1="10" y1="20" x2="6" y2="18" stroke="#EAB308" stroke-width="3" stroke-linecap="round"/><line x1="54" y1="20" x2="58" y2="18" stroke="#EAB308" stroke-width="3" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'icon-check',
    name: 'Dấu tích',
    category: 'icon',
    defaultWidth: 56,
    defaultHeight: 56,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56"><circle cx="28" cy="28" r="24" fill="#D1FAE5" stroke="#10B981" stroke-width="3"/><path d="M17 29 L25 37 L40 20" fill="none" stroke="#059669" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  },
  {
    id: 'icon-checkbox',
    name: 'Ô kiểm',
    category: 'icon',
    defaultWidth: 44,
    defaultHeight: 44,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 44"><rect x="4" y="4" width="36" height="36" rx="8" fill="#FFFFFF" stroke="#0F766E" stroke-width="3"/></svg>`,
  },
  {
    id: 'icon-alert',
    name: 'Chú ý',
    category: 'icon',
    defaultWidth: 56,
    defaultHeight: 56,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56"><path d="M28 6 L51 47 L5 47 Z" fill="#FEF3C7" stroke="#F59E0B" stroke-width="3" stroke-linejoin="round"/><line x1="28" y1="20" x2="28" y2="34" stroke="#B45309" stroke-width="4" stroke-linecap="round"/><circle cx="28" cy="41" r="2.5" fill="#B45309"/></svg>`,
  },
  {
    id: 'icon-arrow-curve',
    name: 'Mũi tên cong',
    category: 'icon',
    defaultWidth: 88,
    defaultHeight: 52,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 88 52"><path d="M8 40 C24 8, 56 8, 76 26" fill="none" stroke="#0F766E" stroke-width="4" stroke-linecap="round"/><path d="M64 26 L78 27 L73 14" fill="none" stroke="#0F766E" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  },
  {
    id: 'icon-book',
    name: 'Sách mở',
    category: 'icon',
    defaultWidth: 68,
    defaultHeight: 56,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 68 56"><path d="M6 12 Q20 6 34 14 Q48 6 62 12 L62 46 Q48 40 34 48 Q20 40 6 46 Z" fill="#E0F2FE" stroke="#0284C7" stroke-width="3" stroke-linejoin="round"/><line x1="34" y1="14" x2="34" y2="48" stroke="#0284C7" stroke-width="2.5"/></svg>`,
  },
  {
    id: 'icon-pencil',
    name: 'Bút chì',
    category: 'icon',
    defaultWidth: 64,
    defaultHeight: 64,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><g transform="rotate(-45 32 32)"><rect x="24" y="10" width="16" height="36" fill="#FDE047" stroke="#A16207" stroke-width="2.5"/><rect x="24" y="6" width="16" height="8" rx="2" fill="#FDA4AF" stroke="#BE123C" stroke-width="2"/><polygon points="24,46 40,46 32,58" fill="#FDE68A" stroke="#A16207" stroke-width="2"/><polygon points="29,53 35,53 32,58" fill="#334155"/></g></svg>`,
  },
  {
    id: 'icon-clock',
    name: 'Đồng hồ',
    category: 'icon',
    defaultWidth: 60,
    defaultHeight: 60,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60"><circle cx="30" cy="30" r="24" fill="#FFFFFF" stroke="#475569" stroke-width="3"/><line x1="30" y1="30" x2="30" y2="16" stroke="#0F766E" stroke-width="3.5" stroke-linecap="round"/><line x1="30" y1="30" x2="41" y2="34" stroke="#334155" stroke-width="3" stroke-linecap="round"/><circle cx="30" cy="30" r="3" fill="#0F766E"/></svg>`,
  },
  {
    id: 'icon-flower',
    name: 'Hoa nhỏ',
    category: 'icon',
    defaultWidth: 60,
    defaultHeight: 60,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60"><circle cx="30" cy="17" r="9" fill="#FBCFE8"/><circle cx="42" cy="26" r="9" fill="#FBCFE8"/><circle cx="37" cy="40" r="9" fill="#FBCFE8"/><circle cx="23" cy="40" r="9" fill="#FBCFE8"/><circle cx="18" cy="26" r="9" fill="#FBCFE8"/><circle cx="30" cy="30" r="8" fill="#FDE047"/></svg>`,
  },
  {
    id: 'icon-leaf',
    name: 'Lá xanh',
    category: 'icon',
    defaultWidth: 60,
    defaultHeight: 60,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60"><path d="M12 48 C12 24 28 10 50 10 C50 32 36 48 12 48 Z" fill="#86EFAC" stroke="#15803D" stroke-width="2.5" stroke-linejoin="round"/><path d="M14 46 L42 18" stroke="#15803D" stroke-width="2.5" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'icon-pin',
    name: 'Ghim giấy',
    category: 'icon',
    defaultWidth: 52,
    defaultHeight: 56,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 52 56"><circle cx="26" cy="18" r="12" fill="#EF4444" stroke="#991B1B" stroke-width="2.5"/><circle cx="22" cy="14" r="3" fill="#FCA5A5"/><path d="M24 30 L26 52 L28 30 Z" fill="#64748B"/></svg>`,
  },
  {
    id: 'icon-target',
    name: 'Mục tiêu',
    category: 'icon',
    defaultWidth: 60,
    defaultHeight: 60,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60"><circle cx="30" cy="30" r="24" fill="#FEE2E2" stroke="#EF4444" stroke-width="3"/><circle cx="30" cy="30" r="15" fill="#FFFFFF" stroke="#EF4444" stroke-width="3"/><circle cx="30" cy="30" r="6" fill="#EF4444"/></svg>`,
  },
  {
    id: 'icon-sparkle',
    name: 'Lấp lánh',
    category: 'icon',
    defaultWidth: 56,
    defaultHeight: 56,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56"><path d="M28 4 L33 23 L52 28 L33 33 L28 52 L23 33 L4 28 L23 23 Z" fill="#FDE047" stroke="#EAB308" stroke-width="2" stroke-linejoin="round"/></svg>`,
  },
];

export function getStickerById(id: string): StickerDef | undefined {
  return STICKER_CATALOG.find((s) => s.id === id);
}

export function stickerSvgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
