import { t } from "@/lib/t";
import { LogCollectedData } from "./log-collected-data";
import { DoneIntroVideo } from "./recorded-intro-video";

export default function DonePage() {
  return (
    <main className="screen">
      <LogCollectedData />
      <DoneIntroVideo />
      <h1 className="screen-title">{t("photo.done.title")}</h1>
      <p>{t("photo.done.body")}</p>
      <a className="btn-secondary" href="/matches" style={{ marginTop: 24 }}>
        Go find your other half 🥥
      </a>
    </main>
  );
}
