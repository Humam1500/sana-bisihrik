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
  const duration = Number(d.duration);
  return {
    maqam: d.maqam as MaqamId,
    confidence: Number(d.confidence ?? 0),
    probabilities: d.probabilities ?? {},
    tonic: { note: d.tonic.note, hz: Number(d.tonic.hz ?? 0) },
    scale: Array.isArray(d.scale) ? d.scale : undefined,
    duration: Number.isFinite(duration) && duration > 0 ? duration : undefined,
    segments: validTimes(d.segments)
      .filter((s) => typeof s.maqam === "string" && s.maqam in MAQAM_BY_ID)
      .map((s) => ({
        start: s.start,
        end: s.end,
        maqam: s.maqam,
        confidence: Number(s.confidence ?? 0),
        probabilities: s.probabilities ?? {},
      })),
    chunks: validTimes(d.chunks).map((c) => ({
      start: c.start,
      end: c.end,
      probabilities: c.probabilities ?? {},
    })),
  };
}

/** يرجّع العناصر اللي بيها start و end أرقام صحيحة، مرتبة حسب الوقت */
function validTimes<T extends { start: number; end: number }>(list: T[] | undefined): T[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((x) => x && Number.isFinite(Number(x.start)) && Number(x.end) > Number(x.start))
    .map((x) => ({ ...x, start: Number(x.start), end: Number(x.end) }))
    .sort((a, b) => a.start - b.start);
}

/** خط زمني تجريبي: كرد ← حجاز ← كرد ← نهاوند، بمقاطع 5 ثواني */
const MOCK_TIMELINE = (() => {
  const plan: [MaqamId, number][] = [
    ["kurd", 0.82], ["kurd", 0.74], ["kurd", 0.55], ["kurd", 0.8],
    ["hijaz", 0.71], ["hijaz", 0.86], ["hijaz", 0.64],
    ["kurd", 0.77], ["kurd", 0.69], ["kurd", 0.83],
    ["nahawand", 0.58], ["nahawand", 0.73],
  ];
  const others: MaqamId[] = ["kurd", "hijaz", "nahawand", "ajam", "bayati"];
  const chunks = plan.map(([m, p], i) => {
    const rest = others.filter((o) => o !== m);
    const probabilities: Partial<Record<MaqamId, number>> = { [m]: p };
    // الباقي يتوزع بشكل غير متساوي حتى يبين الدليل بكل صف
    const weights = [0.5, 0.25, 0.15, 0.1];
    rest.forEach((o, j) => (probabilities[o] = +((1 - p) * weights[(j + i) % 4]).toFixed(3)));
    return { start: i * 5, end: i * 5 + 5, probabilities };
  });
  const segment = (from: number, to: number) => {
    const part = chunks.slice(from, to);
    const maqam = plan[from][0];
    const avg = (id: MaqamId) => part.reduce((s, c) => s + (c.probabilities[id] ?? 0), 0) / part.length;
    return {
      start: from * 5,
      end: to * 5,
      maqam,
      confidence: avg(maqam),
      probabilities: Object.fromEntries(others.map((o) => [o, avg(o)])),
    };
  };
  return {
    duration: 60,
    chunks,
    segments: [segment(0, 4), segment(4, 7), segment(7, 10), segment(10, 12)],
  };
})();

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
            ...MOCK_TIMELINE,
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
