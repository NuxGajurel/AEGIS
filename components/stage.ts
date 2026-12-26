import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { ALARM, INK, paper as drawPaper } from "./paper";

// Plain three.js, loaded only when a scene scrolls into view. Things arrive when you reach
// them, sway for a while, then settle. Off screen or settled, nothing is drawn at all.

type V3 = [number, number, number];
export type Pose = { p?: V3; r?: V3; s?: number };
export type SceneName = "ask" | "theft" | "kit" | "photo" | "counter" | "sos";
export type Handle = {
  show(mode: string): void;
  /** Theft scene: 0 is what a thief reads, 1 is after SOS. */
  progress(t: number): void;
  /** Kit scene: which things are saved. Missing ones leave an empty outline. */
  saved(state: Record<string, boolean>): void;
  /** Kit scene: raise one thing, so the list and the picture point at each other. */
  lift(key: string | null): void;
  dispose(): void;
};

const easeOut = (t: number) => 1 - (1 - t) ** 3;
const SWAY_MS = 25_000;
type Tween = { from: number[]; to: number[]; start: number; ms: number; arc: number; then?: () => void };
type How = { ms?: number; arc?: number; then?: () => void };

export function mountScene(canvas: HTMLCanvasElement, name: SceneName, mode: string, onPick?: (key: string) => void): Handle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.42;
  const sun = new THREE.DirectionalLight("#fff", 1.75);
  sun.position.set(-3, 6, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 6;
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
  scene.add(sun);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.2, color: "#000" }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const root = new THREE.Group();
  scene.add(root);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const font = getComputedStyle(document.body).fontFamily;
  const tweens = new Map<THREE.Object3D, Tween>();
  const pickable = new Map<THREE.Object3D, string>();
  let seen = false, swayUntil = 0, drawn = 0, animate: ((now: number) => boolean) | null = null;
  let raf = 0, turn = 0, wantTurn = 0, tilt = 0, wantTilt = 0, shake: THREE.Object3D | null = null, shakeUntil = 0;

  const read = (o: THREE.Object3D) => [...o.position.toArray(), o.rotation.x, o.rotation.y, o.rotation.z, o.scale.x];
  const write = (o: THREE.Object3D, v: number[]) => { o.position.set(v[0], v[1], v[2]); o.rotation.set(v[3], v[4], v[5]); o.scale.setScalar(Math.max(v[6], 0.0001)); o.visible = v[6] > 0.01; };
  const move = (o: THREE.Object3D, { p = [0, 0, 0], r = [0, 0, 0], s = 1 }: Pose, delay = 0, { ms = 700, arc = 0, then }: How = {}) => {
    const to = [...p, ...r, s];
    if (still || first) { write(o, to); then?.(); } else tweens.set(o, { from: read(o), to, start: performance.now() + delay, ms, arc, then });
    wake();
  };
  let first = true;
  /** Where a thing comes from the first time its scene is seen. */
  const arrivals: { o: THREE.Object3D; from: Pose; delay: number; ms: number }[] = [];
  const arrive = (o: THREE.Object3D, from: Pose, delay = 0, ms = 1000) => { arrivals.push({ o, from, delay, ms }); };

  function frame(now: number) {
    raf = 0;
    let busy = false;
    for (const [o, t] of tweens) {
      const k = Math.min(1, Math.max(0, (now - t.start) / t.ms));
      write(o, t.from.map((f, i) => f + (t.to[i] - f) * easeOut(k)));
      o.position.y += Math.sin(easeOut(k) * Math.PI) * t.arc;
      if (k >= 1) { tweens.delete(o); t.then?.(); }
      busy = true;
    }
    turn += (wantTurn - turn) * 0.18;
    tilt += (wantTilt - tilt) * 0.18;
    if (Math.abs(wantTurn - turn) > 0.001 || Math.abs(wantTilt - tilt) > 0.001) busy = true;
    if (animate?.(now)) busy = true;
    // The sway fades out by itself, and runs at half the frames.
    const sway = still ? 0 : Math.min(1, Math.max(0, (swayUntil - now) / 3000));
    if (!busy && sway > 0 && now - drawn < 30) { wake(); return; }
    drawn = now;
    root.rotation.set(tilt + Math.sin(now / 1900) * 0.02 * sway, turn + Math.sin(now / 1500) * 0.07 * sway, 0);
    if (shake && now < shakeUntil) { shake.children[0].position.set(Math.sin(now / 21) * 0.035, 0, Math.cos(now / 17) * 0.03); busy = true; }
    else if (shake) { shake.children[0].position.set(0, 0, 0); shake = null; }
    renderer.render(scene, camera);
    if (busy || sway > 0) wake();
  }
  const wake = () => { if (seen) raf ||= requestAnimationFrame(frame); };
  const stir = () => { swayUntil = performance.now() + SWAY_MS; wake(); };

  /* ---- parts ---- */
  const solid = (color: string, roughness = 0.55, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[]) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
  const group = (...c: THREE.Object3D[]) => { const inner = new THREE.Group(); inner.add(...c); const g = new THREE.Group(); g.add(inner); root.add(g); return g; };

  type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void;
  function picture(w: number, h: number, draw: Draw) {
    const el = document.createElement("canvas");
    el.width = w; el.height = h;
    const c = el.getContext("2d")!;
    const texture = new THREE.CanvasTexture(el);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    const paint = (d: Draw) => { c.save(); c.clearRect(0, 0, w, h); d(c, w, h); c.restore(); texture.needsUpdate = true; wake(); };
    paint(draw);
    return { texture, paint, el };
  }

  const paper: Draw = (c, w, h) => drawPaper(c, w, h, font);
  const certificate = picture(880, 620, paper);

  function sheet() {
    const face = new THREE.MeshStandardMaterial({ map: certificate.texture, roughness: 0.85 });
    const side = solid("#dcdcdc", 0.9);
    const o = mesh(new THREE.BoxGeometry(1.85, 0.014, 1.3), [side, side, face, side, side, side]);
    o.position.y = 0.012;
    return group(o);
  }
  const plate = (w: number, h: number, r: number) => { const q = new THREE.Shape(), x = w / 2, y = h / 2; q.moveTo(-x + r, -y); q.lineTo(x - r, -y); q.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false); q.lineTo(x, y - r); q.absarc(x - r, y - r, r, 0, Math.PI / 2, false); q.lineTo(-x + r, y); q.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false); q.lineTo(-x, -y + r); q.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false); return q; };
  /** A flat rounded face with a picture filling it. */
  const face = (w: number, h: number, r: number, map: THREE.Texture) => {
    const o = new THREE.Mesh(new THREE.ShapeGeometry(plate(w, h, r), 20), new THREE.MeshBasicMaterial({ map }));
    const at = o.geometry.attributes.position, uv = o.geometry.attributes.uv;
    for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / w + 0.5, at.getY(i) / h + 0.5);
    return o;
  };
  function phone(draw: Draw) {
    const W = 0.86, H = 1.78, R = 0.125, B = 0.014;
    const shell = new THREE.ExtrudeGeometry(plate(W - B * 2, H - B * 2, R), { depth: 0.062, bevelEnabled: true, bevelThickness: B, bevelSize: B, bevelSegments: 5, curveSegments: 20 });
    shell.translate(0, 0, -0.031);
    const body = mesh(shell, solid("#1c1c1c", 0.28, 0.75));
    const bezel = new THREE.Mesh(new THREE.ShapeGeometry(plate(W - 0.03, H - 0.03, R - 0.004), 20), new THREE.MeshBasicMaterial({ color: "#000" })); bezel.position.z = 0.0456;
    // Drawn at twice the size, so small print on the screen stays sharp.
    const screen = picture(860, 1780, (c) => { c.scale(2, 2); draw(c, 430, 890); });
    const glass = face(W - 0.07, H - 0.07, R - 0.022, screen.texture);
    glass.position.z = 0.0466;
    const eye = new THREE.Mesh(new THREE.CircleGeometry(0.02, 24), new THREE.MeshBasicMaterial({ color: "#000" })); eye.position.set(0, 0.8, 0.0475);
    const keysAt = [[0.34, 0.26], [0.02, 0.14]].map(([y, h]) => { const k = mesh(new RoundedBoxGeometry(0.02, h, 0.03, 2, 0.008), solid("#161616", 0.3, 0.7)); k.position.set(W / 2, y, 0); return k; });
    const lenses = [[0.2, 0.62], [0.2, 0.36]].map(([x, y]) => { const l = mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.03, 40), solid("#050505", 0.12, 0.6)); l.rotation.x = Math.PI / 2; l.position.set(x, y, -0.055); return l; });
    return { o: group(body, bezel, glass, eye, ...keysAt, ...lenses), paint: (d: Draw) => screen.paint((c) => { c.scale(2, 2); d(c, 430, 890); }) };
  }
  function card(w: number, h: number, d: number, draw: Draw, edge: string, radius = 0.05) {
    const body = mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(radius, d / 2)), solid(edge, 0.5));
    const art = picture(512, Math.round((512 * h) / w), draw);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.985, h * 0.985), new THREE.MeshStandardMaterial({ map: art.texture, roughness: 0.55, transparent: true }));
    face.position.z = d / 2 + 0.002;
    const g = group(body, face);
    g.userData.paint = art.paint;
    return g;
  }
  const wall = (c: CanvasRenderingContext2D, w: number, h: number) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, "#4a4a4a"); g.addColorStop(0.55, "#1c1c1c"); g.addColorStop(1, "#050505"); c.fillStyle = g; c.fillRect(0, 0, w, h); };
  const fill = (c: CanvasRenderingContext2D, color: string, w: number, h: number) => { c.fillStyle = color; c.fillRect(0, 0, w, h); };

  /** White paper on a white page needs a drawn edge. */
  const edge = (c: CanvasRenderingContext2D, w: number, h: number) => { c.strokeStyle = INK; c.lineWidth = 5; c.strokeRect(2.5, 2.5, w - 5, h - 5); };

  /* ---- scenes ---- */
  let apply: (mode: string) => void, raise: ((key: string | null) => void) | null = null;
  let target = new THREE.Vector3(0, 0.9, 0), eye = new THREE.Vector3(0, 2, 6), widthNeeded = 4;

  if (name === "ask") {
    // Two phones. The question flies to the real person, and only their answer comes back.
    const lines = (c: CanvasRenderingContext2D, rows: string[], x: number, y: number, gap: number, max: number) => rows.forEach((t, i) => c.fillText(t, x, y + i * gap, max));
    const chat = (paid: boolean): Draw => (c, w, h) => {
      fill(c, "#fff", w, h); c.fillStyle = "#ededed"; c.fillRect(0, 0, w, 128);
      c.fillStyle = INK; c.beginPath(); c.arc(62, 84, 28, 0, 7); c.fill(); c.fillStyle = "#fff"; c.textAlign = "center"; c.font = `700 32px ${font}`; c.fillText("A", 62, 96);
      c.textAlign = "left"; c.fillStyle = INK; c.font = `700 34px ${font}`; c.fillText("Asha", 106, 96);
      const said = (rows: string[], y: number, mine: boolean) => { const bh = rows.length * 42 + 34, bw = 340, x = mine ? w - bw - 22 : 22; c.fillStyle = mine ? INK : "#ededed"; c.beginPath(); c.roundRect(x, y, bw, bh, 22); c.fill(); c.fillStyle = mine ? "#fff" : INK; c.font = `600 31px ${font}`; lines(c, rows, x + 22, y + 52, 42, bw - 40); return y + bh + 18; };
      let y = said(["Are you there?", "It's an emergency."], 160, false); y = said(["Please send Rs 50,000", "right now. I'll explain", "later."], y, false);
      if (paid) { y = said(["Sent Rs 50,000"], y, true); said(["Send 50,000 more"], y, false); }
    };
    const plain = (bg: string, ink: string, big: string[], small: string[], size = 78): Draw => (c, w, h) => { fill(c, bg, w, h); c.fillStyle = ink; c.textAlign = "center"; c.font = `700 ${size}px ${font}`; lines(c, big, w / 2, h / 2 - (big.length - 1) * size * 0.5, size * 1.02, w - 50); c.font = `500 32px ${font}`; lines(c, small, w / 2, h / 2 + big.length * size * 0.5 + 44, 42, w - 50); };
    const print = (c: CanvasRenderingContext2D, x: number, y: number, r: number) => { c.lineWidth = r * 0.11; c.lineCap = "round"; for (let i = 1; i <= 5; i++) { c.beginPath(); c.ellipse(x, y, r * i * 0.19, r * i * 0.235, 0, Math.PI * (0.78 + i * 0.03), Math.PI * (2.22 - i * 0.05)); c.stroke(); } c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + r * 0.75); c.stroke(); };
    const asleep: Draw = (c, w, h) => { wall(c, w, h); c.fillStyle = "#fff"; c.textAlign = "center"; c.font = `600 116px ${font}`; c.fillText("21:04", w / 2, 230); c.font = `500 30px ${font}`; c.fillText("Asha's own phone", w / 2, 280); };
    const asked = (pressed: string): Draw => (c, w, h) => {
      fill(c, "#fff", w, h); c.fillStyle = INK; c.font = `700 56px ${font}`; lines(c, ["Did you ask", "Sita for", "Rs 50,000?"], 34, 190, 60, w - 60);
      const key = (y: number, t: string, on: boolean, red: boolean) => { c.fillStyle = on ? (red ? ALARM : INK) : "#fff"; c.strokeStyle = red ? ALARM : INK; c.lineWidth = 5; c.beginPath(); c.roundRect(34, y, w - 68, 104, 14); c.fill(); c.stroke(); c.fillStyle = on ? "#fff" : red ? ALARM : INK; c.textAlign = "center"; c.font = `700 38px ${font}`; c.fillText(t, w / 2, y + 66); c.textAlign = "left"; };
      key(420, "No, not me", pressed === "no", true); key(544, "Yes, it was me", pressed === "yes", false);
      c.strokeStyle = pressed === "yes" ? INK : "#bdbdbd"; print(c, w / 2, 745, 74);
    };
    const mine = phone(chat(false)), theirs = phone(asleep);
    const family = ["Aama", "Ram", "Maya"].map((n, i) => ({ o: phone(plain(ALARM, "#fff", ["Don't", "send"], [n], 96)).o, x: [-1.18, 0.06, 1.3][i] }));
    const slip = card(0.4, 0.26, 0.012, (c, w, h) => { fill(c, "#fff", w, h); edge(c, w, h); c.fillStyle = INK; c.textAlign = "center"; c.font = `700 200px ${font}`; c.fillText("?", w / 2, h / 2 + 76); }, "#fff");
    const paintSlip = (t: string, bg: string, ink: string) => (slip.userData.paint as (d: Draw) => void)((c, w, h) => { fill(c, bg, w, h); if (bg === "#fff") edge(c, w, h); c.fillStyle = ink; c.textAlign = "center"; c.font = `700 190px ${font}`; c.fillText(t, w / 2, h / 2 + 70, w - 40); });
    floor.visible = false;
    target = new THREE.Vector3(0, 0, 0); eye = new THREE.Vector3(0, 0.12, 4.1); widthNeeded = 2.5;
    const L: V3 = [-0.3, 0, 0.12], R: V3 = [0.62, 0.05, -0.55];
    arrive(mine.o, { p: [-0.9, -0.7, -1.4], r: [0.5, 0.2 - Math.PI * 2, 0.02] }, 0, 1300);
    arrive(theirs.o, { p: [1.6, 0.3, -2.2], r: [0, -1.9, 0] }, 250, 1200);
    let was = "";
    apply = (m) => {
      const quiet = m === "message" || m === "paid", danger = m === "no";
      family.forEach((q, i) => move(q.o, danger ? { p: [q.x, 0.62, -1.5], r: [0, -q.x * 0.12, 0], s: 0.74 } : { p: [q.x, -0.4, -2], s: 0 }, danger ? 900 + i * 160 : 0, { ms: 600 }));
      move(mine.o, quiet ? { p: L, r: [0, 0.2, 0.02] } : { p: [-0.5, 0, danger || m === "yes" ? 0.2 : -0.1], r: [0, 0.24, 0.02] }, 0, { ms: 800 });
      move(theirs.o, quiet ? { p: R, r: [0, -0.42, -0.03], s: 0.92 } : { p: [0.52, 0, danger || m === "yes" ? -0.2 : 0.1], r: [0, -0.24, -0.02], s: 0.98 }, 0, { ms: 800 });
      if (quiet) { mine.paint(chat(m === "paid")); theirs.paint(asleep); move(slip, { p: [-0.3, 0, 0.3], s: 0 }); }
      else if (m === "asking") {
        mine.paint(plain(INK, "#fff", ["Don't", "send yet."], ["Asking Asha…"])); paintSlip("?", "#fff", INK);
        write(slip, [-0.5, 0.1, 0.35, 0, 0, 0, 1]);
        move(slip, { p: [0.52, 0.1, 0.4], r: [0, Math.PI * 2, 0], s: 0.9 }, 150, { ms: 950, arc: 0.55, then: () => { if (was === "asking") theirs.paint(asked("")); move(slip, { p: [0.52, 0.1, 0.3], s: 0 }, 0, { ms: 200 }); } });
        if (still) theirs.paint(asked(""));
      } else {
        const good = m === "yes", end = good ? plain("#fff", INK, ["Yes, it's", "Asha."], ["Rs 50,000", "Confirmed by fingerprint"]) : plain(ALARM, "#fff", ["It isn't", "Asha."], ["Don't send money."]);
        theirs.paint(asked(m)); paintSlip(good ? "Yes" : "No", good ? INK : ALARM, "#fff");
        write(slip, [0.52, 0.1, 0.35, 0, 0, 0, 1]);
        move(slip, { p: [-0.5, 0.1, 0.45], r: [0, -Math.PI * 2, 0], s: 0.9 }, 250, { ms: 850, arc: 0.55, then: () => { if (was === m) mine.paint(end); move(slip, { p: [-0.5, 0.1, 0.35], s: 0 }, 0, { ms: 200 }); } });
        if (still || first) mine.paint(end);
      }
      was = m;
    };
  } else if (name === "theft") {
    // Left: what lands on the lock screen after a theft. Right: what SOS turns it into.
    const NOTES = [
      ["Messages", "Demo Bank: 482913 is your", "code to send Rs 45,000", "AEGIS", "Signed out on this phone", "The thief is out"],
      ["AEGIS", "Your citizenship copy", "is open on this phone", "AEGIS", "Shared documents closed", "Every link has ended"],
      ["Messages", "Demo Wallet: 771204 is", "your password reset code", "Operator desk", "SIM block requested", "Waiting for an answer"],
      ["Mail", "Your password was changed.", "Was this you?", "Bank desk", "Account freeze requested", "Waiting for an answer"],
    ];
    const CW = 0.727, CH = 0.242, GAP = 0.263;
    const lock: Draw = (c, w, h) => {
      wall(c, w, h);
      c.fillStyle = "#fff"; c.textAlign = "center"; c.font = `500 26px ${font}`; c.fillText("Saturday 26 December", w / 2, 118); c.font = `600 108px ${font}`; c.fillText("21:04", w / 2, 222);
    };
    const note = (app: string, tag: string, a: string, b: string, dark: boolean): Draw => (c) => {
      c.scale(2, 2); c.fillStyle = dark ? "#000" : "#fff"; c.fillRect(0, 0, 394, 131);
      if (dark) { c.strokeStyle = "#fff"; c.lineWidth = 5; c.beginPath(); c.roundRect(2.5, 2.5, 389, 126, 18); c.stroke(); }
      c.fillStyle = dark ? "#c4c4c4" : "#5a5a5a"; c.font = `600 21px ${font}`; c.fillText(app, 22, 38);
      c.textAlign = "right"; c.fillStyle = dark ? "#fff" : "#5a5a5a"; c.fillText(tag, 372, 38); c.textAlign = "left";
      c.fillStyle = dark ? "#fff" : INK; c.font = `600 27px ${font}`; c.fillText(a, 22, 75, 350); c.font = `${dark ? 500 : 600} 27px ${font}`; if (dark) c.fillStyle = "#c4c4c4"; c.fillText(b, 22, 108, 350);
    };
    const p = phone(lock);
    // Each notice is a real slab in front of the glass. SOS flips it to what happens instead.
    const slabs = NOTES.map((t, i) => {
      const shape = new THREE.ExtrudeGeometry(plate(CW, CH, 0.034), { depth: 0.016, bevelEnabled: false, curveSegments: 14 }); shape.translate(0, 0, -0.008);
      const front = face(CW, CH, 0.034, picture(788, 262, note(t[0], "now", t[1], t[2], false)).texture); front.position.z = 0.0095;
      const back = face(CW, CH, 0.034, picture(788, 262, note(t[3], i < 2 ? "Done" : "Asked", t[4], t[5], true)).texture); back.position.z = -0.0095; back.rotation.x = Math.PI;
      const o = new THREE.Group(); o.add(new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: "#8c8c8c" })), front, back);
      p.o.children[0].add(o);
      return { o, y: 0.19 - i * GAP, angle: 0, out: still ? 0 : 1 };
    });
    let at = 0, since = 0;
    floor.visible = false;
    target = new THREE.Vector3(0, 0, 0); eye = new THREE.Vector3(0, 0.05, 3.45); widthNeeded = 1.25;
    write(p.o, [0, 0, 0, -0.05, -0.36, 0.035, 1]);
    arrive(p.o, { p: [0, -0.5, -1.5], r: [0.5, -0.36 - Math.PI * 2, 0.035] }, 0, 1500);
    animate = (now) => {
      since ||= now;
      let busy = false;
      slabs.forEach((q, i) => {
        const want = Math.min(1, Math.max(0, at * NOTES.length - i)) * Math.PI;
        q.angle += (want - q.angle) * (still ? 1 : 0.22);
        if (!still) q.out = 1 - easeOut(Math.min(1, Math.max(0, (now - since - 1050 - i * 170) / 650)));
        if (q.out > 0 || Math.abs(want - q.angle) > 0.002) busy = true;
        q.o.position.set(0, q.y, 0.1 + Math.sin(q.angle) * 0.17 + q.out * 1.1);
        q.o.rotation.x = -q.angle; q.o.scale.setScalar(Math.max(0.001, 1 - q.out));
      });
      return busy;
    };
    apply = (m) => {
      const next = Number(m) || 0;
      // Everything is flipped: the phone takes one full turn.
      if (next >= 1 && at < 1) { const r: V3 = [-0.05, -0.36, 0.035]; move(p.o, { r: [r[0], r[1] + Math.PI * 2, r[2]] }, 350, { ms: 1500, then: () => write(p.o, [0, 0, 0, ...r, 1]) }); }
      at = next; wake();
    };
  } else if (name === "kit") {
    const p = phone((c, w, h) => { wall(c, w, h); c.fillStyle = "#fff"; c.textAlign = "center"; c.font = `600 116px ${font}`; c.fillText("21:04", w / 2, 230); c.font = `500 34px ${font}`; c.fillText("IMEI  *#06#", w / 2, 780); });
    const lines = (title: string, rows: string[], size = 50): Draw => (c, w, h) => { fill(c, "#fff", w, h); edge(c, w, h); c.fillStyle = INK; c.font = `700 ${size}px ${font}`; c.fillText(title, 40, 92, w - 80); c.strokeStyle = "#c4c4c4"; c.lineWidth = 4; rows.forEach((t, i) => { const y = 200 + i * 112; c.fillStyle = INK; c.font = `600 ${size + 6}px ${font}`; c.fillText(t, 40, y, w - 80); c.beginPath(); c.moveTo(40, y + 22); c.lineTo(w - 40, y + 22); c.stroke(); }); };
    const things: Record<string, { o: THREE.Object3D; w: number; h: number; x: number; z: number; r: number; s?: number }> = {
      phone: { o: p.o, w: 0.86, h: 1.78, x: 0, z: 0, r: 0 },
      sim: { o: card(0.54, 0.72, 0.025, (c, w, h) => { fill(c, "#fff", w, h); edge(c, w, h); c.fillStyle = "#c4c4c4"; c.beginPath(); c.roundRect(116, 230, 280, 300, 34); c.fill(); c.strokeStyle = "#6a6a6a"; c.lineWidth = 7; for (const y of [330, 430]) { c.beginPath(); c.moveTo(116, y); c.lineTo(392, y); c.stroke(); } c.beginPath(); c.moveTo(256, 230); c.lineTo(256, 530); c.stroke(); c.fillStyle = INK; c.font = `700 84px ${font}`; c.textAlign = "center"; c.fillText("SIM", w / 2, 150); }, "#fff"), w: 0.54, h: 0.72, x: -0.87, z: -0.52, r: 0.05 },
      codes: { o: card(0.82, 0.86, 0.012, lines("Rescue codes", ["7KD M4X", "RT9 2HB", "VQ3 8NE"], 58), "#fff"), w: 0.82, h: 0.86, x: -1.7, z: -0.45, r: -0.04 },
      email: { o: card(1.15, 0.72, 0.02, (c, w, h) => { fill(c, "#fff", w, h); edge(c, w, h); c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 2); c.lineTo(w / 2, h * 0.56); c.lineTo(w, 2); c.stroke(); c.fillStyle = INK; c.textAlign = "center"; c.font = `600 50px ${font}`; c.fillText("Email", w / 2, h - 38); }, "#fff"), w: 1.15, h: 0.72, x: -1.26, z: 0.5, r: 0.03 },
      money: { o: card(1.13, 0.71, 0.018, (c, w, h) => { fill(c, INK, w, h); c.fillStyle = "#c4c4c4"; c.beginPath(); c.roundRect(44, 104, 84, 62, 10); c.fill(); c.fillStyle = "#fff"; c.font = `600 50px ${font}`; c.fillText("Demo Bank", 44, 72); c.font = `600 44px ${font}`; c.fillText("0000 0000 0000", 44, 236); c.font = `500 32px ${font}`; c.fillText("Sample", 44, 288); }, INK), w: 1.13, h: 0.71, x: 1.12, z: -0.52, r: -0.05 },
      documents: { o: card(1.24, 0.87, 0.012, (c, w, h) => { c.save(); c.scale(w / 880, h / 620); paper(c, 880, 620); c.restore(); edge(c, w, h); }, "#fff"), w: 1.24, h: 0.87, x: 1.17, z: 0.42, r: 0.03 },
      person: { o: card(0.62, 0.9, 0.012, lines("Call first", ["Sita", "98000…", ""], 84), "#fff"), w: 0.62, h: 0.9, x: 2.12, z: -0.28, r: 0.06 },
    };
    const flat = (k: string, lift = 0.03): Pose => { const q = things[k]; return { p: [q.x, lift, q.z], r: [-Math.PI / 2, 0, q.r] }; };
    const places: Record<string, THREE.Object3D> = {};
    for (const [k, q] of Object.entries(things)) {
      const x = q.w / 2, y = q.h / 2, dashes = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[-x, -y], [x, -y], [x, y], [-x, y], [-x, -y]].map(([a, b]) => new THREE.Vector3(a, b, 0))), new THREE.LineDashedMaterial({ color: INK, dashSize: 0.06, gapSize: 0.045 }));
      dashes.computeLineDistances();
      const spot = new THREE.Mesh(new THREE.PlaneGeometry(q.w, q.h), new THREE.MeshBasicMaterial({ color: "#000", transparent: true, opacity: 0.045, depthWrite: false }));
      const place = group(dashes, spot); write(place, [q.x, 0.004, q.z, -Math.PI / 2, 0, q.r, 1]);
      places[k] = place; pickable.set(place, k); pickable.set(q.o, k);
    }
    target = new THREE.Vector3(0.14, 0, 0.02); eye = new THREE.Vector3(0.14, 3.5, 1.35); widthNeeded = 4.9;
    // Dealt onto the table one after another.
    Object.values(things).forEach((q, i) => arrive(q.o, { p: [q.x * 0.4, 2.6, q.z + 1.2], r: [-Math.PI / 2 + 0.9, 0.5, q.r + (i % 2 ? 1.6 : -1.6)] }, i * 110, 950));
    let have: Record<string, boolean> = {};
    apply = (m) => {
      const next = JSON.parse(m || "{}") as Record<string, boolean>;
      for (const k of Object.keys(things)) {
        const on = next[k] !== false, was = have[k] !== false, at = flat(k, k === "phone" ? 0.06 : 0.03);
        places[k].visible = !on;
        if (first) move(things[k].o, { ...at, s: on ? 1 : 0 });
        // Something just got saved: it is put down on its place.
        else if (on && !was) { write(things[k].o, [things[k].x, 1.7, things[k].z + 0.5, at.r![0] + 0.8, 0, at.r![2] - Math.PI, 1]); move(things[k].o, at, 0, { ms: 900 }); }
        else if (!on && was) move(things[k].o, { ...at, s: 0 });
      }
      have = next; wake();
    };
    raise = (key) => {
      for (const k of Object.keys(things)) {
        const up = k === key, on = have[k] !== false, o = on ? things[k].o : places[k], base = on ? (k === "phone" ? 0.06 : 0.03) : 0.004;
        if (up || (tweens.get(o)?.to[1] ?? o.position.y) > base + 0.01) move(o, up ? { ...flat(k, on ? 0.5 : 0.18), r: [-Math.PI / 2 + (on ? 0.22 : 0), 0, things[k].r] } : flat(k, base), 0, { ms: 380 });
      }
    };
  } else if (name === "photo") {
    const doc = sheet();
    const view = (kind: string): Draw => (c, w, h) => {
      fill(c, "#000", w, h);
      // The phone lies sideways over the page, so the picture is drawn turned.
      c.translate(w / 2, h / 2); c.rotate(Math.PI / 2);
      const vw = 740, vh = 400, k = kind === "far" ? 0.42 : 0.96, iw = Math.min(vw, vh * (880 / 620)) * k, ih = iw * (620 / 880);
      c.fillStyle = "#bdbdbd"; c.fillRect(-vw / 2, -vh / 2, vw, vh);
      if (kind === "blur") {
        const tiny = document.createElement("canvas"); tiny.width = 62; tiny.height = 44;
        tiny.getContext("2d")!.drawImage(certificate.el, 0, 0, 62, 44);
        c.imageSmoothingQuality = "high"; c.drawImage(tiny, -iw / 2, -ih / 2, iw, ih);
      } else c.drawImage(certificate.el, -iw / 2, -ih / 2, iw, ih);
      if (kind === "glare") { const g = c.createRadialGradient(30, -20, 10, 30, -20, 190); g.addColorStop(0, "#fff"); g.addColorStop(0.45, "#fffffff2"); g.addColorStop(1, "#fff0"); c.fillStyle = g; c.fillRect(-vw / 2, -vh / 2, vw, vh); }
      c.strokeStyle = kind === "right" ? "#4fd69c" : "#ff6a7d"; c.lineWidth = 12; c.strokeRect(-vw / 2 + 6, -vh / 2 + 6, vw - 12, vh - 12);
    };
    const p = phone(view("right"));
    const lines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.7 }));
    root.add(lines);
    const bulb = mesh(new THREE.SphereGeometry(0.13, 28, 20), new THREE.MeshStandardMaterial({ color: "#fff", emissive: "#ffffff", emissiveIntensity: 2.4 }));
    const shade = mesh(new THREE.ConeGeometry(0.34, 0.36, 36, 1, true), new THREE.MeshStandardMaterial({ color: "#161616", side: THREE.DoubleSide, roughness: 0.5 }));
    shade.position.y = 0.13;
    const lamp = group(bulb, shade);
    const shineArt = picture(256, 256, (c) => { const g = c.createRadialGradient(128, 128, 4, 128, 128, 126); g.addColorStop(0, "#fff"); g.addColorStop(0.4, "#ffffffd9"); g.addColorStop(1, "#fff0"); c.fillStyle = g; c.fillRect(0, 0, 256, 256); });
    const shine = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.8), new THREE.MeshBasicMaterial({ map: shineArt.texture, transparent: true, depthWrite: false }));
    shine.rotation.x = -Math.PI / 2;
    const shineG = group(shine);
    target = new THREE.Vector3(0, 0.56, 0.05); eye = new THREE.Vector3(0.75, 3.2, 3.5); widthNeeded = 2.95;
    arrive(p.o, { p: [-0.4, 2.7, 0.9], r: [0.3, 1.2, Math.PI / 2] }, 150, 1300);
    apply = (m) => {
      p.paint(view(m));
      const y = m === "far" ? 1.75 : 1.12, z = -0.35;
      move(doc, { p: [0, 0, 0.25] });
      move(p.o, { p: [0, y, z], r: [-Math.PI / 2 + 0.12, 0, Math.PI / 2], s: 0.92 });
      move(lamp, { p: [0.95, 1.6, 0.75], r: [0, 0, 0.45], s: m === "glare" ? 1 : 0 });
      move(shineG, { p: [0.3, 0.03, 0.45], s: m === "glare" ? 1 : 0 });
      const spread = m === "far" ? [1.5, 1.05] : [0.93, 0.65], o: V3 = [0, y - 0.06, z], pts: number[] = [];
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * spread[0], 0.025, 0.25 + b * spread[1]]);
      corners.forEach((c, i) => pts.push(...o, ...c, ...c, ...corners[(i + 1) % 4]));
      lines.geometry.dispose();
      lines.geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
      lines.material.color.set(m === "right" ? INK : ALARM);
      if (m === "blur" && !still) { shake = p.o; shakeUntil = performance.now() + 1800; wake(); }
    };
  } else if (name === "sos") {
    const button = (sent: boolean): Draw => (c, w, h) => {
      fill(c, sent ? "#000" : "#fff", w, h); c.textAlign = "center";
      c.fillStyle = sent ? "#fff" : ALARM; c.beginPath(); c.arc(w / 2, h / 2, 150, 0, 7); c.fill();
      c.fillStyle = sent ? INK : "#fff"; c.font = `700 104px ${font}`; c.fillText(sent ? "Sent" : "SOS", w / 2, h / 2 + 40, 270);
    };
    const p = phone(button(false));
    // One slip each. What's written on it is all that receiver gets.
    const slip = (to: string, rows: string[], front: boolean): Draw => (c, w, h) => {
      fill(c, "#fff", w, h); edge(c, w, h); c.fillStyle = front ? INK : "#e6e6e6"; c.fillRect(front ? 0 : 5, front ? 0 : 5, front ? w : w - 10, 87);
      c.fillStyle = front ? "#fff" : INK; c.font = `700 52px ${font}`; c.fillText(to, 28, 66, w - 56);
      rows.forEach((t, i) => { const y = 160 + i * 74; c.fillStyle = INK; c.font = `600 48px ${font}`; c.fillText(t, 28, y, w - 56); c.strokeStyle = "#c4c4c4"; c.lineWidth = 3; c.beginPath(); c.moveTo(28, y + 18); c.lineTo(w - 28, y + 18); c.stroke(); });
    };
    const slips = [
      { k: "trusted", to: "Trusted person", rows: ["Asha needs help", "Call the operator", "Warn the family"], x: -1.3, z: -0.52, r: 0.05 },
      { k: "desk", to: "Coordination desk", rows: ["Asha Demo", "Phone and SIM stolen", "Call Sita back"], x: 1.3, z: -0.52, r: -0.04 },
      { k: "telecom", to: "Mobile operator", rows: ["98000 00001", "Block this SIM", "No name given"], x: -1.3, z: 0.52, r: -0.03 },
      { k: "bank", to: "Bank and wallets", rows: ["Asha Demo", "Demo Bank", "Demo Wallet"], x: 1.3, z: 0.52, r: 0.04 },
    ].map((q) => ({ ...q, o: card(1.34, 0.9, 0.012, slip(q.to, q.rows, false), "#fff") }));
    target = new THREE.Vector3(0, 0, 0.04); eye = new THREE.Vector3(0, 4.7, 0.95); widthNeeded = 4.4;
    // Rings spread from the phone the moment it is sent.
    const rings = [0, 1, 2].map((i) => { const o = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 96), new THREE.MeshBasicMaterial({ color: ALARM, transparent: true, depthWrite: false })); o.rotation.x = -Math.PI / 2; o.position.y = 0.012 + i * 0.001; o.visible = false; root.add(o); return o; });
    let sentAt = -1e9;
    animate = (now) => {
      let busy = false;
      rings.forEach((o, i) => { const k = (now - sentAt - i * 260) / 1500; o.visible = k > 0 && k < 1; if (k < 1) busy = true; if (o.visible) { o.scale.setScalar(0.5 + easeOut(k) * 0.85); o.material.opacity = 1 - k; } });
      return busy;
    };
    arrive(p.o, { p: [0, 2, 1.2], r: [0.2, Math.PI, 0.6] }, 100, 1300);
    let was = "ready";
    // "ready", "sent", or the key of whoever is being looked at.
    apply = (m) => {
      p.paint(button(m !== "ready"));
      if (was === "ready" && m !== "ready" && !still) sentAt = performance.now();
      move(p.o, { p: [0, 0.12, 0], r: [-Math.PI / 2, 0, 0], s: 0.98 });
      slips.forEach((q, i) => {
        const front = q.k === m;
        (q.o.userData.paint as (d: Draw) => void)(slip(q.to, q.rows, front));
        // Before SOS every slip waits under the phone.
        if (m === "ready") move(q.o, { p: [0, 0.03, 0], r: [-Math.PI / 2, 0, 0], s: 0.45 });
        else move(q.o, { p: [q.x * (front ? 0.95 : 1), front ? 0.28 : 0.03, q.z * (front ? 0.9 : 1)], r: [-Math.PI / 2, 0, front ? 0 : q.r], s: 1 }, was === "ready" ? i * 130 : 0, was === "ready" ? { ms: 950, arc: 0.7 } : {});
      });
      was = m;
    };
  } else {
    const doc = sheet();
    const screen = (m: string): Draw => (c, w, h) => {
      fill(c, "#fff", w, h); c.textAlign = "center"; c.fillStyle = INK;
      if (m === "code") { c.font = `600 42px ${font}`; c.fillText("Counter code", w / 2, 330); c.fillStyle = INK; c.font = `700 92px ${font}`; c.fillText("7KDM", w / 2, 450); c.fillText("4XRT", w / 2, 550); return; }
      c.save(); c.translate(w / 2, h / 2); c.rotate(Math.PI / 2); c.drawImage(certificate.el, -290, -204, 580, 408); c.restore();
      if (m === "seen") { c.save(); c.translate(w * 0.42, h * 0.7); c.rotate(Math.PI / 2 - 0.15); c.fillStyle = "#ffffffd9"; c.beginPath(); c.arc(0, 0, 128, 0, 7); c.fill(); c.strokeStyle = c.fillStyle = INK; c.lineWidth = 11; c.stroke(); c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 106, 0, 7); c.stroke(); c.font = `700 44px ${font}`; c.fillText("सक्कल", 0, -8); c.fillText("हेरियो", 0, 44); c.restore(); }
    };
    const p = phone(screen("code"));
    const wood = solid("#1a1a1a", 0.22), turned = [[0, 0], [0.2, 0], [0.2, 0.07], [0.13, 0.11], [0.065, 0.2], [0.06, 0.34], [0.1, 0.42], [0.125, 0.5], [0.1, 0.58], [0, 0.62]].map(([a, b]) => new THREE.Vector2(a, b));
    const grip = mesh(new THREE.LatheGeometry(turned, 48), wood); grip.position.y = 0.05;
    const base = mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.05, 48), solid("#050505", 0.6)); base.position.y = 0.025;
    const stamper = group(grip, base);
    const tin = mesh(new RoundedBoxGeometry(0.78, 0.1, 0.56, 4, 0.03), solid("#c9c9c9", 0.3, 0.8)), felt = mesh(new THREE.BoxGeometry(0.66, 0.02, 0.44), solid("#0a0a0a", 0.95)); tin.position.y = 0.05; felt.position.y = 0.1;
    const pad = group(tin, felt);
    target = new THREE.Vector3(0, 0.05, 0.02); eye = new THREE.Vector3(0, 3.3, 2.5); widthNeeded = 4.5;
    arrive(doc, { p: [-3.4, 0.6, 0.4], r: [0, 0.9, 0] }, 0, 1000);
    arrive(p.o, { p: [0.9, 2.2, 1.4], r: [0, -2.4, 0.3] }, 200, 1200);
    arrive(pad, { p: [3.6, 0, -0.62] }, 350, 900);
    arrive(stamper, { p: [1.72, 2.4, -0.62], r: [0.6, 0, 0.5] }, 650, 900);
    apply = (m) => {
      // The mark appears when the stamp touches down, not before.
      p.paint(screen(m === "seen" && !still ? "compare" : m));
      move(doc, { p: [-0.98, 0, 0], r: [0, 0.04, 0], s: 0.96 });
      move(pad, { p: [1.72, 0, -0.62], r: [0, -0.12, 0] });
      move(p.o, m === "code" ? { p: [0.72, 0.42, 0.1], r: [-1.02, 0, 0.02], s: 0.96 } : { p: [0.98, 0.06, 0.22], r: [-Math.PI / 2, 0, Math.PI / 2 - 0.04], s: 0.96 });
      const rest: Pose = { p: [1.72, 0.11, -0.62] };
      if (m !== "seen") move(stamper, rest);
      else move(stamper, { p: [1.31, 0.75, 0.28], r: [0.25, 0, 0.2] }, 0, { ms: 750, arc: 0.3, then: () => move(stamper, { p: [1.31, 0.12, 0.28] }, 0, { ms: 230, then: () => { p.paint(screen("seen")); move(stamper, rest, 260, { ms: 900, arc: 0.6 }); } }) });
    };
  }

  function fit() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Step back until the whole scene fits, so narrow phones never crop it.
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const distance = Math.max(eye.distanceTo(target), widthNeeded / 2 / (half * camera.aspect));
    camera.position.copy(eye).sub(target).setLength(distance).add(target);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    wake();
  }
  const sizes = new ResizeObserver(fit);
  sizes.observe(canvas);
  fit(); apply(mode); first = false;
  const home = new Map(arrivals.map(({ o }) => [o, read(o)]));
  if (!still) for (const { o, from } of arrivals) if (home.get(o)![6] > 0.01) write(o, [...(from.p ?? [0, 0, 0]), ...(from.r ?? [0, 0, 0]), home.get(o)![6]]);
  // Nothing starts, or keeps drawing, until the scene is really on screen.
  const watch = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    if (!seen) { cancelAnimationFrame(raf); raf = 0; return; }
    if (!still) for (const { o, delay, ms } of arrivals.splice(0)) if (home.get(o)![6] > 0.01 && !tweens.has(o)) tweens.set(o, { from: read(o), to: home.get(o)!, start: performance.now() + delay, ms, arc: 0 });
    stir();
  }, { threshold: 0.15 });
  watch.observe(canvas);

  const ray = new THREE.Raycaster(), at = new THREE.Vector2();
  function hit(e: PointerEvent) {
    if (!onPick) return null;
    const b = canvas.getBoundingClientRect();
    at.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2);
    ray.setFromCamera(at, camera);
    for (const x of ray.intersectObjects([...pickable.keys()], true)) for (let o: THREE.Object3D | null = x.object; o; o = o.parent) { const k = pickable.get(o); if (k) return k; }
    return null;
  }
  let over: string | null = null;
  let from: { x: number; turn: number; moved: boolean } | null = null;
  const down = (e: PointerEvent) => { from = { x: e.clientX, turn: wantTurn, moved: false }; canvas.setPointerCapture(e.pointerId); stir(); };
  const drag = (e: PointerEvent) => {
    if (from) {
      if (Math.abs(e.clientX - from.x) > 6) from.moved = true;
      wantTurn = THREE.MathUtils.clamp(from.turn + (e.clientX - from.x) / 240, -0.8, 0.8);
    } else if (e.pointerType === "mouse" && !still) {
      // A mouse turns the scene gently as it passes over.
      const b = canvas.getBoundingClientRect();
      wantTurn = ((e.clientX - b.left) / b.width - 0.5) * 0.5; wantTilt = ((e.clientY - b.top) / b.height - 0.5) * 0.12;
      if (onPick) { const k = hit(e); canvas.style.cursor = k ? "pointer" : ""; if (k !== over) raise?.(over = k); }
    }
    wake();
  };
  const up = (e: PointerEvent) => { if (from && !from.moved && e.type === "pointerup") { const k = hit(e); if (k) onPick?.(k); } from = null; };
  const leave = () => { if (!from) { wantTurn = wantTilt = 0; if (over) raise?.(over = null); stir(); } };
  const events = { pointerdown: down, pointermove: drag, pointerup: up, pointercancel: up, pointerleave: leave } as const;
  for (const [k, f] of Object.entries(events)) canvas.addEventListener(k, f as EventListener);

  return {
    show: (m) => { apply(m); stir(); },
    progress: (t) => apply(String(t)),
    saved: (state) => apply(JSON.stringify(state)),
    lift: (k) => raise?.(k),
    dispose() {
      seen = false; watch.disconnect(); cancelAnimationFrame(raf); raf = -1;
      sizes.disconnect();
      for (const [k, f] of Object.entries(events)) canvas.removeEventListener(k, f as EventListener);
      scene.traverse((o) => { if (o instanceof THREE.Mesh || o instanceof THREE.Line) { o.geometry.dispose(); for (const m of [o.material].flat() as THREE.MeshStandardMaterial[]) { m.map?.dispose(); m.dispose(); } } });
      env.dispose(); pmrem.dispose(); renderer.dispose();
    },
  };
}
