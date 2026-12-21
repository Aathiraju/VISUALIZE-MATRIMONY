import { BottomNav } from "../matches/bottom-nav";
import { MembershipPlans } from "./membership-plans";
import { DEFAULT_PLAN, findPlan } from "./plans";

export default async function UpgradePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  // ?plan=1m|3m|6m preselects a plan.
  // ?addon=video|location preselects an add-on (e.g. from a profile's locked report).
  const { plan, addon } = await searchParams;
  const initial = findPlan(typeof plan === "string" ? plan : undefined)?.id ?? DEFAULT_PLAN;
  return (
    <>
      <MembershipPlans initialPlan={initial} initialAddons={addon === "video" || addon === "location" ? [addon] : []} />
      <BottomNav active="upgrade" />
    </>
  );
}
