import { IntroVideoWarmUp } from "@/app/intro-video/warm-up";
import { CitySelect } from "@/app/register/city-select";
import { SimpleSelect } from "@/app/register/simple-select";
import { StateSelect } from "@/app/register/state-select";
import { StepForm } from "@/app/register/step-form";
import { FieldWizard } from "@/app/register/field-wizard";
import { PropertiesPicker } from "@/app/register/properties-picker";
import { ProgressHeader } from "@/app/register/ui";
import { HOUSE_TYPES, VEHICLES } from "@/lib/properties";
import { getRefData } from "@/lib/ref-data";
import { t } from "@/lib/t";

import { ProfessionalDetails } from "./professional-details";

export default function RegisterPage2() {
  const ref = getRefData();
  const locale = "en";

  return (
    <>
      <ProgressHeader
        percent={40}
        progressLabel={t("register.page1.progress", { pct: 40 })}
        logoAlt={t("register.brand.logoAlt")}
      />
      <main className="screen">
        <IntroVideoWarmUp />
        <StepForm storageKey="jodii:p2" nextHref="/photo/welcome">
          <FieldWizard
            progressFrom={40}
            progressTo={70}
            progressTemplate={t("register.page1.progress", { pct: "{pct}" })}
            nextLabel={t("register.wizard.next")}
            submitLabel={t("register.page1.cta.saveContinue")}
            backLabel={t("register.wizard.back")}
            counterTemplate={t("register.wizard.counter")}
            counterBefore={11}
            preview={{
              page: "jodii:p2",
              title: t("register.wizard.previewTitle"),
              scenes: {
                education: "edu",
                occupation: "job",
                monthly_income: "inc",
                place: "home",
                eating_habits: "food",
                house: "assets",
                vehicle: "assets",
              },
            }}
          >
          <div className="section">
            <h1 className="section-title">{t("register.page2.section.professional")}</h1>
            <ProfessionalDetails
              educations={ref.educations}
              occupations={ref.occupations}
              incomes={ref.incomes}
              copy={{
                educationLabel: t("register.page2.field.education"),
                occupationLabel: t("register.page2.field.occupation"),
                incomeLabel: t("register.page2.field.income"),
                educationRequired: t("register.page2.error.required.education"),
                occupationRequired: t("register.page2.error.required.occupation"),
                incomeRequired: t("register.page2.error.required.income"),
              }}
            />
          </div>

          <div className="section">
            <h2 className="section-title">{t("register.page2.section.lifestyle")}</h2>
            <input type="hidden" name="country" value="98" />
            <div data-wz-group="place">
              <StateSelect
                label={t("register.page2.field.state")}
                groups={ref.stateGroups}
                required
                requiredMessage={t("register.page2.error.required.state")}
                sectionLabels={{
                  popular: t("register.page2.state.section.popular"),
                  other: t("register.page2.state.section.other"),
                }}
              />
              <CitySelect
                label={t("register.page2.field.city")}
                lang={locale}
                requiredMessage={t("register.page2.error.required.city")}
                sectionLabels={{
                  popular: t("register.page2.city.section.popular"),
                  other: t("register.page2.city.section.other"),
                }}
              />
            </div>
            <SimpleSelect
              name="eating_habits"
              label={t("register.page2.field.eatingHabits")}
              items={ref.eatingHabits}
              required
              requiredMessage={t("register.page2.error.required.eatingHabits")}
            />
            <PropertiesPicker
              copy={{
                title: t("register.page2.assets.title"),
                hint: t("register.page2.assets.hint"),
                housesTitle: t("register.page2.assets.houses"),
                vehiclesTitle: t("register.page2.assets.vehicles"),
                houses: Object.fromEntries(HOUSE_TYPES.map((h) => [h.key, t(`register.page2.assets.house.${h.key}`)])),
                vehicles: Object.fromEntries(VEHICLES.map((v) => [v.key, t(`register.page2.assets.vehicle.${v.key}`)])),
              }}
            />
          </div>

          </FieldWizard>
        </StepForm>
      </main>
    </>
  );
}
