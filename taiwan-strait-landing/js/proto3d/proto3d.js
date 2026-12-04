'use strict';
// 3D 地圖原型（獨立頁面 proto3d.html，不影響遊戲）：真實海岸線（geo.js）＋ SRTM 高程（dem.js）畫成可旋轉、傾斜、縮放的 3D 地形，
// 加上示意的艦艇、部隊、城市標籤與一發飛彈軌跡，用來試手機上的手感與流暢度。Three.js 只打包用到的類別（vendor/three.min.js，tools/build_three.sh）。
const T = await import('../../vendor/three.min.js');
const LON0 = 120.5, LAT0 = 24.0, KX = 111.32 * Math.cos(LAT0 * Math.PI / 180), KZ = 110.57; // 1 單位＝1 km
const P = (lon, lat) => [(lon - LON0) * KX, -(lat - LAT0) * KZ];
const cv = document.getElementById('c'), hud = document.getElementById('hud');
const renderer = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.outputColorSpace = T.SRGBColorSpace;
const scene = new T.Scene();
scene.background = new T.Color(0x9cc3dd);
scene.fog = new T.Fog(0x9cc3dd, 600, 1500);
const cam = new T.PerspectiveCamera(45, 1, 1, 4000);
scene.add(new T.HemisphereLight(0xeaf4ff, 0x4a5a3a, 1.15));
const sun = new T.DirectionalLight(0xffffff, 1.6); sun.position.set(-300, 500, 200); scene.add(sun);

// 海面
const sea = new T.Mesh(new T.PlaneGeometry(4000, 4000), new T.MeshStandardMaterial({ color: 0x3f7fa8, roughness: .55, metalness: .05 }));
sea.rotation.x = -Math.PI / 2; scene.add(sea);

// 台澎地形：DEM 網格（每點約 2 km），高度可誇張
let EXAG = 4;
const dem = (() => { const s = atob(DEM.b), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; })();
const inPoly = (x, y, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const landPolys = [GEO_TW].concat(GEO_PH);
function buildTerrain() {
  const W = DEM.w, H = DEM.h, g = new T.BufferGeometry(), pos = new Float32Array(W * H * 3), col = new Float32Array(W * H * 3), land = new Uint8Array(W * H);
  const c = new T.Color();
  for (let r = 0; r < H; r++) for (let q = 0; q < W; q++) {
    const i = r * W + q, lon = DEM.lon0 + q * DEM.d, lat = DEM.lat1 - r * DEM.d, m = dem[i] * 20;
    const isL = m > 0 || landPolys.some(p => inPoly(lon, lat, p)); land[i] = isL ? 1 : 0;
    const [x, z] = P(lon, lat); pos.set([x, isL ? (0.4 + m / 1000 * EXAG) : -3, z], i * 3);
    if (m < 200) c.setRGB(.42, .6, .32); else if (m < 1000) c.setRGB(.36 + m / 5000, .5, .28); else if (m < 2500) c.setRGB(.52, .46, .34); else c.setRGB(.9, .9, .92);
    col.set([c.r, c.g, c.b], i * 3);
  }
  const idx = [];
  for (let r = 0; r < H - 1; r++) for (let q = 0; q < W - 1; q++) { const a = r * W + q, b = a + 1, d = a + W, e = d + 1; if (land[a] || land[b] || land[d] || land[e]) idx.push(a, d, b, b, d, e); }
  g.setIndex(idx); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .95, flatShading: false }));
}
let terrain = buildTerrain(); scene.add(terrain);

// 大陸、金門、先島：平面陸塊（沒有高程資料）
const flatLand = (polys, color, h) => { const grp = new T.Group(); for (const poly of polys) { const sh = new T.Shape(); poly.forEach(([lon, lat], i) => { const [x, z] = P(lon, lat); i ? sh.lineTo(x, -z) : sh.moveTo(x, -z); }); const m = new T.Mesh(new T.ShapeGeometry(sh), new T.MeshStandardMaterial({ color, roughness: 1 })); m.rotation.x = -Math.PI / 2; m.position.y = h; grp.add(m); } return grp; };
scene.add(flatLand(GEO_CN, 0xc9bf9e, 0.6));
scene.add(flatLand(GEO_KM, 0xc9bf9e, 0.6));
scene.add(flatLand(GEO_JP, 0xd4cdb0, 0.6));

// 城市標籤（Sprite＋CanvasTexture）
const label = (txt, lon, lat, col) => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 256; c.height = 64; x.font = 'bold 34px sans-serif'; x.textAlign = 'center'; x.lineWidth = 7; x.strokeStyle = 'rgba(255,255,255,.95)'; x.strokeText(txt, 128, 44); x.fillStyle = col || '#22313f'; x.fillText(txt, 128, 44);
  const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false, transparent: true, sizeAttenuation: false })); const [px, pz] = P(lon, lat); s.position.set(px, 12, pz); const k = 0.11; s.scale.set(k, k / 4, 1); /* 固定螢幕大小，遠近都看得清楚 */ s.renderOrder = 5; scene.add(s); return s; };
[['台北', 121.52, 25.04], ['台中', 120.68, 24.15], ['高雄', 120.30, 22.62], ['花蓮', 121.60, 23.98], ['澎湖', 119.58, 23.57], ['金門', 118.35, 24.44], ['廈門', 118.09, 24.48, '#8a2b22'], ['福州', 119.30, 26.08, '#8a2b22'], ['平潭', 119.79, 25.50, '#8a2b22']].forEach(a => label(a[0], a[1], a[2], a[3]));

// 示意棋子：守方旅（藍色方塊）、攻方艦艇（紅色船形），用 InstancedMesh 一次畫
const pieces = (spots, geo, color, y) => { const m = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ color, roughness: .5 }), spots.length), o = new T.Group(); spots.forEach(([lon, lat, rot], i) => { const [x, z] = P(lon, lat); o.position.set(x, y, z); o.rotation.y = rot || 0; o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); scene.add(m); return m; };
pieces([[121.45, 25.05], [121.30, 24.95], [120.95, 24.80], [120.70, 24.25], [120.55, 23.95], [120.25, 23.05], [120.35, 22.70]], new T.BoxGeometry(6, 4, 6), 0x2f5f9e, 3);
const ship = new T.ConeGeometry(2.2, 9, 5); ship.rotateX(Math.PI / 2);
const ships = [[119.95, 25.15, .6], [120.05, 24.95, .6], [119.90, 24.75, .5], [120.15, 25.35, .7], [120.25, 24.55, .5], [119.75, 24.40, .4], [120.35, 25.05, .7], [119.85, 25.55, .9]];
pieces(ships, ship, 0xb33a2e, 1.5);

// 一發彈道飛彈：從福建飛向台中，拋物線、尾跡、落點閃光
const mis = new T.Mesh(new T.SphereGeometry(1.6, 10, 8), new T.MeshBasicMaterial({ color: 0xfff1b0 })); scene.add(mis);
const trailG = new T.BufferGeometry(), trailN = 40, trailP = new Float32Array(trailN * 3); trailG.setAttribute('position', new T.Float32BufferAttribute(trailP, 3));
const trail = new T.Line(trailG, new T.LineBasicMaterial({ color: 0xff8a3c })); scene.add(trail);
const flash = new T.Mesh(new T.SphereGeometry(1, 16, 12), new T.MeshBasicMaterial({ color: 0xffb347, transparent: true })); scene.add(flash); flash.visible = false;
const A = P(118.6, 25.2), B = P(120.68, 24.2); let mt = 0;
function stepMissile(dt) {
  mt += dt / 2.6; if (mt > 1.25) mt = 0;
  const k = Math.min(1, mt), x = A[0] + (B[0] - A[0]) * k, z = A[1] + (B[1] - A[1]) * k, y = 4 + 160 * 4 * k * (1 - k);
  mis.visible = mt <= 1; mis.position.set(x, y, z);
  trailP.copyWithin(3, 0, (trailN - 1) * 3); trailP.set([x, y, z], 0); trailG.attributes.position.needsUpdate = true; trail.visible = mt <= 1;
  if (mt > 1) { flash.visible = true; const f = (mt - 1) / .25; flash.position.set(B[0], 3, B[1]); flash.scale.setScalar(2 + f * 14); flash.material.opacity = 1 - f; } else flash.visible = false;
}

// 鏡頭：像 Google 地圖——單指拖曳平移、雙指捏合縮放＋旋轉、雙指上下移動調整傾斜；電腦：左鍵平移、右鍵（或 Shift）旋轉傾斜、滾輪縮放
const V = { tx: 0, tz: 0, dist: 780, yaw: 0, pitch: 0.95 };
const clampV = () => { V.dist = Math.max(40, Math.min(1600, V.dist)); V.pitch = Math.max(0.12, Math.min(1.45, V.pitch)); };
function placeCam() { clampV(); const cp = Math.cos(V.pitch), sp = Math.sin(V.pitch); cam.position.set(V.tx + V.dist * cp * Math.sin(V.yaw), V.dist * sp, V.tz + V.dist * cp * Math.cos(V.yaw)); cam.lookAt(V.tx, 0, V.tz); }
const ptr = new Map(); let g0 = null;
const panBy = (dx, dy) => { const s = V.dist / cv.clientHeight * 0.9, c = Math.cos(V.yaw), si = Math.sin(V.yaw); V.tx -= (dx * c + dy * si / Math.max(.3, Math.sin(V.pitch))) * s; V.tz -= (-dx * si + dy * c / Math.max(.3, Math.sin(V.pitch))) * s; };
const two = () => { const [a, b] = [...ptr.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x), my: (a.y + b.y) / 2, mx: (a.x + b.x) / 2 }; };
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button, sh: e.shiftKey }); g0 = ptr.size === 2 ? Object.assign(two(), { v: { ...V } }) : null; });
cv.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (ptr.size === 1) { if (p.b === 2 || p.sh) { V.yaw -= dx * 0.006; V.pitch += dy * 0.005; } else panBy(dx, dy); }
  else if (ptr.size === 2 && g0) { const t = two(); V.dist = g0.v.dist * g0.d / Math.max(10, t.d); V.yaw = g0.v.yaw + (t.ang - g0.ang); V.pitch = g0.v.pitch + (t.my - g0.my) * 0.004; panBy(t.mx - (g0.pmx ?? t.mx), 0); g0.pmx = t.mx; }
  placeCam(); });
const up = e => { ptr.delete(e.pointerId); g0 = ptr.size === 2 ? Object.assign(two(), { v: { ...V } }) : null; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => { e.preventDefault(); V.dist *= Math.exp(e.deltaY * 0.0012); placeCam(); }, { passive: false });

// 介面
document.getElementById('exag').onchange = e => { EXAG = +e.target.value; scene.remove(terrain); terrain.geometry.dispose(); terrain = buildTerrain(); scene.add(terrain); };
document.getElementById('reset').onclick = () => { Object.assign(V, { tx: 0, tz: 0, dist: 780, yaw: 0, pitch: 0.95 }); placeCam(); };
document.getElementById('top').onclick = () => { V.pitch = 1.45; V.yaw = 0; placeCam(); };
document.getElementById('low').onclick = () => { V.pitch = 0.3; V.dist = 260; placeCam(); };

function resize() { const w = cv.clientWidth, h = cv.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize(); placeCam();
let last = performance.now(), frames = 0, acc = 0;
renderer.setAnimationLoop(() => { const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now; stepMissile(dt); renderer.render(scene, cam);
  frames++; acc += dt; if (acc >= 1) { hud.textContent = Math.round(frames / acc) + ' fps'; frames = 0; acc = 0; } });
window.__p3d = { V, scene, renderer };
