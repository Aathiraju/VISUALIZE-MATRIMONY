import { BottomNav } from "../bottom-nav";
import { LIKED_YOU_IDS, LIKED_YOU_IDS_MALE, PROFILES, PROFILES_MALE } from "../profiles";
import { LikedListForViewer } from "./liked-list";

export default function LikedPage() {
  return (
    <>
      <LikedListForViewer forMaleViewer={PROFILES} forFemaleViewer={PROFILES_MALE} likedYouIds={LIKED_YOU_IDS} likedYouIdsFemaleViewer={LIKED_YOU_IDS_MALE} />
      <BottomNav active="liked" />
    </>
  );
}
