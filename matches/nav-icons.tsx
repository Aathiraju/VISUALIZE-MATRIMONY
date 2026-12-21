import type { ReactNode } from "react";

// Instagram-style outline / filled icons drawn in currentColor, shared by the
// bottom tab bar and the Matches header.

export type NavIconName = "home" | "matches" | "liked" | "contacted" | "upgrade" | "menu";

const PATHS: Record<NavIconName, (filled: boolean) => ReactNode> = {
  home: (f) => (
    <path
      d="M3 10.2 12 3l9 7.2V20a1 1 0 0 1-1 1h-5.2v-6.2H9.2V21H4a1 1 0 0 1-1-1z"
      fill={f ? "currentColor" : "none"}
    />
  ),
  // Bottom-bar animations for matches / liked / upgrade live in globals.css
  // ("Nav icons: idle motion"), scoped to .matches-nav-item.
  matches: (f) => (
    <g className="nav-mt">
      <g className="nav-mt-front">
        <circle className="nav-mt-head" cx="9" cy="8" r="3.6" fill={f ? "currentColor" : "none"} />
        <path d="M2.5 20.5c.4-3.7 3.1-6 6.5-6s6.1 2.3 6.5 6z" fill={f ? "currentColor" : "none"} />
      </g>
      <path className="nav-mt-back" d="M15.2 4.6a3.6 3.6 0 0 1 0 6.8M18 14.9c2 .9 3.3 2.9 3.5 5.6" fill="none" />
    </g>
  ),
  // Love heart: used for Like everywhere (card button, burst, nav, Liked page).
  liked: (f) => (
    <path
      className="nav-lk"
      d="M12 20.3c-.3 0-.6-.1-.8-.3C7.4 16.8 2.8 13 2.8 8.6 2.8 5.9 4.9 3.8 7.5 3.8c1.8 0 3.4.9 4.5 2.4 1.1-1.5 2.7-2.4 4.5-2.4 2.6 0 4.7 2.1 4.7 4.8 0 4.4-4.6 8.2-8.4 11.4-.2.2-.5.3-.8.3z"
      fill={f ? "currentColor" : "none"}
    />
  ),
  contacted: (f) => (
    <path
      d="M21 16.6v2.8a1.9 1.9 0 0 1-2 1.9A18.6 18.6 0 0 1 2.7 5 1.9 1.9 0 0 1 4.6 3h2.8a1.9 1.9 0 0 1 1.9 1.6c.1.9.4 1.8.7 2.7a1.9 1.9 0 0 1-.4 2L8.4 10.5a15 15 0 0 0 5.1 5.1l1.2-1.2a1.9 1.9 0 0 1 2-.4c.9.3 1.8.6 2.7.7a1.9 1.9 0 0 1 1.6 1.9z"
      fill={f ? "currentColor" : "none"}
    />
  ),
  upgrade: (f) => (
    <g className="nav-up">
      <path d="M3 7.5 7.6 11 12 4.5 16.4 11 21 7.5 19.2 19H4.8z" fill={f ? "currentColor" : "none"} />
      <path className="nav-up-glint" d="M12 .4v2.4M10.8 1.6h2.4" fill="none" strokeWidth="1.2" />
    </g>
  ),
  // Menu: a 2x2 grid of rounded tiles with a dot in one corner. Animated in
  // CSS (globals.css, "Menu nav icon"): a soft wave over the tiles and a
  // bouncing dot; the active tab fills the tiles and spins the grid in.
  menu: (f) => (
    <g className="nav-menu-grid">
      <rect className="nav-menu-tile is-1" x="3.5" y="3.5" width="7" height="7" rx="2.2" fill={f ? "currentColor" : "none"} />
      <rect className="nav-menu-tile is-2" x="3.5" y="13.5" width="7" height="7" rx="2.2" fill={f ? "currentColor" : "none"} />
      <rect className="nav-menu-tile is-3" x="13.5" y="13.5" width="7" height="7" rx="2.2" fill={f ? "currentColor" : "none"} />
      <circle className="nav-menu-dot" cx="17" cy="7" r="3.6" fill={f ? "currentColor" : "none"} />
    </g>
  ),
};

export function NavIcon({
  name,
  filled = false,
  size = 26,
}: {
  name: NavIconName;
  filled?: boolean;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={filled ? 2 : 1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name](filled)}
    </svg>
  );
}
