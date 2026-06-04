// 정다면체 5종 — 2D 정사영 IIFE (Three.js 의존 제거, F1 패턴)
// 5종 정점/모서리/면 좌표 내장 + Painter's algorithm + 평면 노멀 광원 + 자동회전 + 드래그 + 휠 줌

(function () {
  "use strict";

  // ===== 색 (CSS 토큰과 일치) =====
  const COLOR = {
    bg: "#FFFFFF",
    ink: "#0F172A",
    muted: "#64748B",
    primary: "#1F3A5F",
    accent: "#C9302C",
    grid: "#E2E8F0",
    sage: "#0E9F6E",
    series: ["#1F3A5F", "#C9302C", "#0E9F6E", "#B45309", "#94A3B8"],
  };

  // ===== 정다면체 메타 + 정점/면 좌표 =====
  const PHI = (1 + Math.sqrt(5)) / 2;
  const POLYHEDRA = {
    tetrahedron: {
      name: "정사면체", nameEn: "Tetrahedron", n: 3, q: 3, V: 4, E: 6, F: 4,
      color: COLOR.series[3],
      verts: [[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]],
      faces: [[0,1,2],[0,3,1],[0,2,3],[1,3,2]],
    },
    cube: {
      name: "정육면체", nameEn: "Cube", n: 4, q: 3, V: 8, E: 12, F: 6,
      color: COLOR.series[1],
      verts: [
        [-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],
        [-1,-1, 1],[1,-1, 1],[1,1, 1],[-1,1, 1],
      ],
      faces: [[0,1,2,3],[4,5,6,7],[0,1,5,4],[2,3,7,6],[1,2,6,5],[0,3,7,4]],
    },
    octahedron: {
      name: "정팔면체", nameEn: "Octahedron", n: 3, q: 4, V: 6, E: 12, F: 8,
      color: COLOR.series[2],
      verts: [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],
      faces: [
        [0,2,4],[2,1,4],[1,3,4],[3,0,4],
        [2,0,5],[1,2,5],[3,1,5],[0,3,5],
      ],
    },
    dodecahedron: (function () {
      // 12면체 정점 (정점 20개)
      const a = 1, b = 1/PHI, c = PHI;
      const V = [
        [ a, a, a],[ a, a,-a],[ a,-a, a],[ a,-a,-a],
        [-a, a, a],[-a, a,-a],[-a,-a, a],[-a,-a,-a],
        [ 0, b, c],[ 0, b,-c],[ 0,-b, c],[ 0,-b,-c],
        [ b, c, 0],[ b,-c, 0],[-b, c, 0],[-b,-c, 0],
        [ c, 0, b],[ c, 0,-b],[-c, 0, b],[-c, 0,-b],
      ];
      // 12개 면 (각 면 5각형, 정점 인덱스)
      const F = [
        [ 0, 8,10, 2,16],[ 0,16,17, 1,12],[ 0,12,14, 4, 8],
        [ 8, 4,18, 6,10],[10, 6,15,13, 2],[ 2,13, 3,17,16],
        [17, 3,11, 9, 1],[ 1, 9, 5,14,12],[14, 5,19,18, 4],
        [ 6,18,19, 7,15],[ 7,11, 3,13,15],[ 7,19, 5, 9,11],
      ];
      return { name: "정십이면체", nameEn: "Dodecahedron", n: 5, q: 3, V: 20, E: 30, F: 12, color: COLOR.series[0], verts: V, faces: F };
    })(),
    icosahedron: (function () {
      const t = PHI;
      const V = [
        [-1, t, 0],[ 1, t, 0],[-1,-t, 0],[ 1,-t, 0],
        [ 0,-1, t],[ 0, 1, t],[ 0,-1,-t],[ 0, 1,-t],
        [ t, 0,-1],[ t, 0, 1],[-t, 0,-1],[-t, 0, 1],
      ];
      const F = [
        [0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],
        [1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],
        [3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],
        [4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1],
      ];
      return { name: "정이십면체", nameEn: "Icosahedron", n: 3, q: 5, V: 12, E: 30, F: 20, color: COLOR.series[2], verts: V, faces: F };
    })(),
  };

  // ===== Canvas + 상태 =====
  const canvas = document.getElementById("stage");
  if (!canvas) { console.warn("regular-polyhedra: stage canvas not found"); return; }
  const ctx = canvas.getContext("2d", { willReadFrequently: false });

  const state = {
    polyKey: "tetrahedron",
    rx: 0.5, ry: 0.7,    // x,y 회전각 (라디안) — 호환용 (저장/복원)
    zoom: 1,
    autoRotate: true,
    highlight: false,
    opacity: 0.85,
    dragging: false,
    lastX: 0, lastY: 0,
    // 누적 회전 행렬 (3x3, row-major). 짐발락 회피용.
    rotMat: null,
  };

  // ===== DPR + ResizeObserver =====
  let dpr = 1, cw = 1, ch = 1;
  function fit() {
    const rect = canvas.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    cw = Math.max(1, Math.floor(rect.width));
    ch = Math.max(1, Math.floor(rect.height));
    canvas.width = cw * dpr;
    canvas.height = ch * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // ===== 3D math =====
  // 3x3 행렬 도구 (row-major)
  function matIdentity() {
    return [1,0,0, 0,1,0, 0,0,1];
  }
  function matMul(A, B) {
    const out = new Array(9);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      out[i*3+j] = A[i*3]*B[j] + A[i*3+1]*B[3+j] + A[i*3+2]*B[6+j];
    }
    return out;
  }
  function matRotX(a) {
    const c = Math.cos(a), s = Math.sin(a);
    return [1,0,0, 0,c,-s, 0,s,c];
  }
  function matRotY(a) {
    const c = Math.cos(a), s = Math.sin(a);
    return [c,0,s, 0,1,0, -s,0,c];
  }
  function matApply(M, v) {
    return [
      M[0]*v[0] + M[1]*v[1] + M[2]*v[2],
      M[3]*v[0] + M[4]*v[1] + M[5]*v[2],
      M[6]*v[0] + M[7]*v[1] + M[8]*v[2],
    ];
  }
  function ensureRotMat() {
    if (!state.rotMat) {
      // 초기 rx, ry 적용
      state.rotMat = matMul(matRotY(state.ry), matRotX(state.rx));
    }
    return state.rotMat;
  }
  function rotateXY(v, ax, ay) {
    // 누적 행렬을 사용 (짐발락 회피). ax, ay 인자는 더 이상 직접 적용하지 않고
    // ensureRotMat()으로 갱신된 누적 회전을 적용.
    const M = ensureRotMat();
    return matApply(M, v);
  }
  function avgZ(face, verts3) {
    let s = 0; for (const i of face) s += verts3[i][2];
    return s / face.length;
  }
  function project(v) {
    const f = 5;
    const persp = f / (f - v[2]);
    return [v[0] * persp, v[1] * persp];
  }
  function faceNormal(face, verts3) {
    const a = verts3[face[0]], b = verts3[face[1]], c = verts3[face[2]];
    const u = [b[0]-a[0], b[1]-a[1], b[2]-a[2]];
    const v = [c[0]-a[0], c[1]-a[1], c[2]-a[2]];
    return [
      u[1]*v[2] - u[2]*v[1],
      u[2]*v[0] - u[0]*v[2],
      u[0]*v[1] - u[1]*v[0],
    ];
  }
  function normalize(n) {
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    return [n[0]/l, n[1]/l, n[2]/l];
  }

  // ===== Render =====
  function render() {
    const poly = POLYHEDRA[state.polyKey];
    if (!poly) return;
    fit();
    ctx.fillStyle = COLOR.bg;
    ctx.fillRect(0, 0, cw, ch);

    // background grid
    ctx.strokeStyle = COLOR.grid;
    ctx.lineWidth = 1;
    const gs = 24;
    for (let x = 0; x < cw; x += gs) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, ch); ctx.stroke(); }
    for (let y = 0; y < ch; y += gs) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(cw, y); ctx.stroke(); }

    const cx = cw / 2, cyc = ch / 2;
    const scale = Math.min(cw, ch) * 0.32 * state.zoom;

    // 회전된 정점
    const rot = poly.verts.map(v => rotateXY(v, state.rx, state.ry));
    const proj = rot.map(v => {
      const p = project(v);
      return [cx + p[0] * scale, cyc + p[1] * scale];
    });

    // 면 정렬 (painter's algorithm + backface 후순위 처리)
    // 면 normal.z 부호로 front/back 분류 후, 깊이로 안정 정렬.
    // back은 항상 front 보다 먼저 그려서, 같은 깊이일 때 앞면이 위에 오도록 함.
    const facesIdx = poly.faces.map((f, i) => {
      const n = normalize(faceNormal(f, rot));
      return { f, i, z: avgZ(f, rot), isFront: n[2] > 0 };
    });
    facesIdx.sort((a, b) => {
      if (a.isFront !== b.isFront) return a.isFront ? 1 : -1; // back 먼저
      return a.z - b.z; // 같은 부류 내 깊이순
    });

    // 광원 방향
    const lightDir = normalize([0.4, -0.6, 0.7]);

    for (const { f, i } of facesIdx) {
      // 카메라 방향 normal (z>0이면 뒷면)
      const n = normalize(faceNormal(f, rot));
      const camDot = n[2];      // +이면 우리 쪽, 향함
      const isFront = camDot > 0;

      // 채움 색
      const lit = Math.max(0, n[0]*lightDir[0] + n[1]*lightDir[1] + n[2]*lightDir[2]);
      const baseR = parseInt(poly.color.slice(1,3),16);
      const baseG = parseInt(poly.color.slice(3,5),16);
      const baseB = parseInt(poly.color.slice(5,7),16);
      const k = 0.45 + 0.55 * lit;
      const r = Math.round(baseR * k);
      const g = Math.round(baseG * k);
      const b = Math.round(baseB * k);

      ctx.beginPath();
      ctx.moveTo(proj[f[0]][0], proj[f[0]][1]);
      for (let j = 1; j < f.length; j++) ctx.lineTo(proj[f[j]][0], proj[f[j]][1]);
      ctx.closePath();

      const alpha = isFront ? state.opacity : state.opacity * 0.25;
      ctx.fillStyle = `rgba(${r},${g},${b},${alpha})`;
      ctx.fill();

      // 모서리
      ctx.strokeStyle = isFront ? COLOR.ink : COLOR.muted;
      ctx.lineWidth = state.highlight ? 2.2 : 1.2;
      ctx.lineJoin = "round";
      ctx.stroke();
    }

    // 꼭짓점 점
    if (state.highlight) {
      ctx.fillStyle = COLOR.accent;
      for (const p of proj) {
        ctx.beginPath();
        ctx.arc(p[0], p[1], 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // overlay
    const overlay = document.getElementById("stageOverlay");
    if (overlay) overlay.textContent = `${poly.name} (${poly.nameEn}) · 자동회전: ${state.autoRotate ? "ON" : "OFF"}`;
  }

  // ===== 컨트롤 갱신 =====
  function updatePanels() {
    const poly = POLYHEDRA[state.polyKey];

    // 5종 비교 표
    const tbl = document.getElementById("compareTable");
    if (tbl) {
      const rows = Object.entries(POLYHEDRA).map(([key, p]) => `
        <tr class="${key === state.polyKey ? "active" : ""}">
          <td>${p.name}</td><td>${p.V}</td><td>${p.E}</td><td>${p.F}</td><td>${p.V - p.E + p.F}</td>
        </tr>`).join("");
      tbl.innerHTML = `<table>
        <thead><tr><th>이름</th><th>$V$</th><th>$E$</th><th>$F$</th><th>$V-E+F$</th></tr></thead>
        <tbody>${rows}</tbody></table>`;
    }

    // 오일러
    const ev = document.getElementById("eulerValue");
    const es = document.getElementById("eulerStatus");
    if (ev) ev.textContent = String(poly.V - poly.E + poly.F);
    if (es) es.textContent = `검증: $${poly.V} - ${poly.E} + ${poly.F} = ${poly.V - poly.E + poly.F}$ — ${poly.V - poly.E + poly.F === 2 ? "OK" : "FAIL"}`;

    // 정 n각형 한 내각 표
    const il = document.getElementById("interiorList");
    if (il) {
      const ns = [3, 4, 5, 6];
      il.innerHTML = ns.map(n => {
        const a = ((n - 2) * 180) / n;
        return `<div class="interior-row"><span class="lbl">정${n}각형</span><span>${a.toFixed(2)}°</span></div>`;
      }).join("");
    }

    // 왜 5종뿐인가
    const wc = document.getElementById("whyCard");
    if (wc) {
      // (n,q) 후보: n in {3,4,5,...}, q in {3,4,5,...}, q*((n-2)*180/n) < 360
      const cases = [
        { n: 3, q: 3, name: "정사면체" },
        { n: 3, q: 4, name: "정팔면체" },
        { n: 3, q: 5, name: "정이십면체" },
        { n: 3, q: 6, name: "(평면 채움)" },
        { n: 4, q: 3, name: "정육면체" },
        { n: 4, q: 4, name: "(평면 채움)" },
        { n: 5, q: 3, name: "정십이면체" },
        { n: 5, q: 4, name: "(불가)" },
        { n: 6, q: 3, name: "(평면 채움)" },
      ];
      wc.innerHTML = cases.map(c => {
        const a = ((c.n - 2) * 180) / c.n;
        const sum = a * c.q;
        const ok = sum < 360;
        return `<div class="why-row">
          <span class="why-name">$n=${c.n}, q=${c.q}$</span>
          <span class="why-formula">$${c.q} \\times ${a.toFixed(2)}° = ${sum.toFixed(2)}°$</span>
          <span class="why-status ${ok ? "ok" : "no"}">${ok ? "✓ " + c.name : "✗ $\\ge 360°$"}</span>
        </div>`;
      }).join("");
    }

    // 메타
    const mn = document.getElementById("metaName"); if (mn) mn.textContent = poly.name;
    const mV = document.getElementById("metaV"); if (mV) mV.textContent = String(poly.V);
    const mE = document.getElementById("metaE"); if (mE) mE.textContent = String(poly.E);
    const mF = document.getElementById("metaF"); if (mF) mF.textContent = String(poly.F);
    const tm = document.getElementById("topMeta");
    if (tm) tm.textContent = `${poly.name} · $V=${poly.V}$ · $E=${poly.E}$ · $F=${poly.F}$ · $V-E+F=${poly.V - poly.E + poly.F}$`;

    // 5종 버튼 active
    document.querySelectorAll(".poly-btn").forEach(b => {
      b.classList.toggle("active", b.dataset.poly === state.polyKey);
    });
  }

  // ===== Animation =====
  let rafId = 0;
  let lastT = 0;
  function loop(t) {
    const dt = lastT ? (t - lastT) / 1000 : 0;
    lastT = t;
    if (state.autoRotate) {
      // 누적 회전 행렬에 외부축 회전을 곱함 (짐발락 회피)
      ensureRotMat();
      state.rotMat = matMul(matRotY(dt * 0.6), state.rotMat);
      state.rotMat = matMul(matRotX(dt * 0.18), state.rotMat);
      // 호환용 Euler 각도 표면 업데이트 (저장용)
      state.ry += dt * 0.6;
      state.rx += dt * 0.18;
      render();
    }
    rafId = requestAnimationFrame(loop);
  }

  // ===== Inputs =====
  function setPoly(key) {
    if (!POLYHEDRA[key]) return;
    state.polyKey = key;
    updatePanels();
    render();
  }

  // 다면체 버튼
  document.querySelectorAll(".poly-btn").forEach(btn => {
    btn.addEventListener("click", () => setPoly(btn.dataset.poly));
  });

  // 투명도 슬라이더
  const op = document.getElementById("opacity");
  const opVal = document.getElementById("opacityVal");
  if (op) {
    op.addEventListener("input", () => {
      state.opacity = parseFloat(op.value);
      if (opVal) opVal.textContent = state.opacity.toFixed(2);
      render();
    });
  }

  // 자동회전 토글
  const btnAuto = document.getElementById("btnAutoRotate");
  if (btnAuto) {
    btnAuto.addEventListener("click", () => {
      state.autoRotate = !state.autoRotate;
      btnAuto.classList.toggle("active", state.autoRotate);
      render();
    });
  }
  // 강조 토글
  const btnH = document.getElementById("btnHighlight");
  if (btnH) {
    btnH.addEventListener("click", () => {
      state.highlight = !state.highlight;
      btnH.classList.toggle("active", state.highlight);
      render();
    });
  }
  const btnReset = document.getElementById("btnReset");
  if (btnReset) {
    btnReset.addEventListener("click", () => {
      state.rx = 0.5; state.ry = 0.7; state.zoom = 1; state.rotMat = null;
      state.opacity = 0.85; state.highlight = false; state.autoRotate = true;
      if (op) op.value = "0.85";
      if (opVal) opVal.textContent = "0.85";
      if (btnAuto) btnAuto.classList.add("active");
      if (btnH) btnH.classList.remove("active");
      render();
    });
  }

  // 마우스 드래그 회전
  canvas.addEventListener("mousedown", (e) => {
    state.dragging = true; state.lastX = e.clientX; state.lastY = e.clientY;
    state.autoRotate = false;
    if (btnAuto) btnAuto.classList.remove("active");
  });
  window.addEventListener("mousemove", (e) => {
    if (!state.dragging) return;
    const dx = e.clientX - state.lastX, dy = e.clientY - state.lastY;
    state.lastX = e.clientX; state.lastY = e.clientY;
    // 누적 회전 행렬을 외부축으로 곱함 (짐발락 회피)
    ensureRotMat();
    state.rotMat = matMul(matRotY(dx * 0.01), state.rotMat);
    state.rotMat = matMul(matRotX(dy * 0.01), state.rotMat);
    state.ry += dx * 0.01; // 호환용
    state.rx += dy * 0.01;
    render();
  });
  window.addEventListener("mouseup", () => { state.dragging = false; });
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    state.zoom *= e.deltaY > 0 ? 0.92 : 1.08;
    state.zoom = Math.max(0.3, Math.min(3, state.zoom));
    render();
  }, { passive: false });

  // 키보드
  window.addEventListener("keydown", (e) => {
    if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
    if (e.key >= "1" && e.key <= "5") {
      const keys = ["tetrahedron","cube","octahedron","dodecahedron","icosahedron"];
      setPoly(keys[parseInt(e.key,10)-1]);
      e.preventDefault();
    } else if (e.key === " ") {
      state.autoRotate = !state.autoRotate;
      if (btnAuto) btnAuto.classList.toggle("active", state.autoRotate);
      e.preventDefault();
    } else if (e.key === "Tab") {
      state.highlight = !state.highlight;
      if (btnH) btnH.classList.toggle("active", state.highlight);
      render();
      e.preventDefault();
    } else if (e.key === "r" || e.key === "R") {
      state.rx = 0.5; state.ry = 0.7; state.zoom = 1; state.rotMat = null;
      render();
    } else if (e.key === "ArrowUp") {
      state.opacity = Math.min(1, state.opacity + 0.05);
      if (op) op.value = String(state.opacity);
      if (opVal) opVal.textContent = state.opacity.toFixed(2);
      render(); e.preventDefault();
    } else if (e.key === "ArrowDown") {
      state.opacity = Math.max(0.2, state.opacity - 0.05);
      if (op) op.value = String(state.opacity);
      if (opVal) opVal.textContent = state.opacity.toFixed(2);
      render(); e.preventDefault();
    }
  });

  // ResizeObserver
  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(() => render());
    ro.observe(canvas);
  }
  window.addEventListener("resize", render);

  // ===== Boot =====
  fit();
  updatePanels();
  render();
  rafId = requestAnimationFrame(loop);

  // SDK 로깅 (옵셔널)
  try {
    const tame = (window.tame || {});
    if (tame.log && typeof tame.log.info === "function") {
      tame.log.info("regular-polyhedra activated (2D wireframe)", {});
    }
  } catch (_) {}
})();
