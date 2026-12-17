"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const MAX_SECONDS = 120;

function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
}

function recorderError(error: unknown): string {
  const name = error instanceof DOMException ? error.name : "";
  if (["NotAllowedError", "PermissionDeniedError", "SecurityError"].includes(name)) {
    return "ما قدرنا نوصل للمايك. اسمح للموقع باستخدام المايك من إعدادات المتصفح، وتأكد أن الموقع يعمل عبر HTTPS أو localhost.";
  }
  if (["NotFoundError", "DevicesNotFoundError"].includes(name)) {
    return "ما لقينا مايك متصل بالجهاز.";
  }
  if (["NotReadableError", "TrackStartError"].includes(name)) {
    return "المايك مستخدم من تطبيق آخر أو تعذّر تشغيله. أغلق التطبيقات التي تستخدمه وجرب مرة ثانية.";
  }
  return "تعذّر بدء التسجيل. تأكد من إعدادات المايك والمتصفح ثم حاول مرة ثانية.";
}

export function useRecorder(onComplete: (blob: Blob, filename: string) => void) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const cleanup = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    recorderRef.current?.stream.getTracks().forEach((track) => track.stop());
    recorderRef.current = null;
  }, []);

  const stop = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
  }, []);

  const start = useCallback(async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("التسجيل من المايك يحتاج متصفحاً يدعمه وموقعاً آمناً عبر HTTPS أو localhost.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = pickMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const type = recorder.mimeType || "audio/webm";
        const ext = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
        const blob = new Blob(chunksRef.current, { type });
        setRecording(false);
        cleanup();
        if (blob.size > 0) onCompleteRef.current(blob, `تسجيل_مباشر.${ext}`);
      };
      recorderRef.current = recorder;
      recorder.start();
      setSeconds(0);
      setRecording(true);
      timerRef.current = setInterval(() => {
        setSeconds((current) => {
          if (current + 1 >= MAX_SECONDS) stop();
          return current + 1;
        });
      }, 1000);
    } catch (error) {
      setError(recorderError(error));
      cleanup();
    }
  }, [cleanup, stop]);

  useEffect(() => cleanup, [cleanup]);
  return { recording, seconds, error, start, stop, maxSeconds: MAX_SECONDS };
}
