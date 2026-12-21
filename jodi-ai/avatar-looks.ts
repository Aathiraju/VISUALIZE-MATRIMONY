// One look per Jodi voice: each voice is its own character with a unique face,
// hair, outfit and accessories. Keys match JODI_VOICES ids.

export type HairStyle =
  | "bun" | "long" | "bob" | "braid" | "ponytail" // female
  | "sidepart" | "crop" | "curly" | "wavy"; // male
export type Outfit = "saree" | "kurti" | "blazer" | "halfsaree" | "collarKurti" | "shirt" | "blazerShirt" | "kurta" | "polo";
export type Earrings = "jhumka" | "studs" | "hoops" | "none";
export type FacialHair = "none" | "moustache" | "stubble" | "beard";

export type AvatarLook = {
  gender: "female" | "male";
  skin: string;
  skinShade: string;
  hair: HairStyle;
  hairColor: string;
  outfit: Outfit;
  outfitColor: string; // main colour
  accent: string; // border / dupatta / shirt underneath
  earrings: Earrings;
  pottu?: boolean;
  noseStud?: boolean;
  necklace?: boolean;
  glasses?: boolean;
  flowers?: boolean; // jasmine in the hair
  facialHair?: FacialHair;
};

export const AVATAR_LOOKS: Record<string, AvatarLook> = {
  kavitha: {
    gender: "female", skin: "#E9B48C", skinShade: "#D99B70",
    hair: "bun", hairColor: "#24150F", flowers: true,
    outfit: "saree", outfitColor: "#B50033", accent: "#F2B33D",
    earrings: "jhumka", pottu: true, necklace: true,
  },
  kavya: {
    gender: "female", skin: "#F2C7A6", skinShade: "#E2AE88",
    hair: "long", hairColor: "#3A2418",
    outfit: "kurti", outfitColor: "#0F766E", accent: "#F2B33D",
    earrings: "studs", pottu: true,
  },
  shruti: {
    gender: "female", skin: "#D9A07A", skinShade: "#C68761",
    hair: "bob", hairColor: "#1E1411",
    outfit: "blazer", outfitColor: "#1E2A4A", accent: "#F5F5F0",
    earrings: "studs", glasses: true,
  },
  roopa: {
    gender: "female", skin: "#C98B64", skinShade: "#B4754F",
    hair: "braid", hairColor: "#1B110D", flowers: true,
    outfit: "halfsaree", outfitColor: "#E0A11B", accent: "#15803D",
    earrings: "jhumka", pottu: true, noseStud: true,
  },
  priya: {
    gender: "female", skin: "#EDBB98", skinShade: "#DCA27D",
    hair: "ponytail", hairColor: "#2E1C14",
    outfit: "collarKurti", outfitColor: "#F28C7A", accent: "#FFF1E6",
    earrings: "hoops",
  },
  mani: {
    gender: "male", skin: "#C98B64", skinShade: "#B4754F",
    hair: "sidepart", hairColor: "#1B110D", facialHair: "moustache",
    outfit: "shirt", outfitColor: "#F7F7F2", accent: "#CBD5E1",
    earrings: "none",
  },
  gokul: {
    gender: "male", skin: "#E0AA80", skinShade: "#CD9268",
    hair: "crop", hairColor: "#22160F", facialHair: "stubble",
    outfit: "blazerShirt", outfitColor: "#1F2E52", accent: "#BFDBFE",
    earrings: "none",
  },
  vijay: {
    gender: "male", skin: "#B97A55", skinShade: "#A06442",
    hair: "curly", hairColor: "#160E0A", facialHair: "beard",
    outfit: "kurta", outfitColor: "#7F1D3A", accent: "#F2B33D",
    earrings: "none",
  },
  anand: {
    gender: "male", skin: "#EBBF9A", skinShade: "#DAA57E",
    hair: "wavy", hairColor: "#2B1B12", glasses: true,
    outfit: "polo", outfitColor: "#0E7490", accent: "#E0F2FE",
    earrings: "none",
  },
};

export function lookFor(voiceId: string): AvatarLook {
  return AVATAR_LOOKS[voiceId] ?? AVATAR_LOOKS.kavitha;
}
