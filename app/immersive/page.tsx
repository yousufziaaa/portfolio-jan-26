import type { Metadata, Viewport } from "next";
import Door from "@/components/room/Door";
import { pen } from "@/app/fonts";

export const metadata: Metadata = { title: "The room" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#ffe699" };

/** Every address in Immersive mode is served by this one page; the room reads the address to know what to open. */
export default function Page() {
  return (
    <div className={pen.variable}>
      <Door />
    </div>
  );
}
