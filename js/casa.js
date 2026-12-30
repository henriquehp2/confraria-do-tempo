/* Relógio da casa: CTT Confraria. Peça fictícia, desenhada para a página inicial.
   Mostrador com textura de rapadura, cabeça de tanajura e monograma CTT em relevo,
   dia da semana, mês, data e o disco de dia e noite sobre a serra. Tudo segue a hora real. */
(function () {
  'use strict';
  const T = window.THREE, PI = Math.PI, RD = 15.85, N = 1536;
  const TINTA = '#fff2d6', MEL = '#33160a';
  const DIAS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'], MESES = ['JAN', '', 'MAR', '', 'MAI', '', 'JUL', '', 'SET', '', 'NOV', ''];
  const REG = .25, DIA = [-.45, 0], MES = [.45, 0], CEU = [0, -.475], RES = [-.34, -.34], DATA = [.475, -.475];

  /* ---------- rapadura: ruído em camadas, veios claros e bolhas ---------- */
  const TONS = { rapadura: [[104, 170, 205], [56, 106, 152], [17, 38, 84]], mel: [[52, 104, 168], [22, 50, 100], [8, 18, 42]], cajuina: [[176, 232, 250], [112, 172, 206], [30, 78, 128]], cafe: [[34, 66, 128], [22, 44, 92], [14, 28, 62]], carnauba: [[22, 66, 142], [54, 104, 170], [36, 66, 108]], noite: [[14, 40, 112], [26, 58, 128], [56, 108, 176]] };
  const guardadas = {};
  function rapadura(tom) {
    tom = TONS[tom] ? tom : 'rapadura'; if (guardadas[tom]) return guardadas[tom]; const P = TONS[tom];
    let z = 20261229; const al = () => (z = (z * 16807) % 2147483647) / 2147483647, G = 256, tab = Float32Array.from({ length: G * G }, al);
    const ru = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), a = x - X, b = y - Y, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), p = (i, j) => tab[((j & 255) << 8) | (i & 255)]; return (p(X, Y) * (1 - u) + p(X + 1, Y) * u) * (1 - v) + (p(X, Y + 1) * (1 - u) + p(X + 1, Y + 1) * u) * v; };
    const fb = (x, y, n) => { let s = 0, k = .5, t = 0; for (let i = 0; i < n; i++) { s += ru(x, y) * k; t += k; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; k *= .5; } return s / t; };
    const M = 768, cor = document.createElement('canvas'), rel = document.createElement('canvas'); cor.width = cor.height = rel.width = rel.height = M;
    const gc = cor.getContext('2d'), gr = rel.getContext('2d'), ic = gc.createImageData(M, M), ir = gr.createImageData(M, M);
    const passo = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
    for (let y = 0, i = 0; y < M; y++) for (let x = 0; x < M; x++, i += 4) {
      const u = x / M * 4, v = y / M * 4, wx = fb(u + 3, v + 8, 3) - .5, wy = fb(u + 40, v + 21, 3) - .5;
      const nuvem = fb(u * 1.1 + wx * 2, v * 1.1 + wy * 2, 4), grao = ru(x * .55, y * .55) - .5, fino = fb(u * 9, v * 9, 3) - .5;
      const cr = Math.abs(fb(u * .8 + wx * 1.5 + 60, v * .8 + wy * 1.5 + 60, 3) - .5), onde = passo(.42, .6, fb(u * .9 + 90, v * .9 + 30, 2));
      const veio = (Math.exp(-cr * 130) * .62 + Math.exp(-cr * 34) * .2) * (.25 + .75 * onde) * (.6 + .8 * ru(x * .06, y * .06));
      const l = .5 + (nuvem - .5) * 1.5 + fino * .3 + grao * .1, k = Math.min(1, veio);
      const c = (a, b, w) => (a + (b - a) * l) * (1 - k) + w * k;
      ic.data[i] = c(...P[0]); ic.data[i + 1] = c(...P[1]); ic.data[i + 2] = c(...P[2]); ic.data[i + 3] = 255;
      const h = 128 + (nuvem - .5) * 60 + fino * 60 + grao * 34 + veio * 60; ir.data[i] = ir.data[i + 1] = ir.data[i + 2] = h; ir.data[i + 3] = 255;
    }
    gc.putImageData(ic, 0, 0); gr.putImageData(ir, 0, 0);
    for (let i = 0; i < 210; i++) { const x = al() * M, y = al() * M, q = i < 26 ? 2.4 + al() * 2.8 : .7 + al() * 1.2; for (const [g, a, b] of [[gc, 'rgba(84,42,10,.6)', 'rgba(240,196,128,.75)'], [gr, 'rgba(0,0,0,.75)', 'rgba(255,255,255,.35)']]) { g.fillStyle = a; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); g.strokeStyle = b; g.lineWidth = q * .38; g.beginPath(); g.arc(x + q * .12, y + q * .12, q, 0, 7); g.stroke(); } }
    return guardadas[tom] = { cor, rel };
  }

  const TITULO = '"Marcellus","Times New Roman",serif', TEXTO = '"Hanken Grotesk",Arial,sans-serif';
  function textura(w, h, f, s = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new T.CanvasTexture(c); if (s) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }

  /* impressão do mostrador */
  function mostrador(rc = {}) {
    const r = rapadura(rc.tom), semCal = rc.semCalendario, semRes = rc.semReserva, R = N / 2, p = ([x, y]) => [R + x * R, R - y * R];
    const mapa = textura(N, N, g => {
      g.imageSmoothingQuality = 'high'; g.drawImage(r.cor, 0, 0, N, N);
      const q = g.createRadialGradient(R, R, R * .55, R, R, R); q.addColorStop(0, 'rgba(60,24,4,0)'); q.addColorStop(1, 'rgba(50,20,4,.5)'); g.fillStyle = q; g.fillRect(0, 0, N, N);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeStyle = g.fillStyle = TINTA;
      for (let i = 0; i < 60; i++) { const a = i / 30 * PI, f = i % 5 === 0; g.lineWidth = f ? 7 : 3.5; g.beginPath(); g.moveTo(R + Math.sin(a) * R * .983, R - Math.cos(a) * R * .983); g.lineTo(R + Math.sin(a) * R * (f ? .945 : .957), R - Math.cos(a) * R * (f ? .945 : .957)); g.stroke(); }
      if (!semCal) for (const [c, l] of [[DIA, DIAS], [MES, MESES]]) {
        const [x, y] = p(c), Q = REG * R, s = g.createRadialGradient(x - Q * .3, y - Q * .4, Q * .1, x, y, Q); s.addColorStop(0, '#5b2c12'); s.addColorStop(1, MEL); g.fillStyle = s; g.beginPath(); g.arc(x, y, Q, 0, 7); g.fill();
        g.strokeStyle = 'rgba(255,220,160,.07)'; g.lineWidth = 1.5; for (let k = 6; k < Q; k += 5) { g.beginPath(); g.arc(x, y, k, 0, 7); g.stroke(); }
        g.fillStyle = TINTA; g.font = `600 37px ${TEXTO}`; l.forEach((t, i) => { const a = i / l.length * 2 * PI, X = x + Math.sin(a) * Q * .74, Y = y - Math.cos(a) * Q * .74; if (t) g.fillText(t, X, Y + 2); else { g.beginPath(); g.arc(X, Y, 5, 0, 7); g.fill(); } });
      }
      if (!semRes) { const [x, y] = p(RES), Q = R * .35; g.strokeStyle = TINTA; g.lineCap = 'round'; for (let i = 0; i <= 8; i++) { const a = PI * .5 + .16 + (PI / 2 - .32) * i / 8; g.lineWidth = i % 4 ? 4 : 7; g.beginPath(); g.moveTo(x + Math.cos(a) * Q, y + Math.sin(a) * Q); g.lineTo(x + Math.cos(a) * Q * (i % 4 ? .9 : .84), y + Math.sin(a) * Q * (i % 4 ? .9 : .84)); g.stroke(); } g.lineCap = 'butt'; }
      g.fillStyle = TINTA; g.font = `66px ${TITULO}`; g.fillText('Confraria', R, R - R * .198);
    });
    const relevo = textura(N / 2, N / 2, g => { g.drawImage(r.rel, 0, 0, N / 2, N / 2); g.fillStyle = '#777'; if (!semCal) for (const [x, y] of [DIA, MES]) { g.beginPath(); g.arc(N / 4 * (1 + x), N / 4 * (1 - y), REG * N / 4, 0, 7); g.fill(); } }, false);
    return new T.MeshPhysicalMaterial({ map: mapa, bumpMap: relevo, bumpScale: 1.6, roughness: .56, metalness: 0, clearcoat: .22, clearcoatRoughness: .45 });
  }

  /* ---------- desenhos em contorno: servem para o relevo e para o SVG ---------- */
  const bez = (a, b, c, d, n = 14) => Array.from({ length: n }, (_, i) => { const t = (i + 1) / n, u = 1 - t; return [u ** 3 * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t ** 3 * d[0], u ** 3 * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t ** 3 * d[1]]; });
  const curva = (ini, ...cs) => { let p = [ini], a = ini; for (const [b, c, d] of cs) { p = p.concat(bez(a, b, c, d)); a = d; } return p; };
  const vira = l => l.map(([x, y]) => [-x, y]).reverse();
  function traco(eixo, l0, l1, lm) { const e = [], d = [], n = eixo.length; eixo.forEach((p, i) => { const a = eixo[Math.max(0, i - 1)], b = eixo[Math.min(n - 1, i + 1)], x = b[0] - a[0], y = b[1] - a[1], m = Math.hypot(x, y) || 1, t = i / (n - 1), w = (t < .5 ? l0 + (lm - l0) * t * 2 : lm + (l1 - lm) * (t - .5) * 2) / 2; e.push([p[0] - y / m * w, p[1] + x / m * w]); d.unshift([p[0] + y / m * w, p[1] - x / m * w]); }); return e.concat(d); }
  /* tanajura: cabeça larga em forma de coração, espinhos, antenas dobradas e mandíbulas com dentes */
  const TANAJURA = (() => {
    const lado = curva([0, .6], [[.1, .82], [.3, 1], [.52, 1]], [[.6, 1], [.62, 1.14], [.66, 1.26]], [[.72, 1.12], [.8, .98], [.9, .86]], [[1.1, .6], [1.02, .12], [.86, -.22]], [[.78, -.42], [.64, -.62], [.5, -.72]], [[.34, -.7], [.2, -.8], [0, -.76]]);
    const cabeca = lado.concat(vira(lado).slice(1, -1));
    const antena = traco(curva([.36, -.3], [[.42, .3], [.86, 1.1], [1.3, 1.52]], [[1.5, 1.7], [1.72, 1.56], [1.84, 1.24]], [[1.96, .9], [2.0, .5], [1.92, .06]]), .1, .035, .2);
    const mand = curva([.2, -.62], [[.4, -.6], [.6, -.58], [.72, -.5]], [[1.04, -.86], [.86, -1.42], [.06, -1.74]]).concat([[.3, -1.44], [.2, -1.38], [.42, -1.24], [.3, -1.16], [.48, -1.04], [.34, -.92]]);
    const olho = Array.from({ length: 22 }, (_, i) => { const a = i / 11 * PI, x = Math.cos(a) * .13, y = Math.sin(a) * .2, c = .28; return [.83 + x * Math.cos(c) - y * Math.sin(c), .08 + x * Math.sin(c) + y * Math.cos(c)]; });
    return { cabeca: [cabeca], pecas: [mand, vira(mand)], antenas: [antena, vira(antena)], olhos: [olho, vira(olho)] };
  })();
  /* monograma: C e dois T sob a mesma barra, com cortes inclinados entre as letras */
  const CTT = (() => {
    const e = .36, c = [], arc = (r, a, b) => { for (let i = 0; i <= 36; i++) { const t = a + (b - a) * i / 36; c.push([Math.cos(t) * r, Math.sin(t) * r]); } };
    c.push([.86, 1], [.74, 1 - e]); arc(1 - e, PI / 2, PI * 1.76); arc(1, PI * 1.76, PI / 2);
    const te = (x0, x1, fim) => { const m = (x0 + x1) / 2 - .06; return [[x0, 1], [x1, 1], [x1 - (fim ? 0 : .12), 1 - e], [m + e / 2, 1 - e], [m + e / 2, -1], [m - e / 2, -1], [m - e / 2, 1 - e], [x0 - .12, 1 - e]]; };
    return [c, te(1, 2.44), te(2.58, 4.02, true)].map(l => l.map(([x, y]) => [x - 1.51, y]));
  })();
  const forma = (l, k) => { const s = new T.Shape(); l.forEach(([x, y], i) => i ? s.lineTo(x * k, y * k) : s.moveTo(x * k, y * k)); s.closePath(); return s; };
  const relevo = (l, k, alt, ch, seg = 3) => { const g = new T.ExtrudeGeometry(forma(l, k), { depth: alt, bevelEnabled: true, bevelSize: ch, bevelThickness: ch * 1.25, bevelOffset: -ch, bevelSegments: seg }); return T.toCreasedNormals(g, .75); };

  /* ---------- peças em 3D sobre o mostrador ---------- */
  function vestir({ K, V, zD, metal, r: rc = {} }) {
    const semCal = rc.semCalendario, semRes = rc.semReserva, emb = rc.emblema || (['mel', 'cafe', 'noite', 'carnauba'].includes(rc.tom) ? 'aco' : ''), BR = { ouro: ['#f0c56a', .22], azul: ['#2f5fe0', .25], bronze: ['#c08a4a', .32] }[rc.corAgulhas];
    const aco = metal('aco'), brilho = new T.MeshStandardMaterial({ color: BR ? BR[0] : '#f4f5f7', metalness: rc.corAgulhas === 'azul' ? .6 : 1, roughness: BR ? BR[1] : .27, envMapIntensity: 1.5 }), escuro = new T.MeshPhysicalMaterial({ color: emb === 'ouro' ? '#f0c56a' : emb === 'aco' ? '#eceef0' : '#1d0c05', metalness: emb ? 1 : .55, roughness: .24, clearcoat: 1, clearcoatRoughness: .12 }), claro = new T.MeshStandardMaterial({ color: TINTA, roughness: .5 });
    const por = (g, m, x, y, z) => { const o = new T.Mesh(g, m); o.position.set(x * RD, y * RD, zD + z); o.castShadow = o.receiveShadow = true; K.add(o); return o; };
    // índices facetados
    for (let h = 0; h < 12; h++) for (const d of h ? [0] : [-.062, .062]) { const a = h / 6 * PI + d, s = new T.Shape([[-.42, -1.05], [.42, -1.05], [.42, 1.05], [-.42, 1.05]].map(q => new T.Vector2(...q))), g = new T.ExtrudeGeometry(s, { depth: .12, bevelEnabled: true, bevelSize: .3, bevelThickness: .34, bevelOffset: -.3, bevelSegments: 1 }), o = por(g, brilho, Math.sin(a) * .862, Math.cos(a) * .862, 0); o.rotation.z = -a; }
    // tanajura
    const F = new T.Group(), k = 1.7; F.position.set(0, .602 * RD, zD); K.add(F); const pe = (l, alt, ch, z = 0, m = escuro, seg) => l.forEach(q => { const o = new T.Mesh(relevo(q, k, alt, ch, seg), m); o.position.z = z; o.castShadow = true; F.add(o); });
    pe(TANAJURA.pecas, .1, .09); pe(TANAJURA.antenas, .06, .06, .34); pe(TANAJURA.cabeca, .04, .28, 0, escuro, 6); pe(TANAJURA.olhos, .02, .09, .3, aco);
    // monograma
    CTT.forEach(l => { por(relevo(l, .9, .16, .055, 2), escuro, 0, .318, 0); });
    // aros dos contadores
    const aro = (c, q, e = .16) => por(new T.TorusGeometry(q * RD, e, 12, 90), aco, c[0], c[1], .06); if (!semCal) { aro(DIA, REG + .006); aro(MES, REG + .006); } aro(CEU, .232, .24); aro(DATA, .088, .17);
    // disco de dia e noite, com a serra na frente
    const disco = por(new T.CircleGeometry(.232 * RD, 72), new T.MeshStandardMaterial({ roughness: .45, map: textura(512, 512, g => {
      g.fillStyle = '#e9a94a'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#0c1a38'; g.fillRect(0, 256, 512, 256); let q = g.createLinearGradient(0, 200, 0, 312); q.addColorStop(0, '#e9a94a'); q.addColorStop(.5, '#a3472c'); q.addColorStop(1, '#0c1a38'); g.fillStyle = q; g.fillRect(0, 200, 512, 112);
      g.translate(256, 128); g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(0, 0, 40, 0, 7); g.fill(); for (let i = 0; i < 16; i++) { g.rotate(PI / 8); g.beginPath(); g.moveTo(-7, -50); g.lineTo(7, -50); g.lineTo(0, i % 2 ? -72 : -86); g.fill(); }
      g.setTransform(1, 0, 0, 1, 256, 384); g.fillStyle = '#f5ecd2'; g.beginPath(); g.arc(0, 0, 50, 0, 7); g.fill(); g.fillStyle = '#0c1a38'; g.beginPath(); g.arc(20, 12, 42, 0, 7); g.fill(); g.fillStyle = '#f5ecd2'; for (const [x, y, s] of [[-110, 0, 7], [104, 28, 6], [-70, 62, 5], [84, -44, 5], [-128, -46, 4], [140, -20, 4], [34, 86, 5]]) { g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); }
    }) }), ...CEU, .03);
    const Q = .232 * RD, serra = (l, z, cor) => { const s = new T.Shape(), n = l.length - 1, y0 = l[0], y1 = l[n]; l.forEach((y, i) => { const x = -1 + 2 * i / n, m = Math.sqrt(Math.max(0, 1 - y * y)) * .985, X = Math.max(-m, Math.min(m, x)); i ? s.lineTo(X * Q, y * Q) : s.moveTo(X * Q, y * Q); }); const a0 = Math.asin(y1), a1 = PI - Math.asin(y0); for (let i = 1; i < 40; i++) { const a = a0 - (2 * PI - (a1 - a0)) * i / 40; s.lineTo(Math.cos(a) * Q * .985, Math.sin(a) * Q * .985); } por(new T.ExtrudeGeometry(s, { depth: .06, bevelEnabled: false }), new T.MeshStandardMaterial({ color: cor, roughness: .55 }), ...CEU, z); };
    serra([-.12, -.1, -.02, .06, .09, .1, .09, .11, .1, .05, -.08, -.14, -.16, -.13, -.15, -.18, -.2, -.17, -.2, -.22], .05, '#7a3d1c'); serra([-.3, -.27, -.25, -.28, -.3, -.34, -.4, -.42, -.4, -.36, -.3, -.24, -.2, -.17, -.16, -.17, -.15, -.17, -.2, -.24], .12, '#3a1a0b');
    // ponteiros principais: duas faces e uma aresta no meio, para sempre pegar luz
    const lamina = (g, w, L, z, m) => { g.clear(); const s = new T.Shape([[-w * .62, -2.7], [w * .62, -2.7], [w, L - 1.5], [0, L], [-w, L - 1.5]].map(q => new T.Vector2(...q))), b = w * .6, o = new T.Mesh(new T.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelSize: b, bevelThickness: .3, bevelOffset: -b, bevelSegments: 1 }), m); o.castShadow = true; g.add(o); const e = new T.Mesh(new T.CylinderGeometry(.95, 1.05, .5, 40).rotateX(PI / 2), m); e.position.z = .15; g.add(e); g.position.z = z; };
    lamina(V.h, .74, 8.9, zD + .85, brilho); lamina(V.m, .6, 13.1, zD + 1.45, brilho);
    // serrilha do aro
    { const n = 132, r0 = 19.05, g = new T.LatheGeometry([[17.6, 0], [r0, 0], [r0 + .34, .25], [r0 + .34, 1.25], [r0 - .1, 1.6], [17.6, 2]].map(q => new T.Vector2(...q)), n * 6); g.rotateX(PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), q = Math.hypot(x, y); if (q > r0 + .1) { const f = 1 - 0.019 * (.5 - .5 * Math.cos(Math.atan2(y, x) * n)); p.setX(i, x * f); p.setY(i, y * f); } } g.computeVertexNormals(); const o = new T.Mesh(g, metal(rc.caixa || 'aco')); o.position.z = 2.55; o.castShadow = o.receiveShadow = true; K.add(o); }
    // ponteiros pequenos
    const agulha = (c, L) => { const s = new T.Shape([[-.17, -.8], [.17, -.8], [.05, L], [-.05, L]].map(q => new T.Vector2(...q))), o = por(new T.ExtrudeGeometry(s, { depth: .1, bevelEnabled: false }), claro, c[0], c[1], .3); const b = por(new T.CylinderGeometry(.36, .36, .3, 24).rotateX(PI / 2), aco, c[0], c[1], .34); b.castShadow = false; return o; };
    const aD = semCal ? null : agulha(DIA, 2.1), aM = semCal ? null : agulha(MES, 2.1); if (!semRes) agulha(RES, 4.2).rotation.z = PI * .72;
    // ponteiro GMT: segunda hora, em 24 horas
    if (rc.comGmt) { const g = new T.Group(), s = new T.Shape([[-.14, -2], [.14, -2], [.14, 10.2], [.95, 10.2], [0, 12.4], [-.95, 10.2], [-.14, 10.2]].map(q => new T.Vector2(...q))), o = new T.Mesh(new T.ExtrudeGeometry(s, { depth: .1, bevelEnabled: false }), new T.MeshStandardMaterial({ color: '#c8372b', roughness: .4 })); o.castShadow = true; g.add(o); g.position.z = zD + .66; V.g = g; K.add(g); }
    // data
    const cv = document.createElement('canvas'); cv.width = cv.height = 160; const td = new T.CanvasTexture(cv); td.colorSpace = T.SRGBColorSpace; td.anisotropy = 8; por(new T.CircleGeometry(.088 * RD, 48), new T.MeshStandardMaterial({ map: td, roughness: .6 }), ...DATA, .04);
    let dia = ''; V.casa = d => {
      disco.rotation.z = -((d.getHours() + d.getMinutes() / 60 - 12) / 12) * PI; const c = d.toDateString(); if (c === dia) return; dia = c;
      if (aD) aD.rotation.z = -d.getDay() / 7 * 2 * PI; if (aM) aM.rotation.z = -d.getMonth() / 12 * 2 * PI;
      const g = cv.getContext('2d'); g.fillStyle = MEL; g.fillRect(0, 0, 160, 160); g.fillStyle = TINTA; g.font = `600 92px ${TEXTO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(d.getDate(), 80, 86); td.needsUpdate = true;
    }; V.casa(new Date());
  }

  /* mudanças prontas: cada uma mexe na receita, e o site aplica sozinho quando a administração confirma */
  const OPCOES = {
    Pulseira: { castanho: ['Couro castanho', { pulseira: 'couro', corPulseira: '#4b2411', corCostura: '#e6c48c' }], preto: ['Couro preto', { pulseira: 'couro', corPulseira: '#17130f', corCostura: '#cbb58e' }], caramelo: ['Couro caramelo', { pulseira: 'couro', corPulseira: '#a86a35', corCostura: '#f3e2bf' }], aco: ['Bracelete de aço', { pulseira: 'aco' }], aco5: ['Bracelete de aço, cinco elos', { pulseira: 'aco5' }], milanesa: ['Malha milanesa', { pulseira: 'milanesa' }], nylon: ['Nylon verde-oliva', { pulseira: 'nylon', corPulseira: '#5b6142', corPulseira2: '#5b6142' }], borracha: ['Borracha preta', { pulseira: 'borracha', corPulseira: '#17181b' }] },
    'Metal da caixa': { aco: ['Aço', { caixa: 'aco' }], ouro: ['Ouro amarelo', { caixa: 'ouro' }], rosa: ['Ouro rosé', { caixa: 'rosa' }], bronze: ['Bronze', { caixa: 'bronze' }], titanio: ['Titânio', { caixa: 'titanio' }], preto: ['Aço preto', { caixa: 'preto' }] },
    'Formato da caixa': { cheia: ['Redonda, asas largas', { forma: 'redondo', asas: 'cheia' }], classica: ['Redonda, asas finas', { forma: 'redondo', asas: 'classica' }], almofada: ['Almofada', { forma: 'almofada', asas: '' }], tonneau: ['Tonneau, bracelete integrado', { forma: 'tonneau', asas: '' }] },
    Mostrador: { rapadura: ['Rapadura', { tom: 'rapadura' }], mel: ['Mel de engenho', { tom: 'mel' }], cajuina: ['Cajuína', { tom: 'cajuina' }], cafe: ['Café torrado', { tom: 'cafe' }], carnauba: ['Verde carnaúba', { tom: 'carnauba' }], noite: ['Noite na serra', { tom: 'noite' }] },
    Ponteiros: { aco: ['Aço polido', { corAgulhas: '' }], ouro: ['Dourados', { corAgulhas: 'ouro' }], azul: ['Azulados', { corAgulhas: 'azul' }] },
    'Tanajura e CTT': { escuro: ['Escuros', { emblema: '' }], ouro: ['Dourados', { emblema: 'ouro' }], aco: ['Prateados', { emblema: 'aco' }] },
    Complicações: { gmt: ['Adicionar ponteiro GMT', { comGmt: true }], semgmt: ['Tirar o ponteiro GMT', { comGmt: false }], semcal: ['Tirar dia da semana e mês', { semCalendario: true }], cal: ['Voltar com dia da semana e mês', { semCalendario: false }], semres: ['Tirar a reserva de marcha', { semReserva: true }], res: ['Voltar com a reserva de marcha', { semReserva: false }] }
  };
  const BASE = { casa: true, forma: 'redondo', caixa: 'aco', aro: 'medio', bisel: 'liso', asas: 'cheia', mostrador: '#a3692a', indices: 'nenhum', ponteiros: 'dauphine', corPonteiros: 'metal', pulseira: 'couro', corPulseira: '#4b2411', corCostura: '#e6c48c' };
  /* config = { parte: opção }; "Complicações" guarda uma lista */
  function modeloCasa(config = {}) { const r = { ...BASE }; for (const p in OPCOES) for (const o of [].concat(config[p] || [])) if (OPCOES[p][o]) Object.assign(r, OPCOES[p][o][1]); return { ...window.RELOGIO_DA_CASA, render: r }; }
  function somar(config, parte, o) { if (parte !== 'Complicações') return { ...config, [parte]: o }; const op = { gmt: 'semgmt', semgmt: 'gmt', semcal: 'cal', cal: 'semcal', semres: 'res', res: 'semres' }[o]; return { ...config, [parte]: [...[].concat(config[parte] || []).filter(x => x !== o && x !== op), o] }; }
  /* a opção muda alguma coisa no relógio de agora? */
  const muda = (config, parte, o) => { const a = modeloCasa(config).render, n = OPCOES[parte][o][1]; return Object.keys(n).some(k => (a[k] ?? '') !== n[k] && !(!a[k] && !n[k])); };
  window.RelogioCTT = { mostrador, vestir, TANAJURA, CTT, OPCOES, modeloCasa, somar, muda };
  window.RELOGIO_DA_CASA = { id: 'ctt-confraria', marca: 'CTT', nome: 'Confraria', diametro: 40, lug: 20, espessura: 11.5, render: BASE };
})();
