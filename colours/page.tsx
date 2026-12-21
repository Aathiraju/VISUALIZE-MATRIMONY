import type { Metadata } from "next";

export const metadata: Metadata = { title: "Colour combinations · Vision Jodii" };

// Side-by-side preview of the colour palettes on the real register screens
// (each frame opens the page with ?theme=<id>). Pick one and it becomes the
// default in app/globals.css.
const PALETTES = [
  { id: "lavender", name: "Lavender Glow", note: "Purple → pink", sw: ["#7c3aed", "#ec4899", "#f4edff", "#fbf9ff"] },
  { id: "coral", name: "Sunset Coral", note: "Coral → orange, peach cream", sw: ["#e11d48", "#f97316", "#fff1f2", "#fff8f3"] },
  { id: "default", name: "Royal Maroon & Gold", note: "Maroon → rose, gold accents (current)", sw: ["#9f1239", "#e11d48", "#f59e0b", "#fffbf2"] },
  { id: "teal", name: "Ocean Teal", note: "Teal → blue, cool mint", sw: ["#0d9488", "#2563eb", "#e6f8f5", "#f3fbfa"] },
  { id: "midnight", name: "Midnight & Rose Gold", note: "Indigo → violet, rose gold", sw: ["#4338ca", "#7c3aed", "#e8a39b", "#f7f5ff"] },
];

const SCREENS = [
  { path: "/register/1", label: "Question screen" },
  { path: "/register/3", label: "About you" },
];

export default function ColoursPage() {
  return (
    <main style={{ padding: "28px 24px 60px", fontFamily: "system-ui, sans-serif", background: "#f5f5f7", minHeight: "100vh" }}>
      <h1 style={{ margin: "0 0 6px", fontSize: 26 }}>Choose a colour combination</h1>
      <p style={{ margin: "0 0 24px", color: "#555" }}>
        Each column is the real app in that palette. You can tap and scroll inside the phones.
      </p>
      <div style={{ display: "flex", gap: 22, overflowX: "auto", paddingBottom: 12 }}>
        {PALETTES.map((p, i) => (
          <section key={p.id} style={{ flex: "0 0 auto", width: 250 }}>
            <h2 style={{ margin: "0 0 2px", fontSize: 16 }}>
              {i + 1}. {p.name}
            </h2>
            <p style={{ margin: "0 0 8px", fontSize: 13, color: "#666" }}>{p.note}</p>
            <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
              {p.sw.map((c) => (
                <span key={c} title={c} style={{ width: 28, height: 28, borderRadius: 8, background: c, boxShadow: "inset 0 0 0 1px rgba(0,0,0,.1)" }} />
              ))}
            </div>
            {SCREENS.map((s) => (
              <figure key={s.path} style={{ margin: "0 0 16px" }}>
                <div style={{ width: 250, height: 500, borderRadius: 26, overflow: "hidden", background: "#fff", boxShadow: "0 10px 30px rgba(0,0,0,.15), 0 0 0 6px #1d1d1f" }}>
                  <iframe
                    src={`${s.path}?theme=${p.id}`}
                    title={`${p.name}: ${s.label}`}
                    style={{ width: 375, height: 750, border: 0, transform: "scale(0.6667)", transformOrigin: "0 0" }}
                  />
                </div>
                <figcaption style={{ marginTop: 10, fontSize: 12, color: "#777", textAlign: "center" }}>{s.label}</figcaption>
              </figure>
            ))}
          </section>
        ))}
      </div>
    </main>
  );
}
