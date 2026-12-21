import type { Metadata } from "next";

export const metadata: Metadata = { title: "Video background themes · Vision Jodii" };

// Side-by-side samples of the story video's background themes. Each frame
// plays the real animation (/story) with ?theme=<id>. Pick one and it becomes
// THEME_DEFAULT in app/animation.html, so every page's video uses it.
const THEMES = [
  { id: "original", name: "Original", note: "Bright daylight colours", sw: ["#ffd59e", "#ff9fb2", "#8e1d4b"] },
  { id: "dusk", name: "Royal Dusk", note: "Deep rose evening, warm glow", sw: ["#7a1f4a", "#ffb36b", "#22071a"] },
  { id: "wine", name: "Wine & Gold", note: "Dark maroon with gold light", sw: ["#4a0a2a", "#ffc94d", "#1a0410"] },
  { id: "midnight", name: "Midnight Blue", note: "Indigo night, soft pink glow", sw: ["#1f2366", "#f3b6c8", "#0b0d2e"] },
  { id: "maroon", name: "Royal Maroon", note: "Matches the Next button (current)", sw: ["#9f1239", "#ffd27a", "#5a0a24"] },
  { id: "emerald", name: "Emerald Royal", note: "Deep green with golden light", sw: ["#0f5a46", "#ffd27a", "#06201a"] },
  { id: "peacock", name: "Peacock Teal", note: "Blue-teal with saffron glow", sw: ["#0b4f6c", "#ffcf5a", "#051a26"] },
  { id: "amber", name: "Sunset Amber", note: "Rich burnt orange, festive", sw: ["#b8430c", "#ffe08a", "#2c0e03"] },
];

const SAMPLE = {
  name: "Aathi", g: "m", outfit: 1, skin: 2, av: 0, age: 28, height: "5 Ft 8 In",
  pets: ["dog", "cat"], mt: "Tamil", rel: "Hindu", edu: "eng", job: "eng",
  inc: "Rs. 75,000 - 1 Lakh", state: "Tamil Nadu", city: "Chennai", food: "veg",
  own: ["villa"], veh: ["car"],
};

export default function ThemesPage() {
  const hash = `#p=${encodeURIComponent(JSON.stringify(SAMPLE))}`;
  return (
    <main style={{ padding: "28px 24px 60px", fontFamily: "system-ui, sans-serif", background: "#f5f5f7", minHeight: "100vh" }}>
      <h1 style={{ margin: "0 0 6px", fontSize: 26 }}>Choose a video background theme</h1>
      <p style={{ margin: "0 0 24px", color: "#555" }}>
        Each phone plays the real story video in that theme and goes through every scene. Tell me the number you like.
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 26 }}>
        {THEMES.map((t, i) => (
          <section key={t.id} style={{ width: 270 }}>
            <h2 style={{ margin: "0 0 2px", fontSize: 16 }}>
              {i + 1}. {t.name}
            </h2>
            <p style={{ margin: "0 0 8px", fontSize: 13, color: "#666" }}>{t.note}</p>
            <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
              {t.sw.map((c) => (
                <span key={c} title={c} style={{ width: 28, height: 28, borderRadius: 8, background: c, boxShadow: "inset 0 0 0 1px rgba(0,0,0,.1)" }} />
              ))}
            </div>
            <div style={{ width: 270, height: 520, borderRadius: 26, overflow: "hidden", background: "#000", boxShadow: "0 10px 30px rgba(0,0,0,.15), 0 0 0 6px #1d1d1f" }}>
              <iframe
                src={`/story?embed=1&novoice=1&theme=${t.id}${hash}`}
                title={`${t.name} theme sample`}
                style={{ width: 360, height: 693, border: 0, transform: "scale(0.75)", transformOrigin: "0 0" }}
              />
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
