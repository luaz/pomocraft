// The painted pond, brought to life with WebGL: the water bends the light, the sun plays on it, and
// the plants of plants.ts sway. The same picture stays behind it as the background of the page.
import { createSway, PICTURE, smooth } from './plants';

/** The rocks and the shore, which stand still. In pixels of pond.jpg, from the top left. */
const LAND = [
  [
    [-50, -50],
    [160, -50],
    [205, 40],
    [232, 105],
    [228, 155],
    [190, 188],
    [130, 212],
    [70, 210],
    [40, 262],
    [-50, 265],
  ],
  [
    [225, -50],
    [425, -50],
    [410, 22],
    [370, 38],
    [305, 32],
    [240, 20],
  ],
  [
    [1235, -50],
    [1322, -50],
    [1318, 18],
    [1275, 22],
    [1245, 12],
  ],
  [
    [1322, -50],
    [1722, -50],
    [1722, 222],
    [1672, 212],
    [1635, 180],
    [1620, 130],
    [1600, 90],
    [1500, 108],
    [1440, 113],
    [1385, 104],
    [1345, 78],
    [1325, 48],
  ],
  [
    [-50, 710],
    [60, 745],
    [130, 775],
    [180, 795],
    [215, 845],
    [240, 890],
    [245, 991],
    [-50, 991],
  ],
  [
    [1250, 991],
    [1262, 928],
    [1300, 900],
    [1350, 886],
    [1400, 890],
    [1447, 898],
    [1455, 860],
    [1490, 822],
    [1550, 790],
    [1605, 760],
    [1612, 700],
    [1640, 652],
    [1722, 625],
    [1722, 991],
  ],
];
/** From a rock, the water comes to life over this distance. */
const SHORE = 26;

/** How far a place is from the land, in pixels. Zero on it. */
export function fromLand(x: number, y: number) {
  let nearest = Infinity;
  for (const shape of LAND) {
    let inside = false;
    shape.forEach(([bx, by], i) => {
      const [ax, ay] = shape[(i || shape.length) - 1];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
      const dx = bx - ax,
        dy = by - ay;
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
      nearest = Math.min(nearest, Math.hypot(x - ax - t * dx, y - ay - t * dy));
    });
    if (inside) return 0;
  }
  return nearest;
}

const VERTEX = `#version 300 es
in vec3 point;
in vec2 offset;
uniform vec2 size;
uniform vec2 scale;
out vec2 at;
out float water;
void main() {
  at = point.xy;
  water = point.z;
  vec2 centred = (point.xy + offset - size / 2.0) * scale;
  gl_Position = vec4(centred.x, -centred.y, 0, 1);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 at;
in float water;
uniform vec2 size;
uniform float time;
uniform sampler2D picture;
out vec4 color;

// The net of light that waves throw on the ground: thin bright lines that part and meet again.
// After "Tileable Water Caustic" by David Hoskins, itself after joltz0r.
float net(vec2 p, float t) {
  p = p * 0.02 - 250.0;
  vec2 i = p;
  float c = 1.0;
  for (int n = 1; n <= 4; n++) {
    float s = t * (1.0 - 3.5 / float(n));
    i = p + vec2(cos(s - i.x) + sin(s + i.y), sin(s - i.y) + cos(s + i.x));
    c += 1.0 / length(vec2(p.x / sin(i.x + s), p.y / cos(i.y + s)) * 0.005);
  }
  c = 1.17 - pow(c / 5.0, 1.4);
  return min(1.0, pow(abs(c), 8.0));
}

void main() {
  if (water <= 0.0) {
    color = vec4(texture(picture, at / size).rgb, 1);
    return;
  }
  // Slow swell with small waves on it, all bent by each other so that no pattern shows.
  vec2 p = at;
  vec2 swell = vec2(
    sin(p.y * 0.021 + time * 0.8 + 1.6 * sin(p.x * 0.011 + time * 0.31)),
    cos(p.x * 0.017 - time * 0.7 + 1.6 * sin(p.y * 0.014 - time * 0.37)));
  vec2 small = vec2(
    sin(p.y * 0.061 - time * 1.5 + swell.y * 1.8),
    cos(p.x * 0.053 + time * 1.3 + swell.x * 1.8));
  vec2 bend = swell * 2.2 + small * 0.9;
  vec3 ground = texture(picture, (p + bend * water) / size).rgb;

  // The light is strongest where the painted sun falls in, at the top, and follows the same waves.
  float sun = 1.0 - smoothstep(0.0, 900.0, distance(p * vec2(0.75, 1.0), vec2(740.0, -80.0)));
  float broad = net(p + bend * 3.0, time * 0.2);
  // Where the lines of smaller waves cross the broad ones, the water flashes back the sun.
  float fine = net(vec2(p.x * 1.5, p.y * 2.6) + bend * 5.0 + 400.0, time * 0.27);
  float light = broad * (0.4 + 0.6 * sun);
  float glint = smoothstep(0.12, 0.6, fine * (0.25 + broad)) * sun;
  vec3 lit = ground * (0.97 + light * 0.3) + vec3(1.0, 0.94, 0.76) * (light * 0.1 + glint * 0.28);
  color = vec4(mix(ground, lit, water), 1);
}`;

/** WebGL, unless the processor would have to do the work of a graphics card: that slows the koi down. */
function graphics(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'low-power' });
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  const name = info ? String(gl!.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
  return /swiftshader|llvmpipe|software|basic render/i.test(name) ? null : gl;
}

/** Draws on `canvas`. Without WebGL it stays empty, and the picture behind it still. */
export function createWater(canvas: HTMLCanvasElement, pictureUrl: string, calm: boolean) {
  const sway = createSway(calm);
  const gl = graphics(canvas);
  const picture = new Image();
  let time = 0,
    scale = [1, 1],
    program: WebGLProgram | undefined;

  const uniform = (name: string) => gl!.getUniformLocation(program!, name);

  function prepare() {
    if (!gl || !picture.naturalWidth) return;
    const made = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(made, shader);
    }
    gl.linkProgram(made);
    if (!gl.getProgramParameter(made, gl.LINK_STATUS)) return;
    program = made;
    gl.useProgram(program);

    const attribute = (name: string, values: Float32Array, size: number, usage: number) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, values, usage);
      const location = gl.getAttribLocation(made, name);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
    };
    const points = sway.points.flatMap(({ x, y, cover }) => [
      x,
      y,
      calm ? 0 : smooth(fromLand(x, y) / SHORE) * (1 - cover),
    ]);
    attribute('point', new Float32Array(points), 3, gl.STATIC_DRAW);
    // The last one stays bound, for draw() to renew its first part. The rest stays zero.
    attribute('offset', new Float32Array(sway.points.length * 2), 2, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, sway.triangles, gl.STATIC_DRAW);

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform2f(uniform('size'), PICTURE.width, PICTURE.height);
    gl.uniform2fv(uniform('scale'), scale);
  }

  function draw() {
    if (!gl || !program) return;
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(uniform('time'), time);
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
    program = undefined;
  };
  if (gl) {
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', start);
    picture.addEventListener('load', start);
    picture.src = pictureUrl;
  }

  return {
    update(dt: number) {
      time += dt;
      sway.update(dt);
    },
    plantAt: sway.plantAt,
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
      if (program) gl.uniform2fv(uniform('scale'), scale);
    },
    destroy() {
      program = undefined;
      picture.removeEventListener('load', start);
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', start);
    },
  };
}
