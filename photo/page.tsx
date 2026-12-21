import { ProgressHeader } from "@/app/register/ui";
import { t } from "@/lib/t";

import { PhotoUploader, type PhotoUploaderCopy } from "./photo-uploader";

export default async function PhotoPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  // ?from=menu | profile: opened from the Menu or from Edit profile. Same
  // uploader, but no onboarding progress; back and Save return there.
  const from = (await searchParams).from;
  const fromMenu = from === "menu" || from === "profile";
  const backTo = from === "profile" ? "/menu/profile" : "/menu";
  const copy: PhotoUploaderCopy = {
    addPhoto: t("photo.cta.add"),
    retakePhoto: t("photo.cta.retake"),
    uploadPhoto: t("photo.cta.upload"),
    validating: t("photo.status.validating"),
    preparing: t("photo.status.preparing"),
    uploadError: t("photo.error.upload"),
    previewAlt: t("photo.alt.preview"),
    continuePhoto: t("photo.cta.continue"),
    profilePictureBadge: t("photo.grid.profilePicture"),
    gridContinue: fromMenu ? t("photo.menu.save") : t("photo.grid.continue"),
    removePhotoLabel: t("photo.grid.removePhoto"),
    addPhotosLarge: t("photo.grid.addPhotosLarge"),
    addPhotosSmall: t("photo.grid.addPhotosSmall"),
    createdSuccessfully: t("photo.success.created"),
    successBody: t("photo.success.body"),
    successCta: t("photo.success.cta"),
    maxPhotosError: t("photo.error.maxPhotos"),
    takeSelfie: t("photo.cta.selfie"),
    fromGallery: t("photo.cta.gallery"),
    frameHint: t("photo.frame.hint"),
    tips: [t("photo.tip.face"), t("photo.tip.light"), t("photo.tip.solo")],
    privacy: t("photo.privacy"),
    skip: t("photo.cta.skip"),
    tipsTitle: t("photo.tips.title"),
    rejectionByReason: {
      face_not_detected: t("photo.reject.faceNotDetected"),
      nsfw: t("photo.reject.nsfw"),
      duplicate: t("photo.reject.duplicate"),
      blur: t("photo.reject.blur"),
      limit_exceeded: t("photo.reject.limitExceeded"),
      other: t("photo.reject.other"),
    },
  };

  if (fromMenu) {
    return (
      <div className="ph-from-menu">
        <header className="menu-subhead">
          <a className="menu-back" href={backTo} aria-label={t("menu.edit.back")}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m14.5 6-6 6 6 6" />
            </svg>
          </a>
          <h1>{t("photo.menu.title")}</h1>
        </header>
        <main className="screen">
          <p className="ph-sub">{t("photo.menu.subtitle")}</p>
          <PhotoUploader forceSkip={false} copy={copy} gender="male" next={`${backTo}?photo=1`} />
        </main>
      </div>
    );
  }

  return (
    <>
      <ProgressHeader
        percent={90}
        progressLabel={t("photo.progress", { pct: 90 })}
        logoAlt={t("register.brand.logoAlt")}
      />
      <main className="screen">
        <h1 className="screen-title ph-title">{t("photo.title")}</h1>
        <p className="ph-sub">{t("photo.subtitle")}</p>
        <PhotoUploader forceSkip={false} copy={copy} gender="male" />
      </main>
    </>
  );
}
