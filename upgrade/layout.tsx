import { Poppins } from "next/font/google";
import type { ReactNode } from "react";

import { FlashScrollbar } from "./flash-scrollbar";

// Poppins for every membership / payment screen (scoped to /upgrade).
const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export default function UpgradeLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`ms-font ${poppins.className}`}>
      {children}
      <FlashScrollbar />
    </div>
  );
}
