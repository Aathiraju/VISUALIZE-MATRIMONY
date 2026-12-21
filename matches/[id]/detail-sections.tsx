import type { ReactNode } from "react";

import { RequestLink } from "./request-link";

export type DetailItem = {
  icon?: string;
  iconNode?: ReactNode;
  label: string;
  values: string[];
  link?: { label: string; href: string };
};

export type DetailSectionData = {
  title: string;
  items: DetailItem[];
};

function DoshamIcon() {
  return (
    <div style={{ position: "relative", width: 24, height: 24 }}>
      <img
        src="/profile/icon-dosham-1.svg"
        alt=""
        aria-hidden="true"
        style={{ position: "absolute", left: "25%", right: "16.83%", top: "33.33%", bottom: "25%", width: "58.17%", transform: "rotate(180deg)" }}
      />
      <img
        src="/profile/icon-dosham-2.svg"
        alt=""
        aria-hidden="true"
        style={{ position: "absolute", left: "32.45%", right: "24.23%", top: "37.11%", bottom: "28.8%", width: "43.32%", transform: "rotate(180deg)" }}
      />
    </div>
  );
}

export const doshamIcon = <DoshamIcon />;

// Links whose href starts with "#request" are actions (e.g. request a
// horoscope): they send the request in place instead of navigating.
export function DetailSection({ title, items, onRequest }: DetailSectionData & { onRequest?: (message: string) => void }) {
  return (
    <section className="profile-section">
      <h2 className="profile-section-title">{title}</h2>
      <div className="profile-detail-list">
        {items.map((item, i) => (
          <div className="profile-detail-row" key={i}>
            {item.iconNode ?? <img className="icon" src={item.icon} alt="" aria-hidden="true" />}
            <div>
              <p className="profile-detail-label">{item.label}</p>
              {item.values.map((value, j) => (
                <p className="profile-detail-value" key={j}>
                  {value}
                </p>
              ))}
              {item.link?.href.startsWith("#request") ? (
                <RequestLink label={item.link.label} onSent={onRequest} />
              ) : item.link && (
                <a className="profile-detail-link" href={item.link.href}>
                  {item.link.label}
                  <img src="/profile/icon-chevron.svg" alt="" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
