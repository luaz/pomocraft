// What a fairy of the pond looks like: a dress of petals or leaves, dragonfly wings and a big head, so
// that her face can be read from afar. fairies.ts decides where she is and how she feels.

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
  leftX: 19,
  leftY: 12,
  rightX: 19,
  rightY: 12,
  leftFootX: 5,
  leftFootY: 45,
  rightFootX: 5,
  rightFootY: 43,
  turn: 0,
  gaze: 0,
  lean: 0,
};

const SKIN = { light: '#ffe9d6', body: '#f8cfb2', line: '#a8674f' };
const INK = '#27403f';

/** One wears a lotus, one a lily pad, one a buttercup. */
export const KINDS = [
  {
    hat: 'bud',
    hair: ['#b5677f', '#7f3f58'],
    dress: ['#ffe3ea', '#ef9fb8', '#b95b7d'],
    wing: ['#ffffff', '#ffd3e4'],
    long: true,
  },
  {
    hat: 'pad',
    hair: ['#a9783f', '#6b4726'],
    dress: ['#dcef9e', '#86b84a', '#4c7a34'],
    wing: ['#ffffff', '#c9f3dc'],
    long: false,
  },
  {
    hat: 'cup',
    hair: ['#5f7f8c', '#355260'],
    dress: ['#fff3bd', '#f2bd58', '#b27a2b'],
    wing: ['#ffffff', '#fff0bd'],
    long: false,
  },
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

/** From its foot at 0, 0 up to its tip. */
function petal(ctx: Ctx, length: number, width: number, colors: readonly string[], edge: string) {
  const wash = ctx.createLinearGradient(0, 0, 0, -length);
  wash.addColorStop(0, colors[1]);
  wash.addColorStop(1, colors[0]);
  ctx.fillStyle = wash;
  ctx.strokeStyle = edge;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-width, -length * 0.3, -width * 0.8, -length * 0.8, 0, -length);
  ctx.bezierCurveTo(width * 0.8, -length * 0.8, width, -length * 0.3, 0, 0);
  ctx.fill();
  ctx.stroke();
}

function wings(ctx: Ctx, f: Look) {
  const beat = 0.78 + 0.22 * Math.sin(f.phase * 26);
  for (const side of [-1, 1])
    for (const [angle, length, width] of [
      [2.05, 36, 10],
      [1.02, 55, 13],
    ]) {
      ctx.save();
      ctx.translate(side * 3 - f.pose.turn * 3, 4);
      ctx.scale(side * beat, 1);
      ctx.rotate(angle);
      ctx.globalAlpha = f.alpha * 0.72;
      petal(ctx, length, width, f.kind.wing, '#5d8f8a90');
      ctx.globalAlpha = f.alpha * 0.45;
      line(ctx, 0.6, '#4f8580', () => {
        ctx.moveTo(0, -4);
        ctx.lineTo(0, -length * 0.88);
        for (const at of [0.35, 0.55]) {
          ctx.moveTo(0, -length * at);
          ctx.lineTo(-width * 0.5, -length * (at + 0.2));
          ctx.moveTo(0, -length * at);
          ctx.lineTo(width * 0.5, -length * (at + 0.2));
        }
      });
      ctx.restore();
    }
}

function arm(ctx: Ctx, f: Look, side: number) {
  const { pose, kind } = f;
  const [x, y] = side < 0 ? [pose.leftX, pose.leftY] : [pose.rightX, pose.rightY];
  const shoulder = 7 - side * pose.turn * 1.5;
  // The elbow points out and down, more so the nearer the hand.
  const bend = Math.max(0, 22 - Math.hypot(x - shoulder, y - 3)) * 0.55;
  const path = () => {
    ctx.moveTo(side * shoulder, 3);
    ctx.quadraticCurveTo(side * ((shoulder + x) / 2 + bend), (3 + y) / 2 + bend, side * x, y);
  };
  line(ctx, 5.6, SKIN.line, path);
  line(ctx, 4.4, SKIN.body, path);
  circle(ctx, side * x, y, 3.3, SKIN.line);
  circle(ctx, side * x, y, 2.7, SKIN.light);
  circle(ctx, side * shoulder, 3, 4.2, kind.dress[1], 3.8);
}

function legs(ctx: Ctx, { pose, kind }: Look) {
  for (const [side, x, y] of [
    [-1, pose.leftFootX, pose.leftFootY],
    [1, pose.rightFootX, pose.rightFootY],
  ]) {
    const path = () => {
      ctx.moveTo(side * 4, 22);
      ctx.quadraticCurveTo(side * (4 + x * 0.3), (22 + y) / 2, side * x, y);
    };
    line(ctx, 6, SKIN.line, path);
    line(ctx, 4.8, SKIN.body, path);
    circle(ctx, side * x + pose.turn * 1.5, y, 4, kind.dress[2], 3);
  }
}

function dress(ctx: Ctx, { pose, kind, phase }: Look) {
  const sway = Math.sin(phase * 3) * 0.05 - pose.lean * 0.4;
  for (const [i, angle] of [-0.72, 0.72, -0.38, 0.38, 0].entries()) {
    ctx.save();
    ctx.translate(pose.turn * 1.5, 5);
    ctx.rotate(Math.PI + angle + sway);
    petal(ctx, 28 - Math.abs(angle) * 2, 9 - (i < 2 ? 1 : 0), kind.dress, kind.dress[2]);
    ctx.restore();
  }
  const bodice = ctx.createLinearGradient(0, -3, 0, 13);
  bodice.addColorStop(0, kind.dress[0]);
  bodice.addColorStop(1, kind.dress[1]);
  ctx.fillStyle = bodice;
  ctx.strokeStyle = kind.dress[2];
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(-7, -1);
  ctx.quadraticCurveTo(0, 3, 7, -1);
  ctx.quadraticCurveTo(8.5, 7, 6, 12);
  ctx.quadraticCurveTo(0, 15, -6, 12);
  ctx.quadraticCurveTo(-8.5, 7, -7, -1);
  ctx.fill();
  ctx.stroke();
}

/** Between the head and the dress, so that nothing shows through there. */
function neck(ctx: Ctx, { pose }: Look) {
  const x = pose.turn;
  ctx.fillStyle = SKIN.body;
  ctx.strokeStyle = SKIN.line;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(x - 4, -6);
  ctx.quadraticCurveTo(x - 4, 0, -7, 1);
  ctx.quadraticCurveTo(0, 6, 7, 1);
  ctx.quadraticCurveTo(x + 4, 0, x + 4, -6);
  ctx.fill();
  ctx.stroke();
}

function backHair(ctx: Ctx, { kind, phase }: Look) {
  const wave = Math.sin(phase * 2.4) * 1.5;
  ctx.fillStyle = kind.hair[1];
  ctx.beginPath();
  if (kind.long) {
    ctx.moveTo(-20, -24);
    ctx.bezierCurveTo(-27, -6, -24 + wave, 6, -17 + wave, 13);
    ctx.quadraticCurveTo(-12, 3, -10, -9);
    ctx.lineTo(10, -9);
    ctx.quadraticCurveTo(12, 3, 17 + wave, 13);
    ctx.bezierCurveTo(24 + wave, 6, 27, -6, 20, -24);
  } else {
    // Short, and ends at her cheeks: any hair below the jaw looks like a beard.
    ctx.moveTo(-15, -9);
    ctx.bezierCurveTo(-26, -9, -24, -40, 0, -40);
    ctx.bezierCurveTo(24, -40, 26, -9, 15, -9);
  }
  ctx.fill();
}

/** Seen from behind the bangs: they follow the way she faces. */
function hat(ctx: Ctx, { pose, kind }: Look) {
  ctx.save();
  if (kind.hat === 'pad') {
    // A lily pad with its notch to the front.
    ctx.translate(pose.turn * 2, -36);
    ctx.rotate(-0.12);
    const leaf = ctx.createRadialGradient(-5, -3, 2, 0, 0, 24);
    leaf.addColorStop(0, '#bcd96a');
    leaf.addColorStop(1, '#5f9440');
    ctx.fillStyle = leaf;
    ctx.strokeStyle = '#416f2f';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(3, -2);
    ctx.ellipse(0, 0, 23, 9.5, 0, 0.9, 0.9 + Math.PI * 1.88);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    line(ctx, 0.6, '#dceda099', () => {
      for (const a of [1.6, 2.4, 3.2, 4.1, 5, 5.9]) {
        ctx.moveTo(2, -2);
        ctx.lineTo(Math.cos(a) * 19, Math.sin(a) * 7.6);
      }
    });
  } else if (kind.hat === 'bud') {
    ctx.translate(pose.turn * 3, -34);
    for (const angle of [-1.05, 1.05, -0.55, 0.55, 0]) {
      ctx.save();
      ctx.rotate(angle);
      petal(ctx, 17, 6.5, ['#ffe9ef', '#f0a3bb'], '#b95b7d');
      ctx.restore();
    }
    circle(ctx, 0, 0, 3.4, '#f6cf6e', 2.4);
  } else {
    ctx.translate(13 + pose.turn * 3, -34);
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI * 2) / 5);
      petal(ctx, 11, 6, ['#fff0a6', '#f4c04f'], '#b27a2b');
      ctx.restore();
    }
    circle(ctx, 0, 0, 3, '#c98a2e');
  }
  ctx.restore();
}

function head(ctx: Ctx, f: Look) {
  const { pose, kind, mood } = f;
  // The face slides over the head as she turns it.
  const face = pose.turn * 6.5;
  for (const side of [-1, 1]) {
    const ear = side * 18 - pose.turn * 2;
    ctx.fillStyle = SKIN.body;
    ctx.strokeStyle = SKIN.line;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(ear - side * 3, -21);
    ctx.quadraticCurveTo(ear + side * 6, -24, ear + side * 8, -25);
    ctx.quadraticCurveTo(ear + side * 6, -15, ear - side * 3, -13);
    ctx.fill();
    ctx.stroke();
  }
  const skin = ctx.createRadialGradient(-4 + face * 0.5, -24, 3, 0, -18, 22);
  skin.addColorStop(0, SKIN.light);
  skin.addColorStop(1, SKIN.body);
  ctx.fillStyle = skin;
  ctx.strokeStyle = SKIN.line;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  // Cheeks, puffed when she is cross.
  const cheek = mood === 'cross' ? 20.5 : 19;
  ctx.moveTo(0, -37);
  ctx.bezierCurveTo(14, -37, 19, -28, cheek, -16);
  ctx.bezierCurveTo(cheek - 1, -6, 10, -1, 0, -1);
  ctx.bezierCurveTo(-10, -1, -cheek + 1, -6, -cheek, -16);
  ctx.bezierCurveTo(-19, -28, -14, -37, 0, -37);
  ctx.fill();
  ctx.stroke();

  for (const side of [-1, 1]) {
    // The far side of a turned face is narrower.
    const x = face + side * (8.2 - side * pose.turn * 1.6);
    circle(ctx, x + side * 3.4, -9.5, 3.7, mood === 'cross' ? '#ef6f6685' : '#f58f8a6b', 2.3);
    const y = -16;
    if (f.blinking || mood === 'joy' || mood === 'effort') {
      const up = mood === 'joy' ? -4 : 2.4;
      line(ctx, 1.5, INK, () => {
        ctx.moveTo(x - 3.2, y);
        ctx.quadraticCurveTo(x, y + up, x + 3.2, y);
      });
    } else if (mood === 'cheeky' && side > 0) {
      line(ctx, 1.5, INK, () => {
        ctx.moveTo(x - 3, y - 2.2);
        ctx.lineTo(x + 2.4, y);
        ctx.lineTo(x - 3, y + 2.2);
      });
    } else {
      const tall = mood === 'ask' ? 5 : 4.4;
      circle(ctx, x, y, 3.3, INK, tall);
      circle(ctx, x + pose.turn * 0.8, y + 1.4 + pose.gaze, 2.1, '#4f8f86', 2.3);
      circle(ctx, x - 1 + pose.turn, y - 1.9 + pose.gaze, 1.25, '#ffffff');
      circle(ctx, x + 1.1 + pose.turn, y + 1.6 + pose.gaze, 0.6, '#ffffffc0');
      // A lid that comes down to the nose.
      if (mood === 'cross')
        line(ctx, 2.4, SKIN.body, () => {
          ctx.moveTo(x - side * 3.8, y - 2.6);
          ctx.lineTo(x + side * 3.8, y - 5.2);
        });
    }
    // Brows say most of it: one up to ask, both down when cross.
    const [inner, outer] = {
      smile: [-23.6, -23],
      joy: [-24.6, -23.6],
      ask: side > 0 ? [-27, -26.4] : [-23.8, -22.8],
      cross: [-19.6, -23.6],
      cheeky: [-23, -24.4],
      effort: [-21, -23],
    }[mood];
    line(ctx, 1.2, kind.hair[1], () => {
      ctx.moveTo(x - side * 3, inner);
      ctx.quadraticCurveTo(x, Math.min(inner, outer) - 0.9, x + side * 3.2, outer);
    });
  }

  const mouth = '#93423f';
  if (mood === 'joy' || mood === 'cheeky') {
    ctx.fillStyle = mouth;
    ctx.beginPath();
    ctx.moveTo(face - 4, -9.6);
    ctx.quadraticCurveTo(face, -8.4, face + 4, -9.6);
    ctx.quadraticCurveTo(face + 2.6, -4, face, -4);
    ctx.quadraticCurveTo(face - 2.6, -4, face - 4, -9.6);
    ctx.fill();
    if (mood === 'cheeky') circle(ctx, face + 0.8, -4.4, 2.2, '#f0808a', 2.7);
    else circle(ctx, face, -5.3, 1.9, '#f0808a', 1.1);
  } else if (mood === 'ask') circle(ctx, face + 1, -7.2, 1.5, mouth, 1.7);
  else
    line(ctx, 1.3, mouth, () => {
      const [width, curve] = { smile: [3.2, 3], cross: [2.8, -3.4], effort: [3, -1] }[mood];
      ctx.moveTo(face - width, -7.6);
      ctx.quadraticCurveTo(face, -7.6 + curve, face + width, -7.6);
    });

  // Bangs, parted on the side.
  const hair = ctx.createLinearGradient(0, -40, 0, -18);
  hair.addColorStop(0, kind.hair[0]);
  hair.addColorStop(1, kind.hair[1]);
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.moveTo(-20.5, -12);
  ctx.bezierCurveTo(-23, -32, -12, -41, 0, -41);
  ctx.bezierCurveTo(12, -41, 23, -32, 20.5, -12);
  ctx.quadraticCurveTo(18 + face * 0.2, -20, 15 + face * 0.4, -26);
  ctx.quadraticCurveTo(10 + face * 0.5, -25, 5 + face * 0.6, -30);
  ctx.quadraticCurveTo(-3 + face * 0.6, -24, -13 + face * 0.4, -25);
  ctx.quadraticCurveTo(-18 + face * 0.2, -20, -20.5, -12);
  ctx.fill();
  ctx.globalAlpha = f.alpha * 0.4;
  line(ctx, 1.4, '#ffffff', () => {
    ctx.moveTo(-14, -31);
    ctx.quadraticCurveTo(-9, -37, -2, -37.5);
  });
  ctx.globalAlpha = f.alpha;
}

export function drawFairy(ctx: Ctx, f: Look) {
  const { pose } = f;
  ctx.save();
  ctx.globalAlpha = f.alpha;
  ctx.translate(f.x, f.y);
  ctx.scale(f.size / 100, f.size / 100);
  // On the water below her, and the light around her.
  circle(ctx, 8, 74, 17, '#0c26222e', 6);
  const glow = ctx.createRadialGradient(0, -4, 8, 0, -4, 72);
  glow.addColorStop(0, '#fff6cf70');
  glow.addColorStop(0.5, '#ffeaa82b');
  glow.addColorStop(1, '#ffeaa800');
  ctx.fillStyle = glow;
  ctx.fillRect(-72, -76, 144, 144);

  ctx.rotate(pose.lean);
  if (f.spin > 0) ctx.scale(Math.cos(f.spin * Math.PI * 4), 1);
  ctx.lineCap = ctx.lineJoin = 'round';
  wings(ctx, f);
  backHair(ctx, f);
  legs(ctx, f);
  neck(ctx, f);
  dress(ctx, f);
  // A hand at her face, or arms that cross, are in front of her. Others are behind her head.
  const inFront = (x: number) => x < 12;
  if (!inFront(pose.leftX)) arm(ctx, f, -1);
  if (!inFront(pose.rightX)) arm(ctx, f, 1);
  ctx.save();
  ctx.translate(0, 1.5);
  // She tips her head when she wonders.
  ctx.rotate(pose.lean * 0.6);
  head(ctx, f);
  hat(ctx, f);
  ctx.restore();
  if (inFront(pose.leftX)) arm(ctx, f, -1);
  if (inFront(pose.rightX)) arm(ctx, f, 1);
  ctx.restore();
}
