import type { MaqamId } from "./types";

export interface Maqam {
  id: MaqamId;
  /** الحرف من «صنع بسحرك» */
  letter: string;
  name: string;
  /** مفعّل بالمودل حالياً */
  active: boolean;
  /**
   * درجات السلّم بأنصاف التون من القرار إلى الجواب.
   * ربع التون = 0.5 (مثلاً 1.5 = ثلاثة أرباع تون في البيات).
   */
  semitones?: number[];
}

/** بترتيب حروف «صنع بسحرك» */
export const MAQAMAT: Maqam[] = [
  { id: "saba", letter: "ص", name: "صبا", active: false },
  {
    id: "nahawand",
    letter: "ن",
    name: "نهاوند",
    active: true,
    // صعوداً: الدرجة السابعة مرفوعة
    semitones: [0, 2, 3, 5, 7, 8, 11, 12],
  },
  {
    id: "ajam",
    letter: "ع",
    name: "عجم",
    active: true,
    semitones: [0, 2, 4, 5, 7, 9, 11, 12],
  },
  {
    id: "bayati",
    letter: "ب",
    name: "بيات",
    active: true,
    // الدرجة الثانية بربع تون: ¾ ثم ¾ تون
    semitones: [0, 1.5, 3, 5, 7, 8, 10, 12],
  },
  { id: "sikah", letter: "س", name: "سيكاه", active: false },
  {
    id: "hijaz",
    letter: "ح",
    name: "حجاز",
    active: true,
    semitones: [0, 1, 4, 5, 7, 8, 10, 12],
  },
  { id: "rast", letter: "ر", name: "راست", active: false },
  {
    id: "kurd",
    letter: "ك",
    name: "كرد",
    active: true,
    semitones: [0, 1, 3, 5, 7, 8, 10, 12],
  },
];

export const MAQAM_BY_ID: Record<MaqamId, Maqam> = Object.fromEntries(
  MAQAMAT.map((m) => [m.id, m]),
) as Record<MaqamId, Maqam>;

export const ACTIVE_MAQAMAT = MAQAMAT.filter((m) => m.active);
