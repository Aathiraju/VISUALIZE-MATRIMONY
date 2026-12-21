import { t } from "@/lib/t";

export function ProfileHero({ photoAlt }: { photoAlt: string }) {
  return (
    <div className="profile-hero">
      <img className="profile-hero-photo" src="/profile/hero-photo.png" alt={photoAlt} />
      <div className="profile-hero-scrim" aria-hidden="true" />

      <div className="profile-hero-tag">
        <img className="tag-pill" src="/profile/tag-pill.svg" alt="" aria-hidden="true" />
        <div className="profile-hero-tag-content">
          <img src="/profile/tag-icon.svg" alt="" aria-hidden="true" />
          {t("profile.hero.tag.newlyJoined")}
        </div>
      </div>

      <div className="profile-hero-watermark" aria-hidden="true">
        <span>Vision</span>
        <img src="/profile/logo-white.svg" alt="" />
      </div>

      <button type="button" className="profile-hero-nav is-prev" aria-label={t("profile.hero.prev")}>
        <img src="/profile/icon-hero-prev.svg" alt="" aria-hidden="true" />
      </button>
      <button type="button" className="profile-hero-nav is-next" aria-label={t("profile.hero.next")}>
        <img src="/profile/icon-hero-next.svg" alt="" aria-hidden="true" />
      </button>

      <div className="profile-hero-dots" role="presentation">
        <span className="match-card-dot is-active" />
        <span className="match-card-dot" />
        <span className="match-card-dot" />
        <span className="match-card-dot" style={{ width: 4 }} />
        <span className="match-card-dot" style={{ width: 2 }} />
      </div>
    </div>
  );
}
