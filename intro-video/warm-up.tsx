"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Rendered on register/2 so the intro video is ready when the user finishes it.
// Production: prefetches the page. Dev: also requests it once in the
// background, because `next dev` compiles each route on its first visit.
export function IntroVideoWarmUp() {
  const router = useRouter();
  useEffect(() => {
    router.prefetch("/intro-video");
    if (process.env.NODE_ENV !== "development") return;
    const t = setTimeout(() => {
      for (const url of ["/intro-video", "/story"]) fetch(url).catch(() => {});
    }, 500);
    return () => clearTimeout(t);
  }, [router]);
  return null;
}
