// All art is drawn in code (canvas paths). No image files.
import { PAL } from "./config.js";
import { TAU, clamp, lerp, mix, rgba, rng, makeCanvas } from "./util.js";

const OUT = PAL.outline;

export function ell(c, x, y, rx, ry, rot = 0) { c.beginPath(); c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, TAU); }
export function circ(c, x, y, r) { c.beginPath(); c.arc(x, y, Math.max(0.01, r), 0, TAU); }
export function rr(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
}

// ── paper grain ────────────────────────────────────────────
let _grain = null;
export function grainPattern(c) {
  if (!_grain) {
    _grain = makeCanvas(160, 160);
    const g = _grain.getContext("2d");
    const im = g.createImageData(160, 160);
    const R = rng(7);
    for (let i = 0; i < im.data.length; i += 4) {
      const v = R();
      im.data[i] = 110; im.data[i + 1] = 70; im.data[i + 2] = 40;
      im.data[i + 3] = v < 0.45 ? v * 46 : v > 0.97 ? 30 : 0;
    }
    g.putImageData(im, 0, 0);
  }
  return c.createPattern(_grain, "repeat");
}
function finish(c, x0, y0, x1, y1, vig = 0.32) {
  c.save();
  c.fillStyle = grainPattern(c);
  c.globalAlpha = 0.55;
  c.fillRect(x0, y0, x1 - x0, y1 - y0);
  c.restore();
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const v = c.createRadialGradient(cx, cy * 0.9, Math.min(x1 - x0, y1 - y0) * 0.35, cx, cy, Math.max(x1 - x0, y1 - y0) * 0.75);
  v.addColorStop(0, "rgba(90,40,20,0)");
  v.addColorStop(1, `rgba(90,40,20,${vig})`);
  c.fillStyle = v; c.fillRect(x0, y0, x1 - x0, y1 - y0);
}

// ── DUCKS ──────────────────────────────────────────────────
function foot(c, x, y) {
  c.fillStyle = "#F39A3B"; c.strokeStyle = OUT; c.lineWidth = 2.5;
  ell(c, x, y, 15, 7); c.fill(); c.stroke();
  c.strokeStyle = "#C9661F"; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(x - 5, y - 2); c.lineTo(x - 7, y + 4); c.moveTo(x + 5, y - 2); c.lineTo(x + 7, y + 4); c.stroke();
}
function wing(c, x, y, side, flap, col) {
  c.save(); c.translate(x, y); c.rotate(side * (0.45 + flap));
  const g = c.createLinearGradient(0, -20, 0, 22);
  g.addColorStop(0, mix(col, "#FFFFFF", 0.25)); g.addColorStop(1, mix(col, OUT, 0.22));
  c.fillStyle = g; c.strokeStyle = OUT; c.lineWidth = 3;
  ell(c, 0, 4, 12, 22); c.fill(); c.stroke();
  c.strokeStyle = rgba(OUT, 0.35); c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(-4 * side, 12); c.quadraticCurveTo(0, 18, 4 * side, 14); c.stroke();
  c.restore();
}
function eye(c, x, y, blink, mood, ring, lidCol, big) {
  if (ring) { c.fillStyle = "#FFF3DC"; ell(c, x, y, 9.5, 11.5); c.fill(); }
  if (blink > 0.85) {
    c.strokeStyle = "#3A2216"; c.lineWidth = 3; c.lineCap = "round";
    c.beginPath(); c.moveTo(x - 6, y + 1); c.quadraticCurveTo(x, y + 4, x + 6, y + 1); c.stroke();
    return;
  }
  const sy = 1 - blink * 0.9;
  c.save(); c.translate(x, y); c.scale(big ? 1.08 : 1, sy * (big ? 1.08 : 1));
  const g = c.createRadialGradient(0, 3, 1, 0, 0, 9);
  g.addColorStop(0, "#6B3C26"); g.addColorStop(1, "#2E1A10");
  c.fillStyle = g; ell(c, 0, 0, 6.6, 8.6); c.fill();
  // catchlights: one big + one small (Nadda: eyes must sparkle)
  c.fillStyle = "#FFFFFF";
  ell(c, 2.3, -3.3, 2.9, 3.2); c.fill();
  circ(c, -2.3, 3.4, 1.45); c.fill();
  c.restore();
  if (mood === "meh") {
    c.fillStyle = lidCol; c.strokeStyle = "#3A2216"; c.lineWidth = 2;
    c.beginPath(); c.rect(x - 8.5, y - 11, 17, 8.5); c.fill();
    c.beginPath(); c.moveTo(x - 7, y - 2.5); c.lineTo(x + 7, y - 2.5); c.stroke();
  }
}
function beak(c, x, y, mouth, mood) {
  const col = "#F7A341";
  c.lineWidth = 2.5; c.strokeStyle = OUT;
  if (mouth > 0.05) {
    c.fillStyle = "#9C3E2E"; ell(c, x, y + 4 + mouth * 3, 10, 3 + mouth * 5); c.fill();
    c.fillStyle = "#F07E7E"; ell(c, x, y + 6 + mouth * 5, 5, 1.6 + mouth * 2); c.fill();
    c.fillStyle = mix(col, OUT, 0.12); ell(c, x, y + 6 + mouth * 7, 12, 4.5); c.fill(); c.stroke();
  } else if (mood === "meh") {
    c.fillStyle = mix(col, OUT, 0.12); ell(c, x, y + 5, 11, 3.5); c.fill(); c.stroke();
  }
  const g = c.createLinearGradient(0, y - 8, 0, y + 7);
  g.addColorStop(0, "#FFC46B"); g.addColorStop(1, "#EE8A2E");
  c.fillStyle = g; ell(c, x, y, 15.5, 7.5); c.fill(); c.stroke();
  c.fillStyle = "#C9661F"; circ(c, x - 4.5, y - 2.4, 1.1); c.fill(); circ(c, x + 4.5, y - 2.4, 1.1); c.fill();
  c.fillStyle = "rgba(255,255,255,.55)"; ell(c, x - 6, y - 3.4, 4.2, 1.6, -0.15); c.fill();
}

function hatChef(c, t) {
  c.lineWidth = 6; c.strokeStyle = OUT;
  const puffs = [[-22, -166, 17], [0, -180, 22], [22, -166, 17], [-11, -172, 17], [11, -172, 17]];
  puffs.forEach(([x, y, r]) => { circ(c, x, y, r); c.stroke(); });
  rr(c, -30, -158, 60, 18, 6); c.stroke();
  c.fillStyle = "#FFFDF6";
  puffs.forEach(([x, y, r]) => { circ(c, x, y, r); c.fill(); });
  const g = c.createLinearGradient(0, -158, 0, -140);
  g.addColorStop(0, "#FFFFFF"); g.addColorStop(1, "#EADFCB");
  c.fillStyle = g; rr(c, -30, -158, 60, 18, 6); c.fill();
  c.strokeStyle = rgba(OUT, 0.25); c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(-10, -156); c.lineTo(-10, -142); c.moveTo(10, -156); c.lineTo(10, -142); c.stroke();
  c.fillStyle = "rgba(255,255,255,.8)"; ell(c, -6, -188, 7, 4, -0.4); c.fill();
}
function hatStraw(c) {
  c.lineWidth = 3; c.strokeStyle = OUT;
  const g = c.createLinearGradient(0, -156, 0, -126);
  g.addColorStop(0, "#F6D888"); g.addColorStop(1, "#D9AE52");
  c.fillStyle = g; ell(c, 0, -140, 66, 15); c.fill(); c.stroke();
  c.strokeStyle = rgba("#9C7330", 0.45); c.lineWidth = 1.2;
  for (let i = 0; i < 3; i++) { ell(c, 0, -140, 58 - i * 12, 12 - i * 2.4); c.stroke(); }
  c.fillStyle = g; c.strokeStyle = OUT; c.lineWidth = 3;
  c.beginPath(); c.moveTo(-31, -143); c.bezierCurveTo(-33, -180, 33, -180, 31, -143);
  c.quadraticCurveTo(0, -136, -31, -143); c.fill(); c.stroke();
  c.fillStyle = PAL.deepCoral;
  c.beginPath(); c.moveTo(-31, -145); c.quadraticCurveTo(0, -138, 31, -145); c.lineTo(31.6, -152); c.quadraticCurveTo(0, -145, -31.6, -152); c.closePath(); c.fill();
  c.fillStyle = PAL.pepper; c.strokeStyle = "#4C8A2C"; c.lineWidth = 1.5;
  ell(c, 22, -152, 7, 3.5, -0.6); c.fill(); c.stroke();
  c.fillStyle = "rgba(255,255,255,.45)"; ell(c, -12, -166, 9, 4, -0.3); c.fill();
}
function hatHelmet(c, t) {
  // plume behind/above
  const sw = Math.sin(t * 2.2) * 0.12;
  c.save(); c.translate(0, -164); c.rotate(sw);
  const feathers = [[-0.5, 38], [0, 46], [0.45, 40], [0.9, 30]];
  feathers.forEach(([a, len], i) => {
    c.save(); c.rotate(a * 0.6 - 0.3);
    c.fillStyle = i % 2 ? "#E8573F" : PAL.tomato; c.strokeStyle = OUT; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-12, -len * 0.5, 4, -len * 0.9, 14, -len);
    c.bezierCurveTo(16, -len * 0.6, 10, -len * 0.2, 0, 0); c.fill(); c.stroke();
    c.restore();
  });
  c.restore();
  // dome
  const g = c.createLinearGradient(-50, -170, 50, -100);
  g.addColorStop(0, "#F4F6F7"); g.addColorStop(0.45, "#C9CED2"); g.addColorStop(1, "#8F969C");
  c.fillStyle = g; c.strokeStyle = OUT; c.lineWidth = 3;
  c.beginPath(); c.moveTo(-52, -112); c.arc(0, -116, 52, Math.PI + 0.08, -0.08); c.lineTo(52, -112);
  c.quadraticCurveTo(0, -104, -52, -112); c.fill(); c.stroke();
  // cheek guards
  [-1, 1].forEach((s) => {
    rr(c, s > 0 ? 38 : -52, -118, 14, 30, 6); c.fill(); c.stroke();
  });
  // brow band
  const b = c.createLinearGradient(0, -126, 0, -110);
  b.addColorStop(0, "#DADFE2"); b.addColorStop(1, "#9AA1A7");
  c.fillStyle = b; rr(c, -55, -126, 110, 15, 7); c.fill(); c.stroke();
  c.fillStyle = PAL.gold;
  [-40, -20, 0, 20, 40].forEach((x) => { circ(c, x, -118.5, 2.4); c.fill(); });
  // crest ridge
  c.fillStyle = "#B7BDC2"; rr(c, -5, -168, 10, 44, 5); c.fill(); c.stroke();
  c.fillStyle = "rgba(255,255,255,.7)"; ell(c, -22, -150, 12, 6, -0.6); c.fill();
}
function glasses(c, ey, lx) {
  c.strokeStyle = "#8A5A2B"; c.lineWidth = 2.8;
  c.fillStyle = "rgba(255,255,255,.16)";
  [-15, 15].forEach((x) => { circ(c, x + lx, ey, 12); c.fill(); c.stroke(); });
  c.beginPath(); c.moveTo(-3 + lx, ey - 1); c.quadraticCurveTo(lx, ey - 5, 3 + lx, ey - 1); c.stroke();
  c.beginPath(); c.moveTo(-27 + lx, ey - 2); c.lineTo(-37, ey - 6); c.moveTo(27 + lx, ey - 2); c.lineTo(37, ey - 6); c.stroke();
  c.strokeStyle = "rgba(255,255,255,.75)"; c.lineWidth = 1.6;
  [-15, 15].forEach((x) => { c.beginPath(); c.arc(x + lx, ey, 8.5, Math.PI * 1.1, Math.PI * 1.45); c.stroke(); });
}
function outfit(c, look, t) {
  c.lineWidth = 2.5; c.strokeStyle = OUT;
  if (look.outfit === "apron") {
    // red scarf + mint apron
    c.fillStyle = "#8FD0B4"; rr(c, -30, -74, 60, 62, 16); c.fill(); c.stroke();
    c.strokeStyle = "rgba(255,255,255,.8)"; c.setLineDash([3, 3]); c.lineWidth = 1.6;
    rr(c, -14, -44, 28, 16, 5); c.stroke(); c.setLineDash([]);
    c.fillStyle = PAL.tomato; c.strokeStyle = OUT; c.lineWidth = 2.5;
    rr(c, -33, -88, 66, 14, 7); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(8, -78); c.lineTo(22, -60); c.lineTo(28, -72); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(6, -78); c.lineTo(6, -58); c.lineTo(17, -64); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "rgba(255,255,255,.35)"; rr(c, -26, -86, 30, 4, 2); c.fill();
  } else if (look.outfit === "overalls") {
    c.fillStyle = "#9A7650"; rr(c, -28, -70, 56, 54, 14); c.fill(); c.stroke();
    c.lineWidth = 6; c.strokeStyle = "#9A7650"; c.lineCap = "round";
    c.beginPath(); c.moveTo(-20, -68); c.lineTo(-30, -88); c.moveTo(20, -68); c.lineTo(30, -88); c.stroke();
    c.fillStyle = PAL.gold; c.strokeStyle = OUT; c.lineWidth = 1.5;
    circ(c, -18, -62, 3.5); c.fill(); c.stroke(); circ(c, 18, -62, 3.5); c.fill(); c.stroke();
    c.strokeStyle = "rgba(255,240,210,.7)"; c.setLineDash([3, 3]); c.lineWidth = 1.4;
    rr(c, -12, -50, 24, 16, 4); c.stroke(); c.setLineDash([]);
    // a wheat sprig in the pocket
    c.strokeStyle = "#C99A3A"; c.lineWidth = 2;
    c.beginPath(); c.moveTo(6, -48); c.lineTo(12, -70); c.stroke();
    c.fillStyle = "#E8C46A"; for (let i = 0; i < 4; i++) { ell(c, 12 - i * 1.4 + 2, -70 + i * 5, 2.5, 4, 0.3); c.fill(); }
  } else if (look.outfit === "shawl") {
    const g = c.createLinearGradient(0, -86, 0, -20);
    g.addColorStop(0, "#E9BC4E"); g.addColorStop(1, "#C9932C");
    c.fillStyle = g;
    c.beginPath(); c.moveTo(-54, -78); c.quadraticCurveTo(0, -66, 54, -78);
    c.quadraticCurveTo(52, -62, 40, -56); c.quadraticCurveTo(10, -36, 0, -18);
    c.quadraticCurveTo(-10, -36, -40, -56); c.quadraticCurveTo(-52, -62, -54, -78); c.closePath();
    c.fill(); c.stroke();
    c.fillStyle = "rgba(255,240,200,.45)";
    for (let r = 0; r < 4; r++) for (let i = -4 + r; i <= 4 - r; i++) { circ(c, i * 9, -66 + r * 10, 1.8); c.fill(); }
    c.strokeStyle = "#B07E22"; c.lineWidth = 1.6;
    for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * 2.5, -18); c.lineTo(i * 3.5, -10); c.stroke(); }
    c.fillStyle = PAL.heart; c.strokeStyle = OUT; c.lineWidth = 2;
    circ(c, 0, -70, 5); c.fill(); c.stroke();
  } else if (look.outfit === "cape-front") {
    c.fillStyle = PAL.gold; c.strokeStyle = OUT; c.lineWidth = 2;
    circ(c, -16, -82, 5); c.fill(); c.stroke(); circ(c, 16, -82, 5); c.fill(); c.stroke();
    c.strokeStyle = "#B08A2A"; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-11, -82); c.quadraticCurveTo(0, -76, 11, -82); c.stroke();
  }
}
function cape(c, t) {
  const sw = Math.sin(t * 1.6) * 3;
  const g = c.createLinearGradient(0, -90, 0, 0);
  g.addColorStop(0, "#D9533C"); g.addColorStop(1, "#A8321F");
  c.fillStyle = g; c.strokeStyle = OUT; c.lineWidth = 3;
  c.beginPath(); c.moveTo(-36, -88); c.lineTo(36, -88);
  c.quadraticCurveTo(58 + sw, -40, 66 + sw, -6); c.quadraticCurveTo(0, 6, -66 - sw, -6);
  c.quadraticCurveTo(-58 - sw, -40, -36, -88); c.closePath(); c.fill(); c.stroke();
}

/**
 * Draw a front-facing chubby duck. Origin = feet on the ground.
 * o: {x,y,scale,t,blink,mouth,tilt,sq,flap,mood,walk,lookX,bigEyes}
 */
export function drawDuck(c, look, o) {
  const t = o.t || 0;
  c.save();
  c.translate(o.x, o.y);
  c.rotate(o.tilt || 0);
  const sq = o.sq || 0;
  c.scale(o.scale * (1 + sq), o.scale * (1 - sq));
  c.lineJoin = "round"; c.lineCap = "round";
  c.fillStyle = "rgba(107,62,42,.22)"; ell(c, 0, 2, 52, 9); c.fill();
  const body = look.body, head = look.head || look.body;
  if (look.outfit === "cape") cape(c, t);
  const fw = o.walk ? Math.sin(o.walk) * 5 : 0;
  foot(c, -19, -3 - Math.max(0, fw)); foot(c, 19, -3 - Math.max(0, -fw));
  // merged silhouette outline: stroke both shapes, then fill both
  c.lineWidth = 6; c.strokeStyle = OUT;
  ell(c, 0, -52, 55, 47); c.stroke();
  circ(c, 0, -112, 40); c.stroke();
  let g = c.createRadialGradient(-20, -78, 6, 0, -50, 66);
  g.addColorStop(0, mix(body, "#FFFFFF", 0.5)); g.addColorStop(0.55, body); g.addColorStop(1, mix(body, OUT, 0.3));
  c.fillStyle = g; ell(c, 0, -52, 55, 47); c.fill();
  g = c.createRadialGradient(-14, -130, 4, 0, -112, 46);
  g.addColorStop(0, mix(head, "#FFFFFF", 0.45)); g.addColorStop(0.6, head); g.addColorStop(1, mix(head, OUT, 0.3));
  c.fillStyle = g; circ(c, 0, -112, 40); c.fill();
  // tummy light
  c.fillStyle = "rgba(255,255,255,.2)"; ell(c, 4, -40, 32, 25); c.fill();
  if (look.ring) {
    c.strokeStyle = "#FFF6E6"; c.lineWidth = 5;
    c.beginPath(); c.ellipse(0, -80, 31, 6, 0, 0.15, Math.PI - 0.15); c.stroke();
  }
  if (!look.hat && look.tuft !== "curl") {
    c.strokeStyle = OUT; c.lineWidth = 2.6; c.fillStyle = mix(head, "#FFFFFF", 0.2);
    c.beginPath(); c.moveTo(-4, -150); c.quadraticCurveTo(-8, -164, 2, -166); c.quadraticCurveTo(-2, -158, 4, -151); c.fill(); c.stroke();
  }
  if (look.tuft === "curl") {
    c.fillStyle = "#EFE9E1"; c.strokeStyle = OUT; c.lineWidth = 2.5;
    ell(c, 0, -152, 15, 11); c.fill(); c.stroke();
    c.strokeStyle = rgba(OUT, 0.4); c.lineWidth = 1.4;
    c.beginPath(); c.arc(0, -152, 6, 0.3, 4.5); c.stroke();
    // lavender flower
    c.fillStyle = PAL.lavender; c.strokeStyle = OUT; c.lineWidth = 1.5;
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; circ(c, 14 + Math.cos(a) * 4, -158 + Math.sin(a) * 4, 3.2); c.fill(); c.stroke(); }
    c.fillStyle = PAL.gold; circ(c, 14, -158, 2.4); c.fill();
  }
  outfit(c, look, t);
  if (look.outfit === "cape") outfit(c, { outfit: "cape-front" }, t);
  const flap = o.flap || 0;
  wing(c, -51, -60, -1, flap, body);
  wing(c, 51, -60, 1, flap, body);
  // face
  const ey = look.hat === "helmet" ? -100 : -114;
  const lx = (o.lookX || 0) * 4;
  c.fillStyle = rgba(PAL.heart, 0.9);
  ell(c, -26 + lx, ey + 14, 8, 5); c.fill(); ell(c, 26 + lx, ey + 14, 8, 5); c.fill();
  const blink = o.blink || 0;
  eye(c, -15 + lx, ey, blink, o.mood, look.ring, head, o.bigEyes);
  eye(c, 15 + lx, ey, blink, o.mood, look.ring, head, o.bigEyes);
  beak(c, lx, ey + 16, o.mouth || 0, o.mood);
  if (look.glasses) glasses(c, ey, lx);
  if (look.hat === "chef") hatChef(c, t);
  else if (look.hat === "straw") hatStraw(c);
  else if (look.hat === "helmet") hatHelmet(c, t);
  c.restore();
}

// ── TOPPINGS ───────────────────────────────────────────────
export function drawTopping(c, type, x, y, r, rot = 0) {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.lineJoin = "round"; c.lineCap = "round";
  if (type === "pepper") {
    const N = 40;
    c.beginPath();
    for (let i = 0; i <= N; i++) { const a = (i / N) * TAU, q = r * (1 + 0.14 * Math.cos(4 * a)); i ? c.lineTo(Math.cos(a) * q, Math.sin(a) * q) : c.moveTo(q, 0); }
    for (let i = N; i >= 0; i--) { const a = (i / N) * TAU, q = r * 0.58 * (1 + 0.14 * Math.cos(4 * a)); i === N ? c.moveTo(Math.cos(a) * q, Math.sin(a) * q) : c.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
    const g = c.createRadialGradient(-r * 0.4, -r * 0.4, 1, 0, 0, r * 1.2);
    g.addColorStop(0, "#A8DA6A"); g.addColorStop(1, "#5E9E33");
    c.fillStyle = g; c.fill("evenodd");
    c.strokeStyle = "#3F7A24"; c.lineWidth = Math.max(1, r * 0.13); c.stroke();
    c.strokeStyle = "rgba(230,255,190,.85)"; c.lineWidth = r * 0.12;
    c.beginPath(); c.arc(0, 0, r * 0.8, Math.PI * 1.05, Math.PI * 1.45); c.stroke();
  } else if (type === "corn") {
    const ks = [[-0.42, 0.22], [0.42, 0.22], [0, -0.4]];
    ks.forEach(([kx, ky], i) => {
      const s = r * 0.64;
      const g = c.createLinearGradient(0, ky * r - s / 2, 0, ky * r + s / 2);
      g.addColorStop(0, "#FFE58F"); g.addColorStop(1, "#F2B33A");
      c.fillStyle = g; rr(c, kx * r - s / 2, ky * r - s / 2, s, s * 0.95, s * 0.36); c.fill();
      c.strokeStyle = "#C47F22"; c.lineWidth = Math.max(1, r * 0.1); c.stroke();
      c.fillStyle = "rgba(255,255,255,.85)"; ell(c, kx * r - s * 0.15, ky * r - s * 0.18, s * 0.16, s * 0.1); c.fill();
    });
  } else if (type === "tomato") {
    c.fillStyle = "#E04A35"; circ(c, 0, 0, r); c.fill();
    c.strokeStyle = "#A42E1E"; c.lineWidth = Math.max(1, r * 0.12); c.stroke();
    c.fillStyle = "#F06A51"; circ(c, 0, 0, r * 0.78); c.fill();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + 0.3;
      c.fillStyle = "#F9A27C"; ell(c, Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, r * 0.2, r * 0.13, a); c.fill();
      c.fillStyle = "#FFE3A0"; circ(c, Math.cos(a) * r * 0.44, Math.sin(a) * r * 0.44, r * 0.06); c.fill();
    }
    c.fillStyle = "#F7B39A"; circ(c, 0, 0, r * 0.14); c.fill();
    c.fillStyle = "rgba(255,255,255,.6)"; ell(c, -r * 0.42, -r * 0.5, r * 0.26, r * 0.12, -0.6); c.fill();
  } else if (type === "mushroom") {
    c.fillStyle = "#F2E4CE"; c.strokeStyle = "#8A6446"; c.lineWidth = Math.max(1, r * 0.12);
    c.beginPath();
    c.moveTo(-r, 0); c.bezierCurveTo(-r, -r * 1.05, r, -r * 1.05, r, 0);
    c.quadraticCurveTo(r * 0.6, r * 0.12, r * 0.34, r * 0.1);
    c.lineTo(r * 0.36, r * 0.82); c.quadraticCurveTo(0, r * 1.0, -r * 0.36, r * 0.82);
    c.lineTo(-r * 0.34, r * 0.1); c.quadraticCurveTo(-r * 0.6, r * 0.12, -r, 0); c.closePath();
    c.fill(); c.stroke();
    c.strokeStyle = "#B08A66"; c.lineWidth = r * 0.16;
    c.beginPath(); c.moveTo(-r * 0.86, -r * 0.08); c.bezierCurveTo(-r * 0.8, -r * 0.88, r * 0.8, -r * 0.88, r * 0.86, -r * 0.08); c.stroke();
    c.strokeStyle = "rgba(160,120,90,.45)"; c.lineWidth = r * 0.06;
    for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * r * 0.16, -r * 0.05); c.lineTo(i * r * 0.1, -r * 0.45); c.stroke(); }
    c.fillStyle = "rgba(255,255,255,.7)"; ell(c, -r * 0.4, -r * 0.5, r * 0.2, r * 0.09, -0.5); c.fill();
  } else if (type === "basil") {
    const g = c.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, "#6CC04F"); g.addColorStop(1, "#3A8030");
    c.fillStyle = g; c.strokeStyle = "#2E6A25"; c.lineWidth = Math.max(1, r * 0.11);
    c.beginPath(); c.moveTo(0, -r * 1.1);
    c.bezierCurveTo(r * 0.85, -r * 0.6, r * 0.75, r * 0.5, 0, r * 1.05);
    c.bezierCurveTo(-r * 0.75, r * 0.5, -r * 0.85, -r * 0.6, 0, -r * 1.1); c.closePath();
    c.fill(); c.stroke();
    c.strokeStyle = "#9AD77A"; c.lineWidth = r * 0.09;
    c.beginPath(); c.moveTo(0, -r * 0.85); c.lineTo(0, r * 0.95);
    for (let i = 0; i < 3; i++) { const yy = -r * 0.4 + i * r * 0.4; c.moveTo(0, yy); c.lineTo(r * 0.38, yy - r * 0.22); c.moveTo(0, yy); c.lineTo(-r * 0.38, yy - r * 0.22); }
    c.stroke();
    c.fillStyle = "rgba(255,255,255,.4)"; ell(c, -r * 0.28, -r * 0.42, r * 0.12, r * 0.3, 0.3); c.fill();
  }
  c.restore();
}

export function iconURL(type, px = 96) {
  const cv = makeCanvas(px, px), c = cv.getContext("2d");
  drawTopping(c, type, px / 2, px / 2, px * 0.36, type === "basil" ? 0.5 : 0);
  return cv.toDataURL();
}

// ── PIZZA ──────────────────────────────────────────────────
export function crustColor(b) {
  const stops = [[0, "#F4E0B6"], [0.55, "#EFCB8C"], [0.95, "#E3A653"], [1.15, "#C9823E"], [1.32, "#8E5530"], [1.6, "#4E3020"]];
  for (let i = 1; i < stops.length; i++) {
    if (b <= stops[i][0]) {
      const [a0, c0] = stops[i - 1], [a1, c1] = stops[i];
      return mix(c0, c1, (b - a0) / (a1 - a0));
    }
  }
  return stops[stops.length - 1][1];
}

let _tmp = null;
function tmpCanvas(S) {
  if (!_tmp || _tmp.width !== S) _tmp = makeCanvas(S, S);
  const g = _tmp.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.clearRect(0, 0, S, S);
  return _tmp;
}

/** Render the pizza into canvas cv (covers [-1.3,1.3] in dough units). */
export function renderPizza(cv, P, t) {
  const g = cv.getContext("2d"), S = cv.width, U = S / 2.6;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
  g.clearRect(0, 0, S, S);
  g.translate(S / 2, S / 2);
  const d = P.dough * U, b = P.bake;
  const sx = 1 + (P.squash || 0), sy = 1 - (P.squash || 0);
  g.scale(sx, sy);
  const wob = P.wobble || 0;
  const shape = (k = 1) => {
    g.beginPath();
    if (wob > 0.002) {
      const N = 56;
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * TAU;
        const q = d * k * (1 + wob * (0.6 * Math.sin(3 * a + t * 9) + 0.4 * Math.sin(5 * a - t * 7)));
        i ? g.lineTo(Math.cos(a) * q, Math.sin(a) * q) : g.moveTo(q, 0);
      }
      g.closePath();
    } else g.arc(0, 0, d * k, 0, TAU);
  };
  const cc = crustColor(b);
  // soft drop shadow
  g.save(); g.shadowColor = "rgba(80,40,20,.35)"; g.shadowBlur = U * 0.07; g.shadowOffsetY = U * 0.035;
  shape(); g.fillStyle = cc; g.fill(); g.restore();
  let gr = g.createRadialGradient(-d * 0.3, -d * 0.35, d * 0.1, 0, 0, d);
  gr.addColorStop(0, mix(cc, "#FFF8E8", 0.4)); gr.addColorStop(0.82, cc); gr.addColorStop(1, mix(cc, OUT, 0.32));
  shape(); g.fillStyle = gr; g.fill();
  const flat = P.stage === "dough" ? 0.8 : 0.86;
  // inner bed
  const bedC = mix("#F7E6C2", cc, 0.35);
  shape(flat); g.fillStyle = bedC; g.fill();
  gr = g.createRadialGradient(0, 0, d * flat * 0.7, 0, 0, d * flat);
  gr.addColorStop(0, "rgba(107,62,42,0)"); gr.addColorStop(1, "rgba(107,62,42,.22)");
  g.fillStyle = gr; shape(flat); g.fill();
  // rim highlight
  g.strokeStyle = "rgba(255,248,225,.55)"; g.lineWidth = d * 0.045;
  g.beginPath(); g.arc(0, 0, d * 0.94, Math.PI * 1.02, Math.PI * 1.62); g.stroke();
  if (b < 0.35) {
    g.fillStyle = `rgba(255,255,255,${0.45 * (1 - b / 0.35)})`;
    P.flour.forEach(([a, q, s]) => { circ(g, Math.cos(a) * q * d, Math.sin(a) * q * d, s * U); g.fill(); });
  }
  // sauce with gloss
  if (P.sauceCv && P.sauceAmt > 0) {
    const tc = tmpCanvas(S), tg = tc.getContext("2d");
    tg.drawImage(P.sauceCv, 0, 0, S, S);
    tg.globalCompositeOperation = "source-atop";
    const sg = tg.createRadialGradient(S / 2, S / 2, U * 0.2, S / 2, S / 2, U * 0.95);
    sg.addColorStop(0, "rgba(255,120,90,.12)"); sg.addColorStop(1, "rgba(110,15,5,.28)");
    tg.fillStyle = sg; tg.fillRect(0, 0, S, S);
    tg.fillStyle = "rgba(255,240,230,.33)";
    P.gloss.forEach(([x, y, rx, ry, rot]) => { ell(tg, S / 2 + x * U, S / 2 + y * U, rx * U, ry * U, rot); tg.fill(); });
    if (b > 0.5) { tg.fillStyle = `rgba(90,20,8,${clamp((b - 0.5) * 0.45, 0, 0.5)})`; tg.fillRect(0, 0, S, S); }
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.translate(S / 2, S / 2); g.scale(sx, sy);
    g.drawImage(tc, -S / 2, -S / 2); g.restore();
  }
  // cheese (melts with bake)
  if (P.cheeseCv && P.cheeseAmt > 0) {
    const m = clamp((b - 0.25) / 0.6);
    if (m > 0) {
      g.globalAlpha = 0.5 * m;
      const o = U * 0.02;
      [[o, 0], [-o, 0], [0, o], [0, -o]].forEach(([ox, oy]) => g.drawImage(P.cheeseCv, -S / 2 + ox, -S / 2 + oy, S, S));
      g.globalAlpha = 1;
    }
    g.drawImage(P.cheeseCv, -S / 2, -S / 2, S, S);
    if (b > 0.7) {
      const a = clamp((b - 0.7) / 0.5);
      P.blisters.forEach(([x, y, s]) => {
        const bg = g.createRadialGradient(x * U, y * U, 0, x * U, y * U, s * U);
        bg.addColorStop(0, `rgba(196,120,40,${0.75 * a})`); bg.addColorStop(1, "rgba(220,150,60,0)");
        g.fillStyle = bg; circ(g, x * U, y * U, s * U); g.fill();
      });
    }
  }
  // toppings
  const tr = P.topR * U;
  P.toppings.forEach((p) => {
    const sc = p.s == null ? 1 : p.s;
    g.save(); g.globalAlpha = 1;
    g.fillStyle = "rgba(90,40,20,.18)"; ell(g, p.x * U + tr * 0.12, p.y * U + tr * 0.18, tr * sc, tr * sc * 0.9); g.fill();
    drawTopping(g, p.type, p.x * U, p.y * U, tr * sc, p.rot);
    g.restore();
  });
  // golden bake tint + burnt darkening
  if (b > 0.2) {
    g.save(); g.globalCompositeOperation = "source-atop";
    g.fillStyle = `rgba(214,140,50,${0.1 * clamp(b)})`; g.fillRect(-S, -S, S * 2, S * 2);
    if (b > 1.08) { g.fillStyle = `rgba(55,28,12,${clamp((b - 1.08) / 0.5) * 0.62})`; g.fillRect(-S, -S, S * 2, S * 2); }
    g.restore();
  }
  // leopard char spots on rim
  if (b > 0.6) {
    const a = clamp((b - 0.6) / 0.6) * 0.85;
    P.char.forEach(([ang, q, s]) => {
      g.fillStyle = `rgba(92,52,28,${a})`;
      ell(g, Math.cos(ang) * q * d, Math.sin(ang) * q * d, s * U, s * U * 0.7, ang); g.fill();
    });
  }
  shape(); g.strokeStyle = OUT; g.lineWidth = Math.max(1.5, U * 0.018); g.stroke();
}

// ── BACKGROUNDS ────────────────────────────────────────────
function woodPlanks(c, x0, y0, x1, y1, base, seed, plankW = 74) {
  const R = rng(seed);
  c.fillStyle = base; c.fillRect(x0, y0, x1 - x0, y1 - y0);
  for (let x = x0 - (x0 % plankW) - plankW; x < x1; x += plankW) {
    c.fillStyle = mix(base, R() > 0.5 ? "#FFFFFF" : OUT, R() * 0.12);
    c.fillRect(x, y0, plankW, y1 - y0);
    c.strokeStyle = rgba(OUT, 0.12); c.lineWidth = 1;
    for (let i = 0; i < 7; i++) {
      const gx = x + 6 + R() * (plankW - 12);
      c.beginPath(); c.moveTo(gx, y0);
      for (let y = y0; y < y1; y += 40) c.quadraticCurveTo(gx + (R() - 0.5) * 10, y + 20, gx + (R() - 0.5) * 6, y + 40);
      c.stroke();
    }
    if (R() > 0.4) {
      const ky = y0 + R() * (y1 - y0);
      c.strokeStyle = rgba(OUT, 0.22); ell(c, x + plankW / 2, ky, 6, 10); c.stroke();
      ell(c, x + plankW / 2, ky, 3, 5); c.stroke();
    }
    c.fillStyle = rgba(OUT, 0.4); c.fillRect(x - 1, y0, 2.5, y1 - y0);
    c.fillStyle = "rgba(255,240,220,.18)"; c.fillRect(x + 1.5, y0, 1.5, y1 - y0);
  }
}

export function gingham(c, x, y, w, h, cell, col = "#E46C5C") {
  c.save();
  c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.fillStyle = "#FFF3DC"; c.fillRect(x, y, w, h);
  c.fillStyle = rgba(col, 0.5);
  for (let i = 0; i * cell < w; i += 2) c.fillRect(x + i * cell, y, cell, h);
  for (let j = 0; j * cell < h; j += 2) c.fillRect(x, y + j * cell, w, cell);
  c.restore();
}

/** Prep table (top-down). L = layout (pizza centre px/py, R) */
export function drawTableBg(c, x0, y0, x1, y1, L) {
  woodPlanks(c, x0, y0, x1, y1, "#C98E5A", 11, 78);
  // warm lamp light from top-left
  const lg = c.createRadialGradient(80, 60, 20, 120, 200, 620);
  lg.addColorStop(0, "rgba(255,226,170,.45)"); lg.addColorStop(1, "rgba(255,226,170,0)");
  c.fillStyle = lg; c.fillRect(x0, y0, x1 - x0, y1 - y0);
  // gingham cloth under board
  c.save(); c.translate(L.px, L.py); c.rotate(-0.12);
  const cw = L.R * 2.7;
  c.shadowColor = "rgba(80,40,20,.25)"; c.shadowBlur = 12; c.shadowOffsetY = 4;
  c.fillStyle = "#FFF3DC"; c.fillRect(-cw / 2, -cw / 2, cw, cw); c.shadowColor = "transparent";
  gingham(c, -cw / 2, -cw / 2, cw, cw, 18);
  c.strokeStyle = rgba(OUT, 0.35); c.lineWidth = 2; c.strokeRect(-cw / 2, -cw / 2, cw, cw);
  c.restore();
  // wooden board
  const br = L.R * 1.2;
  c.save(); c.shadowColor = "rgba(80,40,20,.35)"; c.shadowBlur = 16; c.shadowOffsetY = 6;
  c.fillStyle = "#DDAA70"; circ(c, L.px, L.py, br); c.fill(); c.restore();
  const bg = c.createRadialGradient(L.px - br * 0.3, L.py - br * 0.4, 10, L.px, L.py, br);
  bg.addColorStop(0, "#F0C88E"); bg.addColorStop(1, "#CF9558");
  c.fillStyle = bg; circ(c, L.px, L.py, br); c.fill();
  c.strokeStyle = rgba(OUT, 0.15); c.lineWidth = 1.5;
  for (let r = br * 0.25; r < br; r += br * 0.13) { circ(c, L.px + 4, L.py + 2, r); c.stroke(); }
  c.strokeStyle = OUT; c.lineWidth = 3; circ(c, L.px, L.py, br); c.stroke();
  // flour dust
  const R = rng(5);
  for (let i = 0; i < 26; i++) {
    const a = R() * TAU, q = br * (0.95 + R() * 0.5);
    c.fillStyle = `rgba(255,252,240,${0.25 + R() * 0.3})`;
    circ(c, L.px + Math.cos(a) * q, L.py + Math.sin(a) * q, 2 + R() * 6); c.fill();
  }
  // props peeking from the sides: rolling pin (left), tomato bowl (right)
  c.save(); c.translate(x0 + 18, L.py - L.R * 0.9); c.rotate(0.15);
  c.fillStyle = "#E8C08A"; c.strokeStyle = OUT; c.lineWidth = 2.5;
  rr(c, -13, -70, 26, 140, 12); c.fill(); c.stroke();
  c.fillStyle = "#C68A55"; rr(c, -6, -98, 12, 30, 6); c.fill(); c.stroke(); rr(c, -6, 68, 12, 30, 6); c.fill(); c.stroke();
  c.fillStyle = "rgba(255,255,255,.4)"; rr(c, -8, -60, 5, 120, 3); c.fill();
  c.restore();
  c.save(); c.translate(x1 - 6, L.py + L.R * 0.55);
  c.fillStyle = "#F3E3C8"; c.strokeStyle = OUT; c.lineWidth = 3;
  circ(c, 0, 0, 42); c.fill(); c.stroke();
  c.fillStyle = "#E5CFAE"; circ(c, 0, 0, 33); c.fill();
  [[-14, -10], [8, -16], [-4, 10], [16, 6], [-20, 14]].forEach(([x, y]) => drawTopping(c, "tomato", x, y, 12, x));
  c.restore();
  // basil sprig top-right of board
  c.save(); c.translate(x1 - 24, L.py - L.R * 1.05);
  [[0, 0, 0.4], [14, 10, 1.4], [-6, 16, -0.6]].forEach(([x, y, r]) => drawTopping(c, "basil", x, y, 13, r));
  c.restore();
  finish(c, x0, y0, x1, y1, 0.4);
}

function bricks(c, x0, y0, x1, y1, col, seed, bw = 34, bh = 15) {
  const R = rng(seed);
  for (let y = y0, row = 0; y < y1; y += bh, row++) {
    for (let x = x0 - (row % 2 ? bw / 2 : 0); x < x1; x += bw) {
      c.fillStyle = mix(col, R() > 0.5 ? "#FFFFFF" : OUT, R() * 0.18);
      rr(c, x + 1.5, y + 1.5, bw - 3, bh - 3, 3); c.fill();
    }
  }
}

/** Shop interior (side view). L: {W,H, counterY, oven:{x,y,w,h,mx,my,mw,mh}, win:{x,y,r}} */
export function drawShopBg(c, x0, y0, x1, y1, L) {
  const { W, counterY } = L;
  // wall
  let g = c.createLinearGradient(0, y0, 0, counterY);
  g.addColorStop(0, "#D9876A"); g.addColorStop(1, "#E9A887");
  c.fillStyle = g; c.fillRect(x0, y0, x1 - x0, y1 - y0);
  const R = rng(3);
  for (let i = 0; i < 40; i++) {
    c.fillStyle = `rgba(255,235,215,${R() * 0.12})`;
    ell(c, x0 + R() * (x1 - x0), y0 + R() * (counterY - y0), 20 + R() * 60, 10 + R() * 30); c.fill();
  }
  // a few exposed bricks
  [[30, counterY - 210], [W - 150, 150], [150, counterY - 70]].forEach(([bx, by], i) => {
    c.save(); c.globalAlpha = 0.55; bricks(c, bx, by, bx + 70, by + 30, "#C8664A", 20 + i, 24, 10); c.restore();
  });
  // wainscot
  const wy = counterY - 110;
  woodPlanks(c, x0, wy, x1, y1, "#B97A4D", 4, 42);
  c.fillStyle = "#8E5534"; c.fillRect(x0, wy - 8, x1 - x0, 10);
  c.fillStyle = "rgba(255,230,200,.25)"; c.fillRect(x0, wy - 8, x1 - x0, 3);
  // round window
  const w = L.win;
  c.save(); circ(c, w.x, w.y, w.r); c.clip();
  g = c.createLinearGradient(0, w.y - w.r, 0, w.y + w.r);
  g.addColorStop(0, "#B79BD6"); g.addColorStop(0.45, "#F5B8A0"); g.addColorStop(0.62, "#FFDDA6"); g.addColorStop(0.63, "#7CC4B4"); g.addColorStop(1, "#4FA596");
  c.fillStyle = g; c.fillRect(w.x - w.r, w.y - w.r, w.r * 2, w.r * 2);
  c.fillStyle = "#FFE9B0"; circ(c, w.x + 10, w.y + w.r * 0.2, 18); c.fill();
  c.fillStyle = "rgba(255,236,190,.5)"; circ(c, w.x + 10, w.y + w.r * 0.2, 28); c.fill();
  // far houses
  const hy = w.y + w.r * 0.26;
  [[-60, 30, "#F1D5C0", "#C8573C"], [-24, 40, "#F6E2CC", "#BD4A2D"], [22, 26, "#EED0B8", "#D06A45"], [52, 34, "#F4DCC4", "#B9472C"]].forEach(([dx, h, wall, roof]) => {
    const hx = w.x + dx;
    c.fillStyle = wall; c.fillRect(hx - 14, hy - h, 28, h);
    c.fillStyle = roof; c.beginPath(); c.moveTo(hx - 18, hy - h); c.lineTo(hx, hy - h - 16); c.lineTo(hx + 18, hy - h); c.closePath(); c.fill();
    c.fillStyle = "#FFD98A"; c.fillRect(hx - 4, hy - h + 8, 8, 8);
  });
  // bridge
  c.strokeStyle = "#E8CDB0"; c.lineWidth = 6; c.beginPath(); c.arc(w.x - 10, hy + 18, 34, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
  // water sparkle + lily pads + lotus
  c.fillStyle = "rgba(255,240,200,.7)";
  for (let i = 0; i < 7; i++) { rr(c, w.x - 30 + R() * 70, hy + 6 + i * 6, 10 + R() * 14, 2, 1); c.fill(); }
  [[-40, w.r * 0.62], [30, w.r * 0.72], [0, w.r * 0.85]].forEach(([dx, dy], i) => {
    c.fillStyle = "#6FAE57"; ell(c, w.x + dx, w.y + dy, 15, 6); c.fill();
    c.fillStyle = "#F4A6B8"; ell(c, w.x + dx + 3, w.y + dy - 4, 5, 6); c.fill();
  });
  c.restore();
  c.lineWidth = 12; c.strokeStyle = "#9A603C"; circ(c, w.x, w.y, w.r + 4); c.stroke();
  c.lineWidth = 3; c.strokeStyle = OUT; circ(c, w.x, w.y, w.r + 10); c.stroke(); circ(c, w.x, w.y, w.r - 2); c.stroke();
  c.strokeStyle = "#9A603C"; c.lineWidth = 5;
  c.beginPath(); c.moveTo(w.x - w.r, w.y); c.lineTo(w.x + w.r, w.y); c.moveTo(w.x, w.y - w.r); c.lineTo(w.x, w.y + w.r); c.stroke();
  // window sill with flower pot
  c.fillStyle = "#A8693F"; rr(c, w.x - w.r - 14, w.y + w.r + 4, w.r * 2 + 28, 12, 5); c.fill();
  c.strokeStyle = OUT; c.lineWidth = 2.5; c.stroke();
  c.fillStyle = "#C8664A"; rr(c, w.x + 30, w.y + w.r - 22, 30, 26, 6); c.fill(); c.stroke();
  [[38, -30], [50, -36], [44, -44], [56, -26]].forEach(([dx, dy], i) => {
    c.fillStyle = "#5E9E3A"; ell(c, w.x + dx, w.y + w.r + dy + 6, 6, 10, i - 1.5); c.fill();
  });
  [[40, -42], [54, -38]].forEach(([dx, dy]) => { c.fillStyle = "#FFF3DC"; circ(c, w.x + dx, w.y + w.r + dy, 5); c.fill(); c.fillStyle = PAL.gold; circ(c, w.x + dx, w.y + w.r + dy, 2); c.fill(); });

  // shelf with jars between window and oven
  const shx = w.x + w.r + 24, shy = w.y - 18;
  c.fillStyle = "#9A603C"; rr(c, shx - 6, shy, 92, 9, 3); c.fill(); c.strokeStyle = OUT; c.lineWidth = 2.5; c.stroke();
  [["#F3E3C8", 16, 26], ["#E8B25E", 14, 20], ["#FFF3DC", 12, 30]].forEach(([col, jw, jh], i) => {
    const jx = shx + 6 + i * 28;
    c.fillStyle = col; rr(c, jx, shy - jh, jw + 6, jh, 5); c.fill(); c.stroke();
    c.fillStyle = PAL.deepCoral; rr(c, jx - 1, shy - jh - 5, jw + 8, 6, 3); c.fill(); c.stroke();
  });

  // oven (right)
  const o = L.oven;
  drawOvenShape(c, o.x, o.y, o.w, o.h, o.mw, o.mh, 31);
  // logs
  c.save(); c.translate(o.x + o.w * 0.5 - 16, counterY - 4);
  for (let i = 0; i < 3; i++) { c.fillStyle = "#9A603C"; c.strokeStyle = OUT; c.lineWidth = 2; ell(c, i * 16 - 8, -10 - (i === 1 ? 14 : 0), 10, 10); c.fill(); c.stroke(); c.fillStyle = "#E8C08A"; circ(c, i * 16 - 8, -10 - (i === 1 ? 14 : 0), 6); c.fill(); }
  c.restore();

  // string lights
  c.strokeStyle = "#5A3A2E"; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(x0, 70); c.quadraticCurveTo(W / 2, 120, x1, 66); c.stroke();
  // bunting flags
  const fl = ["#FE8A7C", "#FFF3DC", "#7CC4A8", "#FFD66B"];
  for (let i = 0; i < 13; i++) {
    const t = (i + 0.5) / 13, bx = lerp(x0, x1, t);
    const by = (1 - t) * (1 - t) * 150 + 2 * (1 - t) * t * 205 + t * t * 150;
    c.fillStyle = fl[i % 4]; c.strokeStyle = OUT; c.lineWidth = 2;
    c.beginPath(); c.moveTo(bx - 12, by - 3); c.lineTo(bx + 12, by + 3); c.lineTo(bx + 2, by + 26); c.closePath(); c.fill(); c.stroke();
  }
  c.strokeStyle = "#5A3A2E"; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(x0, 150); c.quadraticCurveTo(W / 2, 205, x1, 150); c.stroke();
  // vines in top corners
  vines(c, x0, 40, 1); vines(c, x1, 40, -1);
  // awning
  awning(c, x0, y0, x1, 36);
  finish(c, x0, y0, x1, y1, 0.34);
}

function vines(c, x, y, dir) {
  const R = rng(x > 0 ? 9 : 8);
  c.strokeStyle = "#5E7F3A"; c.lineWidth = 2;
  c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + dir * 40, y + 30, x + dir * 20, y + 90, x + dir * 50, y + 140); c.stroke();
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const px = x + dir * (10 + R() * 40), py = y + t * 140;
    const gg = c.createLinearGradient(px - 8, py - 8, px + 8, py + 8);
    gg.addColorStop(0, "#8CC66A"); gg.addColorStop(1, "#4F8A3A");
    c.fillStyle = gg; ell(c, px, py, 9, 5.5, R() * 3); c.fill();
  }
}
function awning(c, x0, y0, x1, yb) {
  const sw = 32;
  c.save();
  for (let x = x0 - ((x0 % (sw * 2)) + sw * 2), i = 0; x < x1 + sw; x += sw, i++) {
    c.fillStyle = i % 2 ? "#FFF3DC" : PAL.coral;
    c.beginPath(); c.moveTo(x, y0); c.lineTo(x + sw, y0); c.lineTo(x + sw, yb); c.arc(x + sw / 2, yb, sw / 2, 0, Math.PI); c.closePath(); c.fill();
  }
  c.strokeStyle = OUT; c.lineWidth = 2.5;
  c.beginPath();
  for (let x = x0 - ((x0 % (sw * 2)) + sw * 2); x < x1 + sw; x += sw) { c.moveTo(x + sw, yb); c.arc(x + sw / 2, yb, sw / 2, 0, Math.PI); }
  c.stroke();
  const g = c.createLinearGradient(0, yb, 0, yb + 30);
  g.addColorStop(0, "rgba(90,40,20,.22)"); g.addColorStop(1, "rgba(90,40,20,0)");
  c.fillStyle = g; c.fillRect(x0, yb + 6, x1 - x0, 30);
  c.restore();
}

/** Brick oven dome. (x,y)=centre top of mouth region; mouth mw x mh. */
export function drawOvenShape(c, x, y, w, h, mw, mh, seed) {
  const base = y + h;
  const r = w / 2;
  c.save();
  // body
  c.beginPath(); c.moveTo(x - r, base); c.lineTo(x - r, y + r * 0.9); c.arc(x, y + r * 0.9, r, Math.PI, 0); c.lineTo(x + r, base); c.closePath();
  c.save(); c.shadowColor = "rgba(80,30,10,.35)"; c.shadowBlur = 18; c.shadowOffsetY = 6;
  c.fillStyle = PAL.terracotta; c.fill(); c.restore();
  c.save(); c.clip();
  const g = c.createLinearGradient(x - r, y, x + r, base);
  g.addColorStop(0, "#D9674A"); g.addColorStop(1, "#A33E25");
  c.fillStyle = g; c.fillRect(x - r, y - 10, w, h + 20);
  bricks(c, x - r, y - 10, x + r, base, "#C4573A", seed, Math.max(26, w / 9), Math.max(12, w / 20));
  // warm glow on bricks around mouth
  const gl = c.createRadialGradient(x, base - mh * 0.5, mw * 0.3, x, base - mh * 0.5, w * 0.75);
  gl.addColorStop(0, "rgba(255,170,80,.45)"); gl.addColorStop(1, "rgba(255,170,80,0)");
  c.fillStyle = gl; c.fillRect(x - r, y - 10, w, h + 20);
  c.restore();
  c.strokeStyle = OUT; c.lineWidth = 3;
  c.beginPath(); c.moveTo(x - r, base); c.lineTo(x - r, y + r * 0.9); c.arc(x, y + r * 0.9, r, Math.PI, 0); c.lineTo(x + r, base); c.stroke();
  // voussoir ring around mouth
  const my = base - mh, mr = mw / 2;
  const ring = Math.max(12, mw * 0.14);
  for (let i = 0; i < 11; i++) {
    const a0 = Math.PI + (i / 11) * Math.PI, a1 = Math.PI + ((i + 1) / 11) * Math.PI;
    c.beginPath();
    c.arc(x, my + mr * 0.5, mr + ring, a0 + 0.02, a1 - 0.02);
    c.arc(x, my + mr * 0.5, mr, a1 - 0.02, a0 + 0.02, true);
    c.closePath();
    c.fillStyle = i % 2 ? "#E8A27E" : "#DE8D69"; c.fill(); c.strokeStyle = rgba(OUT, 0.7); c.lineWidth = 1.5; c.stroke();
  }
  c.fillStyle = "#E8A27E"; c.fillRect(x - mr - ring, my + mr * 0.5, ring, mh - mr * 0.5); c.fillRect(x + mr, my + mr * 0.5, ring, mh - mr * 0.5);
  c.strokeStyle = rgba(OUT, 0.7); c.strokeRect(x - mr - ring, my + mr * 0.5, ring, mh - mr * 0.5); c.strokeRect(x + mr, my + mr * 0.5, ring, mh - mr * 0.5);
  // mouth interior
  const mouth = () => { c.beginPath(); c.moveTo(x - mr, base); c.lineTo(x - mr, my + mr * 0.5); c.arc(x, my + mr * 0.5, mr, Math.PI, 0); c.lineTo(x + mr, base); c.closePath(); };
  mouth();
  const mg = c.createLinearGradient(0, my, 0, base);
  mg.addColorStop(0, "#2E140C"); mg.addColorStop(1, "#6E2C16");
  c.fillStyle = mg; c.fill();
  c.strokeStyle = OUT; c.lineWidth = 3; c.stroke();
  // stone ledge
  c.fillStyle = "#EBD3B0"; rr(c, x - r - 8, base - 4, w + 16, 16, 6); c.fill(); c.stroke();
  c.fillStyle = "rgba(255,255,255,.4)"; rr(c, x - r - 4, base - 2, w + 8, 4, 2); c.fill();
  c.restore();
}

/** Animated fire. (x, y)=base centre */
export function drawFire(c, x, y, w, h, t, k = 1) {
  c.save();
  c.globalCompositeOperation = "lighter";
  const gl = c.createRadialGradient(x, y - h * 0.3, 2, x, y - h * 0.3, w * 1.1);
  gl.addColorStop(0, `rgba(255,170,70,${0.55 * k})`); gl.addColorStop(1, "rgba(255,120,40,0)");
  c.fillStyle = gl; circ(c, x, y - h * 0.3, w * 1.1); c.fill();
  c.restore();
  c.save();
  // logs
  c.fillStyle = "#5A3020"; rr(c, x - w * 0.55, y - h * 0.12, w * 1.1, h * 0.14, h * 0.07); c.fill();
  c.fillStyle = "#6E3A22"; c.save(); c.translate(x, y - h * 0.1); c.rotate(0.25); rr(c, -w * 0.5, -h * 0.07, w, h * 0.12, h * 0.06); c.fill(); c.restore();
  const layers = [["#F26B3A", 1], ["#FFA347", 0.72], ["#FFE38A", 0.42]];
  layers.forEach(([col, s], li) => {
    c.fillStyle = col;
    for (let i = -2; i <= 2; i++) {
      const fx = x + i * w * 0.2 * s;
      const fh = h * s * (0.65 + 0.3 * Math.sin(t * (7 + i) + i * 2 + li) + (i === 0 ? 0.25 : 0)) * (1 - Math.abs(i) * 0.15) * k;
      const fw = w * 0.2 * s + 2;
      const sway = Math.sin(t * 5 + i) * fw * 0.4;
      c.beginPath(); c.moveTo(fx - fw, y - h * 0.08);
      c.quadraticCurveTo(fx - fw * 1.1, y - fh * 0.5, fx + sway, y - fh);
      c.quadraticCurveTo(fx + fw * 1.1, y - fh * 0.5, fx + fw, y - h * 0.08); c.closePath(); c.fill();
    }
  });
  c.restore();
}

export function drawCounter(c, x0, x1, y, y1) {
  // counter top
  c.save();
  c.shadowColor = "rgba(80,40,20,.35)"; c.shadowBlur = 14; c.shadowOffsetY = -2;
  c.fillStyle = "#D9A06A"; rr(c, x0 - 10, y, x1 - x0 + 20, 22, 8); c.fill();
  c.restore();
  const g = c.createLinearGradient(0, y, 0, y + 22);
  g.addColorStop(0, "#F0C28A"); g.addColorStop(1, "#C98E5A");
  c.fillStyle = g; rr(c, x0 - 10, y, x1 - x0 + 20, 22, 8); c.fill();
  c.strokeStyle = OUT; c.lineWidth = 3; c.stroke();
  woodPlanks(c, x0, y + 22, x1, y1, "#A86A40", 14, 48);
  c.fillStyle = "rgba(60,25,10,.28)"; c.fillRect(x0, y + 22, x1 - x0, 10);
  // scalloped coral cloth runner on front
  c.fillStyle = PAL.coral; c.strokeStyle = OUT; c.lineWidth = 2.5;
  c.beginPath(); c.moveTo(x0, y + 22); c.lineTo(x1, y + 22);
  for (let x = x1; x > x0 - 30; x -= 30) c.arc(x - 15, y + 40, 15, 0, Math.PI);
  c.closePath(); c.fill(); c.stroke();
  c.fillStyle = "rgba(255,243,220,.85)";
  for (let x = x0 + 15; x < x1; x += 30) { circ(c, x, y + 36, 3); c.fill(); }
  c.restore();
}

export function drawPeel(c, x, y, r, sy = 1) {
  c.save(); c.translate(x, y); c.scale(1, sy);
  c.fillStyle = "#D9A46C"; c.strokeStyle = OUT; c.lineWidth = 3;
  rr(c, -r * 0.13, r * 0.9, r * 0.26, r * 1.4, r * 0.1); c.fill(); c.stroke();
  const g = c.createRadialGradient(-r * 0.3, -r * 0.3, 4, 0, 0, r * 1.15);
  g.addColorStop(0, "#F2CB92"); g.addColorStop(1, "#C98E54");
  c.fillStyle = g; circ(c, 0, 0, r * 1.12); c.fill(); c.stroke();
  c.restore();
}

export function drawHeart(c, x, y, s, col = PAL.heart) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = col; c.strokeStyle = OUT; c.lineWidth = 2 / Math.max(0.3, s) * 0.8;
  c.beginPath(); c.moveTo(0, 6);
  c.bezierCurveTo(-12, -2, -8, -12, 0, -6); c.bezierCurveTo(8, -12, 12, -2, 0, 6); c.closePath();
  c.fill(); c.stroke();
  c.fillStyle = "rgba(255,255,255,.7)"; ell(c, -4, -5, 2.2, 1.4, -0.6); c.fill();
  c.restore();
}
export function drawSparkle(c, x, y, s, col = "#FFF6D0") {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = col;
  c.beginPath(); c.moveTo(0, -10); c.quadraticCurveTo(1.5, -1.5, 10, 0); c.quadraticCurveTo(1.5, 1.5, 0, 10); c.quadraticCurveTo(-1.5, 1.5, -10, 0); c.quadraticCurveTo(-1.5, -1.5, 0, -10); c.fill();
  c.restore();
}
export function drawRays(c, x, y, r0, r1, t, n = 14, col = "rgba(255,226,140,.75)") {
  c.save(); c.translate(x, y); c.rotate(t * 0.15);
  c.strokeStyle = col; c.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const L = (i % 2 ? 0.8 : 1) * (r1 - r0);
    c.lineWidth = i % 2 ? 6 : 9;
    c.beginPath(); c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); c.lineTo(Math.cos(a) * (r0 + L), Math.sin(a) * (r0 + L)); c.stroke();
  }
  c.restore();
}
