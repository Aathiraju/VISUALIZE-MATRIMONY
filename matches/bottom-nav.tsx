import Link from "next/link";

import { t } from "@/lib/t";

import { LikedBadge } from "./liked-badge";
import { NavIcon, type NavIconName } from "./nav-icons";

// Floating pill tab bar (Instagram style): icons only, outline when idle,
// filled on a light grey pill for the current tab. Liked shows a count
// badge. Labels stay as aria-labels for screen readers.

type Tab = Extract<NavIconName, "matches" | "liked" | "upgrade" | "menu">;

const TABS: { tab: Tab; href: string; label: string }[] = [
  { tab: "matches", href: "/matches", label: "matches.nav.matches" },
  { tab: "liked", href: "/matches/liked", label: "matches.nav.liked" },
  { tab: "upgrade", href: "/upgrade", label: "matches.nav.upgrade" },
  { tab: "menu", href: "/menu", label: "matches.nav.menu" },
];

export function BottomNav({ active = "matches" }: { active?: Tab }) {
  return (
    <nav className="matches-bottom-nav" aria-label={t("matches.nav.matches")}>
      {TABS.map(({ tab, href, label }) => {
        const on = tab === active;
        return (
          <Link
            key={tab}
            className={`matches-nav-item${on ? " is-active" : ""}${tab === "upgrade" ? " is-upgrade" : ""}`}
            href={href}
            aria-label={t(label)}
            aria-current={on ? "page" : undefined}
            prefetch
          >
            <span className="matches-nav-pill">
              <NavIcon name={tab} filled={on} size={28} />
              {tab === "liked" && <LikedBadge />}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
