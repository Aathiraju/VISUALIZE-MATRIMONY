"use client";

// Jodi's animated characters (one per voice, see avatar-looks.ts). Pure SVG + CSS.
//  - speaking:  mouth opens with the real loudness of the voice (lip-sync)
//  - listening: head tilts, rings pulse with the user's mic level
//  - thinking:  eyes look up, "..." bubble
//  - happy:     closed smiling eyes + floating hearts (end of chat)
//  - idle:      breathing + blinking
// The mouth and rings are driven by requestAnimationFrame writing straight to
// the SVG, so the page doesn't re-render 60 times a second.

import { useEffect, useId, useRef } from "react";

import type { AvatarLook } from "./avatar-looks";

export type AvatarMood = "idle" | "speaking" | "listening" | "thinking" | "happy";

type Props = {
  look: AvatarLook;
  mood: AvatarMood;
  size?: number;
  speakLevel?: () => number; // 0..1, the voice right now
  micLevel?: () => number; // 0..1, the user's voice right now
};

const GOLD = "#F2B33D";
const LIPS = "#7A1F2B";
const SHOULDERS = "M38 200 C40 160 62 146 100 146 C138 146 160 160 162 200 Z";

export function JodiAvatar({ look, mood, size = 140, speakLevel, micLevel }: Props) {
  const uid = useId().replace(/:/g, "");
  const mouthRef = useRef<SVGEllipseElement>(null);
  const ringRef = useRef<SVGCircleElement>(null);
  const ring2Ref = useRef<SVGCircleElement>(null);
  const smooth = useRef(0);

  useEffect(() => {
    if (!speakLevel && !micLevel) return; // static thumbnail
    let raf = 0;
    const loop = () => {
      const target = mood === "speaking" ? (speakLevel?.() ?? 0) : 0;
      smooth.current += (target - smooth.current) * 0.35; // ease, so it moves like a mouth
      const open = Math.min(1, smooth.current);
      mouthRef.current?.setAttribute("ry", String(1.2 + open * 9));
      mouthRef.current?.setAttribute("rx", String(7 + open * 2.5));
      mouthRef.current?.setAttribute("opacity", open > 0.04 ? "1" : "0");

      const mic = mood === "listening" ? (micLevel?.() ?? 0) : 0;
      const r = 78 + Math.min(1, mic * 1.6) * 16;
      ringRef.current?.setAttribute("r", String(r));
      ringRef.current?.setAttribute("opacity", mood === "listening" ? String(0.25 + Math.min(0.5, mic)) : "0");
      ring2Ref.current?.setAttribute("r", String(r + 10));
      ring2Ref.current?.setAttribute("opacity", mood === "listening" ? String(0.12 + Math.min(0.3, mic / 2)) : "0");
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [mood, speakLevel, micLevel]);

  const L = look;
  const happy = mood === "happy";
  const thinking = mood === "thinking";
  const talking = mood === "speaking";
  const clothId = `cloth-${uid}`;
  const glowId = `glow-${uid}`;

  return (
    <div className={`jodi-av jodi-av--${mood}`} style={{ width: size, height: size }} aria-hidden="true">
      <style>{CSS}</style>
      <svg viewBox="0 0 200 200" width={size} height={size}>
        <defs>
          <radialGradient id={glowId} cx="50%" cy="45%" r="55%">
            <stop offset="0" stopColor="#FFE3EA" />
            <stop offset="1" stopColor="#FFF8F5" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={clothId} x1="0" x2="1">
            <stop offset="0" stopColor={L.outfitColor} stopOpacity="1" />
            <stop offset=".55" stopColor={L.outfitColor} />
            <stop offset="1" stopColor="#ffffff" stopOpacity=".18" />
          </linearGradient>
        </defs>

        {/* listening rings (driven by mic level) */}
        <circle ref={ring2Ref} cx="100" cy="100" r="88" fill="none" stroke="#16a34a" strokeWidth="2" opacity="0" />
        <circle ref={ringRef} cx="100" cy="100" r="78" fill="none" stroke="#22c55e" strokeWidth="3" opacity="0" />
        <circle cx="100" cy="100" r="80" fill={`url(#${glowId})`} />

        {/* hair that sits behind the body and head */}
        <g className="jav-head">
          <HairBack look={L} />
        </g>

        <g className="jav-body">
          <path d={SHOULDERS} fill={L.outfitColor} />
          <path d={SHOULDERS} fill={`url(#${clothId})`} opacity=".35" />
          <path d="M88 128 L112 128 L110 150 Q100 156 90 150 Z" fill={L.skinShade} />
          <OutfitDetails look={L} />
          {L.necklace && (
            <g>
              <path d="M88 147 Q100 161 112 147" fill="none" stroke={GOLD} strokeWidth="2.5" />
              <circle cx="100" cy="158" r="3.2" fill={GOLD} />
            </g>
          )}
        </g>

        <g className="jav-head">
          {/* ears + earrings */}
          <ellipse cx="53" cy="98" rx="7" ry="10" fill={L.skinShade} />
          <ellipse cx="147" cy="98" rx="7" ry="10" fill={L.skinShade} />
          <Earrings kind={L.earrings} />

          {/* face */}
          <ellipse cx="100" cy="96" rx="47" ry="50" fill={L.skin} />
          <HairFront look={L} />
          {L.pottu && <circle cx="100" cy="76" r="3" fill="#B50033" />}

          {/* eyebrows */}
          <g className="jav-brows">
            <path d="M74 81 Q83 76 92 81" fill="none" stroke={L.hairColor} strokeWidth={L.gender === "male" ? 3.6 : 2.8} strokeLinecap="round" />
            <path d="M108 81 Q117 76 126 81" fill="none" stroke={L.hairColor} strokeWidth={L.gender === "male" ? 3.6 : 2.8} strokeLinecap="round" />
          </g>

          {/* eyes */}
          {happy ? (
            <g fill="none" stroke="#221413" strokeWidth="3.5" strokeLinecap="round">
              <path d="M75 96 Q83 88 91 96" />
              <path d="M109 96 Q117 88 125 96" />
            </g>
          ) : (
            <g className="jav-eyes">
              <g className={thinking ? "jav-look-up" : ""}>
                <ellipse cx="83" cy="95" rx="5.6" ry="7" fill="#221413" />
                <ellipse cx="117" cy="95" rx="5.6" ry="7" fill="#221413" />
                <circle cx="85.3" cy="92.2" r="2" fill="#fff" />
                <circle cx="119.3" cy="92.2" r="2" fill="#fff" />
                {L.gender === "female" && (
                  <g stroke="#221413" strokeWidth="1.6" strokeLinecap="round">
                    <path d="M77 90 L74.5 88" />
                    <path d="M123 90 L125.5 88" />
                  </g>
                )}
              </g>
            </g>
          )}

          {L.glasses && (
            <g fill="#ffffff" fillOpacity=".12" stroke="#2B2B2B" strokeWidth="2.4">
              <rect x="71" y="85" width="24" height="18" rx="6" />
              <rect x="105" y="85" width="24" height="18" rx="6" />
              <path d="M95 92 Q100 89 105 92" fill="none" />
              <path d="M71 91 L56 89" fill="none" />
              <path d="M129 91 L144 89" fill="none" />
            </g>
          )}

          {/* cheeks + nose */}
          <ellipse cx="69" cy="111" rx="8" ry="5" fill="#F08A8A" opacity={happy || talking ? 0.55 : 0.35} />
          <ellipse cx="131" cy="111" rx="8" ry="5" fill="#F08A8A" opacity={happy || talking ? 0.55 : 0.35} />
          <path d="M98 101 Q100 106 102 101" fill="none" stroke={L.skinShade} strokeWidth="2" strokeLinecap="round" />
          {L.noseStud && <circle cx="105" cy="104" r="1.7" fill="#FFF7E0" stroke={GOLD} strokeWidth=".6" />}

          <FacialHair kind={L.facialHair ?? "none"} color={L.hairColor} />

          {/* mouth: smile at rest, opens with the voice */}
          <path
            d={happy ? "M86 117 Q100 133 114 117 Q100 125 86 117Z" : "M89 118 Q100 127 111 118"}
            fill={happy ? LIPS : "none"}
            stroke={L.gender === "female" ? "#9B2C3B" : LIPS}
            strokeWidth="3"
            strokeLinecap="round"
          />
          <ellipse ref={mouthRef} cx="100" cy="121" rx="7" ry="1.2" fill={LIPS} opacity="0" />

          {/* braid falls over the shoulder, in front */}
          {L.hair === "braid" && <Braid color={L.hairColor} flowers={!!L.flowers} />}
        </g>

        {thinking && (
          <g className="jav-dots" fill="#fff" stroke="#E5D5D9">
            <circle cx="150" cy="40" r="5" />
            <circle cx="164" cy="28" r="6" />
            <circle cx="180" cy="16" r="7" />
          </g>
        )}

        {happy && (
          <g fill="#E8436B">
            <path className="jav-heart h1" d="M30 60 c0-6 8-8 10-2 c2-6 10-4 10 2 c0 6-10 12-10 12 s-10-6-10-12Z" />
            <path className="jav-heart h2" d="M152 44 c0-5 7-7 9-2 c2-5 9-3 9 2 c0 5-9 10-9 10 s-9-5-9-10Z" />
            <path className="jav-heart h3" d="M160 120 c0-4 6-6 7-1.5 c1.5-4.5 7-2.5 7 1.5 c0 4-7 8-7 8 s-7-4-7-8Z" />
          </g>
        )}
      </svg>
    </div>
  );
}

// ---- parts ----------------------------------------------------------------

const DOME = "M50 98 C46 52 72 36 100 36 C128 36 154 52 150 98 Z";

function Jasmine({ points }: { points: [number, number][] }) {
  return (
    <g>
      {points.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="3.6" fill="#FFFDF5" stroke="#E7DFC6" strokeWidth=".8" />
      ))}
    </g>
  );
}

function HairBack({ look }: { look: AvatarLook }) {
  const c = look.hairColor;
  switch (look.hair) {
    case "bun":
      return (
        <g>
          <circle cx="146" cy="72" r="17" fill={c} />
          {look.flowers && <Jasmine points={[[133, 56], [142, 52], [151, 54], [158, 61], [162, 70], [162, 80]]} />}
          <path d={DOME} fill={c} />
        </g>
      );
    case "long":
      return (
        <path
          d="M46 100 C38 50 70 32 100 32 C130 32 162 50 154 100 C156 130 160 160 158 186 C144 192 132 186 128 174 L72 174 C68 186 56 192 42 186 C40 160 44 130 46 100Z"
          fill={c}
        />
      );
    case "bob":
      return (
        <path
          d="M46 100 C40 50 70 34 100 34 C130 34 160 50 154 100 C156 118 154 132 146 140 C140 132 132 128 124 128 L76 128 C68 128 60 132 54 140 C46 132 44 118 46 100Z"
          fill={c}
        />
      );
    case "braid":
      return (
        <g>
          <path d={DOME} fill={c} />
          {look.flowers && <Jasmine points={[[140, 66], [146, 72], [149, 80]]} />}
        </g>
      );
    case "ponytail":
      return (
        <g>
          <path d="M132 46 C166 36 180 72 172 110 C168 130 158 140 150 136 C162 108 158 78 140 62Z" fill={c} />
          <path d={DOME} fill={c} />
          <circle cx="139" cy="50" r="4.5" fill={look.outfitColor} />
        </g>
      );
    default:
      return null; // male hair is all in front
  }
}

function HairFront({ look }: { look: AvatarLook }) {
  const c = look.hairColor;
  switch (look.hair) {
    case "bun":
    case "braid":
    case "ponytail":
      // centre parting
      return (
        <path
          d="M54 88 C58 60 80 50 100 52 C120 50 142 60 146 88 C138 72 122 64 104 66 L100 60 L96 66 C78 64 62 72 54 88Z"
          fill={c}
        />
      );
    case "long":
      return (
        <g fill={c}>
          <path d="M54 92 C56 60 84 46 110 50 C134 54 148 70 146 94 C138 78 124 68 100 66 C84 66 66 74 54 92Z" />
          <path d="M53 92 C48 120 50 142 57 160 L64 157 C59 138 58 116 61 96Z" />
          <path d="M147 92 C152 120 150 142 143 160 L136 157 C141 138 142 116 139 96Z" />
        </g>
      );
    case "bob":
      return (
        <g fill={c}>
          <path d="M54 88 C56 58 80 47 100 47 C120 47 144 58 146 88 C134 77 120 73 100 73 C80 73 66 77 54 88Z" />
          <path d="M53 90 C49 112 51 128 56 138 L63 135 C59 122 59 108 61 94Z" />
          <path d="M147 90 C151 112 149 128 144 138 L137 135 C141 122 141 108 139 94Z" />
        </g>
      );
    case "sidepart":
      return (
        <g>
          <path d="M50 92 C44 50 74 32 102 32 C130 32 156 50 150 92 C148 76 140 66 128 62 C112 58 96 56 82 60 C66 64 54 74 50 92Z" fill={c} />
          <path d="M82 38 Q78 48 80 60" fill="none" stroke="#ffffff" strokeOpacity=".22" strokeWidth="2" />
        </g>
      );
    case "crop":
      return <path d="M54 86 C52 50 76 38 100 38 C124 38 148 50 146 86 C140 68 124 60 100 60 C76 60 60 68 54 86Z" fill={c} />;
    case "curly":
      return (
        <g fill={c}>
          <path d="M52 90 C48 52 74 38 100 38 C126 38 152 52 148 90 C140 70 122 62 100 62 C78 62 60 70 52 90Z" />
          {[[57, 76], [62, 60], [74, 47], [88, 40], [102, 37], [116, 40], [130, 47], [140, 59], [145, 75]].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="10" />
          ))}
        </g>
      );
    case "wavy":
      return (
        <path
          d="M50 92 C42 48 78 28 106 32 C136 34 158 54 150 92 C148 74 138 64 122 62 C118 70 106 72 98 66 C88 72 72 72 66 66 C58 72 52 80 50 92Z"
          fill={c}
        />
      );
    default:
      return null;
  }
}

function Braid({ color, flowers }: { color: string; flowers: boolean }) {
  const parts = [
    [140, 120],
    [143, 132],
    [145, 144],
    [147, 156],
    [148, 168],
    [149, 180],
  ];
  return (
    <g>
      {parts.map(([x, y]) => (
        <ellipse key={y} cx={x} cy={y} rx="7.5" ry="7.8" fill={color} stroke="#000" strokeOpacity=".25" strokeWidth="1" />
      ))}
      <path d="M146 188 L152 188 L154 198 L144 198 Z" fill={GOLD} />
      {flowers && <Jasmine points={[[136, 112], [143, 110]]} />}
    </g>
  );
}

function Earrings({ kind }: { kind: AvatarLook["earrings"] }) {
  const pair = (x: number) => {
    if (kind === "jhumka")
      return (
        <g key={x} fill={GOLD}>
          <circle cx={x} cy="109" r="2.4" />
          <path d={`M${x - 4.5} 112 L${x + 4.5} 112 L${x + 3} 120 L${x - 3} 120 Z`} />
          <circle cx={x} cy="122" r="1.5" />
        </g>
      );
    if (kind === "studs") return <circle key={x} cx={x} cy="108" r="2.3" fill="#FFF7E0" stroke={GOLD} strokeWidth="1" />;
    if (kind === "hoops") return <circle key={x} cx={x} cy="113" r="5" fill="none" stroke={GOLD} strokeWidth="1.8" />;
    return null;
  };
  return <g>{[53, 147].map(pair)}</g>;
}

function FacialHair({ kind, color }: { kind: NonNullable<AvatarLook["facialHair"]>; color: string }) {
  const moustache = (
    <path d="M86 112 C92 106 98 107 100 109.5 C102 107 108 106 114 112 C108 113 104 113 100 111.5 C96 113 92 113 86 112Z" fill={color} />
  );
  if (kind === "moustache") return moustache;
  if (kind === "stubble")
    return (
      <path
        d="M58 104 C60 136 80 148 100 148 C120 148 140 136 142 104 C138 126 124 138 100 138 C76 138 62 126 58 104Z M88 112 Q100 107 112 112 Q100 110 88 112Z"
        fill={color}
        opacity=".25"
      />
    );
  if (kind === "beard")
    return (
      <g>
        <path
          d="M55 98 C55 140 78 153 100 153 C122 153 145 140 145 98 C141 118 132 126 124 124 C118 119 108 116 100 118 C92 116 82 119 76 124 C68 126 59 118 55 98Z"
          fill={color}
        />
        {moustache}
      </g>
    );
  return null;
}

function OutfitDetails({ look }: { look: AvatarLook }) {
  const { outfit, accent, skin } = look;
  switch (outfit) {
    case "saree":
      return (
        <g>
          <path d="M70 150 C92 170 112 186 128 200 L114 200 C100 188 84 172 62 154 Z" fill={accent} opacity=".95" />
          <path d="M66 152 C88 172 106 188 120 200" fill="none" stroke="#8E0028" strokeWidth="1" strokeDasharray="2 3" />
        </g>
      );
    case "kurti":
      return (
        <g>
          <path d="M86 146 L100 168 L114 146Z" fill={skin} />
          <path d="M84 146 L100 171 L116 146" fill="none" stroke={accent} strokeWidth="2.5" strokeLinejoin="round" />
          {[0, 1, 2, 3].map((i) => (
            <circle key={i} cx={100} cy={176 + i * 6} r="1.4" fill={accent} />
          ))}
        </g>
      );
    case "blazer":
      return (
        <g>
          <path d="M84 147 L100 180 L116 147Z" fill={accent} />
          <path d="M82 147 L97 178 L86 200" fill="none" stroke="#ffffff" strokeOpacity=".28" strokeWidth="2.5" />
          <path d="M118 147 L103 178 L114 200" fill="none" stroke="#ffffff" strokeOpacity=".28" strokeWidth="2.5" />
          <circle cx="100" cy="190" r="2" fill="#ffffff" fillOpacity=".5" />
        </g>
      );
    case "halfsaree":
      return (
        <g>
          <path d="M86 146 Q100 160 114 146" fill={skin} />
          <path d="M52 158 C80 168 110 184 136 200 L112 200 C92 188 70 176 44 168Z" fill={accent} />
          <path d="M50 162 C78 172 106 188 128 200" fill="none" stroke={GOLD} strokeWidth="1.6" />
        </g>
      );
    case "collarKurti":
      return (
        <g>
          <path d="M84 146 L100 158 L92 167 Z" fill={accent} />
          <path d="M116 146 L100 158 L108 167 Z" fill={accent} />
          {[0, 1, 2].map((i) => (
            <circle key={i} cx={100} cy={166 + i * 8} r="1.6" fill={accent} />
          ))}
        </g>
      );
    case "shirt":
      return (
        <g>
          <path d="M84 145 L100 160 L90 169 Z" fill={accent} />
          <path d="M116 145 L100 160 L110 169 Z" fill={accent} />
          <path d="M100 160 L100 200" stroke={accent} strokeWidth="1.5" />
          {[0, 1, 2].map((i) => (
            <circle key={i} cx={100} cy={170 + i * 10} r="1.6" fill="#94A3B8" />
          ))}
        </g>
      );
    case "blazerShirt":
      return (
        <g>
          <path d="M84 147 L100 180 L116 147Z" fill={accent} />
          <path d="M86 147 L100 158 L94 164 Z" fill="#ffffff" />
          <path d="M114 147 L100 158 L106 164 Z" fill="#ffffff" />
          <path d="M82 147 L97 178 L86 200" fill="none" stroke="#ffffff" strokeOpacity=".25" strokeWidth="2.5" />
          <path d="M118 147 L103 178 L114 200" fill="none" stroke="#ffffff" strokeOpacity=".25" strokeWidth="2.5" />
        </g>
      );
    case "kurta":
      return (
        <g>
          <path d="M86 148 Q100 156 114 148" fill="none" stroke={accent} strokeWidth="3" strokeLinecap="round" />
          <path d="M100 154 L100 190" stroke={accent} strokeWidth="1.6" />
          {[0, 1, 2].map((i) => (
            <circle key={i} cx={100} cy={162 + i * 9} r="1.8" fill={accent} />
          ))}
        </g>
      );
    case "polo":
      return (
        <g>
          <path d="M86 146 L100 156 L93 164 Z" fill={accent} />
          <path d="M114 146 L100 156 L107 164 Z" fill={accent} />
          <path d="M100 156 L100 172" stroke={accent} strokeWidth="1.5" />
          <circle cx="100" cy="162" r="1.5" fill={accent} />
          <circle cx="100" cy="169" r="1.5" fill={accent} />
        </g>
      );
    default:
      return null;
  }
}

// Transforms rotate/translate around the neck, so set the origin in SVG units.
const CSS = `
.jodi-av svg { overflow: visible; display: block; }
.jodi-av .jav-head, .jodi-av .jav-body { transform-box: view-box; transform-origin: 100px 150px; }
.jodi-av .jav-head { animation: jav-breathe 3.6s ease-in-out infinite; transition: transform .4s ease; }
.jodi-av .jav-body { animation: jav-breathe-body 3.6s ease-in-out infinite; }
.jodi-av .jav-eyes { transform-box: view-box; transform-origin: 100px 95px; animation: jav-blink 4.2s infinite; }
.jodi-av .jav-look-up { transform: translate(3px, -3px); transition: transform .3s ease; }
.jodi-av--speaking .jav-head { animation: jav-talk .9s ease-in-out infinite; }
.jodi-av--listening .jav-head { animation: none; transform: rotate(-7deg); }
.jodi-av--listening .jav-brows { transform: translateY(-2px); }
.jodi-av--thinking .jav-head { animation: none; transform: rotate(4deg); }
.jodi-av--happy .jav-head { animation: jav-bounce 1.2s ease-in-out infinite; }
.jodi-av .jav-dots circle { animation: jav-dot 1.2s ease-in-out infinite; }
.jodi-av .jav-dots circle:nth-child(2) { animation-delay: .2s; }
.jodi-av .jav-dots circle:nth-child(3) { animation-delay: .4s; }
.jodi-av .jav-heart { transform-box: fill-box; transform-origin: center; animation: jav-float 2.4s ease-in-out infinite; }
.jodi-av .jav-heart.h2 { animation-delay: .6s; }
.jodi-av .jav-heart.h3 { animation-delay: 1.2s; }
@keyframes jav-breathe { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-2px); } }
@keyframes jav-breathe-body { 0%,100% { transform: scaleY(1); } 50% { transform: scaleY(1.015); } }
@keyframes jav-blink { 0%,92%,100% { transform: scaleY(1); } 95% { transform: scaleY(.1); } }
@keyframes jav-talk { 0%,100% { transform: rotate(0) translateY(0); } 30% { transform: rotate(2deg) translateY(-1px); } 70% { transform: rotate(-2deg) translateY(0); } }
@keyframes jav-bounce { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
@keyframes jav-dot { 0%,100% { opacity: .3; transform: translateY(0); } 50% { opacity: 1; transform: translateY(-3px); } }
@keyframes jav-float { 0% { opacity: 0; transform: translateY(6px) scale(.8); } 30% { opacity: 1; } 100% { opacity: 0; transform: translateY(-16px) scale(1.1); } }
@media (prefers-reduced-motion: reduce) {
  .jodi-av * { animation: none !important; transition: none !important; }
}
`;
