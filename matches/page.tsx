import { Dancing_Script, Poppins } from "next/font/google";

import { BottomNav } from "./bottom-nav";
import { MatchesFeedForViewer } from "./matches-feed";
import { t } from "@/lib/t";
import { PROFILES, PROFILES_MALE } from "./profiles";

// Fonts for the membership banner slides in the feed (CSS variables only, so
// the profile cards keep their own font).
const bannerSans = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700"], display: "swap", variable: "--font-banner" });
const bannerScript = Dancing_Script({ subsets: ["latin"], weight: ["700"], display: "swap", variable: "--font-banner-script" });

export default function MatchesPage() {
  return (
    <div className={`${bannerSans.variable} ${bannerScript.variable}`}>
      {/* No visible header: each card shows the match count itself. */}
      <h1 className="visually-hidden">{t("matches.nav.matches")}</h1>
      <MatchesFeedForViewer forMaleViewer={PROFILES} forFemaleViewer={PROFILES_MALE} />
      <BottomNav />
    </div>
  );
}
