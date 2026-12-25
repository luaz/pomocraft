// Frogs that sit on the lily pads, hop between them and swim when the next pad is far away.
// They keep to themselves: koi ignore them, and their croaking is part of the ambience (alerts.ts).

export interface Pad {
  x: number;
  y: number;
  radius: number;
  /** How far the pad is now drawn from x, as it floats to and fro. */
  drift: number;
  flower: boolean;
  flowerX: number;
  flowerY: number;
}

interface Point {
  x: number;
  y: number;
}

interface Leap {
  from: Point;
  to: Point;
  /** Runs from below 0, while the frog crouches, to 1. */
  t: number;
  seconds: number;
  /** Whether it ends in the water, on the way to `pad`. */
  dive: boolean;
  /** Whether someone's click caused it. */
  startled: boolean;
}

export interface Frog extends Point {
  /** The pad it sits on or is on its way to. No two frogs share one. */
  pad: Pad;
  state: 'sit' | 'leap' | 'swim';
  leap?: Leap;
  /** Direction it faces, and wants to face. */
  a: number;
  heading: number;
  size: number;
  skin: (typeof SKINS)[number];
  /** What it says when it is touched. */
  voice: (typeof VOICES)[number];
  spots: { x: number; y: number; r: number }[];
  /** Seconds until it moves on, looks around and blinks. */
  rest: number;
  look: number;
  blink: number;
  /** Sets the rhythm of its breath and of its strokes. */
  phase: number;
  /** Under water it can fade: 0 when it comes up from the deep or is gone, 1 when it is all there. */
  shown: number;
  /** Just switched on, and on its way to its pad, or switched off, and on its way out. */
  passing?: 'in' | 'out';
  /** Seconds until it does so, as they take turns. */
  wait: number;
}

const SKINS = [
  { light: '#b9d95a', body: '#7fb23c', dark: '#4c7f2c', spot: '#3c6a2899', line: '#e4efa0' },
  { light: '#d9b36a', body: '#a97b3f', dark: '#6f4d28', spot: '#53371d99', line: '#f0d9a0' },
  { light: '#8fd6a0', body: '#3f9f78', dark: '#23694f', spot: '#1c574299', line: '#d3f2c4' },
];

const VOICES = ['ribbit', 'croak', 'knock'] as const;

const MAX_FROGS = 3;
/** Smaller pads would disappear under a frog. */
const MIN_PAD = 22;
/** Farther than this, a frog swims. */
const MAX_LEAP = 190;
const CROUCH = 0.35;
/** A startled frog hardly crouches. */
const STARTLED_CROUCH = 0.06;
/** How far from its pad a frog comes up, in frog sizes. */
const SURFACE_AT = 3.4;
const FADE_SECONDS = 0.6;
/** Between one frog that comes or goes and the next. */
const TURN_SECONDS = 0.35;
/** A click this close, in frog sizes, is on the frog itself. */
const REACH = 1.9;

const between = (min: number, max: number) => min + Math.random() * (max - min);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const angleTo = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x);
const turnTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export function createFrogs(pond: {
  pads: Pad[];
  /** How far a point is from the shore. Negative on land. */
  clearance: (x: number, y: number) => { distance: number };
  ripple: (x: number, y: number, strength: number) => void;
  /** A frog has jumped into the water, or onto a pad. `startled`: because of a click. */
  splash: (startled: boolean) => void;
  land: (startled: boolean) => void;
  /** A frog that was switched on has reached its pad, and says so. */
  greet: (voice: Frog['voice']) => void;
  /** For people who asked for less motion: frogs then move only when disturbed. */
  calm: boolean;
}) {
  const { pads } = pond;
  const frogs: Frog[] = [];
  let shown = false;

  /** The spot on a pad with the most room between the flowers. */
  function seat(pad: Pad): Point {
    let best = { x: pad.x, y: pad.y },
      most = -Infinity;
    for (let i = 0; i <= 8; i++) {
      const reach = i === 8 ? 0 : pad.radius * 0.3;
      const spot = {
        x: pad.x + Math.cos((i * Math.PI) / 4) * reach,
        y: pad.y + Math.sin((i * Math.PI) / 4) * reach,
      };
      let room = pad.radius;
      for (const p of pads)
        if (p.flower) {
          const flower = { x: p.x + p.flowerX, y: p.y + p.flowerY };
          room = Math.min(room, distance(spot, flower) - p.radius * 0.54);
        }
      // The middle wins when the flowers leave it as free as the edge.
      if (room >= most) {
        most = room;
        best = spot;
      }
    }
    return { x: best.x + pad.drift, y: best.y };
  }

  /** Whether a frog can go straight there without crossing land. */
  function open(a: Point, b: Point) {
    for (let i = 1; i < 10; i++)
      if (pond.clearance(mix(a.x, b.x, i / 10), mix(a.y, b.y, i / 10)).distance < 15) return false;
    return true;
  }

  function perches() {
    const large = pads.filter((p) => p.radius >= MIN_PAD);
    return large.length ? large : [...pads];
  }

  /** Puts the frogs on their pads. Call this again when the pads have been laid out anew. */
  function settle() {
    frogs.length = 0;
    if (shown) populate();
  }

  /** Adds the frogs that are missing. */
  function populate() {
    const all = perches();
    const free = all.filter((p) => frogs.every((f) => f.pad !== p));
    // At least half of the pads stay free, so there is always somewhere to go.
    const count = Math.min(MAX_FROGS, Math.max(1, Math.floor(all.length / 2)), all.length);
    while (frogs.length < count && free.length) {
      const i = SKINS.findIndex((skin) => frogs.every((f) => f.skin !== skin));
      const pad = free.splice(Math.floor(Math.random() * free.length), 1)[0];
      const a = Math.random() * Math.PI * 2;
      frogs.push({
        ...seat(pad),
        pad,
        state: 'sit',
        a,
        heading: a,
        size: between(13, 16),
        skin: SKINS[i],
        voice: VOICES[i],
        spots: Array.from({ length: 7 }, () => ({
          x: between(-0.7, 0.25),
          y: between(-0.36, 0.36),
          r: between(0.05, 0.12),
        })),
        rest: between(4, 14),
        look: between(2, 7),
        blink: between(1, 5),
        phase: Math.random() * Math.PI * 2,
        shown: 1,
        wait: 0,
      });
    }
  }

  /** Open water around a pad, as close to `reach` as there is. */
  function waterBeside(pad: Pad, reach: number): Point | undefined {
    const start = Math.random() * Math.PI * 2;
    for (let far = reach; far < reach + 60; far += 12)
      for (let i = 0; i < 16; i++) {
        const a = start + (i * Math.PI) / 8;
        const spot = { x: pad.x + Math.cos(a) * far, y: pad.y + Math.sin(a) * far };
        if (
          pond.clearance(spot.x, spot.y).distance >= 15 &&
          pads.every((p) => distance(p, spot) > p.radius + 6)
        )
          return spot;
      }
  }

  /** New frogs come up beside their pads and climb onto them. */
  function comeUp() {
    const here = frogs.length;
    populate();
    for (const [i, f] of frogs.slice(here).entries()) {
      const spot = waterBeside(f.pad, f.pad.radius + f.size * SURFACE_AT);
      f.passing = 'in';
      f.wait = i * TURN_SECONDS;
      f.shown = 0;
      f.state = 'swim';
      if (spot) Object.assign(f, spot);
      f.a = f.heading = angleTo(f, f.pad);
      f.phase = 0;
    }
  }

  /** Off its pad and into the water, where it sinks. */
  function plunge(f: Frog) {
    const spot = waterBeside(f.pad, f.pad.radius + f.size * 2);
    if (spot) leap(f, spot, true, STARTLED_CROUCH);
    else f.state = 'swim';
  }

  function leap(f: Frog, to: Point, dive: boolean, crouch = CROUCH) {
    const seconds = 0.35 + distance(f, to) / 550;
    const startled = crouch === STARTLED_CROUCH;
    f.leap = { from: { x: f.x, y: f.y }, to, t: -crouch / seconds, seconds, dive, startled };
    f.state = 'leap';
    if (distance(f, to) > 1) f.heading = angleTo(f, to);
  }

  /** Sends a frog to another pad, away from whatever scared it. Without a free pad it stays,
   *  and hops on the spot if it was touched. */
  function moveOn(f: Frog, threat?: Point, touched = false) {
    const crouch = threat ? STARTLED_CROUCH : CROUCH;
    const free = perches()
      .filter((p) => frogs.every((other) => other.pad !== p) && open(f, p))
      .sort((a, b) =>
        threat ? distance(b, threat) - distance(a, threat) : distance(a, f) - distance(b, f),
      );
    if (!free.length) {
      if (touched) leap(f, seat(f.pad), false, crouch);
      return;
    }
    // Mostly a short hop, now and then a longer journey.
    const choice = threat ? 1 : Math.random() < 0.25 ? free.length : Math.min(3, free.length);
    const from = f.pad;
    f.pad = free[Math.floor(Math.random() * choice)];
    const goal = seat(f.pad);
    if (distance(f, goal) <= MAX_LEAP) return leap(f, goal, false, crouch);
    // Into the first open water on the way.
    const a = angleTo(f, goal);
    let reach = from.radius + f.size * 2;
    const water = () => ({ x: f.x + Math.cos(a) * reach, y: f.y + Math.sin(a) * reach });
    while (reach < MAX_LEAP && pads.some((p) => distance(p, water()) < p.radius + f.size))
      reach += 8;
    leap(f, water(), true, crouch);
  }

  function update(dt: number) {
    for (let i = frogs.length - 1; i >= 0; i--) {
      const f = frogs[i];
      if (f.passing && f.wait > 0) {
        f.wait -= dt;
        // One that comes makes its ring as it surfaces.
        if (f.wait <= 0 && f.passing === 'in') pond.ripple(f.x, f.y, 0.6);
        continue;
      }
      if (f.state === 'swim') {
        f.shown = Math.max(
          0,
          Math.min(1, f.shown + ((f.passing === 'out' ? -1 : 1) * dt) / FADE_SECONDS),
        );
        if (f.passing === 'out' && !f.shown) {
          frogs.splice(i, 1);
          continue;
        }
      }
      f.phase += dt * (f.state === 'swim' ? 5.2 : 2.4);
      f.blink -= dt;
      if (f.blink < -0.16) f.blink = between(2, 7);
      const turn = turnTo(f.a, f.heading);
      f.a += turn * (1 - Math.exp(-dt * (f.state === 'swim' ? 3 : 12)));

      if (f.state === 'sit') {
        Object.assign(f, seat(f.pad));
        if (f.passing === 'out') {
          plunge(f);
          continue;
        }
        if (pond.calm) continue;
        f.look -= dt;
        f.rest -= dt;
        if (f.look <= 0) {
          f.look = between(4, 12);
          f.heading = f.a + between(-0.7, 0.7);
        }
        if (f.rest <= 0) {
          f.rest = between(12, 35);
          moveOn(f);
        }
      } else if (f.state === 'leap') {
        const l = f.leap!;
        l.t = Math.min(1, l.t + dt / l.seconds);
        const t = Math.max(0, l.t);
        f.x = mix(l.from.x, l.to.x, t);
        f.y = mix(l.from.y, l.to.y, t);
        if (l.t < 1) continue;
        if (l.dive) {
          pond.ripple(f.x, f.y, 0.9);
          pond.splash(l.startled);
        } else {
          pond.land(l.startled || f.passing === 'in');
          if (f.passing === 'in') {
            f.passing = undefined;
            pond.greet(f.voice);
          }
        }
        f.state = l.dive ? 'swim' : 'sit';
        f.leap = undefined;
        f.phase = 0;
      } else {
        const goal = seat(f.pad);
        // One that leaves dives on in the way it jumped.
        if (f.passing !== 'out') f.heading = angleTo(f, goal);
        // Each kick pushes it on, then it glides.
        const speed = 34 + 62 * Math.max(0, Math.sin(f.phase - 0.5));
        const step = f.passing === 'out' ? speed * dt : Math.min(speed * dt, distance(f, goal));
        f.x += Math.cos(f.heading) * step;
        f.y += Math.sin(f.heading) * step;
        if (f.passing !== 'out' && distance(f, f.pad) < f.pad.radius + f.size * 1.6)
          leap(f, goal, false);
      }
    }
  }

  return {
    frogs,
    settle,
    update,
    /** Whether some are still coming or going. */
    get passing() {
      return frogs.some((f) => f.passing);
    },
    /** `lively`: they climb onto their pads or jump off them, instead of just being there or not. */
    show(on: boolean, lively = false) {
      if (on === shown) return;
      shown = on;
      if (!lively || pond.calm) {
        settle();
        if (lively && frogs.length) pond.greet(frogs[0].voice);
      } else if (!on)
        for (const [i, f] of frogs.entries()) {
          // One that has not come up yet just stays away.
          f.passing = 'out';
          f.wait = f.state === 'sit' ? i * TURN_SECONDS : 0;
        }
      else {
        // Switched on again before all were gone: those who are left turn round.
        for (const f of frogs) f.passing = f.state === 'sit' ? undefined : 'in';
        comeUp();
      }
    },
    /** A click here, maybe on a pad: a frog under it or on that pad jumps, and so do those nearby
     *  unless it is `gentle`. Returns the frog it touched. */
    disturb(x: number, y: number, gentle: boolean, pad?: Pad) {
      let hit: Frog | undefined;
      for (const f of frogs) {
        if (f.state !== 'sit' || f.passing) continue;
        const away = Math.hypot(f.x - x, f.y - y);
        const touched = away < f.size * REACH;
        const shaken = touched || f.pad === pad;
        if (shaken || (!gentle && away < 85)) moveOn(f, { x, y }, shaken);
        if (touched) hit ??= f;
      }
      return hit;
    },
    /** The frogs under the pads or above them, which are separate canvases. */
    draw(ctx: CanvasRenderingContext2D, swimming: boolean) {
      for (const f of frogs) if ((f.state === 'swim') === swimming && f.shown) drawFrog(ctx, f);
    },
  };
}

/** Seen from above, facing right. Lengths are in units of the frog's size, about half its body. */
function drawFrog(ctx: CanvasRenderingContext2D, f: Frog) {
  const { skin } = f;
  const t = f.leap?.t ?? 0;
  const air = f.leap && t > 0 ? Math.sin(t * Math.PI) : 0;
  const kick = f.state === 'swim' ? 0.5 - 0.5 * Math.cos(f.phase - 0.5) : 0;
  // How far the hind legs are stretched: at once in a leap, and in turns when swimming.
  const stretch = f.state === 'swim' ? kick : Math.min(1, air * 1.6);
  const crouch = f.leap && t < 0 ? 0.08 : 0;
  const breath = f.state === 'sit' ? Math.sin(f.phase) * 0.018 : 0;

  ctx.save();
  ctx.translate(f.x, f.y);
  if (f.state !== 'swim') {
    ctx.save();
    ctx.translate(2 + air * 9, 3 + air * 20);
    ctx.rotate(f.a);
    ctx.fillStyle = `rgba(12,38,34,${0.36 - air * 0.16})`;
    ctx.beginPath();
    ctx.ellipse(
      -f.size * 0.1,
      0,
      f.size * (1.08 + stretch * 0.4),
      f.size * 0.82,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.restore();
  }
  const scale = f.size * (1 + air * 0.3);
  ctx.rotate(f.a);
  ctx.scale(scale, scale);
  ctx.globalAlpha = f.state === 'swim' ? 0.78 * f.shown : 1;
  ctx.lineCap = ctx.lineJoin = 'round';

  for (const side of [-1, 1]) {
    const limb = (width: number, color: string, points: number[][]) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      for (const [x, y] of points) ctx.lineTo(x, y * side);
      ctx.stroke();
    };
    const toes = (x: number, y: number, angle: number, length: number) => {
      for (const spread of [-0.5, 0, 0.5])
        limb(0.075, skin.body, [
          [x, y],
          [x + Math.cos(angle + spread) * length, y + Math.sin(angle + spread) * length],
        ]);
    };
    const s = stretch;
    const hip = [-0.55, 0.26],
      knee = [mix(-0.02, -1.1, s), mix(0.74, 0.5, s)],
      ankle = [mix(-0.78, -1.65, s), mix(0.66, 0.36, s)];
    toes(ankle[0], ankle[1], mix(0.75, 2.8, s), 0.5);
    limb(0.2, skin.dark, [knee, ankle]);
    limb(0.34, skin.dark, [hip, knee]);
    limb(0.24, skin.body, [hip, knee]);

    // The arms reach forward in a leap and lie back in a stroke.
    const reach = f.state === 'swim' ? -kick : air;
    const hand = [0.72 + reach * (reach < 0 ? 0.75 : 0.35), 0.72 - Math.abs(reach) * 0.2];
    toes(hand[0], hand[1], reach < -0.4 ? 2.6 : 0.35, 0.24);
    limb(0.17, skin.dark, [[0.3, 0.32], [mix(0.35, hand[0], 0.35), 0.66], hand]);
  }

  // Body: broad behind the arms, with a blunt nose.
  const wide = 1 + breath + crouch,
    long = 1 - crouch;
  ctx.save();
  ctx.scale(long, wide);
  const back = ctx.createRadialGradient(0.1, -0.12, 0.05, -0.05, 0, 1);
  back.addColorStop(0, skin.light);
  back.addColorStop(0.55, skin.body);
  back.addColorStop(1, skin.dark);
  ctx.fillStyle = back;
  ctx.strokeStyle = skin.dark;
  ctx.lineWidth = 0.05;
  ctx.beginPath();
  ctx.moveTo(1, 0);
  ctx.bezierCurveTo(1, 0.26, 0.72, 0.42, 0.42, 0.45);
  ctx.bezierCurveTo(0.05, 0.6, -0.55, 0.56, -0.86, 0.2);
  ctx.quadraticCurveTo(-0.96, 0, -0.86, -0.2);
  ctx.bezierCurveTo(-0.55, -0.56, 0.05, -0.6, 0.42, -0.45);
  ctx.bezierCurveTo(0.72, -0.42, 1, -0.26, 1, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const dot = (x: number, y: number, r: number, color: string, ry = r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, r, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const spot of f.spots) dot(spot.x, spot.y, spot.r, skin.spot, spot.r * 0.8);
  ctx.strokeStyle = skin.line;
  ctx.lineWidth = 0.055;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0.36, side * 0.33);
    ctx.quadraticCurveTo(-0.2, side * 0.46, -0.72, side * 0.17);
    ctx.stroke();
    dot(0.9, side * 0.09, 0.025, skin.dark);
  }
  ctx.restore();

  for (const side of [-1, 1]) {
    dot(0.56, side * 0.35, 0.2, skin.dark);
    if (f.blink < 0) dot(0.57, side * 0.36, 0.16, skin.light);
    else {
      dot(0.57, side * 0.36, 0.155, '#e9c75a');
      dot(0.59, side * 0.37, 0.1, '#1b2420', 0.07);
      dot(0.63, side * 0.37 - 0.05, 0.03, '#ffffffd0');
    }
  }
  ctx.restore();
}
