export type MaqamId =
  | "saba"
  | "nahawand"
  | "ajam"
  | "bayati"
  | "sikah"
  | "hijaz"
  | "rast"
  | "kurd";

export interface ScaleNote {
  /** الاسم العربي للدرجة، مثل دوكاه */
  arabic: string;
  /** الاسم بالسولفيج، مثل ري♭ */
  solfege: string;
  /** الاسم الغربي، مثل E♭ */
  western: string;
  /** البعد عن القرار بأنصاف التون */
  semitones: number;
  /** البعد عن الدرجة السابقة بأنصاف التون (null للقرار) */
  step: number | null;
}

/** شكل الرد اللي يرجعه سيرفر FastAPI من /predict */
export interface AnalysisResult {
  maqam: MaqamId;
  /** 0 → 1 */
  confidence: number;
  probabilities: Partial<Record<MaqamId, number>>;
  tonic: {
    /** مثل "D3" أو "Bb2" أو "C#4" */
    note: string;
    hz: number;
  };
  /** اختياري: إذا السيرفر رجّع السلّم جاهز. إذا لا، الواجهة تحسبه */
  scale?: ScaleNote[];
  /** مدة التسجيل بالثواني */
  duration?: number;
  /** أي مقام بأي جزء من التسجيل (بعد التنعيم) */
  segments?: MaqamSegment[];
  /** احتمالات المودل لكل مقطع (5 ثواني افتراضياً) — الدليل اللي انبنت عليه الفترات */
  chunks?: ChunkProbabilities[];
}

export interface MaqamSegment {
  /** بالثواني */
  start: number;
  end: number;
  maqam: MaqamId;
  /** متوسط احتمال هذا المقام على الفترة، 0 → 1 */
  confidence: number;
  probabilities: Partial<Record<MaqamId, number>>;
}

export interface ChunkProbabilities {
  start: number;
  end: number;
  probabilities: Partial<Record<MaqamId, number>>;
}

export type AnalysisStatus = "idle" | "analyzing" | "done" | "error";
