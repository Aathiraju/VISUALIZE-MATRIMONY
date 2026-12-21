import { t } from "@/lib/t";

// Paid-member crown badge, shown inline right after the profile name.
export function PaidMemberBadge() {
  const label = t("matches.badge.paidMember");
  return (
    <span className="paid-badge" role="img" aria-label={label} title={label}>
      <img className="badge-circle" src="/matches/badge-circle.svg" alt="" aria-hidden="true" />
      <img className="badge-crown" src="/matches/icon-crown.svg" alt="" aria-hidden="true" />
    </span>
  );
}
