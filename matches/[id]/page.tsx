import { t } from "@/lib/t";

import { PROFILES, PROFILES_MALE } from "../profiles";

import type { DetailSectionData } from "./detail-sections";
import { ProfileViewerForViewer } from "./profile-viewer";

// Same icon set as the Jodii app (bharatjodii-rn ViewProfileScreen ICON map).
const CDN = "https://imgs.bharatjodii.com/assets/images/svg/";

const PROFILE = {
  name: "Shree Lakshmi",
  jodiId: "12345678",
  whatsappHref: "https://wa.me/",
  videoUrl: "/videos/100002.mp4",
  posterUrl: "/matches/100002.webp",
  photos: ["/matches/100002.webp", "/matches/100002.png", "/matches/profile-photo.png", "/profile/hero-photo.png"],
};

const SECTIONS: DetailSectionData[] = [
  {
    title: t("profile.section.basicDetails"),
    items: [
      { icon: `${CDN}viewprofile/profile-created-icon.svg`, label: t("profile.row.profileCreatedBy"), values: ["My Self"] },
      { icon: `${CDN}viewprofile/age-icon.svg`, label: t("profile.row.age"), values: ["27 years"] },
      { icon: `${CDN}viewprofile/height-icon.svg`, label: t("profile.row.height"), values: ["Average (5.0 - 5.2 feet)"] },
      { icon: `${CDN}viewprofile/marital-status-icon.svg`, label: t("profile.row.maritalStatus"), values: ["Never married"] },
      { icon: `${CDN}viewprofile/language-icon.svg`, label: t("profile.row.motherTongue"), values: ["Tamil"] },
      { icon: `${CDN}viewprofile/hometown-vp.svg`, label: t("profile.row.livesIn"), values: ["Chennai"] },
      { icon: `${CDN}viewprofile/hometown-icon.svg`, label: t("profile.row.hometown"), values: ["Madurai"] },
    ],
  },
  {
    title: t("profile.section.professionalDetails"),
    items: [
      { icon: `${CDN}viewprofile/education-icon.svg`, label: t("profile.row.education"), values: ["Bachelor’s Degree"] },
      { icon: `${CDN}viewprofile/occupation-icon.svg`, label: t("profile.row.occupation"), values: ["Working in a private company"] },
      { icon: `${CDN}viewprofile/salary-icon.svg`, label: t("profile.row.monthlyIncome"), values: ["₹ 15,000 - ₹ 20,000"] },
    ],
  },
  {
    title: t("profile.section.religiousDetails"),
    items: [
      { icon: `${CDN}viewprofile/caste-icon.svg`, label: t("profile.row.caste"), values: ["Hindu, Mudaliyar"] },
      { icon: `${CDN}viewprofile/raasi-icon.svg`, label: t("profile.row.raasi"), values: ["Kumbha (Aquarius)"] },
      { icon: `${CDN}viewprofile/star-icon.svg`, label: t("profile.row.star"), values: ["Poorattadhi"] },
      {
        icon: `${CDN}viewprofile/star-icon.svg`,
        label: t("profile.row.starMatching"),
        values: ["8/10"],
        link: { label: t("profile.link.viewDetails"), href: "#star-matching" },
      },
      { icon: `${CDN}viewprofile/dosham-icon.svg`, label: t("profile.row.dosham"), values: ["Rahu"] },
    ],
  },
  {
    title: t("profile.section.lifestyleDetails"),
    items: [
      { icon: `${CDN}viewprofile/drinking-habit-icon.svg`, label: t("profile.row.drinkingHabits"), values: ["Doesn’t drink"] },
      { icon: `${CDN}viewprofile/smoking-habit-icon.svg`, label: t("profile.row.smokingHabits"), values: ["Non - Smoker"] },
      { icon: `${CDN}viewprofile/eating-habit-icon.svg`, label: t("profile.row.eatingHabits"), values: ["Non - vegetarian"] },
    ],
  },
  {
    title: t("profile.section.horoscopeDetails"),
    items: [
      {
        icon: `${CDN}viewprofile/horoscope-icon.svg`,
        label: t("profile.row.horoscope"),
        values: [t("profile.horoscope.none")],
        link: { label: t("profile.link.requestHoroscope"), href: "#request-horoscope" },
      },
    ],
  },
  {
    title: t("profile.section.familyDetails"),
    items: [
      { icon: `${CDN}viewprofile/brother-icon.svg`, label: t("profile.row.brothers"), values: ["1 brother"] },
      { icon: `${CDN}viewprofile/sister-icon.svg`, label: t("profile.row.sisters"), values: ["1 sister"] },
    ],
  },
  {
    title: t("profile.section.propertyDetails"),
    items: [
      {
        icon: `${CDN}viewprofile/property-details-icon.svg`,
        label: t("profile.row.propertiesOwned"),
        values: ["Own house", "Other land", "Agricultural land", "Own shop"],
      },
    ],
  },
];

// Built from the Matches feed's own list, so every profile that can be opened
// exists here (a hand-copied list went stale: a missing id fell back to the first profile).
const toDemo = (list: typeof PROFILES) => list.map((p) => ({ id: p.id, name: p.name, video: p.videoUrl ?? "", poster: p.photoUrl }));
const DEMO = toDemo(PROFILES);
const DEMO_FOR_FEMALE = toDemo(PROFILES_MALE); // a female user sees the male profiles

export default async function ProfileDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <ProfileViewerForViewer
      forMaleViewer={DEMO}
      forFemaleViewer={DEMO_FOR_FEMALE}
      initialId={id}
      jodiId={PROFILE.jodiId}
      whatsappHref={PROFILE.whatsappHref}
      photos={PROFILE.photos}
      sections={SECTIONS}
    />
  );
}
