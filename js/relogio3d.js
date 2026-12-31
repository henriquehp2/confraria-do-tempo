/* Gerador de relógios em 3D da Confraria do Tempo.
   Cada relógio nasce de uma "receita" (forma da caixa, bisel, mostrador, ponteiros, pulseira).
   São ilustrações por tipo e cores: não copiam logotipos nem o desenho exato do fabricante. */
(function () {
  'use strict';
  const T = window.THREE, PI = Math.PI;
  const PADRAO = { forma: 'redondo', caixa: 'aco', corCaixa: '#22242a', bisel: 'liso', corBisel: '#16181d', corBisel2: '#1f3f8f',
    mostrador: '#16181d', textura: 'liso', indices: 'bastao', corMarcas: '', ponteiros: 'bastao', corPonteiros: 'metal',
    corSegundos: '', submostradores: 0, corSub: '', gmt: false, corGmt: '#d8321f', data: 'nao', corIndices: '', corLume: '', corCostura: '', corEscala: '', anel: 'nao', visor: 'nao', lua: 'nao', coroa: '3', asas: '', aro: '', protetor: 'nao', relevo: 'liso', pLug: 0, pLal: 0, pAlt: 0, pulseira: 'aco', corPulseira: '#3a2417', corPulseira2: '#8a8f98' };

  const METAIS = { aco: ['#dfe2e6', .2], titanio: ['#a5a6a6', .42], ouro: ['#e3b75f', .2], rosa: ['#dfa084', .2], bronze: ['#b28248', .36], preto: ['#2b2d32', .38], grafite: ['#7d7f84', .5] };
  const metal = (n, extra = 0) => { const [c, r] = METAIS[n] || METAIS.aco; return new T.MeshStandardMaterial({ color: c, metalness: 1, roughness: Math.min(1, r + extra) }); };
  const fosco = (c, r = .6) => new T.MeshStandardMaterial({ color: c, metalness: 0, roughness: r });
  const luz = hex => { const c = new T.Color(hex); return .3 * c.r + .6 * c.g + .1 * c.b; };
  const claro = hex => luz(hex) > .3;

  /* ---------- texturas ---------- */
  function tela(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
  const ROM = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  const FONTE = '"Marcellus", "Times New Roman", serif', FSANS = '"Hanken Grotesk", Arial, sans-serif';

  function texMostrador(r, larg, alt) {
    const k = 1024 / Math.max(larg, alt), W = Math.round(larg * k), H = Math.round(alt * k), ret = larg !== alt;
    const tinta = r.corMarcas || (claro(r.mostrador) ? '#1a1c22' : '#f3f3ee');
    return tela(W, H, g => {
      const cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2;
      g.fillStyle = r.mostrador; g.fillRect(0, 0, W, H);
      if (r.textura === 'raiado' && g.createConicGradient) {
        const q = g.createConicGradient(.6, cx, cy), b = claro(r.mostrador) ? .2 : .3;
        for (let i = 0; i <= 8; i++) q.addColorStop(i / 8, i % 2 ? `rgba(255,255,255,${b})` : 'rgba(0,0,0,.2)');
        g.fillStyle = q; g.fillRect(0, 0, W, H);
        g.lineWidth = 1; for (let i = 0; i < 720; i++) { const a = i / 720 * 2 * PI; g.strokeStyle = `rgba(${i % 2 ? '255,255,255' : '0,0,0'},.05)`; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * W, cy + Math.sin(a) * W); g.stroke(); }
      }
      if (r.textura === 'fume') { const q = g.createRadialGradient(cx, cy, R * .25, cx, cy, R); q.addColorStop(0, 'rgba(255,255,255,.12)'); q.addColorStop(1, 'rgba(0,0,0,.72)'); g.fillStyle = q; g.fillRect(0, 0, W, H); }
      if (r.textura === 'quadriculado') { const p = 34; for (let y = 0; y < H; y += p) for (let x = 0; x < W; x += p) { g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x, y, p, 3); g.fillRect(x, y, 3, p); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + 4, y + 4, p - 5, 3); g.fillRect(x + 4, y + 4, 3, p - 5); } }
      if (r.textura === 'ondas') { g.lineWidth = 7; for (let y = -20; y < H + 20; y += 26) { g.beginPath(); for (let x = 0; x <= W; x += 8) g.lineTo(x, y + Math.sin(x / 46) * 8); g.strokeStyle = 'rgba(0,0,0,.2)'; g.stroke(); } }
      if (r.textura === 'granulado') for (let i = 0; i < 26000; i++) { g.fillStyle = `rgba(${Math.random() > .5 ? '255,255,255' : '0,0,0'},.07)`; g.fillRect(Math.random() * W, Math.random() * H, 3, 2); }
      if (r.textura === 'setor') { g.strokeStyle = tinta; g.lineWidth = 3; for (const q of [.55, .8]) { g.beginPath(); g.arc(cx, cy, R * q, 0, 7); g.stroke(); } for (let i = 0; i < 12; i++) { const a = i / 6 * PI; g.lineWidth = i % 3 ? 3 : 5; g.beginPath(); g.moveTo(cx + Math.sin(a) * R * .55, cy - Math.cos(a) * R * .55); g.lineTo(cx + Math.sin(a) * R * .8, cy - Math.cos(a) * R * .8); g.stroke(); } }
      if (r.textura === 'guilloche') { const p = 26; for (let y = 0; y < H; y += p) for (let x = 0; x < W; x += p) { g.fillStyle = 'rgba(0,0,0,.13)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + p, y); g.lineTo(x + p / 2, y + p / 2); g.fill(); g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.moveTo(x, y + p); g.lineTo(x + p, y + p); g.lineTo(x + p / 2, y + p / 2); g.fill(); } }
      if (r.textura === 'petalas') { g.lineWidth = 4; const pet = (q, n, t) => { for (let i = 0; i < n; i++) { g.save(); g.translate(cx, cy); g.rotate(i / n * 2 * PI); for (const [o, c] of [[2, 'rgba(255,255,255,.75)'], [0, 'rgba(0,0,0,.24)']]) { g.strokeStyle = c; g.beginPath(); g.moveTo(o, -q + o); g.quadraticCurveTo(t + o, -q - t * .8 + o, o, -q - t * 1.7 + o); g.quadraticCurveTo(-t + o, -q - t * .8 + o, o, -q + o); g.stroke(); } g.restore(); } }; pet(R * .5, 16, R * .1); pet(R * .34, 14, R * .085); for (let i = 0; i < 44; i++) { const a = i / 22 * PI; g.strokeStyle = 'rgba(0,0,0,.13)'; g.beginPath(); g.moveTo(cx + Math.cos(a) * R * .06, cy + Math.sin(a) * R * .06); g.lineTo(cx + Math.cos(a) * R * .32, cy + Math.sin(a) * R * .32); g.stroke(); } }
      if (r.textura === 'rua') { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#f3c78e'); q.addColorStop(1, r.mostrador); g.fillStyle = q; g.fillRect(0, 0, W, H); let z = 7; const al = () => (z = (z * 16807) % 2147483647) / 2147483647; for (const l of [-1, 1]) for (let i = 0; i < 9; i++) { const t = i / 9, x0 = cx + l * R * (1.02 - t * .86), y0 = cy + R * (.62 - t * .78), w = R * .3 * (1 - t * .8), h = R * .95 * (1 - t * .78); g.fillStyle = ['#8f1d22', '#5b2430', '#b3262b', '#463a48'][i % 4]; g.fillRect(l < 0 ? x0 : x0 - w, y0 - h, w, h); g.fillStyle = 'rgba(30,18,26,.8)'; g.beginPath(); g.moveTo(x0 - l * w * 1.2, y0 - h); g.lineTo(x0 + l * w * .3, y0 - h * 1.15); g.lineTo(x0 + l * w * .3, y0 - h); g.fill(); g.fillStyle = '#f0b64a'; for (let k = 0; k < 4; k++) g.fillRect((l < 0 ? x0 : x0 - w) + w * (.15 + .45 * (k % 2)), y0 - h * (.8 - .35 * (k >> 1)), w * .22, h * .14); } for (let i = 0; i < 260; i++) { const l = al() < .5 ? -1 : 1, x = cx + l * R * (.1 + al() * .75), y = cy - R * (.28 + al() * .55); g.fillStyle = ['rgba(176,32,38,.5)', 'rgba(70,40,46,.5)', 'rgba(214,72,58,.45)'][i % 3]; g.beginPath(); g.arc(x, y, 4 + al() * 13, 0, 7); g.fill(); } }
      if (r.textura === 'engrenagens') { const eng = (x, y, q, n, c) => { g.save(); g.translate(x, y); g.strokeStyle = c; g.fillStyle = c; g.lineWidth = q * .13; g.beginPath(); g.arc(0, 0, q * .82, 0, 7); g.stroke(); for (let i = 0; i < n; i++) { g.rotate(2 * PI / n); g.fillRect(-q * .055, -q, q * .11, q * .2); } for (let i = 0; i < 5; i++) { g.rotate(2 * PI / 5); g.fillRect(-q * .05, 0, q * .1, q * .8); } g.beginPath(); g.arc(0, 0, q * .16, 0, 7); g.fill(); g.restore(); }; eng(cx - R * .3, cy - R * .25, R * .42, 30, '#b98a3a'); eng(cx + R * .34, cy + R * .1, R * .36, 26, '#9aa0a8'); eng(cx - R * .12, cy + R * .42, R * .3, 22, '#c79a4a'); eng(cx + R * .3, cy - R * .46, R * .22, 18, '#c79a4a'); }
      if (r.textura === 'vilarejo') { const casa = (x, y, w, h) => { g.fillStyle = 'rgba(120,40,30,.82)'; g.beginPath(); g.moveTo(x - w * .16, y); g.quadraticCurveTo(x + w * .2, y - h * .3, x + w / 2, y - h * .5); g.quadraticCurveTo(x + w * .8, y - h * .3, x + w * 1.16, y); g.fill(); g.fillStyle = 'rgba(120,40,30,.28)'; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(120,40,30,.75)'; for (let i = 0; i < 3; i++) g.fillRect(x + w * (.14 + i * .28), y + h * .3, w * .14, h * .3); }; [[-.8, .05, .5, .42], [-.28, -.08, .5, .5], [.3, .08, .46, .42], [-.55, .42, .44, .34], [.05, .4, .5, .38]].forEach(a => casa(cx + a[0] * R, cy + a[1] * R, a[2] * R, a[3] * R)); }
      const visor = r.visor;
      if (visor === 'smart') { g.fillStyle = '#05070a'; g.fillRect(0, 0, W, H); g.lineCap = 'round'; [['#e8593c', .9, 4.4], ['#e3a63a', .8, 3.4], ['#4fa3d9', .7, 5]].forEach(([c, q, f]) => { g.strokeStyle = c; g.lineWidth = R * .055; g.globalAlpha = .25; g.beginPath(); g.arc(cx, cy, R * q, 0, 7); g.stroke(); g.globalAlpha = 1; g.beginPath(); g.arc(cx, cy, R * q, -PI / 2, -PI / 2 + f); g.stroke(); }); g.fillStyle = '#f5f5f2'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${R * .46}px ${FSANS}`; g.fillText('10:08', cx, cy); g.font = `500 ${R * .13}px ${FSANS}`; g.fillText(new Date().toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric' }).replace('.', ''), cx, cy + R * .33); return; }
      g.fillStyle = g.strokeStyle = tinta;
      // escala de minutos
      if (!ret && r.anel === 'taquimetro') { g.save(); g.strokeStyle = r.corBisel; g.lineWidth = R * .16; g.beginPath(); g.arc(cx, cy, R * .92, 0, 7); g.stroke(); g.fillStyle = claro(r.corBisel) ? '#1a1c22' : '#eeeeea'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${R * .068}px ${FSANS}`; for (const v of [500, 400, 300, 240, 200, 170, 150, 135, 120, 110, 100, 90, 80, 75, 70, 65, 60]) { const a = 120 / v * PI; g.save(); g.translate(cx + Math.sin(a) * R * .925, cy - Math.cos(a) * R * .925); g.rotate(a); g.fillText(v, 0, 0); g.restore(); } g.restore(); }
      else if (!ret) for (let i = 0; i < 60; i++) { const a = i / 30 * PI, f = i % 5 === 0; g.lineWidth = f ? 6 : 3; g.beginPath(); g.moveTo(cx + Math.sin(a) * R * .975, cy - Math.cos(a) * R * .975); g.lineTo(cx + Math.sin(a) * R * (f ? .925 : .94), cy - Math.cos(a) * R * (f ? .925 : .94)); g.stroke(); }
      else if (['romanos', 'arabicos'].includes(r.indices)) { const fora = r.forma === 'quadrado', a = W * (fora ? .45 : .3), b = H * (fora ? .455 : .33); g.lineWidth = 3; for (const o of [0, 16]) g.strokeRect(cx - a - o, cy - b - o, 2 * a + 2 * o, 2 * b + 2 * o); for (let i = 0; i < 60; i++) { const t = i / 30 * PI, s = Math.sin(t), c = -Math.cos(t), m = Math.min(a / Math.abs(s || 1e-6), b / Math.abs(c || 1e-6)), n = Math.min((a + 16) / Math.abs(s || 1e-6), (b + 16) / Math.abs(c || 1e-6)); g.beginPath(); g.moveTo(cx + s * m, cy + c * m); g.lineTo(cx + s * n, cy + c * n); g.stroke(); } }
      // numerais impressos
      const sub = nsub(r), dataEm = String(r.data);
      const pula = h => (sub === 3 && [3, 6, 9].includes(h)) || (sub === 33 && [0, 6, 9].includes(h)) || (sub === 2 && [3, 9].includes(h)) || (sub === 1 && h === 6) || (dataEm === '3' && h === 3) || ((dataEm === '6' || r.visor === 'baixo' || r.lua === 'sim') && h === 6);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const num = (h, txt, tam, raio, fonte, gira) => { const t = h / 6 * PI, s = Math.sin(t), c = -Math.cos(t); let x, y; if (ret) { const fora = r.forma === 'quadrado', a = W * (fora ? .345 : .405), b = H * (fora ? .36 : .425), m = Math.min(a / Math.abs(s || 1e-6), b / Math.abs(c || 1e-6)); x = cx + s * m; y = cy + c * m; } else { x = cx + s * R * raio; y = cy + c * R * raio; } g.save(); g.translate(x, y + (gira ? 0 : tam * .05)); if (gira) g.rotate(h > 3 && h < 9 ? t + PI : t); g.font = `${tam}px ${fonte}`; g.fillText(txt, 0, 0); g.restore(); };
      if (r.indices === 'romanos') for (let h = 0; h < 12; h++) { if (!pula(h)) num(h, ROM[h], ret ? (r.forma === 'quadrado' ? 118 : 88) : 116, .76, FONTE, !ret); }
      if (r.indices === 'arabicos') for (let h = 0; h < 12; h++) { if (!pula(h)) num(h, h || 12, ret ? 90 : 128, .765, FSANS, false); }
      if (r.indices === 'aviador') { for (let h = 1; h < 12; h++) if (!pula(h)) num(h, h, 112, .74, FSANS); g.beginPath(); g.moveTo(cx - R * .1, cy - R * .86); g.lineTo(cx + R * .1, cy - R * .86); g.lineTo(cx, cy - R * .67); g.fill(); for (const x of [-.13, .13]) { g.beginPath(); g.arc(cx + x * R, cy - R * .72, R * .025, 0, 7); g.fill(); } }
      if (r.indices === 'campo') for (let h = 0; h < 12; h++) { if (!pula(h)) num(h, h || 12, 116, .74, FSANS); num(h, h ? h + 12 : 24, 48, .53, FSANS); }
      if (r.indices === '369') for (const h of [0, 3, 6, 9]) if (!pula(h) && h) num(h, h, 170, .73, FSANS);
      if (r.indices === '1212') for (const h of [0, 6]) num(h, h || 12, 180, .7, FONTE);
      // submostradores
      for (const [x, y, q] of subs(sub)) { const X = cx + x * R, Y = cy - y * R, Q = q * R; g.fillStyle = r.corSub || (claro(r.mostrador) ? 'rgba(0,0,0,.1)' : 'rgba(255,255,255,.08)'); g.beginPath(); g.arc(X, Y, Q, 0, 7); g.fill(); const ts = r.corSub ? (claro(r.corSub) ? '#1a1c22' : '#f3f3ee') : tinta; g.strokeStyle = ts; g.fillStyle = ts; for (let i = 0; i < 30; i++) { const a = i / 15 * PI, f = i % 5 === 0; g.lineWidth = f ? 4 : 2; g.beginPath(); g.moveTo(X + Math.sin(a) * Q * .96, Y - Math.cos(a) * Q * .96); g.lineTo(X + Math.sin(a) * Q * (f ? .76 : .86), Y - Math.cos(a) * Q * (f ? .76 : .86)); g.stroke(); } }
      if (r.lua === 'sim') { const X = cx, Y = cy + R * .47, Q = R * .27; g.save(); g.beginPath(); g.arc(X, Y, Q, PI, 0); g.quadraticCurveTo(X + Q * .5, Y + Q * .1, X, Y + Q * .34); g.quadraticCurveTo(X - Q * .5, Y + Q * .1, X - Q, Y); g.closePath(); g.fillStyle = '#152a66'; g.fill(); g.clip(); g.fillStyle = '#f0c95a'; g.beginPath(); g.arc(X - Q * .1, Y - Q * .42, Q * .4, 0, 7); g.fill(); for (const [a, b] of [[.55, -.5], [.4, -.15], [-.7, -.3], [.75, -.2]]) { g.beginPath(); g.arc(X + a * Q, Y + b * Q, 5, 0, 7); g.fill(); } g.restore(); g.strokeStyle = tinta; g.lineWidth = 4; g.beginPath(); g.arc(X, Y, Q, PI, 0); g.stroke(); }
      if (r.visor === 'baixo') { const w = ret ? W * .5 : R * .84, h = ret ? H * .13 : R * .26, x = cx - w / 2, y = ret ? cy + H * .23 : cy + R * .36; g.fillStyle = '#3a3f3a'; g.fillRect(x - 6, y - 6, w + 12, h + 12); g.fillStyle = '#a9b39e'; g.fillRect(x, y, w, h); g.fillStyle = '#1d231d'; let X = x + w * .08; const hh = h * .7, yy = y + h * .15; for (const ch of '10:08 36') { if (ch === ':') { g.fillRect(X, yy + hh * .25, hh * .1, hh * .1); g.fillRect(X, yy + hh * .65, hh * .1, hh * .1); X += hh * .24; } else if (ch === ' ') X += hh * .25; else { segs(g, ch, X, yy, hh); X += hh * .63; } } }
      // janela de data
      if (dataEm === '3' || dataEm === '6' || dataEm === '3dia') { const l = dataEm === '3dia' ? 176 : 92, x = dataEm === '6' ? cx - l / 2 : cx + R * .86 - l, y = dataEm === '6' ? cy + (ret ? H * .3 : R * .72) - 38 : cy - 38; g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x - 5, y - 5, l + 10, 86); g.fillStyle = '#fbfbf8'; g.fillRect(x, y, l, 76); g.fillStyle = '#17181c'; g.font = `600 60px ${FSANS}`; const d = new Date(); g.fillText((dataEm === '3dia' ? ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'][d.getDay()] + ' ' : '') + d.getDate(), x + l / 2, y + 42, l - 8); }
    });
  }
  const nsub = r => r.submostradores === '3v' ? 33 : +r.submostradores;
  const subs = n => n === 33 ? [[0, .43, .25], [0, -.43, .25], [-.43, 0, .25]] : n === 3 ? [[-.43, 0, .27], [.43, 0, .27], [0, -.43, .27]] : n === 2 ? [[-.43, 0, .3], [.43, 0, .3]] : n === 1 ? [[0, -.45, .28]] : [];

  function texBisel(r) {
    return tela(1024, 1024, (g) => {
      const c = 512, tk = r.bisel === 'taquimetro', gm = r.bisel === 'gmt';
      g.fillStyle = r.corBisel; g.fillRect(0, 0, 1024, 1024);
      if (gm) { g.fillStyle = r.corBisel2; g.fillRect(0, 512, 1024, 512); }
      g.fillStyle = g.strokeStyle = r.corEscala || (claro(r.corBisel) ? '#17181c' : '#f4f4ef'); g.textAlign = 'center'; g.textBaseline = 'middle';
      const em = (a, raio, f) => { g.save(); g.translate(c + Math.sin(a) * raio, c - Math.cos(a) * raio); g.rotate(a); f(); g.restore(); };
      if (gm) for (let i = 0; i < 24; i++) em(i / 12 * PI, 470, () => { if (!i) { g.beginPath(); g.moveTo(-26, -24); g.lineTo(26, -24); g.lineTo(0, 24); g.fill(); } else if (i % 2 === 0) { g.font = `600 52px ${FSANS}`; g.fillText(i, 0, 3); } else { g.beginPath(); g.arc(0, 0, 7, 0, 7); g.fill(); } });
      else if (tk) for (const v of [500, 400, 300, 250, 200, 180, 160, 140, 130, 120, 110, 100, 90, 80, 75, 70, 65, 60]) em(3600 / v / 30 * PI, 470, () => { g.font = `600 36px ${FSANS}`; g.fillText(v, 0, 2); });
      else for (let i = 0; i < 60; i++) em(i / 30 * PI, 470, () => { if (!i) { g.beginPath(); g.moveTo(-30, -26); g.lineTo(30, -26); g.lineTo(0, 26); g.fill(); } else if (i % 10 === 0) { g.font = `600 56px ${FSANS}`; g.fillText(i, 0, 3); } else if (i % 5 === 0) g.fillRect(-6, -24, 12, 48); else if (i < 15) g.fillRect(-2.5, -22, 5, 26); });
    });
  }
  /* fundo da caixa do guia de fotos: indica onde costumam ficar os códigos */
  function texFundo() { return tela(800, 800, g => { g.fillStyle = '#c3c6ca'; g.fillRect(0, 0, 800, 800); g.strokeStyle = '#7d8187'; g.lineWidth = 7; for (const q of [385, 285]) { g.beginPath(); g.arc(400, 400, q, 0, 7); g.stroke(); } g.fillStyle = '#33363b'; g.font = `600 62px ${FSANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const arco = (t, m, inv) => { const p = .172; [...t].forEach((c, i) => { const a = m + (i - (t.length - 1) / 2) * p * (inv ? -1 : 1); g.save(); g.translate(400 + Math.sin(a) * 335, 400 - Math.cos(a) * 335); g.rotate(inv ? a + PI : a); g.fillText(c, 0, 0); g.restore(); }); }; arco('REFERÊNCIA', 0); arco('Nº DE SÉRIE', PI, true); }); }
  function texDigital(r) {
    return tela(900, 980, (g, W, H) => {
      g.fillStyle = r.mostrador; g.fillRect(0, 0, W, H);
      g.strokeStyle = r.corMarcas || '#7fa6d8'; g.lineWidth = 8; g.beginPath(); g.roundRect(46, 46, W - 92, H - 92, 60); g.stroke();
      const q = g.createLinearGradient(0, 260, 0, 760); q.addColorStop(0, '#b9c3ae'); q.addColorStop(1, '#98a48e'); g.fillStyle = q; g.beginPath(); g.roundRect(110, 270, W - 220, 440, 26); g.fill();
      const d = new Date(), seg = (txt, x, y, h) => { for (const ch of txt) { if (ch === ':') { g.fillRect(x, y + h * .28, h * .1, h * .1); g.fillRect(x, y + h * .64, h * .1, h * .1); x += h * .22; continue; } if (ch === ' ') { x += h * .4; continue; } segs(g, ch, x, y, h); x += h * .62; } };
      g.fillStyle = '#1d231d'; g.font = `700 74px ${FSANS}`; g.textAlign = 'left'; g.textBaseline = 'top';
      g.fillText(['DO', 'SE', 'TE', 'QU', 'QI', 'SX', 'SA'][d.getDay()], 150, 300); seg(String(d.getDate()).padStart(2, '0'), 640, 298, 84);
      seg('10:08', 136, 446, 184); seg('36', 648, 532, 98);
      g.fillStyle = claro(r.mostrador) ? '#17181c' : '#e9e9e4'; g.font = `600 44px ${FSANS}`; g.textAlign = 'center'; g.fillText('ALARME   CRONÔMETRO', W / 2, 790);
    });
  }
  const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
  function segs(g, ch, x, y, h) { const w = h * .5, e = h * .095, o = e * .25; const B = { a: [x + o, y, w - 2 * o, e], g: [x + o, y + h / 2 - e / 2, w - 2 * o, e], d: [x + o, y + h - e, w - 2 * o, e], f: [x, y + e * .6, e, h / 2 - e * .9], b: [x + w - e, y + e * .6, e, h / 2 - e * .9], e: [x, y + h / 2 + e * .3, e, h / 2 - e * .9], c: [x + w - e, y + h / 2 + e * .3, e, h / 2 - e * .9] }; for (const s of SEG[ch] || '') g.fillRect(...B[s]); }

  function texPulseira(r) {
    const p = r.pulseira, tipo = p === 'couro' ? ({ croco: 'croco', perfurado: 'rally', camurca: 'camurca', vintage: 'vintage' }[r.relevo] || 'couro') : p === 'nylon' ? ({ lona: 'lona', perlon: 'perlon' }[r.relevo] || 'nato') : p === 'borracha' ? ({ tropic: 'tropic', ranhurada: 'ranhurada' }[r.relevo] || 'borracha') : 'milanesa';
    const met = { ouro: 'dourado', rosa: 'rose', preto: 'preto', titanio: 'titanio', grafite: 'preto' }[r.caixa] || 'aco';
    const t = tela(320, 1280, (g, W, H) => window.Pulseiras.pintar(g, W, H, { tipo, cor: r.corPulseira, cor2: r.corPulseira2, listra: p === 'nylon' && r.corPulseira2 !== r.corPulseira ? 'central' : 'nenhuma', costura: 'reta', corCostura: r.corCostura || (claro(r.corPulseira) ? '#6b4a33' : '#d9cbb8'), metal: met }, { ladrilho: true }));
    t.wrapT = T.RepeatWrapping; t.repeat.set(1, 1.1); return t;
  }

  /* ---------- geometrias ---------- */
  const vinco = (g, a = .5) => T.toCreasedNormals(g, a);
  const torno = (pts, seg = 128) => { const g = new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg); g.rotateX(PI / 2); return vinco(g); };
  const eixoX = new T.Matrix4().makeBasis(new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1), new T.Vector3(1, 0, 0));
  function planarUV(g, w, h) { const p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[2 * i] = p.getX(i) / w + .5; uv[2 * i + 1] = p.getY(i) / h + .5; } g.setAttribute('uv', new T.BufferAttribute(uv, 2)); return g; }
  function contorno(forma, a, b, folga = 0) {
    a -= folga; b -= folga; const s = new T.Shape();
    if (forma === 'recortado') { const k = Math.max(2, 5.4 - folga * .42); arred(s, [[a, -b + k], [a, b - k], [a - k, b], [-a + k, b], [-a, b - k], [-a, -b + k], [-a + k, -b], [a - k, -b]], .9); }
    else if (forma === 'digital') { const k = Math.max(2, 6.4 - folga * .5); arred(s, [[a, -b + k * 1.5], [a, b - k * 1.5], [a - k, b], [-a + k, b], [-a, b - k * 1.5], [-a, -b + k * 1.5], [-a + k, -b], [a - k, -b]], 1.2); }
    else if (forma === 'octogonal') { const n = 8, v = []; for (let i = 0; i < n; i++) { const t = (i + .5) / n * 2 * PI; v.push([Math.cos(t) * a * 1.082, Math.sin(t) * b * 1.082]); } arred(s, v, 1.6); }
    else if (forma === 'retangular' || forma === 'quadrado' || forma === 'digital') { const q = forma === 'digital' ? 6 : 2.2; arred(s, [[a, -b], [a, b], [-a, b], [-a, -b]], Math.max(.4, q - folga * .4)); }
    else { const e = forma === 'almofada' ? 2.9 : forma === 'tonneau' ? 2.5 : 2; for (let i = 0; i <= 120; i++) { const t = i / 60 * PI, c = Math.cos(t), d = Math.sin(t), x = Math.sign(c) * Math.pow(Math.abs(c), 2 / e) * a, y = Math.sign(d) * Math.pow(Math.abs(d), 2 / e) * b; i ? s.lineTo(x, y) : s.moveTo(x, y); } }
    return s;
  }
  function arred(s, v, r) { const n = v.length; for (let i = 0; i < n; i++) { const p = v[(i + n - 1) % n], c = v[i], q = v[(i + 1) % n]; const u = (o) => { const dx = o[0] - c[0], dy = o[1] - c[1], l = Math.hypot(dx, dy); return [c[0] + dx / l * r, c[1] + dy / l * r]; }; const A = u(p), B = u(q); i ? s.lineTo(...A) : s.moveTo(...A); s.quadraticCurveTo(c[0], c[1], ...B); } s.closePath(); }
  const extr = (s, d, bev, z, seg = 3) => { const g = new T.ExtrudeGeometry(s, { depth: d - 2 * bev, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelOffset: -bev, bevelSegments: seg, curveSegments: 48 }); g.translate(0, 0, z + bev); return vinco(g, .6); };

  function ponteiro(tipo, comp, larg, mat, lume, z) {
    const g = new T.Group(), s = new T.Shape(), w = larg / 2, L = comp;
    const p = { bastao: [[-w, -3], [w, -3], [w, L], [-w, L]], espada: [[-w * .5, -3], [w * .5, -3], [w * 1.25, L * .72], [0, L], [-w * 1.25, L * .72]], dauphine: [[0, -3.4], [w * 1.5, 0], [0, L], [-w * 1.5, 0]], esporte: [[-w * .7, -2.6], [w * .7, -2.6], [w * .7, L * .3], [w * 1.5, L * .36], [w * 1.5, L * .88], [0, L], [-w * 1.5, L * .88], [-w * 1.5, L * .36], [-w * .7, L * .3]] }[tipo];
    /* losango: ponteiro de horas com a ponta em losango e o de minutos reto, com bico */
    const hora = comp < 10, pl = tipo === 'losango' && (hora ? [[-w * .6, -2.6], [w * .6, -2.6], [w * .6, L * .44], [w * 2.3, L * .68], [w * .8, L * .87], [w * .7, L * .94], [0, L], [-w * .7, L * .94], [-w * .8, L * .87], [-w * 2.3, L * .68], [-w * .6, L * .44]] : [[-w * .75, -3], [w * .75, -3], [w * .85, L * .92], [0, L], [-w * .85, L * .92]]);
    if (p || pl) { (p || pl).forEach((q, i) => i ? s.lineTo(...q) : s.moveTo(...q)); s.closePath(); }
    else { s.moveTo(-w * .5, -3); s.lineTo(w * .5, -3); s.bezierCurveTo(w * 1.8, L * .35, w * 1.3, L * .7, 0, L); s.bezierCurveTo(-w * 1.3, L * .7, -w * 1.8, L * .35, -w * .5, -3); }
    const m = new T.Mesh(vinco(new T.ExtrudeGeometry(s, { depth: .1, bevelEnabled: true, bevelSize: .1, bevelThickness: .16, bevelSegments: 1, curveSegments: 24 }), .3), mat); m.castShadow = true; g.add(m);
    if (lume && (tipo === 'bastao' || tipo === 'espada' || tipo === 'esporte')) { const l = new T.Shape(), a = tipo === 'esporte' ? w * 1.05 : w * .55; l.moveTo(-a, L * .4); l.lineTo(a, L * .4); l.lineTo(a, L * .85); l.lineTo(tipo === 'bastao' ? a : 0, L * .93); l.lineTo(tipo === 'bastao' ? -a : 0, L * .93); l.lineTo(-a, L * .85); const q = new T.Mesh(new T.ShapeGeometry(l), lume); q.position.z = .28; g.add(q); }
    if (lume && pl) { const l = new T.Shape(); (hora ? [[-w * .28, L * .12], [w * .28, L * .12], [w * .28, L * .5], [w * 1.65, L * .685], [w * .42, L * .85], [-w * .42, L * .85], [-w * 1.65, L * .685], [-w * .28, L * .5]] : [[-w * .42, L * .12], [w * .42, L * .12], [w * .5, L * .9], [-w * .5, L * .9]]).forEach((q, i) => i ? l.lineTo(...q) : l.moveTo(...q)); const q = new T.Mesh(new T.ShapeGeometry(l), lume); q.position.z = .28; g.add(q); }
    const o = new T.Mesh(new T.CylinderGeometry(larg * .95, larg * .95, .4, 32), mat); o.rotation.x = PI / 2; o.position.z = .1; g.add(o); g.position.z = z; return g;
  }

  /* corpo moldado: a seção da caixa corre de asa a asa, e o topo desce junto com elas */
  function varre(L, xo, xi, zt, zb, ch, lado) {
    const N = 96, sec = []; for (let i = 0; i <= N; i++) { const y = -L + 2 * L * i / N, X = xo(y, lado), I = xi, t = zt(y), b = zb(y), c = Math.min(ch, (X - I) * .45, (t - b) * .4); sec.push([[I, b], [X - c * .7, b], [X, b + c * .7], [X, t - c], [X - c, t], [I, t]].map(([x, z]) => [x * lado, y, z])); }
    const tiras = (ks) => { const pos = [], idx = []; for (const k of ks) { const b0 = pos.length / 3; for (const q of sec) pos.push(...q[k], ...q[(k + 1) % 6]); for (let i = 0; i < N; i++) { const a = b0 + 2 * i; lado > 0 ? idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) : idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } if (ks.length > 1) for (const [q, d] of [[sec[0], 1], [sec[N], -1]]) { const b0 = pos.length / 3; q.forEach(v => pos.push(...v)); for (let k = 1; k < 5; k++) d * lado > 0 ? idx.push(b0, b0 + k, b0 + k + 1) : idx.push(b0, b0 + k + 1, b0 + k); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
    return [tiras(xi > 0 ? [0, 1, 2, 4, 5] : [0, 1, 2, 4]), tiras([3])];
  }
  const entre = (v, a, b) => Math.max(a, Math.min(b, v));

  /* percurso da pulseira em volta do pulso */
  function percurso(e, sinal) { if (e.aberta) { const c = e.metal, y = c ? e.L + 2.8 : e.y, z = c ? e.zf - 1 : e.z, A = c ? [[e.y, e.z], [e.L - .6, Math.min(e.z - .4, e.zf)]] : [[y, z]]; return new T.CatmullRomCurve3([...A, [y + 5, z - 1.4], [y + 12, z - 2.6], [y + 21, z - 3]].map(p => new T.Vector3(0, p[0] * sinal, p[1]))); } const { y: a, z, L } = e, P = e.metal ? [[a, z], [L - .6, Math.min(z - .4, e.zf)], [L + 2.8, e.zf - 3.4], [L + 5.6, e.zf - 9.5], [L + 6, -22], [L + 1, -33], [L - 9, -39.5], [0, -42]] : [[a, z], [a + 2.6, z - .9], [a + 6, z - 4.6], [a + 8.6, z - 11.5], [a + 8.4, -24], [a + 2.6, -34], [a - 8, -40], [0, -42]]; return new T.CatmullRomCurve3(P.map(p => new T.Vector3(0, p[0] * sinal, p[1]))); }
  function faixa(cur, sinal, l0, l1, e0, e1, abaul) {
    const N = 90, M = 20, pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) { const t = i / N, p = cur.getPointAt(t), tg = cur.getTangentAt(t), nz = new T.Vector3(0, -tg.z, tg.y).multiplyScalar(sinal); const w = (l0 + (l1 - l0) * Math.min(1, t * 1.5)) / 2, e = (e0 + (e1 - e0) * Math.min(1, t * 2.5)) / 2;
      for (let j = 0; j <= M; j++) { const a = j / M * 2 * PI, c = Math.cos(a), s = Math.sin(a), x = Math.sign(c) * Math.pow(Math.abs(c), .22) * w, h = Math.sign(s) * Math.pow(Math.abs(s), abaul ? .7 : .3) * e; pos.push(x, p.y + nz.y * h, p.z + nz.z * h); uv.push(x / (2 * w) + .5, t * 1.0); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; sinal > 0 ? idx.push(a, a + 1, b, b, a + 1, b + 1) : idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  function pulseira(r, enc, l0) {
    const g = new T.Group(), p = r.pulseira, met = p === 'aco' || p === 'aco5' || p === 'acoliso'; enc = met || p === 'milanesa' ? enc : { ...enc, ...enc.tira };
    for (const s of [1, -1]) {
      const cur = percurso({ ...enc, aberta: r.aberta, metal: met && enc.solto }, s);
      if (met) {
        const cx = r.caixa === 'resina' ? 'aco' : r.caixa, esc = metal(cx, .16), pol = metal(cx, 0), len = cur.getLength(), passo = p === 'aco5' ? 3.1 : 4.1, n = Math.floor(len / passo), bl = p === 'acoliso' ? [[0, 1]] : p === 'aco5' ? [[0, .2], [-.21, .19], [.21, .19], [-.4, .19], [.4, .19]] : [[0, .36], [-.34, .31], [.34, .31]];
        bl.forEach(([dx, lw], k) => {
          const geo = new T.RoundedBoxGeometry(1, passo * .97, 2.5, 3, .5), im = new T.InstancedMesh(geo, (p === 'acoliso' ? false : p === 'aco5' ? k < 3 : k === 0) ? pol : esc, n), M = new T.Matrix4();
          for (let i = 0; i < n; i++) { const t = (i + .5 + (k === 0 || (p === 'aco5' && k < 3) ? 0 : .0)) / n, q = cur.getPointAt(t), tg = cur.getTangentAt(t), w = l0 + (l0 * .8 - l0) * Math.min(1, t * 1.6), X = new T.Vector3(w * lw * .985, 0, 0), Y = tg.clone(), Z = new T.Vector3().crossVectors(new T.Vector3(1, 0, 0), tg).multiplyScalar(1); if (s < 0) { Y.negate(); Z.negate(); } M.makeBasis(X, Y, Z).setPosition(w * dx, q.y, q.z); im.setMatrixAt(i, M); }
          im.castShadow = im.receiveShadow = true; im.frustumCulled = false; g.add(im);
        });
      } else {
        const tx = texPulseira(r), mt = p === 'milanesa' ? new T.MeshStandardMaterial({ map: tx, color: '#ffffff', metalness: .9, roughness: .36 }) : new T.MeshStandardMaterial({ map: tx, bumpMap: p === 'milanesa' ? null : tx, bumpScale: p === 'couro' ? 1.1 : .8, roughness: p === 'borracha' ? .52 : .74, metalness: 0 });
        const esp = p === 'couro' ? [3.8, 2.1] : p === 'borracha' ? [3.6, 2.6] : p === 'nylon' ? [1.6, 1.4] : [2, 1.8];
        const m = new T.Mesh(faixa(cur, s, l0, l0 * .82, esp[0], esp[1], p === 'couro'), mt); m.castShadow = m.receiveShadow = true; mt.side = T.DoubleSide; g.add(m);
      }
    }
    if (!met && !r.aberta) { const f = new T.Mesh(new T.RoundedBoxGeometry(l0 * .98, 12, 2, 3, .6), metal(r.caixa === 'resina' ? 'preto' : r.caixa)); f.position.set(0, 0, -43); g.add(f); }
    return g;
  }

  /* ---------- montagem ---------- */
  /* relógio genérico: corpo de um field comum com o mostrador que leva o nome. Fica no lugar do modelo até a primeira foto. */
  const GENERICO = { forma: 'redondo', caixa: 'titanio', bisel: 'liso', asas: 'classica', indices: 'nenhum', ponteiros: 'espada', corPonteiros: 'branco', corLume: '#efe2bd', corSegundos: 'nenhum', mostrador: '#1a1814', pulseira: 'nylon', corPulseira: '#5d5a45', corPulseira2: '#5d5a45', pLug: .5, pLal: 1.2 };
  function texGenerico(m) {
    return tela(1024, 1024, g => {
      const c = 512, R = 512, ouro = '#d2ab63', gr = g.createRadialGradient(c, c - 170, 40, c, c, R * 1.1), pt = (a, q) => [c + Math.sin(a) * R * q, c - Math.cos(a) * R * q]; gr.addColorStop(0, '#322c25'); gr.addColorStop(1, '#14120f'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
      g.strokeStyle = ouro; g.lineWidth = 3; g.globalAlpha = .6; g.beginPath(); g.arc(c, c, R * .925, 0, 7); g.stroke(); g.globalAlpha = 1;
      for (let i = 0; i < 60; i++) { const a = i / 30 * PI, h = i % 5 === 0, q = i % 15 === 0; g.lineWidth = q ? 15 : h ? 8 : 3; g.globalAlpha = h ? 1 : .6; g.beginPath(); g.moveTo(...pt(a, h ? .895 : .915)); g.lineTo(...pt(a, q ? .745 : h ? .805 : .885)); g.stroke(); } g.globalAlpha = 1;
      g.textAlign = 'center'; g.textBaseline = 'middle'; const cabe = (t, tam, max, fam) => { do { g.font = `${tam}px ${fam}`; tam -= 3; } while (g.measureText(t).width > max && tam > 30); };
      const L = String(m.marca || '').trim().split(/\s+/), meio = L.join(' ').length > 13 && L.length > 1 ? Math.ceil(L.length / 2) : L.length, ls = [L.slice(0, meio).join(' '), L.slice(meio).join(' ')].filter(Boolean); g.fillStyle = '#f0deb4'; let y = c - R * (ls.length > 1 ? .6 : .46);
      for (const t of ls) { cabe(t, ls.length > 1 ? 88 : 104, R * (ls.length > 1 ? .86 : 1), FONTE); g.fillText(t, c, y); y += 84; } g.fillStyle = '#cbbd9f'; const ref = String(m.referencia || ''); cabe(ref, 62, R * .96, FSANS); g.fillText(ref, c, c + R * .47);
    });
  }
  function montar(receita, med = {}) {
    if (receita?.espera && !med.fiel) { receita = { ...GENERICO, aberta: receita.aberta }; med = { diametro: med.diametro, generico: med }; }
    const r = { ...PADRAO, ...receita }, G = new T.Group(), K = new T.Group(); G.add(K); const add = (geo, mat, o = {}) => { const m = new T.Mesh(geo, mat); m.castShadow = o.sombra !== false; m.receiveShadow = true; if (o.p) m.position.set(...o.p); K.add(m); return m; };
    const resina = r.caixa === 'resina', mc = resina ? fosco(r.corCaixa, .5) : metal(r.caixa), me = resina ? fosco(r.corCaixa, .68) : metal(r.caixa, .16);
    const quad = ['retangular', 'quadrado', 'digital', 'recortado'].includes(r.forma), dig = r.forma === 'digital', ins = !quad && ['mergulho', 'gmt', 'taquimetro'].includes(r.bisel);
    /* proporções reais: largura entre asas, asa a asa e espessura saem da ficha quando existem */
    const D0 = +med.diametro || 0, rl = +r.pLug || (D0 && med.lug ? med.lug / D0 : 0), rL = +r.pLal || (D0 && med.lugalug ? med.lugalug / D0 : 0), re0 = D0 && med.espessura ? med.espessura / D0 : .28;
    const R = { fino: 17.7, medio: 19.2, largo: 21.2 }[r.aro] || (ins ? 20.7 : 18.9); let a = R, b = R;
    if (r.forma === 'retangular') { a = 14.2; b = 18.6; } if (r.forma === 'quadrado') { a = 17.6; b = 17.6; } if (dig) { a = 18; b = 18.6; } if (r.forma === 'recortado') { a = 17; b = 18.4; } if (r.forma === 'tonneau') a = R + 1;
    if (quad && (r.pAlt || (med.altura && D0))) b = a * entre(+r.pAlt || med.altura / D0, .9, r.forma === 'retangular' ? 1.5 : r.forma === 'quadrado' ? 1.08 : 1.14);
    const asas = r.asas || ({ redondo: 'classica', almofada: 'cheia', quadrado: 'cheia', retangular: 'cheia' }[r.forma] || 'integrada');
    const larg = 2 * a * entre(rl || (r.forma === 'retangular' ? .72 : quad ? .62 : .51), .4, .78), L = b * entre(rL && !quad ? rL * (R / a) : asas === 'integrada' ? 1.13 : 1.2, 1.07, 1.32), fundo = -entre(re0 * 2 * R - 5.6, 3.4, 8.4);
    const xi = asas === 'integrada' ? 0 : larg / 2 + .3, ponta = asas === 'integrada' ? larg / 2 + (r.forma === 'tonneau' ? 3.4 : r.forma === 'octogonal' ? 1.8 : .7) : Math.min(a - .3, larg / 2 + (asas === 'cheia' ? 4.2 : 2.9)), ya = quad ? b * .82 : (asas === 'integrada' ? .62 : .5) * b, queda = asas === 'integrada' ? 4.2 : 6.1;
    const u = y => entre((Math.abs(y) - ya) / (L - ya), 0, 1), zt = y => 2.7 - queda * Math.pow(u(y), 1.8), zb = y => fundo + (Math.min(fundo, -queda - .2) - fundo) * u(y) ** 2;
    /* silhueta de frente */
    let sil; if (quad) { const y1 = b * (r.forma === 'recortado' ? .72 : dig ? .5 : .96); sil = y => { const y0 = Math.abs(y); return y0 < y1 ? a - .25 : a - .25 + (ponta - a + .25) * Math.pow(entre((y0 - y1) / (L - y1), 0, 1), .92); }; }
    else if (r.forma === 'octogonal') { const y1 = R * .43; sil = y => { const y0 = Math.abs(y); return y0 < y1 ? R : R + (ponta - R) * (y0 - y1) / (L - y1); }; }
    else if (asas === 'classica') { const d = Math.hypot(ponta, L), an = Math.atan2(L, ponta) - Math.acos(entre(R / d, -1, 1)), tx = R * Math.cos(an), ty = R * Math.sin(an); sil = y => { const y0 = Math.abs(y); return y0 < ty ? Math.sqrt(R * R - y0 * y0) : tx + (ponta - tx) * (y0 - ty) / (L - ty); }; }
    else { const e = r.forma === 'tonneau' ? [2.1, .62] : asas === 'cheia' ? [2.3, .82] : [1.9, .8]; sil = y => ponta + (a - ponta) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(y) / L, e[0])), e[1]); }
    const prot = r.protetor === 'sim' && !quad, xo = (y, lado) => sil(y) + (prot && lado > 0 ? 1.9 * Math.exp(-Math.pow(y / 6.4, 6)) : 0);
    for (const lado of [1, -1]) { const [g1, g2] = varre(L, xo, xi, zt, zb, asas === 'classica' ? .7 : 1.15, lado); add(g1, me); add(g2, mc); }
    if (!quad && asas !== 'integrada' && r.forma !== 'almofada') add(torno([[0, fundo], [R - 4, fundo], [R - 1.3, fundo + .7], [R - .1, fundo + 2.1], [R, 1.5], [R - .5, 2.75], [15.9, 2.85]]), me);
    else if (r.forma === 'almofada') add(extr(contorno('almofada', R, R), 2.8 - fundo, .9, fundo, 2), me);
    else if (quad) add(extr(contorno(r.forma, a, b), 3.3 - fundo, 1, fundo, 4), me);
    const enc = { y: b * .9, z: -.9, zf: zt(L) - 1.4, L, solto: asas !== 'integrada', tira: { y: Math.min(L - 2, b * 1.01 + 1.2), z: zt(L) - .3 } }; if (asas === 'integrada') { enc.y = L - 2; enc.z = zt(L) - (r.forma === 'tonneau' ? 1.9 : 1.35); enc.tira = {}; }
    if (r.aberta) { const rf = quad ? Math.min(a, b) - 3.4 : R - 4.2, t = new T.Mesh(new T.CircleGeometry(rf, 96), new T.MeshStandardMaterial({ map: texFundo(), metalness: .75, roughness: .38 })); t.rotation.y = PI; t.position.z = fundo - .06; K.add(t); }
    // coroa e botões
    const cor = new T.CylinderGeometry(2.5, 2.5, 3, 44, 1); { const p = cor.attributes.position; for (let i = 0; i < p.count; i++) if (i % 2) { p.setX(i, p.getX(i) * .93); p.setZ(i, p.getZ(i) * .93); } cor.rotateZ(PI / 2); }
    if (!dig) { const q4 = String(r.coroa) === '4' ? -PI / 6 : 0, rc = q4 ? Math.max(a, sil(a * .52) / Math.cos(PI / 6)) - .4 : a; for (const [ge, d] of [[vinco(cor, .2), prot ? 2.6 : 1.7], [new T.CylinderGeometry(1.4, 1.4, 2, 24).rotateZ(PI / 2), .2]]) { ge.rotateZ(q4); add(ge, mc, { p: [Math.cos(q4) * (rc + d), Math.sin(q4) * (rc + d), -1] }); } }
    if (nsub(r) >= 2 && r.lua !== 'sim' && !dig) for (const s of [1, -1]) { const an = s * .5, d = quad ? a : Math.max(R, sil(R * .48) / Math.cos(.5)); for (const [q, h, o] of [[.95, 3.4, .6], [1.65, 1.5, 2.6]]) { const bt = new T.CylinderGeometry(q, q, h, 28); bt.rotateZ(PI / 2 + an); add(bt, mc, { p: [Math.cos(an) * (d + o), Math.sin(an) * (quad ? 19 : d + o), -1] }); } }
    if (dig) for (const [x, y] of [[1, 8], [1, -8], [-1, 8], [-1, -8]]) { const bt = new T.CylinderGeometry(1.2, 1.2, 2.2, 20); bt.rotateZ(PI / 2); add(bt, resina ? metal(r.corPonteiros === 'ouro' ? 'ouro' : 'aco') : mc, { p: [x * (a + .4), y, -.6] }); }
    K.scale.setScalar(20 / (quad ? 19.4 : a));

    const V = G.userData; V.receita = r;
    if (med.fiel && med.fiel.pele && quad) {
      add(extr(contorno(r.forma, a, b, .5), 1.7, .5, 3), mc); add(planarUV(new T.ShapeGeometry(contorno(r.forma, a, b, .95), 24), 2 * a, 2 * b), matFoto(), { p: [0, 0, 4.72], sombra: false }); vidro(new T.ShapeGeometry(contorno(r.forma, a, b, 3.4), 16), 5);
    } else if (dig) {
      const s = contorno('digital', a, b, 1.6), h = contorno('digital', a, b, 3.6); s.holes.push(new T.Path(h.getPoints(16))); add(extr(s, 1.6, .5, 3.4), mc);
      const w = (a - 3.4) * 2, al = (b - 3.4) * 2; add(planarUV(new T.ShapeGeometry(contorno('digital', a, b, 3.4), 16), w, al), new T.MeshStandardMaterial({ map: texDigital(r), roughness: .5 }), { p: [0, 0, 3.75], sombra: false });
      vidro(new T.ShapeGeometry(contorno('digital', a, b, 3.5), 16), 4.6);
    } else {
      let dl, da, zD = 3.15;
      if (quad) {
        const m = (r.forma === 'retangular' ? 2 : r.forma === 'recortado' ? 2.6 : 1.9) + ({ medio: 1, largo: 2.6 }[r.aro] || 0), s = contorno(r.forma, a, b, .5), h = contorno(r.forma, a, b, m + .6); s.holes.push(new T.Path(h.getPoints(16))); zD = 3.7; add(extr(s, 2, .55, 3.2), mc); dl = (a - m) * 2; da = (b - m) * 2;
        add(planarUV(new T.ShapeGeometry(contorno(r.forma, a, b, m), 16), dl, da), matMostrador(r, dl, da), { p: [0, 0, zD], sombra: false }); vidro(new T.ShapeGeometry(contorno(r.forma, a, b, m + .4), 16), 5);
      } else {
        dl = da = 31.6; const re = r.forma === 'redondo' || r.forma === 'octogonal' ? R - .15 : R - .9;
        if (ins) {
          const gg = new T.LatheGeometry([[16.4, 3], [re, 3], [re, 4.7], [re - .7, 5.25], [re - .75, 5.05], [16.3, 5.7], [15.9, 5.5], [15.75, 3.1]].map(p => new T.Vector2(...p)), 240); gg.rotateX(PI / 2);
          if (r.bisel !== 'taquimetro') { const p = gg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), q = Math.hypot(x, y); if (q > re - .1) { const f = 1 - .016 * (Math.sin(Math.atan2(y, x) * 60) > 0 ? 1 : 0); p.setX(i, x * f); p.setY(i, y * f); } } }
          add(vinco(gg, .35), mc);
          const an = new T.LatheGeometry([[re - .85, 5.1], [16.45, 5.75]].map(p => new T.Vector2(...p)), 160); an.rotateX(PI / 2); const D = 2 * (re - .85); add(planarUV(an, D * 1.02, D * 1.02), new T.MeshPhysicalMaterial({ map: texBisel(r), roughness: .3, clearcoat: .7, clearcoatRoughness: .1, side: T.DoubleSide }), { sombra: false, p: [0, 0, .03] });
        } else if (r.forma === 'octogonal') {
          const s8 = contorno('octogonal', R - .3, R - .3), h8 = new T.Path(); h8.absarc(0, 0, 16.3, 0, 2 * PI, true); s8.holes.push(h8); add(extr(s8, 2.5, .6, 2.7, 1), me); const pa = new T.LatheGeometry([[16.9, 5.1], [16.5, 5.6], [16, 5.5], [15.75, 3.1]].map(p => new T.Vector2(...p)), 128); pa.rotateX(PI / 2); add(vinco(pa, .4), mc);
        } else {
          const gg = new T.LatheGeometry([[16, 2.8], [re - .3, 2.8], [re - .15, 3.5], [re - (re - 16) * .45, 5], [16.5, 5.75], [16, 5.6], [15.75, 3.1]].map(p => new T.Vector2(...p)), r.bisel === 'canelado' ? 480 : 128); gg.rotateX(PI / 2);
          if (r.bisel === 'canelado') { const p = gg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), q = Math.hypot(x, y), z = p.getZ(i); if (q > 16.5 && z > 3.4) p.setZ(i, z - .5 * Math.abs(Math.sin(Math.atan2(y, x) * 60))); } }
          add(vinco(gg, r.bisel === 'canelado' ? .2 : .4), mc);
        }
        add(new T.CircleGeometry(15.85, 128), matMostrador(r, 31.7, 31.7), { p: [0, 0, zD], sombra: false }); vidro(new T.CircleGeometry(16, 96), 5.6);
      }
      if (r.visor === 'smart' || med.fiel) { K.add(pulseira(r, enc, larg)); return G; }
      // marcadores aplicados
      const lume = new T.MeshStandardMaterial({ color: '#f1f4e6', roughness: .7, emissive: '#cfe3c4', emissiveIntensity: .12 });
      if (r.corLume) { lume.color.set(r.corLume); lume.emissiveIntensity = 0; }
      const mpol = metal(r.corPonteiros === 'ouro' ? 'ouro' : r.corPonteiros === 'rosa' ? 'rosa' : 'aco'), ci = r.corIndices, mi = !ci ? mpol : ci === 'ouro' || ci === 'rosa' || ci === 'aco' ? metal(ci) : fosco(ci, .5), pr = nsub(r);
      const pula = h => (pr === 3 && [3, 6, 9].includes(h)) || (pr === 33 && [0, 6, 9].includes(h)) || (pr === 2 && [3, 9].includes(h)) || (pr === 1 && h === 6) || (String(r.data).startsWith('3') && h === 3) || ((String(r.data) === '6' || r.visor === 'baixo' || r.lua === 'sim') && h === 6);
      const caixa3 = (w, l, h, rr, md, ml) => { const u = h / 6 * PI, x = Math.sin(u), y = Math.cos(u), k = quad ? Math.min((dl / 2 - l / 2 - 1.2) / Math.abs(x || 1e-6), (da / 2 - l / 2 - 1.2) / Math.abs(y || 1e-6)) : rr; const g = new T.Group(); const A = new T.Mesh(new T.RoundedBoxGeometry(w, l, .8, 2, .16), md); A.castShadow = true; g.add(A); if (ml) { const B = new T.Mesh(new T.PlaneGeometry(w * .56, l * .82), ml); B.position.z = .41; g.add(B); } g.position.set(x * k, y * k, zD + .35); g.rotation.z = r.indices === 'blocos' ? (h % 6 === 0 ? 0 : PI / 2) : -u; K.add(g); };
      const triang = () => { const s = new T.Shape(); s.moveTo(-2, 1.7); s.lineTo(2, 1.7); s.lineTo(0, -1.9); const m = add(extr(s, .7, .15, 0, 1), mi, { p: [0, 11.8, zD] }); const q = new T.Shape(); q.moveTo(-1.4, 1.35); q.lineTo(1.4, 1.35); q.lineTo(0, -1.2); const n = new T.Mesh(new T.ShapeGeometry(q), lume); n.position.z = .72; m.add(n); };
      if (r.indices === 'bastao' || r.indices === 'fino' || r.indices === '369' || r.indices === '1212') for (let h = 0; h < 12; h++) { if (pula(h) || (r.indices === '369' && [3, 6, 9].includes(h)) || (r.indices === '1212' && h % 6 === 0)) continue; if (r.indices === '369' && !h) { triang(); continue; } const f = r.indices === 'fino'; if (!h && r.indices !== '369') { caixa3(f ? .55 : 1.1, 4.4, -.13 * (f ? .7 : 1), 11.8, mi, f ? 0 : lume); caixa3(f ? .55 : 1.1, 4.4, .13 * (f ? .7 : 1), 11.8, mi, f ? 0 : lume); } else caixa3(f ? .6 : 1.25, 4.2, h, 11.9, mi, f ? 0 : lume); }
      if (r.indices === 'blocos') for (let h = 0; h < 12; h++) if (!pula(h)) caixa3(1.35, 3, h, 12.2, mi, 0);
      if (r.indices === 'pontos') for (let h = 0; h < 12; h++) { if (pula(h)) continue; if (!h) triang(); else if (h % 3 === 0) caixa3(1.9, 4, h, 11.7, mi, lume); else { const u = h / 6 * PI, x = Math.sin(u) * 12.2, y = Math.cos(u) * 12.2, c1 = new T.CylinderGeometry(1.45, 1.5, .7, 32); c1.rotateX(PI / 2); add(c1, mi, { p: [x, y, zD + .3] }); const c2 = new T.Mesh(new T.CircleGeometry(1.15, 32), lume); c2.position.set(x, y, zD + .67); K.add(c2); } }
      // ponteiros
      const CP = { metal: mpol, azul: new T.MeshStandardMaterial({ color: '#2a55d8', metalness: .55, roughness: .28 }), preto: fosco('#15161a', .4), branco: fosco('#f4f4f0', .5), ouro: metal('ouro'), rosa: metal('rosa') }, mp = CP[r.corPonteiros] || mi;
      const curto = r.forma === 'retangular' ? .72 : 1, ln = r.indices === 'romanos' || r.ponteiros === 'dauphine' || r.ponteiros === 'folha' ? null : lume;
      V.h = ponteiro(r.ponteiros, 8.2 * curto, 1.7, mp, ln, zD + .75); V.m = ponteiro(r.ponteiros, 12.6 * curto, 1.35, mp, ln, zD + 1.15); K.add(V.h, V.m);
      if (r.gmt || r.bisel === 'gmt') { const g = new T.Group(), mg = fosco(r.corGmt, .4), s = new T.Shape(); s.moveTo(-.2, -2); s.lineTo(.2, -2); s.lineTo(.2, 10.4); s.lineTo(1.1, 10.4); s.lineTo(0, 12.8); s.lineTo(-1.1, 10.4); s.lineTo(-.2, 10.4); const m = new T.Mesh(new T.ExtrudeGeometry(s, { depth: .12, bevelEnabled: false }), mg); m.castShadow = true; g.add(m); g.position.z = zD + .55; V.g = g; K.add(g); }
      if (r.corSegundos !== 'nenhum') { const ms = r.corSegundos ? fosco(r.corSegundos, .35) : mp; const g = new T.Group(), sub1 = pr === 1, L = sub1 ? 3.6 : 13.4; const q = new T.Mesh(new T.BoxGeometry(.26, L * 1.3, .14), ms); q.position.y = L * .35; q.castShadow = true; g.add(q); const o = new T.Mesh(new T.CylinderGeometry(sub1 ? .5 : .8, sub1 ? .5 : .8, .4, 24), ms); o.rotation.x = PI / 2; g.add(o); if (r.ponteiros === 'losango' && !sub1) for (const [t, m, z] of [[1.7, ms, .02], [1.1, lume, .12]]) { const d = new T.Mesh(new T.BoxGeometry(t, t, .14), m); d.rotation.z = PI / 4; d.position.set(0, L * .66, z); g.add(d); } g.position.set(0, sub1 ? -.45 * 15.8 : 0, zD + (sub1 ? .35 : 1.6)); V.s = g; K.add(g); }
      if (pr >= 2) for (const [x, y] of subs(pr)) { const g = new T.Mesh(new T.BoxGeometry(.4, 4.4, .12), mp); g.geometry.translate(0, 1.1, 0); g.position.set(x * 15.8, y * 15.8, zD + .3); g.rotation.z = -x * 3 - y; K.add(g); }
    }
    if (r.casa) window.RelogioCTT.vestir({ K, V, zD: 3.15, metal, r });
    K.add(pulseira(r, enc, larg)); horas(G, 10, 9, 36); if (med.generico) V.h = V.m = null; /* parados em 10h09, para nunca cobrir o nome */ return G;

    function vidro(geo, z) { const m = new T.Mesh(geo, new T.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: .07, roughness: .02, metalness: 0, envMapIntensity: 1.6, depthWrite: false })); m.position.z = z; m.renderOrder = 5; K.add(m); }
    function matFoto() { const x = new T.CanvasTexture(med.fiel.imagem); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 8; const m = new T.MeshPhysicalMaterial({ map: x, color: '#d2d2d2', roughness: .5, metalness: 0, clearcoat: .25, clearcoatRoughness: .2 }); return m; }
    function matMostrador(r, w, h) { if (med.fiel) return matFoto(); if (med.generico) return new T.MeshStandardMaterial({ map: texGenerico(med.generico), metalness: .12, roughness: .46 }); if (r.casa) return window.RelogioCTT.mostrador(r); return new T.MeshStandardMaterial({ map: texMostrador(r, w, h), metalness: r.textura === 'raiado' || r.textura === 'fume' ? .35 : .05, roughness: r.textura === 'raiado' ? .36 : .5 }); }
  }
  function horas(G, h, m, s) { const V = G.userData; if (V.h) V.h.rotation.z = -(h % 12 + m / 60) / 6 * PI; if (V.m) V.m.rotation.z = -(m + s / 60) / 30 * PI; if (V.s) V.s.rotation.z = -s / 30 * PI; if (V.g) V.g.rotation.z = -((h + 14) % 24 + m / 60) / 12 * PI; }
  function soltar(G) { G.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); if (o.material.bumpMap) o.material.bumpMap.dispose(); o.material.dispose(); } if (o.isInstancedMesh) o.dispose(); }); }

  /* ---------- estúdio ---------- */
  function estudio(canvas, sombras = 1024) {
    const R = new T.WebGLRenderer({ canvas, alpha: true, antialias: true }); R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.08; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.setClearColor(0, 0);
    const C = new T.Scene(), A = new T.Scene(); A.background = new T.Color('#4c4f57');
    const painel = (w, h, x, y, z, f, c = '#ffffff') => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(f), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); A.add(m); };
    painel(9, 5, -5, 7, 6, 6); painel(3, 10, 9, 1, 4, 4.5); painel(3, 9, -10, -1, 1, 2.6); painel(10, 3, 0, -8, 5, 1.3); painel(8, 8, 0, 3, -9, 1.2); painel(2, 12, 3.5, 0, 10, .1, '#101114');
    const P = new T.PMREMGenerator(R); C.environment = P.fromScene(A, .025).texture; P.dispose();
    const L = new T.DirectionalLight('#fff6ec', 2.1); L.position.set(-26, 40, 66); L.castShadow = true; L.shadow.mapSize.set(sombras, sombras); Object.assign(L.shadow.camera, { left: -32, right: 32, top: 34, bottom: -34, near: 10, far: 150 }); L.shadow.bias = -.0006; L.shadow.normalBias = .06; L.shadow.radius = 3; C.add(L);
    const cam = new T.PerspectiveCamera(20, 1, 10, 600), eixo = new T.Group(); C.add(eixo);
    return { R, C, cam, eixo };
  }
  const POSE = [.30, -.46], CAIXA = [.1, 0];
  function enquadrar(E, w, h, dist) { E.cam.aspect = w / h; E.cam.position.set(0, 0, dist * Math.max(1, .98 / (w / h))); E.cam.lookAt(0, 0, -6); E.cam.updateProjectionMatrix(); }

  /* capas: um só estúdio para todas, copiado para cada cartão */
  let E1, falhou = false; const cache = new Map(), fila = []; let rodando = false, vivo = null;
  const W0 = 520, H0 = 580;
  function est1() { if (!E1 && !falhou) try { E1 = estudio(document.createElement('canvas')); E1.R.setSize(W0, H0, false); enquadrar(E1, W0, H0, 178); } catch (e) { falhou = true; } return E1; }
  function foto(G, esc, rx, ry) { const E = E1; E.eixo.clear(); E.eixo.add(G); E.eixo.scale.setScalar(esc); E.eixo.rotation.set(rx, ry, 0); G.position.z = 8; E.R.render(E.C, E.cam); return E.R.domElement; }
  const escala = m => { const d = +m.diametro || 40; return Math.max(.86, Math.min(1.07, .5 + d / 80)); };
  function pinta(cv, fonte) { if (cv.width !== W0) { cv.width = W0; cv.height = H0; } const g = cv.getContext('2d'); g.clearRect(0, 0, W0, H0); g.drawImage(fonte, 0, 0); cv.classList.add('pronto'); }
  /* modelo que ainda não tem 3D próprio: usa o relógio genérico. O dele nasce da primeira foto. */
  const semFoto = m => !!m?.render?.espera && !m.fiel;
  /* o mesmo mostrador em 2D, só para navegador sem suporte a 3D */
  function emBranco(m) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), x = W0 / 2, y = H0 / 2, r = 176, f = (m.render || {}).forma, q = ['retangular', 'quadrado', 'digital', 'recortado', 'tonneau'].includes(f), w = r * (f === 'retangular' ? .8 : 1), h = r * (f === 'retangular' ? 1.12 : f === 'digital' ? .92 : 1); c.width = W0; c.height = H0;
    const borda = d => { g.beginPath(); if (q) g.roundRect(x - w + d, y - h + d, 2 * (w - d), 2 * (h - d), 34 - d * .6); else g.arc(x, y, r - d, 0, 7); }, ouro = '#c9a25c';
    const gr = g.createRadialGradient(x, y - 60, 20, x, y, r * 1.25); gr.addColorStop(0, '#2b2620'); gr.addColorStop(1, '#14120f'); g.fillStyle = gr; borda(0); g.fill(); g.strokeStyle = ouro; g.lineWidth = 5; g.stroke(); g.lineWidth = 1.4; g.globalAlpha = .55; borda(13); g.stroke(); g.globalAlpha = 1;
    if (!q) for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, k = i % 3 ? 16 : 28; g.lineWidth = i % 3 ? 2 : 4; g.beginPath(); g.moveTo(x + Math.sin(a) * (r - 22), y - Math.cos(a) * (r - 22)); g.lineTo(x + Math.sin(a) * (r - 22 - k), y - Math.cos(a) * (r - 22 - k)); g.stroke(); }
    g.textAlign = 'center'; g.fillStyle = '#ecd9ae'; const cabe = (t, tam, max, fam) => { do { g.font = `${tam}px ${fam}`; tam -= 2; } while (g.measureText(t).width > max && tam > 13); }, largo = 2 * w - (q ? 56 : 104);
    const L = String(m.marca || '').split(' '), meio = L.join(' ').length > 13 && L.length > 1 ? Math.ceil(L.length / 2) : L.length, ls = [L.slice(0, meio).join(' '), L.slice(meio).join(' ')].filter(Boolean); let yy = y - (ls.length > 1 ? 22 : 0);
    for (const t of ls) { cabe(t, 40, largo, 'Marcellus, Georgia, serif'); g.fillText(t, x, yy); yy += 42; } g.fillStyle = '#b9ad98'; cabe(m.referencia || '', 24, largo, '"Hanken Grotesk", sans-serif'); g.fillText(m.referencia || '', x, yy + 4); return c;
  }
  function capa(cv, modelo, pose = 0) { cv._p = pose; const ch = semFoto(modelo) ? JSON.stringify(['generico', modelo.marca, modelo.referencia, pose]) + escala(modelo) : JSON.stringify([modelo.render, modelo.lug, modelo.lugalug, modelo.espessura, modelo.altura, modelo.fiel?.chave, pose]) + escala(modelo); cv._m = modelo; cv._ch = ch; if (cache.has(ch)) return pinta(cv, cache.get(ch)); fila.push([cv, modelo, ch]); if (!rodando) { rodando = true; setTimeout(passo, 0); } }
  function passo() {
    const it = fila.shift(); if (!it) { rodando = false; return; }
    const [cv, m, ch] = it; if (cv.isConnected && cv._ch === ch) { if (!est1()) { if (semFoto(m)) pinta(cv, emBranco(m)); else cv.closest('.placa')?.classList.add('sem3d'); } else { if (!cache.has(ch)) { const G = montar(m.render, m), c = document.createElement('canvas'); c.width = W0; c.height = H0; c.getContext('2d').drawImage(foto(G, escala(m) * (cv._p ? 1.04 : 1), ...(cv._p ? CAIXA : POSE)), 0, 0); soltar(G); cache.set(ch, c); if (cache.size > 160) cache.delete(cache.keys().next().value); } pinta(cv, cache.get(ch)); } }
    setTimeout(passo, 4);
  }
  /* a capa gira conforme o ponteiro do mouse passa por cima */
  function girar(cv, fx, fy) { if (!est1() || !cv._m) return; if (!vivo || vivo.cv !== cv) { if (vivo) soltar(vivo.G); vivo = { cv, G: montar(cv._m.render, cv._m) }; } pinta(cv, foto(vivo.G, escala(cv._m), .3 + (fy - .5) * .7, (fx - .5) * 1.7)); }
  function repousar(cv) { if (vivo && vivo.cv === cv) { soltar(vivo.G); vivo = null; } if (cache.has(cv._ch)) pinta(cv, cache.get(cv._ch)); }

  /* poses do guia de fotos */
  const POSES = { frente: [0, 0], tres: [.34, -.78], perfil: [0, -PI / 2], fundo: [0, PI] };
  function poses(modelo, lista) { if (!est1()) return; setTimeout(() => { const G = montar({ ...modelo.render, aberta: true }, modelo); horas(G, 10, 9, 0); for (const [cv, k] of lista) if (cv.isConnected) pinta(cv, foto(G, .66, ...POSES[k])); soltar(G); }, 0); }

  /* diagrama: o relógio no centro e uma câmera para cada ângulo */
  function diagrama(caixa, modelo, itens, aoTocar) {
    const cv = document.createElement('canvas'); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Diagrama em 3D: posição da câmera em volta do relógio'); caixa.replaceChildren(cv);
    const POS = { frente: [0, 0], tres: [45, 22], perfil: [90, 0], fundo: [180, 0] }, D = 74, bt = {}; for (const [k, t] of itens) { const b = document.createElement('button'); b.type = 'button'; b.className = 'cam3'; b.textContent = t; b.onclick = () => aoTocar(k); caixa.append(b); bt[k] = b; }
    let E; try { E = estudio(cv, 1024); } catch (e) { caixa.classList.add('semgl'); return { ativo(k) { for (const q in bt) bt[q].setAttribute('aria-pressed', q === k); }, trocar() { }, fim() { } }; }
    let G, on = true, suj = true, vis = true, ry = .62, rx = .46, pega = null, at = itens[0][0]; const M = new T.Group(); E.eixo.add(M);
    const trocar = m => { if (G) { M.remove(G); soltar(G); } G = montar(m.render, m); horas(G, 10, 9, 0); G.scale.setScalar(.82); M.add(G); suj = true; }; trocar(modelo);
    const linha = new T.MeshBasicMaterial({ color: '#b97a1c' }), so = itens.length === 1; { const an = new T.Mesh(new T.TorusGeometry(D, .22, 8, 160, so ? PI / 2 : 2 * PI), linha); an.rotation.x = PI / 2; if (so) an.rotation.z = PI / 4; M.add(an); for (let g = 0; g < 360; g += 45) { if (so && g !== 0 && g !== 45 && g !== 315) continue; const m = new T.Mesh(new T.SphereGeometry(.8, 12, 12), linha), a = g / 180 * PI; m.position.set(Math.sin(a) * D, 0, Math.cos(a) * D); M.add(m); } }
    const cams = {}; for (const [k] of itens) { const [az, el] = POS[k].map(x => x / 180 * PI), c = new T.Group(), corpo = new T.MeshStandardMaterial({ roughness: .5, metalness: .1 }), peca = (g, p, m = corpo) => { const q = new T.Mesh(g, m); q.position.set(...p); q.castShadow = true; c.add(q); };
      peca(new T.RoundedBoxGeometry(15, 10, 6, 3, 1.4), [0, 0, 0]); peca(new T.RoundedBoxGeometry(5.4, 2.6, 4.4, 2, .6), [0, 5.8, 0]); peca(new T.CylinderGeometry(3.7, 3.9, 5, 32).rotateX(PI / 2), [0, 0, 5]); peca(new T.CircleGeometry(2.8, 32), [0, 0, 7.53], new T.MeshStandardMaterial({ color: '#0a1d25', roughness: .15, metalness: .4 }));
      const h = D - 7, cone = new T.Mesh(new T.ConeGeometry(23, h - 6, 4, 1, true).rotateY(PI / 4).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: '#ffc45e', transparent: true, opacity: .13, side: T.DoubleSide, depthWrite: false })); cone.position.z = 7.5 + (h - 6) / 2; c.add(cone);
      c.position.set(Math.sin(az) * Math.cos(el) * D, Math.sin(el) * D, Math.cos(az) * Math.cos(el) * D); c.lookAt(0, 0, 0); M.add(c); cams[k] = { c, corpo, cone, ponto: c.position.clone().multiplyScalar(1.02).add(new T.Vector3(0, k === 'tres' || k === 'fundo' ? 14 : -13, 0)) }; }
    const ativo = k => { at = k; for (const q in cams) { cams[q].corpo.color.set(q === k ? '#e3a03a' : '#8b8472'); cams[q].cone.visible = q === k; bt[q].setAttribute('aria-pressed', q === k); } suj = true; }; ativo(at);
    const med = () => { const w = caixa.clientWidth, h = caixa.clientHeight; if (!w || !h) return; E.R.setPixelRatio(Math.min(2, devicePixelRatio)); E.R.setSize(w, h, false); E.cam.aspect = w / h; E.cam.position.set(0, 0, 405 * Math.max(1, 1.3 / (w / h))); E.cam.lookAt(0, 0, 0); E.cam.far = 1500; E.cam.updateProjectionMatrix(); suj = true; }; const ro = new ResizeObserver(med); ro.observe(caixa); med(); const io = new IntersectionObserver(e => { vis = e[0].isIntersecting; suj = true; }); io.observe(caixa);
    cv.addEventListener('pointerdown', e => { pega = [e.clientX, ry]; cv.setPointerCapture(e.pointerId); }); cv.addEventListener('pointermove', e => { if (pega) { ry = pega[1] + (e.clientX - pega[0]) / 150; suj = true; } }); const larga = () => { pega = null; }; cv.addEventListener('pointerup', larga); cv.addEventListener('pointercancel', larga);
    const v = new T.Vector3(); (function q() { if (!on) return; requestAnimationFrame(q); if (!vis || !suj || document.hidden) return; suj = false; E.eixo.rotation.set(rx, ry, 0); E.R.render(E.C, E.cam); const w = caixa.clientWidth, h = caixa.clientHeight; for (const k in cams) { v.copy(cams[k].ponto).applyEuler(E.eixo.rotation).project(E.cam); const b = bt[k], m = b.offsetWidth / 2 + 4; b.style.left = Math.max(m, Math.min(w - m, (v.x + 1) / 2 * w)) + 'px'; b.style.top = Math.max(20, Math.min(h - 20, (1 - v.y) / 2 * h)) + 'px'; } })();
    return { ativo, trocar, fim() { on = false; ro.disconnect(); io.disconnect(); soltar(M); E.R.dispose(); E.R.forceContextLoss(); } };
  }

  /* palco: relógio grande, vivo, com a hora certa, que se gira arrastando */
  function palco(caixa, modelo, op = {}) {
    const cv = document.createElement('canvas'); cv.tabIndex = 0; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', (semFoto(modelo) ? 'Relógio genérico em 3D' : 'Relógio em 3D') + '. Arraste ou use as setas para girar.'); caixa.replaceChildren(cv);
    let E; try { E = estudio(cv, 2048); } catch (e) { if (semFoto(modelo)) { const c = emBranco(modelo); c.className = 'branco'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Mostrador com o nome do modelo'); caixa.replaceChildren(c); return { trocar() { }, zoom() { }, pose() { }, frente() { }, fim() { } }; } caixa.innerHTML = '<p class="aviso3d">Este navegador está sem suporte a 3D (WebGL).</p>'; return { trocar() { }, fim() { } }; }
    let G, rx = op.rx ?? .26, ry = op.ry ?? -.5, ax = rx, ay = ry, zoom = 1, on = true, vis = true, ult = -1, suj = true; const calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const trocar = m => { if (G) { E.eixo.remove(G); soltar(G); } G = montar(m.render, m); G.position.z = 8; E.eixo.add(G); E.eixo.scale.setScalar((op.fixo ? 1 : escala(m)) * (op.k || 1)); suj = true; ult = -1; }; trocar(modelo);
    const med = () => { const w = caixa.clientWidth, h = caixa.clientHeight; if (!w || !h) return; E.R.setPixelRatio(Math.min(2, devicePixelRatio)); E.R.setSize(w, h, false); enquadrar(E, w, h, (op.dist || 200) / zoom); suj = true; }; const ro = new ResizeObserver(med); ro.observe(caixa); med();
    const io = new IntersectionObserver(e => { vis = e[0].isIntersecting; }); io.observe(caixa);
    let pega = null; cv.addEventListener('pointerdown', e => { pega = [e.clientX, e.clientY, ax, ay]; cv.setPointerCapture(e.pointerId); }); cv.addEventListener('pointermove', e => { if (!pega) return; ay = pega[3] + (e.clientX - pega[0]) / 130; ax = Math.max(-1.3, Math.min(1.3, pega[2] + (e.clientY - pega[1]) / 160)); }); const larga = () => { pega = null; }; cv.addEventListener('pointerup', larga); cv.addEventListener('pointercancel', larga);
    cv.addEventListener('keydown', e => { const k = { ArrowLeft: [0, -.2], ArrowRight: [0, .2], ArrowUp: [-.15, 0], ArrowDown: [.15, 0] }[e.key]; if (k) { ax += k[0]; ay += k[1]; e.preventDefault(); } });
    if (op.zoom) cv.addEventListener('wheel', e => { if (!e.ctrlKey && !op.zoom) return; e.preventDefault(); zoom = Math.max(.8, Math.min(2.6, zoom * Math.exp(-e.deltaY / 700))); med(); }, { passive: false });
    (function q() { if (!on) return; requestAnimationFrame(q); if (!vis || document.hidden) return; const d = new Date(), s = d.getSeconds(), k = calmo ? 1 : .14; const dx = ax - rx, dy = ay - ry; if (Math.abs(dx) + Math.abs(dy) > .0005) { rx += dx * k; ry += dy * k; suj = true; } if (s !== ult) { ult = s; horas(G, d.getHours(), d.getMinutes(), s); if (G.userData.casa) G.userData.casa(d); suj = true; } if (suj) { E.eixo.rotation.set(rx, ry, 0); E.R.render(E.C, E.cam); suj = false; } })();
    return { trocar, zoom(f) { zoom = Math.max(.8, Math.min(2.6, zoom * f)); med(); }, pose(x, y) { ax = x; ay = y + Math.round(ry / (2 * PI)) * 2 * PI; }, frente() { ax = 0; ay = Math.round(ry / (2 * PI)) * 2 * PI; }, fim() { on = false; ro.disconnect(); io.disconnect(); soltar(G); E.R.dispose(); E.R.forceContextLoss(); } };
  }
  window.Relogio3D = { semFoto, poses, diagrama, capa, girar, repousar, palco, PADRAO, limpar() { cache.clear(); } };
})();
