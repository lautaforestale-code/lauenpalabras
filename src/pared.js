/* La pared en 3D: afiches de proyectos, hojas colgadas de una soga y notas pegadas, con física de papel. */
import * as T from 'three';
import * as D from './datos.js';
import { $ } from './ui.js';
import { afiche, dibujarHoja, dibujarNota, revoque, lienzo, azar } from './texturas.js';
import * as sonido from './sonido.js';

const PASO = 2.75;
export const xIdeas = () => -3.05 + PASO * D.proyectos().length;
const lugar = (i) => ({ x: -3.05 + PASO * i, y: [-.85, -.95, -.86, -.92, -.82][i % 5], w: [2.45, 2.3, 2.4, 2.38, 2.42][i % 5], h: [3.2, 3, 3.15, 3.1, 3.18][i % 5], giro: [-.035, .03, -.022, .026, -.03][i % 5], esquina: i % 3 === 1 ? -1 : 1 });
/* Hueco más libre de la zona de ideas; si está llena, sigue hacia la derecha. */
export function lugarLibre() {
  const ns = D.vivas((p) => p.proyecto === 'ideas' && p.x != null); let m = null;
  for (let x = 0; x < 40; x += .42) for (let y = 1.2; y > -1.5; y -= .4) { const d = Math.min(1.35, ...ns.map((p) => Math.max(Math.abs(p.x - x) / 1.4, Math.abs(p.y - y) / 1.28))) - x * .02; if (!m || d > m.d) m = { x, y, d }; }
  return { x: m.x, y: m.y };
}
/* ---------- La escena ---------- */
const leer = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
export async function crearPared(op) {
  const cv = $('#escena'), R = new T.WebGLRenderer({ canvas: cv, antialias: !(+leer('lep-nivel') > 1), powerPreference: 'high-performance' });
  /* Nitidez según el equipo: baja sola si no llega, y la próxima vez arranca directo en el nivel que anduvo bien. */
  const NIT = [1.25, 1, .8, .62]; let nivel = Math.min(3, +leer('lep-nivel') || 0);
  const nitidez = () => { R.setPixelRatio(Math.min(devicePixelRatio, NIT[nivel])); foco.shadow.mapSize.setScalar(nivel > 1 ? 512 : 1024); foco.shadow.map?.dispose(); foco.shadow.map = null; };
  R.shadowMap.enabled = true; R.shadowMap.autoUpdate = false; R.shadowMap.type = T.PCFShadowMap; R.toneMapping = T.NeutralToneMapping;
  const S = new T.Scene(); S.background = new T.Color('#15100f');
  const cam = new T.PerspectiveCamera(43, 1, .1, 60);
  const tex = (c, color = true) => { const t = new T.CanvasTexture(c); if (color) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };

  const rep = (t) => { t.wrapS = T.MirroredRepeatWrapping; t.repeat.x = 5; return t; };
  const [mc, mr] = revoque();
  const muro = new T.Mesh(new T.PlaneGeometry(120, 10.9), new T.MeshLambertMaterial({ map: rep(tex(mc)), bumpMap: rep(tex(mr, false)), bumpScale: 2.6 }));
  muro.position.set(49.5, 0, 0); muro.receiveShadow = true; S.add(muro);

  /* Luces: la lámpara que sigue tu mano, la calle, y un resto de luz roja del cuarto oscuro. */
  const cielo = new T.HemisphereLight('#8fa6e8', '#5b3346', .75); S.add(cielo);
  const roja = new T.PointLight('#ff4326', 10, 9, 1.4); roja.position.set(8.6, 2.4, 2); S.add(roja);
  const neon = new T.PointLight('#ff3f95', 6, 9, 1.4); neon.position.set(-6.4, 1.2, 1.8); S.add(neon);
  const foco = new T.SpotLight('#ffd09a', 4.4, 0, .62, .85, 0); foco.castShadow = true; foco.shadow.mapSize.set(1024, 1024); foco.shadow.radius = 5; foco.shadow.bias = -.0006; foco.shadow.camera.near = 1; foco.shadow.camera.far = 14; S.add(foco, foco.target); nitidez();
  const auto = new T.SpotLight('#dfe9ff', 0, 0, .5, 1, 0); S.add(auto, auto.target);
  const lamp = new T.Group();
  const perfil = [[.05, .34], [.09, .3], [.1, .2], [.2, .1], [.36, -.06], [.38, -.1]].map((p) => new T.Vector2(...p));
  const pantalla = new T.Mesh(new T.LatheGeometry(perfil, 40), new T.MeshStandardMaterial({ color: '#c81f3d', roughness: .35, metalness: .25, side: T.DoubleSide }));
  const bombita = new T.Mesh(new T.SphereGeometry(.12, 20, 16), new T.MeshBasicMaterial({ color: '#fff0c9' })); bombita.position.y = -.05;
  lamp.add(pantalla, bombita); S.add(lamp);
  const cableG = new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]); const cable = new T.Line(cableG, new T.LineBasicMaterial({ color: '#0b0706' })); cable.frustumCulled = false; S.add(cable);

  /* Polvo en el aire */
  const nP = 170, pp = new Float32Array(nP * 3); for (let i = 0; i < nP; i++) { pp[i * 3] = azar(11, -7); pp[i * 3 + 1] = azar(3.4, -3.4); pp[i * 3 + 2] = azar(5, .6); }
  const polvoG = new T.BufferGeometry(); polvoG.setAttribute('position', new T.BufferAttribute(pp, 3));
  const [dc, dg] = lienzo(32, 32); const gr = dg.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#fff0'); dg.fillStyle = gr; dg.fillRect(0, 0, 32, 32);
  const polvo = new T.Points(polvoG, new T.PointsMaterial({ map: tex(dc), size: .035, transparent: true, opacity: .5, depthWrite: false, blending: T.AdditiveBlending, color: '#ffdcae' })); S.add(polvo);

  /* Soga */
  const Y_SOGA = 2.62, soga = (x) => Y_SOGA - .17 - .13 * Math.cos((x + .3) * .5);
  const pts = []; for (let x = -11; x <= 80; x += 1) pts.push(new T.Vector3(x, soga(x), .62));
  const cuerda = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 420, .017, 6), new T.MeshStandardMaterial({ color: '#d8c49c', roughness: 1 })); cuerda.castShadow = true; S.add(cuerda);
  const brocheG = new T.BoxGeometry(.075, .27, .1), brocheM = ['#c98f4e', '#ff5f9a', '#ffd21f'].map((c) => new T.MeshStandardMaterial({ color: c, roughness: .7 }));
  const chincheG = new T.SphereGeometry(.055, 14, 10), chincheM = new T.MeshStandardMaterial({ color: '#d01f3c', roughness: .25 });

  /* Papel con física: una grilla de puntos unidos que no se estiran (Verlet). */
  let t = 0;
  class Papel {
    constructor(o) {
      Object.assign(this, { nx: 9, ny: 11, z: .03, giro: 0, alza: 0, caida: 0, vuelo: null, vivo: true }, o);
      const { w, h, nx, ny } = this, n = nx * ny;
      this.geo = new T.PlaneGeometry(w, h, nx - 1, ny - 1); this.p = this.geo.attributes.position.array; this.geo.boundingSphere = new T.Sphere(new T.Vector3(), 1e3);
      this.hogar = new Float32Array(n * 3); this.pega = new Float32Array(n); this.fijo = new Uint8Array(n);
      this.tex = tex(this.canvas); R.initTexture(this.tex);
      this.malla = new T.Mesh(this.geo, new T.MeshLambertMaterial({ map: this.tex, side: T.DoubleSide, alphaTest: .5 }));
      this.malla.castShadow = this.malla.receiveShadow = true; this.malla.frustumCulled = false; this.malla.userData.papel = this; S.add(this.malla);
      this.extras = [];
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const k = j * nx + i, u = i / (nx - 1), v = j / (ny - 1);
        if (this.clase === 'soga') { this.fijo[k] = j === 0 && (i === 1 || i === nx - 2) ? 1 : 0; }
        else if (this.clase === 'afiche') { const e = Math.max(0, v - .72) / .28 * Math.max(0, this.esquina > 0 ? u - .45 : .55 - u) / .55; this.pega[k] = .5 * (1 - Math.min(1, e * 2.4)) + .012; }
        else this.pega[k] = v < .25 ? .5 : .05;
      }
      this.ubicar(); this.p.set(this.hogar); this.q = this.p.slice();
      const L = this.lazos = [], dist = (a, b) => Math.hypot(this.hogar[a * 3] - this.hogar[b * 3], this.hogar[a * 3 + 1] - this.hogar[b * 3 + 1]);
      const unir = (a, b, f) => L.push([a * 3, b * 3, dist(a, b), f]);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (i < nx - 1) unir(k, k + 1, 1); if (j < ny - 1) unir(k, k + nx, 1); if (i < nx - 1 && j < ny - 1) { unir(k, k + nx + 1, .7); unir(k + 1, k + nx, .7); } if (i < nx - 3) unir(k, k + 3, .35); if (j < ny - 3) unir(k, k + nx * 3, .35); }
      this.la = Uint16Array.from(L, (l) => l[0]); this.lb = Uint16Array.from(L, (l) => l[1]); this.ll = Float32Array.from(L, (l) => l[2]); this.lf = Float32Array.from(L, (l) => l[3]); this.lazos = null;
      if (this.clase === 'soga') for (const i of [1, nx - 2]) { const m = new T.Mesh(brocheG, brocheM[this.k % 3]); m.castShadow = true; m.userData.i = i; S.add(m); this.extras.push(m); }
      if (this.clase === 'nota') { const m = new T.Mesh(chincheG, chincheM); m.castShadow = true; m.userData.i = nx >> 1; S.add(m); this.extras.push(m); }
    }
    ubicar() {
      const { w, h, nx, ny } = this, c = Math.cos(this.giro), s = Math.sin(this.giro);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const k = (j * nx + i) * 3, u = i / (nx - 1), v = j / (ny - 1), x = (u - .5) * w, y = (.5 - v) * h;
        const e = this.clase === 'afiche' ? Math.max(0, v - .66) / .34 * Math.max(0, this.esquina > 0 ? u - .35 : .65 - u) / .65 : 0;
        this.hogar[k] = this.x + x * c - y * s - e * e * .3 * (this.esquina || 0); this.hogar[k + 1] = this.y + x * s + y * c + e * e * .22;
        this.hogar[k + 2] = this.z + e * e * .85 + (this.clase === 'nota' ? v * v * .16 : 0) + this.alza * v * v * (this.clase === 'nota' ? .3 : .55);
      }
    }
    paso(viento) {
      const { p, q, hogar: H, pega, fijo, nx, ny } = this, n = nx * ny, soltando = this.clase === 'soga';
      if (this.baja) { const b = this.baja; b.v += (-b.d * 9 - b.v * 4.2) / 60; b.d += b.v / 60; if (Math.abs(b.d) < .004 && Math.abs(b.v) < .01) { b.d = 0; } this.ubicar(); for (let k = 1; k < H.length; k += 3) H[k] += b.d; if (!b.d) this.baja = null; }
      if (this.alza !== (this.quiere || 0)) { this.alza += ((this.quiere || 0) - this.alza) * .12; this.ubicar(); }
      if (this.caida) this.caida *= .9;
      if (Math.abs(this.caida) < .002) this.caida = 0;
      for (let a = 0; a < n; a++) {
        const k = a * 3;
        if (fijo[a]) { p[k] = H[k]; p[k + 1] = H[k + 1] + this.caida; p[k + 2] = H[k + 2]; continue; }
        const v = Math.floor(a / nx) / (ny - 1), x = p[k], y = p[k + 1], z = p[k + 2];
        const dm = Math.hypot(x - mano.x, y - mano.y), soplo = Math.max(0, 1 - dm / 1.1);
        const wz = (Math.sin(t * 1.1 + x * .9) + .5 * Math.sin(t * 2.7 + x * 2.1 + y * 1.3)) * viento * v;
        const ax = soplo * mano.vx * 30 + wz * .5, ay = soltando ? -7 : -.6, az = wz * (soltando ? 1.5 : .5) + soplo * (Math.abs(mano.vx) + Math.abs(mano.vy)) * (soltando ? 26 : 9);
        const am = soltando ? .982 : .93;
        p[k] = x + (x - q[k]) * am + ax * DT2; p[k + 1] = y + (y - q[k + 1]) * am + ay * DT2; p[k + 2] = z + (z - q[k + 2]) * am + az * DT2;
        q[k] = x; q[k + 1] = y; q[k + 2] = z;
        let g = pega[a]; if (this.tiron) { const d = Math.hypot(H[k] - this.tiron.hx, H[k + 1] - this.tiron.hy); g *= Math.min(1, Math.max(0, d / 2.4 - .42)); }
        if (g) { p[k] += (H[k] - p[k]) * g; p[k + 1] += (H[k + 1] - p[k + 1]) * g; p[k + 2] += (H[k + 2] - p[k + 2]) * g; }
      }
      if (this.tiron) { const k = this.tiron.a * 3; p[k] += (this.tiron.x - p[k]) * .5; p[k + 1] += (this.tiron.y - p[k + 1]) * .5; p[k + 2] += (this.tiron.z - p[k + 2]) * .5; }
      const { la, lb, ll, lf } = this, m = la.length, vueltas = soltando || this.tiron ? 5 : 3; for (let r = 0; r < vueltas; r++) for (let i = 0; i < m; i++) {
        const a = la[i], b = lb[i], L = ll[i], f = lf[i];
        const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-5;
        const fa = fijo[a / 3], fb = fijo[b / 3], c = (d - L) / d * f * (fa || fb ? 1 : .5);
        if (!fa) { p[a] += dx * c; p[a + 1] += dy * c; p[a + 2] += dz * c; } if (!fb) { p[b] -= dx * c; p[b + 1] -= dy * c; p[b + 2] -= dz * c; }
      }
      for (let k = 2; k < p.length; k += 3) if (p[k] < this.z * .6) p[k] = this.z * .6;
    }
    volar() {
      const V = this.vuelo, { p, nx, ny } = this; V.t = op.frenado() ? 1 : Math.min(1, (performance.now() - V.t0) / 780);
      const D = 3.7, H = 2 * D * Math.tan(cam.fov * Math.PI / 360) * .94, W = H * this.w / this.h;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const k = (j * nx + i) * 3, u = i / (nx - 1), v = j / (ny - 1);
        let s = Math.min(1, Math.max(0, V.t * 1.55 - (1 - v) * .35 - u * .2)); s = s * s * (3 - 2 * s); if (V.vuelta) s = 1 - s;
        aux.set((u - .5) * W, (.5 - v) * H, -D + Math.sin(u * 3.1 + s * 3) * .35 * (1 - s)).applyMatrix4(cam.matrixWorld);
        const o = V.desde; p[k] = o[k] + (aux.x - o[k]) * s; p[k + 1] = o[k + 1] + (aux.y - o[k + 1]) * s; p[k + 2] = o[k + 2] + (aux.z - o[k + 2]) * s;
      }
      if (V.t >= 1 && !V.listo) { V.listo = true; if (V.vuelta) { this.vuelo = null; this.q.set(p); } V.fin?.(); }
    }
    mostrar() {
      this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals();
      for (const m of this.extras) { const k = m.userData.i * 3; m.visible = !this.vuelo && this.malla.visible; m.position.set(this.p[k], this.p[k + 1] - (this.clase === 'nota' ? .09 : .02), this.p[k + 2] + .04); }
    }
    cercano(pt) { let m = 1e9, r = 0; for (let a = 0; a < this.nx * this.ny; a++) { const k = a * 3, d = (this.p[k] - pt.x) ** 2 + (this.p[k + 1] - pt.y) ** 2 + (this.p[k + 2] - pt.z) ** 2; if (d < m) { m = d; r = a; } } return r; }
    quitar() { S.remove(this.malla, ...this.extras); this.geo.dispose(); this.tex.dispose(); this.malla.material.dispose(); this.vivo = false; }
  }
  const DT2 = 1 / 3600, aux = new T.Vector3(), mano = { x: 0, y: 0, vx: 0, vy: 0 };
  let papeles = [];
  const pegarAfiche = (p, i) => { const o = new Papel({ ...lugar(i), clase: 'afiche', nx: 13, ny: 16, z: .035 + (i % 3) * .012, canvas: afiche(p), proyecto: p.id }); papeles.push(o); if (p.portada) D.db.archivos.get(p.portada).then(async (a) => { if (!a || !o.vivo) return; const c = afiche(p, await createImageBitmap(a.blob)); o.tex.image = c; o.tex.needsUpdate = true; }); return o; };
  const de = (id) => papeles.find((p) => p.pieza === id && !p.cae && !p.visita);

  /* Notas y hojas colgadas */
  let kn = 0;
  const nota = (p) => { if (p.x == null) D.meter(Object.assign(p, lugarLibre())); const [c] = lienzo(440, 400), k = kn++; p.tono ??= k % 5; dibujarNota(p, p.tono, c); const o = new Papel({ clase: 'nota', w: 1.28, h: 1.16, nx: 8, ny: 8, x: p.x + xIdeas(), y: p.y, z: .05 + (k % 7) * .014, giro: ((k * 37) % 13 - 6) * .016, k: p.tono, canvas: c, pieza: p.id }); papeles.push(o); return o; };
  const notas = () => { D.vivas((p) => p.tipo === 'Idea' && p.proyecto === 'ideas').sort(D.orden).slice(-40).forEach(nota); D.vivas((p) => p.tipo === 'Cita').sort(() => Math.random() - .5).slice(0, 3).forEach(nota); };
  const ancho = () => 2 * 9 * Math.tan(cam.fov * Math.PI / 360) * cam.aspect;
  const xDe = (id) => lugar(Math.max(0, D.proyectos().findIndex((p) => p.id === id))).x;
  function lugaresSoga(n) { const paso = n > 7 ? 1.5 : 1.72, centro = ancho() < 7 ? xDe(D.ajustes.proyecto) : Math.max(-.3, Math.min(xIdeas() - 5.5, xDe(D.ajustes.proyecto))); const c = Math.max(-6 + (n - 1) * paso / 2, centro); return Array.from({ length: n }, (_, i) => c + (i - (n - 1) / 2) * paso); }
  function colgar(primera) {
    const ps = [...D.textosDe(D.ajustes.proyecto)].sort((a, b) => b.editada.localeCompare(a.editada)).sort(D.orden), xs = lugaresSoga(ps.length);
    for (const o of papeles) if (o.clase === 'soga' && !o.cae && !ps.some((p) => p.id === o.pieza)) { o.fijo.fill(0); o.cae = performance.now(); }
    ps.forEach((p, i) => {
      let o = de(p.id);
      const y = soga(xs[i]) - .8;
      if (o) { o.x = xs[i]; o.y = y; o.ubicar(); return; }
      const [c] = lienzo(560, 680); dibujarHoja(p, i, c);
      o = new Papel({ clase: 'soga', w: ps.length > 7 ? 1.24 : 1.36, h: ps.length > 7 ? 1.5 : 1.65, x: xs[i], y, z: .62, giro: ((i * 29) % 7 - 3) * .012, k: i, canvas: c, pieza: p.id });
      if (!primera && !op.frenado()) { o.caida = 2.6 + i * .7; for (let k = 1; k < o.p.length; k += 3) { o.p[k] += o.caida; o.q[k] = o.p[k]; } }
      papeles.push(o);
    });
  }
  D.proyectos().forEach(pegarAfiche); notas();

  /* Cámara: caminar la pared */
  let camX = 0, irA = 0, mx = 0, my = 0, calor = 0, dia = 0;
  const limites = () => { const a = ancho() / 2; return [Math.min(-.2, -4.7 + a, ...papeles.filter((p) => p.clase === 'soga' && !p.cae).map((p) => p.x - .8 + a)), Math.max(1.6, Math.max(xIdeas() + 3.2, ...papeles.filter((p) => p.clase === 'nota' || (p.clase === 'soga' && !p.cae)).map((p) => p.x + 1)) - a)]; };
  const topar = (x) => { const [a, b] = limites(); return Math.max(a, Math.min(b, x)); };
  function medir() { const w = innerWidth, h = innerHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); irA = topar(irA); }
  addEventListener('resize', () => { medir(); colgar(true); });
  medir(); irA = camX = topar(ancho() < 7 ? xDe(D.ajustes.proyecto) : Math.max(-.2, xDe(D.ajustes.proyecto) - 1.5)); colgar(true);

  /* Mano: apuntar, agarrar, tirar, caminar */
  const rayo = new T.Raycaster(), nd = new T.Vector2(), plano = new T.Plane(new T.Vector3(0, 0, 1), 0); let toque = null, sobre = null;
  const apuntar = (e) => { nd.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); mx = nd.x; my = nd.y; rayo.setFromCamera(nd, cam); };
  const enZ = (z) => { plano.constant = -z; return rayo.ray.intersectPlane(plano, new T.Vector3()); };
  const golpe = () => rayo.intersectObjects(papeles.filter((p) => !p.vuelo && !p.cae).map((p) => p.malla))[0];
  cv.addEventListener('pointermove', (e) => {
    apuntar(e); const m = enZ(.4); if (!m) return; mano.vx = Math.max(-.5, Math.min(.5, m.x - mano.x)); mano.vy = Math.max(-.5, Math.min(.5, m.y - mano.y)); mano.x = m.x; mano.y = m.y;
    if (!toque) { const g = golpe(); const o = g?.object.userData.papel; if (sobre && sobre !== o) sobre.quiere = 0; sobre = o; if (o && o.clase !== 'soga') o.quiere = 1; cv.classList.toggle('apunta', !!o); return; }
    toque.lejos = Math.max(toque.lejos, Math.hypot(e.clientX - toque.x, e.clientY - toque.y));
    const o = toque.papel;
    if (!o || (e.pointerType === 'touch' && o.clase === 'afiche' && toque.camina !== false && Math.abs(e.clientX - toque.x) > Math.abs(e.clientY - toque.y))) { if (toque.lejos > 6) { if (o) { o.tiron = null; toque.papel = null; } irA = topar(toque.cam - (e.clientX - toque.x) / innerWidth * ancho()); } return; }
    if (toque.lejos < 6) return; toque.camina = false;
    if (o.clase === 'nota') { const q = enZ(.45); o.x = toque.ox + q.x - toque.w.x; o.y = Math.max(-2, Math.min(2, toque.oy + q.y - toque.w.y)); o.z = .45; o.ubicar(); }
    else { const q = enZ(o.clase === 'soga' ? 1.15 : .75), dx = q.x - toque.w.x, dy = q.y - toque.w.y, d = Math.hypot(dx, dy) || 1, f = Math.min(d, 1.5) / d; Object.assign(o.tiron, { x: toque.w.x + dx * f, y: toque.w.y + dy * f, z: Math.min(o.clase === 'soga' ? 1.3 : .9, .2 + d) }); }
  });
  cv.addEventListener('pointerdown', (e) => {
    apuntar(e); cv.setPointerCapture(e.pointerId); const g = golpe(), o = g?.object.userData.papel || null;
    toque = { x: e.clientX, y: e.clientY, t: performance.now(), lejos: 0, papel: o, cam: irA }; op.tocar();
    if (o) { const a = o.cercano(g.point); toque.w = o.clase === 'nota' ? enZ(.45) : new T.Vector3(o.p[a * 3], o.p[a * 3 + 1], o.p[a * 3 + 2]); toque.ox = o.x; toque.oy = o.y; toque.oz = o.z; if (o.clase !== 'nota') o.tiron = { a, x: toque.w.x, y: toque.w.y, z: toque.w.z, hx: o.hogar[a * 3], hy: o.hogar[a * 3 + 1] }; }
    cv.classList.add('agarrando');
  });
  const soltar = (e) => {
    if (!toque) return; const { papel: o, lejos, oz } = toque, clic = e.type === 'pointerup' && lejos < 7; toque = null; cv.classList.remove('agarrando');
    if (!o) return; o.tiron = null; o.quiere = 0;
    if (o.visita && lejos >= 7) return void soltarVisita(o);
    if (o.clase === 'nota' && lejos >= 7) { o.z = oz; o.ubicar(); const p = D.piezas.get(o.pieza); D.guardar(p, { x: o.x - xIdeas(), y: o.y }, true); sonido.pegar(); return; }
    if (!clic) return;
    if (o.proyecto) accion.proyecto(o.proyecto); else op.abrir(D.piezas.get(o.pieza));
  };
  cv.addEventListener('pointerup', soltar); cv.addEventListener('pointercancel', soltar);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); irA = topar(irA + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * .004); }, { passive: false });
  cv.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1.4, ArrowRight: 1.4 }[e.key]; if (d) irA = topar(irA + d); });

  /* Cuadro a cuadro */
  const inicio = performance.now(); let antes = inicio, turno = 0, resto = 0, cuadro = 0, quietaDesde = 0, muestras = []; const L = { x: 0, y: 0, vx: 0, vy: 0 }, abajo = new T.Vector3(0, -1, 0);
  function dibujar(ahora) {
    requestAnimationFrame(dibujar); if (document.hidden) { antes = ahora; return; }
    if (op.tapada()) { antes = ahora; return; } if (op.escribiendo() && (calor < .015 && ahora - quietaDesde > 900 || ++cuadro % 2)) return; if (!op.escribiendo()) quietaDesde = ahora;
    if (nivel < 3 && !window.__fijo && !op.escribiendo() && ahora - antes < 400 && ahora - inicio > 4000) { muestras.push(ahora - antes); if (muestras.length === 45) { const m = muestras.sort((a, b) => a - b)[25]; muestras = []; if (m > 20.5) { nivel++; nitidez(); medir(); try { localStorage.setItem('lep-nivel', nivel); } catch {} } } }
    const dt = Math.min(.05, (ahora - antes) / 1000); antes = ahora; if (!op.frenado()) t += dt;
    camX += (irA - camX) * Math.min(1, dt * (op.frenado() ? 60 : 4.5));
    cam.position.set(camX + (op.frenado() ? 0 : mx * .55), op.frenado() ? 0 : my * .25, 9); cam.lookAt(camX, 0, 0); cam.updateMatrixWorld();
    const borde = ancho() * .5 + 2.2; turno++; for (const o of papeles) o.malla.visible = !!o.vuelo || Math.abs(o.x - camX) < borde;
    resto = Math.min(resto + dt, .034); while (resto >= 1 / 60) { resto -= 1 / 60; for (const o of papeles) if (!o.vuelo && o.malla.visible) o.paso(op.frenado() ? 0 : 1); mano.vx *= .8; mano.vy *= .8; }
    for (const o of papeles) { if (o.vuelo) o.volar(); if (o.malla.visible && (o.vuelo || o.tiron || o.clase === 'soga' || o.quiere || turno % 2 === papeles.indexOf(o) % 2)) o.mostrar(); else if (!o.malla.visible) for (const m of o.extras) m.visible = false; if (o.cae && ahora - o.cae > 1500) o.quitar(); } papeles = papeles.filter((o) => o.vivo);

    /* La lámpara es un péndulo que mira a tu mano */
    const a = Math.min(1, ancho() / 9), bx = camX + mx * ancho() * .5, by = my * 3.1, k = 1 - Math.exp(-dt * 7);
    L.vx += ((bx - L.x) * 26 - L.vx * 6) * dt; L.vy += ((by - L.y) * 26 - L.vy * 6) * dt; if (op.frenado()) { L.x = bx; L.y = by; L.vx = L.vy = 0; } L.x += L.vx * dt; L.y += L.vy * dt;
    const lx = camX + (L.x - camX) * .45 + 1.1 * a, ly = 1.74 + L.y * .05; lamp.position.set(lx, ly, 2.9);
    aux.set(L.x, L.y - .2, 0).sub(lamp.position).normalize(); lamp.quaternion.setFromUnitVectors(abajo, aux); lamp.scale.setScalar(.6 + .25 * a);
    foco.position.copy(lamp.position).addScaledVector(aux, .15).setZ(3.6); foco.target.position.set(L.x, L.y - .15, 0);
    cableG.attributes.position.setXYZ(0, lx, ly + .3, 2.9); cableG.attributes.position.setXYZ(1, camX + 1.1 * a, 5, 2.9); cableG.attributes.position.needsUpdate = true;
    calor *= Math.exp(-dt * 2.2); dia += ((D.ajustes.luz ? 1 : 0) - dia) * k;
    const titila = op.frenado() ? 1 : 1 + Math.sin(t * 31) * .008 + (Math.sin(t * 1.7) > .995 ? -.25 : 0);
    foco.intensity = (4.2 + calor * 1.6) * titila * (1 - dia * .5); foco.angle = .74 + dia * .2; cielo.intensity = 1.75 * hora.fuerza + dia * 2; roja.intensity = 10 * hora.roja; if (gotas.visible) llover(dt); cielo.color.copy(hora.cielo).lerp(aux2.setStyle('#fff4e4'), dia);

    /* Un auto que pasa por la calle cada tanto */
    const c = (t % 13) / 3.4; auto.intensity = c < 1 && !op.frenado() ? Math.sin(c * Math.PI) * 1.7 * (1 - dia) : 0; auto.position.set(camX - 13 + c * 26, -1.5, 7); auto.target.position.set(camX - 9 + c * 18, .2, 0);
    neon.intensity = 3.5 * (op.frenado() || Math.sin(t * .9) > -.96 ? 1 : .3);
    if (!op.frenado()) { for (let i = 0; i < nP; i++) { pp[i * 3] += Math.sin(t * .3 + i) * .0009; pp[i * 3 + 1] -= .0011; if (pp[i * 3 + 1] < -3.4) pp[i * 3 + 1] = 3.4; } polvoG.attributes.position.needsUpdate = true; } polvo.position.x = camX; roja.position.x = camX + 8.6; neon.position.x = camX - 6.4; if (papelitos) papelitos(dt);
    if (turno % 2 || nivel === 0 || toque) R.shadowMap.needsUpdate = true;
    R.render(S, cam);
  }
  const aux2 = new T.Color();

  /* La pared viva: el color de la hora, lluvia algunos días y, cada tanto, un papel viejo que se cae para que lo releas. */
  const NG = 220, gp = new Float32Array(NG * 6), gG = new T.BufferGeometry(); gG.setAttribute('position', new T.BufferAttribute(gp, 3)); const gotas = new T.LineSegments(gG, new T.LineBasicMaterial({ color: '#bcd0ee', transparent: true, opacity: .34 })); gotas.frustumCulled = false; gotas.visible = false; S.add(gotas); const gv = Array.from({ length: NG }, () => [azar(8, -8), azar(5, -5), azar(5.5, 1.5), azar(11, 7)]);
  const hora = { cielo: new T.Color('#8fa6e8'), fuerza: 1, roja: 1 };
  function clima() {
    const v = D.ajustes.paredViva !== false, h = new Date().getHours() + new Date().getMinutes() / 60, dd = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5), azarDia = (Math.sin(dd * 127.1) * 43758.5453) % 1; const T0 = [[0, '#6f86d8', .72, 1.25], [5, '#7f93dd', .8, 1.1], [7, '#ffb59a', 1.1, .8], [10, '#d5e2ff', 1.4, .5], [16, '#e8e0ff', 1.3, .6], [18.5, '#ff9d7a', 1.12, .9], [20.5, '#a58be0', .95, 1.1], [24, '#6f86d8', .72, 1.25]];
    if (v) { const i = T0.findLastIndex((x) => x[0] <= h), a = T0[i], b = T0[i + 1] || a, k = b === a ? 0 : (h - a[0]) / (b[0] - a[0]); hora.cielo.setStyle(a[1]).lerp(new T.Color(b[1]), k); hora.fuerza = a[2] + (b[2] - a[2]) * k; hora.roja = a[3] + (b[3] - a[3]) * k; } else { hora.cielo.setStyle('#8fa6e8'); hora.fuerza = hora.roja = 1; }
    gotas.visible = v && !op.frenado() && (window.__llueve ?? Math.abs(azarDia) < .28); return { lluvia: gotas.visible, fuerza: hora.fuerza };
  }
  clima(); setInterval(clima, 60000);
  const llover = (dt) => { for (let i = 0; i < NG; i++) { const q = gv[i]; q[1] -= q[3] * dt; if (q[1] < -5) { q[1] = 5; q[0] = azar(8, -8); } const j = i * 6; gp[j] = camX + q[0]; gp[j + 1] = q[1]; gp[j + 2] = q[2]; gp[j + 3] = camX + q[0] - .03; gp[j + 4] = q[1] + .32; gp[j + 5] = q[2]; } gG.attributes.position.needsUpdate = true; };
  let visita = null; const HOY = 'lep-visita';
  function visitar(ya) {
    if (visita?.vivo || (!ya && (D.ajustes.paredViva === false || op.frenado() || op.tapada() || op.escribiendo() || document.hidden || leer(HOY) === D.hoy()))) return null; const l = D.vivas((p) => D.esTexto(p) && p.tipo !== 'Idea' && p.proyecto !== D.ajustes.proyecto && (p.texto || '').length > 60 && !de(p.id)).sort((a, b) => a.editada.localeCompare(b.editada)).slice(0, 12), p = l[Math.random() * l.length | 0]; if (!p) return null; try { localStorage.setItem(HOY, D.hoy()); } catch {}
    const ls = p.texto.split('\n').filter((x) => x.trim().length > 12 && !/^\[/.test(x)), i = Math.max(0, Math.random() * (ls.length - 2) | 0), [c] = lienzo(440, 400); dibujarNota({ ...p, tipo: 'Cita', texto: ls.slice(i, i + 3).join('\n'), autor: D.nombreDe(p) }, 3, c); const m = ancho() < 7 ? 0 : azar(1.6, -1.6);
    const o = visita = new Papel({ clase: 'nota', w: 1.75, h: 1.59, nx: 8, ny: 8, x: camX + m, y: .15, z: .95, giro: azar(.16, -.16), k: 3, canvas: c, pieza: p.id }); o.visita = true; papeles.push(o); if (!op.frenado()) { for (let k = 1; k < o.p.length; k += 3) { o.p[k] += 5.4; o.p[k + 1] += 1.2; } o.q.set(o.p); o.baja = { d: 5.4, v: 0 }; } sonido.papel(); setTimeout(() => { if (o.vivo && !o.vuelo && !o.cae) soltarVisita(o); }, 40000); return p.id;
  }
  const soltarVisita = (o) => { o.pega.fill(0); o.fijo.fill(0); o.clase = 'soga'; o.cae = performance.now(); if (visita === o) visita = null; };
  setTimeout(() => { visitar(); setInterval(visitar, 90000); }, 22000);

  /* Papelitos de colores al terminar un texto */
  let papelitos = null;
  function festejar() {
    calor = 1; if (op.frenado()) return; const n = 90, m = new T.InstancedMesh(new T.PlaneGeometry(.09, .13), new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .8 }), n), o = new T.Object3D(), q = Array.from({ length: n }, () => [camX + azar(4.5, -4.5), azar(6, 3.4), azar(3.5, .8), azar(6), azar(6), azar(2.4, 1.1)]); q.forEach((_, i) => m.setColorAt(i, new T.Color(['#ffd21f', '#ff5f9a', '#5f86ff', '#35c48a', '#fffaf0'][i % 5]))); S.add(m); let v = 0;
    papelitos = (dt) => { v += dt; q.forEach((x, i) => { x[1] -= x[5] * dt; o.position.set(x[0] + Math.sin(v * 2 + i) * .25, x[1], x[2]); o.rotation.set(x[3] + v * 3, x[4] + v * 2, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; if (v > 6) { S.remove(m); m.geometry.dispose(); m.material.dispose(); papelitos = null; } };
  }
  const accion = {
    abrir(p, fin) {
      sonido.papel(); if (p.tipo !== 'Idea' && p.proyecto !== 'ideas' && p.proyecto !== D.ajustes.proyecto) { D.ajustar('proyecto', p.proyecto); op.alElegir(p.proyecto); colgar(true); }
      const o = de(p.id); if (!o || op.tapada()) return fin(); o.tiron = null; o.vuelo = { t0: performance.now(), desde: o.p.slice(), fin };
    },
    cerrar(p) { sonido.papel(); const o = de(p.id); if (o) { accion.actualizar(p); if (o.vuelo) o.vuelo = { t0: performance.now(), desde: o.hogar.slice(), vuelta: true }; } accion.poner(); },
    proyecto(id) { if (id === D.ajustes.proyecto) return; sonido.papel(); D.ajustar('proyecto', id); op.alElegir(id); colgar(); },
    ir(id) { irA = topar(id === 'ideas' ? xIdeas() + 1.4 : ancho() < 7 ? xDe(id) : Math.max(-.2, xDe(id) - .4)); op.tocar(); },
    idea(p) { const o = nota(p); irA = topar(o.x); sonido.pegar(); if (!op.frenado()) o.vuelo = { t0: performance.now(), desde: o.hogar.slice(), vuelta: true }; },
    actualizar(p) { const o = de(p.id); if (!o) return; (o.clase === 'nota' ? dibujarNota : dibujarHoja)(p, o.k, o.canvas); o.tex.needsUpdate = true; },
    /* Vuelve a poner en su lugar todo lo que cambió fuera de la pared. */
    poner() {
      const ids = D.proyectos().map((p) => [p.id, p.titulo, p.portada, p.semilla].join()).join('|');
      if (ids !== accion.firma) { accion.firma = ids; for (const o of papeles) if (o.clase !== 'soga') o.quitar(); papeles = papeles.filter((o) => o.vivo); D.proyectos().forEach(pegarAfiche); notas(); if (!D.proyectos().some((p) => p.id === D.ajustes.proyecto) && D.proyectos()[0]) { D.ajustar('proyecto', D.proyectos()[0].id); op.alElegir(D.ajustes.proyecto); } }
      for (const o of papeles) if (o.clase === 'nota' && !o.visita) { const p = D.piezas.get(o.pieza); if (!p || p.borrada || (p.tipo !== 'Cita' && p.proyecto !== 'ideas')) accion.sacar(o.pieza); }
      for (const p of D.vivas((x) => x.tipo === 'Idea' && x.proyecto === 'ideas')) if (!de(p.id)) nota(p); colgar(true); irA = topar(irA);
    },
    sacar(id) { const o = de(id); if (!o) return; o.vuelo = null; o.q.set(o.p); o.pega.fill(0); o.fijo.fill(0); o.clase = 'soga'; o.cae = performance.now(); },
    tecla() { calor = Math.min(1, calor + .3); }, festejar, clima, visitar, prueba: () => ({ papeles, camX, nivel })
  };
  accion.firma = D.proyectos().map((p) => [p.id, p.titulo, p.portada, p.semilla].join()).join('|');
  requestAnimationFrame(dibujar);
  return accion;
}
