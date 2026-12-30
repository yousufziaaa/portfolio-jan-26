import type { Viewport } from "next";
import { pen } from "@/app/fonts";
import ModeSwitch from "@/components/mode/ModeSwitch";
import EdgeStrips from "@/components/site/Edges";
import s from "@/components/simple/simple.module.css";

const PAPER = "#faf9f6";

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: PAPER };

export default function SimpleLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${s.page} ${pen.variable}`}>
      <EdgeStrips top={PAPER} bottom={PAPER} />
      <main>{children}</main>
      <ModeSwitch mode="simple" />
    </div>
  );
}
