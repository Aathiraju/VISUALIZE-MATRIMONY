"use client";

import { type RefObject, useCallback, useEffect, useRef } from "react";

// Shows that the microphone hears the user: writes a 0..1 level into the
// `--level` CSS variable of `targetRef` on every frame. No React state, so it
// never re-renders the recording screen. Analysis only: the recorded audio is
// untouched.
export function useMicLevel(streamRef: RefObject<MediaStream | null>, targetRef: RefObject<HTMLElement | null>, active: boolean) {
  const ctxRef = useRef<AudioContext | null>(null);

  /** Call from a tap handler: iOS Safari only starts audio after a user gesture. */
  const prime = useCallback(() => {
    try {
      if (!ctxRef.current) {
        const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) return;
        ctxRef.current = new Ctx();
      }
      void ctxRef.current.resume();
    } catch {
      /* meter is optional */
    }
  }, []);

  useEffect(() => {
    const stream = streamRef.current;
    const target = targetRef.current;
    if (!active || !stream || !target || !stream.getAudioTracks().length) return;
    prime();
    const ctx = ctxRef.current;
    if (!ctx) return;

    let source: MediaStreamAudioSourceNode;
    try {
      source = ctx.createMediaStreamSource(stream);
    } catch {
      return;
    }
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.6;
    source.connect(analyser); // not connected to the speakers: no echo
    const data = new Uint8Array(analyser.fftSize);
    let raf = 0;
    let smooth = 0;

    const frame = () => {
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const v = (data[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / data.length);
      const level = Math.min(1, rms * 4);
      smooth = smooth * 0.7 + level * 0.3;
      target.style.setProperty("--level", smooth.toFixed(3));
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      source.disconnect();
      target.style.setProperty("--level", "0");
    };
  }, [active, prime, streamRef, targetRef]);

  useEffect(
    () => () => {
      void ctxRef.current?.close().catch(() => {});
      ctxRef.current = null;
    },
    [],
  );

  return prime;
}
