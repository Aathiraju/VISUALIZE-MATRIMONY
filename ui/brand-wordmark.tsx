// "Vision Jodii" wordmark: the lettering of the brand logo only (no heart /
// couple artwork), on a transparent background. Used in the onboarding,
// record-intro and Jodi AI headers.

/* eslint-disable @next/next/no-img-element */
export function BrandWordmark({ className = "", height = 44 }: { className?: string; height?: number }) {
  return (
    <img
      src="/vision-jodii-wordmark.png"
      alt="Vision Jodii"
      width={Math.round((height * 393) / 200)}
      height={height}
      className={`brand-wm ${className}`}
      style={{ height, width: "auto" }}
    />
  );
}
