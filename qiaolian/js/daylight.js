// 真實自然採光引擎：板橋太陽方位/高度角、窗戶進光分類(外窗/陽台/深工作陽台)、2次漫反射輻射計算、採光熱力圖(Lux)與圖例
const DAYLIGHT = (() => {
  const LAT = 25.0343 * Math.PI / 180, LON = 121.4767; // 新北市板橋區
  const TIMES = {
    morn:     { label: '上午 9:00', hr: 9.0,  clear: true },
    noon:     { label: '正午 12:00', hr: 12.0, clear: true },
    aft:      { label: '下午 15:30', hr: 15.5, clear: true },
    overcast: { label: '陰天',       hr: 12.0, clear: false },
    night:    { label: '晚上',       hr: 21.0, clear: false }
  };
  const SEASONS = {
    eq:  { label: '春秋分', dec: 0 },
    sum: { label: '夏至',   dec: 23.44 },
    win: { label: '冬至',   dec: -23.44 }
  };

  let TIMEK = 'morn', SEASK = 'eq', HEAT = false;
  try {
    const t = localStorage.getItem('qiaolian-time'); if (t && TIMES[t]) TIMEK = t;
    const s = localStorage.getItem('qiaolian-season'); if (s && SEASONS[s]) SEASK = s;
    HEAT = localStorage.getItem('qiaolian-heat') === '1';
  } catch (_) {}

  let heatMesh = null, solveTimer = null, lastSol = null, lastRooms = [], activeWlpWins = [];
  let savedSun = null, savedHemi = null;
  let bouncePeaks = []; // [{x,z,lux}]

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function solarVec(timeKey, seasonKey) {
    const tk = timeKey || TIMEK, sk = seasonKey || SEASK;
    if (tk === 'night') {
      return { alt: -0.5, altDeg: -29, azDeg: 0, dirWorld: new T.Vector3(0, 1, 0), dirLocal: new T.Vector3(0, 1, 0), sunLux: 0, skyLux: 20, sunColor: 0x334466, skyColor: 0x203050 };
    }
    if (tk === 'overcast') {
      return { alt: Math.PI / 2, altDeg: 90, azDeg: 180, dirWorld: new T.Vector3(0, 1, 0), dirLocal: new T.Vector3(0, 1, 0), sunLux: 0, skyLux: 10000, sunColor: 0xdce4ee, skyColor: 0xdce4ee };
    }
    const hr = TIMES[tk].hr;
    const dec = SEASONS[sk].dec * Math.PI / 180;
    const solarHr = hr + (LON - 120) / 15; // 台灣標準時區東經 120°
    const ha = (solarHr - 12) * 15 * Math.PI / 180;
    const sinAlt = clamp(Math.sin(LAT) * Math.sin(dec) + Math.cos(LAT) * Math.cos(dec) * Math.cos(ha), -1, 1);
    const alt = Math.asin(sinAlt);
    const cosAlt = Math.max(1e-5, Math.cos(alt));
    const cosAz = clamp((Math.sin(dec) - Math.sin(LAT) * sinAlt) / (Math.cos(LAT) * cosAlt), -1, 1);
    let az = Math.acos(cosAz); // 0=N, pi=S
    if (ha > 0) az = Math.PI * 2 - az; // 下午太陽偏西
    // 世界座標：+x=東, -z=北, +z=南, +y=上
    const dirWorld = new T.Vector3(cosAlt * Math.sin(az), sinAlt, -cosAlt * Math.cos(az)).normalize();
    const ry = typeof tower !== 'undefined' ? -tower.rotation.y : 0;
    const dirLocal = dirWorld.clone().applyAxisAngle(new T.Vector3(0, 1, 0), ry);
    const sunLux = sinAlt > 0 ? 65000 * Math.pow(sinAlt, 0.6) : 0;
    const skyLux = sinAlt > 0 ? 14000 * Math.pow(sinAlt, 0.5) : 50;
    const sunColor = tk === 'noon' ? 0xfff6e8 : 0xffe4b8;
    const skyColor = tk === 'noon' ? 0xeaf2ff : 0xeff3ff;
    return { alt, altDeg: alt * 180 / Math.PI, azDeg: az * 180 / Math.PI, dirWorld, dirLocal, sunLux, skyLux, sunColor, skyColor };
  }

  function azName(deg) {
    const dirs = ['北', '東北', '東', '東南', '南', '西南', '西', '西北'];
    return dirs[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
  }

  function insideRect(u, v, r, pad = 0) {
    return u >= r.u0 - pad && u <= r.u1 + pad && v >= r.v0 - pad && v <= r.v1 + pad;
  }

  function classifyGeometry() {
    if (!IN || !IN.FLRS || !IN.WINS || !IN.PT) return;
    const s = IN.s || 0.01, k = 1 / s;
    // 標記陽台／工作陽台／花台地板
    for (const fl of IN.FLRS) {
      const cu = (fl.u0 + fl.u1) / 2, cv = (fl.v0 + fl.v1) / 2;
      let best = '', bd = 1e9;
      for (const [t0, lu, lv] of (IN.LB || [])) {
        const t = t0.split('\n')[0];
        if (/比例尺|鞋櫃|＋/.test(t)) continue;
        const d = Math.hypot(lu - cu, lv - cv);
        if (d < bd) { bd = d; best = t; }
      }
      fl.roomName = best;
      fl.isBalc = /陽台|花台/.test(best);
      if (!fl.isBalc && fl.m === IM.mTileG) {
        // 雙重確認：如果這塊室外灰磚面積較小且靠近陽台標籤或邊界，標記為陽台
        const insideOther = (IN.LB || []).some(([t0, lu, lv]) => /陽台|花台/.test(t0) && insideRect(lu, lv, fl, 4));
        if (insideOther) fl.isBalc = true;
      }
    }
    const isIndoorPt = (u, v) => IN.FLRS.some(f => !f.isBalc && insideRect(u, v, f, 2));
    const isBalcPt = (u, v) => IN.FLRS.some(f => f.isBalc && insideRect(u, v, f, 2));
    const [pcu, pcv] = IN.P.c;

    // 計算每個窗戶的單位外法線、陽台遮蔽深度、天空可視因子(svf)
    for (const w of IN.WINS) {
      const [x0, z0] = IN.PT(w.u0, w.v0), [x1, z1] = IN.PT(w.u1, w.v1);
      w.x0 = x0; w.z0 = z0; w.x1 = x1; w.z1 = z1;
      w.cx = (x0 + x1) / 2; w.cz = (z0 + z1) / 2; w.cy = (w.y0 + w.y1) / 2;
      const mu = (w.u0 + w.u1) / 2, mv = (w.v0 + w.v1) / 2;
      let nu = 0, nv = 0;
      const probe = 0.4 * k;
      if (w.hor) {
        const pPlus = isIndoorPt(mu, mv + probe), pMinus = isIndoorPt(mu, mv - probe);
        if (pPlus && !pMinus) nv = -1;
        else if (pMinus && !pPlus) nv = 1;
        else nv = mv >= pcv ? 1 : -1;
      } else {
        const pPlus = isIndoorPt(mu + probe, mv), pMinus = isIndoorPt(mu - probe, mv);
        if (pPlus && !pMinus) nu = -1;
        else if (pMinus && !pPlus) nu = 1;
        else nu = mu >= pcu ? 1 : -1;
      }
      w.nu = nu; w.nv = nv;
      const [ox, oz] = IN.PT(mu + nu * k, mv + nv * k);
      const [bx, bz] = IN.PT(mu, mv);
      const l = Math.hypot(ox - bx, oz - bz) || 1;
      w.nx = (ox - bx) / l; w.nz = (oz - bz) / l;

      // 量測往外延伸的陽台遮蔽深度
      let balcDepth = 0;
      for (let d = 0.2; d <= 3.6; d += 0.2) {
        const tu = mu + nu * d * k, tv = mv + nv * d * k;
        if (isBalcPt(tu, tv)) balcDepth = d;
        else if (balcDepth > 0 && d > balcDepth + 0.4) break;
      }
      // 廚房通往工作陽台的側門（往外進工作陽台且另一側有牆/欄杆深包）
      if (balcDepth > 0.2 && !w.hor) {
        const sideBalc = IN.FLRS.find(f => f.isBalc && insideRect(mu + nu * 0.5 * k, mv + nv * 0.5 * k, f, 3));
        if (sideBalc) {
          const spanU = (sideBalc.u1 - sideBalc.u0) * s, spanV = (sideBalc.v1 - sideBalc.v0) * s;
          if (Math.max(spanU, spanV) >= 1.8) balcDepth = Math.max(balcDepth, 2.2);
        }
      }
      // 若窗戶前方有大段工作陽台遮蔽（例如 A2/A7 次臥窗朝向 2.45m 深工作陽台）
      if (balcDepth > 0.2 && w.hor) {
        const frontBalc = IN.FLRS.find(f => f.isBalc && insideRect(mu + nu * 0.5 * k, mv + nv * 0.5 * k, f, 3));
        if (frontBalc) {
          const depth = w.hor ? (frontBalc.v1 - frontBalc.v0) * s : (frontBalc.u1 - frontBalc.u0) * s;
          balcDepth = Math.max(balcDepth, depth);
        }
      }
      w.balcDepth = balcDepth;
      w.svf = balcDepth < 0.3 ? 0.82 : balcDepth < 1.8 ? 0.45 : 0.20;
    }
  }

  // 2D 線段與軸對齊矩形相交測試 (Slab method)
  function segHitsAABB(u0, v0, u1, v1, r, pad = 0) {
    const x0 = r.u0 - pad, x1 = r.u1 + pad, y0 = r.v0 - pad, y1 = r.v1 + pad;
    const dx = u1 - u0, dy = v1 - v0;
    let tmin = 0, tmax = 1;
    if (Math.abs(dx) < 1e-8) { if (u0 < x0 || u0 > x1) return false; }
    else {
      let tx1 = (x0 - u0) / dx, tx2 = (x1 - u0) / dx;
      if (tx1 > tx2) { const tmp = tx1; tx1 = tx2; tx2 = tmp; }
      tmin = Math.max(tmin, tx1); tmax = Math.min(tmax, tx2);
      if (tmin > tmax) return false;
    }
    if (Math.abs(dy) < 1e-8) { if (v0 < y0 || v0 > y1) return false; }
    else {
      let ty1 = (y0 - v0) / dy, ty2 = (y1 - v0) / dy;
      if (ty1 > ty2) { const tmp = ty1; ty1 = ty2; ty2 = tmp; }
      tmin = Math.max(tmin, ty1); tmax = Math.min(tmax, ty2);
      if (tmin > tmax) return false;
    }
    // 排除起終點緊貼窗框自身的牆面（避免窗戶邊界自我遮蔽）
    return tmax > 0.02 && tmin < 0.98;
  }

  function rayTrans(u0, v0, u1, v1, yMid) {
    let tr = 1.0;
    for (const wl of IN.WALLS) {
      if (yMid < wl.y0 || yMid > wl.y1) continue;
      if (segHitsAABB(u0, v0, u1, v1, wl, -0.5)) return 0;
    }
    for (const ob of IN.TALL) {
      if (yMid < ob.y0 || yMid > ob.y1) continue;
      if (segHitsAABB(u0, v0, u1, v1, ob, -0.5)) {
        tr *= ob.trans;
        if (tr < 0.02) return 0;
      }
    }
    for (const dr of RDOORS) {
      if (!dr.geom || dr.open || dr.c.t === 'none') continue;
      const g = dr.geom;
      if (yMid > g.h) continue;
      const box = g.hor
        ? { u0: g.a, u1: g.b, v0: g.c - Math.max(2, g.t / 2), v1: g.c + Math.max(2, g.t / 2) }
        : { u0: g.c - Math.max(2, g.t / 2), u1: g.c + Math.max(2, g.t / 2), v0: g.a, v1: g.b };
      if (segHitsAABB(u0, v0, u1, v1, box, 0)) {
        tr *= dr.c.g ? 0.72 : 0.0;
        if (tr < 0.02) return 0;
      }
    }
    return tr;
  }

  function srgbLum(mat) {
    if (!mat || !mat.color) return 0.65;
    const c = mat.color.clone();
    if (mat.__lin) c.convertLinearToSRGB();
    return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  }

  const RAMP = [
    [0,    [24,  28,  74]],
    [30,   [37,  99,  235]],
    [75,   [20,  184, 166]],
    [150,  [132, 204, 22]],
    [300,  [250, 204, 21]],
    [600,  [249, 115, 22]],
    [1500, [255, 243, 176]]
  ];
  function luxColor(lux) {
    if (lux <= 0) return RAMP[0][1];
    for (let i = 0; i < RAMP.length - 1; i++) {
      const [l0, c0] = RAMP[i], [l1, c1] = RAMP[i + 1];
      if (lux <= l1) {
        const t = (lux - l0) / (l1 - l0);
        return [
          Math.round(c0[0] + (c1[0] - c0[0]) * t),
          Math.round(c0[1] + (c1[1] - c0[1]) * t),
          Math.round(c0[2] + (c1[2] - c0[2]) * t)
        ];
      }
    }
    return RAMP[RAMP.length - 1][1];
  }

  function solve() {
    if (!IN || !IN.P || !IN.WINS || !IN.FLRS) return;
    classifyGeometry();
    const sol = solarVec(TIMEK, SEASK);
    lastSol = sol;
    const s = IN.s || 0.01, k = 1 / s;
    const [bb0, bb1, bb2, bb3] = IN.P.bb;
    const cellM = 0.20, du = cellM * k;
    const nx = Math.max(8, Math.ceil((bb2 - bb0) / du));
    const nz = Math.max(8, Math.ceil((bb3 - bb1) / du));
    const uOf = ix => bb0 + (ix + 0.5) * du;
    const vOf = iz => bb1 + (iz + 0.5) * du;

    // 計算 IN.PT 的 Jacobian 以便把 dirLocal 轉成 (du, dv)
    const [px0, pz0] = IN.PT(bb0, bb1), [px1, pz1] = IN.PT(bb0 + k, bb1), [px2, pz2] = IN.PT(bb0, bb1 + k);
    const Jux = px1 - px0, Juz = pz1 - pz0, Jvx = px2 - px0, Jvz = pz2 - pz0;
    const det = Jux * Jvz - Jvx * Juz || 1;
    const localToUV = (dx, dz) => [(Jvz * dx - Jvx * dz) / det, (-Juz * dx + Jux * dz) / det];

    const indoor = new Uint8Array(nx * nz);
    const E0 = new Float32Array(nx * nz);
    const Et = new Float32Array(nx * nz);

    const isOpaqueAt = (u, v, y) => {
      for (const ob of IN.TALL) {
        if (ob.trans > 0.1 || y < ob.y0 || y > ob.y1) continue;
        if (insideRect(u, v, ob, -0.5)) return true;
      }
      return false;
    };

    for (let iz = 0; iz < nz; iz++) {
      const v = vOf(iz);
      for (let ix = 0; ix < nx; ix++) {
        const u = uOf(ix), idx = iz * nx + ix;
        if (IN.FLRS.some(f => !f.isBalc && insideRect(u, v, f, 0)) && !isOpaqueAt(u, v, 0.75)) {
          indoor[idx] = 1;
        }
      }
    }

    // 準備太陽方向在 (u, v) 座標的分量（公尺/單位）
    const [su, sv] = localToUV(sol.dirLocal.x, sol.dirLocal.z);
    const sy = sol.dirLocal.y;

    // 預先取樣每扇窗的 4 個點（Pass 1 用）
    const winSamples = IN.WINS.map(w => {
      const pts = [];
      const n = 4;
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n;
        const pu = w.u0 + (w.u1 - w.u0) * f;
        const pv = w.v0 + (w.v1 - w.v0) * f;
        pts.push([pu, pv, w.area / n]);
      }
      return { w, pts };
    });

    // Pass 0 (直射陽光) + Pass 1 (窗戶天空擴散光)
    const yWP = 0.75;
    for (let iz = 0; iz < nz; iz++) {
      const v = vOf(iz);
      for (let ix = 0; ix < nx; ix++) {
        const idx = iz * nx + ix;
        if (!indoor[idx]) continue;
        const u = uOf(ix);
        let eDir = 0, eSky = 0;

        // Pass 0：太陽直射
        if (sol.sunLux > 0 && sy > 0.02) {
          for (const w of IN.WINS) {
            const dotSun = w.nx * sol.dirLocal.x + w.nz * sol.dirLocal.z;
            if (dotSun <= 0.05) continue; // 背面窗曬不到太陽
            // 求解射線 u + t*su*k, v + t*sv*k 與窗戶平面交點
            const den = w.hor ? sv : su;
            if (Math.abs(den) < 1e-4) continue;
            const t = ((w.hor ? (w.v0 - v) : (w.u0 - u)) * s) / den;
            if (t <= 0) continue;
            const yHit = yWP + t * sy;
            if (yHit < w.y0 || yHit > w.y1) continue;
            const hu = u + t * su * k, hv = v + t * sv * k;
            const lo = w.hor ? Math.min(w.u0, w.u1) : Math.min(w.v0, w.v1);
            const hi = w.hor ? Math.max(w.u0, w.u1) : Math.max(w.v0, w.v1);
            const hPos = w.hor ? hu : hv;
            if (hPos < lo || hPos > hi) continue;
            // 陽台上方樓板（挑簷）遮蔽檢查
            if (w.balcDepth > 0.2) {
              const horiz = Math.max(0.05, dotSun);
              const yEdge = yHit + (w.balcDepth / horiz) * sy;
              if (yEdge >= IN.WH) continue;
            }
            const tr = rayTrans(u, v, hu, hv, (yWP + yHit) / 2);
            if (tr > 0.01) {
              eDir = Math.max(eDir, sol.sunLux * Math.sin(sol.alt) * 0.75 * tr);
            }
          }
        }

        // Pass 1：窗戶天空光
        const [cx, cz] = IN.PT(u, v);
        for (const { w, pts } of winSamples) {
          const yWin = (w.y0 + w.y1) / 2;
          for (const [pu, pv, dA] of pts) {
            const [wx, wz] = IN.PT(pu, pv);
            const vx = cx - wx, vy = yWP - yWin, vz = cz - wz;
            const d2 = vx * vx + vy * vy + vz * vz;
            const d = Math.sqrt(d2) || 1;
            const cosW = -(vx * w.nx + vz * w.nz) / d;
            if (cosW <= 0.05) continue;
            const cosF = Math.max(0.15, (yWin - yWP) / d + 0.28);
            const tr = rayTrans(u, v, pu, pv, 1.1);
            if (tr <= 0.01) continue;
            // 垂直窗面面對半個天空，故乘以 0.5；玻璃透光率約 0.72
            eSky += (sol.skyLux * 0.5 * w.svf * 0.72 / Math.PI) * (dA * cosW * cosF) / (d2 + 0.35) * tr;
          }
        }
        // 夜間或極暗環境基礎底光
        E0[idx] = eDir + eSky;
      }
    }

    // Pass 2：0.6m 粗網格 2 次漫反射輻射傳遞
    const grp = 3;
    const cnx = Math.ceil(nx / grp), cnz = Math.ceil(nz / grp);
    const patches = [];
    const pIdxMap = new Int32Array(cnx * cnz).fill(-1);
    for (let cz0 = 0; cz0 < cnz; cz0++) {
      for (let cx0 = 0; cx0 < cnx; cx0++) {
        let sum = 0, cnt = 0, su0 = 0, sv0 = 0;
        for (let dz = 0; dz < grp; dz++) {
          const iz = cz0 * grp + dz; if (iz >= nz) continue;
          for (let dx = 0; dx < grp; dx++) {
            const ix = cx0 * grp + dx; if (ix >= nx) continue;
            const idx = iz * nx + ix;
            if (!indoor[idx]) continue;
            sum += E0[idx]; su0 += uOf(ix); sv0 += vOf(iz); cnt++;
          }
        }
        if (cnt > 0) {
          const pid = patches.length;
          pIdxMap[cz0 * cnx + cx0] = pid;
          const pu = su0 / cnt, pv = sv0 / cnt;
          const [wx, wz] = IN.PT(pu, pv);
          patches.push({ cx0, cz0, u: pu, v: pv, x: wx, z: wz, e0: sum / cnt, b1: 0, b2: 0 });
        }
      }
    }

    const wallAlb = srgbLum(IM.mWall), floorAlb = srgbLum(IM.mMarble);
    const rho = clamp(0.65 * wallAlb + 0.35 * floorAlb, 0.35, 0.78);
    const np = patches.length;
    const nbrs = Array.from({ length: np }, () => []);
    for (let i = 0; i < np; i++) {
      const a = patches[i];
      for (let j = i + 1; j < np; j++) {
        const b = patches[j];
        const d2 = (a.x - b.x) * (a.x - b.x) + (a.z - b.z) * (a.z - b.z);
        if (d2 > 56.25) continue; // > 7.5 m 忽略
        const tr = rayTrans(a.u, a.v, b.u, b.v, 1.2);
        if (tr <= 0.02) continue;
        const f = (0.16 / (d2 + 0.85)) * tr;
        nbrs[i].push([j, f]);
        nbrs[j].push([i, f]);
      }
    }
    // 正規化 form factor 避免能量發散
    for (let i = 0; i < np; i++) {
      let tot = 0;
      for (const [, f] of nbrs[i]) tot += f;
      if (tot > 0.85) {
        const sc = 0.85 / tot;
        for (const p of nbrs[i]) p[1] *= sc;
      }
    }
    // 第 1 次與第 2 次反彈
    for (let i = 0; i < np; i++) {
      let s1 = 0;
      for (const [j, f] of nbrs[i]) s1 += f * patches[j].e0;
      patches[i].b1 = rho * s1;
    }
    for (let i = 0; i < np; i++) {
      let s2 = 0;
      for (const [j, f] of nbrs[i]) s2 += f * patches[j].b1;
      patches[i].b2 = rho * s2;
    }

    // 雙線性取樣反彈光回細網格
    const bounceAt = (fx, fz) => {
      const x0 = clamp(Math.floor(fx), 0, cnx - 1), x1 = clamp(x0 + 1, 0, cnx - 1);
      const z0 = clamp(Math.floor(fz), 0, cnz - 1), z1 = clamp(z0 + 1, 0, cnz - 1);
      const tx = clamp(fx - x0, 0, 1), tz = clamp(fz - z0, 0, 1);
      const val = (cx0, cz0) => {
        const pid = pIdxMap[cz0 * cnx + cx0];
        return pid < 0 ? null : patches[pid].b1 + patches[pid].b2;
      };
      const v00 = val(x0, z0), v10 = val(x1, z0), v01 = val(x0, z1), v11 = val(x1, z1);
      let num = 0, den = 0;
      if (v00 != null) { const w = (1 - tx) * (1 - tz); num += v00 * w; den += w; }
      if (v10 != null) { const w = tx * (1 - tz); num += v10 * w; den += w; }
      if (v01 != null) { const w = (1 - tx) * tz; num += v01 * w; den += w; }
      if (v11 != null) { const w = tx * tz; num += v11 * w; den += w; }
      return den > 0 ? num / den : 0;
    };

    for (let iz = 0; iz < nz; iz++) {
      for (let ix = 0; ix < nx; ix++) {
        const idx = iz * nx + ix;
        if (!indoor[idx]) continue;
        const b = bounceAt((ix + 0.5) / grp - 0.5, (iz + 0.5) / grp - 0.5);
        Et[idx] = E0[idx] + b;
      }
    }

    // 選出最多 4 個彼此間隔 ≥ 2.0 m 的反射光峰值，配置虛擬反射燈 (BLP)
    const sorted = [...patches].sort((a, b) => (b.b1 + b.b2) - (a.b1 + a.b2));
    bouncePeaks = [];
    for (const p of sorted) {
      if (bouncePeaks.length >= 4) break;
      const lux = p.b1 + p.b2;
      if (lux < 8) break;
      if (bouncePeaks.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 2.0)) continue;
      bouncePeaks.push({ x: p.x, z: p.z, lux });
    }

    // 計算各房間平均 Lux（排除陽台、花台、比例尺、鞋櫃）
    const rooms = [];
    for (const [t0, lu, lv] of (IN.LB || [])) {
      const name = t0.split('\n')[0].trim();
      if (!name || /比例尺|花台|陽台|鞋櫃|＋/.test(name)) continue;
      const disp = (typeof FAM !== 'undefined' && FAM && IN.P.r3) ? (({ '第三房': '書房', '次臥': '孩子房' })[name] || name) : name;
      let sum = 0, cnt = 0;
      const radU = 1.4 * k;
      for (let iz = 0; iz < nz; iz++) {
        const v = vOf(iz);
        if (Math.abs(v - lv) > radU) continue;
        for (let ix = 0; ix < nx; ix++) {
          const idx = iz * nx + ix;
          if (!indoor[idx]) continue;
          const u = uOf(ix);
          if (Math.hypot(u - lu, v - lv) > radU) continue;
          if (rayTrans(lu, lv, u, v, 0.9) < 0.5) continue;
          sum += Et[idx]; cnt++;
        }
      }
      if (cnt > 0) rooms.push({ name: disp, lux: Math.round(sum / cnt) });
    }
    lastRooms = rooms;

    renderHeatmap(nx, nz, indoor, Et);
    applyLights();
    updateLegend();
  }

  function renderHeatmap(nx, nz, indoor, Et) {
    const scale = 4, W = nx * scale, H = nz * scale;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    const img = g.createImageData(W, H), d = img.data;

    // 找出該格座標對應世界座標的翻轉方向（確保熱力圖與平面 100% 對齊）
    const [bb0, bb1, bb2, bb3] = IN.P.bb;
    const [x0, z0] = IN.PT(bb0, bb1), [x1, z1] = IN.PT(bb2, bb3);
    const flipX = x1 < x0, flipZ = z1 < z0;

    for (let py = 0; py < H; py++) {
      const fz = (py + 0.5) / scale - 0.5;
      const izC = clamp(Math.floor(fz + 0.5), 0, nz - 1);
      const vIdx = flipZ ? (H - 1 - py) : py;
      for (let px = 0; px < W; px++) {
        const fx = (px + 0.5) / scale - 0.5;
        const ixC = clamp(Math.floor(fx + 0.5), 0, nx - 1);
        const uIdx = flipX ? (W - 1 - px) : px;
        const out = (vIdx * W + uIdx) * 4;
        if (!indoor[izC * nx + ixC]) { d[out + 3] = 0; continue; }

        // 雙線性內插照度
        const x0i = clamp(Math.floor(fx), 0, nx - 1), x1i = clamp(x0i + 1, 0, nx - 1);
        const z0i = clamp(Math.floor(fz), 0, nz - 1), z1i = clamp(z0i + 1, 0, nz - 1);
        const tx = clamp(fx - x0i, 0, 1), tz = clamp(fz - z0i, 0, 1);
        let num = 0, den = 0;
        for (const [cx, cz, w] of [
          [x0i, z0i, (1 - tx) * (1 - tz)],
          [x1i, z0i, tx * (1 - tz)],
          [x0i, z1i, (1 - tx) * tz],
          [x1i, z1i, tx * tz]
        ]) {
          const id = cz * nx + cx;
          if (indoor[id]) { num += Et[id] * w; den += w; }
        }
        const lux = den > 0 ? num / den : Et[izC * nx + ixC];
        let [r, gr, b] = luxColor(lux);
        // 細微等照度線：50 / 150 / 300 lux
        if (Math.abs(lux - 50) < 3.5 || Math.abs(lux - 150) < 7 || Math.abs(lux - 300) < 12) {
          r = Math.min(255, Math.round(r * 0.55 + 255 * 0.45));
          gr = Math.min(255, Math.round(gr * 0.55 + 255 * 0.45));
          b = Math.min(255, Math.round(b * 0.55 + 255 * 0.45));
        }
        d[out] = r; d[out + 1] = gr; d[out + 2] = b; d[out + 3] = 205;
      }
    }
    g.putImageData(img, 0, 0);

    const tex = new T.CanvasTexture(cv);
    tex.encoding = T.sRGBEncoding;
    tex.minFilter = T.LinearFilter;
    tex.magFilter = T.LinearFilter;

    if (heatMesh) {
      if (heatMesh.parent) heatMesh.parent.remove(heatMesh);
      if (heatMesh.material.map) heatMesh.material.map.dispose();
      heatMesh.material.dispose();
      heatMesh.geometry.dispose();
    }
    const w = Math.abs(x1 - x0), dlen = Math.abs(z1 - z0);
    const mat = new T.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.78, depthWrite: false, side: T.DoubleSide });
    heatMesh = new T.Mesh(new T.PlaneGeometry(w, dlen), mat);
    heatMesh.rotation.x = -Math.PI / 2;
    heatMesh.position.set((x0 + x1) / 2, IN.FY + 0.085, (z0 + z1) / 2);
    heatMesh.renderOrder = 6;
    heatMesh.castShadow = false;
    heatMesh.receiveShadow = false;
    heatMesh.visible = HEAT && typeof isI === 'function' && isI(curK);
    IG.add(heatMesh);
  }

  function applyLights() {
    if (!IN || !IN.WINS || !IN.C) return;
    const tk = (typeof night !== 'undefined' && night) ? 'night' : TIMEK;
    const sol = solarVec(tk, SEASK);
    lastSol = sol;
    const isNight = tk === 'night';
    const litMode = typeof LIT !== 'undefined' ? LIT : 'on';

    // 1. 室內太陽平行光 ISUN
    if (typeof ISUN !== 'undefined') {
      if (!isNight && sol.sunLux > 0 && IG.visible) {
        ISUN.position.copy(IN.C).addScaledVector(sol.dirWorld, 15);
        ISUN.target.position.copy(IN.C);
        ISUN.color.set(sol.sunColor);
        ISUN.intensity = (tk === 'noon' ? 2.4 : 2.0) * Math.pow(Math.max(0.05, Math.sin(sol.alt)), 0.35);
        ISUN.castShadow = true;
      } else {
        ISUN.intensity = 0;
        ISUN.castShadow = false;
      }
    }

    // 2. 窗戶天光燈 WLP（依 開窗面積 × svf 排序，前 4 盞啟用即時陰影）
    const ranked = IN.WINS.map((w, idx) => ({ w, idx, score: w.area * (w.svf || 0.5) }))
      .sort((a, b) => b.score - a.score);
    activeWlpWins = [];
    WLP.forEach((l, i) => {
      const item = ranked[i];
      if (!item || !item.w) {
        l.intensity = 0;
        l.castShadow = false;
        l.userData.a = 0;
        l.userData.win = null;
        return;
      }
      const w = item.w;
      const svf = w.svf || 0.5;
      l.position.set(w.cx - w.nx * 0.35, IN.FY + Math.min(w.cy, 1.75), w.cz - w.nz * 0.35);
      l.color.set(sol.skyColor);
      const baseInt = isNight ? Math.min(0.12, w.area * 0.03) : Math.min(2.2, w.area * svf * (tk === 'overcast' ? 1.15 : 1.35));
      l.intensity = baseInt;
      l.userData.a = baseInt;
      l.userData.win = w;
      l.castShadow = IG.visible && !isNight && i < 4 && baseInt > 0.05;
      activeWlpWins.push({ l, w });
    });

    // 3. 虛擬漫反射補光 BLP（不投影）
    if (typeof BLP !== 'undefined') {
      const wallTint = IM.mWall && IM.mWall.color ? IM.mWall.color.clone() : new T.Color(0xf6f0e6);
      const scale = isNight ? 0.05 : (litMode === 'off' ? 1.0 : litMode === 'amb' ? 0.55 : 0.35);
      BLP.forEach((l, i) => {
        const pk = bouncePeaks[i];
        if (!pk) { l.intensity = 0; return; }
        l.position.set(pk.x, IN.FY + 1.5, pk.z);
        l.color.copy(wallTint).lerp(new T.Color(0xffffff), 0.35);
        l.intensity = Math.min(0.65, pk.lux / 450) * scale;
      });
    }

    // 4. 同步室外太陽光方向（僅白天）
    if (!isNight && typeof sun !== 'undefined' && typeof hemi !== 'undefined' && typeof SITE !== 'undefined') {
      if (!savedSun) { savedSun = sun.position.clone(); savedHemi = hemi.intensity; }
      if (tk === 'overcast') {
        sun.intensity = 0.25;
        hemi.intensity = 1.05;
      } else {
        sun.position.set(SITE.x + sol.dirWorld.x * 500, Math.max(40, sol.dirWorld.y * 500), SITE.z + sol.dirWorld.z * 500);
        sun.target.position.set(SITE.x, 0, SITE.z);
        sun.color.set(sol.sunColor);
        sun.intensity = 1.35;
        hemi.intensity = 0.75;
      }
    }
  }

  function updateLegend() {
    const el = document.getElementById('luxleg');
    if (!el) return;
    const show = HEAT && typeof isI === 'function' && isI(curK);
    el.hidden = !show;
    if (!show) return;
    const tk = (typeof night !== 'undefined' && night) ? 'night' : TIMEK;
    const tInfo = TIMES[tk] || TIMES.morn;
    const sInfo = SEASONS[SEASK] || SEASONS.eq;
    const sunTxt = tk === 'night' ? '夜間無日照'
      : tk === 'overcast' ? '陰天擴散天光 (10,000 lux)'
      : `太陽高度 ${Math.round(lastSol.altDeg)}°・方位 ${azName(lastSol.azDeg)}`;
    const badge = r => {
      const cls = r.lux >= 300 ? 'ok' : r.lux >= 150 ? 'mid' : r.lux >= 50 ? 'low' : 'dark';
      return `<span class="lx-b ${cls}">${r.name} <b>${r.lux}</b></span>`;
    };
    el.innerHTML =
      `<div class="lx-hd"><b>${tInfo.label}</b><span>${sInfo.label}・${sunTxt}</span></div>` +
      `<div class="lx-bar"></div>` +
      `<div class="lx-tk"><span>0</span><span>50 暗區</span><span>150 客廳</span><span>300 工作</span><span>600+</span></div>` +
      `<div class="lx-rm">${lastRooms.map(badge).join('')}</div>`;
  }

  function updateVisibility(inInterior) {
    if (heatMesh) heatMesh.visible = HEAT && !!inInterior;
    updateLegend();
  }

  function scheduleSolve() {
    clearTimeout(solveTimer);
    solveTimer = setTimeout(() => solve(), 40);
  }

  function onRebuild() {
    if (heatMesh) heatMesh.visible = false;
    solve();
  }

  function setTime(t) {
    if (!TIMES[t]) return;
    TIMEK = t;
    if (t !== 'night') {
      try { localStorage.setItem('qiaolian-time', t); } catch (_) {}
    }
    if (typeof applyLit === 'function') applyLit();
    solve();
  }

  function setSeason(s) {
    if (!SEASONS[s]) return;
    SEASK = s;
    try { localStorage.setItem('qiaolian-season', s); } catch (_) {}
    if (typeof applyLit === 'function') applyLit();
    solve();
  }

  function setHeat(on) {
    HEAT = !!on;
    try { localStorage.setItem('qiaolian-heat', HEAT ? '1' : '0'); } catch (_) {}
    if (heatMesh) heatMesh.visible = HEAT && typeof isI === 'function' && isI(curK);
    const btn = document.getElementById('v-heat');
    if (btn) btn.classList.toggle('on', HEAT);
    updateLegend();
  }

  function getState() { return { time: TIMEK, season: SEASK, heat: HEAT }; }

  function setHeatMeshVisible(v) { if (heatMesh) heatMesh.visible = v; }

  return {
    solarVec,
    solve,
    applyLights,
    onRebuild,
    scheduleSolve,
    updateVisibility,
    setTime,
    setSeason,
    setHeat,
    getState,
    setHeatMeshVisible,
    getActiveWlpWins: () => activeWlpWins,
    getHeatMesh: () => heatMesh
  };
})();
