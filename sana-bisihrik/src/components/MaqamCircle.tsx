import type { AnalysisStatus, MaqamId } from "@/lib/types";
import { MAQAMAT, MAQAM_BY_ID } from "@/lib/maqamat";
import { PIPELINE, STAGE_INDEX, stageNumber, type PipelineStageId } from "@/lib/pipeline";
import { describeTonic } from "@/lib/scale";
import styles from "./MaqamCircle.module.css";

const C = 300; // مركز الدائرة
const R_NODE = 220;
const R_LABEL = 274;
const R_STAGES = 178;

interface Props {
  status: AnalysisStatus;
  /** المرحلة الحالية من مسار التحليل (أو اللي توقف عندها عند الخطأ) */
  stage?: PipelineStageId | null;
  /** نواتج مختصرة يرسلها السيرفر مع بعض المراحل */
  stageDetails?: Partial<Record<PipelineStageId, string>>;
  maqam?: MaqamId;
  probabilities?: Partial<Record<MaqamId, number>>;
  tonicNote?: string;
}

/** موقع العنصر رقم i: يبدأ من الأعلى ويدور عكس عقارب الساعة (اتجاه القراءة العربية) */
function polar(i: number, r: number) {
  const angle = ((-90 - i * 45) * Math.PI) / 180;
  return { x: C + r * Math.cos(angle), y: C + r * Math.sin(angle) };
}

/** قوس المرحلة رقم i من ست مراحل، بنفس اتجاه الدوران */
function stageArc(i: number, r: number) {
  const span = 360 / PIPELINE.length;
  const gap = 5;
  const point = (deg: number) => {
    const a = (deg * Math.PI) / 180;
    return `${(C + r * Math.cos(a)).toFixed(2)} ${(C + r * Math.sin(a)).toFixed(2)}`;
  };
  const start = -90 - i * span - gap / 2;
  const end = -90 - (i + 1) * span + gap / 2;
  return `M ${point(start)} A ${r} ${r} 0 0 0 ${point(end)}`;
}

type StageState = "done" | "active" | "pending" | "failed";

export default function MaqamCircle({
  status,
  stage,
  stageDetails,
  maqam,
  probabilities,
  tonicNote,
}: Props) {
  const ranked = Object.entries(probabilities ?? {})
    .filter(([id, value]) => id in MAQAM_BY_ID && typeof value === "number" && Number.isFinite(value))
    .sort((a, b) => b[1] - a[1]);
  const primaryMaqam = (ranked[0]?.[0] as MaqamId | undefined) ?? maqam;
  const secondaryMaqam = ranked.length > 1 && ranked[0][1] - ranked[1][1] <= 0.1
    ? (ranked[1][0] as MaqamId)
    : undefined;
  const primaryIndex = primaryMaqam ? MAQAMAT.findIndex((m) => m.id === primaryMaqam) : -1;
  const secondaryIndex = secondaryMaqam ? MAQAMAT.findIndex((m) => m.id === secondaryMaqam) : -1;
  const primaryPoint = primaryIndex >= 0 ? polar(primaryIndex, R_NODE) : null;
  const secondaryPoint = secondaryIndex >= 0 ? polar(secondaryIndex, R_NODE) : null;
  const analyzing = status === "analyzing";
  const failed = status === "error";
  const stageIndex = stage ? STAGE_INDEX[stage] : -1;
  const showStages = stageIndex >= 0 && (analyzing || failed);
  const currentStage = stageIndex >= 0 ? PIPELINE[stageIndex] : null;

  const stageState = (i: number): StageState => {
    if (i < stageIndex) return "done";
    if (i === stageIndex) return failed ? "failed" : "active";
    return "pending";
  };
  const stageClass: Record<StageState, string> = {
    done: styles.stageDone,
    active: styles.stageActive,
    pending: styles.stagePending,
    failed: styles.stageFailed,
  };

  let centerTitle = "؟";
  let centerSub = "بانتظار التسجيل";
  if (analyzing) {
    centerTitle = "…";
    centerSub = "نستمع للّحن";
  } else if (status === "done" && primaryMaqam) {
    centerTitle = MAQAM_BY_ID[primaryMaqam].name;
    centerSub = tonicNote ? `على ${describeTonic(tonicNote).arabic}` : "";
  } else if (status === "error") {
    centerSub = "تعذّر التحليل";
  }

  const label =
    status === "done" && maqam
      ? `دائرة المقامات الثمانية لحروف صنع بسحرك، والمقام المكتشف هو ${MAQAM_BY_ID[maqam].name}`
      : "دائرة المقامات الثمانية لحروف صنع بسحرك";

  return (
    <div className={styles.wrap}>
      <svg viewBox="-24 -24 648 648" className={styles.svg} role="img" aria-label={label}>
        <circle cx={C} cy={C} r={R_NODE} fill="none" stroke="var(--border)" strokeWidth="1" />
        {showStages ? (
          <g aria-hidden="true">
            {PIPELINE.map((s, i) => (
              <path
                key={s.id}
                d={stageArc(i, R_STAGES)}
                className={`${styles.stageArc} ${stageClass[stageState(i)]}`}
              />
            ))}
          </g>
        ) : (
          <circle
            cx={C}
            cy={C}
            r={R_STAGES}
            fill="none"
            stroke="#3a4466"
            strokeWidth="10"
            strokeDasharray="1.5 21.8"
            className={analyzing ? styles.spin : undefined}
          />
        )}
        <circle cx={C} cy={C} r={150} fill="var(--surface-2)" stroke="var(--border)" strokeWidth="1" />

        {primaryPoint && status === "done" && (
          <line
            x1={C}
            y1={C}
            x2={primaryPoint.x}
            y2={primaryPoint.y}
            stroke="var(--accent)"
            strokeWidth="1.5"
            strokeDasharray="4 6"
          />
        )}
        {secondaryPoint && status === "done" && (
          <line x1={C} y1={C} x2={secondaryPoint.x} y2={secondaryPoint.y}
            stroke="var(--secondary-accent)" strokeWidth="2" strokeDasharray="4 6" />
        )}

        {showStages && currentStage ? (
          <g key={currentStage.id} className={styles.stageCenter}>
            <text x={C} y={C - 52} textAnchor="middle" className={failed ? styles.stageNumFailed : styles.stageNum}>
              {failed ? "توقف عند المرحلة" : "المرحلة"} {stageNumber(stageIndex)} / {stageNumber(PIPELINE.length - 1)}
            </text>
            <text x={C} y={C + 6} textAnchor="middle" className={styles.stageTitle}>
              {failed ? "تعذّر التحليل" : currentStage.short}
            </text>
            <text x={C} y={C + 48} textAnchor="middle" className={styles.centerSub}>
              {failed
                ? currentStage.short
                : stageDetails?.[currentStage.id]
                  ? `${currentStage.output}: ${stageDetails[currentStage.id]}`
                  : currentStage.output}
            </text>
          </g>
        ) : (
          <>
            <text x={C} y={C + 4} textAnchor="middle" className={styles.centerTitle}>
              {centerTitle}
            </text>
            <text x={C} y={C + 50} textAnchor="middle" className={styles.centerSub}>
              {centerSub}
            </text>
          </>
        )}

        {MAQAMAT.map((m, i) => {
          const p = polar(i, R_NODE);
          const l = polar(i, R_LABEL);
          const isSelected = status === "done" && m.id === primaryMaqam;
          const isSecondary = status === "done" && m.id === secondaryMaqam;
          const nodeClass = isSelected
            ? styles.nodeSelected
            : isSecondary
              ? styles.nodeSecondary
              : m.active
                ? styles.nodeActive
                : styles.nodeInactive;
          return (
            <g key={m.id} className={nodeClass}>
              {isSelected && (
                <circle cx={p.x} cy={p.y} r={46} fill="none" stroke="var(--accent)" strokeWidth="1" />
              )}
              {isSecondary && (
                <circle cx={p.x} cy={p.y} r={44} fill="none" stroke="var(--secondary-accent)" strokeWidth="1.5" />
              )}
              <circle cx={p.x} cy={p.y} r={isSelected ? 36 : 34} className={styles.nodeCircle} />
              <text x={p.x} y={p.y + 12} textAnchor="middle" className={styles.letter}>
                {m.letter}
              </text>
              <text x={l.x} y={l.y + 6} textAnchor="middle" className={styles.label}>
                {m.name}
              </text>
            </g>
          );
        })}
      </svg>

      <p className="visually-hidden" aria-live="polite">
        {showStages && currentStage
          ? `${failed ? "توقف التحليل عند" : "المرحلة"} ${stageIndex + 1} من ${PIPELINE.length}: ${currentStage.title}`
          : status === "done" && primaryMaqam
            ? `اكتمل التحليل: ${MAQAM_BY_ID[primaryMaqam].name}`
            : ""}
      </p>

      {showStages ? (
        <ol className={styles.steps} aria-label="مراحل التحليل">
          {PIPELINE.map((s, i) => {
            const state = stageState(i);
            return (
              <li
                key={s.id}
                className={`${styles.step} ${stageClass[state]}`}
                aria-current={state === "active" ? "step" : undefined}
              >
                <span className={styles.stepNum} aria-hidden="true">
                  {state === "done" ? "✓" : stageNumber(i)}
                </span>
                <span className={styles.stepText}>
                  <span className={styles.stepTitle}>{s.title}</span>
                  <span className={styles.stepOutput}>
                    {state === "done" && stageDetails?.[s.id]
                      ? `${s.output}: ${stageDetails[s.id]}`
                      : s.output}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      ) : (
        <div className={styles.legend}>
          <span className={styles.legendItem}>
            <span className={`${styles.dot} ${styles.dotActive}`} aria-hidden="true" />
            مُفعّل: {MAQAMAT.filter((m) => m.active).map((m) => m.name).join(" · ")}
          </span>
          <span className={styles.legendItem}>
            <span className={styles.dot} aria-hidden="true" />
            قريباً: {MAQAMAT.filter((m) => !m.active).map((m) => m.name).join(" · ")}
          </span>
        </div>
      )}
    </div>
  );
}
