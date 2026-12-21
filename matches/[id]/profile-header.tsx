"use client";

import { useRouter } from "next/navigation";

import { t } from "@/lib/t";

export function ProfileHeader() {
  const router = useRouter();
  return (
    <header className="profile-header">
      <button
        type="button"
        className="profile-header-back"
        onClick={() => router.back()}
        aria-label={t("profile.header.back")}
      >
        <img src="/profile/icon-back.svg" alt="" aria-hidden="true" />
      </button>
      <button type="button" className="profile-header-more" aria-label={t("profile.header.more")}>
        <img src="/profile/icon-more.svg" alt="" aria-hidden="true" />
      </button>
    </header>
  );
}
