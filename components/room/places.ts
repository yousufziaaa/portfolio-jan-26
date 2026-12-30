import { COMPANY } from "@/components/site/palette";
import { labProjects } from "@/data/lab";
import { visibleWork } from "@/data/work";

/** Everything in the room you can walk up to, and the page each one is. */
export type Place = {
  id: string;
  path: string;
  label: string;
  /** What the action button says when you're standing next to it. */
  action: string;
  colour: string;
  /** Where to stand, off to one side so the object stays in view. */
  stand: [number, number];
  /** Which way the camera looks at it, in degrees; 180 is straight at the back wall. */
  face: number;
  /** Which way the character faces, if not the same. */
  turn?: number;
  /** What the camera looks at once it's open, and how far back it sits. */
  look: [number, number, number];
};

const SPOTS: Record<string, Pick<Place, "stand" | "face" | "turn" | "look">> = {
  groq: { stand: [-6.15, -2.3], face: 180, turn: 140, look: [-4.5, 2, -4] },
  phia: { stand: [-1.65, -2.3], face: 180, turn: 140, look: [0, 2, -4] },
  klarify: { stand: [2.85, -2.3], face: 180, turn: 140, look: [4.5, 2, -4] },
};

export const PLACES: Place[] = [
  ...visibleWork
    .filter((w) => SPOTS[w.slug])
    .map((w) => ({ id: w.slug, path: `/projects/${w.slug}`, label: w.title, action: `Open ${w.title}`, colour: COMPANY[w.slug], ...SPOTS[w.slug] })),
  { id: "lab", path: "/lab", label: "Lab", action: "Look round the lab", colour: "#ff8fc1", stand: [-8.45, -0.9], face: 220, turn: 190, look: [-8.4, 1.8, -3.1] },
  ...labProjects.map((p) => ({ id: p.slug, path: p.href, label: p.title, action: `Open ${p.title}`, colour: "#ffe066", stand: [-8.25, 2.85] as [number, number], face: 235, turn: 205, look: [-9.1, 1.7, 1] as [number, number, number] })),
  { id: "about", path: "/about", label: "About", action: "About Yousuf", colour: "#9fdcff", stand: [7.5, -0.35], face: 90, turn: 70, look: [9.7, 2, 0.3] },
];

export const placeAt = (path: string) => PLACES.find((p) => p.path === path);
