/**
 * The opener's stock clips. Each clip has a fixed file name under
 * public/assets/stock-footage/<scene>/; until that file exists the opener shows a
 * clearly labelled placeholder (see FootageClip). Licensed clips from Envato
 * Elements go in those paths; the checklist is renders/stock-footage-checklist.md.
 *
 * Per-clip settings:
 *   from        seconds into the source clip to start
 *   rate        playback speed (e.g. 0.6 for slow motion when the source is 50/60 fps)
 *   focus       object-position per format, so each format is reframed, not just cropped
 *   grade       gentle colour adjustment; skin tones stay natural (no purple wash)
 *   zoom        slow camera push [start, end] scale
 */
export type Grade = { brightness?: number; contrast?: number; saturate?: number; warmth?: number };
export type Clip = {
  id: string;
  file: string;
  shot: string;
  search: string;
  from: number;
  rate: number;
  focus: { land: string; port: string; square: string };
  grade: Grade;
  zoom: [number, number];
};

const DEFAULT_GRADE: Grade = { brightness: 0.96, contrast: 1.08, saturate: 1.04, warmth: 0.18 };

export const CLIPS: Record<string, Clip> = {
  A1: {
    id: 'A1',
    file: 'assets/stock-footage/scene1-atmosphere/A1-congregation-hands-raised.mp4',
    shot: 'Wide: large congregation worshipping, hands raised, warm stage light, slow camera move',
    search: 'african church worship cinematic',
    from: 0,
    rate: 0.8,
    focus: { land: '50% 45%', port: '50% 40%', square: '50% 42%' },
    grade: { ...DEFAULT_GRADE, warmth: 0.22 },
    zoom: [1.04, 1.12],
  },
  B1: {
    id: 'B1',
    file: 'assets/stock-footage/scene2-human-story/B1-woman-worshipping-eyes-closed.mp4',
    shot: 'Close-up: woman worshipping with her eyes closed',
    search: 'woman praying close up cinematic',
    from: 0,
    rate: 0.7,
    focus: { land: '55% 35%', port: '50% 32%', square: '52% 34%' },
    grade: DEFAULT_GRADE,
    zoom: [1.06, 1.1],
  },
  B2: {
    id: 'B2',
    file: 'assets/stock-footage/scene2-human-story/B2-people-praying-together.mp4',
    shot: 'Medium: people praying together',
    search: 'church congregation praying together',
    from: 0,
    rate: 0.8,
    focus: { land: '50% 40%', port: '45% 40%', square: '48% 40%' },
    grade: DEFAULT_GRADE,
    zoom: [1.1, 1.05],
  },
  B3: {
    id: 'B3',
    file: 'assets/stock-footage/scene2-human-story/B3-joyful-gratitude.mp4',
    shot: 'Close-up: joyful person expressing gratitude, praising God',
    search: 'joyful woman praising god',
    from: 0,
    rate: 0.8,
    focus: { land: '50% 35%', port: '50% 30%', square: '50% 33%' },
    grade: DEFAULT_GRADE,
    zoom: [1.05, 1.1],
  },
  B4: {
    id: 'B4',
    file: 'assets/stock-footage/scene2-human-story/B4-congregation-singing.mp4',
    shot: 'Wide: congregation singing together / people embracing',
    search: 'church congregation singing',
    from: 0,
    rate: 0.8,
    focus: { land: '50% 45%', port: '50% 45%', square: '50% 45%' },
    grade: DEFAULT_GRADE,
    zoom: [1.12, 1.06],
  },
  C1: {
    id: 'C1',
    file: 'assets/stock-footage/scene3-revelation/C1-hands-lifted-light.mp4',
    shot: 'Hands lifted in prayer against warm backlight, space for text',
    search: 'hands lifted in prayer',
    from: 0,
    rate: 0.6,
    focus: { land: '50% 50%', port: '50% 55%', square: '50% 52%' },
    grade: { ...DEFAULT_GRADE, brightness: 0.85 },
    zoom: [1.03, 1.1],
  },
};
