/* 3D Fiel: usa a foto real da peça como mostrador do relógio em 3D.
   A marca que aparece é a que está fotografada no relógio da pessoa; nada é redesenhado.
   Marcação guardada na peça: { foto, cx, cy, rx, ry, ang, pele, rec }
   cx e rx, ry em frações da largura da foto; cy em fração da altura; ang em radianos. */
(function () {
  'use strict';
  const LADO = 860, prontas = new Map();

  /* recorta o mostrador, desfaz o giro e abre um pouco o contraste */
  function endireitar(foto, f) {
    const w = foto.naturalWidth || foto.width, h = foto.naturalHeight || foto.height, rx = f.rx * w, ry = f.ry * w, c = document.createElement('canvas'), m = Math.max(rx, ry);
    c.width = Math.round(LADO * rx / m); c.height = Math.round(LADO * ry / m); const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#111'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high';
    g.translate(c.width / 2, c.height / 2); g.scale(c.width / 2 / rx, c.height / 2 / ry); g.rotate(-f.ang); g.translate(-f.cx * w, -f.cy * h); g.drawImage(foto, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0);
    const im = g.getImageData(0, 0, c.width, c.height), d = im.data, hist = new Uint32Array(256); let n = 0; for (let i = 0; i < d.length; i += 64) { hist[(d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8]++; n++; }
    const corte = q => { let s = 0; for (let v = 0; v < 256; v++) { s += hist[v]; if (s >= n * q) return v; } return 255; }, a = Math.min(corte(.004), 40) * .8, b = Math.max(corte(.992), 170), k = Math.min(1.45, 250 / (b - a));
    for (let i = 0; i < d.length; i += 4) { d[i] = (d[i] - a) * k; d[i + 1] = (d[i + 1] - a) * k; d[i + 2] = (d[i + 2] - a) * k; } g.putImageData(im, 0, 0); return c;
  }
  const serve = p => { const f = p && p.fiel; return !!(f && f.rx > 0 && (p.fotos || []).some(x => x.id === f.foto)); };
  /* devolve o modelo com a foto pronta; o resultado fica guardado enquanto a página estiver aberta */
  function preparar(p, modelo, urlFoto) {
    const ch = p.id + JSON.stringify(p.fiel); if (!prontas.has(ch)) prontas.set(ch, (async () => { const c = await window.Simulador.abrir(await urlFoto(p.fotos.find(x => x.id === p.fiel.foto))); return { imagem: endireitar(c, p.fiel), pele: !!p.fiel.pele, chave: ch }; })().catch(e => { prontas.delete(ch); throw e; }));
    while (prontas.size > 8) prontas.delete(prontas.keys().next().value);
    return prontas.get(ch).then(fiel => ({ ...modelo, render: { ...modelo.render, ...(p.fiel.rec || {}) }, fiel }));
  }

  /* marcar o mostrador numa foto: um contorno, com pontos para mover, abrir e girar */
  function marcar(caixa, foto, redondo, ini, mudou = () => { }) {
    const w = foto.width, h = foto.height, q = window.Simulador.palpite(foto); let f = ini ? { ...ini } : { cx: q.cx / w, cy: q.cy / h, rx: q.a * .82 / w, ry: q.b * .82 / w, ang: q.ang }, pega = null;
    caixa.innerHTML = `<div class="quadro"><canvas tabindex="0" role="application" aria-label="Foto com o contorno do mostrador. Arraste os pontos ou use as setas para mover."></canvas></div>`; const cv = caixa.querySelector('canvas'), g = cv.getContext('2d'); cv.style.setProperty('--prop', (w / h).toFixed(4));
    const pt = (u, v) => { const x = u * f.rx * w, y = v * f.ry * w, c = Math.cos(f.ang), s = Math.sin(f.ang); return [f.cx * w + x * c - y * s, f.cy * h + x * s + y * c]; }, P = () => ({ centro: pt(0, 0), larg: pt(-1, 0), alt: pt(0, 1), giro: pt(0, -1.16) });
    const pinta = () => { const W = cv.clientWidth; if (!W) return; const d = Math.min(2, devicePixelRatio || 1), k = W * d / w; cv.width = W * d; cv.height = h * k; g.drawImage(foto, 0, 0, cv.width, cv.height); g.beginPath(); g.rect(0, 0, cv.width, cv.height); if (redondo) for (let i = 0; i <= 90; i++) { const t = i / 45 * Math.PI, [x, y] = pt(Math.cos(t), Math.sin(t)); i ? g.lineTo(x * k, y * k) : g.moveTo(x * k, y * k); } else [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].forEach(([u, v], i) => { const [x, y] = pt(u, v); i ? g.lineTo(x * k, y * k) : g.moveTo(x * k, y * k); }); g.fillStyle = 'rgba(0,4,8,.6)'; g.fill('evenodd'); g.strokeStyle = '#ffc45e'; g.lineWidth = 2 * d; g.stroke(); const o = P(); for (const n in o) { g.beginPath(); g.arc(o[n][0] * k, o[n][1] * k, 10 * d, 0, 7); g.fillStyle = n === 'giro' ? '#f3ead8' : n === 'centro' ? 'rgba(0,16,22,.55)' : '#e3a03a'; g.fill(); g.lineWidth = 2 * d; g.strokeStyle = n === 'centro' ? '#fff' : '#001016'; g.stroke(); } };
    const em = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * w, (e.clientY - b.top) / b.height * h, w / b.width]; };
    cv.style.touchAction = 'none'; cv.onpointerdown = e => { const [x, y, z] = em(e), o = P(); let m = 34 * z, n = ''; for (const i in o) { const l = Math.hypot(o[i][0] - x, o[i][1] - y); if (l < m) { m = l; n = i; } } if (!n) n = 'centro'; pega = [n, x, y, { ...f }]; cv.setPointerCapture(e.pointerId); e.preventDefault(); };
    cv.onpointermove = e => { if (!pega) return; const [x, y] = em(e), [n, x0, y0, o] = pega, c = Math.cos(o.ang), s = Math.sin(o.ang), dx = x - x0, dy = y - y0, u = dx * c + dy * s, v = -dx * s + dy * c; if (n === 'centro') { f.cx = o.cx + dx / w; f.cy = o.cy + dy / h; } if (n === 'larg') f.rx = Math.max(.05, o.rx - u / w); if (n === 'alt') f.ry = Math.max(.05, o.ry + v / w); if (redondo && n === 'larg' && Math.abs(o.rx / o.ry - 1) < .05) f.ry = o.ry * f.rx / o.rx; if (n === 'giro') f.ang = Math.max(-.7, Math.min(.7, Math.atan2(y - o.cy * h, x - o.cx * w) + Math.PI / 2)); pinta(); mudou(); };
    cv.onpointerup = cv.onpointercancel = () => { pega = null; }; cv.onkeydown = e => { const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (m) { f.cx += m[0] * .002; f.cy += m[1] * .002; e.preventDefault(); pinta(); mudou(); } };
    const ro = new ResizeObserver(pinta); ro.observe(caixa); pinta(); return { valor: () => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(4) : v])), fim: () => ro.disconnect() };
  }
  window.Fiel = { serve, preparar, marcar, endireitar };
})();
