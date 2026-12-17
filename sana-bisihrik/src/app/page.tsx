"use client";

import { useCallback, useRef, useState } from "react";
import Header from "@/components/Header";
import UploadCard from "@/components/UploadCard";
import MaqamCircle from "@/components/MaqamCircle";
import ResultPanel from "@/components/ResultPanel";
import { analyzeAudio, isMockMode } from "@/lib/api";
import { MAQAMAT } from "@/lib/maqamat";
import type { PipelineStageId } from "@/lib/pipeline";
import type { AnalysisResult, AnalysisStatus } from "@/lib/types";
import styles from "./page.module.css";

export default function Home() {
  const [status, setStatus] = useState<AnalysisStatus>("idle");
  const [audio, setAudio] = useState<Blob | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stage, setStage] = useState<PipelineStageId | null>(null);
  const [stageDetails, setStageDetails] = useState<Partial<Record<PipelineStageId, string>>>({});
  const abortRef = useRef<AbortController | null>(null);

  const handleAudio = useCallback(async (blob: Blob, name: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setAudio(blob);
    setFileName(name);
    setResult(null);
    setError(null);
    setStage("input");
    setStageDetails({});
    setStatus("analyzing");

    try {
      const r = await analyzeAudio(blob, name, {
        signal: controller.signal,
        onStage: (s, detail) => {
          if (controller.signal.aborted) return;
          setStage(s);
          if (detail) setStageDetails((d) => ({ ...d, [s]: detail }));
        },
      });
      setResult(r);
      setStage("result");
      setStatus("done");
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      setError((e as Error).message || "صار خطأ غير متوقع.");
      setStatus("error");
    }
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setAudio(null);
    setFileName(null);
    setResult(null);
    setError(null);
    setStage(null);
    setStageDetails({});
    setStatus("idle");
  }, []);

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <Header />

        <main className={styles.main}>
          <section id="analyze" className={styles.hero}>
            <div className={styles.intro}>
              <p className={styles.eyebrow}>تمييز المقامات العربية من التسجيل الصوتي</p>
              <h1 className={styles.title}>
                أسمِعنا اللحن،
                <br />
                نُخبرك من أيّ دائرةٍ جاء
              </h1>
              <p className={styles.lead}>
                كل حرف من «صنع بسحرك» هو بداية مقام. ارفع تسجيلاً، ويحدد النظام المقام وطبقة
                القرار ويرسم السلّم كاملاً.
              </p>

              <UploadCard
                status={status}
                stage={stage}
                fileName={fileName}
                audio={audio}
                error={error}
                onAudio={handleAudio}
                onReset={reset}
              />

              {isMockMode && (
                <p className={styles.mockNote}>
                  وضع تجريبي: النتيجة ثابتة لحد ما يتربط سيرفر المودل (NEXT_PUBLIC_API_URL).
                </p>
              )}
            </div>

            <div className={styles.circleCol}>
              <MaqamCircle
                status={status}
                stage={stage}
                stageDetails={stageDetails}
                maqam={result?.maqam}
                probabilities={result?.probabilities}
                tonicNote={result?.tonic.note}
              />
            </div>
          </section>

          {status === "done" && result && <ResultPanel result={result} />}

          <section id="about" className={styles.about} aria-labelledby="about-title">
            <h2 id="about-title" className={styles.aboutTitle}>
              لماذا «صنع بسحرك»؟
            </h2>
            <ul className={styles.letters}>
              {MAQAMAT.map((m) => (
                <li key={m.id} className={`${styles.letterItem} ${m.active ? styles.letterActive : ""}`}>
                  <span className={styles.letterGlyph}>{m.letter}</span>
                  <span>{m.name}</span>
                </li>
              ))}
            </ul>
            <p className={styles.aboutText}>
              يستخرج النظام النغمات من التسجيل، ويحدد القرار من نهاية اللحن، ثم يصنّف المقام بمودل
              تعلّم عميق، ويبني السلّم من المقام والقرار.
            </p>
          </section>
        </main>
      </div>
    </div>
  );
}
