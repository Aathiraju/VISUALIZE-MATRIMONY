import Link from "next/link";

import { StepForm } from "@/app/register/step-form";
import { SubmitButton } from "@/app/register/submit-button";
import { ProgressHeader } from "@/app/register/ui";
import { t } from "@/lib/t";

import { AboutFields } from "./about-fields";

export default function RegisterPage3() {
  return (
    <>
      <ProgressHeader
        percent={85}
        progressLabel={t("register.page1.progress", { pct: 85 })}
        logoAlt={t("register.brand.logoAlt")}
      />
      <main className="screen">
        {/* Voice alternative: Jodi AI asks these in Tamil and fills this page. */}
        <Link
          href="/jodi-ai"
          className="mb-4 flex items-center gap-3 rounded-xl border border-[var(--brand)]/30 bg-[#FFF3F5] p-3 no-underline"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--brand)] text-lg text-white">
            🎙️
          </span>
          <span className="flex-1">
            <span className="block text-sm font-semibold text-gray-900">டைப் பண்ண வேண்டாம்! ஜோடி கிட்ட பேசுங்க</span>
            <span className="block text-xs text-gray-600">Talk to Vision Jodii AI in Tamil, it fills this page for you</span>
          </span>
          <span className="text-[var(--brand)]" aria-hidden>›</span>
        </Link>
        <StepForm storageKey="jodii:p3" nextHref="/done" submitOnboarding>
          <div className="section">
            <h1 className="section-title">{t("register.page3.section.about")}</h1>
            <AboutFields
              copy={{
                aboutMe: t("register.page3.field.aboutMe"),
                dailyRoutine: t("register.page3.field.dailyRoutine"),
                hobbies: t("register.page3.field.hobbies"),
                personality: t("register.page3.field.personality"),
                partnerExpectations: t("register.page3.field.partnerExpectations"),
                narrationLanguage: t("register.page3.field.narrationLanguage"),
                narrationTa: t("register.page3.narration.ta"),
                narrationTaEn: t("register.page3.narration.taEn"),
                errAboutMe: t("register.page3.error.aboutMe"),
                errDailyRoutine: t("register.page3.error.dailyRoutine"),
                errHobbies: t("register.page3.error.hobbies"),
                errPartnerExpectations: t("register.page3.error.partnerExpectations"),
                errNarrationLanguage: t("register.page3.error.narrationLanguage"),
              }}
            />
          </div>
          <div className="cta-bar">
            <SubmitButton>{t("register.page3.cta.submit")}</SubmitButton>
          </div>
        </StepForm>
      </main>
    </>
  );
}
