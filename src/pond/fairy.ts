// What a fairy of the pond looks like. She is painted like pond.jpg, and partly with it: her dress and
// her hat are cut from its lily pads. fairies.ts decides where she is and how she feels.
import pictureUrl from '../assets/pond/pond.jpg';

export type Mood = 'smile' | 'joy' | 'ask' | 'cross' | 'cheeky' | 'effort';

/** Lengths are in parts of a hundred of her height, from her middle. Everything here moves smoothly
 *  from one pose to the next. */
export interface Pose {
  /** Each hand and foot: how far out to its side, and down. Beyond the middle, arms cross. */
  leftX: number;
  leftY: number;
  rightX: number;
  rightY: number;
  leftFootX: number;
  leftFootY: number;
  rightFootX: number;
  rightFootY: number;
  /** Where she faces, from -1 on the left to 1 on the right. */
  turn: number;
  /** Where she looks: down is positive. */
  gaze: number;
  /** How far she leans, in radians. */
  lean: number;
}

export const REST: Pose = {
  leftX: 14,
  leftY: 10,
  rightX: 14,
  rightY: 10,
  leftFootX: 3.5,
  leftFootY: 46,
  rightFootX: 3.5,
  rightFootY: 44,
  turn: 0,
  gaze: 0,
  lean: 0,
};

const SKIN = { light: '#efd0a8', body: '#d5a67c', shade: '#a87350', line: '#5e3d2a' };
const INK = '#2b2a22';

/** One wears a lotus, one a lily pad, one yellow autumn leaves. `tint` turns the green of the pads into
 *  their colour, `wash` is that colour without the picture. */
export const KINDS = [
  { hat: 'lotus', hair: ['#8f5438', '#4c2a20'], tint: ['#cf7f80', '#8a6a62'], wash: '#d6a09a' },
  { hat: 'pad', hair: ['#7a5a35', '#3c2c1c'], tint: null, wash: '#7f9a4c' },
  { hat: 'leaves', hair: ['#5d5347', '#2c2a26'], tint: ['#cf9a2e', '#4a3c22'], wash: '#c9a04a' },
] as const;
export type Kind = (typeof KINDS)[number];

export interface Look {
  x: number;
  y: number;
  /** Her height in pixels. */
  size: number;
  kind: Kind;
  pose: Pose;
  mood: Mood;
  /** Runs on with time, for the wings. */
  phase: number;
  blinking: boolean;
  /** A turn on the spot, from 0 to 1. */
  spin: number;
  alpha: number;
}

type Ctx = CanvasRenderingContext2D;

/** A whole lily pad of pond.jpg, and a stone under water, in its pixels. */
const PAD = { x: 97, y: 700, r: 64 };
const STONE = { x: 270, y: 706, width: 168, height: 104 };

/** The pad in the colour of each fairy. Empty until the picture is here: then the colours are plain. */
const pads = new Map<Kind, HTMLCanvasElement>();
/** The stone by itself, because cutting it from the picture in every frame is slow. */
let stone: HTMLCanvasElement | undefined;

/** Fetches the picture, which the pond has loaded already. */
export async function loadPaint() {
  if (stone) return;
  const image = new Image();
  image.src = pictureUrl;
  await image.decode();
  stone = document.createElement('canvas');
  Object.assign(stone, { width: STONE.width, height: STONE.height });
  stone.getContext('2d')!.drawImage(image, -STONE.x, -STONE.y);
  for (const kind of KINDS) {
    const pad = document.createElement('canvas');
    pad.width = pad.height = PAD.r * 2;
    const ctx = pad.getContext('2d')!;
    ctx.drawImage(
      image,
      PAD.x - PAD.r,
      PAD.y - PAD.r,
      PAD.r * 2,
      PAD.r * 2,
      0,
      0,
      PAD.r * 2,
      PAD.r * 2,
    );
    for (const [i, mode] of (['color', 'screen'] as const).entries()) {
      if (!kind.tint) continue;
      ctx.globalCompositeOperation = mode;
      ctx.fillStyle = kind.tint[i];
      ctx.fillRect(0, 0, PAD.r * 2, PAD.r * 2);
    }
    pads.set(kind, pad);
  }
  // Those painted without the picture.
  leaves.clear();
}

function circle(ctx: Ctx, x: number, y: number, r: number, color: string, ry = r) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, r, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function line(ctx: Ctx, width: number, color: string, draw: () => void) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  draw();
  ctx.stroke();
}

/** A painted leaf from its foot at 0, 0 up to its tip: a slice of the lily pad, with its veins.
 *  `slice` is the direction in which it is cut from there. */
function paintLeaf(ctx: Ctx, kind: Kind, length: number, width: number, slice: number) {
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-width * 1.1, -length * 0.3, -width * 0.9, -length * 0.75, 0, -length);
    ctx.bezierCurveTo(width * 0.8, -length * 0.8, width * 1.15, -length * 0.35, 0, 0);
  };
  ctx.save();
  shape();
  ctx.fillStyle = kind.wash;
  ctx.fill();
  const pad = pads.get(kind);
  if (pad) {
    ctx.save();
    ctx.clip();
    ctx.rotate(-Math.PI / 2 - slice);
    const scale = length / 50;
    ctx.drawImage(pad, -PAD.r * scale, -PAD.r * scale, PAD.r * 2 * scale, PAD.r * 2 * scale);
    ctx.restore();
  }
  // Darker at its foot, as it lies under others there.
  const shade = ctx.createLinearGradient(0, 0, 0, -length * 0.6);
  shade.addColorStop(0, '#22321c70');
  shade.addColorStop(1, '#22321c00');
  ctx.fillStyle = shade;
  shape();
  ctx.fill();
  ctx.strokeStyle = '#2c3a1e8c';
  ctx.lineWidth = 0.45;
  ctx.stroke();
  line(ctx, 0.4, '#f6f2c86b', () => {
    ctx.moveTo(0, -length * 0.1);
    ctx.quadraticCurveTo(width * 0.1, -length * 0.5, 0, -length * 0.9);
  });
  ctx.restore();
}

/** Leaves that are painted already, as there are many of them in every frame. */
const leaves = new Map<string, HTMLCanvasElement>();
/** Pixels of such a leaf for each of its units: enough for the largest fairy on a sharp screen. */
const FINE = 3;

function leaf(ctx: Ctx, kind: Kind, length: number, width: number, slice: number) {
  const key = [kind.hat, length, width, slice].join();
  // From the middle of its foot, with room for the line around it.
  const side = width + 1;
  let painted = leaves.get(key);
  if (!painted) {
    painted = document.createElement('canvas');
    painted.width = Math.ceil(side * 2 * FINE);
    painted.height = Math.ceil((length + 2) * FINE);
    const own = painted.getContext('2d')!;
    own.scale(FINE, FINE);
    own.translate(side, length + 1);
    paintLeaf(own, kind, length, width, slice);
    leaves.set(key, painted);
  }
  ctx.drawImage(painted, -side, -length - 1, painted.width / FINE, painted.height / FINE);
}

/** Those of a dragonfly: long, and clear like the water. */
function wings(ctx: Ctx, f: Look) {
  const beat = 0.8 + 0.2 * Math.sin(f.phase * 26);
  for (const side of [-1, 1])
    for (const [angle, length, width] of [
      [1.95, 38, 5.5],
      [1.05, 52, 6.5],
    ]) {
      ctx.save();
      ctx.translate(side * 2 - f.pose.turn * 2, -4);
      ctx.scale(side * beat, 1);
      ctx.rotate(angle);
      const glass = ctx.createLinearGradient(0, 0, 0, -length);
      glass.addColorStop(0, '#cfe3c470');
      glass.addColorStop(0.6, '#d9ebd06b');
      glass.addColorStop(1, '#f3efc494');
      ctx.fillStyle = glass;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-width * 0.5, -length * 0.4, -width * 1.5, -length * 0.85, 0, -length);
      ctx.bezierCurveTo(width * 1.1, -length * 0.9, width, -length * 0.4, 0, 0);
      ctx.fill();
      ctx.strokeStyle = '#24484599';
      ctx.lineWidth = 0.45;
      ctx.stroke();
      line(ctx, 0.3, '#2d565080', () => {
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(width * 0.4, -length * 0.5, 0, -length);
        for (let at = 0.3; at < 0.8; at += 0.1) {
          ctx.moveTo(width * 0.2, -length * at);
          ctx.lineTo(-width * 0.8, -length * (at + 0.05));
          ctx.moveTo(width * 0.2, -length * at);
          ctx.lineTo(width * 0.7, -length * (at + 0.06));
        }
      });
      ctx.restore();
    }
}

/** An arm or a leg: a dark edge that shows a little, and light on its left. */
function limb(ctx: Ctx, width: number, path: () => void) {
  line(ctx, width + 0.7, SKIN.line + 'b0', path);
  line(ctx, width, SKIN.shade, path);
  ctx.save();
  ctx.translate(-0.4, -0.2);
  line(ctx, width * 0.72, SKIN.body, path);
  ctx.translate(-0.35, -0.1);
  line(ctx, width * 0.28, SKIN.light, path);
  ctx.restore();
}

function arm(ctx: Ctx, f: Look, side: number) {
  const { pose } = f;
  const [x, y] = side < 0 ? [pose.leftX, pose.leftY] : [pose.rightX, pose.rightY];
  const shoulder = 5.6 - side * pose.turn;
  // The elbow points out and down, more so the nearer the hand.
  const bend = Math.max(0, 23 - Math.hypot(x - shoulder, y + 7)) * 0.5;
  limb(ctx, 3, () => {
    ctx.moveTo(side * shoulder, -7);
    ctx.quadraticCurveTo(side * ((shoulder + x) / 2 + bend), (y - 7) / 2 + bend, side * x, y);
  });
  circle(ctx, side * x, y, 2.1, SKIN.line + 'b0');
  circle(ctx, side * x - 0.1, y - 0.1, 1.75, SKIN.body);
  // A small leaf over her shoulder.
  ctx.save();
  ctx.translate(side * (shoulder - 2.5), -9.5);
  ctx.rotate(side * 2.2);
  leaf(ctx, f.kind, 9, 3.4, side < 0 ? -1.2 : 0.2);
  ctx.restore();
}

function legs(ctx: Ctx, { pose }: Look) {
  for (const [side, x, y] of [
    [-1, pose.leftFootX, pose.leftFootY],
    [1, pose.rightFootX, pose.rightFootY],
  ]) {
    const foot = side * x * 0.8;
    const knee = side * (3.6 + x * 0.25) + pose.turn * 1.2;
    limb(ctx, 3.1, () => {
      ctx.moveTo(side * 2.8, 12);
      // Bent a little at the knee.
      ctx.quadraticCurveTo(knee + side * 1.6, 12 + (y - 12) * 0.55, foot, y - 2);
      // Bare toes, pointing down.
      ctx.lineTo(foot + side * 0.8 + pose.turn * 1.6, y + 0.6);
    });
  }
}

function dress(ctx: Ctx, { pose, kind, phase }: Look) {
  const sway = Math.sin(phase * 3) * 0.05 - pose.lean * 0.4;
  // Two layers of leaves, and the bodice is one more on each side.
  for (const [angle, length, width, slice] of [
    [-0.62, 23, 5.6, -2.2],
    [0.62, 23, 5.6, 0.9],
    [-0.3, 26, 6, -1.5],
    [0.32, 26, 6, 0.3],
    [0, 27, 6.4, -0.8],
    [-0.5, 15, 5, -1.9],
    [0.5, 15, 5, 0.1],
    [0.04, 16, 5.4, -0.4],
  ]) {
    ctx.save();
    ctx.translate(pose.turn + angle * 4, 1.5);
    ctx.rotate(Math.PI - angle + sway);
    leaf(ctx, kind, length, width, slice);
    ctx.restore();
  }
  for (const side of [1, -1]) {
    ctx.save();
    ctx.translate(side * -2.6 + pose.turn * 0.6, 5);
    ctx.rotate(side * 0.36);
    leaf(ctx, kind, 17, 5.4, side * 0.7 - 0.7);
    ctx.restore();
  }
  // Tied with a stem.
  line(ctx, 1, '#4b4a24', () => {
    ctx.moveTo(-5 + pose.turn, 2);
    ctx.quadraticCurveTo(pose.turn, 4, 5 + pose.turn, 2);
  });
}

/** Between the head and the dress, so that nothing shows through there. */
function neck(ctx: Ctx, { pose }: Look) {
  const x = pose.turn;
  const skin = ctx.createLinearGradient(0, -16, 0, -5);
  skin.addColorStop(0, SKIN.shade);
  skin.addColorStop(1, SKIN.body);
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.moveTo(x - 2.4, -16);
  ctx.quadraticCurveTo(x - 2.2, -10, -6, -8.6);
  ctx.quadraticCurveTo(-5.4, 2, 0, 3);
  ctx.quadraticCurveTo(5.4, 2, 6, -8.6);
  ctx.quadraticCurveTo(x + 2.2, -10, x + 2.4, -16);
  ctx.fill();
}

/** Single strokes of the brush over the hair, from one line to another. */
function strands(ctx: Ctx, colors: readonly string[], from: number[], to: number[], count: number) {
  for (let i = 0; i < count; i++) {
    const at = i / (count - 1);
    const [x, y, cx, cy, ex, ey] = from.map((n, k) => n + (to[k] - n) * at);
    line(ctx, 0.5 + (i % 3) * 0.25, colors[i % colors.length], () => {
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(cx, cy, ex, ey);
    });
  }
}

/** One lock of long hair, from beside her head down to its thin end. */
function lock(
  ctx: Ctx,
  colors: readonly string[],
  x: number,
  length: number,
  width: number,
  wave: number,
) {
  const out = Math.sign(x);
  const foot = -30 + length;
  const edge = (w: number) =>
    [x + out * (4 + w), -20, x + out * (w - 3) + wave, -9, x + out * 3.5 + wave * 2, foot] as const;
  const wash = ctx.createLinearGradient(0, -30, 0, foot);
  wash.addColorStop(0, colors[1]);
  wash.addColorStop(1, colors[0]);
  ctx.fillStyle = wash;
  ctx.beginPath();
  ctx.moveTo(x - out * 3, -31);
  ctx.bezierCurveTo(...edge(width / 2));
  const [ax, ay, bx, by] = edge(-width / 2 - 1);
  ctx.bezierCurveTo(bx, by, ax, ay, x - out * 6, -28);
  ctx.fill();
  for (const at of [-0.35, 0, 0.35])
    line(ctx, 0.5, at ? colors[1] + 'a0' : '#d9a27a80', () => {
      ctx.moveTo(x - out * 3.5, -29);
      ctx.bezierCurveTo(...edge(width * at));
    });
}

function backHair(ctx: Ctx, { kind, phase, pose }: Look) {
  const wave = Math.sin(phase * 2.4) * 1.2 - pose.lean * 6;
  ctx.fillStyle = kind.hair[1];
  ctx.beginPath();
  if (kind.hat === 'lotus') {
    // Long and wavy, in locks that end apart.
    ctx.moveTo(-12, -34);
    ctx.lineTo(12, -34);
    ctx.lineTo(8, -10);
    ctx.lineTo(-8, -10);
    ctx.fill();
    for (const [i, [x, length, width]] of [
      [-12.5, 32, 5],
      [12.5, 31, 5],
      [-9, 36, 5],
      [9, 35, 5],
    ].entries())
      lock(ctx, kind.hair, x, length, width, wave * (1 + i * 0.2));
  } else {
    // Short, and ends at her cheeks: any hair below the jaw looks like a beard.
    ctx.moveTo(-11, -20);
    ctx.bezierCurveTo(-17, -22, -16, -42, 0, -42);
    ctx.bezierCurveTo(16, -42, 17, -22, 11, -20);
    ctx.fill();
  }
}

/** Seen from behind the bangs: they follow the way she faces. */
function hat(ctx: Ctx, { pose, kind }: Look) {
  ctx.save();
  if (kind.hat === 'pad') {
    // The lily pad itself, with its notch to the front.
    ctx.translate(pose.turn * 1.5, -38.5);
    ctx.rotate(-0.14);
    ctx.scale(1, 0.42);
    ctx.beginPath();
    ctx.moveTo(1, 0);
    ctx.arc(0, 0, 18, 1.15, 0.75 + Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = kind.wash;
    ctx.fill();
    const pad = pads.get(kind);
    if (pad) {
      ctx.save();
      ctx.clip();
      ctx.rotate(-1.75);
      ctx.drawImage(pad, -23, -23, 46, 46);
      ctx.restore();
    }
    ctx.strokeStyle = '#2f3d1da0';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  } else {
    // A wreath: of petals that stand up, or of leaves that lie back.
    const lotus = kind.hat === 'lotus';
    ctx.translate(pose.turn * 2, -36);
    for (const [i, angle] of [-1.25, 1.25, -0.8, 0.8, -0.38, 0.38, 0].entries()) {
      ctx.save();
      ctx.translate(Math.sin(angle) * 8, 2.5 - Math.cos(angle) * 3);
      ctx.rotate(angle * (lotus ? 0.75 : 1.25));
      leaf(ctx, kind, lotus ? 12 : 9.5, lotus ? 3.8 : 3.2, -2.2 + i * 0.5);
      ctx.restore();
    }
  }
  ctx.restore();
}

function head(ctx: Ctx, f: Look) {
  const { pose, kind, mood } = f;
  // The face slides over the head as she turns it.
  const face = pose.turn * 4.2;
  for (const side of [-1, 1]) {
    const ear = side * 11.5 - pose.turn * 1.5;
    ctx.fillStyle = side < 0 ? SKIN.body : SKIN.shade;
    ctx.strokeStyle = SKIN.line + 'a0';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.moveTo(ear - side * 2, -28);
    ctx.quadraticCurveTo(ear + side * 4, -30, ear + side * 6.5, -32);
    ctx.quadraticCurveTo(ear + side * 4.5, -23, ear - side * 2, -22);
    ctx.fill();
    ctx.stroke();
  }
  // Lit from the upper left, like the stones.
  const skin = ctx.createRadialGradient(-5 + face * 0.4, -30, 2, -1, -26, 17);
  skin.addColorStop(0, '#f6dcb6');
  skin.addColorStop(0.45, SKIN.light);
  skin.addColorStop(0.8, SKIN.body);
  skin.addColorStop(1, SKIN.shade);
  ctx.fillStyle = skin;
  ctx.strokeStyle = SKIN.line + '90';
  ctx.lineWidth = 0.45;
  ctx.beginPath();
  // Cheeks, puffed when she is cross.
  const cheek = mood === 'cross' ? 13 : 12;
  ctx.moveTo(0, -40);
  ctx.bezierCurveTo(9, -40, 12.6, -33, cheek, -25);
  ctx.bezierCurveTo(cheek - 1, -18, 5, -13.4, 0, -13.4);
  ctx.bezierCurveTo(-5, -13.4, -cheek + 1, -18, -cheek, -25);
  ctx.bezierCurveTo(-12.6, -33, -9, -40, 0, -40);
  ctx.fill();
  ctx.stroke();

  for (const side of [-1, 1]) {
    // The far side of a turned face is narrower.
    const x = face + side * (5 - side * pose.turn * 0.9);
    const blush = ctx.createRadialGradient(x + side * 2, -20, 0, x + side * 2, -20, 3.6);
    blush.addColorStop(0, mood === 'cross' ? '#b8402e8c' : '#c25a4470');
    blush.addColorStop(1, '#c25a4400');
    circle(ctx, x + side * 2, -20, 3.6, '#0000');
    ctx.fillStyle = blush;
    ctx.fill();
    const y = -24.5;
    if (f.blinking || mood === 'joy' || mood === 'effort') {
      const up = mood === 'joy' ? -2.6 : 1.6;
      line(ctx, 1, INK, () => {
        ctx.moveTo(x - 2.1, y);
        ctx.quadraticCurveTo(x, y + up, x + 2.1, y);
      });
    } else if (mood === 'cheeky' && side > 0) {
      line(ctx, 1, INK, () => {
        ctx.moveTo(x - 2, y - 1.5);
        ctx.lineTo(x + 1.6, y);
        ctx.lineTo(x - 2, y + 1.5);
      });
    } else {
      // Small dark eyes with one light in them, as in an old picture book.
      const tall = mood === 'ask' ? 2.9 : 2.5;
      const look = pose.turn * 0.5;
      circle(ctx, x + look, y + pose.gaze * 0.6, 1.75, INK, tall);
      circle(ctx, x + look - 0.55, y - 0.9 + pose.gaze * 0.6, 0.6, '#f7f1d8');
      // A lid that comes down to the nose.
      if (mood === 'cross')
        line(ctx, 1.6, SKIN.body, () => {
          ctx.moveTo(x - side * 2.4, y - 1.2);
          ctx.lineTo(x + side * 2.6, y - 3.2);
        });
    }
    // Brows say most of it: one up to ask, both down when cross.
    const [inner, outer] = {
      smile: [-29.2, -28.8],
      joy: [-29.8, -29],
      ask: side > 0 ? [-31.6, -31] : [-29, -28.4],
      cross: [-26.4, -29.6],
      cheeky: [-28.8, -29.8],
      effort: [-27.4, -28.8],
    }[mood];
    line(ctx, 0.9, kind.hair[1], () => {
      ctx.moveTo(x - side * 2, inner);
      ctx.quadraticCurveTo(x, Math.min(inner, outer) - 0.6, x + side * 2.3, outer);
    });
  }
  line(ctx, 0.6, SKIN.shade, () => {
    ctx.moveTo(face * 1.15 + 0.5, -21.4);
    ctx.quadraticCurveTo(face * 1.15 + 1, -20.6, face * 1.15, -20.5);
  });

  const mouth = '#7c3329';
  if (mood === 'joy' || mood === 'cheeky') {
    ctx.fillStyle = mouth;
    ctx.beginPath();
    ctx.moveTo(face - 2.7, -18.8);
    ctx.quadraticCurveTo(face, -18, face + 2.7, -18.8);
    ctx.quadraticCurveTo(face + 1.7, -15.3, face, -15.3);
    ctx.quadraticCurveTo(face - 1.7, -15.3, face - 2.7, -18.8);
    ctx.fill();
    if (mood === 'cheeky') circle(ctx, face + 0.5, -15.6, 1.5, '#c9655c', 1.9);
    else circle(ctx, face, -16.1, 1.2, '#c9655c', 0.7);
  } else if (mood === 'ask') circle(ctx, face + 0.6, -17.3, 1, mouth, 1.2);
  else
    line(ctx, 0.9, mouth, () => {
      const [width, curve] = { smile: [2.2, 2], cross: [2, -2.4], effort: [2, -0.7] }[mood];
      ctx.moveTo(face - width, -17.6);
      ctx.quadraticCurveTo(face, -17.6 + curve, face + width, -17.6);
    });

  // Bangs, parted on the side.
  const hair = ctx.createLinearGradient(-10, -42, 10, -24);
  hair.addColorStop(0, kind.hair[0]);
  hair.addColorStop(1, kind.hair[1]);
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.moveTo(-13, -21);
  ctx.bezierCurveTo(-16, -36, -8, -43, 0, -43);
  ctx.bezierCurveTo(8, -43, 16, -36, 13, -21);
  ctx.quadraticCurveTo(12 + face * 0.1, -28, 9 + face * 0.4, -32);
  ctx.quadraticCurveTo(6 + face * 0.5, -32, 3 + face * 0.6, -35.5);
  ctx.quadraticCurveTo(-2 + face * 0.6, -30.5, -9 + face * 0.4, -31);
  ctx.quadraticCurveTo(-12 + face * 0.1, -27, -13, -21);
  ctx.fill();
  const part = 3 + face * 0.6;
  const colors = ['#e2b98652', kind.hair[1] + '90', kind.hair[0]];
  strands(ctx, colors, [part, -42, -9, -42, -12.6, -24], [part, -39, -3, -33, -9, -31.5], 7);
  strands(ctx, colors, [part, -42, 10, -42, 12.8, -24], [part, -39, 5, -34, 9, -32], 6);
}

/** Where a fairy is painted before she goes to the pond, with room for her wings, and her shadow. */
let easel: { sheet: Ctx; shadow: Ctx } | undefined;
/** The sheet is so many times as wide as she is tall. */
const ROOM = 1.7;

function prepare(pixels: number) {
  easel ??= {
    sheet: document.createElement('canvas').getContext('2d')!,
    shadow: document.createElement('canvas').getContext('2d')!,
  };
  // Small, so that it comes out soft.
  for (const [ctx, size] of [
    [easel.sheet, pixels],
    [easel.shadow, Math.ceil(pixels / 4)],
  ] as const) {
    if (ctx.canvas.width !== size) ctx.canvas.width = ctx.canvas.height = size;
    else ctx.reset();
  }
  return easel;
}

function paint(ctx: Ctx, f: Look) {
  const { pose } = f;
  ctx.save();
  ctx.rotate(pose.lean);
  if (f.spin > 0) ctx.scale(Math.cos(f.spin * Math.PI * 4), 1);
  ctx.lineCap = ctx.lineJoin = 'round';
  wings(ctx, f);
  backHair(ctx, f);
  legs(ctx, f);
  neck(ctx, f);
  dress(ctx, f);
  // A hand at her face, or arms that cross, are in front of her. Others are behind her head.
  const inFront = (x: number) => x < 10;
  if (!inFront(pose.leftX)) arm(ctx, f, -1);
  if (!inFront(pose.rightX)) arm(ctx, f, 1);
  ctx.save();
  // She tips her head when she wonders.
  ctx.rotate(pose.lean * 0.6);
  head(ctx, f);
  hat(ctx, f);
  ctx.restore();
  if (inFront(pose.leftX)) arm(ctx, f, -1);
  if (inFront(pose.rightX)) arm(ctx, f, 1);
  ctx.restore();

  // Now the light of the pond: blots of its paint, sun from the upper left, and green water below.
  ctx.globalCompositeOperation = 'source-atop';
  if (stone) {
    ctx.globalAlpha = 0.2;
    ctx.drawImage(stone, -85, -53, 170, 106);
  }
  ctx.globalAlpha = 1;
  const light = ctx.createLinearGradient(-22, -46, 20, 48);
  light.addColorStop(0, '#fff0b84d');
  light.addColorStop(0.42, '#fff0b800');
  light.addColorStop(0.55, '#0f484a00');
  light.addColorStop(1, '#0f484a4a');
  ctx.fillStyle = light;
  ctx.fillRect(-85, -85, 170, 170);
}

export function drawFairy(ctx: Ctx, f: Look) {
  const wide = f.size * ROOM;
  // As many pixels as the screen has there.
  const pixels = Math.ceil(wide * ctx.getTransform().a);
  const { sheet, shadow } = prepare(pixels);
  sheet.translate(pixels / 2, pixels / 2);
  sheet.scale(pixels / 100 / ROOM, pixels / 100 / ROOM);
  paint(sheet, f);

  const small = shadow.canvas.width;
  shadow.drawImage(sheet.canvas, 0, 0, small, small);
  shadow.globalCompositeOperation = 'source-in';
  shadow.fillStyle = '#06282c';
  shadow.fillRect(0, 0, small, small);

  ctx.save();
  // On the water below her, away from the sun.
  ctx.globalAlpha = f.alpha * 0.34;
  ctx.drawImage(
    shadow.canvas,
    f.x - wide / 2 + f.size * 0.17,
    f.y - wide / 2 + f.size * 0.24,
    wide,
    wide,
  );
  ctx.globalAlpha = f.alpha;
  ctx.drawImage(sheet.canvas, f.x - wide / 2, f.y - wide / 2, wide, wide);
  ctx.restore();
}
