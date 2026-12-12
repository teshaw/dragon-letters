import { flattenPath } from "./geometry.js";
import { PROPS } from "./props.js";

// Letter skeletons. Each letter is a list of strokes (one dragon per stroke), written as SVG-style paths in a unit box:
// x runs 0..1 across the letter (scaled by its width), y runs 0..1 from top to bottom. Supported commands (absolute only):
//   M x,y               start point
//   L x,y               straight line
//   Q cx,cy x,y         quadratic curve
//   C c1x,c1y c2x,c2y x,y  cubic curve
// Gentle bows on the "straight" strokes keep the bodies from looking ruled; corners are still softened later by chaikin().
const PATHS = {
  A: ["M0,1 C.12,.6 .34,.16 .5,0 C.66,.16 .88,.6 1,1", "M.18,.66 Q.5,.58 .82,.66"],
  B: ["M0,1 Q.04,.5 0,0 L.58,0 C.96,0 .96,.5 .58,.5 L0,.5", "M.58,.5 C1.06,.5 1.06,1 .6,1 L0,1"],
  C: ["M1,.18 C.75,-.06 .1,-.04 0,.5 C.04,.96 .7,1.06 1,.82"],
  D: ["M0,0 Q.04,.5 0,1", "M.05,0 L.38,0 C1.06,0 1.06,1 .38,1 L.05,1"],
  E: ["M.98,.03 Q.5,-.04 0,0 Q.04,.5 0,1 Q.5,1.04 1,.96", "M0,.5 Q.38,.45 .75,.53"],
  F: ["M1,.03 Q.5,-.04 0,0 Q.04,.5 0,1", "M0,.5 Q.38,.45 .75,.53"],
  G: ["M1,.18 C.75,-.06 .1,-.04 0,.5 C.04,.96 .7,1.06 1,.76 L1,.55 Q.78,.5 .55,.56"],
  H: ["M0,0 Q.05,.5 0,1", "M1,0 Q.95,.5 1,1", "M0,.5 Q.5,.42 1,.5"],
  I: ["M.5,0 C.7,.3 .3,.7 .5,1"],
  J: ["M1,0 Q1.03,.35 1,.65 C1,1.06 .12,1.1 0,.72"],
  K: ["M0,0 Q.05,.5 0,1", "M1,0 Q.42,.32 .05,.55 Q.55,.68 1,1"],
  L: ["M0,0 Q.05,.55 0,1 Q.5,.95 1,1"],
  M: ["M0,1 C-.02,.6 0,.25 .04,0 Q.3,.25 .5,.6 Q.7,.25 .96,0 C1,.25 1.02,.6 1,1"],
  N: ["M0,1 Q-.04,.5 0,0 C.45,.2 .55,.8 1,1 Q1.04,.5 1,0"],
  O: ["M.62,.02 C1.1,.1 1.1,.95 .5,1 C-.1,.95 -.1,.08 .48,0"],
  P: ["M0,1 Q.04,.5 0,0 L.55,0 C1.05,0 1.05,.55 .55,.55 L0,.55"],
  Q: ["M.62,.02 C1.1,.1 1.1,.95 .5,1 C-.1,.95 -.1,.08 .48,0", "M.58,.68 Q.72,.95 1,1.05"],
  R: ["M0,1 Q.04,.5 0,0 L.55,0 C1.05,0 1.05,.55 .55,.55 L0,.55", "M.45,.55 C.72,.6 .74,.95 1,1"],
  S: ["M1,.15 C.8,-.05 .04,-.05 .04,.25 C.04,.5 .96,.46 .96,.75 C.96,1.05 .2,1.05 0,.85"],
  T: ["M0,.05 Q.5,-.05 1,.05", "M.5,0 C.42,.35 .58,.65 .5,1"],
  U: ["M0,0 Q-.03,.3 0,.6 C0,1.07 1,1.07 1,.6 Q1.03,.3 1,0"],
  V: ["M0,0 Q.32,.48 .5,1 Q.68,.48 1,0"],
  W: ["M0,0 Q.1,.6 .25,1 Q.34,.55 .5,.35 Q.66,.55 .75,1 Q.9,.6 1,0"],
  X: ["M0,0 C.5,.2 .5,.8 1,1", "M1,0 C.5,.2 .5,.8 0,1"],
  Y: ["M0,0 Q.42,.12 .5,.5 Q.58,.12 1,0", "M.5,.5 Q.44,.75 .5,1"],
  Z: ["M0,.05 Q.5,-.05 1,0 C.55,.3 .45,.7 0,1 Q.5,.92 1,1"],
  // the one dragon among the punctuation: its body curls through the loops of the ampersand
  "&": ["M.9,.3 C.8,.02 .3,-.04 .2,.25 C.1,.5 .4,.62 .5,.55 C.65,.45 .25,.5 .1,.78 C-.02,1 .5,1.08 .66,.82 C.78,.6 .95,.62 1,.92"],
};
export const LETTERS = Object.fromEntries(Object.entries(PATHS).map(([c, strokes]) => [c, strokes.map(d => flattenPath(d))]));
// Widths in letter widths. Props take their width from props.js, so adding a prop needs no change here.
export const WIDTH = { I: .25, J: .6, L: .7, M: 1.1, W: 1.2, " ": .5, ...Object.fromEntries(Object.entries(PROPS).map(([c, p]) => [c, p.w])) };
export const wOf = c => WIDTH[c] ?? .8;
