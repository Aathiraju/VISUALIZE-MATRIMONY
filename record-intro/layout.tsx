import type { Metadata } from "next";

import { RecordIntroFlow } from "./record-intro-flow";

export const metadata: Metadata = {
  title: "Record your introduction · Vision Jodii",
  description: "Record a short, guided selfie video introduction for your Vision Jodii profile.",
};

// The flow lives in the layout so the recorded take survives moving between
// /record-intro, /camera, /preview and /saved. The pages themselves are empty.
export default function RecordIntroLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <RecordIntroFlow />
      {children}
    </>
  );
}
