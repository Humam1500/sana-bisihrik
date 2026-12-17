/**
 * مراحل مسار التحليل — نفس الترتيب اللي يمشي بيه المودل (melody_extractor/api.py):
 * المقام (MERT) يتحدد قبل القرار، لأن القرار ينختار حسب المقام.
 */
export type PipelineStageId = "input" | "denoise" | "pitch" | "tonic" | "features" | "result";

export interface PipelineStage {
  id: PipelineStageId;
  /** العنوان الكامل */
  title: string;
  /** عنوان قصير يناسب مركز الدائرة */
  short: string;
  /** ناتج المرحلة */
  output: string;
}

export const PIPELINE: PipelineStage[] = [
  { id: "input", title: "إدخال الصوت", short: "إدخال الصوت", output: "إشارة صوتية" },
  { id: "denoise", title: "إزالة الضوضاء", short: "إزالة الضوضاء", output: "صوت نظيف" },
  { id: "pitch", title: "استخراج الـ Pitch Contour", short: "تتبّع النغمة", output: "منحنى النغمة (Hz)" },
  { id: "features", title: "استخراج الميزات بـ MERT", short: "تصنيف المقام", output: "المقام + الاحتمالات" },
  { id: "tonic", title: "التقطيع واستخراج نغمة القرار", short: "تحديد القرار", output: "المقاطع + الطبقة" },
  { id: "result", title: "عرض النتائج", short: "عرض النتائج", output: "المقام والطبقة والسلّم" },
];

export const STAGE_INDEX: Record<PipelineStageId, number> = Object.fromEntries(
  PIPELINE.map((s, i) => [s.id, i]),
) as Record<PipelineStageId, number>;

export function isStageId(v: unknown): v is PipelineStageId {
  return typeof v === "string" && v in STAGE_INDEX;
}

/** رقم المرحلة، مثل 03 */
export function stageNumber(i: number) {
  return String(i + 1).padStart(2, "0");
}
