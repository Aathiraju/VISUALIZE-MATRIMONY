import { IntroVideoScreen } from "./intro-video-screen";

// After photo -> Jodi AI: the backend's video when the profile was saved,
// otherwise our story preview (then register/3).
export default function IntroVideoPage() {
  return (
    <main className="screen">
      <IntroVideoScreen nextHref="/register/3" />
    </main>
  );
}
