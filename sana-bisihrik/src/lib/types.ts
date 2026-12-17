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
}

export type AnalysisStatus = "idle" | "analyzing" | "done" | "error";
