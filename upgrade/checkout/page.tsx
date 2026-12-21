import { redirect } from "next/navigation";

// Plans and payment are now one page (/upgrade). Old links to
// /upgrade/checkout?plan=… land there with the same plan chosen.
export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { plan } = await searchParams;
  redirect(typeof plan === "string" ? `/upgrade?plan=${encodeURIComponent(plan)}` : "/upgrade");
}
