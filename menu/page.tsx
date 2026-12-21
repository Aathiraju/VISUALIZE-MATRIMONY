import { BottomNav } from "../matches/bottom-nav";
import { MenuScreen } from "./menu-screen";

export default function MenuPage() {
  return (
    <>
      <MenuScreen />
      <BottomNav active="menu" />
    </>
  );
}
