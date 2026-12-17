"use client";

import { useEffect, useId, useRef, useState, type RefObject } from "react";
import type { AnalysisStatus } from "@/lib/types";
import { PIPELINE, STAGE_INDEX, type PipelineStageId } from "@/lib/pipeline";
import { useRecorder } from "@/hooks/useRecorder";
import styles from "./UploadCard.module.css";

const MAX_BYTES = 20 * 1024 * 1024;

interface Props {
  status: AnalysisStatus;
  stage?: PipelineStageId | null;
  fileName: string | null;
  audio: Blob | null;
  error: string | null;
  onAudio: (blob: Blob, name: string) => void;
  onReset: () => void;
  /** مشغّل الصوت مشترك ويه الخط الزمني للمقامات (التنقل + مؤشر التشغيل) */
  playerRef?: RefObject<HTMLAudioElement | null>;
}

function formatDuration(totalSeconds: number) {
  const s = Math.round(totalSeconds);
  if (s < 60) return `${s} ثانية`;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} دقيقة`;
}

export default function UploadCard({
  status,
  stage,
  fileName,
  audio,
  error,
  onAudio,
  onReset,
  playerRef: sharedPlayerRef,
}: Props) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const ownPlayerRef = useRef<HTMLAudioElement>(null);
  const playerRef = sharedPlayerRef ?? ownPlayerRef;
  const seekRef = useRef<HTMLInputElement>(null);
  const recorder = useRecorder(onAudio);

  const busy = status === "analyzing" || recorder.recording;

  // نقرأ مدة الملف
  useEffect(() => {
    setDuration(null);
    setAudioUrl(null);
    setCurrentTime(0);
    setPlaying(false);
    if (!audio) return;
    const url = URL.createObjectURL(audio);
    setAudioUrl(url);
    const el = new Audio();
    el.preload = "metadata";
    el.onloadedmetadata = () => {
      if (Number.isFinite(el.duration)) setDuration(el.duration);
    };
    el.src = url;
    return () => URL.revokeObjectURL(url);
  }, [audio]);

  useEffect(() => {
    if (status !== "analyzing" || !audioUrl || !playerRef.current) return;
    // Browsers may block autoplay; the visible controls still let the user start playback.
    void playerRef.current.play().catch(() => {});
  }, [audioUrl, status]);

  async function togglePlayback() {
    const player = playerRef.current;
    if (!player) return;
    if (player.paused) {
      try {
        await player.play();
      } catch {
        setPlaying(false);
      }
    } else {
      player.pause();
    }
  }

  function formatTime(seconds: number) {
    const safeSeconds = Math.floor(Number.isFinite(seconds) ? seconds : 0);
    return `${Math.floor(safeSeconds / 60)}:${String(safeSeconds % 60).padStart(2, "0")}`;
  }

  function accept(file: File | undefined) {
    setLocalError(null);
    if (!file) return;
    if (!file.type.startsWith("audio/")) {
      setLocalError("الملف لازم يكون صوتي (WAV أو MP3 أو غيرها).");
      return;
    }
    if (file.size > MAX_BYTES) {
      setLocalError("حجم الملف أكبر من 20 ميگابايت.");
      return;
    }
    onAudio(file, file.name);
  }

  const shownError = localError ?? recorder.error ?? error;

  let statusText = "WAV · MP3 · M4A — حتى 20 ميگابايت";
  if (status === "analyzing")
    statusText = stage ? `جاري التحليل… ${PIPELINE[STAGE_INDEX[stage]].title}` : "جاري التحليل…";
  else if (status === "done") statusText = "اكتمل التحليل";
  else if (status === "error") statusText = "فشل التحليل";
  if (duration !== null && fileName) statusText = `${formatDuration(duration)} · ${statusText}`;

  return (
    <div
      className={`${styles.card} ${dragging ? styles.dragging : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        if (!busy) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (!busy) accept(e.dataTransfer.files?.[0]);
      }}
    >
      <div className={styles.fileRow}>
        <div className={styles.icon} aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 18V5l12-2v13" />
            <circle cx="6" cy="18" r="3" />
            <circle cx="18" cy="16" r="3" />
          </svg>
        </div>
        <div className={styles.fileInfo}>
          <span className={styles.fileName}>
            {recorder.recording
              ? `جاري التسجيل… ${recorder.seconds} ث`
              : fileName ?? "اسحب التسجيل هنا أو اختر ملفاً"}
          </span>
          <span className={styles.fileMeta} aria-live="polite">
            {recorder.recording ? `الحد الأقصى ${recorder.maxSeconds} ثانية` : statusText}
          </span>
        </div>
        {fileName && !busy && (
          <button type="button" className={styles.iconButton} aria-label="إزالة الملف" onClick={onReset}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      <div className={styles.track} aria-hidden="true">
        <div
          className={`${styles.bar} ${status === "analyzing" ? styles.barLoading : ""}`}
          style={{
            width:
              status === "done"
                ? "100%"
                : status === "analyzing"
                  ? `${Math.round((((stage ? STAGE_INDEX[stage] : 0) + 0.5) / PIPELINE.length) * 100)}%`
                  : "0%",
          }}
        />
      </div>

      {audioUrl && (
        <div className={styles.player}>
          <audio ref={playerRef} className={styles.audioElement} src={audioUrl} preload="metadata"
            onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
            onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
          <button type="button" className={styles.playButton} onClick={togglePlayback} aria-label={playing ? "Pause audio" : "Play audio"}>
            {playing ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5h3v14H8zm5 0h3v14h-3z" /></svg> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>}
          </button>
          <span className={styles.time}>{formatTime(currentTime)}</span>
          <input ref={seekRef} className={styles.seek} type="range" min="0" max={duration ?? 0} step="0.1" value={Math.min(currentTime, duration ?? 0)} aria-label="Seek audio"
            style={{ "--progress": `${7 + (Math.max((seekRef.current?.clientWidth ?? 14) - 14, 0) * (duration ? currentTime / duration : 0))}px` } as React.CSSProperties}
            onChange={(event) => { const nextTime = Number(event.target.value); setCurrentTime(nextTime); if (playerRef.current) playerRef.current.currentTime = nextTime; }} />
          <span className={styles.time}>{formatTime(duration ?? 0)}</span>
        </div>
      )}

      {shownError && (
        <p className={styles.error} role="alert">
          {shownError}
        </p>
      )}

      <div className={styles.actions}>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept="audio/*"
          className="visually-hidden"
          disabled={busy}
          onChange={(e) => {
            accept(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <label
          htmlFor={inputId}
          className={`${styles.primary} ${busy ? styles.disabled : ""}`}
          aria-disabled={busy}
        >
          {fileName ? "حلّل تسجيلاً آخر" : "اختر ملفاً صوتياً"}
        </label>

        {recorder.recording ? (
          <button type="button" className={`${styles.secondary} ${styles.recording}`} onClick={recorder.stop}>
            <span className={styles.recDot} aria-hidden="true" />
            أوقف التسجيل
          </button>
        ) : (
          <button
            type="button"
            className={styles.secondary}
            onClick={recorder.start}
            disabled={status === "analyzing"}
          >
            سجّل من المايك
          </button>
        )}
      </div>
    </div>
  );
}
