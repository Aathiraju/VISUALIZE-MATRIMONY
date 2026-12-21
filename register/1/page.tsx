import { preload } from "react-dom";

import { CasteSelect } from "@/app/register/caste-select";
import { DateOfBirth } from "@/app/register/date-of-birth";
import { FormInvalidScroller } from "@/app/register/form-invalid-scroller";
import { HeightSelect } from "@/app/register/height-select";
import { LookPicker } from "@/app/register/look-picker";
import { MaritalWithChildren } from "@/app/register/marital-with-children";
import { MotherTongueSelect } from "@/app/register/mother-tongue-select";
import { PhoneOtp } from "@/app/register/phone-otp";
import { ProfileForWithGender } from "@/app/register/profile-for-with-gender";
import { ReligionSelect } from "@/app/register/religion-select";
import { SiblingsField } from "@/app/register/siblings-field";
import { StepForm } from "@/app/register/step-form";
import { FieldWizard } from "@/app/register/field-wizard";
import { ProgressHeader } from "@/app/register/ui";
import { getRefData, MOTHER_TONGUE_PICKS, RELIGION_PICKS, shortList } from "@/lib/ref-data";
import { t } from "@/lib/t";

export default function RegisterPage1() {
  // Start fetching the first screen's pictures with the page itself.
  preload("/register/peach-bg.webp", { as: "image" });
  preload("/vision-jodii-logo-full.png", { as: "image" });
  preload("/register/couple-art.webp", { as: "image" });
  const ref = getRefData();
  const locale = "en";

  return (
    <>
      <ProgressHeader
        percent={0}
        progressLabel={t("register.page1.progress", { pct: 0 })}
        logoAlt={t("register.brand.logoAlt")}
      />
      <main className="screen">
        <StepForm storageKey="jodii:p1" nextHref="/register/2">
          <FieldWizard
            progressFrom={0}
            progressTo={40}
            progressTemplate={t("register.page1.progress", { pct: "{pct}" })}
            nextLabel={t("register.wizard.next")}
            submitLabel={t("register.page1.cta.saveContinue")}
            backLabel={t("register.wizard.back")}
            counterTemplate={t("register.wizard.counter")}
            counterAfter={7}
            introChoiceAfter="verify"
            preview={{
              page: "jodii:p1",
              title: t("register.wizard.previewTitle"),
              hideFor: ["verify"],
              scenes: {
                name: "name",
                gender: "intro",
                look: "look",
                pets: "pets",
                marital: "family",
                siblings: "family",
                dob: "dob",
                height: "height",
                mother_tongue: "lang",
                faith: "faith",
              },
            }}
          >
          <FormInvalidScroller />
          <PhoneOtp
            copy={{
              phoneTitle: t("register.page1.phone.title"),
              phoneHint: t("register.page1.phone.hint"),
              phoneLabel: t("register.page1.phone.label"),
              phoneRequired: t("register.page1.phone.required"),
              phoneInvalid: t("register.page1.phone.invalid"),
              otpTitle: t("register.page1.otp.title"),
              otpSentTo: t("register.page1.otp.sentTo"),
              otpLabel: t("register.page1.otp.label"),
              otpRequired: t("register.page1.otp.required"),
              otpInvalid: t("register.page1.otp.invalid"),
              otpResend: t("register.page1.otp.resend"),
              otpResent: t("register.page1.otp.resent"),
            }}
          />
          <div className="section">
            <h1 className="section-title">{t("register.page1.section.identity")}</h1>
            <ProfileForWithGender
              profileForOptions={ref.profileCreatedBy}
              profileForLabel={t("register.page1.field.profileFor")}
              genderLabel={t("register.page1.field.gender")}
              maleLabel={t("register.page1.gender.male")}
              femaleLabel={t("register.page1.gender.female")}
              nameLabel={t("register.page1.field.name")}
              nameSonLabel={t("register.page1.field.nameSon")}
              nameDaughterLabel={t("register.page1.field.nameDaughter")}
              nameBrotherLabel={t("register.page1.field.nameBrother")}
              nameSisterLabel={t("register.page1.field.nameSister")}
              nameFriendLabel={t("register.page1.field.nameFriend")}
              nameRelativeLabel={t("register.page1.field.nameRelative")}
              defaultName=""
              nameInvalidMessage={t("register.page1.error.invalidName")}
              profileForRequiredMessage={t("register.page1.error.required.profileFor")}
              nameRequiredMessage={t("register.page1.error.required.name")}
              nameSonRequiredMessage={t("register.page1.error.required.nameSon")}
              nameDaughterRequiredMessage={t("register.page1.error.required.nameDaughter")}
              nameBrotherRequiredMessage={t("register.page1.error.required.nameBrother")}
              nameSisterRequiredMessage={t("register.page1.error.required.nameSister")}
              nameFriendRequiredMessage={t("register.page1.error.required.nameFriend")}
              nameRelativeRequiredMessage={t("register.page1.error.required.nameRelative")}
              genderRequiredMessage={t("register.page1.error.required.gender")}
              genderForRequiredTemplate={t("register.page1.error.required.genderFor")}
              lang={locale}
              genderMismatchMessage={t("register.page1.error.genderMismatch")}
              validationErrorMessage={t("register.page1.error.nameValidationFailed")}
            />
            <LookPicker
              skinTitle={t("register.page1.field.skin")}
              skinLabels={[1, 2, 3, 4, 5].map((n) => t(`register.page1.skin.${n}`))}
              avatarTitle={t("register.page3.section.avatar")}
              avatarHint={t("register.page3.avatar.hint")}
              petsTitle={t("register.page1.field.pets")}
              petsHint={t("register.page1.pets.hint")}
            />
            <div data-wz-group="marital">
              <MaritalWithChildren
                maritalStatuses={ref.maritalStatuses}
                maritalStatusLabel={t("register.page1.field.maritalStatus")}
                numChildrenLabel={t("register.page1.field.numChildren")}
                neverMarriedId={
                  ref.maritalStatuses.find((s) => s.name.toLowerCase().includes("never"))?.id ?? 1
                }
                maritalStatusRequiredMessage={t("register.page1.error.required.maritalStatus")}
                numChildrenRequiredMessage={t("register.page1.error.required.numChildren")}
              />
            </div>
            <SiblingsField
              title={t("register.page1.siblings.title")}
              brothersLabel={t("register.page1.field.brothers")}
              sistersLabel={t("register.page1.field.sisters")}
              noneLabel={t("register.page1.siblings.none")}
              fourPlusLabel={t("register.page1.siblings.fourPlus")}
              brothersRequiredMessage={t("register.page1.error.required.brothers")}
              sistersRequiredMessage={t("register.page1.error.required.sisters")}
            />
          </div>

          <DateOfBirth
            groupLabel={t("register.page1.field.dobLabel")}
            dobDates={ref.dobDates}
            dobMonths={ref.dobMonths}
            dobYears={ref.dobYears}
            dateLabel={t("register.page1.field.dobDate")}
            monthLabel={t("register.page1.field.dobMonth")}
            yearLabel={t("register.page1.field.dobYear")}
            dateRequiredMessage={t("register.page1.error.required.dobDate")}
            monthRequiredMessage={t("register.page1.error.required.dobMonth")}
            yearRequiredMessage={t("register.page1.error.required.dobYear")}
            minAgeMaleMessage={t("register.page1.error.minAgeMale")}
            minAgeFemaleMessage={t("register.page1.error.minAgeFemale")}
          />
          <HeightSelect
            label={t("register.page1.field.height")}
            groups={ref.heightGroups}
            required
            requiredMessage={t("register.page1.error.required.height")}
            sectionLabels={{
              belowAverage: t("register.page1.height.section.belowAverage"),
              average: t("register.page1.height.section.average"),
              aboveAverage: t("register.page1.height.section.aboveAverage"),
              tall: t("register.page1.height.section.tall"),
            }}
          />

          <div className="section">
            <h2 className="section-title">{t("register.page1.section.religionCaste")}</h2>
            <MotherTongueSelect
              label={t("register.page1.field.motherTongue")}
              groups={shortList(ref.motherTongueGroups, MOTHER_TONGUE_PICKS)}
              required
              requiredMessage={t("register.page1.error.required.motherTongue")}
              sectionLabels={{
                popular: t("register.page1.motherTongue.section.popular"),
                other: t("register.page1.motherTongue.section.other"),
              }}
            />
            <div data-wz-group="faith">
              <ReligionSelect
                label={t("register.page1.field.religion")}
                groups={shortList(ref.religionGroups, RELIGION_PICKS)}
                required
                requiredMessage={t("register.page1.error.required.religion")}
                sectionLabels={{
                  popular: t("register.page1.religion.section.popular"),
                  other: t("register.page1.religion.section.other"),
                }}
              />
              <CasteSelect
                label={t("register.page1.field.caste")}
                lang={locale}
                requiredMessage={t("register.page1.error.required.caste")}
                sectionLabels={{
                  popular: t("register.page1.caste.section.popular"),
                  other: t("register.page1.caste.section.other"),
                }}
              />
            </div>
          </div>

          </FieldWizard>
        </StepForm>
      </main>
    </>
  );
}
