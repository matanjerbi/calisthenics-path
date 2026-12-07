// 28 תחנות על ההר. c = רשימת תנאי מעבר: [תרגיל, יעד]
export const ZONES = [
  { id: 1, he: 'עמק ההתחלה',     color: '#6fbf73', from: 1,  to: 5 },
  { id: 2, he: 'מדרון היסודות',  color: '#a5b84a', from: 6,  to: 10 },
  { id: 3, he: 'יער המאסל-אפ',   color: '#2f7d4f', from: 11, to: 15 },
  { id: 4, he: 'הצוקים',         color: '#a07a5a', from: 16, to: 20 },
  { id: 5, he: 'הרכס',           color: '#7d8ea3', from: 21, to: 25 },
  { id: 6, he: 'הפסגה',          color: '#e8f1ff', from: 26, to: 28 },
];

const S = (id, name, c, milestone) => ({ id, name, c: c.map(([ex, v]) => ({ ex, v })), milestone });

export const STATIONS = [
  S(1, 'מחנה הבסיס',    [['plank', 30], ['dead_hang', 20], ['squat', 15], ['incline_pushup', 10], ['support_hold', 10]]),
  S(2, 'נחל הפתיחה',    [['pushup', 10], ['scap_pull', 10], ['squat', 20], ['plank', 45], ['support_hold', 20]]),
  S(3, 'גשר העץ',       [['pushup', 15], ['pullup_negative', 3], ['incline_row', 10], ['support_hold', 30], ['hollow', 20]]),
  S(4, 'שביל האורנים',  [['pushup', 20], ['pullup', 3], ['dip_negative', 5], ['hanging_knee_raise', 10], ['plank', 60]]),
  S(5, 'שער העמק',      [['pullup', 5], ['dip', 5], ['horizontal_row', 8], ['bulgarian_split_squat', 8], ['tuck_lsit', 10], ['wall_walk', 10]]),

  S(6, 'מעלה הסלעים',   [['pullup', 8], ['dip', 10], ['pike_pushup', 10], ['german_hang', 15], ['planche_lean', 15]]),
  S(7, 'מעיין הכוח',    [['diamond_pushup', 10], ['hanging_leg_raise', 8], ['german_hang', 30], ['tuck_fl', 10], ['frog_stand', 10]]),
  S(8, 'תצפית הנשר',    [['pullup', 10], ['dip', 12], ['tuck_lsit', 30], ['planche_lean', 30], ['chest_wall_hs', 30], ['vertical_flag', 10]]),
  S(9, 'גבעת הרוח',     [['chest_to_bar', 3], ['straight_bar_dip', 5], ['tuck_fl', 20], ['tuck_bl', 10], ['frog_stand', 20], ['assisted_pistol', 5], ['cartwheel_bail', 3]]),
  S(10, 'קצה המדרון',   [['pullup', 12], ['chest_to_bar', 5], ['box_pike_pushup', 10], ['vertical_flag', 20], ['tuck_bl', 20], ['kickup', 5]]),

  S(11, 'כניסת היער',   [['low_bar_transition', 3], ['tuck_fl', 30], ['one_leg_lsit', 5], ['tuck_planche', 10], ['archer_pushup', 5]]),
  S(12, 'קרחת היער',    [['jumping_mu', 3], ['tuck_bl', 30], ['adv_tuck_fl', 5], ['box_pistol', 5], ['one_leg_box_pike', 5]]),
  S(13, 'שער המאסל-אפ', [['muscle_up', 1], ['lsit', 10], ['tuck_planche', 20], ['free_hs', 10]], '⚡ Muscle-up ראשון'),
  S(14, 'עץ האלון',     [['archer_pullup', 5], ['pullup', 15], ['adv_tuck_fl', 10], ['hspu_negative', 5], ['tuck_flag_negative', 3]]),
  S(15, 'יציאת היער',   [['muscle_up', 3], ['adv_tuck_bl', 10], ['tuck_planche', 30], ['low_box_pistol', 5], ['lsit', 20]]),

  S(16, 'צוק הנשר',     [['wall_hspu', 1], ['one_knee_flag', 5], ['pistol', 1], ['free_hs', 20]], '⬇️ HSPU ראשון + פיסטול'),
  S(17, 'מדף האבן',     [['muscle_up', 5], ['one_leg_fl', 5], ['straddle_bl', 3], ['adv_tuck_planche', 5], ['lsit', 30]]),
  S(18, 'מערת השקט',    [['one_leg_fl', 10], ['straddle_bl', 5], ['wall_hspu', 3], ['free_hs', 30]], '🤸 עמידת ידיים 30 שנ\''),
  S(19, 'סולם הצוקים',  [['adv_tuck_planche', 10], ['straddle_flag', 3], ['pistol', 5], ['towel_oap', 3]]),
  S(20, 'ראש הצוק',     [['full_bl', 5], ['straddle_flag', 5], ['straddle_fl', 3]], '🔙 Back lever מלא'),

  S(21, 'שביל הרכס',    [['straddle_fl', 5], ['oap_negative', 5], ['wall_hspu', 5], ['tuck_vsit', 10]]),
  S(22, 'אוכף הרוחות',  [['full_flag', 3], ['oap_negative', 10], ['straddle_planche', 3]]),
  S(23, 'מגדל הדגל',    [['full_flag', 5], ['straddle_planche', 5], ['full_fl', 3]], '🚩 דגל אדם מלא'),
  S(24, 'שיא הליבר',    [['full_fl', 5], ['free_hs', 45], ['free_hspu_negative', 3]], '➖ Front lever מלא'),
  S(25, 'צריח היד האחת', [['oap', 1], ['tuck_vsit', 20]], '🧗 מתח ביד אחת'),

  S(26, 'שדה השלג',     [['free_hspu', 1], ['vsit', 3]], '⬇️ HSPU חופשי'),
  S(27, 'קרחון הפלאנש', [['full_planche', 3], ['vsit', 5]]),
  S(28, 'הפסגה',        [['full_planche', 5]], '🏆 כל המיומנויות'),
];

export const zoneOf = (stationId) => ZONES.find((z) => stationId >= z.from && stationId <= z.to);
export const condKey = (stationId, exId) => `${stationId}:${exId}`;
