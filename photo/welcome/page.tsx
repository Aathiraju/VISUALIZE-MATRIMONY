"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { t } from "@/lib/t";

// Short screen between register/2 and the photo page: no button, a small
// loader, and it moves on by itself after about 3 seconds.
export default function PhotoWelcomePage() {
  const router = useRouter();
  useEffect(() => {
    const id = setTimeout(() => router.replace("/photo"), 3000);
    return () => clearTimeout(id);
  }, [router]);

  const title = t("photo.success.created");
  const cut = title.lastIndexOf(" ") + 1;
  return (
    <main className="ph-intro" aria-live="polite">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="ph-intro-art" src="/photo/story-ready.png" alt="" />
      <h1 className="ph-welcome-title">
        {title.slice(0, cut)}
        <span className="ph-welcome-em">{title.slice(cut)}</span>
      </h1>
      <span className="ph-intro-loader" role="status" aria-label="Loading" />
    </main>
  );
}
