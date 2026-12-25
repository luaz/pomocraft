// The Stillwater koi pond, taken from luaz/ambientxp-stillwaterkoi (dist/pond.js at 54921cd).
// Fish, water and plant behaviour is unchanged. What differs from the original:
// - it is one createPond() function with an API, in place of the page's own buttons and saved settings;
// - a click on a leaf or a frog leaves the water still;
// - setBloom() opens and closes the lotus flowers;
// - setFrogs() shows the frogs of frogs.ts, which have a canvas of their own above the leaves. They come and
//   go also while the pond is paused;
// - ripple() makes one without a click or a sound;
// - the painted water moves with sunlight on it, and the plants sway: water.ts, on a canvas below the fish;
// - everything a click touches has a sound of sounds.ts, also a frog, a leaf and the plants;
// - close to the shore a click makes a small ripple, where it did nothing before;
// - destroy() removes every listener.
import { createFrogs } from './frogs';
import { PICTURE } from './plants';
import { createPondSounds } from './sounds';
import { createWater } from './water';

export function createPond({
  canvas,
  surface: surfaceCanvas,
  frogs: frogCanvas,
  water: waterCanvas,
  picture,
  koi = 3,
  mode = 'chill',
}) {
  const listeners = new AbortController(),
    signal = listeners.signal;
  let ctx = canvas.getContext('2d');
  let w,
    h,
    dpr,
    surfaceDpr,
    feed = false,
    last = 0,
    time = 0,
    bloom = 1,
    touchVolume = 0.5,
    splashVolume = 0.3;
  const play = createPondSounds();
  const ripples = [],
    food = [];
  let lastRippleClick = -Infinity,
    rippleCharge = 0;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const animationModes = {
    chill: { fps: 16, pixelRatio: 1, renderScale: 0.75, planningInterval: 0.25 },
    performance: { fps: 60, pixelRatio: 1.5, renderScale: 1, planningInterval: 0.15 },
  };
  const water = createWater(waterCanvas, picture, reduce);
  /** Pixels on the screen for each pixel of the background, which covers the window. */
  const pictureScale = () => Math.max(w / PICTURE.width, h / PICTURE.height);
  let animationMode = mode;
  let quality = animationModes[animationMode],
    frameTimer = 0,
    frameRequest = 0,
    nextFrameAt = 0,
    surfaceDirty = true,
    surfacePaintTime = -Infinity;
  let animationPaused = true,
    pondReady = false;
  function resize() {
    w = innerWidth;
    h = innerHeight;
    surfaceDpr = Math.min(devicePixelRatio || 1, quality.pixelRatio);
    dpr = surfaceDpr * quality.renderScale;
    // Coordinates stay in CSS pixels: only the moving canvas's backing store shrinks.
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    surfaceCanvas.width = Math.round(w * surfaceDpr);
    surfaceCanvas.height = Math.round(h * surfaceDpr);
    frogCanvas.width = surfaceCanvas.width;
    frogCanvas.height = surfaceCanvas.height;
    water.resize(w, h, pictureScale(), quality.pixelRatio);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    surfaceDirty = true;
    surfacePaintTime = -Infinity;
  }
  addEventListener('resize', resize, { signal });
  resize();
  // Persistent personalities keep the school from moving in lockstep.
  const koiVarieties = [
    'spotted',
    'gold',
    'spotted',
    'white',
    'spotted',
    'black',
    'spotted',
    'spotted',
    'spotted',
    'spotted',
  ];
  const koiPalettes = {
    spotted: {
      body: ['#eee9ce', '#f6f0d7', '#b6c4b7'],
      fins: '#dedbc4b0',
      eyes: '#303d38',
      shine: '#ffffff45',
    },
    gold: {
      body: ['#e7bb55', '#f4d47a', '#b58b38'],
      fins: '#dfb34fa6',
      eyes: '#493c25',
      shine: '#fff0bb55',
    },
    white: {
      body: ['#e6e9e0', '#fffdf1', '#bccdc7'],
      fins: '#eaf0e4b0',
      eyes: '#303d38',
      shine: '#ffffff65',
    },
    black: {
      body: ['#303c40', '#455150', '#19272c'],
      fins: '#293b3bb0',
      eyes: '#a7b4a0',
      shine: '#a8c5bb40',
    },
    king: {
      body: ['#e4dec5', '#fff9e7', '#b9c9bc'],
      fins: '#eee6c5a8',
      eyes: '#35433b',
      shine: '#fffdf099',
    },
  };
  function createKoi(
    energy = Math.random(),
    variety = 'spotted',
    depth = Math.random() < 0.5 ? 0 : 1,
  ) {
    const phase = Math.random() * Math.PI * 2,
      gliding = Math.random() < 0.35;
    const f = {
      x: w * (0.2 + Math.random() * 0.6),
      y: h * (0.2 + Math.random() * 0.6),
      a: Math.random() * Math.PI * 2,
      phase,
      size: 32 + Math.random() * 16,
      velocity: 20,
      stroke: phase,
      turn: 0,
      pace: 1,
      color: ['#c56739', '#db8750', '#b95635', '#e5c37c'][Math.floor(Math.random() * 4)],
    };
    Object.assign(f, {
      variety,
      depth,
      speed: 19 + energy * 21,
      mode: gliding ? 'glide' : 'swim',
      modeTime: 1 + Math.random() * 3,
      swimDuration: 1.4 + energy * 1.8,
      glideDuration: 5 - energy * 2.5,
      agility: 0.65 + energy * 0.85,
      strokeRate: 2.1 + energy * 1.3,
      bendStrength: 0.75 + energy * 0.5,
      drag: 0.045 + energy * 0.025,
      bend: gliding ? 0 : 1,
      heading: f.a,
      returnPoint: null,
      excursion: 80 + Math.random() * 100,
    });
    // Generate markings once, so they stay attached to this fish as it swims.
    f.markings = [];
    if (variety === 'spotted') {
      const inks = [
        [f.color],
        [f.color, '#344240'],
        ['#bd593c', '#344240'],
        ['#d99443', '#74614b'],
      ][Math.floor(Math.random() * 4)];
      const count = 2 + Math.floor(Math.random() * 5);
      for (let i = 0; i < count; i++) {
        const u = -0.58 + ((i + Math.random() * 0.7) / count) * 1.15;
        const rx = 0.08 + Math.random() * 0.17,
          ry = 0.08 + Math.random() * 0.13;
        f.markings.push({
          u,
          y: (Math.random() - 0.5) * 0.24,
          rotation: (Math.random() - 0.5) * 1.8,
          color: inks[Math.floor(Math.random() * inks.length)],
          points: Array.from({ length: 12 }, (_, j) => {
            const angle = (j / 12) * Math.PI * 2,
              radius = 0.75 + Math.random() * 0.35;
            return { x: Math.cos(angle) * rx * radius, y: Math.sin(angle) * ry * radius };
          }),
        });
      }
    }
    if (variety === 'king') {
      Object.assign(f, {
        size: 67,
        speed: 27,
        velocity: 23,
        agility: 0.7,
        strokeRate: 2,
        bendStrength: 0.85,
        glideDuration: 4.8,
      });
    }
    return f;
  }
  const fish = [];
  function escapeContact(f, other) {
    if (f.escapeUntil > time) return;
    let best = f.a,
      score = -Infinity;
    for (let i = 0; i < 32; i++) {
      const angle = (i * Math.PI) / 16,
        distance = f.size * 2 + f.speed * 2;
      let safe = true;
      for (let n = 1; n <= 5; n++)
        if (
          clearance(
            f.x + (Math.cos(angle) * distance * n) / 5,
            f.y + (Math.sin(angle) * distance * n) / 5,
          ).distance <
          f.size * 1.35 + 8
        ) {
          safe = false;
          break;
        }
      if (!safe) continue;
      const x = f.x + Math.cos(angle) * distance,
        y = f.y + Math.sin(angle) * distance;
      const turn = Math.abs(Math.atan2(Math.sin(angle - f.a), Math.cos(angle - f.a)));
      const value = Math.hypot(x - other.x, y - other.y) - turn * f.size * 0.3;
      if (value > score) {
        score = value;
        best = angle;
      }
    }
    f.escapeHeading = best;
    f.escapeUntil = time + 2.5 + Math.random();
    f.heading = best;
    f.mode = 'swim';
    f.modeTime = 4;
    f.velocity = Math.max(f.velocity * 0.85, f.speed * 0.55);
  }
  function displaceInWater(f, dx, dy) {
    const x = f.x + dx,
      y = f.y + dy;
    if (clearance(x, y).distance < f.size * 1.35 + 8) return false;
    f.x = x;
    f.y = y;
    return true;
  }
  function resolveKoiContacts() {
    // Three circles approximate each elongated body, leaving fins free to overlap.
    for (let pass = 0; pass < 4; pass++)
      for (let i = 0; i < fish.length; i++)
        for (let j = i + 1; j < fish.length; j++) {
          const a = fish[i],
            b = fish[j];
          if (a.depth !== b.depth) continue;
          if (Math.hypot(a.x - b.x, a.y - b.y) > (a.size + b.size) * 0.85) continue;
          for (const u of [-0.42, 0, 0.42])
            for (const v of [-0.42, 0, 0.42]) {
              const ax = a.x + Math.cos(a.a) * a.size * u,
                ay = a.y + Math.sin(a.a) * a.size * u;
              const bx = b.x + Math.cos(b.a) * b.size * v,
                by = b.y + Math.sin(b.a) * b.size * v;
              const dx = bx - ax,
                dy = by - ay,
                d = Math.hypot(dx, dy),
                minimum = (a.size + b.size) * 0.25;
              if (d >= minimum) continue;
              const nx = d > 0.001 ? dx / d : Math.cos(a.a + Math.PI / 2),
                ny = d > 0.001 ? dy / d : Math.sin(a.a + Math.PI / 2);
              const overlap = minimum - d + 0.1,
                weight = b.size / (a.size + b.size);
              const movedA = displaceInWater(a, -nx * overlap * weight, -ny * overlap * weight);
              const movedB = displaceInWater(
                b,
                nx * overlap * (1 - weight),
                ny * overlap * (1 - weight),
              );
              // The fish with open water takes the remaining displacement near a shore.
              if (!movedA) displaceInWater(b, nx * overlap * weight, ny * overlap * weight);
              if (!movedB)
                displaceInWater(a, -nx * overlap * (1 - weight), -ny * overlap * (1 - weight));
              if (pass === 0) {
                escapeContact(a, b);
                escapeContact(b, a);
              }
            }
        }
  }
  function ellipse(x, y, rx, ry, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Traced against the painted background in normalized image coordinates.
  // Apply the same centered cover transform as CSS, including on portrait screens.
  const scenery = [
    [
      [0, 0],
      [0.26, 0],
      [0.22, 0.08],
      [0.2, 0.17],
      [0.15, 0.25],
      [0.1, 0.27],
      [0.12, 0.34],
      [0.08, 0.43],
      [0, 0.46],
    ],
    [
      [0.66, 0],
      [1, 0],
      [1, 0.35],
      [0.95, 0.32],
      [0.88, 0.28],
      [0.86, 0.2],
      [0.8, 0.14],
      [0.76, 0.07],
    ],
    [
      [0, 0.56],
      [0.055, 0.57],
      [0.08, 0.65],
      [0.11, 0.73],
      [0.15, 0.79],
      [0.16, 0.85],
      [0.23, 0.9],
      [0.29, 0.97],
      [0.35, 1],
      [0, 1],
    ],
    [
      [1, 0.48],
      [1, 1],
      [0.72, 1],
      [0.77, 0.95],
      [0.84, 0.92],
      [0.87, 0.85],
      [0.86, 0.79],
      [0.9, 0.73],
      [0.94, 0.69],
      [0.94, 0.58],
    ],
  ];
  function obstaclePolygons() {
    const { width, height } = PICTURE,
      scale = pictureScale(),
      ox = (w - width * scale) / 2,
      oy = (h - height * scale) / 2;
    return scenery.map((poly) =>
      poly.map(([x, y]) => ({ x: ox + x * width * scale, y: oy + y * height * scale })),
    );
  }
  let obstacles = obstaclePolygons();
  addEventListener(
    'resize',
    () => {
      obstacles = obstaclePolygons();
    },
    { signal },
  );
  // Floating leaves are a surface layer, not obstacles in the water below.
  const floatingPads = [];
  const frogs = createFrogs({
    pads: floatingPads,
    clearance,
    ripple: (x, y, strength) => ripples.push({ x, y, age: 0, strength }),
    // Of its own accord it is part of the ambience.
    splash: (startled) => play('splash', startled ? touchVolume * 1.6 : splashVolume),
    land: (startled) => startled && play('leaf', touchVolume * 0.6),
    greet: (voice) => play(voice, touchVolume),
    calm: reduce,
  });
  const padColors = {
    green: [
      ['#9fae68', '#5e804f'],
      ['#91aa72', '#527c59'],
      ['#a8b77a', '#6b8c55'],
      ['#7eab8c', '#416e58'],
      ['#88a65f', '#4e7444'],
    ],
    yellow: [
      ['#d6c478', '#a4974d'],
      ['#c8bd69', '#918947'],
      ['#e0cb8b', '#ae9652'],
    ],
    brown: [
      ['#b5946c', '#7e694a'],
      ['#a98767', '#735c49'],
      ['#c3a27b', '#92704e'],
    ],
  };
  function placeFloatingPads() {
    surfaceDirty = true;
    floatingPads.length = 0;
    const count = Math.max(5, Math.min(12, Math.round((w * h) / 170000)));
    for (let attempt = 0; attempt < 500 && floatingPads.length < count; attempt++) {
      const clustered = floatingPads.length > 0 && floatingPads.length % 4 !== 0;
      const anchor = clustered ? floatingPads[Math.floor((floatingPads.length - 1) / 4) * 4] : null;
      const radius = 15 + Math.random() * 29,
        angle = Math.random() * Math.PI * 2;
      const distance = anchor ? (anchor.radius + radius) * (0.85 + Math.random() * 0.45) : 0;
      const x = anchor ? anchor.x + Math.cos(angle) * distance : w * (0.1 + Math.random() * 0.8);
      const y = anchor ? anchor.y + Math.sin(angle) * distance : h * (0.15 + Math.random() * 0.7);
      if (
        x < radius ||
        x > w - radius ||
        y < radius ||
        y > h - radius ||
        clearance(x, y).distance < radius + 20 ||
        floatingPads.some((p) => Math.hypot(p.x - x, p.y - y) < (p.radius + radius) * 0.73)
      )
        continue;
      const family = [
        'green',
        'green',
        'yellow',
        'green',
        'brown',
        'green',
        'green',
        'green',
        'yellow',
        'green',
      ][floatingPads.length % 10];
      const colors = padColors[family][Math.floor(Math.random() * padColors[family].length)];
      // Each leaf cluster hosts a single flower color.
      const cluster = Math.floor(floatingPads.length / 4),
        localIndex = floatingPads.length % 4;
      const flower = localIndex < 2 || Math.random() < 0.15;
      const flowerAngle = Math.random() * Math.PI * 2,
        flowerDistance = radius * (0.45 + Math.random() * 0.8);
      floatingPads.push({
        x,
        y,
        radius,
        drift: 0,
        angle: Math.random() * Math.PI * 2,
        phase: Math.random() * Math.PI * 2,
        flower,
        flowerColor: cluster % 2 ? 'pink' : 'white',
        flowerX: Math.cos(flowerAngle) * flowerDistance,
        flowerY: Math.sin(flowerAngle) * flowerDistance,
        colors,
        family,
        aspect: 0.78 + Math.random() * 0.24,
        notch: 0.1 + Math.random() * 0.15,
        veins: 7 + Math.floor(Math.random() * 5),
        cluster,
        edgePhase: Math.random() * Math.PI * 2,
        edgeLobes: 4 + Math.floor(Math.random() * 4),
        edgeAmount: 0.008 + Math.random() * 0.018,
        veinBend: 0.06 + Math.random() * 0.14,
        veinOpacity: 0.12 + Math.random() * 0.12,
        speckles: Array.from({ length: 6 + Math.floor(Math.random() * 10) }, () => ({
          angle: Math.random() * Math.PI * 2,
          distance: 0.18 + Math.random() * 0.67,
          size: 0.008 + Math.random() * 0.018,
          light: Math.random() > 0.5,
        })),
        wear: family === 'green' ? Math.random() * 0.3 : 0.35 + Math.random() * 0.4,
      });
    }
    frogs.settle();
  }
  addEventListener('resize', placeFloatingPads, { signal });
  function paintFloatingPads() {
    for (const p of floatingPads) {
      p.drift = reduce ? 0 : Math.sin(time * 0.28 + p.phase) * 1.8;
      ctx.save();
      ctx.translate(p.x + p.drift, p.y);
      ctx.rotate(p.angle + (reduce ? 0 : Math.sin(time * 0.18 + p.phase) * 0.025));
      ctx.scale(1, p.aspect);
      const r = p.radius,
        gradient = ctx.createRadialGradient(-r * 0.3, -r * 0.4, 1, 0, 0, r);
      gradient.addColorStop(0, p.colors[0]);
      gradient.addColorStop(1, p.colors[1]);
      ctx.shadowColor = '#102f3680';
      ctx.shadowBlur = 9;
      ctx.shadowOffsetX = 2;
      ctx.shadowOffsetY = 5;
      function leafEdge(a) {
        return (
          r *
          (1 +
            Math.sin(a * p.edgeLobes + p.edgePhase) * p.edgeAmount +
            Math.sin(a * 11 + p.edgePhase) * p.edgeAmount * 0.35)
        );
      }
      function leafPath() {
        ctx.beginPath();
        ctx.moveTo(-r * 0.08, 0);
        for (let i = 0; i <= 80; i++) {
          const a = p.notch + (i / 80) * (Math.PI * 2 - p.notch * 2),
            radius = leafEdge(a);
          ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
        }
        ctx.closePath();
      }
      ctx.fillStyle = gradient;
      leafPath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = `rgba(220,228,161,${p.veinOpacity})`;
      ctx.lineWidth = 0.55;
      for (let i = 1; i < p.veins; i++) {
        const a = (i / p.veins) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(-r * 0.08, 0);
        ctx.quadraticCurveTo(
          Math.cos(a - p.veinBend) * r * 0.5,
          Math.sin(a - p.veinBend) * r * 0.5,
          Math.cos(a) * r * 0.9,
          Math.sin(a) * r * 0.9,
        );
        ctx.stroke();
      }
      ctx.strokeStyle = '#bdcc8e40';
      leafPath();
      ctx.stroke();
      for (const fleck of p.speckles) {
        const x = Math.cos(fleck.angle) * r * fleck.distance,
          y = Math.sin(fleck.angle) * r * fleck.distance;
        ellipse(
          x,
          y,
          r * fleck.size,
          r * fleck.size * 0.65,
          fleck.light ? '#e5dfac30' : '#394d3526',
        );
      }
      if (p.wear > 0.2) {
        ctx.strokeStyle = `rgba(132,102,52,${p.wear * 0.45})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        const start = p.edgePhase;
        for (let i = 0; i <= 16; i++) {
          const a = start + (i / 16) * 0.6,
            rad = leafEdge(a) * 0.98;
          const x = Math.cos(a) * rad,
            y = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
    // Blossoms are drawn after all leaves, including when floating beside a pad.
    for (const p of floatingPads) {
      if (p.flower) {
        const r = p.radius;
        ctx.save();
        ctx.translate(p.x + p.flowerX + p.drift, p.y + p.flowerY);
        ctx.rotate(p.angle);
        ctx.shadowColor = '#304f4b60';
        ctx.shadowBlur = 3;
        ctx.shadowOffsetY = 2;
        for (let layer = 0; layer < 2; layer++) {
          const petals = layer ? 7 : 9,
            length = r * (layer ? 0.38 : 0.54) * (0.3 + 0.7 * bloom);
          for (let i = 0; i < petals; i++) {
            ctx.save();
            ctx.rotate((i / petals) * Math.PI * 2 + layer * 0.32);
            const pink = p.flowerColor === 'pink';
            const petal = ctx.createLinearGradient(0, 0, 0, -length);
            petal.addColorStop(0, pink ? '#bd708b' : '#dedbbb');
            petal.addColorStop(
              1,
              pink ? (layer ? '#ffe1e7' : '#eeb5cb') : layer ? '#fffef1' : '#f3f4e5',
            );
            ctx.fillStyle = petal;
            ctx.beginPath();
            ctx.moveTo(0, 3);
            ctx.bezierCurveTo(
              -length * 0.45,
              -length * 0.35,
              -length * 0.26,
              -length * 0.82,
              0,
              -length,
            );
            ctx.bezierCurveTo(length * 0.26, -length * 0.82, length * 0.45, -length * 0.35, 0, 3);
            ctx.fill();
            ctx.restore();
          }
        }
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
        ellipse(0, 0, r * 0.14 * bloom, r * 0.14 * bloom, '#d5ac4e');
        if (bloom > 0.6)
          for (let i = 0; i < 7; i++) {
            const a = (i / 7) * Math.PI * 2;
            ellipse(Math.cos(a) * r * 0.09, Math.sin(a) * r * 0.09, 1.1, 1.1, '#f9df85');
          }
        ctx.restore();
      }
    }
  }
  function drawFloatingPads() {
    // This visible surface retains its pixels independently of the moving koi.
    // Chill never repaints it until resized; Smooth refreshes its tiny drift at 8 Hz.
    if (!surfaceDirty && (animationMode === 'chill' || time - surfacePaintTime <= 0.125)) return;
    const mainContext = ctx;
    try {
      ctx = surfaceCanvas.getContext('2d');
      ctx.setTransform(surfaceDpr, 0, 0, surfaceDpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      paintFloatingPads();
      surfacePaintTime = time;
      surfaceDirty = false;
    } finally {
      ctx = mainContext;
    }
  }
  let frogsSet = false,
    passRequest = 0;
  /** Moves only the frogs and the rings they make, until all have come or gone. */
  function passInPause() {
    cancelAnimationFrame(passRequest);
    let before = 0;
    const step = (now) => {
      if (!animationPaused || signal.aborted || !(frogs.passing || ripples.length)) return;
      passRequest = requestAnimationFrame(step);
      if (before && now - before < 28) return;
      const dt = before ? Math.min(0.1, (now - before) / 1000) : 0;
      before = now;
      if (frogs.passing) frogs.update(dt);
      renderPond(dt);
    };
    if (frogs.passing) passRequest = requestAnimationFrame(step);
  }
  let frogsDrawn = false;
  function drawFrogs() {
    if (!frogsDrawn && !frogs.frogs.length) return;
    const layer = frogCanvas.getContext('2d');
    layer.setTransform(surfaceDpr, 0, 0, surfaceDpr, 0, 0);
    layer.clearRect(0, 0, w, h);
    frogs.draw(layer, false);
    frogsDrawn = frogs.frogs.length > 0;
  }
  function clearance(x, y) {
    let bestDistance = Infinity,
      bestX = 0,
      bestY = 0;
    for (const poly of obstacles) {
      let inside = false,
        nearestSquared = Infinity,
        nearestX = 0,
        nearestY = 0;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const a = poly[j],
          b = poly[i],
          dx = b.x - a.x,
          dy = b.y - a.y;
        if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x)
          inside = !inside;
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)));
        const qx = a.x + t * dx,
          qy = a.y + t * dy,
          d = (x - qx) ** 2 + (y - qy) ** 2;
        if (d < nearestSquared) {
          nearestSquared = d;
          nearestX = qx;
          nearestY = qy;
        }
      }
      const distance = Math.sqrt(nearestSquared) * (inside ? -1 : 1);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestX = nearestX;
        bestY = nearestY;
      }
    }
    return { distance: bestDistance, x: bestX, y: bestY };
  }
  function keepInWater(f) {
    const margin = f.size * 1.35 + 8;
    for (let i = 0; i < 12; i++) {
      const c = clearance(f.x, f.y);
      if (c.distance >= margin) break;
      let dx = f.x - c.x,
        dy = f.y - c.y,
        length = Math.hypot(dx, dy) || 1;
      const sign = c.distance < 0 ? -1 : 1;
      f.x = c.x + (dx / length) * sign * (margin + 1);
      f.y = c.y + (dy / length) * sign * (margin + 1);
    }
  }
  function addKoi() {
    const f = createKoi(
      Math.random(),
      fish.length === 8 ? 'king' : koiVarieties[fish.length % koiVarieties.length],
    );
    keepInWater(f);
    fish.push(f);
    return f;
  }
  while (fish.length < koi) addKoi();
  function stopFrames() {
    clearTimeout(frameTimer);
    cancelAnimationFrame(frameRequest);
    frameTimer = 0;
    frameRequest = 0;
    nextFrameAt = 0;
  }
  function scheduleFrame() {
    if (document.hidden || animationPaused) return;
    // Sleep between draws, rather than waking on every high-refresh display tick.
    const now = performance.now(),
      interval = 1000 / quality.fps;
    nextFrameAt = nextFrameAt ? nextFrameAt + interval : now + interval;
    if (nextFrameAt < now) nextFrameAt = now + interval;
    const remaining = Math.max(0, nextFrameAt - now - 2);
    frameTimer = setTimeout(() => {
      frameTimer = 0;
      frameRequest = requestAnimationFrame((t) => {
        frameRequest = 0;
        frame(t);
      });
    }, remaining);
  }
  document.addEventListener(
    'visibilitychange',
    () => {
      stopFrames();
      last = 0;
      if (!document.hidden) scheduleFrame();
    },
    { signal },
  );
  addEventListener(
    'resize',
    () => {
      if (animationPaused) renderPond(0);
    },
    { signal },
  );
  // A travelling bend grows toward the tail; markings follow the same spine.
  function drawFish(f) {
    const bounds = f.size * 1.5;
    if (f.x < -bounds || f.x > w + bounds || f.y < -bounds || f.y > h + bounds) return;
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.a);
    const palette = koiPalettes[f.variety];
    const s = f.size,
      effort = Math.min(1.6, f.velocity / f.speed),
      amplitude = (reduce ? 0.025 : 0.1) * (0.45 + effort) * f.bendStrength * f.bend;
    function spine(u) {
      const rear = (0.75 - u) / 1.5;
      return (
        Math.sin(f.stroke - rear * 3.7) * s * amplitude * rear * rear -
        f.turn * s * 0.22 * rear * rear * f.bend
      );
    }
    function tangent(u) {
      return Math.atan2(spine(u + 0.01) - spine(u - 0.01), s * 0.02);
    }
    function patch(u, y, rx, ry, color) {
      ctx.save();
      ctx.translate(u * s, spine(u) + y * s);
      ctx.rotate(tangent(u));
      ellipse(0, 0, rx * s, ry * s, color);
      ctx.restore();
    }
    ctx.globalAlpha = f.depth === 0 ? 0.68 : 0.94;
    ctx.save();
    ctx.translate(-s * 0.72, spine(-0.72));
    ctx.rotate(tangent(-0.72) + Math.sin(f.stroke - 3.8) * amplitude);
    ctx.fillStyle = palette.fins;
    ctx.beginPath();
    ctx.moveTo(5, 0);
    if (f.variety === 'king') {
      ctx.bezierCurveTo(-s * 0.18, -s * 0.09, -s * 0.4, -s * 0.39, -s * 0.6, -s * 0.33);
      ctx.quadraticCurveTo(-s * 0.54, -s * 0.14, -s * 0.3, 0);
      ctx.quadraticCurveTo(-s * 0.54, s * 0.14, -s * 0.6, s * 0.33);
      ctx.bezierCurveTo(-s * 0.4, s * 0.39, -s * 0.18, s * 0.09, 5, 0);
    } else {
      ctx.quadraticCurveTo(-s * 0.25, -s * 0.12, -s * 0.5, -s * 0.35);
      ctx.quadraticCurveTo(-s * 0.34, 0, -s * 0.5, s * 0.35);
      ctx.quadraticCurveTo(-s * 0.25, s * 0.12, 5, 0);
    }
    ctx.fill();
    if (f.variety === 'king') {
      ctx.strokeStyle = '#fff5d34d';
      ctx.lineWidth = 0.7;
      for (const side of [-1, 1])
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(
            -s * 0.26,
            side * s * (0.08 + i * 0.035),
            -s * (0.48 + i * 0.04),
            side * s * (0.18 + i * 0.06),
          );
          ctx.stroke();
        }
    }
    ctx.restore();
    const flutter = Math.sin(f.stroke + 0.8) * 0.035 * f.bend;
    if (f.variety === 'king') {
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(s * 0.1, spine(0.1));
        ctx.rotate(tangent(0.1) + side * flutter);
        ctx.fillStyle = palette.fins;
        ctx.beginPath();
        ctx.moveTo(0, side * s * 0.12);
        ctx.bezierCurveTo(
          -s * 0.05,
          side * s * 0.37,
          -s * 0.29,
          side * s * 0.48,
          -s * 0.36,
          side * s * 0.36,
        );
        ctx.quadraticCurveTo(-s * 0.18, side * s * 0.25, -s * 0.13, side * s * 0.12);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    } else {
      patch(0.02, -0.23 - flutter, 0.24, 0.095, palette.fins);
      patch(0.02, 0.23 + flutter, 0.24, 0.095, palette.fins);
    }
    const grad = ctx.createLinearGradient(0, -s * 0.24, 0, s * 0.24);
    grad.addColorStop(0, palette.body[0]);
    grad.addColorStop(0.5, palette.body[1]);
    grad.addColorStop(1, palette.body[2]);
    ctx.fillStyle = grad;
    ctx.shadowColor = '#092f3c55';
    ctx.shadowBlur = animationMode === 'chill' ? 0 : 9;
    ctx.shadowOffsetY = animationMode === 'chill' ? 0 : 8;
    ctx.beginPath();
    for (let side = 0; side < 2; side++) {
      for (let i = 0; i <= 32; i++) {
        const u = side ? 0.75 - (i / 32) * 1.5 : -0.75 + (i / 32) * 1.5;
        const width =
          s * (f.variety === 'king' ? 0.19 : 0.23) * Math.sqrt(Math.max(0, 1 - (u / 0.75) ** 2));
        const y = spine(u) + (side ? -width : width);
        if (side === 0 && i === 0) ctx.moveTo(u * s, y);
        else ctx.lineTo(u * s, y);
      }
    }
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    if (f.variety === 'spotted') {
      ctx.save();
      ctx.clip();
      for (const marking of f.markings) {
        ctx.save();
        ctx.translate(marking.u * s, spine(marking.u) + marking.y * s);
        ctx.rotate(tangent(marking.u) + marking.rotation);
        ctx.fillStyle = marking.color;
        ctx.beginPath();
        const points = marking.points;
        ctx.moveTo(
          ((points[0].x + points[points.length - 1].x) * s) / 2,
          ((points[0].y + points[points.length - 1].y) * s) / 2,
        );
        for (let i = 0; i < points.length; i++) {
          const p = points[i],
            next = points[(i + 1) % points.length];
          ctx.quadraticCurveTo(
            p.x * s,
            p.y * s,
            ((p.x + next.x) * s) / 2,
            ((p.y + next.y) * s) / 2,
          );
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
    if (f.variety === 'king') {
      ctx.save();
      ctx.clip();
      // An asymmetric champagne-gold dorsal ribbon over a pearl body.
      patch(-0.32, -0.035, 0.16, 0.065, '#c5a45f');
      patch(-0.08, -0.025, 0.15, 0.085, '#ddc181');
      patch(0.15, 0.025, 0.12, 0.065, '#d1b16a');
      patch(0.43, 0, 0.1, 0.075, '#d6b66e');
      patch(0.44, -0.018, 0.055, 0.032, '#f8e5ad');
      for (let i = 0; i < 9; i++) {
        const u = -0.44 + i * 0.09;
        patch(u, 0.045, 0.018, 0.012, '#fff7d5a0');
        if (i % 2 === 0) patch(u, -0.075, 0.015, 0.01, '#b89b5c70');
      }
      ctx.restore();
    }
    ctx.strokeStyle = palette.shine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const u = -0.6 + (i / 24) * 1.1;
      if (i === 0) ctx.moveTo(u * s, spine(u));
      else ctx.lineTo(u * s, spine(u));
    }
    ctx.stroke();
    patch(0.55, -0.12, 0.032, 0.032, palette.eyes);
    patch(0.55, 0.12, 0.032, 0.032, palette.eyes);
    ctx.restore();
  }
  function nearestFoodIndex(f) {
    let index = -1,
      nearestSquared = Infinity;
    for (let i = 0; i < food.length; i++) {
      const distanceSquared = (food[i].x - f.x) ** 2 + (food[i].y - f.y) ** 2;
      if (distanceSquared < nearestSquared) {
        nearestSquared = distanceSquared;
        index = i;
      }
    }
    return index;
  }
  function frame(t) {
    if (document.hidden || animationPaused) return;
    const dt = last ? Math.min((t - last) / 1000, 0.1) : 1 / quality.fps;
    last = t;
    time += dt;
    for (const f of fish) {
      keepInWater(f);
      const targetIndex = nearestFoodIndex(f),
        target = food[targetIndex];
      f.modeTime -= dt;
      if (f.modeTime <= 0) {
        f.mode = f.mode === 'swim' ? 'glide' : 'swim';
        f.modeTime =
          (f.mode === 'swim' ? f.swimDuration : f.glideDuration) * (0.75 + Math.random() * 0.5);
        if (f.mode === 'swim') {
          f.pace = 0.85 + Math.random() * 0.65;
          f.heading = f.a + (Math.random() - 0.5) * 1.3;
        } else f.heading = f.a;
      }
      let desired = f.heading;
      // The screen is a window onto a larger pond. Turn only after fully leaving it,
      // and keep the return destination until safely back inside the visible water.
      if (
        !f.returnPoint &&
        (f.x < -f.excursion || f.x > w + f.excursion || f.y < -f.excursion || f.y > h + f.excursion)
      ) {
        f.returnPoint = {
          x: w * (0.25 + Math.random() * 0.5),
          y: h * (0.25 + Math.random() * 0.5),
        };
      }
      if (f.returnPoint && f.x > w * 0.1 && f.x < w * 0.9 && f.y > h * 0.1 && f.y < h * 0.9) {
        f.returnPoint = null;
        f.heading = f.a;
      }
      if (target) {
        desired = Math.atan2(target.y - f.y, target.x - f.x);
        if (Math.hypot(target.x - f.x, target.y - f.y) < f.size * 0.6) {
          food.splice(targetIndex, 1);
          play('eat', touchVolume);
          ripples.push({ x: target.x, y: target.y, age: 0, strength: 0.5, feeding: true });
        }
      } else if (f.returnPoint) {
        desired = Math.atan2(f.returnPoint.y - f.y, f.returnPoint.x - f.x);
      }
      const startled = f.startleUntil > time;
      const escaping = f.escapeUntil > time || startled;
      if (escaping) {
        desired = startled ? f.startleHeading : f.escapeHeading;
        f.mode = 'swim';
        f.modeTime = Math.max(f.modeTime, 1);
      }
      // Look far enough ahead to complete a turn before the whole fish reaches land.
      const margin = f.size * 1.35 + 8,
        lookahead = f.velocity * 2.4 + margin;
      const pathClear = (angle) => {
        for (let n = 1; n <= 6; n++) {
          const distance = (lookahead * n) / 6;
          if (
            clearance(f.x + Math.cos(angle) * distance, f.y + Math.sin(angle) * distance).distance <
            margin
          )
            return false;
        }
        return true;
      };
      if (!f.nextPlan || time >= f.nextPlan) {
        f.nextPlan = time + quality.planningInterval;
        f.shoreHeading = null;
        if (!pathClear(desired) || !pathClear(f.a)) {
          let bestAngle = desired,
            bestScore = -Infinity;
          for (let i = 0; i < 32; i++) {
            const angle = f.a + ((i - 16) * Math.PI) / 16;
            if (!pathClear(angle)) continue;
            const turn = Math.abs(Math.atan2(Math.sin(angle - f.a), Math.cos(angle - f.a)));
            const goal = Math.abs(Math.atan2(Math.sin(angle - desired), Math.cos(angle - desired)));
            const score = -turn - goal * 0.55;
            if (score > bestScore) {
              bestScore = score;
              bestAngle = angle;
            }
          }
          f.shoreHeading = bestAngle;
        }
      }
      if (f.shoreHeading !== null && f.shoreHeading !== undefined) {
        desired = f.shoreHeading;
        f.heading = desired;
      }
      let avoid = 0;
      for (const other of fish) {
        if (other === f || other.depth !== f.depth) continue;
        const dx = other.x - f.x,
          dy = other.y - f.y,
          distance = Math.hypot(dx, dy),
          range = (f.size + other.size) * 1.4;
        if (distance > range) continue;
        const forward = dx * Math.cos(f.a) + dy * Math.sin(f.a),
          side = dy * Math.cos(f.a) - dx * Math.sin(f.a);
        if (forward > 0 && Math.abs(side) < (f.size + other.size) * 0.5)
          avoid += (side >= 0 ? -1 : 1) * (1 - distance / range) * 1.1;
      }
      const passing = desired + Math.max(-0.9, Math.min(0.9, avoid));
      // Shore safety takes priority; committed escape headings prevent oscillation.
      if (!escaping && Math.abs(avoid) > 0.001 && pathClear(passing)) desired = passing;
      const delta = Math.atan2(Math.sin(desired - f.a), Math.cos(desired - f.a));
      // Food and boundary turns interrupt a glide with active swimming.
      if (f.mode === 'glide' && (Math.abs(delta) > 0.18 || target)) {
        f.mode = 'swim';
        f.modeTime = f.swimDuration;
        f.pace = 1 + Math.random() * 0.4;
        f.heading = desired;
      }
      const turnRate =
        f.mode === 'swim' ? Math.max(-f.agility, Math.min(f.agility, delta * 1.7)) : 0;
      f.turn += (turnRate - f.turn) * (1 - Math.exp(-dt * 4));
      if (f.mode === 'glide' && Math.abs(f.turn) < 0.01) f.turn = 0;
      f.a += f.turn * dt * (reduce ? 0.4 : 1);
      const speedGoal =
        f.speed *
        (startled ? 1.9 : target ? 1.65 : f.pace) *
        (1 - Math.min(0.35, Math.abs(f.turn) * 0.2));
      if (f.mode === 'swim') f.velocity += (speedGoal - f.velocity) * (1 - Math.exp(-dt * 0.85));
      else f.velocity *= Math.exp(-f.drag * dt);
      const bendGoal =
        f.mode === 'swim'
          ? Math.min(
              1.3,
              0.65 + Math.max(0, speedGoal - f.velocity) / f.speed + Math.abs(f.turn) * 0.4,
            )
          : 0;
      f.bend += (bendGoal - f.bend) * (1 - Math.exp(-dt * (f.mode === 'swim' ? 5 : 6)));
      if (f.mode === 'glide' && f.bend < 0.008) f.bend = 0;
      f.stroke += dt * (f.strokeRate + f.velocity * 0.065) * f.bend * (reduce ? 0.4 : 1);
      const propulsion = 1 + Math.sin(f.stroke * 2) * 0.12 * f.bend;
      const step = f.velocity * propulsion * dt * (reduce ? 0.25 : 1),
        nx = f.x + Math.cos(f.a) * step,
        ny = f.y + Math.sin(f.a) * step;
      if (clearance(nx, ny).distance >= margin) {
        f.x = nx;
        f.y = ny;
      } else {
        f.velocity *= Math.exp(-dt * 3);
        f.mode = 'swim';
        f.modeTime = Math.max(f.modeTime, 1);
      }
      // Draw after resolving contacts so both fish show their corrected positions.
    }
    resolveKoiContacts();
    frogs.update(dt);
    water.update(dt);
    renderPond(dt);
    scheduleFrame();
  }
  function renderPond(dt = 0) {
    water.draw();
    ctx.clearRect(0, 0, w, h);
    for (let depth = 0; depth < 2; depth++)
      for (const f of fish) if (f.depth === depth) drawFish(f);
    frogs.draw(ctx, true);
    for (let i = food.length - 1; i >= 0; i--) {
      const p = food[i];
      p.age += dt;
      ellipse(p.x, p.y, 2, 2, '#d7b97b');
      if (p.age > 22) food.splice(i, 1);
    }
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.age += dt;
      for (let j = 0; j < (r.feeding ? 2 : 3); j++) {
        const age = r.age - j * 0.35,
          strength = r.strength || 1;
        if (age < 0) continue;
        ctx.strokeStyle = `rgba(225,237,214,${Math.max(0, (1 - age / (r.feeding ? 1.3 : 3)) * (r.feeding ? 0.23 : Math.min(0.72, 0.43 + ((r.strength || 1) - 1) * 0.12)))})`;
        ctx.lineWidth = r.feeding ? 1.0 : 1.5 + (strength - 1) * 0.5;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, 8 + age * 36 * strength, 5 + age * 26 * strength, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (r.age > (r.feeding ? 1.8 : 4)) ripples.splice(i, 1);
    }
    drawFloatingPads();
    drawFrogs();
  }
  placeFloatingPads();
  pondReady = true;
  for (const f of fish) keepInWater(f);
  renderPond(0);
  /** The leaf here, or the leaf whose flower is here. */
  function padAt(x, y) {
    return floatingPads.findLast((p) => {
      const dx = x - p.x - p.drift,
        dy = y - p.y;
      const along = dx * Math.cos(p.angle) + dy * Math.sin(p.angle),
        across = dy * Math.cos(p.angle) - dx * Math.sin(p.angle);
      return (
        Math.hypot(along, across / p.aspect) < p.radius ||
        (p.flower && Math.hypot(dx - p.flowerX, dy - p.flowerY) < p.radius * 0.5 * bloom)
      );
    });
  }
  function disturbKoi(x, y, strength = 1) {
    const radius = 190 * Math.sqrt(strength);
    for (const f of fish) {
      const dx = f.x - x,
        dy = f.y - y,
        distance = Math.hypot(dx, dy);
      if (distance > radius) continue;
      f.startleHeading = distance > 1 ? Math.atan2(dy, dx) : f.a + Math.PI * 0.65;
      f.startleUntil = time + 1.2 + (1 - distance / radius) * 1.2;
      f.nextPlan = 0;
      f.heading = f.startleHeading;
      f.mode = 'swim';
      f.modeTime = Math.max(f.modeTime, 2.4);
    }
  }
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (animationPaused) return;
      const x = e.clientX,
        y = e.clientY,
        pad = padAt(x, y);
      // Nothing reaches the water through a leaf or a frog.
      const frog = frogs.disturb(x, y, feed || !!pad, pad);
      if (frog) return play(frog.voice, touchVolume);
      if (pad) return play('leaf', touchVolume);
      const scale = pictureScale();
      const touched = water.plantAt(
        (x - w / 2) / scale + PICTURE.width / 2,
        (y - h / 2) / scale + PICTURE.height / 2,
      );
      if (touched) return play(touched === 'pad' ? 'leaf' : 'rustle', touchVolume);
      const shore = clearance(x, y).distance;
      if (shore < 20) return;
      if (shore < 75) {
        // Small enough to stay off the land. Koi do not come here, so there is no feeding either.
        ripples.push({ x, y, age: 0, strength: shore / 75 });
        play('ripple', touchVolume * 0.7);
        return;
      }
      const now = performance.now() / 1000;
      const gap = now - lastRippleClick;
      rippleCharge =
        gap < 0.8 ? Math.min(5, rippleCharge + 1) : Math.max(0, rippleCharge - gap * 2);
      lastRippleClick = now;
      const strength = 1 + rippleCharge * 0.3;
      ripples.push({ x, y, age: 0, strength });
      if (ripples.length > 50) ripples.shift();
      disturbKoi(x, y, strength);
      if (feed) play('feed', touchVolume);
      else play('ripple', touchVolume * Math.sqrt(strength));
      if (feed && food.length < 24)
        for (let i = 0; i < 4; i++)
          food.push({
            x: x + (Math.random() - 0.5) * 30,
            y: y + (Math.random() - 0.5) * 30,
            age: 0,
          });
    },
    { signal },
  );
  return {
    start() {
      if (!animationPaused) return;
      animationPaused = false;
      last = 0;
      stopFrames();
      scheduleFrame();
    },
    pause() {
      animationPaused = true;
      stopFrames();
    },
    setFeeding(on) {
      feed = on;
    },
    setTouchVolume(volume) {
      touchVolume = volume;
    },
    setSplashVolume(volume) {
      splashVolume = volume;
    },
    setFrogs(on) {
      // The first time they are simply there, as the page opens.
      frogs.show(on, frogsSet);
      frogsSet = true;
      if (!animationPaused) return;
      renderPond(0);
      passInPause();
    },
    destroy() {
      animationPaused = true;
      stopFrames();
      listeners.abort();
      water.destroy();
    },
    setMode(m) {
      if (m === animationMode) return;
      animationMode = m;
      quality = animationModes[m];
      stopFrames();
      resize();
      last = 0;
      if (animationPaused) renderPond(0);
      else scheduleFrame();
    },
    setBloom(v) {
      v = Math.round(v * 60) / 60;
      if (v === bloom) return;
      bloom = v;
      surfaceDirty = true;
      if (animationPaused) renderPond(0);
    },
    setKoi(n) {
      while (fish.length > n) fish.pop();
      while (fish.length < n) addKoi();
      if (animationPaused) renderPond(0);
    },
    welcomeKoi() {
      if (fish.length >= 30) return;
      const f = addKoi();
      ripples.push({ x: f.x, y: f.y, age: 0, strength: 1.8 });
      return f.variety;
    },
    ripple(x, y) {
      if (!reduce) ripples.push({ x, y, age: 0, strength: 1.6 });
    },
    get koi() {
      return fish.length;
    },
  };
}
