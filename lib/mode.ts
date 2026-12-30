/**
 * The three ways to see the portfolio. The choice lives in a cookie, and
 * middleware.ts serves that mode's version of whatever address was asked
 * for, so every URL works in every mode and Playful is what you get until
 * you pick something else.
 */
export const MODES = ["simple", "playful", "immersive"] as const;
export type Mode = (typeof MODES)[number];
export const DEFAULT_MODE: Mode = "playful";
export const MODE_COOKIE = "mode";

export const isMode = (v: unknown): v is Mode => MODES.includes(v as Mode);

export const MODE_LABEL: Record<Mode, string> = { simple: "Simple", playful: "Playful", immersive: "Immersive" };
