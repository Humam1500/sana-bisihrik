import type { ScaleNote } from "./types";

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"] as const;
const SOLFEGE = ["دو", "ري", "مي", "فا", "صول", "لا", "سي"] as const;
const NATURAL_PC = [0, 2, 4, 5, 7, 9, 11];

/** أسماء الدرجات العربية في ديوان الراست (حسب البُعد عن الراست بأنصاف التون) */
const LOWER_NAMES: Record<number, string> = {
  0: "راست",
  0.5: "نيم زركلاه",
  1: "زركلاه",
  1.5: "تيك زركلاه",
  2: "دوكاه",
  2.5: "نيم كرد",
  3: "كرد",
  3.5: "سيكاه",
  4: "بوسليك",
  5: "جهاركاه",
  5.5: "نيم حجاز",
  6: "حجاز",
  6.5: "تيك حجاز",
  7: "نوى",
  7.5: "نيم حصار",
  8: "حصار",
  8.5: "تيك حصار",
  9: "حسيني",
  9.5: "نيم عجم",
  10: "عجم",
  10.5: "أوج",
  11: "ماهور",
  11.5: "تيك ماهور",
};

/** أسماء الديوان الثاني المعروفة */
const UPPER_NAMES: Record<number, string> = {
  0: "كردان",
  1: "شهناز",
  2: "محيّر",
  3: "سنبلة",
  3.5: "بزرك",
};

export interface ParsedNote {
  letterIndex: number;
  accidental: number;
  octave: number | null;
  /** pitch class من 0 (C) إلى 11 (B) */
  pc: number;
}

/** يقرأ نغمة مثل "D3" أو "Bb2" أو "C#4" أو "E♭" */
export function parseNote(note: string): ParsedNote {
  const m = note.trim().match(/^([A-Ga-g])(#|♯|b|♭)?(-?\d+)?$/);
  if (!m) throw new Error(`صيغة نغمة غير معروفة: ${note}`);
  const letterIndex = LETTERS.indexOf(m[1].toUpperCase() as (typeof LETTERS)[number]);
  const accidental = m[2] === "#" || m[2] === "♯" ? 1 : m[2] ? -1 : 0;
  const pc = (((NATURAL_PC[letterIndex] + accidental) % 12) + 12) % 12;
  return { letterIndex, accidental, octave: m[3] ? Number(m[3]) : null, pc };
}

function accidentalSymbol(acc: number): string {
  if (acc === -0.5) return "½♭"; // نصف بيمول (ربع تون)
  if (acc === 0.5) return "½♯"; // نصف دييز
  if (acc === 1) return "♯";
  if (acc === -1) return "♭";
  if (acc === 2) return "𝄪";
  if (acc === -2) return "𝄫";
  return "";
}

/** الدرجات تحت الراست (القرارات المنخفضة) */
const BELOW_NAMES: Record<number, string> = {
  [-5]: "يكاه",
  [-4]: "قرار حصار",
  [-3]: "عشيران",
  [-2]: "عجم عشيران",
  [-1]: "كوشت",
  [-1.5]: "عراق",
};

/**
 * بُعد القرار عن الراست. القرارات من لا إلى سي (عشيران، عجم عشيران…)
 * تُعتبر تحت الراست، مثل ما هو متعارف بالموسيقى العربية.
 */
function tonicOffsetFromRast(pc: number): number {
  return pc >= 9 ? pc - 12 : pc;
}

function arabicName(absFromRast: number): string {
  if (absFromRast < 0) return BELOW_NAMES[absFromRast] ?? `قرار ${LOWER_NAMES[absFromRast + 12] ?? ""}`;
  if (absFromRast >= 12) {
    const pc = absFromRast - 12;
    return UPPER_NAMES[pc] ?? `جواب ${LOWER_NAMES[pc] ?? ""}`;
  }
  return LOWER_NAMES[absFromRast] ?? "";
}

/** اسم القرار بالعربي + السولفيج، مثل { arabic: "دوكاه", solfege: "ري" } */
export function describeTonic(note: string) {
  const t = parseNote(note);
  return {
    arabic: arabicName(tonicOffsetFromRast(t.pc)),
    solfege: SOLFEGE[t.letterIndex] + accidentalSymbol(t.accidental),
    western: LETTERS[t.letterIndex] + accidentalSymbol(t.accidental),
  };
}

/**
 * يبني السلّم من القرار ودرجات المقام.
 * كل درجة تأخذ الحرف التالي (سلّم سباعي)، والعلامة تُحسب حسب الحاجة.
 */
export function buildScale(tonicNote: string, semitones: number[]): ScaleNote[] {
  const t = parseNote(tonicNote);
  const base = tonicOffsetFromRast(t.pc);
  return semitones.map((s, k) => {
    const li = (t.letterIndex + k) % 7;
    const abs = base + s;
    const pc = ((abs % 12) + 12) % 12;
    let acc = pc - NATURAL_PC[li];
    if (acc > 6) acc -= 12;
    if (acc < -6) acc += 12;
    const sym = accidentalSymbol(acc);
    return {
      arabic: arabicName(abs),
      solfege: SOLFEGE[li] + sym,
      western: LETTERS[li] + sym,
      semitones: s,
      step: k === 0 ? null : s - semitones[k - 1],
    };
  });
}

/** يقرأ العلامة من اسم مثل "E½♭" → -0.5 */
function parseAccidental(western: string): number {
  const s = western.slice(1);
  if (s.includes("½♭")) return -0.5;
  if (s.includes("½♯")) return 0.5;
  if (s.includes("𝄪")) return 2;
  if (s.includes("𝄫")) return -2;
  if (s.includes("♯") || s.includes("#")) return 1;
  if (s.includes("♭") || s.includes("b")) return -1;
  return 0;
}

export interface StaffNote {
  /** موقع النغمة على المدرج بأنصاف المسافات: 0 = الخط السفلي (مي4 بمفتاح صول) */
  position: number;
  /** العلامة: -0.5 = نصف بيمول، 1 = دييز… */
  accidental: number;
}

export interface StaffLayout {
  notes: StaffNote[];
  /** تحويل الأوكتاف المكتوب على المفتاح: 0، 8 (أوكتاف تحت)، 15، أو -8 (أوكتاف فوق) */
  octaveMark: 0 | 8 | 15 | -8;
}

/**
 * يحسب مواقع درجات السلّم على مدرج مفتاح صول.
 * إذا السلّم واطي هوايه (صوت رجالي مثلاً) نكتبه أوكتاف أعلى ونأشر المفتاح بـ 8،
 * مثل نوتة الگيتار.
 */
export function layoutStaff(tonicNote: string, scale: ScaleNote[]): StaffLayout {
  const t = parseNote(tonicNote);
  const E4 = 4 * 7 + 2;
  let diatonic = (t.octave ?? 4) * 7 + t.letterIndex;
  let prevLetter = t.letterIndex;

  const raw = scale.map((n, k) => {
    const li = LETTERS.indexOf(n.western[0] as (typeof LETTERS)[number]);
    if (k > 0) diatonic += li >= 0 ? (li - prevLetter + 7) % 7 || 7 : 1;
    if (li >= 0) prevLetter = li;
    return { position: diatonic - E4, accidental: parseAccidental(n.western) };
  });

  // نوسّط السلّم على المدرج (الخط الوسطي = 4)
  const mean = raw.reduce((s, n) => s + n.position, 0) / Math.max(raw.length, 1);
  const shiftOctaves = Math.max(-1, Math.min(2, Math.round((4 - mean) / 7)));
  const octaveMark = (shiftOctaves === 0 ? 0 : shiftOctaves === 1 ? 8 : shiftOctaves === 2 ? 15 : -8) as StaffLayout["octaveMark"];

  return {
    notes: raw.map((n) => ({ ...n, position: n.position + shiftOctaves * 7 })),
    octaveMark,
  };
}

/** البعد بالتون: 1 → ½ ، 1.5 → ¾ ، 2 → 1 ، 3 → 1½ */
export function formatStep(step: number): string {
  const quarters = Math.round(step * 2); // عدد أرباع التون
  const whole = Math.floor(quarters / 4);
  const frac = ["", "¼", "½", "¾"][quarters % 4];
  if (whole === 0) return frac || "0";
  return `${whole}${frac}`;
}
