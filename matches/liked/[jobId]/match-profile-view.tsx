"use client";

import { useEffect, useState } from "react";

import { loadMatchProfile, type MatchProfile } from "@/lib/match-profile";
import { t } from "@/lib/t";

import { DetailSection, type DetailItem } from "../../[id]/detail-sections";
import { ProfileHeader } from "../../[id]/profile-header";

const CDN = "https://imgs.bharatjodii.com/assets/images/svg/viewprofile/";

const str = (v: unknown) => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");

function photoSrc(details: Record<string, unknown>): string | null {
  const p = str(details.photo);
  if (!p) return null;
  return p.startsWith("data:") || p.startsWith("http") || p.startsWith("/") ? p : `data:image/jpeg;base64,${p}`;
}

function row(icon: string, label: string, ...values: string[]): DetailItem | null {
  const v = values.filter(Boolean);
  return v.length ? { icon: `${CDN}${icon}`, label, values: [v.join(", ")] } : null;
}

const rows = (...items: (DetailItem | null)[]) => items.filter((x): x is DetailItem => !!x);

type State = { status: "loading" } | { status: "missing" } | { status: "ok"; profile: MatchProfile };

export function MatchProfileView({ jobId }: { jobId: string }) {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let live = true;
    loadMatchProfile(jobId)
      .then((profile) => live && setState(profile ? { status: "ok", profile } : { status: "missing" }))
      .catch((e) => {
        console.warn("[jodii] match profile failed", e);
        if (live) setState({ status: "missing" });
      });
    return () => {
      live = false;
    };
  }, [jobId]);

  if (state.status !== "ok") {
    return (
      <main className="mp-screen">
        <ProfileHeader />
        <div className="mp-wait" role="status">
          {state.status === "loading" ? (
            <>
              <span className="sync-loader-rings" aria-hidden="true">
                <span />
                <span />
                <span className="sync-loader-heart">♥</span>
              </span>
              <p>Loading profile…</p>
            </>
          ) : (
            <p>We couldn&apos;t find this profile.</p>
          )}
        </div>
      </main>
    );
  }

  const p = state.profile;
  const d = p.details ?? {};
  const photo = photoSrc(d);
  const city = str(d.city);
  const home = str(d.home_city) || city;
  const sections = [
    {
      title: t("profile.section.basicDetails"),
      items: rows(
        row("profile-created-icon.svg", t("profile.row.profileCreatedBy"), str(d.profile_for)),
        row("age-icon.svg", t("profile.row.age"), p.age ? `${p.age} years` : ""),
        row("height-icon.svg", t("profile.row.height"), str(d.height)),
        row("marital-status-icon.svg", t("profile.row.maritalStatus"), str(d.marital_status)),
        row("language-icon.svg", t("profile.row.motherTongue"), str(d.mother_tongue)),
        row("hometown-vp.svg", t("profile.row.livesIn"), city, str(d.state)),
        row("hometown-icon.svg", t("profile.row.hometown"), home, str(d.home_state)),
      ),
    },
    {
      title: t("profile.section.professionalDetails"),
      items: rows(
        row("education-icon.svg", t("profile.row.education"), str(d.education)),
        row("occupation-icon.svg", t("profile.row.occupation"), str(d.occupation)),
        row("salary-icon.svg", t("profile.row.monthlyIncome"), str(d.monthly_income)),
      ),
    },
    {
      title: t("profile.section.religiousDetails"),
      items: rows(row("caste-icon.svg", t("profile.row.caste"), str(d.religion), str(d.caste))),
    },
    {
      title: t("profile.section.lifestyleDetails"),
      items: rows(row("eating-habit-icon.svg", t("profile.row.eatingHabits"), str(d.eating_habits))),
    },
  ].filter((s) => s.items.length);

  const about = [
    ["About me", p.about_me],
    ["My day", p.daily_routine],
    ["Looking for", p.partner_expectations],
  ].filter(([, v]) => v?.trim()) as [string, string][];
  const tags = [
    ["Hobbies", p.hobbies],
    ["Personality", p.personality],
  ].filter(([, v]) => Array.isArray(v) && v.length) as [string, string[]][];

  return (
    <main className="mp-screen">
      <ProfileHeader />
      <section className="mp-hero">
        {photo ? (
          <img className="mp-photo" src={photo} alt={p.name} />
        ) : (
          <span className="mp-photo is-initial" aria-hidden="true">
            {p.name.charAt(0).toUpperCase()}
          </span>
        )}
        <h1 className="mp-name">{p.name}</h1>
        <p className="mp-sub">{[p.age ? `${p.age} years` : "", str(d.occupation), city].filter(Boolean).join(" · ")}</p>
      </section>

      {about.map(([title, text]) => (
        <section className="profile-section" key={title}>
          <h2 className="profile-section-title">{title}</h2>
          <p className="mp-text">{text}</p>
        </section>
      ))}
      {tags.map(([title, list]) => (
        <section className="profile-section" key={title}>
          <h2 className="profile-section-title">{title}</h2>
          <div className="mp-tags">
            {list.map((x) => (
              <span className="mp-tag" key={x}>
                {x}
              </span>
            ))}
          </div>
        </section>
      ))}
      {sections.map((s) => (
        <DetailSection key={s.title} title={s.title} items={s.items} />
      ))}
    </main>
  );
}
