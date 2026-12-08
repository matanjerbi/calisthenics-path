// אילו שרירים עובדים בכל תרגיל — לפי מסלול, עם חריגים לתרגילים ספציפיים.
// בעזרת זה מחשבים את כל קבוצות השריר שפעילות בתחנה (מתנאי המעבר שלה), בנפרד מ"האתגר החדש".
import { EX } from './exercises.js';
import { FOCUS } from './focus.js';

const BY_TRACK = {
  push: ['chest', 'triceps', 'shoulders'],
  dip: ['chest', 'triceps', 'shoulders'],
  pull: ['lats', 'biceps', 'forearms'],
  row: ['lats', 'traps', 'biceps'],
  legs: ['quads', 'glutes', 'calves'],
  core: ['abs'],
  lsit: ['abs', 'triceps', 'shoulders'],
  hs: ['shoulders', 'traps', 'forearms', 'abs'],
  hspu: ['shoulders', 'triceps', 'traps'],
  fl: ['lats', 'abs', 'forearms'],
  bl: ['biceps', 'lats', 'lowerback', 'glutes'],
  planche: ['shoulders', 'chest', 'triceps', 'abs', 'forearms'],
  flag: ['obliques', 'shoulders', 'lats'],
  mu: ['lats', 'chest', 'triceps', 'biceps', 'shoulders'],
};
const BY_EX = {
  support_hold: ['triceps', 'shoulders', 'traps'],
  dead_hang: ['forearms', 'lats'],
  scap_pull: ['traps', 'lats'],
  german_hang: ['shoulders', 'chest', 'biceps'],
  plank: ['abs', 'shoulders'],
  hollow: ['abs'],
  hanging_knee_raise: ['abs', 'forearms'],
  hanging_leg_raise: ['abs', 'obliques', 'forearms'],
  bulgarian_split_squat: ['quads', 'glutes', 'hamstrings'],
  frog_stand: ['shoulders', 'forearms', 'triceps'],
  planche_lean: ['shoulders', 'chest', 'forearms'],
  vertical_flag: ['obliques', 'shoulders'],
  cartwheel_bail: ['shoulders'],
  full_bl: ['biceps', 'lats', 'lowerback', 'glutes', 'hamstrings', 'chest'],
  straddle_bl: ['biceps', 'lats', 'lowerback', 'glutes', 'chest'],
  vsit: ['abs', 'triceps', 'shoulders', 'hamstrings'],
};

export const musclesOf = (exId) => BY_EX[exId] || BY_TRACK[EX[exId].track] || [];

// כל השרירים שעובדים בתחנה, מהנפוץ לנדיר (כמה תרגילים בתחנה מפעילים אותם)
export function activeFor(st) {
  const count = {};
  for (const c of st.c) for (const m of musclesOf(c.ex)) count[m] = (count[m] || 0) + 1;
  for (const m of FOCUS[st.id].main) count[m] = count[m] || 1; // האתגר תמיד חלק מהפעילים
  return Object.keys(count).sort((a, b) => count[b] - count[a]);
}
