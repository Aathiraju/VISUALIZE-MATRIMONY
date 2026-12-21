// 2D or 3D animated video, chosen on the intro-style sheet after OTP.
// Every preview and the final video use the chosen player:
//   2D -> /story      (app/animation.html)
//   3D -> /story?v=3d (app/animation-3d.html)

export type StoryStyle = "2d" | "3d";

export const STORY_STYLE_KEY = "jodii:story-style";
/** Fired on window when the style changes, so an open preview can switch player. */
export const STORY_STYLE_EVENT = "jodii-story-style";

export function getStoryStyle(): StoryStyle {
  try {
    return sessionStorage.getItem(STORY_STYLE_KEY) === "3d" ? "3d" : "2d";
  } catch {
    return "2d";
  }
}

export function setStoryStyle(style: StoryStyle) {
  try {
    sessionStorage.setItem(STORY_STYLE_KEY, style);
  } catch {
    // storage blocked: the default (2D) is used
  }
  window.dispatchEvent(new CustomEvent(STORY_STYLE_EVENT, { detail: style }));
}

/** Player URL with the given query (e.g. "embed=1&preview=1"); hash goes after. */
export function storyUrl(query: string, style: StoryStyle = getStoryStyle()) {
  return `/story?${style === "3d" ? "v=3d&" : ""}${query}`;
}
