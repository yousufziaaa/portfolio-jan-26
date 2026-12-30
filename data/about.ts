/**
 * Polaroids on /about. Add as many as you like; the gallery wraps.
 * `id` lets a phrase in the About copy point at a photo. `colour` tints the
 * lattice when the photo is hovered (optional).
 */

export type Photo = {
  id: string;
  src: string;
  caption: string;
  alt: string;
  colour?: string;
};

export const photos: Photo[] = [
  { id: "kitchen", src: "/kitchen.JPG", caption: "the kitchen", alt: "Cinnamon rolls in a tray", colour: "#ff9b7a" },
  { id: "games", src: "/board-games.jpg", caption: "game night", alt: "A board game mid-play", colour: "#ffe066" },
  { id: "camera", src: "/camera.JPG", caption: "behind the camera", alt: "A lit-up street at night", colour: "#9fdcff" },
  { id: "away", src: "/exploring.JPG", caption: "somewhere new", alt: "Red cliffs under a blue sky", colour: "#d4b8ff" },
];

/** The About copy, shared by every mode. A `{ photo }` part points at one of the photos above. */
export const about: (string | { photo: string; label: string })[][] = [
  ["Thanks for taking the time to have a gander at my little corner of the internet :)"],
  [
    "I'm Yousuf, a designer and engineer, and I studied engineering at the University of Waterloo. I've been designing since 2019, though the good stuff only really started in 2022. I've had the immense privilege of working at some incredible companies, surrounded by some of the most talented people.",
  ],
  [
    "Design takes up most of my waking (and sleeping) hours, but that's not all there is. Outside of Figma, you'll likely find me ",
    { photo: "kitchen", label: "cheffing something up in the kitchen" },
    " or ",
    { photo: "games", label: "playing board games with friends" },
    ". If not, I'm probably out ",
    { photo: "camera", label: "taking shots with my camera" },
    " or ",
    { photo: "away", label: "exploring a new country" },
    ".",
  ],
];
