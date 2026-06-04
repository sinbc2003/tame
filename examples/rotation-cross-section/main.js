// 회전체의 단면 — 2D wireframe + 해석적 단면 IIFE (F1 패턴, Three.js 의존 제거)
// 좌측: 회전체 + 절단 평면 (2D 정사영) / 우측: 평면 위 해석적 교선

(function () {
  "use strict";

  const COLOR = {
    bg: "#FFFFFF",
    ink: "#0F172A",
    muted: "#64748B",
    primary: "#1F3A5F",
    accent: "#C9302C",
    grid: "#E2E8F0",
    sage: "#0E9F6E",
    base: "#94A3B8",
  };

  const SOLIDS = {
    cylinder: { name: "원기둥", r: 0.7, h: 1.4 },
    cone:     { name: "원뿔",   r: 0.8, h: 1.5 },
    sphere:   { name: "구",     r: 0.9 },
    torus:    { name: "도넛",   R: 0.7, r: 0.25 },
  };

  const state = {
    solid: "cylinder",
    angleDeg: 0,    // 평면 기울기 (0=수평, 90=수직)
    hpos: 0,        // 평면이 통과하는 z 위치 (또는 평면-원점 거리)
    autoRotate: true,
    showSolid: true,
    rx: 0.4, ry: 0.6,
    zoom: 1,
    dragging: false,
    lastX: 0, lastY: 0,
  };

  const leftCanvas = document.getElementById("leftCanvas");
  const rightCanvas = document.getElementById("rightCanvas");
  if (!leftCanvas || !rightCanvas) { console.warn("rotation-cross-section: canvas missing"); return; }
  const lctx = leftCanvas.getContext("2d", { willReadFrequently: false });
  const rctx = rightCanvas.getContext("2d", { willReadFrequently: false });

  let dpr = 1, lw = 1, lh = 1, rw = 1, rh = 1;
  function fitCanvas(canvas, ctx) {
    const rect = canvas.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h };
  }

  // ===== 3D 회전 =====
  function rot3(v, ax, ay) {
    let [x, y, z] = v;
    let cx = Math.cos(ax), sx = Math.sin(ax);
    [y, z] = [y*cx - z*sx, y*sx + z*cx];
    let cy = Math.cos(ay), sy = Math.sin(ay);
    [x, z] = [x*cy + z*sy, -x*sy + z*cy];
    return [x, y, z];
  }
  function project(v, cx, cy, scale) {
    const f = 5;
    const persp = f / (f - v[2]);
    return [cx + v[0] * scale * persp, cy + v[1] * scale * persp];
  }

  // ===== 와이어프레임 생성 =====
  function buildWireframe(solidKey) {
    const s = SOLIDS[solidKey];
    const lines = [];
    if (solidKey === "cylinder") {
      const segs = 32, r = s.r, h = s.h / 2;
      // top circle
      for (let i = 0; i < segs; i++) {
        const a1 = (i/segs) * Math.PI * 2, a2 = ((i+1)/segs) * Math.PI * 2;
        lines.push([[r*Math.cos(a1), r*Math.sin(a1), h],[r*Math.cos(a2), r*Math.sin(a2), h]]);
        lines.push([[r*Math.cos(a1), r*Math.sin(a1),-h],[r*Math.cos(a2), r*Math.sin(a2),-h]]);
      }
      // verticals
      const vsegs = 12;
      for (let i = 0; i < vsegs; i++) {
        const a = (i/vsegs) * Math.PI * 2;
        lines.push([[r*Math.cos(a), r*Math.sin(a),-h],[r*Math.cos(a), r*Math.sin(a), h]]);
      }
    } else if (solidKey === "cone") {
      const segs = 32, r = s.r, h = s.h;
      const apex = [0, 0, h/2];
      const baseY = -h/2;
      for (let i = 0; i < segs; i++) {
        const a1 = (i/segs) * Math.PI * 2, a2 = ((i+1)/segs) * Math.PI * 2;
        lines.push([[r*Math.cos(a1), r*Math.sin(a1), baseY],[r*Math.cos(a2), r*Math.sin(a2), baseY]]);
      }
      const slant = 16;
      for (let i = 0; i < slant; i++) {
        const a = (i/slant) * Math.PI * 2;
        lines.push([[r*Math.cos(a), r*Math.sin(a), baseY], apex]);
      }
    } else if (solidKey === "sphere") {
      const r = s.r;
      const lat = 12, lon = 16;
      // longitude lines
      for (let j = 0; j < lon; j++) {
        const a = (j/lon) * Math.PI * 2;
        for (let i = 0; i < lat; i++) {
          const t1 = (i/lat) * Math.PI - Math.PI/2;
          const t2 = ((i+1)/lat) * Math.PI - Math.PI/2;
          lines.push([
            [r*Math.cos(t1)*Math.cos(a), r*Math.sin(t1), r*Math.cos(t1)*Math.sin(a)],
            [r*Math.cos(t2)*Math.cos(a), r*Math.sin(t2), r*Math.cos(t2)*Math.sin(a)],
          ]);
        }
      }
      // latitude
      for (let i = 1; i < lat; i++) {
        const t = (i/lat) * Math.PI - Math.PI/2;
        const rr = r * Math.cos(t);
        for (let j = 0; j < lon; j++) {
          const a1 = (j/lon)*Math.PI*2, a2 = ((j+1)/lon)*Math.PI*2;
          lines.push([
            [rr*Math.cos(a1), r*Math.sin(t), rr*Math.sin(a1)],
            [rr*Math.cos(a2), r*Math.sin(t), rr*Math.sin(a2)],
          ]);
        }
      }
    } else if (solidKey === "torus") {
      const R = s.R, r = s.r;
      const tubes = 16, segs = 24;
      const pt = (u, v) => {
        const cu = Math.cos(u), su = Math.sin(u);
        const cv = Math.cos(v), sv = Math.sin(v);
        return [(R + r*cv) * cu, r * sv, (R + r*cv) * su];
      };
      // major loops
      for (let i = 0; i < tubes; i++) {
        const v = (i/tubes) * Math.PI * 2;
        for (let j = 0; j < segs; j++) {
          const u1 = (j/segs)*Math.PI*2, u2 = ((j+1)/segs)*Math.PI*2;
          lines.push([pt(u1,v), pt(u2,v)]);
        }
      }
      // minor loops
      for (let j = 0; j < segs; j++) {
        const u = (j/segs) * Math.PI * 2;
        for (let i = 0; i < tubes; i++) {
          const v1 = (i/tubes)*Math.PI*2, v2 = ((i+1)/tubes)*Math.PI*2;
          lines.push([pt(u,v1), pt(u,v2)]);
        }
      }
    }
    return lines;
  }

  // ===== 평면 (절단면) =====
  // 평면 정의: normal = (sin(angle), cos(angle), 0)에 가까운 회전 + offset = state.hpos
  // 단순화: 평면은 z 회전 0, x축 기준으로 angle만큼 기울어짐
  // normal n = (0, cos(α), sin(α)), 평면 방정식 n·p = hpos
  function getPlane() {
    const a = (state.angleDeg / 180) * Math.PI;
    const n = [0, Math.cos(a), Math.sin(a)];
    return { n: n, d: state.hpos, angle: a };
  }

  // 평면 사각형 4 정점 (좌측 화면용)
  function planeQuad() {
    const a = (state.angleDeg / 180) * Math.PI;
    const size = 1.6;
    // 평면 베이시스: u = (1,0,0), v = (0, sin(a), -cos(a)) 단위벡터
    const u = [1, 0, 0];
    const v = [0, Math.sin(a), -Math.cos(a)];
    // 평면 중심: 법선 n * d
    const n = [0, Math.cos(a), Math.sin(a)];
    const c = [n[0]*state.d, n[1]*state.d, n[2]*state.d];
    function add(p, q, s) { return [p[0]+q[0]*s, p[1]+q[1]*s, p[2]+q[2]*s]; }
    const p1 = add(add(c, u, -size), v, -size);
    const p2 = add(add(c, u,  size), v, -size);
    const p3 = add(add(c, u,  size), v,  size);
    const p4 = add(add(c, u, -size), v,  size);
    return { quad: [p1,p2,p3,p4], n, u, v, c };
  }

  // ===== 좌측 렌더 =====
  function renderLeft() {
    const { w, h } = fitCanvas(leftCanvas, lctx);
    lw = w; lh = h;
    lctx.fillStyle = COLOR.bg;
    lctx.fillRect(0, 0, w, h);

    // grid
    lctx.strokeStyle = COLOR.grid;
    lctx.lineWidth = 1;
    const gs = 24;
    for (let x = 0; x < w; x += gs) { lctx.beginPath(); lctx.moveTo(x,0); lctx.lineTo(x,h); lctx.stroke(); }
    for (let y = 0; y < h; y += gs) { lctx.beginPath(); lctx.moveTo(0,y); lctx.lineTo(w,y); lctx.stroke(); }

    const cx = w/2, cy = h/2, scale = Math.min(w, h) * 0.32 * state.zoom;

    // Wireframe
    if (state.showSolid) {
      const lines = buildWireframe(state.solid);
      lctx.strokeStyle = COLOR.muted;
      lctx.lineWidth = 0.7;
      for (const ln of lines) {
        const a = rot3(ln[0], state.rx, state.ry);
        const b = rot3(ln[1], state.rx, state.ry);
        const pa = project(a, cx, cy, scale);
        const pb = project(b, cx, cy, scale);
        lctx.beginPath();
        lctx.moveTo(pa[0], pa[1]);
        lctx.lineTo(pb[0], pb[1]);
        lctx.stroke();
      }
    }

    // 절단 평면 사각형 (반투명)
    state.d = state.hpos;
    const plane = planeQuad();
    const projQuad = plane.quad.map(p => project(rot3(p, state.rx, state.ry), cx, cy, scale));
    lctx.fillStyle = "rgba(31,58,95,0.18)";
    lctx.strokeStyle = COLOR.primary;
    lctx.lineWidth = 1.5;
    lctx.beginPath();
    lctx.moveTo(projQuad[0][0], projQuad[0][1]);
    for (let i = 1; i < 4; i++) lctx.lineTo(projQuad[i][0], projQuad[i][1]);
    lctx.closePath();
    lctx.fill();
    lctx.stroke();

    // 평면-입체 교선 (해석적 → 평면 위 좌표를 다시 3D로 변환)
    drawIntersectionOnLeft(cx, cy, scale, plane);

    // 좌측 메타
    const ovr = document.getElementById("paneSubLeft");
    if (ovr) ovr.textContent = `회전각=(${state.rx.toFixed(2)}, ${state.ry.toFixed(2)}) · 자동회전:${state.autoRotate ? "ON" : "OFF"}`;
  }

  // 평면-입체 교선 (3D 곡선) → 좌측 빨강선
  function drawIntersectionOnLeft(cx, cy, scale, plane) {
    const cross = computeIntersection(plane);
    if (!cross || cross.length === 0) return;
    lctx.strokeStyle = COLOR.accent;
    lctx.fillStyle = COLOR.accent;
    lctx.lineWidth = 2.5;
    lctx.lineJoin = "round";
    for (const path of cross) {
      if (path.kind === "scatter") {
        for (const p of path) {
          const pp = project(rot3(p, state.rx, state.ry), cx, cy, scale);
          lctx.beginPath();
          lctx.arc(pp[0], pp[1], 1.2, 0, Math.PI * 2);
          lctx.fill();
        }
        continue;
      }
      lctx.beginPath();
      const p0 = project(rot3(path[0], state.rx, state.ry), cx, cy, scale);
      lctx.moveTo(p0[0], p0[1]);
      for (let i = 1; i < path.length; i++) {
        const pp = project(rot3(path[i], state.rx, state.ry), cx, cy, scale);
        lctx.lineTo(pp[0], pp[1]);
      }
      lctx.stroke();
    }
  }

  // ===== 평면-입체 교선 계산 (3D 점 배열) =====
  // 평면: n·p = d, n = (0, cos α, sin α)
  // 점 (x,y,z)가 평면 위에 있으려면 y cos α + z sin α = d
  // 따라서 z = (d - y cos α) / sin α  (sin α ≠ 0), 또는 y = (d - z sin α)/cos α (cos α ≠ 0)
  function computeIntersection(plane) {
    const a = plane.angle, d = plane.d;
    const ca = Math.cos(a), sa = Math.sin(a);
    const sample = 200;
    const result = [];
    if (state.solid === "cylinder") {
      const s = SOLIDS.cylinder;
      const r = s.r, hh = s.h / 2;
      // 원통: x² + z² = r², |y| <= hh
      // 평면과의 교선: y cos α + z sin α = d → y = (d - z sin α)/cos α
      const path = [];
      for (let i = 0; i <= sample; i++) {
        const th = (i/sample) * Math.PI * 2;
        const x = r * Math.cos(th), z = r * Math.sin(th);
        if (Math.abs(ca) < 1e-6) {
          // 수직 평면(α=90): z sin α = z = d → 평면이 z=d
          if (Math.abs(z - d) < 0.05) path.push([x, 0, z]);
          continue;
        }
        const y = (d - z * sa) / ca;
        if (y >= -hh && y <= hh) path.push([x, y, z]);
      }
      if (path.length) result.push(path);
    } else if (state.solid === "cone") {
      const s = SOLIDS.cone;
      const r0 = s.r, h = s.h;
      // 원뿔(꼭짓점 (0,h/2,0), 밑면 y=-h/2): radius(y) = r0 * (h/2 - y) / h, y in [-h/2, h/2]
      const path = [];
      const ys = sample;
      for (let i = 0; i <= ys; i++) {
        const y = -h/2 + (i/ys) * h;
        const rad = Math.max(0, r0 * (h/2 - y) / h);
        // 평면 위 z: (d - y ca) / sa = z if sa != 0
        if (Math.abs(sa) < 1e-6) {
          // 수평 평면 y = d/ca; 단일 원 단면이므로 이 path는 원형으로 그림
          continue;
        }
        const z = (d - y * ca) / sa;
        if (Math.abs(z) <= rad) {
          const x = Math.sqrt(rad*rad - z*z);
          path.push([ x, y, z]);
        }
      }
      // 음의 x branch
      const path2 = [];
      for (let i = ys; i >= 0; i--) {
        const y = -h/2 + (i/ys) * h;
        const rad = Math.max(0, r0 * (h/2 - y) / h);
        if (Math.abs(sa) < 1e-6) continue;
        const z = (d - y * ca) / sa;
        if (Math.abs(z) <= rad) {
          const x = -Math.sqrt(rad*rad - z*z);
          path2.push([ x, y, z]);
        }
      }
      // 수평 평면(α=0): 단일 원 단면
      if (Math.abs(sa) < 1e-6) {
        const y = d / ca;
        if (y >= -h/2 && y <= h/2) {
          const rad = Math.max(0, r0 * (h/2 - y) / h);
          const circ = [];
          for (let i = 0; i <= sample; i++) {
            const th = (i/sample) * Math.PI * 2;
            circ.push([rad*Math.cos(th), y, rad*Math.sin(th)]);
          }
          result.push(circ);
        }
      } else {
        if (path.length) result.push(path);
        if (path2.length) result.push(path2);
      }
    } else if (state.solid === "sphere") {
      const r = SOLIDS.sphere.r;
      // 평면 거리 |d| <= r 일 때 단면은 반경 sqrt(r²-d²)인 원
      if (Math.abs(d) <= r) {
        const rad = Math.sqrt(r*r - d*d);
        // 평면 위 원: 평면의 베이시스 u,v 사용
        const u = [1, 0, 0];
        const v = [0, sa, -ca]; // 길이 1
        const c = [0, ca*d, sa*d]; // 평면 중심
        const path = [];
        for (let i = 0; i <= sample; i++) {
          const th = (i/sample) * Math.PI * 2;
          const cs = Math.cos(th), sn = Math.sin(th);
          path.push([
            c[0] + u[0]*rad*cs + v[0]*rad*sn,
            c[1] + u[1]*rad*cs + v[1]*rad*sn,
            c[2] + u[2]*rad*cs + v[2]*rad*sn,
          ]);
        }
        result.push(path);
      }
    } else if (state.solid === "torus") {
      // 도넛: (R - sqrt(x²+z²))² + y² = r²
      // 수평 단면 (sa=0): 평면 y = d/ca
      // |y| <= r 이면 두 원 (R±sqrt(r²-y²))
      const R = SOLIDS.torus.R, rr = SOLIDS.torus.r;
      if (Math.abs(sa) < 1e-6) {
        const y = d / ca;
        if (Math.abs(y) <= rr) {
          const dr = Math.sqrt(rr*rr - y*y);
          for (const sgn of [1, -1]) {
            const radius = R + sgn * dr;
            if (radius > 0) {
              const path = [];
              for (let i = 0; i <= sample; i++) {
                const th = (i/sample) * Math.PI * 2;
                path.push([radius*Math.cos(th), y, radius*Math.sin(th)]);
              }
              result.push(path);
            }
          }
        }
      } else {
        // 일반각: 정밀 표본화 — 도넛 표면 위 점 (R + r cos v) cu, r sin v, (R + r cos v) su
        // 평면 normal n = (0, ca, sa). y*ca + z*sa = d 위 점만 수집.
        // 토러스 단면은 일반적으로 카시니 곡선류(연결성 미정) → 점 클라우드(disconnected)로 표시.
        const N = 240, M = 180;
        const pts = [];
        const tol = 0.018;
        for (let i = 0; i < N; i++) {
          for (let j = 0; j < M; j++) {
            const u = (i/N)*Math.PI*2, vv = (j/M)*Math.PI*2;
            const cv = Math.cos(vv), sv = Math.sin(vv);
            const x = (R + rr*cv) * Math.cos(u);
            const y = rr * sv;
            const z = (R + rr*cv) * Math.sin(u);
            const dist = y*ca + z*sa - d;
            if (Math.abs(dist) < tol) pts.push([x, y, z]);
          }
        }
        if (pts.length) {
          // dotMode 마커: renderRight 에서 점 산포로 그릴 수 있게 path에 표식 부여
          pts.kind = "scatter";
          result.push(pts);
        }
      }
    }
    return result;
  }

  // ===== 우측: 단면 그리기 (평면 위 2D) =====
  function renderRight() {
    const { w, h } = fitCanvas(rightCanvas, rctx);
    rw = w; rh = h;
    rctx.fillStyle = COLOR.bg;
    rctx.fillRect(0, 0, w, h);

    // grid
    rctx.strokeStyle = COLOR.grid;
    rctx.lineWidth = 1;
    const gs = 24;
    for (let x = 0; x < w; x += gs) { rctx.beginPath(); rctx.moveTo(x,0); rctx.lineTo(x,h); rctx.stroke(); }
    for (let y = 0; y < h; y += gs) { rctx.beginPath(); rctx.moveTo(0,y); rctx.lineTo(w,y); rctx.stroke(); }

    // axes
    rctx.strokeStyle = COLOR.axis;
    rctx.lineWidth = 1.5;
    rctx.beginPath(); rctx.moveTo(0, h/2); rctx.lineTo(w, h/2); rctx.stroke();
    rctx.beginPath(); rctx.moveTo(w/2, 0); rctx.lineTo(w/2, h); rctx.stroke();

    const plane = getPlane();
    // 평면 베이시스 (3D → 2D)
    const u3 = [1, 0, 0];
    const v3 = [0, Math.sin(plane.angle), -Math.cos(plane.angle)];

    const cross = computeIntersection(plane);
    const scale = Math.min(w, h) * 0.32;
    const cx = w/2, cy = h/2;

    rctx.strokeStyle = COLOR.accent;
    rctx.fillStyle = "rgba(201,48,44,0.10)";
    rctx.lineWidth = 2.5;
    rctx.lineJoin = "round";

    let sectionName = "—";
    if (cross && cross.length > 0) {
      for (const path3 of cross) {
        if (path3.kind === "scatter") {
          // 카시니 곡선류 — 점 산포로 표현 (연결성 미정)
          rctx.fillStyle = COLOR.accent;
          for (const p of path3) {
            const ux = p[0]*u3[0] + p[1]*u3[1] + p[2]*u3[2];
            const vy = p[0]*v3[0] + p[1]*v3[1] + p[2]*v3[2];
            const X = cx + ux * scale;
            const Y = cy - vy * scale;
            rctx.beginPath();
            rctx.arc(X, Y, 1.2, 0, Math.PI * 2);
            rctx.fill();
          }
          rctx.fillStyle = "rgba(201,48,44,0.10)";
          continue;
        }
        rctx.beginPath();
        let started = false;
        for (const p of path3) {
          // 평면 좌표: u·p, v·p
          const ux = p[0]*u3[0] + p[1]*u3[1] + p[2]*u3[2];
          const vy = p[0]*v3[0] + p[1]*v3[1] + p[2]*v3[2];
          const X = cx + ux * scale;
          const Y = cy - vy * scale;
          if (!started) { rctx.moveTo(X, Y); started = true; }
          else rctx.lineTo(X, Y);
        }
        // 닫힘 곡선이면 채움 (원 등)
        if (path3.length > 50) {
          rctx.closePath();
          rctx.fill();
        }
        rctx.stroke();
      }
      sectionName = guessSectionName();
    }

    const sub = document.getElementById("paneSubRight");
    if (sub) sub.textContent = `평면 좌표 (u, v)`;

    // stats 업데이트
    const sn = document.getElementById("sectionName"); if (sn) sn.textContent = sectionName;
    const sa = document.getElementById("sectionAngle"); if (sa) sa.textContent = state.angleDeg + "°";
    const sh = document.getElementById("sectionH"); if (sh) sh.textContent = state.hpos.toFixed(2);
    const so = document.getElementById("solidName"); if (so) so.textContent = SOLIDS[state.solid].name;
    const tm = document.getElementById("topMeta");
    if (tm) tm.textContent = `${SOLIDS[state.solid].name} · 절단각 ${state.angleDeg}° · 단면: ${sectionName}`;
  }

  function guessSectionName() {
    const a = state.angleDeg, d = state.hpos;
    const sol = state.solid;
    if (sol === "cylinder") {
      if (a === 0) return "원";
      if (a === 90) return "직사각형 / 빈 단면";
      return "타원 (또는 잘린 타원)";
    }
    if (sol === "cone") {
      if (a === 0) return Math.abs(d) <= SOLIDS.cone.h/2 ? "원" : "—";
      if (a === 90) return "이등변삼각형 / 쌍곡선";
      return "원뿔곡선 (타원·포물선·쌍곡선)";
    }
    if (sol === "sphere") {
      return Math.abs(d) <= SOLIDS.sphere.r ? "원" : "—";
    }
    if (sol === "torus") {
      if (a === 0) {
        const y = d / Math.cos(0);
        return Math.abs(y) <= SOLIDS.torus.r ? "두 원 (안쪽/바깥쪽)" : "—";
      }
      return "카시니 곡선류 (점 클라우드 표시)";
    }
    return "—";
  }

  // ===== 통합 렌더 =====
  function renderAll() { renderLeft(); renderRight(); }

  // ===== 애니메이션 =====
  let lastT = 0;
  function loop(t) {
    const dt = lastT ? (t - lastT) / 1000 : 0;
    lastT = t;
    if (state.autoRotate) {
      state.ry += dt * 0.5;
      state.rx += dt * 0.15;
      renderAll();
    }
    requestAnimationFrame(loop);
  }

  // ===== Inputs =====
  document.querySelectorAll(".solid-btn").forEach(b => {
    b.addEventListener("click", () => {
      state.solid = b.dataset.solid;
      document.querySelectorAll(".solid-btn").forEach(x => x.classList.toggle("active", x === b));
      renderAll();
    });
  });
  const angle = document.getElementById("angle");
  const angleVal = document.getElementById("angleVal");
  if (angle) {
    angle.addEventListener("input", () => {
      state.angleDeg = parseFloat(angle.value);
      if (angleVal) angleVal.textContent = state.angleDeg + "°";
      renderAll();
    });
  }
  document.querySelectorAll(".toggle-btn[data-q]").forEach(b => {
    b.addEventListener("click", () => {
      state.angleDeg = parseFloat(b.dataset.q);
      if (angle) angle.value = String(state.angleDeg);
      if (angleVal) angleVal.textContent = state.angleDeg + "°";
      renderAll();
    });
  });
  const hpos = document.getElementById("hpos");
  const hVal = document.getElementById("hVal");
  if (hpos) {
    hpos.addEventListener("input", () => {
      state.hpos = parseFloat(hpos.value);
      if (hVal) hVal.textContent = state.hpos.toFixed(2);
      renderAll();
    });
  }
  const btnAuto = document.getElementById("btnAuto");
  if (btnAuto) btnAuto.addEventListener("click", () => {
    state.autoRotate = !state.autoRotate;
    btnAuto.classList.toggle("active", state.autoRotate);
  });
  const btnSolid = document.getElementById("btnSolid");
  if (btnSolid) btnSolid.addEventListener("click", () => {
    state.showSolid = !state.showSolid;
    btnSolid.classList.toggle("active", state.showSolid);
    renderAll();
  });
  const btnReset = document.getElementById("btnReset");
  if (btnReset) btnReset.addEventListener("click", () => {
    state.angleDeg = 0; state.hpos = 0; state.rx = 0.4; state.ry = 0.6; state.zoom = 1;
    state.autoRotate = true; state.showSolid = true;
    if (angle) angle.value = "0"; if (angleVal) angleVal.textContent = "0°";
    if (hpos) hpos.value = "0"; if (hVal) hVal.textContent = "0.00";
    if (btnAuto) btnAuto.classList.add("active");
    if (btnSolid) btnSolid.classList.add("active");
    renderAll();
  });

  // 좌측 캔버스 드래그/줌
  leftCanvas.addEventListener("mousedown", (e) => {
    state.dragging = true; state.lastX = e.clientX; state.lastY = e.clientY;
    state.autoRotate = false; if (btnAuto) btnAuto.classList.remove("active");
  });
  window.addEventListener("mousemove", (e) => {
    if (!state.dragging) return;
    const dx = e.clientX - state.lastX, dy = e.clientY - state.lastY;
    state.lastX = e.clientX; state.lastY = e.clientY;
    state.ry += dx * 0.01;
    state.rx += dy * 0.01;
    renderAll();
  });
  window.addEventListener("mouseup", () => { state.dragging = false; });
  leftCanvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    state.zoom *= e.deltaY > 0 ? 0.92 : 1.08;
    state.zoom = Math.max(0.3, Math.min(3, state.zoom));
    renderAll();
  }, { passive: false });

  // 키보드
  window.addEventListener("keydown", (e) => {
    if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
    if (e.key >= "1" && e.key <= "4") {
      const map = ["cylinder","cone","sphere","torus"];
      state.solid = map[parseInt(e.key,10)-1];
      document.querySelectorAll(".solid-btn").forEach(x => x.classList.toggle("active", x.dataset.solid === state.solid));
      renderAll(); e.preventDefault();
    } else if (e.key === "ArrowLeft") {
      state.angleDeg = Math.max(0, state.angleDeg - 5);
      if (angle) angle.value = String(state.angleDeg);
      if (angleVal) angleVal.textContent = state.angleDeg + "°";
      renderAll(); e.preventDefault();
    } else if (e.key === "ArrowRight") {
      state.angleDeg = Math.min(180, state.angleDeg + 5);
      if (angle) angle.value = String(state.angleDeg);
      if (angleVal) angleVal.textContent = state.angleDeg + "°";
      renderAll(); e.preventDefault();
    } else if (e.key === "ArrowUp") {
      state.hpos = Math.min(1.5, state.hpos + 0.1);
      if (hpos) hpos.value = String(state.hpos);
      if (hVal) hVal.textContent = state.hpos.toFixed(2);
      renderAll(); e.preventDefault();
    } else if (e.key === "ArrowDown") {
      state.hpos = Math.max(-1.5, state.hpos - 0.1);
      if (hpos) hpos.value = String(state.hpos);
      if (hVal) hVal.textContent = state.hpos.toFixed(2);
      renderAll(); e.preventDefault();
    } else if (e.key === " ") {
      state.autoRotate = !state.autoRotate;
      if (btnAuto) btnAuto.classList.toggle("active", state.autoRotate);
      e.preventDefault();
    } else if (e.key === "r" || e.key === "R") {
      if (btnReset) btnReset.click();
    }
  });

  // ResizeObserver
  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(() => renderAll());
    ro.observe(leftCanvas);
    ro.observe(rightCanvas);
  }
  window.addEventListener("resize", renderAll);

  // ===== Boot =====
  renderAll();
  requestAnimationFrame(loop);

  try {
    const tame = (window.tame || {});
    if (tame.log && typeof tame.log.info === "function") tame.log.info("rotation-cross-section activated (2D)", {});
  } catch (_) {}
})();
