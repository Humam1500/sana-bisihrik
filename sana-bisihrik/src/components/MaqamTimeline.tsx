"use client";

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { ACTIVE_MAQAMAT, MAQAM_BY_ID } from "@/lib/maqamat";
import type { ChunkProbabilities, MaqamId, MaqamSegment } from "@/lib/types";
import styles from "./MaqamTimeline.module.css";

interface Props {
  segments: MaqamSegment[];
  chunks: ChunkProbabilities[];
  duration: number;
  /** المقام العام للتسجيل */
  mainMaqam: MaqamId;
  playerRef?: RefObject<HTMLAudioElement | null>;
}

/** تحت هذي الثقة نأشّر الفترة كـ «غير أكيدة» (خط منقّط + نص) */
const LOW_CONFIDENCE = 0.4;

const percent = (v: number) => `${Math.round(v * 100)}٪`;

/** 75 → "1:15" */
export function formatClock(seconds: number) {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** العدد ويه المعدود: 2 → «مقامين»، 3–10 → «3 مقامات»، 11+ → «11 مقاماً» */
function countAr(n: number, dual: string, plural: string, singularAcc: string) {
  if (n === 2) return dual;
  return n <= 10 ? `${n} ${plural}` : `${n} ${singularAcc}`;
}

/** خطوة تدريج مناسبة حتى ما تزيد العلامات عن ~8 */
function tickStep(duration: number) {
  const steps = [5, 10, 15, 30, 60, 120, 300];
  return steps.find((s) => duration / s <= 8) ?? 600;
}

const pos = (t: number, duration: number) => `${(Math.min(Math.max(t / duration, 0), 1) * 100).toFixed(3)}%`;

export default function MaqamTimeline({ segments, chunks, duration, mainMaqam, playerRef }: Props) {
  const tracksRef = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState<number | null>(null);
  const [hover, setHover] = useState<{ seg: MaqamSegment; x: number } | null>(null);

  // صفوف المقامات: اللي ظهرت بالتسجيل أولاً (حسب مدتها)، بعدين الباقي
  const rows = useMemo(() => {
    const time = new Map<MaqamId, number>();
    for (const s of segments) time.set(s.maqam, (time.get(s.maqam) ?? 0) + (s.end - s.start));
    const ids = new Set<MaqamId>([...ACTIVE_MAQAMAT.map((m) => m.id), ...time.keys()]);
    return [...ids]
      .map((id) => ({ id, name: MAQAM_BY_ID[id].name, seconds: time.get(id) ?? 0 }))
      .sort((a, b) => b.seconds - a.seconds);
  }, [segments]);

  const heard = rows.filter((r) => r.seconds > 0);
  const ticks = useMemo(() => {
    const step = tickStep(duration);
    const out: number[] = [];
    for (let t = 0; t <= duration + 0.01; t += step) out.push(t);
    return out;
  }, [duration]);

  // مؤشر التشغيل: يتبع المشغّل (سلس أثناء التشغيل)
  useEffect(() => {
    const el = playerRef?.current;
    if (!el) return;
    let raf = 0;
    const sync = () => setNow(el.currentTime > 0 || !el.paused ? el.currentTime : null);
    const loop = () => {
      sync();
      raf = requestAnimationFrame(loop);
    };
    const onPlay = () => {
      cancelAnimationFrame(raf);
      loop();
    };
    const onPause = () => {
      cancelAnimationFrame(raf);
      sync();
    };
    sync();
    if (!el.paused) loop();
    el.addEventListener("play", onPlay);
    el.addEventListener("pause", onPause);
    el.addEventListener("seeked", sync);
    el.addEventListener("ended", onPause);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("play", onPlay);
      el.removeEventListener("pause", onPause);
      el.removeEventListener("seeked", sync);
      el.removeEventListener("ended", onPause);
    };
  }, [playerRef]);

  const current = now === null ? null : segments.find((s) => now >= s.start && now < s.end) ?? null;
  const canPlay = !!playerRef;

  function playFrom(t: number) {
    const el = playerRef?.current;
    if (!el) return;
    el.currentTime = Math.min(Math.max(t, 0), Math.max((el.duration || duration) - 0.05, 0));
    void el.play().catch(() => {});
  }

  /** الوقت من مكان الضغطة — الخط الزمني يمشي من اليمين لليسار مثل شريط المشغّل */
  function timeAt(clientX: number) {
    const r = tracksRef.current!.getBoundingClientRect();
    return ((r.right - clientX) / r.width) * duration;
  }

  const summary =
    heard.length <= 1
      ? `التسجيل كله على مقام ${heard[0]?.name ?? MAQAM_BY_ID[mainMaqam].name}`
      : `اللحن تنقّل بين ${countAr(heard.length, "مقامين", "مقامات", "مقاماً")} على ${countAr(
          segments.length,
          "فترتين",
          "فترات",
          "فترة",
        )}`;

  return (
    <div className={styles.wrap}>
      <p className={styles.summary}>{summary}</p>

      <div className={styles.chart}>
        {/* أسماء المقامات */}
        <ul className={styles.labels} aria-hidden="true">
          {rows.map((r) => (
            <li
              key={r.id}
              className={`${styles.label} ${r.id === mainMaqam ? styles.labelMain : ""} ${
                r.seconds === 0 ? styles.labelIdle : ""
              }`}
            >
              <span className={styles.labelName}>{r.name}</span>
              <span className={styles.labelTime}>{r.seconds > 0 ? formatClock(r.seconds) : "—"}</span>
            </li>
          ))}
        </ul>

        {/* المسارات */}
        <div
          ref={tracksRef}
          className={`${styles.tracks} ${canPlay ? styles.clickable : ""}`}
          onClick={(e) => canPlay && playFrom(timeAt(e.clientX))}
          onMouseLeave={() => setHover(null)}
          aria-hidden="true"
        >
          {rows.map((r) => (
            <div key={r.id} className={styles.track}>
              {/* الدليل: احتمال هذا المقام بكل مقطع */}
              {chunks.map((c, i) => {
                const p = c.probabilities[r.id] ?? 0;
                if (p < 0.05) return null;
                return (
                  <span
                    key={i}
                    className={styles.cell}
                    style={{
                      insetInlineStart: pos(c.start, duration),
                      width: `calc(${pos(c.end - c.start, duration)} - 2px)`,
                      opacity: p * 0.6,
                    }}
                  />
                );
              })}
              {/* الفترات المعتمدة */}
              {segments
                .filter((s) => s.maqam === r.id)
                .map((s) => (
                  <span
                    key={s.start}
                    className={`${styles.bar} ${s.confidence < LOW_CONFIDENCE ? styles.barLow : ""} ${
                      current === s ? styles.barNow : ""
                    }`}
                    style={{
                      insetInlineStart: pos(s.start, duration),
                      width: `calc(${pos(s.end - s.start, duration)} - 2px)`,
                    }}
                    onMouseEnter={(e) => {
                      const tr = tracksRef.current!.getBoundingClientRect();
                      const br = e.currentTarget.getBoundingClientRect();
                      setHover({ seg: s, x: tr.right - (br.left + br.width / 2) });
                    }}
                  />
                ))}
            </div>
          ))}

          {now !== null && <span className={styles.playhead} style={{ insetInlineStart: pos(now, duration) }} />}

          {hover && (
            <div className={styles.tooltip} style={{ insetInlineStart: hover.x }}>
              <strong>{MAQAM_BY_ID[hover.seg.maqam].name}</strong>
              <span className={styles.tipTime}>
                {formatClock(hover.seg.start)} – {formatClock(hover.seg.end)}
              </span>
              <span className={styles.tipRows}>
                {Object.entries(hover.seg.probabilities)
                  .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
                  .slice(0, 3)
                  .map(([id, v]) => (
                    <span key={id} className={styles.tipRow}>
                      <span>{MAQAM_BY_ID[id as MaqamId]?.name ?? id}</span>
                      <span>{percent(v ?? 0)}</span>
                    </span>
                  ))}
              </span>
            </div>
          )}
        </div>

        {/* محور الوقت */}
        <div className={styles.axis} aria-hidden="true">
          {ticks.map((t) => (
            <span key={t} className={styles.tick} style={{ insetInlineStart: pos(t, duration) }}>
              {formatClock(t)}
            </span>
          ))}
        </div>
      </div>

      <p className={styles.note}>
        <span className={styles.keyCell} /> احتمال المودل لكل 5 ثواني
        <span className={styles.keyBar} /> الفترة المعتمدة
        {canPlay && <span className={styles.hint}>اضغط على الخط الزمني حتى تسمع من ذاك المكان</span>}
      </p>

      {/* القائمة — نفس المعلومة كنص */}
      <ol className={styles.list}>
        {segments.map((s) => (
          <li key={s.start} className={`${styles.item} ${current === s ? styles.itemNow : ""}`}>
            <span className={styles.itemTime}>
              من <bdi>{formatClock(s.start)}</bdi> إلى <bdi>{formatClock(s.end)}</bdi>
            </span>
            <span className={styles.itemMaqam}>{MAQAM_BY_ID[s.maqam].name}</span>
            <span className={styles.itemConf}>
              ثقة {percent(s.confidence)}
              {s.confidence < LOW_CONFIDENCE && <span className={styles.lowTag}>غير أكيدة</span>}
            </span>
            {canPlay && (
              <button
                type="button"
                className={styles.play}
                onClick={() => playFrom(s.start)}
                aria-label={`تشغيل ${MAQAM_BY_ID[s.maqam].name} من ${formatClock(s.start)}`}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </button>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
