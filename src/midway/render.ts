import { canvasFont, theme } from '../carnival';
import bannerUrl from './aidevcon-banner.png';
import { palette } from './palette';
import {
  CART_KINDS,
  toScreen,
  type BoothSlot,
  type MidwayMap,
  type Point,
  type Prop,
  type Rect,
  type Walker,
} from './world';

/**
 * Flat, isometric vector drawing for the midway, in world pixels. The caller
 * sets up the canvas transform for the camera and zoom.
 */

type Ctx = CanvasRenderingContext2D;
type Pt = readonly [number, number];

/** A tile position, `z` pixels above the ground, in world pixels. */
function at(x: number, y: number, z = 0): Pt {
  const s = toScreen(x, y);
  return [s.x, s.y - z];
}

/** Screen size of a one-tile radius circle lying on the ground. */
const ISO_RX = 16 * Math.SQRT2;
const ISO_RY = 8 * Math.SQRT2;

function poly(ctx: Ctx, points: readonly Pt[], color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fill();
}

function oval(ctx: Ctx, x: number, y: number, rx: number, ry: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function stroke(ctx: Ctx, points: readonly Pt[], color: string, width: number) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.stroke();
}

const lerp = (a: number, b: number, s: number) => a + (b - a) * s;

/** A tile-aligned box, `z` pixels off the ground and `h` pixels tall. */
function box(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  d: number,
  z: number,
  h: number,
  top: string,
  left: string,
  right: string,
) {
  if (h > 0) {
    poly(
      ctx,
      [at(x, y + d, z), at(x + w, y + d, z), at(x + w, y + d, z + h), at(x, y + d, z + h)],
      left,
    );
    poly(
      ctx,
      [at(x + w, y + d, z), at(x + w, y, z), at(x + w, y, z + h), at(x + w, y + d, z + h)],
      right,
    );
  }
  poly(
    ctx,
    [at(x, y, z + h), at(x + w, y, z + h), at(x + w, y + d, z + h), at(x, y + d, z + h)],
    top,
  );
}

/** A vertical wall from one ground point to another, in alternating colour strips. */
function stripedWall(
  ctx: Ctx,
  a: Point,
  b: Point,
  z: number,
  h: number,
  strips: number,
  colors: readonly string[],
) {
  for (let i = 0; i < strips; i++) {
    const s0 = i / strips;
    const s1 = (i + 1) / strips;
    const x0 = lerp(a.x, b.x, s0);
    const y0 = lerp(a.y, b.y, s0);
    const x1 = lerp(a.x, b.x, s1);
    const y1 = lerp(a.y, b.y, s1);
    poly(
      ctx,
      [at(x0, y0, z), at(x1, y1, z), at(x1, y1, z + h), at(x0, y0, z + h)],
      colors[i % colors.length],
    );
  }
}

/** A scalloped trim hanging from an edge. */
function scallops(
  ctx: Ctx,
  a: Point,
  b: Point,
  z: number,
  count: number,
  depth: number,
  colors: readonly string[],
) {
  for (let i = 0; i < count; i++) {
    const p0 = at(lerp(a.x, b.x, i / count), lerp(a.y, b.y, i / count), z);
    const p1 = at(lerp(a.x, b.x, (i + 1) / count), lerp(a.y, b.y, (i + 1) / count), z);
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.quadraticCurveTo((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2 + depth * 2, p1[0], p1[1]);
    ctx.closePath();
    ctx.fill();
  }
}

/** House pennants, swallow-tailed, each with a small sigil mark, hanging along a line of screen points. */
function flags(ctx: Ctx, points: readonly Pt[], t: number, size = 5, phase = 0) {
  let n = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const flutter = Math.sin(t * 4 + i * 0.9 + phase) * 1.2;
    const k = n++ % palette.pennants.length;
    const color = palette.pennants[k];
    const tip = size * 1.8;
    const mx = (x0 + x1) / 2 + flutter;
    const my = (y0 + y1) / 2 + tip;
    poly(
      ctx,
      [
        [x0, y0],
        [x1, y1],
        [x1 - (x1 - x0) * 0.1 + flutter, y1 + tip],
        [mx, my - size * 0.6],
        [x0 + (x1 - x0) * 0.1 + flutter, y0 + tip],
      ],
      color,
    );
    // The sigil: a white mark on dark cloth, a dark mark on light.
    oval(
      ctx,
      (x0 + x1) / 2 + flutter * 0.5,
      (y0 + y1) / 2 + size * 0.7,
      size * 0.3,
      size * 0.3,
      k === 1 ? palette.stark : palette.white,
    );
  }
}

/** A banner on a spear: a long house banner with a swallow tail. */
function flag(ctx: Ctx, x: number, y: number, t: number, color: string, size = 1) {
  stroke(
    ctx,
    [
      [x, y],
      [x, y - 16 * size],
    ],
    palette.iron,
    1.2,
  );
  poly(
    ctx,
    [
      [x - 1.5 * size, y - 16 * size],
      [x + 1.5 * size, y - 16 * size],
      [x, y - 19 * size],
    ],
    palette.metal,
  );
  const wave = Math.sin(t * 5 + x * 0.1) * 1.5 * size;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - 15 * size);
  ctx.quadraticCurveTo(x + 6 * size, y - 16 * size + wave, x + 12 * size, y - 15 * size);
  ctx.lineTo(x + 9 * size, y - 11 * size + wave * 0.5);
  ctx.lineTo(x + 12 * size, y - 6 * size);
  ctx.quadraticCurveTo(x + 6 * size, y - 8 * size + wave, x, y - 7 * size);
  ctx.closePath();
  ctx.fill();
  oval(ctx, x + 5 * size, y - 11 * size + wave * 0.6, 1.6 * size, 1.6 * size, palette.white);
}

/** A flame, flickering with `t`, standing on (x, y). */
function flame(ctx: Ctx, x: number, y: number, size: number, t: number, seed = 0) {
  const flick = Math.sin(t * 11 + seed) * 0.15 + Math.sin(t * 17 + seed * 2) * 0.1;
  const h = size * (1.6 + flick);
  const sway = Math.sin(t * 7 + seed) * size * 0.2;
  poly(
    ctx,
    [
      [x - size * 0.6, y],
      [x + size * 0.6, y],
      [x + size * 0.3, y - h * 0.5],
      [x + sway, y - h],
      [x - size * 0.4, y - h * 0.45],
    ],
    palette.ember,
  );
  poly(
    ctx,
    [
      [x - size * 0.35, y],
      [x + size * 0.35, y],
      [x + size * 0.15, y - h * 0.45],
      [x + sway * 0.7, y - h * 0.75],
      [x - size * 0.25, y - h * 0.4],
    ],
    palette.fire,
  );
  oval(ctx, x, y - size * 0.25, size * 0.18, size * 0.25, palette.gold);
}

/** A direwolf's head, flat, facing `dir`, in screen pixels. */
function wolfHead(ctx: Ctx, x: number, y: number, size: number, color: string, dir = 1) {
  oval(ctx, x, y, size, size * 0.8, color);
  poly(
    ctx,
    [
      [x - size * 0.8, y - size * 0.3],
      [x - size * 0.5, y - size * 1.4],
      [x - size * 0.1, y - size * 0.6],
    ],
    color,
  );
  poly(
    ctx,
    [
      [x + size * 0.1, y - size * 0.6],
      [x + size * 0.5, y - size * 1.4],
      [x + size * 0.8, y - size * 0.3],
    ],
    color,
  );
  poly(
    ctx,
    [
      [x + dir * size * 0.4, y - size * 0.3],
      [x + dir * size * 1.6, y + size * 0.2],
      [x + dir * size * 0.4, y + size * 0.6],
    ],
    color,
  );
}

/** A small, flat dragon in flight, facing `dir`, its wings beating with `t`. */
function dragon(ctx: Ctx, x: number, y: number, size: number, dir: number, t: number) {
  const beat = Math.sin(t * 9) * size * 0.9;
  // The far wing, then the body, then the near wing.
  poly(
    ctx,
    [
      [x - dir * size * 0.2, y - size * 0.2],
      [x - dir * size * 0.6, y - size * 1.2 - beat],
      [x + dir * size * 0.6, y - size * 0.3],
    ],
    palette.dragonShade,
  );
  poly(
    ctx,
    [
      [x - dir * size * 1.9, y + size * 0.2],
      [x - dir * size * 0.6, y - size * 0.15],
      [x + dir * size * 0.5, y - size * 0.25],
      [x + dir * size * 1.1, y - size * 0.6],
      [x + dir * size * 1.6, y - size * 0.45],
      [x + dir * size * 1.1, y + size * 0.15],
      [x - dir * size * 0.5, y + size * 0.3],
    ],
    palette.dragon,
  );
  poly(
    ctx,
    [
      [x - dir * size * 1.9, y + size * 0.2],
      [x - dir * size * 2.3, y - size * 0.05],
      [x - dir * size * 2.2, y + size * 0.45],
    ],
    palette.dragon,
  );
  poly(
    ctx,
    [
      [x - dir * size * 0.4, y - size * 0.1],
      [x + dir * size * 0.1, y - size * 1.5 + beat],
      [x + dir * size * 0.5, y - size * 0.2],
    ],
    palette.ember,
  );
  oval(ctx, x + dir * size * 1.2, y - size * 0.45, size * 0.1, size * 0.1, palette.gold);
}

/**
 * Draws on a vertical plane facing down-left (parallel to the x axis), so
 * signs and wheels sit in the scene. Local x runs along the plane, local y down.
 */
function onPlane(ctx: Ctx, origin: Pt, paint: () => void) {
  ctx.save();
  ctx.transform(0.894, 0.447, 0, 1, origin[0], origin[1]);
  paint();
  ctx.restore();
}

/** A wooden sign with text, in plane-local coordinates centred on (0, 0). */
function signBoard(
  ctx: Ctx,
  text: string,
  width: number,
  height: number,
  colors: { board: string; edge: string; text: string },
  glow = false,
) {
  ctx.fillStyle = colors.edge;
  ctx.beginPath();
  ctx.roundRect(-width / 2 - 2, -height / 2 - 2, width + 4, height + 4, 4);
  ctx.fill();
  ctx.fillStyle = colors.board;
  ctx.beginPath();
  ctx.roundRect(-width / 2, -height / 2, width, height, 3);
  ctx.fill();
  if (glow) {
    ctx.strokeStyle = palette.gold;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.font = canvasFont('small', 'bold');
  const fit = Math.min(
    (height * 0.62) / theme.font.small,
    (width - 8) / ctx.measureText(text).width,
  );
  ctx.save();
  ctx.scale(fit, fit);
  ctx.fillStyle = colors.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 1);
  ctx.restore();
}

// ── Ground ────────────────────────────────────────────────────────────────

/** The world-pixel height of the horizon; the field runs off to it. */
export const HORIZON = -24;

function hash(x: number, y: number, salt = 0): number {
  let h = (x * 374761393 + y * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function rectPoints(r: Rect, lift = 0): Pt[] {
  return [
    at(r.x, r.y, lift),
    at(r.x + r.w, r.y, lift),
    at(r.x + r.w, r.y + r.h, lift),
    at(r.x, r.y + r.h, lift),
  ];
}

/** The world-pixel box the pre-drawn ground layer covers. */
export function groundBounds(map: MidwayMap): Box {
  return {
    left: -map.height * 16 - 64,
    right: map.width * 16 + 64,
    top: -64,
    bottom: (map.width + map.height) * 8 + 4,
  };
}

/** How far apart the far mountains stand, in world pixels. */
const MOUNTAIN_SPACING = 56;

/**
 * The snowfield round the midway, filling the view from the horizon down,
 * with snow-capped mountains standing along the horizon.
 */
export function drawField(ctx: Ctx, view: Box) {
  const first = Math.floor(view.left / MOUNTAIN_SPACING) - 1;
  const last = Math.ceil(view.right / MOUNTAIN_SPACING) + 1;
  for (let i = first; i <= last; i++) {
    const peak = i * MOUNTAIN_SPACING + hash(i, 7) * 20;
    const height = 16 + hash(i, 8) * 30;
    const half = height * 1.5;
    poly(
      ctx,
      [
        [peak - half, HORIZON + 1],
        [peak, HORIZON - height],
        [peak + half, HORIZON + 1],
      ],
      i % 2 ? palette.mountain : palette.mountainShade,
    );
    poly(
      ctx,
      [
        [peak - height * 0.45, HORIZON - height * 0.7],
        [peak, HORIZON - height],
        [peak + height * 0.45, HORIZON - height * 0.7],
        [peak + height * 0.15, HORIZON - height * 0.62],
        [peak - height * 0.1, HORIZON - height * 0.74],
      ],
      palette.snowLight,
    );
  }
  ctx.fillStyle = palette.haze;
  ctx.fillRect(view.left, HORIZON, view.right - view.left, 6);
  ctx.fillStyle = palette.snow;
  ctx.fillRect(view.left, HORIZON + 6, view.right - view.left, Math.max(0, view.bottom - HORIZON));
}

/**
 * The most pixels the ground layer may use. Safari refuses canvases over
 * 16,777,216 pixels, and a long midway on a sharp screen would pass that.
 */
const MAX_GROUND_PIXELS = 16_000_000;

export interface GroundLayer {
  canvas: HTMLCanvasElement;
  /** Device pixels per world pixel the layer was drawn at. */
  scale: number;
}

/**
 * Draws the parts of the ground that never change (the snow, paths, trees
 * and the hedge's back two sides) once, onto an off-screen canvas covering
 * groundBounds(map). It uses `scale` device pixels per world pixel, or less
 * when that would make the canvas too big, so its size stays bounded however
 * long the midway grows.
 */
export function drawGroundLayer(map: MidwayMap, wanted: number): GroundLayer {
  const bounds = groundBounds(map);
  const area = (bounds.right - bounds.left) * (bounds.bottom - bounds.top);
  const scale = Math.min(wanted, Math.sqrt(MAX_GROUND_PIXELS / area));
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil((bounds.right - bounds.left) * scale);
  canvas.height = Math.ceil((bounds.bottom - bounds.top) * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(scale, 0, 0, scale, -bounds.left * scale, -bounds.top * scale);

  // Fresh snow inside the hedge, banked a little above the trampled paths.
  poly(ctx, rectPoints({ x: 0, y: 0, w: map.width, h: map.height }), palette.snowLight);
  for (const path of map.paths) poly(ctx, rectPoints(path, 3), palette.snowEdge);
  for (const path of map.paths) poly(ctx, rectPoints(path), palette.path);

  // Drifts on the fresh snow, and footprints on the paths.
  ctx.strokeStyle = palette.snowShade;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = 1; y < map.height - 1; y++) {
    for (let x = 1; x < map.width - 1; x++) {
      if (map.ground[y * map.width + x] !== 'grass' || hash(x, y) > 0.5) continue;
      const [px, py] = at(x + hash(x, y, 1), y + hash(x, y, 2));
      ctx.moveTo(px - 4, py);
      ctx.quadraticCurveTo(px, py - 3, px + 4, py);
    }
  }
  ctx.stroke();
  ctx.fillStyle = palette.pathShade;
  ctx.beginPath();
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (map.ground[y * map.width + x] === 'grass' || hash(x, y, 3) > 0.6) continue;
      const [px, py] = at(x + hash(x, y, 4), y + hash(x, y, 5));
      ctx.moveTo(px + 1.2, py);
      ctx.ellipse(px, py, 1.2, 0.7, 0, 0, Math.PI * 2);
      ctx.moveTo(px + 4.2, py + 1.5);
      ctx.ellipse(px + 3, py + 1.5, 1.2, 0.7, 0, 0, Math.PI * 2);
    }
  }
  ctx.fill();

  // Snowy pines out in the field behind the midway, and the odd weirwood.
  for (let i = 0; i < map.width; i += 2) {
    const { x, y } = backRowTree(i);
    if (i % 8 === 4) weirwood(ctx, x, y);
    else tree(ctx, x, y);
  }
  for (let i = 2; i < map.height; i += 2) {
    const x = -1.4 - hash(1, i);
    const y = i + 0.5 + hash(2, i) * 0.6;
    if (i % 10 === 6) weirwood(ctx, x, y);
    else tree(ctx, x, y);
  }

  hedge(ctx, { x: 0, y: 0, w: map.width, h: 1 });
  hedge(ctx, { x: 0, y: 0, w: 1, h: map.height });
  return { canvas, scale };
}

/** Where the `i`th tree in the row behind the midway stands. */
function backRowTree(i: number): Point {
  return { x: i + 0.5 + hash(i, 1) * 0.6, y: -1.4 - hash(i, 2) };
}

/** The first weirwood behind the midway, where the three-eyed raven perches. */
const RAVEN_TREE = backRowTree(4);

/** The screen box the raven is drawn in. */
export function ravenBounds(): Box {
  const [px, py] = at(RAVEN_TREE.x, RAVEN_TREE.y);
  return { left: px - 10, right: px + 14, top: py - 58, bottom: py - 40 };
}

/** A raven on the weirwood's canopy, whose third eye opens for a moment now and then. */
export function drawRaven(ctx: Ctx, t: number) {
  const [px, py] = at(RAVEN_TREE.x, RAVEN_TREE.y);
  const x = px + 2;
  const y = py - 47;
  const color = palette.ravens[0];
  poly(
    ctx,
    [
      [x - 2, y],
      [x - 7, y + 2.5],
      [x - 6, y - 0.5],
    ],
    color,
  );
  oval(ctx, x, y, 4, 2.6, color);
  oval(ctx, x + 3.4, y - 3, 2.4, 2.2, color);
  poly(
    ctx,
    [
      [x + 5.4, y - 3.6],
      [x + 8.2, y - 2.6],
      [x + 5.4, y - 2],
    ],
    palette.iron,
  );
  oval(ctx, x + 4.2, y - 3.2, 0.5, 0.5, palette.ink);
  stroke(
    ctx,
    [
      [x - 1, y + 2.4],
      [x - 1, y + 4],
    ],
    palette.iron,
    0.6,
  );
  // The third eye, on its brow: open for a moment every five seconds or so.
  const open = t % 5.3 < 0.7;
  if (open) {
    oval(ctx, x + 3.4, y - 4.6, 1.6, 1.4, palette.glow);
    oval(ctx, x + 3.4, y - 4.6, 0.8, 0.8, palette.gold);
  } else {
    stroke(
      ctx,
      [
        [x + 2.8, y - 4.6],
        [x + 4, y - 4.6],
      ],
      palette.iron,
      0.5,
    );
  }
}

/** A snowy pine: three tiers of branches, each with snow on top. */
function tree(ctx: Ctx, x: number, y: number) {
  const [px, py] = at(x, y);
  oval(ctx, px + 4, py + 1, 12, 5, palette.shadow);
  poly(
    ctx,
    [
      [px - 1.5, py],
      [px + 1.5, py],
      [px + 1.5, py - 8],
      [px - 1.5, py - 8],
    ],
    palette.woodDark,
  );
  for (let tier = 0; tier < 3; tier++) {
    const base = py - 6 - tier * 8;
    const half = 11 - tier * 3;
    const top = base - 13 + tier;
    poly(
      ctx,
      [
        [px - half, base],
        [px + half, base],
        [px, top],
      ],
      palette.pine,
    );
    poly(
      ctx,
      [
        [px, base],
        [px + half, base],
        [px, top],
      ],
      palette.pineDark,
    );
    poly(
      ctx,
      [
        [px - half * 0.45, top + 6],
        [px, top],
        [px + half * 0.45, top + 6],
        [px, top + 4],
      ],
      palette.snowLight,
    );
  }
}

/** A weirwood: a bone-white trunk with a carved face, under a blood-red canopy. */
function weirwood(ctx: Ctx, x: number, y: number) {
  const [px, py] = at(x, y);
  oval(ctx, px + 5, py + 1, 16, 6, palette.shadow);
  poly(
    ctx,
    [
      [px - 4, py],
      [px + 4, py],
      [px + 3, py - 22],
      [px + 9, py - 30],
      [px + 2, py - 26],
      [px, py - 34],
      [px - 2, py - 26],
      [px - 9, py - 31],
      [px - 3, py - 22],
    ],
    palette.bone,
  );
  poly(
    ctx,
    [
      [px + 1, py],
      [px + 4, py],
      [px + 3, py - 22],
      [px + 1, py - 24],
    ],
    palette.boneShade,
  );
  // The carved face, weeping red sap.
  stroke(
    ctx,
    [
      [px - 2.5, py - 15],
      [px - 0.8, py - 14.5],
    ],
    palette.leafDark,
    1,
  );
  stroke(
    ctx,
    [
      [px + 0.8, py - 14.5],
      [px + 2.5, py - 15],
    ],
    palette.leafDark,
    1,
  );
  stroke(
    ctx,
    [
      [px - 1.6, py - 10],
      [px, py - 11],
      [px + 1.6, py - 10],
    ],
    palette.leafDark,
    1,
  );
  stroke(
    ctx,
    [
      [px - 1.7, py - 14.5],
      [px - 1.7, py - 12],
    ],
    palette.leaf,
    0.8,
  );
  oval(ctx, px - 8, py - 32, 10, 7, palette.leafDark);
  oval(ctx, px + 8, py - 33, 10, 7, palette.leafDark);
  oval(ctx, px, py - 38, 13, 9, palette.leaf);
  oval(ctx, px - 5, py - 41, 6, 4, palette.leafLight);
  oval(ctx, px + 3, py - 44, 7, 3, palette.snowLight);
}

/** A row of snowy pines, clipped into a hedge. */
function hedge(ctx: Ctx, area: Rect) {
  box(
    ctx,
    area.x + 0.15,
    area.y + 0.15,
    area.w - 0.3,
    area.h - 0.3,
    0,
    9,
    palette.pineLight,
    palette.pine,
    palette.pineDark,
  );
  box(
    ctx,
    area.x + 0.1,
    area.y + 0.1,
    area.w - 0.2,
    area.h - 0.2,
    9,
    2.5,
    palette.snowLight,
    palette.snow,
    palette.snowShade,
  );
}

/** The hedge's front two sides, which can stand in front of anything. */
export function drawFrontHedge(ctx: Ctx, map: MidwayMap) {
  const h = map.height - 1;
  hedge(ctx, { x: map.width - 1, y: 1, w: 1, h: map.height - 1 });
  hedge(ctx, { x: 1, y: h, w: map.avenueX - 1, h: 1 });
  hedge(ctx, { x: map.avenueX + 2, y: h, w: map.width - map.avenueX - 3, h: 1 });
}

// ── Round things: tents, the big top, the carousel ────────────────────────

interface Stripes {
  a: string;
  aShade: string;
  b: string;
  bShade: string;
}

/** House colours for war camp tents. */
const STARK: Stripes = {
  a: palette.stark,
  aShade: palette.starkShade,
  b: palette.white,
  bShade: palette.whiteShade,
};
const TARGARYEN: Stripes = {
  a: palette.dragon,
  aShade: palette.dragonShade,
  b: palette.black,
  bShade: palette.blackShade,
};
const WATCH: Stripes = {
  a: palette.black,
  aShade: palette.blackShade,
  b: palette.stark,
  bShade: palette.starkShade,
};
const STONE: Stripes = {
  a: palette.stone,
  aShade: palette.stoneShade,
  b: palette.stoneLight,
  bShade: palette.stone,
};
const TENT_COLORS = [STARK, TARGARYEN, WATCH, STARK] as const;

function rimPoint(c: Pt, r: number, angle: number, z: number): Pt {
  return [c[0] + Math.cos(angle) * r * ISO_RX, c[1] + Math.sin(angle) * r * ISO_RY - z];
}

/** The front half of a striped cylinder. */
function cylinder(ctx: Ctx, c: Pt, r: number, z: number, h: number, colors: Stripes, count = 16) {
  for (let k = 0; k < count; k++) {
    const a0 = Math.max(0, (k / count) * Math.PI * 2);
    const a1 = Math.min(Math.PI, ((k + 1) / count) * Math.PI * 2);
    if (a1 <= a0) continue;
    const points: Pt[] = [];
    for (let i = 0; i <= 4; i++) points.push(rimPoint(c, r, lerp(a0, a1, i / 4), z));
    for (let i = 4; i >= 0; i--) points.push(rimPoint(c, r, lerp(a0, a1, i / 4), z + h));
    const shade = (a0 + a1) / 2 < Math.PI * 0.35;
    poly(
      ctx,
      points,
      k % 2 === 0 ? (shade ? colors.aShade : colors.a) : shade ? colors.bShade : colors.b,
    );
  }
}

/** A striped, slightly domed cone roof. `turn` spins the stripes. */
function dome(
  ctx: Ctx,
  c: Pt,
  r: number,
  z: number,
  h: number,
  colors: Stripes,
  turn = 0,
  count = 16,
) {
  const apex: Pt = [c[0], c[1] - z - h];
  const wedges = Array.from({ length: count }, (_, k) => {
    const a0 = turn + (k / count) * Math.PI * 2;
    const a1 = turn + ((k + 1) / count) * Math.PI * 2;
    return { k, a0, a1, mid: (a0 + a1) / 2 };
  }).sort((p, q) => Math.sin(p.mid) - Math.sin(q.mid));
  for (const { k, a0, a1, mid } of wedges) {
    const control = (angle: number) => rimPoint(c, r * 0.92, angle, z + h * 0.6);
    const start = rimPoint(c, r, a0, z);
    const end = rimPoint(c, r, a1, z);
    const c0 = control(a0);
    const c1 = control(a1);
    ctx.beginPath();
    ctx.moveTo(apex[0], apex[1]);
    ctx.quadraticCurveTo(c0[0], c0[1], start[0], start[1]);
    for (let i = 1; i <= 3; i++) {
      const p = rimPoint(c, r, lerp(a0, a1, i / 3), z);
      ctx.lineTo(p[0], p[1]);
    }
    ctx.lineTo(end[0], end[1]);
    ctx.quadraticCurveTo(c1[0], c1[1], apex[0], apex[1]);
    const shade = Math.cos(mid) > 0.45;
    ctx.fillStyle =
      k % 2 === 0 ? (shade ? colors.aShade : colors.a) : shade ? colors.bShade : colors.b;
    ctx.fill();
  }
}

/** A cap of snow on the top of a cone roof. */
function snowCap(ctx: Ctx, c: Pt, r: number, z: number, h: number, share = 0.35) {
  const apex: Pt = [c[0], c[1] - z - h];
  const points: Pt[] = [apex];
  for (let i = 0; i <= 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    const drip = i % 2 ? 0.08 : 0;
    points.push(rimPoint(c, r * (share + drip), angle, z + h * (1 - share - drip)));
  }
  poly(ctx, points, palette.snowLight);
}

/** Scallops round the front of a circle. */
function scallopRing(
  ctx: Ctx,
  c: Pt,
  r: number,
  z: number,
  count: number,
  depth: number,
  colors: readonly string[],
) {
  for (let k = 0; k < count; k++) {
    const a0 = (k / count) * Math.PI;
    const a1 = ((k + 1) / count) * Math.PI;
    const p0 = rimPoint(c, r, a0, z);
    const p1 = rimPoint(c, r, a1, z);
    const m = rimPoint(c, r * 1.02, (a0 + a1) / 2, z - depth * 2);
    ctx.fillStyle = colors[k % colors.length];
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.quadraticCurveTo(m[0], m[1], p1[0], p1[1]);
    ctx.closePath();
    ctx.fill();
  }
}

function ringFlags(ctx: Ctx, c: Pt, r: number, z: number, t: number, count = 14) {
  const points: Pt[] = [];
  for (let i = 0; i <= count; i++) {
    const angle = 0.08 + (i / count) * (Math.PI - 0.16);
    points.push(rimPoint(c, r, angle, z));
  }
  flags(ctx, points, t, 3.5);
}

/** An iron finial with a steel point, on top of a pole or a roof. */
function knob(ctx: Ctx, x: number, y: number) {
  oval(ctx, x, y, 2.6, 2.6, palette.iron);
  poly(
    ctx,
    [
      [x - 1.4, y - 1.5],
      [x + 1.4, y - 1.5],
      [x, y - 6],
    ],
    palette.metal,
  );
}

/** A war camp tent: house-coloured walls, a fur-trimmed roof capped with snow. */
function roundTent(
  ctx: Ctx,
  cx: number,
  cy: number,
  r: number,
  wall: number,
  roof: number,
  colors: Stripes,
  t: number,
  flagColor: string = palette.stark,
) {
  const c = at(cx, cy);
  oval(ctx, c[0] + 8, c[1] + 4, r * ISO_RX * 1.15, r * ISO_RY * 1.15, palette.shadow);
  cylinder(ctx, c, r, 0, wall, colors, 10);
  // The door, its hide flaps tied back.
  const door: Pt[] = [];
  for (let i = 0; i <= 6; i++)
    door.push(rimPoint(c, r, lerp(Math.PI / 2 - 0.24, Math.PI / 2 + 0.24, i / 6), 0));
  const top = rimPoint(c, r, Math.PI / 2, wall * 0.85);
  poly(
    ctx,
    [...door, [door[6][0], top[1] + 6], [top[0], top[1]], [door[0][0], top[1] + 6]],
    palette.opening,
  );
  stroke(ctx, [door[0], [door[0][0] + 2, top[1] + 8], [top[0], top[1]]], palette.fur, 2.4);
  stroke(ctx, [door[6], [door[6][0] - 2, top[1] + 8], [top[0], top[1]]], palette.fur, 2.4);
  // The house sigil, a direwolf, on the wall beside the door.
  const sigil = rimPoint(c, r, Math.PI * 0.22, wall * 0.55);
  oval(ctx, sigil[0], sigil[1], 6, 6, colors.b);
  wolfHead(ctx, sigil[0], sigil[1] + 1, 2.6, colors.a);

  scallopRing(ctx, c, r * 1.02, wall, 10, 3, [palette.fur, palette.furShade]);
  dome(ctx, c, r * 1.12, wall, roof, colors, 0, 10);
  snowCap(ctx, c, r * 1.12, wall, roof);
  scallopRing(ctx, c, r * 1.12, wall, 12, 4, [palette.fur, palette.furShade]);
  ringFlags(ctx, c, r * 1.05, wall + 2, t);
  const apex = c[1] - wall - roof;
  knob(ctx, c[0], apex);
  flag(ctx, c[0], apex - 2, t, flagColor);
}

/** A battlemented top: merlons along the two front edges of a box. */
function battlements(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  d: number,
  z: number,
  count: number,
) {
  const size = Math.min(w, d) / (count * 2);
  for (let i = 0; i < count; i++) {
    const s = (i * 2 + 0.5) / (count * 2);
    box(
      ctx,
      x + w - size,
      y + d * s,
      size,
      size,
      z,
      6,
      palette.snow,
      palette.stone,
      palette.stoneShade,
    );
  }
  for (let i = 0; i < count; i++) {
    const s = (i * 2 + 0.5) / (count * 2);
    box(
      ctx,
      x + w * s,
      y + d - size,
      size,
      size,
      z,
      6,
      palette.snow,
      palette.stone,
      palette.stoneShade,
    );
  }
}

/** The Great Keep of Winterfell: grey stone, battlements, a round tower and Stark banners. */
function bigTop(ctx: Ctx, prop: Prop, t: number) {
  const x = prop.x + 0.35;
  const y = prop.y + 0.35;
  const w = prop.w - 0.7;
  const d = prop.h - 0.7;
  const wall = 52;
  poly(ctx, rectPoints({ x: x + 0.4, y: y + 0.4, w, h: d }), palette.shadow);

  // The round tower at the back, with a snowy cone roof.
  const tower = at(x + 0.7, y + 0.7);
  cylinder(ctx, tower, 0.65, 0, 74, STONE, 12);
  dome(ctx, tower, 0.75, 74, 20, { ...STONE, a: palette.stoneShade, b: palette.stone }, 0, 10);
  snowCap(ctx, tower, 0.75, 74, 20, 0.5);
  flag(ctx, tower[0], tower[1] - 94, t, palette.stark, 1.2);

  // The keep, its stone courses, and snow on the battlements.
  box(ctx, x, y, w, d, 0, wall, palette.snow, palette.stone, palette.stoneShade);
  for (let z = 8; z < wall; z += 9) {
    stroke(ctx, [at(x, y + d, z), at(x + w, y + d, z)], palette.stoneShade, 0.8);
    stroke(ctx, [at(x + w, y + d, z), at(x + w, y, z)], palette.iron, 0.8);
  }
  battlements(ctx, x, y, w, d, wall, 5);

  // The gate, with a torch either side.
  const gate = [
    at(x + w, y + d * 0.62, 0),
    at(x + w, y + d * 0.38, 0),
    at(x + w, y + d * 0.38, 18),
    at(x + w, y + d * 0.5, 24),
    at(x + w, y + d * 0.62, 18),
  ];
  poly(ctx, gate, palette.opening);
  for (let i = 1; i < 5; i++) {
    const gy = lerp(y + d * 0.38, y + d * 0.62, i / 5);
    stroke(ctx, [at(x + w, gy, 0), at(x + w, gy, 20)], palette.iron, 1);
  }
  for (const [n, s] of [0.28, 0.72].entries()) {
    const p = at(x + w, y + d * s, 20);
    stroke(ctx, [p, [p[0], p[1] - 5]], palette.woodDark, 1.6);
    flame(ctx, p[0], p[1] - 5, 3, t, n * 2 + prop.x);
  }

  // Long Stark banners down the front wall: a white direwolf on grey.
  for (const s of [0.25, 0.75]) {
    const top = at(x + w * s, y + d, wall - 4);
    const sway = Math.sin(t * 2 + s * 5) * 0.8;
    poly(
      ctx,
      [
        [top[0] - 5, top[1] - 2.5],
        [top[0] + 5, top[1] + 2.5],
        [top[0] + 5 + sway, top[1] + 26],
        [top[0] + sway, top[1] + 21],
        [top[0] - 5 + sway, top[1] + 21],
      ],
      palette.stark,
    );
    wolfHead(ctx, top[0] + sway * 0.5, top[1] + 9, 2.4, palette.white);
  }
}

/** A carousel of direwolves and dragons, under a Stark roof heavy with snow. */
function carousel(ctx: Ctx, prop: Prop, t: number) {
  const cx = prop.x + prop.w / 2;
  const cy = prop.y + prop.h / 2;
  const c = at(cx, cy);
  const turn = t * 0.5;
  const r = 1.75;
  oval(ctx, c[0] + 8, c[1] + 4, r * ISO_RX * 1.1, r * ISO_RY * 1.1, palette.shadow);
  cylinder(ctx, c, r, 0, 6, STONE, 24);
  oval(ctx, c[0], c[1] - 6, r * ISO_RX, r * ISO_RY, palette.ice);
  oval(ctx, c[0], c[1] - 6, r * ISO_RX * 0.82, r * ISO_RY * 0.82, palette.iceShade);

  const roofZ = 46;
  const mounts = Array.from({ length: 8 }, (_, i) => {
    const angle = turn + (i / 8) * Math.PI * 2;
    return { i, angle, base: rimPoint(c, r * 0.72, angle, 6) };
  });
  const drawMount = ({ i, angle, base }: (typeof mounts)[number]) => {
    const bob = Math.sin(t * 3 + i * 1.4) * 3;
    const [x, y] = base;
    stroke(
      ctx,
      [
        [x, y],
        [x, y - (roofZ - 6) + (Math.sin(angle) * r * ISO_RY) / 4],
      ],
      palette.metal,
      1.4,
    );
    const facing = Math.cos(angle + Math.PI / 2) < 0 ? -1 : 1;
    const hy = y - 16 + bob;
    if (i % 2) {
      // A dragon, wings up, with a gold saddle.
      dragon(ctx, x, hy, 5, facing, 0.6 + i);
    } else {
      // A direwolf: body, legs, a bushy tail and its head.
      const color = i % 4 ? palette.white : palette.stark;
      oval(ctx, x, hy, 6, 3.2, color);
      for (const lx of [-4, -2, 2, 4])
        stroke(
          ctx,
          [
            [x + lx, hy + 2],
            [x + lx * 1.1, hy + 7],
          ],
          color,
          1.4,
        );
      poly(
        ctx,
        [
          [x - facing * 5, hy - 1],
          [x - facing * 10, hy - 4],
          [x - facing * 9, hy],
        ],
        color,
      );
      wolfHead(ctx, x + facing * 6, hy - 4, 2.6, color, facing);
    }
    poly(
      ctx,
      [
        [x - 2, hy - 3],
        [x + 2, hy - 3],
        [x + 1, hy - 1],
        [x - 1, hy - 1],
      ],
      palette.gold,
    );
  };
  mounts.filter((m) => Math.sin(m.angle) < 0).forEach(drawMount);
  const column = rimPoint(c, 0, 0, 6);
  poly(
    ctx,
    [
      [column[0] - 5, column[1]],
      [column[0] + 5, column[1]],
      [column[0] + 5, c[1] - roofZ],
      [column[0] - 5, c[1] - roofZ],
    ],
    palette.ice,
  );
  poly(
    ctx,
    [
      [column[0] - 2, column[1]],
      [column[0] + 2, column[1]],
      [column[0] + 2, c[1] - roofZ],
      [column[0] - 2, c[1] - roofZ],
    ],
    palette.iceShade,
  );
  mounts.filter((m) => Math.sin(m.angle) >= 0).forEach(drawMount);

  dome(ctx, c, r * 1.15, roofZ, 26, STARK, turn);
  snowCap(ctx, c, r * 1.15, roofZ, 26, 0.4);
  scallopRing(ctx, c, r * 1.15, roofZ, 14, 4, [palette.ice, palette.snowLight]);
  ringFlags(ctx, c, r * 1.05, roofZ - 6, t, 16);
  knob(ctx, c[0], c[1] - roofZ - 26);
  flag(ctx, c[0], c[1] - roofZ - 28, t, palette.black);
}

// ── Square things ─────────────────────────────────────────────────────────

/** A war camp tent with a ridged roof along the x axis, in house colours, snow on its roof. */
function peakedTent(ctx: Ctx, prop: Prop, t: number) {
  const colors = prop.variant % 2 === 0 ? STARK : WATCH;
  const x0 = prop.x + 0.2;
  const x1 = prop.x + prop.w - 0.2;
  const y0 = prop.y + 0.25;
  const y1 = prop.y + prop.h - 0.25;
  const ym = (y0 + y1) / 2;
  const wall = 24;
  const roof = 26;
  const eave = 0.18;

  poly(ctx, rectPoints({ x: x0 + 0.3, y: y0 + 0.3, w: x1 - x0, h: y1 - y0 }), palette.shadow);
  // The back of the roof, mostly hidden behind the front.
  poly(
    ctx,
    [
      at(x0 - 0.1, y0 - eave, wall - 3),
      at(x1 + 0.1, y0 - eave, wall - 3),
      at(x1 + 0.1, ym, wall + roof),
      at(x0 - 0.1, ym, wall + roof),
    ],
    colors.aShade,
  );

  // The gable end, striped up to the roof line.
  const strips = 10;
  const half = (y1 - y0) / 2;
  const height = (y: number) => wall + roof * (1 - Math.abs(y - ym) / half);
  for (let i = 0; i < strips; i++) {
    const ya = lerp(y1, y0, i / strips);
    const yb = lerp(y1, y0, (i + 1) / strips);
    const points: Pt[] = [at(x1, ya, 0), at(x1, yb, 0), at(x1, yb, height(yb))];
    if ((ya - ym) * (yb - ym) < 0) points.push(at(x1, ym, height(ym)));
    points.push(at(x1, ya, height(ya)));
    poly(ctx, points, i % 2 === 0 ? colors.aShade : colors.bShade);
  }
  stripedWall(ctx, { x: x0, y: y1 }, { x: x1, y: y1 }, 0, wall, 14, [colors.a, colors.b]);
  // The entrance, on the gable end.
  const door = [
    at(x1, ym + 0.35, 0),
    at(x1, ym - 0.35, 0),
    at(x1, ym - 0.2, wall * 0.8),
    at(x1, ym, wall * 0.95),
    at(x1, ym + 0.2, wall * 0.8),
  ];
  poly(ctx, door, palette.opening);
  stroke(ctx, [door[0], door[4], door[3]], palette.fur, 2);
  stroke(ctx, [door[1], door[2], door[3]], palette.fur, 2);

  // The front of the roof.
  const roofStrips = 12;
  for (let i = 0; i < roofStrips; i++) {
    const xa = lerp(x0 - 0.1, x1 + 0.1, i / roofStrips);
    const xb = lerp(x0 - 0.1, x1 + 0.1, (i + 1) / roofStrips);
    poly(
      ctx,
      [
        at(xa, y1 + eave, wall - 3),
        at(xb, y1 + eave, wall - 3),
        at(xb, ym, wall + roof),
        at(xa, ym, wall + roof),
      ],
      i % 2 === 0 ? colors.a : colors.b,
    );
  }
  // Snow along the ridge, drifting down the front of the roof.
  const snowLine: Pt[] = [at(x1 + 0.1, ym, wall + roof), at(x0 - 0.1, ym, wall + roof)];
  for (let i = 0; i <= 10; i++) {
    const sx = lerp(x0 - 0.1, x1 + 0.1, i / 10);
    const share = 0.35 + (i % 2) * 0.1 + hash(i, prop.x) * 0.08;
    snowLine.push(at(sx, lerp(ym, y1 + eave, share), lerp(wall + roof, wall - 3, share)));
  }
  poly(ctx, snowLine, palette.snowLight);
  poly(
    ctx,
    [
      at(x1 + 0.1, y1 + eave, wall - 3),
      at(x1 + 0.1, ym, wall + roof),
      at(x1 + 0.1, ym, wall + roof - 2),
      at(x1 + 0.1, y1 + eave, wall - 5),
    ],
    colors.aShade,
  );
  scallops(ctx, { x: x0 - 0.1, y: y1 + eave }, { x: x1 + 0.1, y: y1 + eave }, wall - 3, 12, 3, [
    palette.fur,
    palette.furShade,
  ]);
  const eaveLine: Pt[] = [];
  for (let i = 0; i <= 16; i++) eaveLine.push(at(lerp(x0, x1, i / 16), y1 + eave, wall - 7));
  flags(ctx, eaveLine, t, 3.5, prop.x);
  const ridgeFront = at(x1 + 0.1, ym, wall + roof);
  const ridgeBack = at(x0 - 0.1, ym, wall + roof);
  flag(ctx, ridgeBack[0], ridgeBack[1], t, palette.stark);
  flag(ctx, ridgeFront[0], ridgeFront[1], t + 1, palette.black);
}

function wheel(ctx: Ctx, x: number, y: number, r: number) {
  oval(ctx, x, y, r, r, palette.iron);
  oval(ctx, x, y, r * 0.65, r * 0.65, palette.woodLight);
  oval(ctx, x, y, r * 0.25, r * 0.25, palette.iron);
}

/** A timber cage wagon with snow on its roof: a direwolf in one, a wight in the other. */
function wagon(ctx: Ctx, prop: Prop) {
  const x = prop.x + 0.1;
  const y = prop.y + 0.1;
  const w = prop.w - 0.2;
  const d = prop.h - 0.25;
  const wight = prop.variant % 2 === 1;
  poly(ctx, rectPoints({ x: x + 0.3, y: y + 0.3, w, h: d }), palette.shadow);
  box(ctx, x, y, w, d, 7, 24, palette.woodLight, palette.opening, palette.wood);
  // The prisoner, pacing behind the bars.
  const inside = at(x + w / 2, y + d, 12);
  if (wight) {
    oval(ctx, inside[0], inside[1] - 4, 4, 6, palette.stoneLight);
    oval(ctx, inside[0], inside[1] - 13, 3.2, 3.4, palette.boneShade);
    oval(ctx, inside[0] - 1.2, inside[1] - 13.5, 1.6, 1.6, palette.walkerGlow);
    oval(ctx, inside[0] + 1.2, inside[1] - 13.5, 1.6, 1.6, palette.walkerGlow);
    oval(ctx, inside[0] - 1.2, inside[1] - 13.5, 0.7, 0.7, palette.walkerEyes);
    oval(ctx, inside[0] + 1.2, inside[1] - 13.5, 0.7, 0.7, palette.walkerEyes);
  } else {
    oval(ctx, inside[0] - 2, inside[1] - 3, 9, 4, palette.stark);
    wolfHead(ctx, inside[0] + 7, inside[1] - 7, 3.4, palette.stark);
  }
  // Iron bars along the side.
  for (let i = 1; i < 14; i++) {
    const bx = lerp(x + 0.3, x + w - 0.3, i / 14);
    stroke(ctx, [at(bx, y + d, 11), at(bx, y + d, 27)], palette.iron, 1.4);
  }
  poly(
    ctx,
    [
      at(x + 0.25, y + d, 11),
      at(x + w - 0.25, y + d, 11),
      at(x + w - 0.25, y + d, 12.5),
      at(x + 0.25, y + d, 12.5),
    ],
    palette.woodDark,
  );
  box(
    ctx,
    x - 0.05,
    y - 0.05,
    w + 0.1,
    d + 0.1,
    31,
    3,
    palette.snowLight,
    palette.woodDark,
    palette.woodDark,
  );
  // Icicles under the roof, and the wheels.
  for (let i = 0; i < 9; i++) {
    const [ix, iy] = at(lerp(x, x + w, (i + 0.5) / 9), y + d + 0.05, 31);
    poly(
      ctx,
      [
        [ix - 1.2, iy],
        [ix + 1.2, iy],
        [ix, iy + 3 + (i % 3) * 1.5],
      ],
      palette.ice,
    );
  }
  for (const wx of [x + 0.45, x + w - 0.45]) {
    const p = at(wx, y + d + 0.02, 6);
    wheel(ctx, p[0], p[1], 6);
  }
}

function person(
  ctx: Ctx,
  x: number,
  y: number,
  look: Look,
  options: { swing?: number; back?: boolean; dir?: number; player?: boolean; t?: number } = {},
) {
  const swing = options.swing ?? 0;
  const dir = options.dir ?? 1;
  oval(ctx, x, y, 5, 2, palette.shadow);
  if (options.player) {
    ctx.strokeStyle = palette.fire;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(x, y, 8, 3.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  stroke(
    ctx,
    [
      [x - 1.6, y - 8],
      [x - 1.6 + swing * 1.6, y - 1],
    ],
    look.pants,
    2.6,
  );
  stroke(
    ctx,
    [
      [x + 1.6, y - 8],
      [x + 1.6 - swing * 1.6, y - 1],
    ],
    look.pants,
    2.6,
  );
  // The cloak hangs from the shoulders to the knees; from behind it covers the arms.
  const cloak: Pt[] = [
    [x - 4.5, y - 16],
    [x + 4.5, y - 16],
    [x + 6 + swing * 0.5, y - 4],
    [x - 6 + swing * 0.5, y - 4],
  ];
  if (!options.back) poly(ctx, cloak, look.cloak);
  ctx.fillStyle = look.tunic;
  ctx.beginPath();
  ctx.roundRect(x - 3.5, y - 16.5, 7, 9.5, 3);
  ctx.fill();
  const hands = look.walker ? palette.ice : look.skin;
  stroke(
    ctx,
    [
      [x - 4, y - 15],
      [x - 5 - swing, y - 9],
    ],
    hands,
    2,
  );
  stroke(
    ctx,
    [
      [x + 4, y - 15],
      [x + 5 + swing, y - 9],
    ],
    hands,
    2,
  );
  if (options.back) poly(ctx, cloak, look.cloak);
  // A fur collar round the shoulders.
  oval(ctx, x, y - 16.5, 5.2, 2.2, look.fur);
  oval(ctx, x, y - 20.5, 4, 4, look.skin);
  ctx.fillStyle = look.hair;
  ctx.beginPath();
  if (options.back) ctx.arc(x, y - 20.8, 4.2, 0, Math.PI * 2);
  else ctx.arc(x, y - 21, 4.2, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fill();
  if (!options.back) {
    if (look.walker) {
      oval(ctx, x - 1.5 + dir, y - 20.3, 1.8, 1.6, palette.walkerGlow);
      oval(ctx, x + 1.5 + dir, y - 20.3, 1.8, 1.6, palette.walkerGlow);
      oval(ctx, x - 1.5 + dir, y - 20.3, 0.8, 0.8, palette.walkerEyes);
      oval(ctx, x + 1.5 + dir, y - 20.3, 0.8, 0.8, palette.walkerEyes);
    } else {
      oval(ctx, x - 1.5 + dir, y - 20.3, 0.6, 0.7, palette.ink);
      oval(ctx, x + 1.5 + dir, y - 20.3, 0.6, 0.7, palette.ink);
    }
  }
  if (look.hood) {
    // A fur hat, or the hood of a cloak.
    ctx.fillStyle = look.hood;
    ctx.beginPath();
    ctx.arc(x, y - 21.5, 4.6, Math.PI, Math.PI * 2);
    ctx.fill();
    poly(
      ctx,
      [
        [x - 4.6, y - 21.5],
        [x - 4.6, y - 19],
        [x - 3.6, y - 21.5],
      ],
      look.hood,
    );
    poly(
      ctx,
      [
        [x + 4.6, y - 21.5],
        [x + 4.6, y - 19],
        [x + 3.6, y - 21.5],
      ],
      look.hood,
    );
  }
  if (options.player) {
    // A little flame bobbing over the player's head.
    const hop = Math.sin((options.t ?? 0) * 5) * 1.5;
    flame(ctx, x, y - 29 + hop, 3, options.t ?? 0);
  }
}

/** What each cart sells, by its kind in CART_KINDS: food from the North, and from Hot Pie. */
const CART_SIGNS = ['LEMON CAKES', 'MULLED WINE', 'ROAST CHESTNUTS', "HOT PIE'S BREAD"] as const;

/** A steam puff rising from (x, y), looping with `t`. */
function steam(ctx: Ctx, x: number, y: number, t: number, seed: number) {
  const alpha = ctx.globalAlpha;
  for (let i = 0; i < 3; i++) {
    const s = (t * 0.5 + i / 3 + seed * 0.13) % 1;
    ctx.globalAlpha = alpha * (1 - s);
    oval(
      ctx,
      x + Math.sin(t * 2 + i) * 2 + s * 3,
      y - s * 16,
      2 + s * 3,
      1.6 + s * 2.4,
      palette.snowLight,
    );
  }
  ctx.globalAlpha = alpha;
}

/** A timber cart selling roast chestnuts or mulled wine, with a steam puff. */
function cart(ctx: Ctx, prop: Prop, t: number) {
  const kind = prop.variant % CART_KINDS.length;
  const wine = kind % 2 === 1;
  const x = prop.x + 0.18;
  const y = prop.y + 0.3;
  const w = 0.64;
  const d = 0.45;
  const look = visitorLook(prop.x + prop.y);
  // The vendor stands behind the cart, in an apron and a fur hat.
  const vendor = at(prop.x + 0.5, prop.y + 0.12);
  person(ctx, vendor[0], vendor[1], {
    ...look,
    walker: false,
    tunic: palette.whiteShade,
    hood: palette.fur,
  });
  poly(ctx, rectPoints({ x: x + 0.15, y: y + 0.15, w, h: d }), palette.shadow);

  box(ctx, x, y, w, d, 5, 14, palette.woodLight, palette.wood, palette.woodDark);
  stripedWall(ctx, { x, y: y + d }, { x: x + w, y: y + d }, 9, 3, 6, [
    wine ? palette.dragon : palette.stark,
    palette.white,
  ]);
  const wheelAt = at(x + w * 0.3, y + d + 0.02, 5);
  wheel(ctx, wheelAt[0], wheelAt[1], 5);
  const top = at(x + w / 2, y + d / 2, 19);
  const [cx, cy] = top;

  if (wine) {
    // A cauldron of mulled wine over a low fire.
    flame(ctx, cx, cy, 3, t, prop.x);
    oval(ctx, cx, cy - 5, 8, 5, palette.iron);
    oval(ctx, cx, cy - 8, 7, 2.4, palette.dragonShade);
    oval(ctx, cx - 2, cy - 8.4, 2.5, 0.8, palette.dragon);
    steam(ctx, cx, cy - 11, t, prop.x + prop.y);
  } else {
    // A brazier pan of chestnuts roasting on the coals.
    flame(ctx, cx, cy - 2, 3.5, t, prop.x);
    poly(
      ctx,
      [
        [cx - 9, cy - 5],
        [cx + 9, cy - 5],
        [cx + 7, cy - 1],
        [cx - 7, cy - 1],
      ],
      palette.iron,
    );
    for (let i = 0; i < 7; i++)
      oval(
        ctx,
        cx - 6 + i * 2,
        cy - 6 - (i % 2),
        1.6,
        1.3,
        i % 3 ? palette.woodDark : palette.wood,
      );
    steam(ctx, cx + 1, cy - 9, t, prop.x + prop.y);
  }

  // A little sign above it all.
  const sign = at(prop.x + 0.5, prop.y + 0.5, 42);
  onPlane(ctx, sign, () =>
    signBoard(ctx, CART_SIGNS[kind], 36, 9, {
      board: palette.board,
      edge: palette.woodLight,
      text: palette.gold,
    }),
  );
}

/** The ticket booth: a Night's Watch sentry hut, black timber under snow, a torch by the hatch. */
function ticketBooth(ctx: Ctx, prop: Prop, t: number) {
  const x = prop.x + 0.15;
  const y = prop.y + 0.15;
  poly(ctx, rectPoints({ x: x + 0.2, y: y + 0.2, w: 0.7, h: 0.7 }), palette.shadow);
  box(ctx, x, y, 0.7, 0.7, 0, 26, palette.black, palette.black, palette.blackShade);
  for (let z = 5; z < 26; z += 5)
    stroke(ctx, [at(x, y + 0.7, z), at(x + 0.7, y + 0.7, z)], palette.blackShade, 0.8);
  poly(
    ctx,
    [
      at(x + 0.15, y + 0.7, 10),
      at(x + 0.55, y + 0.7, 10),
      at(x + 0.55, y + 0.7, 20),
      at(x + 0.15, y + 0.7, 20),
    ],
    palette.opening,
  );
  // A snowy lean-to over the hatch, with icicles.
  poly(
    ctx,
    [
      at(x - 0.05, y + 0.7, 23),
      at(x + 0.75, y + 0.7, 23),
      at(x + 0.75, y + 0.95, 17),
      at(x - 0.05, y + 0.95, 17),
    ],
    palette.snowLight,
  );
  for (let i = 0; i < 5; i++) {
    const [ix, iy] = at(lerp(x, x + 0.7, (i + 0.5) / 5), y + 0.95, 17);
    poly(
      ctx,
      [
        [ix - 1, iy],
        [ix + 1, iy],
        [ix, iy + 2.5 + (i % 2) * 1.5],
      ],
      palette.ice,
    );
  }
  box(
    ctx,
    x - 0.05,
    y - 0.05,
    0.8,
    0.8,
    26,
    4,
    palette.snowLight,
    palette.snowShade,
    palette.snowEdge,
  );
  // The torch on the corner post.
  const torch = at(x + 0.72, y + 0.72, 20);
  stroke(ctx, [torch, [torch[0], torch[1] - 6]], palette.woodDark, 1.6);
  flame(ctx, torch[0], torch[1] - 6, 3, t, prop.x);
  onPlane(ctx, at(x + 0.35, y + 0.35, 40), () =>
    signBoard(ctx, "NIGHT'S WATCH", 40, 9, {
      board: palette.black,
      edge: palette.stark,
      text: palette.gold,
    }),
  );
}

/** A snowy log on two stumps, for sitting by the fire. */
function bench(ctx: Ctx, prop: Prop) {
  const x = prop.x + 0.12;
  const y = prop.y + 0.4;
  for (const lx of [x + 0.08, x + 0.6])
    box(ctx, lx, y + 0.02, 0.12, 0.22, 0, 5, palette.woodLight, palette.wood, palette.woodDark);
  box(ctx, x, y, 0.76, 0.26, 5, 6, palette.woodLight, palette.wood, palette.woodDark);
  // The cut end of the log, its rings, and snow along the top.
  const end = at(x + 0.76, y + 0.13, 8);
  oval(ctx, end[0], end[1], 2.6, 3.4, palette.boneShade);
  oval(ctx, end[0], end[1], 1.2, 1.6, palette.woodLight);
  box(
    ctx,
    x + 0.03,
    y + 0.04,
    0.7,
    0.18,
    11,
    1.5,
    palette.snowLight,
    palette.snow,
    palette.snowShade,
  );
}

/** A brazier: an iron bowl on legs, with a flickering fire in it. */
function planter(ctx: Ctx, prop: Prop, t: number) {
  const c = at(prop.x + 0.5, prop.y + 0.5);
  oval(ctx, c[0] + 3, c[1] + 1, 10, 4, palette.shadow);
  for (const dx of [-5, 0, 5])
    stroke(
      ctx,
      [
        [c[0] + dx * 0.6, c[1] - 8],
        [c[0] + dx, c[1] + (dx === 0 ? 2 : 0)],
      ],
      palette.iron,
      1.5,
    );
  flame(ctx, c[0] - 2, c[1] - 11, 4, t, prop.x * 3 + prop.y);
  flame(ctx, c[0] + 2.5, c[1] - 11, 3.4, t, prop.x + prop.y * 5);
  poly(
    ctx,
    [
      [c[0] - 8, c[1] - 12],
      [c[0] + 8, c[1] - 12],
      [c[0] + 5, c[1] - 7],
      [c[0] - 5, c[1] - 7],
    ],
    palette.iron,
  );
  oval(ctx, c[0], c[1] - 12, 8, 2, palette.emberShade);
}

/** Three dragon eggs on a nest of straw, atop a stone plinth, rocking now and then. */
function balloons(ctx: Ctx, prop: Prop, t: number) {
  const c = at(prop.x + 0.5, prop.y + 0.5);
  oval(ctx, c[0] + 2, c[1] + 1, 9, 3.5, palette.shadow);
  box(
    ctx,
    prop.x + 0.3,
    prop.y + 0.3,
    0.4,
    0.4,
    0,
    16,
    palette.snowLight,
    palette.stone,
    palette.stoneShade,
  );
  oval(ctx, c[0], c[1] - 17, 11, 4, palette.woodLight);
  for (let i = 0; i < 3; i++) {
    const rock = Math.max(0, Math.sin(t * 1.8 + i * 2 + prop.x) - 0.7) * 0.6;
    const ex = c[0] - 6 + i * 6;
    const ey = c[1] - 24 - (i === 1 ? 3 : 0);
    const color = palette.eggs[(i + prop.x) % palette.eggs.length];
    ctx.save();
    ctx.translate(ex, ey + 6);
    ctx.rotate(Math.sin(t * 9 + i) * rock);
    oval(ctx, 0, -6, 4, 6, color);
    // Scales, in a darker ring of arcs.
    ctx.strokeStyle = palette.blackShade;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let row = 0; row < 3; row++)
      for (let k = -1; k <= 1; k++) {
        const sx = k * 2.2 + (row % 2) * 1.1;
        const sy = -9 + row * 2.6;
        ctx.moveTo(sx - 1.1, sy);
        ctx.quadraticCurveTo(sx, sy + 1.4, sx + 1.1, sy);
      }
    ctx.stroke();
    oval(ctx, -1.5, -8.5, 0.9, 1.6, palette.snowLight);
    ctx.restore();
  }
}

/** How high a billboard's sign stands, to the bottom of its board. */
const BILLBOARD_HEIGHT = 40;

/**
 * The billboard's sign, in plane-local pixels: the banner plus its purple frame.
 * The board keeps the banner image's shape, 4 by 1.
 */
const BILLBOARD_SIGN = { width: 144, height: 36, frame: 3 };

let banner: HTMLImageElement | undefined;

/** The AI DevCon banner, loaded the first time the billboard is drawn. */
function bannerImage(): HTMLImageElement {
  if (!banner) {
    banner = new Image();
    banner.src = bannerUrl;
  }
  return banner;
}

/** Where a billboard's posts stand, and the point its sign is centred on. */
function billboardFrame(prop: Prop) {
  const y = prop.y + 0.5;
  const left = prop.x + 0.35;
  const right = prop.x + prop.w - 0.35;
  return { y, left, right, centre: at((left + right) / 2, y, BILLBOARD_HEIGHT + 18) };
}

/**
 * The screen box a billboard covers, sign and posts, for clicks and fading.
 * The sign sits on a slanted plane (see onPlane), so its corners are mapped
 * with the same 0.894 and 0.447 factors.
 */
function billboardBounds(prop: Prop): Box {
  const { y, left, right, centre } = billboardFrame(prop);
  const halfWidth = BILLBOARD_SIGN.width / 2 + BILLBOARD_SIGN.frame;
  const halfHeight = BILLBOARD_SIGN.height / 2 + BILLBOARD_SIGN.frame;
  const feet = [at(left, y), at(right, y)];
  return {
    left: Math.min(centre[0] - 0.894 * halfWidth, ...feet.map((p) => p[0])),
    right: Math.max(centre[0] + 0.894 * halfWidth, ...feet.map((p) => p[0])),
    top: centre[1] - 0.447 * halfWidth - halfHeight,
    bottom: Math.max(centre[1] + 0.447 * halfWidth + halfHeight, ...feet.map((p) => p[1])),
  };
}

/** The AI DevCon billboard: the event banner, lit, on two posts. Clicking it opens the event page. */
function billboard(ctx: Ctx, prop: Prop, t: number) {
  const { y, left, right, centre } = billboardFrame(prop);
  poly(
    ctx,
    rectPoints({ x: prop.x + 0.3, y: prop.y + 0.4, w: prop.w - 0.4, h: 0.5 }),
    palette.shadow,
  );
  for (const px of [left, right]) {
    box(
      ctx,
      px - 0.07,
      y - 0.07,
      0.14,
      0.14,
      0,
      BILLBOARD_HEIGHT + 12,
      palette.woodLight,
      palette.wood,
      palette.woodDark,
    );
  }
  onPlane(ctx, centre, () => {
    const { width, height, frame } = BILLBOARD_SIGN;
    ctx.fillStyle = palette.billboardFrame;
    ctx.beginPath();
    ctx.roundRect(
      -width / 2 - frame,
      -height / 2 - frame,
      width + frame * 2,
      height + frame * 2,
      5,
    );
    ctx.fill();
    ctx.fillStyle = palette.ink;
    ctx.beginPath();
    ctx.roundRect(-width / 2, -height / 2, width, height, 3);
    ctx.fill();
    // Until the banner loads, the board stays plain.
    const image = bannerImage();
    if (image.complete && image.naturalWidth > 0) {
      ctx.save();
      ctx.clip();
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, -width / 2, -height / 2, width, height);
      ctx.restore();
    }
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = Math.sin(t * 4 - i * 0.7) > 0 ? palette.snowLight : palette.goldShade;
      ctx.beginPath();
      ctx.arc(-width / 2 + 4 + i * ((width - 8) / 11), -height / 2 - 1.5, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

/** How high the top of a bunting pole is. */
const POLE_HEIGHT = 44;

/** A tall spear planted in the snow, bound with leather, holding up the pennant lines. */
function buntingPole(ctx: Ctx, prop: Prop) {
  const [x, y] = at(prop.x + 0.5, prop.y + 0.5);
  oval(ctx, x + 2, y + 1, 4, 1.6, palette.shadow);
  oval(ctx, x, y, 4, 1.8, palette.snowShade);
  poly(
    ctx,
    [
      [x - 1.3, y],
      [x + 1.3, y],
      [x + 1.3, y - POLE_HEIGHT],
      [x - 1.3, y - POLE_HEIGHT],
    ],
    palette.woodDark,
  );
  for (let z = 4; z < POLE_HEIGHT; z += 8)
    poly(
      ctx,
      [
        [x - 1.3, y - z],
        [x + 1.3, y - z - 2],
        [x + 1.3, y - z - 5],
        [x - 1.3, y - z - 3],
      ],
      palette.fur,
    );
  knob(ctx, x, y - POLE_HEIGHT - 1);
}

/** House sigil pennants between the poles, skipping any strung outside the view. */
export function drawBunting(ctx: Ctx, map: MidwayMap, t: number, view: Box) {
  map.bunting.forEach(([a, b], n) => {
    const p = at(a.x + 0.5, a.y + 0.5, POLE_HEIGHT - 2);
    const q = at(b.x + 0.5, b.y + 0.5, POLE_HEIGHT - 2);
    if (Math.max(p[0], q[0]) < view.left || Math.min(p[0], q[0]) > view.right) return;
    if (Math.max(p[1], q[1]) + 20 < view.top || Math.min(p[1], q[1]) > view.bottom) return;
    const sag = Math.hypot(q[0] - p[0], q[1] - p[1]) * 0.12;
    const points: Pt[] = [];
    const count = 10;
    for (let i = 0; i <= count; i++) {
      const s = i / count;
      points.push([lerp(p[0], q[0], s), lerp(p[1], q[1], s) + 4 * sag * s * (1 - s)]);
    }
    stroke(ctx, points, palette.iron, 0.7);
    flags(ctx, points, t, 4.5, n);
  });
}

/** What the dragon circling the ferris wheel is up to, with times in seconds. */
export interface DragonScene {
  /** When the dragon breathes fire, from and to. */
  fireFrom: number;
  fireTo: number;
  /** A long plume of fire, rather than a short burst. */
  plume: boolean;
  /** When the dragon swoops low over the midway, from and to. */
  swoopFrom: number;
  swoopTo: number;
  /** Reduced motion: the dragon breathes fire, but never swoops. */
  calm: boolean;
}

export function createDragonScene(calm: boolean): DragonScene {
  return { fireFrom: 0, fireTo: 0, plume: false, swoopFrom: 0, swoopTo: 0, calm };
}

export interface DragonPose {
  x: number;
  y: number;
  size: number;
  dir: number;
  /** Behind the wheel, on the far side of its loop. */
  behind: boolean;
  /** How low it has swooped, from 0 to 1. */
  swoop: number;
}

/** How far, in world pixels, the dragon drops when it swoops. */
const SWOOP_DROP = 120;
const POSE: DragonPose = { x: 0, y: 0, size: 7, dir: 1, behind: false, swoop: 0 };

/** Where the dragon is at `t`, in world pixels. Reuses one object, so read it straight away. */
export function dragonPose(prop: Prop, t: number, scene?: DragonScene): DragonPose {
  const loop = t * 0.7;
  const [hx, hy] = at(prop.x + prop.w / 2, prop.y + prop.h / 2, 76);
  const swooping = scene && !scene.calm && t >= scene.swoopFrom && t < scene.swoopTo;
  const swoop = swooping
    ? Math.sin((Math.PI * (t - scene.swoopFrom)) / (scene.swoopTo - scene.swoopFrom))
    : 0;
  POSE.x = hx + Math.cos(loop) * 60;
  POSE.y = hy - 14 + Math.sin(loop) * 22 + Math.sin(t * 2.3) * 3 + swoop * SWOOP_DROP;
  POSE.size = 7 + swoop * 5;
  POSE.dir = Math.sin(loop) > 0 ? -1 : 1;
  POSE.behind = Math.sin(loop) < 0;
  POSE.swoop = swoop;
  return POSE;
}

/** A plume of fire from the dragon's mouth, growing in and dying away. */
function breath(ctx: Ctx, pose: DragonPose, t: number, scene: DragonScene) {
  if (t < scene.fireFrom || t >= scene.fireTo) return;
  const age = t - scene.fireFrom;
  const left = scene.fireTo - t;
  const grow = Math.min(1, age / 0.3) * Math.min(1, left / 0.4);
  const length = (scene.plume ? 80 : 30) * grow;
  const mx = pose.x + pose.dir * pose.size * 1.6;
  const my = pose.y - pose.size * 0.45;
  for (let i = 0; i < 10; i++) {
    const d = ((i + 1) / 10) * length;
    const x = mx + pose.dir * d * 0.9;
    const y = my + d * 0.45 + Math.sin(t * 19 + i) * d * 0.05;
    const r = 1.5 + d * 0.13 + Math.sin(t * 23 + i * 2) * 0.6;
    oval(ctx, x, y, r, r * 0.8, palette.ember);
    oval(ctx, x, y, r * 0.65, r * 0.55, palette.fire);
    if (i < 6) oval(ctx, x, y, r * 0.3, r * 0.3, palette.gold);
  }
}

function flyDragon(ctx: Ctx, pose: DragonPose, t: number, scene?: DragonScene) {
  dragon(ctx, pose.x, pose.y, pose.size, pose.dir, t);
  if (scene) breath(ctx, pose, t, scene);
}

/** The dragon while it swoops low, drawn over everything on the midway. */
export function drawSwoopingDragon(ctx: Ctx, prop: Prop, t: number, scene: DragonScene) {
  const pose = dragonPose(prop, t, scene);
  if (pose.swoop > 0) flyDragon(ctx, pose, t, scene);
}

/** The frozen ferris wheel: ice rims and ice-blue cabins, with a dragon circling it. */
function ferrisWheel(ctx: Ctx, prop: Prop, t: number, scene?: DragonScene) {
  const cx = prop.x + prop.w / 2;
  const cy = prop.y + prop.h / 2;
  const radius = 60;
  const hubZ = 76;
  const spread = 0.28;
  const turn = t * 0.2;
  const cars = 10;
  const hubAt = (offset: number) => at(cx, cy + offset, hubZ);
  const onWheel = (offset: number, angle: number, r = radius): Pt => {
    const [hx, hy] = hubAt(offset);
    return [
      hx + Math.cos(angle) * r * 0.894,
      hy + Math.cos(angle) * r * 0.447 - Math.sin(angle) * r,
    ];
  };
  const ring = (offset: number, r: number, color: string, width: number) => {
    const points: Pt[] = [];
    for (let i = 0; i <= 48; i++) points.push(onWheel(offset, (i / 48) * Math.PI * 2, r));
    stroke(ctx, points, color, width);
  };
  const legs = (offset: number, color: string) => {
    stroke(ctx, [at(cx - 1.4, cy + offset), hubAt(offset), at(cx + 1.4, cy + offset)], color, 4.5);
  };

  // The dragon flies a slow loop round the wheel: behind it on the far side.
  // While it swoops, drawSwoopingDragon draws it over everything instead.
  const pose = dragonPose(prop, t, scene);
  const fly = () => {
    if (pose.swoop === 0) flyDragon(ctx, pose, t, scene);
  };

  const base = at(cx, cy);
  oval(ctx, base[0] + 10, base[1] + 4, 44, 14, palette.shadow);
  const behind = pose.behind;
  if (behind) fly();
  legs(-spread - 0.15, palette.stoneShade);
  for (const side of [-spread, spread]) {
    if (side > 0) {
      // The cabins hang between the two rims, frosted, with snow on their roofs.
      for (let i = 0; i < cars; i++) {
        const angle = turn + (i / cars) * Math.PI * 2;
        const [gx, gy] = onWheel(0, angle);
        stroke(
          ctx,
          [
            [gx, gy],
            [gx, gy + 4],
          ],
          palette.metalShade,
          1,
        );
        ctx.fillStyle = i % 2 ? palette.ice : palette.iceShade;
        ctx.beginPath();
        ctx.roundRect(gx - 5, gy + 4, 10, 8, 2);
        ctx.fill();
        poly(
          ctx,
          [
            [gx - 6, gy + 4],
            [gx + 6, gy + 4],
            [gx + 4, gy + 1.5],
            [gx - 4, gy + 1.5],
          ],
          palette.snowLight,
        );
        poly(
          ctx,
          [
            [gx - 3.5, gy + 6],
            [gx + 3.5, gy + 6],
            [gx + 3.5, gy + 8.5],
            [gx - 3.5, gy + 8.5],
          ],
          palette.iceDark,
        );
      }
    }
    for (let i = 0; i < cars; i++) {
      const angle = turn + (i / cars) * Math.PI * 2;
      stroke(ctx, [hubAt(side), onWheel(side, angle)], palette.metal, 1.4);
    }
    ring(side, radius * 0.6, palette.iceDeep, 4);
    ring(side, radius, side > 0 ? palette.ice : palette.iceShade, 4.5);
  }
  stroke(ctx, [hubAt(-spread), hubAt(spread)], palette.iron, 4);
  const hub = hubAt(spread);
  oval(ctx, hub[0], hub[1], 7, 7, palette.metalShade);
  oval(ctx, hub[0], hub[1], 3.5, 3.5, palette.iron);
  legs(spread + 0.15, palette.stone);
  box(ctx, cx - 0.6, cy - 0.5, 1.2, 1, 0, 4, palette.snowLight, palette.stone, palette.stoneShade);
  if (!behind) fly();
}

// ── Booths ────────────────────────────────────────────────────────────────

/** Timber stalls, each with a hide awning in fire or house colours. */
const BOOTH_SCHEMES = [
  {
    wall: palette.woodLight,
    wallShade: palette.wood,
    awning: [palette.ember, palette.black],
    awningShade: [palette.emberShade, palette.blackShade],
  },
  {
    wall: palette.wood,
    wallShade: palette.woodDark,
    awning: [palette.fire, palette.white],
    awningShade: [palette.fireShade, palette.whiteShade],
  },
  {
    wall: palette.woodLight,
    wallShade: palette.wood,
    awning: [palette.gold, palette.stark],
    awningShade: [palette.goldShade, palette.starkShade],
  },
  {
    wall: palette.wood,
    wallShade: palette.woodDark,
    awning: [palette.dragon, palette.gold],
    awningShade: [palette.dragonShade, palette.goldShade],
  },
] as const;
const CLOSED_SCHEME = {
  wall: palette.closed,
  wallShade: palette.closedShade,
  awning: [palette.ice, palette.snowLight],
  awningShade: [palette.iceShade, palette.snowShade],
} as const;

const BOOTH_WALL = 34;
/** How far above a booth's footprint its sign hangs. */
export const BOOTH_SIGN_HEIGHT = BOOTH_WALL + 22;

/** A round wooden shield with an iron rim and boss, in plane-local pixels. */
function shield(ctx: Ctx, r: number) {
  const rings = [palette.iron, palette.wood, palette.woodLight, palette.wood];
  rings.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, r * (1 - i * 0.1), 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = palette.ember;
  ctx.fillRect(-r * 0.2, -r * 0.85, r * 0.4, r * 1.7);
  ctx.fillStyle = palette.metal;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
}

function booth(ctx: Ctx, slot: BoothSlot, name: string, t: number, glow: boolean) {
  const open = slot.gameId !== undefined;
  const scheme = open ? BOOTH_SCHEMES[slot.index % BOOTH_SCHEMES.length] : CLOSED_SCHEME;
  const x0 = slot.x + 0.15;
  const y0 = slot.y + 0.15;
  const s = 1.7;
  const x1 = x0 + s;
  const y1 = y0 + s;
  const wall = BOOTH_WALL;

  poly(ctx, rectPoints({ x: x0 + 0.35, y: y0 + 0.35, w: s, h: s }), palette.shadow);
  box(ctx, x0, y0, s, s, 0, wall, scheme.wall, scheme.wall, scheme.wallShade);
  // Timber planks.
  for (let z = 6; z < wall; z += 6) {
    stroke(ctx, [at(x0, y1, z), at(x1, y1, z)], scheme.wallShade, 0.7);
    stroke(ctx, [at(x1, y1, z), at(x1, y0, z)], palette.woodDark, 0.7);
  }

  // A window and counter on both faces we can see.
  const windows = [
    { a: { x: x0 + 0.15, y: y1 }, b: { x: x1 - 0.15, y: y1 }, out: { x: 0, y: 1 } },
    { a: { x: x1, y: y1 - 0.15 }, b: { x: x1, y: y0 + 0.15 }, out: { x: 1, y: 0 } },
  ];
  windows.forEach(({ a, b, out }, side) => {
    poly(
      ctx,
      [at(a.x, a.y, 9), at(b.x, b.y, 9), at(b.x, b.y, wall - 7), at(a.x, a.y, wall - 7)],
      palette.opening,
    );
    if (open) {
      // Carved direwolf pups for prizes, wobbling on the counter.
      for (let i = 0; i < 4; i++) {
        const p = at(lerp(a.x, b.x, (i + 0.5) / 4), lerp(a.y, b.y, (i + 0.5) / 4), 13);
        const hop = Math.sin(t * 2 + i + slot.index + side) > 0.9 ? 1.5 : 0;
        const color = palette.wares[(i + side + slot.index) % palette.wares.length];
        oval(ctx, p[0], p[1] - hop, 2.6, 2.6, color);
        poly(
          ctx,
          [
            [p[0] - 2.4, p[1] - 1.2 - hop],
            [p[0] - 1.8, p[1] - 4.4 - hop],
            [p[0] - 0.6, p[1] - 2.2 - hop],
          ],
          color,
        );
        poly(
          ctx,
          [
            [p[0] + 0.6, p[1] - 2.2 - hop],
            [p[0] + 1.8, p[1] - 4.4 - hop],
            [p[0] + 2.4, p[1] - 1.2 - hop],
          ],
          color,
        );
      }
    } else {
      // Shutters down, frosted over.
      for (let i = 0; i < 4; i++) {
        const z = 9 + i * 3;
        poly(
          ctx,
          [at(a.x, a.y, z), at(b.x, b.y, z), at(b.x, b.y, z + 2.2), at(a.x, a.y, z + 2.2)],
          palette.iceShade,
        );
      }
    }
    const lip = 0.14;
    const aOut = { x: a.x + out.x * lip, y: a.y + out.y * lip };
    const bOut = { x: b.x + out.x * lip, y: b.y + out.y * lip };
    poly(
      ctx,
      [at(a.x, a.y, 9), at(b.x, b.y, 9), at(bOut.x, bOut.y, 9), at(aOut.x, aOut.y, 9)],
      palette.woodLight,
    );
    poly(
      ctx,
      [at(aOut.x, aOut.y, 9), at(bOut.x, bOut.y, 9), at(bOut.x, bOut.y, 7), at(aOut.x, aOut.y, 7)],
      palette.woodDark,
    );
  });

  // Snow piled on the roof.
  box(
    ctx,
    x0 - 0.06,
    y0 - 0.06,
    s + 0.12,
    s + 0.12,
    wall,
    4,
    palette.snowLight,
    palette.snow,
    palette.snowShade,
  );

  // Striped awnings over each window.
  const reach = open ? 0.42 : 0.12;
  const strips = 8;
  for (let i = 0; i < strips; i++) {
    const ya = lerp(y1 + 0.06, y0 - 0.06, i / strips);
    const yb = lerp(y1 + 0.06, y0 - 0.06, (i + 1) / strips);
    poly(
      ctx,
      [
        at(x1 + 0.06, ya, wall),
        at(x1 + 0.06, yb, wall),
        at(x1 + 0.06 + reach, yb, wall - 8),
        at(x1 + 0.06 + reach, ya, wall - 8),
      ],
      scheme.awningShade[i % 2],
    );
  }
  scallops(
    ctx,
    { x: x1 + 0.06 + reach, y: y1 + 0.06 },
    { x: x1 + 0.06 + reach, y: y0 - 0.06 },
    wall - 8,
    strips,
    2.5,
    scheme.awningShade,
  );
  for (let i = 0; i < strips; i++) {
    const xa = lerp(x0 - 0.06, x1 + 0.06, i / strips);
    const xb = lerp(x0 - 0.06, x1 + 0.06, (i + 1) / strips);
    poly(
      ctx,
      [
        at(xa, y1 + 0.06, wall),
        at(xb, y1 + 0.06, wall),
        at(xb, y1 + 0.06 + reach, wall - 8),
        at(xa, y1 + 0.06 + reach, wall - 8),
      ],
      scheme.awning[i % 2],
    );
  }
  scallops(
    ctx,
    { x: x0 - 0.06, y: y1 + 0.06 + reach },
    { x: x1 + 0.06, y: y1 + 0.06 + reach },
    wall - 8,
    strips,
    2.5,
    scheme.awning,
  );
  // Icicles along the front awning's edge.
  for (let i = 0; i < strips; i++) {
    const [ix, iy] = at(lerp(x0, x1, (i + 0.5) / strips), y1 + 0.06 + reach, wall - 8);
    poly(
      ctx,
      [
        [ix - 1, iy + 2],
        [ix + 1, iy + 2],
        [ix, iy + 5 + (i % 3)],
      ],
      palette.ice,
    );
  }

  // A torch on the front corner, which blazes up when the player is in reach.
  const torch = at(x1 + 0.08, y1 + 0.08, wall - 4);
  stroke(ctx, [torch, [torch[0], torch[1] - 8]], palette.woodDark, 2);
  oval(ctx, torch[0], torch[1] - 8, 2, 1.2, palette.iron);
  if (glow) {
    oval(ctx, torch[0], torch[1] - 13, 11, 11, palette.glow);
    flame(ctx, torch[0], torch[1] - 8.5, 4.5, t, slot.index);
  } else if (open) {
    flame(ctx, torch[0], torch[1] - 8.5, 2.6, t, slot.index);
  }

  // The sign on the roof, with the game's name on it.
  const signAt = at(x0 + s / 2, y0 + s / 2, BOOTH_SIGN_HEIGHT - 6);
  onPlane(ctx, signAt, () => {
    ctx.fillStyle = palette.woodDark;
    ctx.fillRect(-20, 2, 2, 12);
    ctx.fillRect(18, 2, 2, 12);
    if (open) {
      ctx.save();
      ctx.translate(0, -18);
      shield(ctx, 9);
      ctx.restore();
    }
    signBoard(
      ctx,
      name,
      60,
      16,
      open
        ? { board: palette.board, edge: palette.ember, text: palette.gold }
        : { board: palette.ice, edge: palette.closedShade, text: palette.closedShade },
      glow,
    );
    if (open) {
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = Math.sin(t * 5 + i * 1.3) > -0.2 ? palette.fire : palette.emberShade;
        ctx.beginPath();
        ctx.arc(-28 + i * (56 / 7), -10, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
}

// ── Bounds, for clicks and for fading things in front of the player ───────

export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** The screen box a booth and its sign are drawn in. */
export function boothBounds(slot: BoothSlot): Box {
  const c = toScreen(slot.x + 1, slot.y + 1);
  return { left: c.x - 32, right: c.x + 32, top: c.y - BOOTH_SIGN_HEIGHT - 30, bottom: c.y + 18 };
}

const PROP_HEIGHTS: Record<Prop['kind'], number> = {
  'big-top': 110,
  'round-tent': 80,
  'peaked-tent': 56,
  'ferris-wheel': 150,
  carousel: 86,
  wagon: 38,
  cart: 50,
  'ticket-booth': 46,
  bench: 16,
  planter: 22,
  balloons: 52,
  'bunting-pole': 0,
  billboard: BILLBOARD_HEIGHT + 40,
};

/** Roughly the screen box a prop is drawn in. */
export function propBounds(prop: Prop): Box {
  if (prop.kind === 'billboard') return billboardBounds(prop);
  const c = toScreen(prop.x + prop.w / 2, prop.y + prop.h / 2);
  const half = ((prop.w + prop.h) * 16) / 2;
  const footprint = ((prop.w + prop.h) * 8) / 2;
  return {
    left: c.x - half,
    right: c.x + half,
    top: c.y - footprint - PROP_HEIGHTS[prop.kind],
    bottom: c.y + footprint,
  };
}

// ── People ────────────────────────────────────────────────────────────────

export interface Look {
  skin: string;
  hair: string;
  /** The cloak over everything: Night's Watch black, Stark grey or Wildling brown. */
  cloak: string;
  fur: string;
  tunic: string;
  pants: string;
  hood?: string;
  /** A White Walker: ice-pale, with glowing blue eyes. */
  walker?: boolean;
}

/** Which visitor, out of every nine, is a White Walker. */
const WHITE_WALKER = 8;

const WHITE_WALKER_LOOK: Look = {
  skin: palette.ice,
  hair: palette.snowLight,
  cloak: palette.iceDark,
  fur: palette.iceShade,
  tunic: palette.iceShade,
  pants: palette.iceDark,
  walker: true,
};

export function visitorLook(n: number): Look {
  if (n % 9 === WHITE_WALKER) return WHITE_WALKER_LOOK;
  return {
    skin: palette.skins[n % palette.skins.length],
    hair: palette.hairs[(n * 3 + 1) % palette.hairs.length],
    cloak: palette.cloaks[(n * 2 + 1) % palette.cloaks.length],
    fur: palette.furs[n % palette.furs.length],
    tunic: palette.cloaks[(n * 2 + 3) % palette.cloaks.length],
    pants: palette.pants[n % palette.pants.length],
    hood: n % 3 === 0 ? palette.furs[(n + 1) % palette.furs.length] : undefined,
  };
}

/** The player, in the black cloak of the Night's Watch. */
export const PLAYER_LOOK: Look = {
  skin: palette.skins[0],
  hair: palette.hairs[1],
  cloak: palette.black,
  fur: palette.blackShade,
  tunic: palette.blackShade,
  pants: palette.black,
};

export function drawWalker(ctx: Ctx, walker: Walker, look: Look, player = false, t = 0) {
  const p = toScreen(walker.x, walker.y);
  const swing = walker.walking ? Math.sin(walker.stride * Math.PI * 2.2) : 0;
  person(ctx, p.x, p.y, look, {
    swing,
    back: walker.facing === 'back',
    dir: walker.flipped ? -1 : 1,
    player,
    t,
  });
}

const GHOST_LEGS = [-4, -2.5, 3, 4.5] as const;

/** How long, in seconds, Ghost takes to pad along the front hedge. */
export const GHOST_WALK = 14;

/**
 * Ghost, Jon Snow's white direwolf with red eyes, padding along the front of
 * the hedge. `progress` runs from 0 to 1 along the walk; when `calm`, he sits
 * still part of the way along and fades in and out instead.
 */
export function drawGhost(ctx: Ctx, map: MidwayMap, progress: number, t: number, calm: boolean) {
  const along = calm ? 0.3 : progress;
  const [x, y] = at(lerp(1, map.width - 1, along), map.height + 0.35);
  ctx.globalAlpha = Math.min(1, progress * 12, (1 - progress) * 12);
  oval(ctx, x, y, 8, 2.5, palette.shadow);
  const step = calm ? 0 : Math.sin(t * 9) * 1.6;
  for (let i = 0; i < 4; i++) {
    const lx = GHOST_LEGS[i];
    const swing = i % 3 === 0 ? step : -step;
    stroke(
      ctx,
      [
        [x + lx, y - 6],
        [x + lx + swing, y],
      ],
      palette.ghostShade,
      1.8,
    );
  }
  // The tail, then the body and the head, which faces the way he walks.
  stroke(
    ctx,
    [
      [x - 6, y - 8],
      [x - 10, y - 6 + step * 0.3],
    ],
    palette.ghost,
    2.2,
  );
  oval(ctx, x, y - 8, 7, 3.4, palette.ghost);
  oval(ctx, x + 1, y - 7, 5, 2, palette.ghostShade);
  wolfHead(ctx, x + 7, y - 12, 3, palette.ghost);
  oval(ctx, x + 8, y - 12.6, 0.6, 0.6, palette.ghostEyes);
  ctx.globalAlpha = 1;
}

/** The Night King, waiting in the Wall's gate with glowing blue eyes, `alpha` faded. */
export function drawNightKing(ctx: Ctx, map: MidwayMap, alpha: number) {
  if (alpha <= 0) return;
  const [x, y] = at(map.avenueX + 0.95, map.height - 0.55);
  ctx.globalAlpha = alpha;
  oval(ctx, x, y - 20, 12, 10, palette.walkerGlow);
  person(ctx, x, y, WHITE_WALKER_LOOK, { dir: 0 });
  // A crown of ice.
  for (let i = -2; i <= 2; i++)
    poly(
      ctx,
      [
        [x + i * 1.8 - 0.8, y - 24],
        [x + i * 1.8 + 0.8, y - 24],
        [x + i * 1.8, y - 27.5 + Math.abs(i) * 0.8],
      ],
      palette.ice,
    );
  ctx.globalAlpha = 1;
}

// ── The gate ──────────────────────────────────────────────────────────────

const ARCH_HEIGHT = 66;
const ARCH_LEFT = -0.45;
const ARCH_RIGHT = 2.2;

export function archBounds(map: MidwayMap): Box {
  const y = map.height - 1;
  const left = toScreen(map.avenueX + ARCH_LEFT - 0.6, y + 0.3);
  const right = toScreen(map.avenueX + ARCH_RIGHT + 0.8, y - 0.3);
  return { left: left.x, right: right.x, top: right.y - ARCH_HEIGHT - 40, bottom: left.y };
}

/** The gate in the Wall: towering blocks of ice, a lintel hung with icicles, and the sign. */
export function drawArch(ctx: Ctx, map: MidwayMap, t: number) {
  const y = map.height - 0.75;
  const left = map.avenueX + ARCH_LEFT;
  const right = map.avenueX + ARCH_RIGHT;
  for (const px of [left, right]) {
    box(
      ctx,
      px - 0.1,
      y - 0.2,
      0.46,
      0.4,
      0,
      ARCH_HEIGHT,
      palette.snowLight,
      palette.ice,
      palette.iceShade,
    );
    // Cracks in the ice.
    stroke(
      ctx,
      [at(px, y + 0.2, 12), at(px + 0.15, y + 0.2, 24), at(px + 0.08, y + 0.2, 38)],
      palette.iceShade,
      0.8,
    );
    stroke(
      ctx,
      [at(px + 0.36, y + 0.1, 30), at(px + 0.36, y - 0.05, 44), at(px + 0.36, y + 0.02, 52)],
      palette.iceDark,
      0.8,
    );
  }
  const x0 = left - 0.1;
  const x1 = right + 0.36;
  box(
    ctx,
    x0,
    y - 0.2,
    x1 - x0,
    0.4,
    ARCH_HEIGHT - 16,
    16,
    palette.snowLight,
    palette.ice,
    palette.iceShade,
  );
  for (let i = 0; i < 16; i++) {
    const [ix, iy] = at(lerp(x0, x1, (i + 0.5) / 16), y + 0.2, ARCH_HEIGHT - 16);
    poly(
      ctx,
      [
        [ix - 1.6, iy],
        [ix + 1.6, iy],
        [ix, iy + 4 + hash(i, 9) * 6],
      ],
      palette.ice,
    );
  }
  const centre = at((left + right + 0.26) / 2, y + 0.2, ARCH_HEIGHT - 4);
  onPlane(ctx, centre, () => {
    // A white direwolf on Stark grey, above the sign.
    ctx.fillStyle = palette.stark;
    ctx.beginPath();
    ctx.arc(0, -20, 11, 0, Math.PI * 2);
    ctx.fill();
    wolfHead(ctx, -1, -18, 4.6, palette.white);
    signBoard(ctx, 'WINTERFELL CARNIVAL', 104, 20, {
      board: palette.black,
      edge: palette.ember,
      text: palette.fire,
    });
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = Math.sin(t * 5 - i * 0.8) > 0 ? palette.fire : palette.emberShade;
      ctx.beginPath();
      ctx.arc(-48 + i * (96 / 13), 13.5, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
    // The Stark words, in small letters under the sign.
    ctx.translate(0, 21);
    signBoard(ctx, 'WINTER IS COMING', 62, 8, {
      board: palette.black,
      edge: palette.stark,
      text: palette.white,
    });
  });
  // A torch and a Night's Watch banner on top of each block.
  for (const [n, px] of [left, right].entries()) {
    const top = at(px + 0.13, y, ARCH_HEIGHT);
    flame(ctx, top[0] + 6, top[1] - 1, 4, t, n * 3);
    flag(ctx, top[0] - 4, top[1], t + px, palette.black, 1.2);
  }
}

// ── The sky ───────────────────────────────────────────────────────────────

export interface Cloud {
  x: number;
  y: number;
  size: number;
  speed: number;
}

/** A long, low snow cloud with a darker belly. */
export function drawCloud(ctx: Ctx, x: number, y: number, size: number) {
  ctx.fillStyle = palette.cloud;
  ctx.beginPath();
  ctx.roundRect(x - 36 * size, y - 7 * size, 72 * size, 11 * size, 5 * size);
  ctx.arc(x - 18 * size, y - 7 * size, 9 * size, 0, Math.PI * 2);
  ctx.arc(x + 2 * size, y - 10 * size, 12 * size, 0, Math.PI * 2);
  ctx.arc(x + 20 * size, y - 6 * size, 8 * size, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = palette.cloudShade;
  ctx.beginPath();
  ctx.roundRect(x - 36 * size, y - 1 * size, 72 * size, 5 * size, 2.5 * size);
  ctx.fill();
}

export interface Floater {
  x: number;
  y: number;
  age: number;
  color: string;
}

/** Ravens taking off from the midway, flying up and away with messages. */
export function drawFloaters(ctx: Ctx, floaters: readonly Floater[]) {
  for (const f of floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, 6 - f.age));
    const x = f.x + Math.sin(f.age * 2) * 3 + f.age * 6;
    const beat = Math.sin(f.age * 14) * 4;
    poly(
      ctx,
      [
        [x - 1, f.y],
        [x - 8, f.y - 2 - beat],
        [x - 3, f.y + 1],
      ],
      f.color,
    );
    poly(
      ctx,
      [
        [x + 1, f.y],
        [x + 8, f.y - 2 - beat],
        [x + 3, f.y + 1],
      ],
      f.color,
    );
    oval(ctx, x, f.y + 0.5, 3, 1.8, f.color);
    oval(ctx, x + 2.6, f.y - 0.6, 1.4, 1.3, f.color);
    poly(
      ctx,
      [
        [x - 2.5, f.y + 0.5],
        [x - 5, f.y + 2.5],
        [x - 4.5, f.y - 0.5],
      ],
      f.color,
    );
  }
  ctx.globalAlpha = 1;
}

/** How many flakes of snow fall over the midway. */
const SNOWFLAKES = 140;

/**
 * Snow falling over the whole view, `width` by `height` screen pixels. Each
 * flake's place comes from `hash`, and `t` moves it, so nothing is allocated
 * from frame to frame.
 */
export function drawSnow(
  ctx: Ctx,
  t: number,
  width: number,
  height: number,
  flakes = SNOWFLAKES,
  seed = 0,
  wind = 1,
) {
  const w = width + 20;
  const h = height + 20;
  ctx.fillStyle = palette.snowfall;
  ctx.beginPath();
  for (let n = 0; n < flakes; n++) {
    const i = n + seed;
    const fall = (14 + hash(i, 4) * 26) * (1 + (wind - 1) * 0.3);
    const drift = (6 + hash(i, 3) * 10) * wind;
    const x = (((hash(i, 1) * w + t * drift + Math.sin(t * 0.9 + i) * 8) % w) + w) % w;
    const y = (hash(i, 2) * h + t * fall) % h;
    const r = 0.8 + hash(i, 5) * 1.6;
    ctx.moveTo(x - 10 + r, y - 10);
    ctx.arc(x - 10, y - 10, r, 0, Math.PI * 2);
  }
  ctx.fill();
}

/** How many more flakes a blizzard adds, and how hard its wind blows. */
export const BLIZZARD = { flakes: 420, seed: 1000, wind: 7 };

/** A banner of gold on black, centred on (x, y) in screen pixels. */
export function drawBanner(ctx: Ctx, text: string, x: number, y: number) {
  ctx.font = canvasFont('title', 'bold');
  const width = ctx.measureText(text).width + 84;
  const height = theme.font.title + 28;
  ctx.fillStyle = palette.black;
  ctx.strokeStyle = palette.gold;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y - height / 2, width, height, 6);
  ctx.fill();
  ctx.stroke();
  wolfHead(ctx, x - width / 2 + 18, y + 2, 6, palette.white);
  wolfHead(ctx, x + width / 2 - 18, y + 2, 6, palette.white, -1);
  ctx.fillStyle = palette.gold;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 2);
}

// ── Everything else ───────────────────────────────────────────────────────

export function drawProp(ctx: Ctx, prop: Prop, t: number, dragonScene?: DragonScene) {
  switch (prop.kind) {
    case 'big-top':
      return bigTop(ctx, prop, t);
    case 'round-tent': {
      const colors = TENT_COLORS[prop.variant % TENT_COLORS.length];
      return roundTent(
        ctx,
        prop.x + prop.w / 2,
        prop.y + prop.h / 2,
        1.55,
        30,
        34,
        colors,
        t,
        prop.variant % 2 ? palette.dragon : palette.stark,
      );
    }
    case 'peaked-tent':
      return peakedTent(ctx, prop, t);
    case 'ferris-wheel':
      return ferrisWheel(ctx, prop, t, dragonScene);
    case 'carousel':
      return carousel(ctx, prop, t);
    case 'wagon':
      return wagon(ctx, prop);
    case 'cart':
      return cart(ctx, prop, t);
    case 'ticket-booth':
      return ticketBooth(ctx, prop, t);
    case 'bench':
      return bench(ctx, prop);
    case 'planter':
      return planter(ctx, prop, t);
    case 'balloons':
      return balloons(ctx, prop, t);
    case 'bunting-pole':
      return buntingPole(ctx, prop);
    case 'billboard':
      return billboard(ctx, prop, t);
  }
}

export function drawBooth(ctx: Ctx, slot: BoothSlot, name: string, t: number, glow: boolean) {
  booth(ctx, slot, name, t, glow);
}

/** A rounded callout with a line of text, pointing down at a screen point. */
export function label(ctx: Ctx, text: string, x: number, y: number) {
  const { colors, radius } = theme;
  ctx.font = canvasFont('small', 'bold');
  const width = ctx.measureText(text).width + 22;
  const height = theme.font.small + 14;
  ctx.fillStyle = colors.background;
  ctx.strokeStyle = colors.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y - height / 2, width, height, Math.min(radius, height / 2));
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 6, y + height / 2);
  ctx.lineTo(x + 6, y + height / 2);
  ctx.lineTo(x, y + height / 2 + 7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = colors.accent;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
}
