// The fairies of the pond: when they come, where they fly and what they do. They play now and then,
// wonder about a pause, mind a focus that is given up, and celebrate one that is done.
// They live apart from the pond itself, which stands still while the timer does.
import { drawFairy, KINDS, REST, type Look, type Mood, type Pose } from './fairy';

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Where things are in the window right now. */
export interface Places {
  /** What the plan leaves free. */
  stage: Box;
  /** The time, or the words in its place. */
  clock: Box;
  /** The button that calls the fairies and sends them away, while it can be seen. */
  button?: Box;
}

export type Act =
  /** Three games for a focus or break. */
  | 'chase'
  | 'skip'
  | 'peek'
  /** A focus begins: she waves it off, and is gone before the work starts. */
  | 'start'
  /** The timer is paused. */
  | 'ask'
  /** The focus was given up: she sulks, splashes water at the window, or kicks the clock. */
  | 'sulk'
  | 'splash'
  | 'kick'
  /** A focus is done. */
  | 'cheer'
  /** A break is over. */
  | 'wave'
  /** They were switched on: one pops up behind the button, waves and flies off. */
  | 'hello'
  /** They were switched off: whoever is here waves and leaves, or one looks out once more. */
  | 'bye';

export const GAMES = ['chase', 'skip', 'peek'] as const satisfies Act[];
export const PRANKS = ['sulk', 'splash', 'kick'] as const satisfies Act[];

/** How many take part, and after how many seconds they leave by themselves. */
const CAST: Record<Act, { count: number; seconds: number }> = {
  chase: { count: 2, seconds: 20 },
  skip: { count: 1, seconds: 14 },
  peek: { count: 1, seconds: 15 },
  start: { count: 1, seconds: 3 },
  ask: { count: 1, seconds: 60 },
  sulk: { count: 1, seconds: 9 },
  splash: { count: 1, seconds: 7.5 },
  kick: { count: 1, seconds: 7.5 },
  cheer: { count: 3, seconds: 20 },
  wave: { count: 1, seconds: 7 },
  hello: { count: 1, seconds: 3.4 },
  bye: { count: 1, seconds: 2.4 },
};

const SPLASH_AT = 2.6;
const KICK_AT = 2.8;
/** One hop over the water. */
const HOP_SECONDS = 1.3;
const HOPS = 8;
/** She hides and shows up again somewhere else after so long. */
const PEEK_SECONDS = 4.5;
const POKE_SECONDS = 0.9;

interface Point {
  x: number;
  y: number;
}

/** What a fairy wants to do at one moment. */
interface Wish extends Point {
  pose?: Partial<Pose>;
  mood: Mood;
  /** How quickly she gets there. */
  haste?: number;
}

export interface Fairy extends Look {
  /** The size she grows or shrinks to, as she comes closer or goes farther away. */
  fullSize: number;
  vx: number;
  vy: number;
  act: Act | 'leave';
  /** Seconds since this act began. */
  t: number;
  /** Her place among those who came, and the side she came from. */
  index: number;
  side: -1 | 1;
  blink: number;
  poked: number;
  /** What she has already done once in this act. */
  done: number;
  /** Where she leaves the window, and how she feels about it. */
  exit?: Point;
  /** Where she waves hello or goodbye. */
  spot?: Point;
  /** She came from behind the button, and goes back there. */
  hidden?: boolean;
  farewell: Mood;
}

interface Bit extends Point {
  kind: 'spark' | 'petal' | 'ring' | 'drop' | 'run';
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  /** Turns a petal. */
  a: number;
}

const MAX_BITS = 220;
const PETAL_COLORS = ['#d9a7a3', '#ecd3c6', '#cfaa52', '#93a95a'];

const between = (min: number, max: number) => min + Math.random() * (max - min);
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
const middle = (b: Box) => ({ x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 });
const ease = (t: number) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};

const ARMS_UP = { leftX: 20, leftY: -27, rightX: 20, rightY: -27 };
const ARMS_CROSSED = { leftX: -5, leftY: 0, rightX: -5, rightY: 2 };

export function createFairies(world: {
  places: () => Places;
  /** Her foot has hit the clock. */
  kick: () => void;
  /** For people who asked for less motion: fairies then appear in place, and only when the timer calls. */
  calm: boolean;
}) {
  const { calm } = world;
  const fairies: Fairy[] = [];
  const bits: Bit[] = [];
  let nextKind = Math.floor(Math.random() * KINDS.length);

  /** Their height when they come to the clock. In the pond they are smaller, and so farther away. */
  function tall({ stage }: Places) {
    return clamp(Math.min(stage.right - stage.left, stage.bottom - stage.top) * 0.18, 64, 132);
  }

  function add(bit: Partial<Bit> & Point & Pick<Bit, 'kind'>) {
    if (calm || bits.length >= MAX_BITS) return;
    bits.push({ vx: 0, vy: 0, age: 0, life: 1, size: 3, a: Math.random() * 6.28, ...bit });
  }

  function sparkle(f: Point, count: number, reach: number) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2,
        speed = between(0.4, 1) * reach;
      add({
        kind: 'spark',
        x: f.x,
        y: f.y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: between(0.7, 1.4),
        size: between(2, 4.5),
      });
    }
  }

  /** Beside the clock where there is room, otherwise at its upper corner. */
  function besideClock({ stage, clock }: Places, size: number): Point {
    const x = clock.right + size * 0.62;
    const edge = stage.right - size * 0.52;
    return x <= edge
      ? { x, y: middle(clock).y }
      : { x: edge, y: Math.max(stage.top + size * 0.55, clock.top - size * 0.42) };
  }

  /** The three around the lotus: to its left, its right and above it. */
  function aroundLotus({ stage }: Places, index: number, t: number, size: number): Point {
    const c = middle(stage),
      width = stage.right - stage.left,
      height = stage.bottom - stage.top;
    // On a phone the words are as wide as the window, so there they are higher.
    const rise = Math.PI * (width < 700 ? 0.22 : 0.08);
    const a = [Math.PI + rise, -rise, -Math.PI / 2][index];
    // First they dance once around it. Then the words surface, and they stay beside them.
    const dance = (1 - ease((t - 1) / 3)) * -Math.PI * 2;
    const rx = Math.min(width / 2 - size * 0.55, Math.max(height * 0.42, 330)),
      ry = height * 0.36;
    return {
      x: c.x + Math.cos(a + dance) * rx,
      y: Math.max(stage.top + size * 0.6, c.y + Math.sin(a + dance) * ry),
    };
  }

  /** Above the button, or above the lower edge where that cannot be seen. */
  function aboveButton({ stage, button }: Places, size: number): Point {
    const c = middle(button ?? stage);
    const x = clamp(c.x, stage.left + size * 0.6, stage.right - size * 0.6);
    return { x, y: (button?.top ?? stage.bottom) - size * 0.42 };
  }

  /** Runs `event` once per act, when its moment has come. */
  function once(f: Fairy, at: number, event: () => void) {
    if (f.done > 0 || f.t < at) return;
    f.done = 1;
    event();
  }

  function wish(f: Fairy, p: Places): Wish {
    const { t, side } = f;
    const { stage, clock } = p;
    const width = stage.right - stage.left,
      height = stage.bottom - stage.top;
    const center = middle(stage);
    const bob = calm ? 0 : Math.sin(t * 2.2 + f.index) * 5;

    switch (f.act) {
      case 'chase': {
        // Along the edge of the pond, away from the clock. The second does what the first just did.
        const late = t - f.index * 0.75;
        const a = side * (0.2 + late * 0.42) + (side < 0 ? Math.PI : 0);
        const loop = late * 2.3;
        return {
          x: center.x + Math.cos(a) * width * 0.4 + Math.cos(loop) * width * 0.035,
          y: center.y + Math.sin(a) * height * 0.36 + Math.sin(loop) * height * 0.07,
          mood: 'joy',
          pose: f.index
            ? { leftX: 22, leftY: -15, rightX: 22, rightY: -15 }
            : { leftX: 21, leftY: -3, rightX: 21, rightY: -3 },
          haste: 4,
        };
      }
      case 'skip': {
        // Over the lower water from one side to the other, with a ring wherever her toes touch it.
        const hops = clamp((t - 1) / HOP_SECONDS, 0, HOPS);
        const up = Math.abs(Math.sin(hops * Math.PI));
        const x = center.x + side * width * (0.42 - (hops / HOPS) * 0.84);
        const y = stage.bottom - height * 0.2 - up * height * 0.09;
        if (hops > f.done && hops < HOPS) {
          f.done = Math.floor(hops) + 1;
          add({ kind: 'ring', x: f.x, y: f.y + f.size * 0.55, life: 2.2, size: f.size * 0.2 });
        }
        return {
          x,
          y,
          mood: up > 0.5 ? 'joy' : 'smile',
          pose: {
            leftX: 21,
            leftY: -2 - up * 18,
            rightX: 21,
            rightY: -2 - up * 18,
            leftFootX: 5 + up * 7,
            rightFootY: 45 - up * 9,
            turn: -side * 0.6,
          },
          haste: 9,
        };
      }
      case 'peek': {
        // Up from the lower edge, a look around, and down again. The last time she flies off.
        const turn = Math.floor(t / PEEK_SECONDS),
          within = t % PEEK_SECONDS;
        const spot = [0.36, -0.4, -0.3][turn % 3] * side;
        const out = within > 0.5 && within < PEEK_SECONDS - 0.8;
        return {
          x: center.x + spot * width,
          y: stage.bottom + (out ? -f.size * 0.22 : f.size * 1.1),
          mood: within > 2.6 ? 'joy' : 'smile',
          pose: {
            turn: Math.sin(within * 2.6) * 0.9,
            gaze: -0.6,
            ...(within > 2.6 && { rightX: 20, rightY: -28 + Math.sin(t * 14) * 4 }),
          },
          haste: 7,
        };
      }
      case 'ask': {
        const spot = besideClock(p, f.size);
        // Now a finger on her chin, now open hands.
        const open = !calm && t % 9 > 5.5;
        const toClock = spot.x > middle(clock).x ? -1 : 1;
        return {
          x: spot.x,
          y: spot.y + bob,
          mood: 'ask',
          pose: {
            ...(open
              ? { leftX: 20, leftY: -5, rightX: 20, rightY: -5 }
              : { leftX: -2, leftY: 3, rightX: 3, rightY: -13 }),
            turn: open ? 0 : toClock * 0.7,
            gaze: open ? 0 : -0.8,
            // Her head goes slowly from one side to the other.
            lean: open ? -0.14 : 0.18 + (calm ? 0 : Math.sin(t * 1.3) * 0.08),
          },
        };
      }
      case 'sulk': {
        const spot = besideClock(p, f.size);
        // One look back, to see whether the focus goes on after all.
        const back = t > 4.4 && t < 5.8;
        const stamp = !back && t > 1.5 ? Math.max(0, Math.sin(t * 9)) * 7 : 0;
        return {
          x: spot.x,
          y: spot.y + bob * 0.4,
          mood: 'cross',
          pose: {
            ...ARMS_CROSSED,
            turn: back ? -0.7 : 0.95,
            gaze: back ? 0 : -0.8,
            rightFootY: 43 - stamp,
            lean: back ? 0 : 0.07,
          },
        };
      }
      case 'splash': {
        const spot = besideClock(p, f.size);
        const low = { x: spot.x, y: Math.min(stage.bottom - f.size, spot.y + f.size * 0.75) };
        const throws = t > SPLASH_AT - 0.25;
        once(f, SPLASH_AT, () => {
          add({ kind: 'ring', x: f.x, y: f.y + f.size * 0.6, life: 2.4, size: f.size * 0.35 });
          for (let i = 0; i < 26; i++)
            add({
              kind: 'drop',
              x: f.x,
              y: f.y,
              // The place on the window where it lands.
              vx: between(stage.left + 20, stage.right - 20),
              vy: between(stage.top + 20, stage.bottom - height * 0.2),
              life: between(0.35, 0.7),
              size: between(5, 17),
            });
        });
        if (!throws)
          return {
            ...low,
            y: low.y + (t > 1.2 ? f.size * 0.16 : 0),
            mood: t > 1.2 ? 'effort' : 'cross',
            pose:
              t > 1.2 ? { leftX: 6, leftY: 17, rightX: 6, rightY: 17, lean: 0.2 } : ARMS_CROSSED,
          };
        return {
          ...low,
          y: low.y + bob,
          ...afterTrick(t, SPLASH_AT + 0.4),
          haste: 6,
        };
      }
      case 'kick': {
        const spot = besideClock(p, f.size);
        const beside = spot.y > clock.top;
        // She takes a run-up, and is at the last digit when her foot hits it.
        const run = t > KICK_AT - 0.35 && t < KICK_AT + 0.35;
        const windUp = t > 1.3 && t <= KICK_AT - 0.35;
        once(f, KICK_AT, () => {
          world.kick();
          sparkle({ x: clock.right, y: middle(clock).y }, 12, 150);
        });
        const after = afterTrick(t, KICK_AT + 0.4);
        const mood = t < 1.3 ? 'cross' : t < KICK_AT ? 'effort' : after.mood;
        return {
          x: spot.x + (run ? -f.size * 0.22 : windUp ? f.size * 0.18 : 0),
          y: spot.y + (run && !beside ? f.size * 0.25 : 0) + (t > KICK_AT ? bob : 0),
          mood,
          pose: run
            ? { leftFootX: 24, leftFootY: 28, lean: 0.35, turn: -0.8 }
            : windUp
              ? { rightFootX: 15, rightFootY: 34, lean: -0.15, turn: -0.8, ...ARMS_CROSSED }
              : t < KICK_AT
                ? { ...ARMS_CROSSED, turn: -0.6 }
                : after.pose,
          haste: run ? 13 : 5,
        };
      }
      case 'cheer': {
        const spot = aroundLotus(p, f.index, t, f.size);
        const jump = calm || t < 4 ? 0 : Math.max(0, Math.sin(t * 5 + f.index * 1.3));
        const up = Math.sin(t * 7 + f.index) * 4;
        return {
          x: spot.x,
          y: spot.y - jump * f.size * 0.16,
          mood: 'joy',
          pose: {
            leftX: 20,
            leftY: -28 + up,
            rightX: 20,
            rightY: -28 - up,
            leftFootX: 5 + jump * 6,
            rightFootX: 5 + jump * 6,
            lean: Math.sin(t * 3.5 + f.index) * 0.12,
          },
          haste: 5,
        };
      }
      case 'start':
      case 'wave': {
        const spot = besideClock(p, f.size);
        return {
          x: spot.x,
          y: spot.y + bob,
          mood: t < (f.act === 'start' ? 0.5 : 1.4) ? 'smile' : 'joy',
          pose: {
            leftX: 14,
            leftY: 8,
            rightX: 20 + Math.sin(t * 11) * 4,
            rightY: -28,
            lean: -0.08,
          },
          // A start is soon over.
          haste: f.act === 'start' ? 5 : undefined,
        };
      }
      case 'hello':
      case 'bye': {
        once(f, 0.45, () => f.hidden && sparkle(f, 12, f.size));
        return {
          x: f.spot!.x,
          y: f.spot!.y + bob * 0.6,
          mood: f.act === 'hello' ? 'joy' : 'smile',
          pose: {
            leftX: 14,
            leftY: 8,
            rightX: 20 + Math.sin(t * 11) * 4,
            rightY: -28,
            lean: f.act === 'hello' ? 0.06 : -0.12,
          },
          haste: 6,
        };
      }
      case 'leave': {
        const { x, y } = f.exit!;
        return { x, y, mood: f.farewell, haste: f.hidden && y > f.y ? 2.4 : 1.6 };
      }
    }
  }

  /** She is still angry and grumbles, stamping her foot. As she leaves, she sticks her tongue out. */
  function afterTrick(t: number, from: number): Pick<Wish, 'mood' | 'pose'> {
    if (t < from) return { mood: 'cross', pose: { ...ARMS_UP } };
    if (t > from + 2.2)
      return { mood: 'cheeky', pose: { ...waggle(t), lean: Math.sin(t * 5) * 0.1 } };
    const stamp = calm ? 0 : Math.max(0, Math.sin(t * 9)) * 7;
    return {
      mood: 'cross',
      pose: { ...ARMS_CROSSED, turn: -0.6, rightFootY: 43 - stamp, lean: -0.05 },
    };
  }

  /** Thumbs at her ears. */
  const waggle = (t: number) => ({
    ...ARMS_UP,
    leftY: -23 + Math.sin(t * 13) * 4,
    rightY: -23 - Math.sin(t * 13) * 4,
  });

  function begin(f: Fairy, act: Fairy['act'], index = f.index) {
    Object.assign(f, { act, index, t: 0, done: 0, exit: undefined });
  }

  function leave(f: Fairy, farewell: Mood) {
    if (f.act === 'leave') return;
    const { stage } = world.places();
    const back = f.act === 'bye' && f.hidden;
    begin(f, 'leave');
    f.farewell = farewell;
    if (back) {
      f.exit = { x: f.x, y: stage.bottom + f.size * 2.5 };
      return;
    }
    // Up and away over the nearer side.
    const right = f.x > middle(stage).x;
    f.exit = {
      x: right ? stage.right + f.size * 2.5 : stage.left - f.size * 2.5,
      y: Math.min(f.y - f.size, stage.bottom - f.size * 2),
    };
  }

  function arrive(act: Act, index: number, from: Fairy['side']): Fairy {
    const places = world.places();
    const { stage } = places;
    const game = (GAMES as readonly Act[]).includes(act);
    const size = tall(places) * (game ? 0.62 : act === 'cheer' ? 0.85 : 1);
    const side = act === 'cheer' ? (index ? 1 : -1) : game ? from : 1;
    const f: Fairy = {
      x: side > 0 ? stage.right + size : stage.left - size,
      y: stage.top + (stage.bottom - stage.top) * between(0.12, 0.35),
      vx: 0,
      vy: 0,
      size,
      fullSize: size,
      kind: KINDS[nextKind++ % KINDS.length],
      pose: { ...REST },
      mood: 'smile',
      phase: Math.random() * 6,
      blinking: false,
      blink: between(1, 4),
      spin: 0,
      poked: 0,
      alpha: calm ? 0 : 1,
      act,
      t: 0,
      done: 0,
      index,
      side,
      farewell: 'smile',
    };
    if (act === 'hello' || act === 'bye') {
      f.spot = aboveButton(places, size);
      f.hidden = true;
      // Behind the button, and small enough for it.
      Object.assign(f, { x: f.spot.x, y: f.spot.y + size, size: size * 0.6 });
    }
    // From below, or already there.
    if (act === 'peek' || calm) {
      const { x, y } = wish(f, places);
      Object.assign(f, { x, y });
    }
    return f;
  }

  function step(f: Fairy, dt: number, places: Places) {
    f.t += dt;
    f.phase += dt;
    f.blink -= dt;
    if (f.blink < -0.14) f.blink = between(1.8, 5);
    f.blinking = f.blink < 0;
    if (f.act !== 'leave' && f.t > CAST[f.act].seconds)
      leave(f, f.act === 'sulk' ? 'cross' : f.act === 'ask' ? 'smile' : f.mood);

    const w = wish(f, places);
    f.poked = Math.max(0, f.poked - dt);
    f.mood = f.poked ? 'joy' : w.mood;
    f.spin = f.poked && !calm ? 1 - f.poked / POKE_SECONDS : 0;

    const eager = 1 - Math.exp(-dt * 10);
    f.size += (f.fullSize - f.size) * eager * 0.3;
    const pose = { ...REST, ...w.pose };
    for (const key of Object.keys(REST) as (keyof Pose)[])
      f.pose[key] += (pose[key] - f.pose[key]) * eager;

    if (calm) {
      const leaving = f.act === 'leave';
      if (!leaving) Object.assign(f, { x: w.x, y: w.y });
      f.alpha = clamp(f.alpha + (leaving ? -dt : dt) * 1.6, 0, 1);
      return;
    }
    // A spring pulls her there, so that she darts off and settles softly. In small steps, as a slow
    // frame would make it swing.
    const haste = w.haste ?? 3.2;
    const steps = Math.ceil(dt * 40);
    for (let i = 0; i < steps; i++) {
      const s = dt / steps;
      f.vx += ((w.x - f.x) * haste * haste - f.vx * 2 * 0.82 * haste) * s;
      f.vy += ((w.y - f.y) * haste * haste - f.vy * 2 * 0.82 * haste) * s;
      f.x += f.vx * s;
      f.y += f.vy * s;
    }
    f.pose.lean += clamp(f.vx * 0.0012, -0.4, 0.4) * eager;
    if (f.act === 'leave' || f.act === 'chase') f.pose.turn = clamp(f.vx * 0.006, -0.9, 0.9);

    // Dust falls from her wings as she flies.
    if (Math.random() < dt * (3 + Math.hypot(f.vx, f.vy) * 0.05))
      add({
        kind: 'spark',
        x: f.x + between(-0.3, 0.3) * f.size,
        y: f.y + between(-0.1, 0.4) * f.size,
        vy: 14,
        life: between(0.8, 1.8),
        size: between(1.4, 3.2) * (f.size / 100 + 0.35),
      });
    if (f.act === 'cheer' && f.t > 0.8 && Math.random() < dt * 5)
      add({
        kind: 'petal',
        x: f.x + between(-0.3, 0.3) * f.size,
        y: f.y - f.size * 0.3,
        vx: between(-70, 70),
        vy: between(-130, -60),
        life: between(2, 3.4),
        size: between(7, 12),
      });
  }

  function update(dt: number) {
    if (!fairies.length && !bits.length) return;
    const places = world.places();
    for (const f of fairies) step(f, dt, places);
    for (let i = fairies.length - 1; i >= 0; i--) {
      const f = fairies[i];
      if (f.act !== 'leave') continue;
      const { stage } = places;
      const gone =
        f.x > stage.right + f.size || f.x < stage.left - f.size || f.y > stage.bottom + f.size;
      if (calm ? f.alpha <= 0 : gone) fairies.splice(i, 1);
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.age += dt;
      if (b.kind === 'petal') {
        b.vy += 90 * dt;
        b.vx *= Math.exp(-dt);
        b.a += dt * 2;
      }
      if (b.kind !== 'drop') {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      }
      if (b.age < b.life) continue;
      // A drop that has reached the window runs down it.
      if (b.kind === 'drop')
        Object.assign(b, {
          kind: 'run',
          x: b.vx,
          y: b.vy,
          vx: 0,
          vy: b.size * 1.6,
          age: 0,
          life: between(2, 3.8),
        });
      else bits.splice(i, 1);
    }
  }

  function drawBit(ctx: CanvasRenderingContext2D, b: Bit) {
    const t = b.age / b.life;
    ctx.save();
    ctx.translate(b.x, b.y);
    if (b.kind === 'spark') {
      // A mote of pollen that the sun catches once.
      const r = b.size * Math.sin(Math.min(1, t * 1.15 + 0.1) * Math.PI);
      if (r > 0) {
        const mote = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.8);
        mote.addColorStop(0, '#fffbe0e6');
        mote.addColorStop(0.3, '#f7eeb0a6');
        mote.addColorStop(1, '#f1e39a00');
        ctx.fillStyle = mote;
        ctx.globalAlpha = 1 - t * 0.6;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (b.kind === 'petal') {
      ctx.rotate(b.a);
      ctx.scale(1, 0.6 + 0.4 * Math.sin(b.a * 2));
      ctx.globalAlpha = Math.min(1, (1 - t) * 2.5) * 0.92;
      ctx.fillStyle = PETAL_COLORS[Math.floor(b.life * 97) % PETAL_COLORS.length];
      ctx.beginPath();
      ctx.moveTo(-b.size, 0);
      ctx.quadraticCurveTo(0, -b.size * 0.8, b.size, 0);
      ctx.quadraticCurveTo(0, b.size * 0.8, -b.size, 0);
      ctx.fill();
    } else if (b.kind === 'ring') {
      for (const late of [0, 0.2]) {
        const grown = t - late;
        if (grown <= 0) continue;
        ctx.strokeStyle = `rgba(225,237,214,${0.6 * (1 - t)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        const r = b.size * (0.4 + grown * 3);
        ctx.ellipse(0, 0, r, r * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      let size = b.size;
      if (b.kind === 'drop') {
        // It comes closer in an arc.
        ctx.translate((b.vx - b.x) * t, (b.vy - b.y) * t - Math.sin(t * Math.PI) * 60);
        size *= 0.3 + t * 0.7;
      } else ctx.globalAlpha = Math.min(1, (1 - t) * 2);
      const long = b.kind === 'run' ? 1.12 : 1;
      const water = ctx.createLinearGradient(0, -size, 0, size);
      water.addColorStop(0, '#0f4a4f73');
      water.addColorStop(1, '#d8fff29c');
      ctx.fillStyle = water;
      ctx.strokeStyle = '#eafff77a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.92, size * long, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffffd9';
      ctx.beginPath();
      ctx.ellipse(-size * 0.34, -size * 0.42, size * 0.24, size * 0.15, -0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** What floats over her head. */
  function drawThought(ctx: CanvasRenderingContext2D, f: Fairy) {
    if (f.act !== 'ask' && f.act !== 'sulk') return;
    const shown = ease((f.t - 1) * 2.5);
    if (!shown) return;
    const s = f.size / 100;
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(s * shown, s * shown);
    ctx.globalAlpha = shown * f.alpha;
    if (f.act === 'ask') {
      const pop = calm ? 0 : Math.sin(f.t * 2.8);
      ctx.translate(30, -52 - pop * 2);
      ctx.rotate(0.16 + pop * 0.07);
      // In the font of the quotes, and made of light like the dust of her wings.
      ctx.font = 'italic 500 44px "Cormorant Garamond", serif';
      ctx.textAlign = 'center';
      ctx.shadowColor = '#ffd27a';
      // Shadows ignore the scale of the canvas.
      ctx.shadowBlur = 9 * ctx.getTransform().d;
      ctx.fillStyle = '#fff3cf';
      ctx.fillText('?', 0, 12);
    } else {
      // A little cloud of her own, with rain.
      ctx.translate(Math.sin(f.t) * 3, -68);
      ctx.strokeStyle = '#c4ded3';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        const fall = (f.t * 1.7 + i * 0.37) % 1;
        ctx.globalAlpha = shown * f.alpha * (1 - fall) * 0.9;
        ctx.beginPath();
        ctx.moveTo(-16 + i * 8, 6 + fall * 20);
        ctx.lineTo(-17 + i * 8, 11 + fall * 20);
        ctx.stroke();
      }
      ctx.globalAlpha = shown * f.alpha * 0.96;
      // Dabs of mist over each other, dark ones below and light ones above.
      for (const [x, y, r, color] of [
        [-13, 2, 9, '#5f8288'],
        [12, 2, 10, '#5f8288'],
        [0, 3, 10, '#567a81'],
        [-15, -2, 8, '#8fadac'],
        [15, -1, 8, '#8fadac'],
        [6, -5, 10, '#a3bdb7'],
        [-6, -6, 11, '#b9cdc2'],
        [-9, -9, 7, '#dbe3cf'],
      ] as const) {
        const dab = ctx.createRadialGradient(x, y, r * 0.35, x, y, r);
        dab.addColorStop(0, color + 'd0');
        dab.addColorStop(0.75, color + '80');
        dab.addColorStop(1, color + '00');
        ctx.fillStyle = dab;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
    ctx.restore();
  }

  return {
    fairies,
    /** Whether there is anything to see. */
    get busy() {
      return fairies.length + bits.length > 0;
    },
    update,
    draw(ctx: CanvasRenderingContext2D) {
      for (const b of bits) if (b.kind === 'ring') drawBit(ctx, b);
      for (const f of fairies) {
        drawFairy(ctx, f);
        drawThought(ctx, f);
      }
      for (const b of bits) if (b.kind !== 'ring') drawBit(ctx, b);
    },
    /** Those who are here take part first, others join them, and who is not needed leaves. */
    perform(act: Act) {
      const here = fairies.filter((f) => f.act !== 'leave');
      // Everyone who is here says goodbye.
      const count = act === 'bye' ? Math.max(1, here.length) : CAST[act].count;
      here.slice(count).forEach((f) => leave(f, 'smile'));
      const from = Math.random() < 0.5 ? -1 : 1;
      const full = tall(world.places());
      for (let i = 0; i < count; i++) {
        const f = here[i];
        if (!f) fairies.push(arrive(act, i, from));
        else {
          begin(f, act, i);
          f.hidden = false;
          f.spot = { x: f.x, y: f.y };
          // One who was playing far off comes closer.
          f.fullSize = full * (act === 'cheer' ? 0.85 : 1);
        }
      }
    },
    /** Everyone goes home. */
    dismiss(farewell: Mood) {
      for (const f of fairies) leave(f, farewell);
    },
    /** A click here. A fairy under it twirls, and the click goes no further. */
    poke(x: number, y: number) {
      const f = fairies.find((f) => Math.hypot(f.x - x, f.y - y) < f.size * 0.5);
      if (!f) return false;
      f.poked = POKE_SECONDS;
      sparkle(f, 14, f.size * 1.6);
      return true;
    },
  };
}
