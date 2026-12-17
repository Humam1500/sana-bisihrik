import type { AnalysisResult, MaqamId } from "./types";
import { MAQAM_BY_ID } from "./maqamat";
import { isStageId, type PipelineStageId } from "./pipeline";

const API_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "";

export const isMockMode = API_URL === "";

/** يُستدعى كل ما يبدأ السيرفر مرحلة جديدة. detail: ناتج مختصر اختياري (مثل نغمة القرار) */
export type StageCallback = (stage: PipelineStageId, detail?: string) => void;

interface AnalyzeOptions {
  signal?: AbortSignal;
  onStage?: StageCallback;
}

/**
 * يرسل التسجيل للمودل ويرجع النتيجة.
 * السيرفر: POST {API_URL}/predict  — multipart/form-data بحقل اسمه "file"
 *
 * نطلب الرد كـ NDJSON (سطر JSON لكل حدث) حتى نعرض المراحل أثناء التحليل:
 *   {"type":"stage","stage":"denoise"}
 *   {"type":"stage","stage":"tonic","detail":"D3"}
 *   {"type":"result","result":{...}}
 *   {"type":"error","detail":"..."}
 * إذا السيرفر رجّع JSON عادي (نسخة قديمة) نقبله بدون مراحل.
 */
export async function analyzeAudio(
  audio: Blob,
  filename: string,
  { signal, onStage }: AnalyzeOptions = {},
): Promise<AnalysisResult> {
  onStage?.("input");
  if (isMockMode) return mockAnalyze(signal, onStage);

  const form = new FormData();
  form.append("file", audio, filename);

  let res: Response;
  try {
    res = await fetch(`${API_URL}/predict`, {
      method: "POST",
      body: form,
      signal,
      headers: { Accept: "application/x-ndjson, application/json" },
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new Error("تعذّر الاتصال بسيرفر المودل. تأكد إنه شغّال.");
  }

  if (!res.ok) {
    let detail = "";
    try {
      const body = await res.json();
      detail = typeof body?.detail === "string" ? body.detail : "";
    } catch {
      /* ignore */
    }
    throw new Error(detail || `فشل التحليل (رمز ${res.status}).`);
  }

  const type = res.headers.get("content-type") ?? "";
  if (!type.includes("ndjson") || !res.body) {
    return validate(await res.json());
  }
  return readStream(res.body, onStage);
}

async function readStream(body: ReadableStream<Uint8Array>, onStage?: StageCallback) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let result: AnalysisResult | null = null;

  const handle = (line: string) => {
    if (!line.trim()) return;
    let event: { type?: string; stage?: unknown; detail?: unknown; result?: unknown };
    try {
      event = JSON.parse(line);
    } catch {
      return; // سطر تالف — نتجاهله
    }
    if (event.type === "stage" && isStageId(event.stage)) {
      onStage?.(event.stage, typeof event.detail === "string" ? event.detail : undefined);
    } else if (event.type === "result") {
      result = validate(event.result);
    } else if (event.type === "error") {
      throw new Error(typeof event.detail === "string" ? event.detail : "فشل التحليل.");
    }
  };

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let nl: number;
      while ((nl = buffer.indexOf("\n")) >= 0) {
        handle(buffer.slice(0, nl));
        buffer = buffer.slice(nl + 1);
      }
    }
    handle(buffer + decoder.decode());
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    if (e instanceof TypeError) throw new Error("انقطع الاتصال بالسيرفر أثناء التحليل.");
    throw e;
  } finally {
    reader.releaseLock();
  }

  if (!result) throw new Error("السيرفر أنهى التحليل بدون نتيجة.");
  return result;
}

function validate(data: unknown): AnalysisResult {
  const d = data as AnalysisResult;
  if (!d || typeof d.maqam !== "string" || !(d.maqam in MAQAM_BY_ID)) {
    throw new Error("رد السيرفر ما بيه مقام معروف.");
  }
  if (!d.tonic || typeof d.tonic.note !== "string") {
    throw new Error("رد السيرفر ما بيه القرار.");
  }
  return {
    maqam: d.maqam as MaqamId,
    confidence: Number(d.confidence ?? 0),
    probabilities: d.probabilities ?? {},
    tonic: { note: d.tonic.note, hz: Number(d.tonic.hz ?? 0) },
    scale: Array.isArray(d.scale) ? d.scale : undefined,
  };
}

/** نتيجة تجريبية لحد ما يجهز المودل — تمر على نفس المراحل */
function mockAnalyze(signal?: AbortSignal, onStage?: StageCallback): Promise<AnalysisResult> {
  const steps: [PipelineStageId, string | undefined][] = [
    ["denoise", undefined],
    ["pitch", undefined],
    ["features", "كرد"],
    ["tonic", "D3"],
  ];
  return new Promise((resolve, reject) => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    steps.forEach(([stage, detail], i) => {
      timers.push(setTimeout(() => onStage?.(stage, detail), 500 + i * 700));
    });
    timers.push(
      setTimeout(
        () =>
          resolve({
            maqam: "kurd",
            confidence: 0.91,
            probabilities: { kurd: 0.91, nahawand: 0.07, ajam: 0.02 },
            tonic: { note: "D3", hz: 146.8 },
          }),
        500 + steps.length * 700,
      ),
    );
    signal?.addEventListener("abort", () => {
      timers.forEach(clearTimeout);
      reject(new DOMException("Aborted", "AbortError"));
    });
  });
}
