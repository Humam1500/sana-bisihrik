import type { AnalysisResult, MaqamId } from "@/lib/types";
import { ACTIVE_MAQAMAT, MAQAM_BY_ID } from "@/lib/maqamat";
import { buildScale, describeTonic } from "@/lib/scale";
import type { RefObject } from "react";
import MaqamTimeline from "./MaqamTimeline";
import ScaleStaff from "./ScaleStaff";
import styles from "./ResultPanel.module.css";

interface Props {
  result: AnalysisResult;
  /** مشغّل الصوت، حتى الخط الزمني يتنقّل ويعرض مكان التشغيل */
  playerRef?: RefObject<HTMLAudioElement | null>;
}

const percent = (v: number) => `${Math.round(v * 100)}٪`;

export default function ResultPanel({ result, playerRef }: Props) {
  const maqam = MAQAM_BY_ID[result.maqam];
  const tonic = describeTonic(result.tonic.note);
  const scale =
    result.scale ?? (maqam.semitones ? buildScale(result.tonic.note, maqam.semitones) : []);

  // مدة الخط الزمني: من السيرفر، وإلا من نهاية آخر فترة
  const timelineDuration =
    result.duration ?? Math.max(0, ...(result.segments ?? []).map((s) => s.end));

  const probs = ACTIVE_MAQAMAT.map((m) => ({
    id: m.id as MaqamId,
    name: m.name,
    value: result.probabilities[m.id] ?? (m.id === result.maqam ? result.confidence : 0),
  })).sort((a, b) => b.value - a.value);

  return (
    <section aria-labelledby="result-title" className={styles.section}>
      <h2 id="result-title" className="visually-hidden">
        نتيجة التحليل
      </h2>

      <div className={styles.cards}>
        <div className={styles.card}>
          <span className={styles.cardLabel}>المقام</span>
          <span className={styles.cardValue}>{maqam.name}</span>
        </div>
        <div className={styles.card}>
          <span className={styles.cardLabel}>الطبقة (القرار)</span>
          <span className={styles.cardValue}>
            {tonic.arabic}{" "}
            <span className={styles.cardSub}>
              {tonic.solfege}
              {result.tonic.hz ? ` · ${result.tonic.hz.toFixed(1)} Hz` : ""}
            </span>
          </span>
        </div>
        <div className={styles.card}>
          <span className={styles.cardLabel}>ثقة المودل</span>
          <span className={styles.cardValue}>{percent(result.confidence)}</span>
        </div>
      </div>

      {timelineDuration > 0 && result.segments && result.segments.length > 0 && (
        <div className={styles.block}>
          <h3 className={styles.blockTitle}>المقامات عبر التسجيل</h3>
          <MaqamTimeline
            segments={result.segments}
            chunks={result.chunks ?? []}
            duration={timelineDuration}
            mainMaqam={result.maqam}
            playerRef={playerRef}
          />
        </div>
      )}

      {scale.length > 0 && (
        <div className={styles.block}>
          <h3 className={styles.blockTitle}>السلّم</h3>
          <ScaleStaff scale={scale} tonicNote={result.tonic.note} maqamName={maqam.name} />
        </div>
      )}

      <div className={styles.block}>
        <h3 className={styles.blockTitle}>احتمالات المودل</h3>
        <ul className={styles.probs}>
          {probs.map((p) => (
            <li key={p.id} className={styles.prob}>
              <span className={styles.probName}>{p.name}</span>
              <span className={styles.probTrack} aria-hidden="true">
                <span
                  className={`${styles.probBar} ${p.id === result.maqam ? styles.probTop : ""}`}
                  style={{ width: `${Math.max(p.value * 100, 1)}%` }}
                />
              </span>
              <span className={styles.probValue}>{percent(p.value)}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
