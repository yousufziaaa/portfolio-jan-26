// How someone appears, as plain words: safe to save, to send, and to receive from strangers. Nothing here draws.
import { PALETTE as P } from '../world/palette.js';

// Every colour is a pair: [now, after a burst]
export const CLOTH = {
  red: P.red, orange: P.orange, yellow: P.yellow, mint: P.leaf2, green: P.leaf, teal: P.teal, blue: P.blue, indigo: ['#4b3a9c', '#2a1fb8'],
  violet: P.violet, lilac: P.lilac, pink: P.pink, rose: P.rose, brown: ['#9a5638', '#a02c8c'], sand: P.sand, white: P.white, midnight: ['#3a1d63', '#1b1070'],
};
export const HAIR = {
  black: ['#21122f', '#150a45'], espresso: ['#432233', '#331266'], brown: ['#70402e', '#5f2184'], auburn: ['#a3492c', '#c23a68'], copper: ['#dd6a2e', '#ff6a3a'], honey: ['#e9b252', '#ffd24a'],
  silver: ['#b7b1c9', '#a4c4f2'], white: ['#f4efe6', '#fff3b8'], plum: ['#35164f', '#1b1070'], rose: P.rose, teal: P.teal, blue: ['#5a7be6', '#16bcdc'],
};
export const SKIN = {
  1: ['#ffe2cd', '#ffe6b4'], 2: ['#f8cda9', '#ffd599'], 3: ['#ecb68a', '#ffc685'], 4: ['#dba070', '#ffb873'], 5: ['#c38253', '#ffaa64'],
  6: ['#a5613f', '#ff9d5c'], 7: ['#8c4c32', '#ea8250'], 8: ['#773f2d', '#d16a4a'], 9: ['#633427', '#b45648'], 10: ['#502a24', '#984449'],
};
const cloth = Object.keys(CLOTH), or = ['none', ...cloth], worn = ['no', 'on'];
// Given by people the player has helped, one in each city: see game/rewards.js. Short words, because a look must stay under 400 bytes.
export const GIFTS = ['towel', 'mitts', 'bag', 'waist', 'glow'];
// What can be chosen. The first word of each list is not special; DEFAULT is.
export const CHOICES = {
  skin: Object.keys(SKIN), build: ['slim', 'medium', 'broad', 'full', 'round'],
  hair: ['bald', 'buzz', 'short', 'swept', 'bob', 'long', 'ponytail', 'knot', 'braids', 'curly', 'afro', 'headscarf', 'turban', 'cap', 'beanie'], hairColour: Object.keys(HAIR), cover: cloth, beard: ['none', 'moustache', 'short', 'full'],
  top: ['jacket', 'tee', 'stripes', 'hoodie', 'shirt', 'tunic', 'coat'], topColour: cloth, bottom: ['trousers', 'slim', 'wide', 'shorts', 'skirt', 'maxi'], bottomColour: cloth,
  shoes: ['trainers', 'boots', 'slipons', 'sandals'], shoesColour: cloth, backpack: or, scarf: or, glasses: or, headphones: or,
  towel: worn, mitts: worn, bag: worn, waist: worn, glow: worn,
};
export const COVERS = ['headscarf', 'turban', 'cap', 'beanie'];   // worn on the head, so they take the cover colour
export const DEFAULT = Object.freeze({
  skin: '6', build: 'medium', hair: 'knot', hairColour: 'plum', cover: 'yellow', beard: 'none', top: 'jacket', topColour: 'teal', bottom: 'trousers', bottomColour: 'indigo',
  shoes: 'trainers', shoesColour: 'red', backpack: 'yellow', scarf: 'red', glasses: 'none', headphones: 'none',
  towel: 'no', mitts: 'no', bag: 'no', waist: 'no', glow: 'no',
});

// Always a whole, valid look, whatever comes in. Anything unknown falls back, one word at a time.
export function clean(any) {
  const out = {};
  for (const k in DEFAULT) { let v; try { v = any?.[k]; } catch { /* a trap is not a look */ } out[k] = typeof v === 'string' && CHOICES[k].includes(v) ? v : DEFAULT[k]; }
  return out;
}
export const same = (a, b) => Object.keys(DEFAULT).every(k => a[k] === b[k]);

// A name to show above someone: at most 16 characters, with nothing invisible and no towers of accents
export const NAME = 16;
export function cleanName(any) {
  if (typeof any !== 'string') return '';
  const s = any.slice(0, 400).normalize('NFC').replace(/[\s\u2800]+/gu, ' ').replace(/[\p{C}\p{Default_Ignorable_Code_Point}]/gu, '').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/ +/g, ' ').trim();
  return Array.from(s).slice(0, NAME).join('').trim();
}

// Outfits that go together, in both worlds: top, bottom, shoes, two accents
const SETS = ['teal indigo red yellow red', 'yellow indigo white rose teal', 'rose midnight yellow teal white', 'white indigo orange red blue', 'orange midnight white teal yellow', 'violet sand rose yellow white', 'blue brown yellow red white', 'mint indigo pink yellow rose',
  'sand green brown orange teal', 'midnight sand red red yellow', 'pink teal white yellow violet', 'red indigo white sand yellow', 'green sand brown yellow orange', 'lilac midnight yellow teal pink', 'brown blue orange yellow white', 'white teal rose violet yellow'].map(s => s.split(' '));
const NATURAL = ['black', 'black', 'espresso', 'espresso', 'brown', 'auburn', 'copper', 'honey', 'silver', 'white', 'plum', 'rose', 'teal', 'blue'];
export function random(seed = Math.random() * 2 ** 32) {
  let a = 2166136261; for (const c of String(seed)) a = Math.imul(a ^ c.codePointAt(0), 16777619) >>> 0;
  const rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = l => l[Math.floor(rnd() * l.length)], some = (p, v) => rnd() < p ? v : 'none', [top, bottom, shoes, one, two] = pick(SETS), hair = pick(CHOICES.hair);
  return clean({ skin: pick(CHOICES.skin), build: pick(CHOICES.build), hair, hairColour: pick(NATURAL), cover: one, beard: hair === 'headscarf' ? 'none' : rnd() < .72 ? 'none' : pick(CHOICES.beard), top: pick(CHOICES.top), topColour: top, bottom: pick(CHOICES.bottom), bottomColour: bottom,
    shoes: pick(CHOICES.shoes), shoesColour: shoes, backpack: some(.45, one), scarf: hair === 'headscarf' ? 'none' : some(.35, two), glasses: some(.3, pick(['midnight', 'red', 'midnight', two])), headphones: ['afro', 'turban', 'headscarf'].includes(hair) ? 'none' : some(.2, two) });
}
