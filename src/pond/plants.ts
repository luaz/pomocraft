// The painted plants around the pond, moved by a light wind. The photo itself stays the background.
// Above it, a canvas shows only the parts with plants, on a fine grid whose points are pushed aside:
// not at all where a stem is rooted, most at its tip, and fading out in the water around it.

/** The size of pond.jpg. All places below are pixels in it. */
export const PICTURE = { width: 1672, height: 941 };

interface Stem {
  /** From the root to the tip. */
  path: number[][];
  /** How far its leaves reach to each side. */
  width: number;
  /** How far the wind moves its tip. */
  sway: number;
}

/** Traced against the picture, clockwise from the top left. */
const STEMS: Stem[] = [
  {
    path: [
      [0, 20],
      [70, 60],
    ],
    width: 30,
    sway: 2.5,
  },
  {
    path: [
      [0, 110],
      [45, 130],
    ],
    width: 20,
    sway: 2.5,
  },
  {
    path: [
      [165, 0],
      [215, 45],
    ],
    width: 14,
    sway: 3,
  },
  {
    path: [
      [260, 30],
      [290, 50],
      [345, 72],
      [400, 95],
      [435, 125],
    ],
    width: 22,
    sway: 8,
  },
  {
    path: [
      [262, 60],
      [275, 100],
      [300, 155],
      [333, 200],
    ],
    width: 22,
    sway: 8,
  },
  {
    path: [
      [370, 0],
      [395, 38],
      [430, 60],
      [465, 72],
    ],
    width: 14,
    sway: 7,
  },
  {
    path: [
      [5, 190],
      [10, 265],
    ],
    width: 20,
    sway: 4,
  },
  {
    path: [
      [30, 165],
      [50, 205],
      [100, 245],
      [145, 278],
      [180, 308],
    ],
    width: 20,
    sway: 8,
  },

  {
    path: [
      [1195, 10],
      [1180, 45],
    ],
    width: 10,
    sway: 4,
  },
  {
    path: [
      [1215, 0],
      [1233, 35],
    ],
    width: 16,
    sway: 4,
  },
  {
    path: [
      [1310, 20],
      [1297, 50],
      [1260, 75],
      [1238, 90],
    ],
    width: 16,
    sway: 7,
  },
  {
    path: [
      [1300, 30],
      [1310, 60],
      [1330, 92],
      [1370, 125],
    ],
    width: 18,
    sway: 7,
  },
  {
    path: [
      [1480, 130],
      [1430, 130],
    ],
    width: 18,
    sway: 3,
  },
  {
    path: [
      [1600, 5],
      [1550, 25],
      [1515, 50],
      [1495, 78],
    ],
    width: 22,
    sway: 6,
  },
  {
    path: [
      [1570, 20],
      [1560, 50],
      [1527, 88],
    ],
    width: 14,
    sway: 4,
  },
  {
    path: [
      [1610, -5],
      [1607, 40],
      [1606, 88],
    ],
    width: 20,
    sway: 6,
  },
  {
    path: [
      [1672, 65],
      [1640, 95],
      [1620, 130],
    ],
    width: 18,
    sway: 5,
  },
  {
    path: [
      [1570, 235],
      [1545, 265],
      [1530, 285],
      [1518, 312],
    ],
    width: 14,
    sway: 6,
  },

  {
    path: [
      [1672, 580],
      [1650, 600],
    ],
    width: 14,
    sway: 3,
  },
  {
    path: [
      [1660, 660],
      [1630, 605],
      [1590, 560],
      [1548, 535],
    ],
    width: 18,
    sway: 8,
  },
  {
    path: [
      [1650, 660],
      [1600, 648],
    ],
    width: 20,
    sway: 4,
  },
  {
    path: [
      [1668, 745],
      [1660, 700],
      [1658, 655],
    ],
    width: 16,
    sway: 5,
  },
  {
    path: [
      [1665, 740],
      [1630, 710],
      [1590, 685],
      [1553, 662],
    ],
    width: 22,
    sway: 8,
  },
  {
    path: [
      [1600, 725],
      [1535, 735],
    ],
    width: 18,
    sway: 4,
  },
  {
    path: [
      [1640, 755],
      [1600, 755],
      [1560, 770],
      [1518, 800],
    ],
    width: 20,
    sway: 6,
  },
  {
    path: [
      [1672, 790],
      [1610, 780],
    ],
    width: 20,
    sway: 2.5,
  },
  {
    path: [
      [1672, 890],
      [1625, 900],
    ],
    width: 25,
    sway: 3,
  },
  {
    path: [
      [1455, 870],
      [1450, 830],
      [1445, 790],
    ],
    width: 22,
    sway: 6,
  },
  {
    path: [
      [1455, 890],
      [1410, 870],
      [1390, 840],
      [1352, 825],
    ],
    width: 22,
    sway: 7,
  },
  {
    path: [
      [1440, 885],
      [1400, 860],
      [1345, 862],
    ],
    width: 18,
    sway: 6,
  },
  {
    path: [
      [1450, 900],
      [1400, 905],
    ],
    width: 20,
    sway: 4,
  },
  {
    path: [
      [1265, 941],
      [1265, 915],
      [1245, 897],
    ],
    width: 14,
    sway: 4,
  },
  {
    path: [
      [1262, 918],
      [1225, 928],
    ],
    width: 12,
    sway: 3,
  },

  {
    path: [
      [300, 940],
      [350, 925],
      [410, 913],
    ],
    width: 20,
    sway: 7,
  },
  {
    path: [
      [250, 935],
      [290, 885],
      [340, 870],
      [383, 878],
    ],
    width: 20,
    sway: 8,
  },
  {
    path: [
      [255, 895],
      [280, 865],
      [318, 842],
    ],
    width: 12,
    sway: 5,
  },
  {
    path: [
      [245, 905],
      [255, 845],
      [285, 815],
      [318, 808],
    ],
    width: 18,
    sway: 7,
  },
  {
    path: [
      [235, 905],
      [240, 850],
      [258, 778],
    ],
    width: 14,
    sway: 6,
  },
  {
    path: [
      [130, 780],
      [160, 750],
      [195, 710],
      [203, 698],
    ],
    width: 26,
    sway: 6,
  },
  {
    path: [
      [150, 770],
      [185, 775],
    ],
    width: 14,
    sway: 3,
  },
  {
    path: [
      [125, 655],
      [150, 615],
    ],
    width: 16,
    sway: 4,
  },
  {
    path: [
      [30, 770],
      [105, 760],
    ],
    width: 22,
    sway: 3,
  },
  {
    path: [
      [20, 790],
      [30, 705],
    ],
    width: 30,
    sway: 4,
  },
];

/** The painted lily pads, as x, y and radius. They float, so they drift as a whole. */
const PADS = [
  [55, 322, 50],
  [8, 338, 42],
  [27, 397, 16],
  [1168, 5, 22],
  [1550, 140, 52],
  [1592, 205, 50],
  [1637, 257, 30],
  [1523, 226, 18],
  [1507, 773, 46],
  [53, 600, 40],
  [10, 655, 40],
  [102, 700, 58],
  [8, 555, 14],
];

const PAD_DRIFT = 2.2;
/** Around a plant, the picture gives way over this distance. Less would fold it at the tips. */
const SOFT = 24;
const CELL = 10;
/** The most a plant moves, wind and touch together. */
const MAX_OFFSET = 12;

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

interface Plant {
  /** Where it is, for the wind that crosses the pond. */
  x: number;
  /** The way it bends. A pad has none. */
  bend?: [number, number];
  sway: number;
  pace: number;
  phase: number;
  /** After a touch it swings like a spring. */
  swing: number;
  speed: number;
  /** How much of a place belongs to it, 0 to 1, and how far along the stem that is. */
  at(x: number, y: number): { cover: number; along: number };
}

function stemPlant({ path, width, sway }: Stem, i: number): Plant {
  const lengths = path.slice(1).map(([x, y], n) => Math.hypot(x - path[n][0], y - path[n][1]));
  const total = lengths.reduce((a, b) => a + b);
  const root = path[0],
    tip = path[path.length - 1];
  const reach = Math.hypot(tip[0] - root[0], tip[1] - root[1]);
  // Across the stem, to the side the wind blows to.
  let bend: [number, number] = [-(tip[1] - root[1]) / reach, (tip[0] - root[0]) / reach];
  if (bend[0] < 0) bend = [-bend[0], -bend[1]];
  return {
    x: tip[0],
    bend,
    sway,
    pace: 1.1 + ((i * 0.37) % 0.6),
    phase: i * 2.4,
    swing: 0,
    speed: 0,
    at(x, y) {
      let nearest = Infinity,
        along = 0,
        before = 0;
      lengths.forEach((length, n) => {
        const [ax, ay] = path[n],
          dx = path[n + 1][0] - ax,
          dy = path[n + 1][1] - ay;
        const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / length ** 2));
        const distance = Math.hypot(x - ax - t * dx, y - ay - t * dy);
        if (distance < nearest) {
          nearest = distance;
          along = (before + t * length) / total;
        }
        before += length;
      });
      return { cover: smooth(1 - (nearest - width) / SOFT), along };
    },
  };
}

const padPlant = ([px, py, radius]: number[], i: number): Plant => ({
  x: px,
  sway: PAD_DRIFT,
  pace: 0.45 + ((i * 0.13) % 0.25),
  phase: i * 1.9,
  swing: 0,
  speed: 0,
  at: (x, y) => ({
    cover: smooth(1 - (Math.hypot(x - px, y - py) - radius) / SOFT),
    along: 1,
  }),
});

/** Gusts from left to right, 0.1 to 1. */
const wind = (time: number, x: number) =>
  0.55 + 0.3 * Math.sin(time * 0.37 - x * 0.0025) + 0.15 * Math.sin(time * 0.83 - x * 0.004 + 1.3);

/** The moving grid, without the drawing. `calm`: no wind, for people who asked for less motion. */
export function createSway(calm = false) {
  const plants = [...STEMS.map(stemPlant), ...PADS.map(padPlant)];
  const columns = Math.ceil(PICTURE.width / CELL),
    rows = Math.ceil(PICTURE.height / CELL);
  const place = (column: number, row: number) => [
    Math.min(PICTURE.width, column * CELL),
    Math.min(PICTURE.height, row * CELL),
  ];

  // Which plants move each point of the grid, and how much.
  const holds = Array.from({ length: (columns + 1) * (rows + 1) }, (_, i) => {
    const [x, y] = place(i % (columns + 1), Math.floor(i / (columns + 1)));
    const all = plants
      .map((plant) => ({ plant, ...plant.at(x, y) }))
      .filter(({ cover }) => cover > 0);
    // Where plants overlap they share the point.
    const share =
      1 /
      Math.max(
        1,
        all.reduce((sum, { cover }) => sum + cover, 0),
      );
    return all.map(({ plant, cover, along }) => ({
      plant,
      along,
      weight: cover * share * (plant.bend ? along ** 1.5 : 1),
      cover,
    }));
  });

  // Only the cells with plants, as two triangles each.
  const numbers = new Map<number, number>();
  const corner = (i: number) => {
    if (!numbers.has(i)) numbers.set(i, numbers.size);
    return numbers.get(i)!;
  };
  const triangles: number[] = [];
  for (let row = 0; row < rows; row++)
    for (let column = 0; column < columns; column++) {
      const a = row * (columns + 1) + column,
        b = a + 1,
        c = a + columns + 1,
        d = c + 1;
      if ([a, b, c, d].some((i) => holds[i].length))
        triangles.push(...[a, b, c, b, d, c].map(corner));
    }
  const used = [...numbers.keys()];
  /** Of each point: x, y, and how opaque it is, so that the edges blend into the background. */
  const points = new Float32Array(
    used.flatMap((i) => [
      ...place(i % (columns + 1), Math.floor(i / (columns + 1))),
      Math.min(1, 6 * Math.max(0, ...holds[i].map(({ cover }) => cover))),
    ]),
  );
  const moved = used.map((i) => holds[i]);
  /** Of each point: how far it is moved now, in x and y. */
  const offsets = new Float32Array(used.length * 2);
  let time = 0;

  function bendAll() {
    const gusts = new Map(plants.map((plant) => [plant, wind(time, plant.x)]));
    moved.forEach((hold, i) => {
      let dx = 0,
        dy = 0;
      for (const { plant, along, weight } of hold) {
        const { sway, phase, pace, bend } = plant;
        const angle = time * pace + phase;
        if (!bend) {
          const drift = calm ? 0 : sway;
          dx += weight * (drift * Math.sin(angle) + plant.swing * 0.5);
          dy += weight * (drift * 0.6 * Math.cos(angle * 0.8) + plant.swing * 0.3);
          continue;
        }
        const gust = gusts.get(plant)!;
        // The tip follows a little later than the stem.
        const blown = calm
          ? 0
          : sway * (0.5 * gust + (0.15 + 0.35 * gust) * Math.sin(angle - along * 0.9));
        const offset = Math.max(-MAX_OFFSET, Math.min(MAX_OFFSET, blown + plant.swing));
        dx += weight * offset * bend[0];
        dy += weight * offset * bend[1];
      }
      offsets[i * 2] = dx;
      offsets[i * 2 + 1] = dy;
    });
  }
  bendAll();

  return {
    points,
    offsets,
    triangles: new Uint16Array(triangles),
    update(dt: number) {
      time += dt;
      for (const plant of plants) {
        plant.speed += (-45 * plant.swing - 3.2 * plant.speed) * dt;
        plant.swing += plant.speed * dt;
      }
      bendAll();
    },
    /** Someone brushes against the plants here, which swing. Returns what was touched, if anything. */
    touch(x: number, y: number): 'plant' | 'pad' | undefined {
      let touched: 'plant' | 'pad' | undefined;
      for (const plant of plants) {
        const { cover } = plant.at(x, y);
        // Half way out of its soft edge, a click is beside the plant.
        if (cover < 0.85) continue;
        plant.speed = plant.bend ? 50 : 20;
        if (touched !== 'plant') touched = plant.bend ? 'plant' : 'pad';
      }
      return touched;
    },
  };
}

const VERTEX = `#version 300 es
in vec3 point;
in vec2 offset;
uniform vec2 size;
uniform vec2 scale;
out vec2 at;
out float opacity;
void main() {
  at = point.xy / size;
  opacity = point.z;
  vec2 centred = (point.xy + offset - size / 2.0) * scale;
  gl_Position = vec4(centred.x, -centred.y, 0, 1);
}`;
const FRAGMENT = `#version 300 es
precision mediump float;
in vec2 at;
in float opacity;
uniform sampler2D picture;
out vec4 color;
void main() {
  color = vec4(texture(picture, at).rgb * opacity, opacity);
}`;

/** Draws the plants on `canvas`. Without WebGL it stays empty, and the picture behind it still. */
export function createPlants(canvas: HTMLCanvasElement, pictureUrl: string, calm: boolean) {
  const sway = createSway(calm);
  const gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'low-power' });
  const picture = new Image();
  let ready = false,
    scale = [1, 1];

  function prepare() {
    if (!gl || !picture.naturalWidth) return;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);

    const attribute = (name: string, values: Float32Array, size: number, usage: number) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, values, usage);
      const location = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
    };
    attribute('point', sway.points, 3, gl.STATIC_DRAW);
    // The last one stays bound, for draw() to renew.
    attribute('offset', sway.offsets, 2, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, sway.triangles, gl.STATIC_DRAW);

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform2f(gl.getUniformLocation(program, 'size'), PICTURE.width, PICTURE.height);
    gl.uniform2fv(gl.getUniformLocation(program, 'scale'), scale);
    ready = true;
  }

  function draw() {
    if (!gl || !ready) return;
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, sway.offsets);
    gl.drawElements(gl.TRIANGLES, sway.triangles.length, gl.UNSIGNED_SHORT, 0);
  }

  const start = () => {
    prepare();
    draw();
  };
  const lost = (e: Event) => {
    // Lets the browser give it back later.
    e.preventDefault();
    ready = false;
  };
  if (gl) {
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', start);
    picture.addEventListener('load', start);
    picture.src = pictureUrl;
  }

  return {
    update: sway.update,
    touch: sway.touch,
    draw,
    /** `cover` is the size of the picture on the screen, compared to its own. */
    resize(width: number, height: number, cover: number, pixelRatio: number) {
      if (!gl) return;
      // Finer than the picture itself would show nothing more.
      const ratio = Math.min(devicePixelRatio || 1, Math.max(pixelRatio, 1 / cover));
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      gl.viewport(0, 0, canvas.width, canvas.height);
      scale = [(2 * cover) / width, (2 * cover) / height];
      const program = gl.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram | null;
      if (program) gl.uniform2fv(gl.getUniformLocation(program, 'scale'), scale);
    },
    destroy() {
      ready = false;
      picture.removeEventListener('load', start);
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', start);
    },
  };
}
