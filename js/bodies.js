// Body presets: one table describes each body's anatomy. Everything else reads from here, so a new preset is one entry.
// legs:    leg positions along the body (0 = tail, 1 = head); [] for legless bodies
// armWings: the wings are this body's forelimbs (the hips sit behind the wing roots, and arm and leg thicknesses match)
// girth:   body thickness as a fraction of the letter's unit; legLen: leg length in body widths; claws: toes per foot
// crest:   the back ridge used when Back is "Auto"; whiskers: long flowing whiskers on the head
// scales, density: the skin the preset suits (set when the body is picked; the Skin controls can still change it)
// head: the head type (see HEADS in head.js)
// tail, belly: the tail fin and belly pattern (Auto in the Customize panel uses these)
export const BODIES = {
  serpent:  { name: "Serpent",    group: "Legless", desc: "Long and legless, coiling like a sea serpent.", legs: [], girth: .065, crest: "spikes", scales: "overlap", density: 2, head: "serpent", tail: "none", belly: "smooth" },
  naga:     { name: "Naga",       group: "Legless", desc: "Slender and legless, with a mane and long whiskers.", legs: [], girth: .05, crest: "mane", whiskers: true, scales: "round", density: 4, head: "naga", tail: "tuft", belly: "rings" },
  wyrm:     { name: "Wyrm",       group: "Legless", desc: "Heavy and legless, with a ridge of spikes down the back.", legs: [], girth: .078, crest: "spikes", scales: "diamond", density: 2, head: "wyrm", tail: "finned", belly: "plates" },
  lindworm: { name: "Lindworm",   group: "Legs",    desc: "Thick, with one short pair of legs far back.", legs: [.12], girth: .068, legLen: 2.6, claws: 3, crest: "spikes", scales: "organic", density: 3, head: "lindworm", tail: "spade", belly: "fine" },
  wyvern:   { name: "Two-legged", group: "Legs",    desc: "Upright on two legs; the wings are its forelimbs.", legs: [.3], girth: .065, legLen: 3.2, claws: 3, crest: "spikes", armWings: true, scales: "overlap", density: 3, head: "wyvern", tail: "spade", belly: "smooth" },
  drake:    { name: "Four-legged", group: "Legs",   desc: "A classic four-legged drake with a pair of legs front and back.", legs: [.74, .26], girth: .072, legLen: 3.2, claws: 3, crest: "spikes", scales: "chevron", density: 2, head: "classic", tail: "none", belly: "fine" },
  basilisk: { name: "Basilisk",   group: "Legs",    desc: "Stocky and low, with short thick legs and a plated back.", legs: [.72, .28], girth: .085, legLen: 2.3, claws: 4, crest: "plates", scales: "diamond", density: 4, head: "basilisk", tail: "spade", belly: "plates" },
  eastern:  { name: "Eastern",    group: "Legs",    desc: "A long, slender eastern dragon with a mane, whiskers and four legs.", legs: [.72, .28], girth: .05, legLen: 2.4, claws: 4, crest: "mane", whiskers: true, scales: "chevron", density: 3, head: "eastern", tail: "tuft", belly: "rings" },
  six:      { name: "Six-legged", group: "Legs",    desc: "Three pairs of legs along a long, low body.", legs: [.85, .55, .25], girth: .066, legLen: 2.6, claws: 3, crest: "hooks", scales: "round", density: 2, head: "six", tail: "fan", belly: "fine" },
};
export const bodyOf = id => BODIES[id] || BODIES.serpent;

// Small schematic for a preset chip: the body line, its leg positions, and a head at the right
export function bodyIcon(id) {
  const B = bodyOf(id), x0 = 5, x1 = 35, y = 15, pt = t => [x0 + (x1 - x0) * t, y + 1.5 * Math.sin(t * Math.PI * 2)];
  const body = Array.from({ length: 13 }, (_, k) => pt(k / 12)).map(p => p.map(v => v.toFixed(1)).join(",")).join(" ");
  const legs = B.legs.map(u => { const [bx, by] = pt(u); return `<line x1="${bx.toFixed(1)}" y1="${by.toFixed(1)}" x2="${(bx - 2).toFixed(1)}" y2="${(by + 7).toFixed(1)}"/>`; }).join("");
  const dir = B.legs.length ? "" : `<path d="M${x0} ${y} q6 -4 12 0" fill="none"/>`;
  return `<svg viewBox="0 0 40 26" aria-hidden="true"><g stroke="currentColor" stroke-width="2.4" stroke-linecap="round" fill="none"><polyline points="${body}"/>${legs}${dir}</g><circle cx="${x1 + 2}" cy="${y - 1}" r="2.6" fill="currentColor"/></svg>`;
}
