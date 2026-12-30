/* Pulseiras da Confraria do Tempo: catálogo e pintura das texturas em canvas, sem imagens externas.
   O mesmo pintor serve ao simulador sobre foto e aos relógios em 3D. */
(function () {
  'use strict';
  const PI = Math.PI;
  const FAMILIAS = { couro: 'Couro', tecido: 'Tecido', borracha: 'Borracha', metal: 'Metal' };
  const TIPOS = {
    couro: { nome: 'Couro liso', f: 'couro' }, croco: { nome: 'Relevo crocodilo', f: 'couro' }, vintage: { nome: 'Couro envelhecido', f: 'couro' }, camurca: { nome: 'Camurça', f: 'couro' }, rally: { nome: 'Perfurada rally', f: 'couro' },
    nato: { nome: 'Nylon passante', f: 'tecido' }, lona: { nome: 'Lona', f: 'tecido' }, perlon: { nome: 'Trançada', f: 'tecido' },
    borracha: { nome: 'Borracha lisa', f: 'borracha' }, tropic: { nome: 'Tropical perfurada', f: 'borracha' }, ranhurada: { nome: 'Borracha ranhurada', f: 'borracha' },
    tres: { nome: 'Três elos', f: 'metal' }, cinco: { nome: 'Cinco elos', f: 'metal' }, redondos: { nome: 'Elos arredondados', f: 'metal' }, arroz: { nome: 'Grãos de arroz', f: 'metal' }, h: { nome: 'Elos em H', f: 'metal' }, inteiro: { nome: 'Elos inteiros', f: 'metal' }, milanesa: { nome: 'Malha milanesa', f: 'metal' }
  };
  const CORES = {
    couro: { Preto: '#1b1a1c', Café: '#3b2418', Chocolate: '#5b3420', Conhaque: '#8c4a22', Caramelo: '#b06c33', Mel: '#c99452', Areia: '#c8b08a', Vinho: '#5a1720', Vermelho: '#a5182b', Marinho: '#1c2a4c', 'Azul-petróleo': '#1c4a55', 'Verde-garrafa': '#1e3b2c', Oliva: '#55573a', Cinza: '#6d6e70', Branco: '#e9e5dc' },
    tecido: { Preto: '#1c1d20', Cinza: '#6f7276', Marinho: '#1d2b4d', Oliva: '#51563b', Cáqui: '#8f7f62', Areia: '#c4b390', Vinho: '#6a1a2b', Vermelho: '#b3212c', Laranja: '#cf6a26', Turquesa: '#4fa3ad', Verde: '#2a5a41', Creme: '#e4dcc6' },
    borracha: { Preto: '#1a1b1e', Cinza: '#707378', Marinho: '#1b2b50', 'Azul vivo': '#1f5fb4', Turquesa: '#3aa0a6', Verde: '#23543c', Oliva: '#535a3f', Laranja: '#db6420', Vermelho: '#b81f2a', Amarelo: '#dcb12c', Branco: '#ecebe6', Areia: '#c6b48f' }
  };
  const METAIS = { aco: { nome: 'Aço', c: ['#c9cdd1', '#ffffff', '#6d7278'] }, titanio: { nome: 'Titânio', c: ['#9fa0a0', '#cfcfcd', '#5a5b5c'] }, dourado: { nome: 'Dourado', c: ['#d6aa55', '#fff0bd', '#7a5518'] }, rose: { nome: 'Rosé', c: ['#d79c80', '#ffe3d3', '#80503c'] }, preto: { nome: 'Preto', c: ['#33353a', '#74777d', '#111214'] }, bicolor: { nome: 'Aço e dourado', c: ['#c9cdd1', '#ffffff', '#6d7278'] } };
  const ACAB = { couro: { fosco: 'Fosco', brilho: 'Brilhante' }, metal: { misto: 'Misto', escovado: 'Escovado', polido: 'Polido' } };
  const COSTURAS = { reta: 'Nas bordas', curta: 'Só junto às asas', dupla: 'Dupla', nenhuma: 'Sem costura' };
  const LISTRAS = { nenhuma: 'Lisa', central: 'Listra central', dupla: 'Duas listras', larga: 'Faixa larga' };

  const sorte = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const lum = h => { const [r, g, b] = rgb(h); return (.3 * r + .59 * g + .11 * b) / 255; };

  /* W = largura da pulseira; H = comprimento, a partir da caixa. 1 mm = W / 20 */
  function pintar(g, W, H, s, op = {}) {
    const u = W / 20, al = sorte(97), t = s.tipo, f = (TIPOS[t] || TIPOS.couro).f, cor = s.cor || '#3b2418';
    const claro = lum(cor) > .45, luzes = claro ? .34 : .2;
    if (f === 'metal') return metal(g, W, H, u, s, al);
    g.fillStyle = cor; g.fillRect(0, 0, W, H);
    const pinta = (n, tam, a, b = a) => { for (let i = 0; i < n * H / W; i++) { g.fillStyle = al() > .5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${b})`; const q = u * tam * (.4 + al()); g.beginPath(); g.ellipse(al() * W, al() * H, q, q * (.4 + al() * .5), al() * 3, 0, 7); g.fill(); } };
    if (t === 'couro' || t === 'rally') pinta(1500, .2, .045, .07);
    if (t === 'vintage') { pinta(60, 2.4, .035, .05); pinta(1300, .18, .07, .09); for (let i = 0; i < 16 * H / W; i++) { g.strokeStyle = `rgba(255,235,205,${.05 + al() * .1})`; g.lineWidth = u * .09; const x = al() * W, y = al() * H; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (al() - .5) * u * 5, y + u * 2, x + (al() - .5) * u * 8, y + al() * u * 5); g.stroke(); } }
    if (t === 'camurca') { for (let i = 0; i < 5200 * H / W; i++) { g.strokeStyle = al() > .5 ? 'rgba(255,255,255,.075)' : 'rgba(0,0,0,.085)'; g.lineWidth = u * .07; const x = al() * W, y = al() * H, a = al() * 6.3, q = u * .35; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); g.stroke(); } pinta(26, 3.4, .03); }
    if (t === 'croco') {
      const esc = (x, y, w, h, r) => { g.fillStyle = mix(cor, '#000000', .5); g.fillRect(x - 1, y - 1, w + 2, h + 2); const q = g.createRadialGradient(x + w * .42, y + h * .35, 0, x + w / 2, y + h / 2, Math.max(w, h) * .72); q.addColorStop(0, mix(cor, '#ffffff', claro ? .3 : .17)); q.addColorStop(.6, cor); q.addColorStop(1, mix(cor, '#000000', .42)); g.fillStyle = q; g.beginPath(); g.roundRect(x + u * .09, y + u * .09, w - u * .18, h - u * .18, r); g.fill(); };
      for (let y = 0, i = 0; y < H; i++) { const h = u * (2.9 + (i % 3) * .3), n = 2, m = W * .27, w = (W - 2 * m) / n; for (let k = 0; k < n; k++) esc(m + k * w, y, w, h, u * .55); for (const l of [0, 1]) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) esc((l ? W - m : 0) + k * m / 2, y + j * h / 2, m / 2, h / 2, u * .62); y += h; }
    }
    if (t === 'nato' || t === 'lona' || t === 'perlon') {
      const c2 = s.cor2 || '#c8b991', l = s.listra || 'nenhuma'; g.fillStyle = c2; if (l === 'central') g.fillRect(W * .41, 0, W * .18, H); if (l === 'dupla') { g.fillRect(W * .2, 0, W * .15, H); g.fillRect(W * .65, 0, W * .15, H); } if (l === 'larga') g.fillRect(W * .27, 0, W * .46, H);
      if (t === 'nato') { const p = u * .52; for (let y = 0; y < H; y += p) { g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(0, y, W, p * .32); g.fillStyle = `rgba(255,255,255,${luzes * .4})`; g.fillRect(0, y + p * .5, W, p * .22); } for (let x = 0; x < W; x += u * .42) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x, 0, u * .11, H); } }
      if (t === 'lona') { const p = u * .72; for (let y = 0, j = 0; y < H; y += p, j++) for (let x = 0, i = 0; x < W; x += p, i++) { const c = (i + j) % 2; g.fillStyle = c ? `rgba(255,255,255,${.04 + al() * luzes * .55})` : `rgba(0,0,0,${.1 + al() * .16})`; g.fillRect(x, y, p * .92, p * .92); } }
      if (t === 'perlon') { const p = u * 1.05; g.lineWidth = p * .34; g.lineCap = 'round'; for (let y = -p, j = 0; y < H + p; y += p * .62, j++) for (let x = -p, i = 0; x < W + p; x += p, i++) { const d = i % 2 ? 1 : -1; for (const [o, c] of [[p * .13, 'rgba(0,0,0,.42)'], [0, `rgba(255,255,255,${luzes * .62})`]]) { g.strokeStyle = c; g.beginPath(); g.moveTo(x, y + o); g.lineTo(x + p * .8, y + d * p * .5 + o); g.stroke(); } } }
    }
    if (f === 'borracha') { pinta(500, .1, .02); const furo = (x, y, a, b) => { g.fillStyle = `rgba(255,255,255,${luzes * .9})`; g.beginPath(); g.ellipse(x, y + u * .13, a, b, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,.72)'; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };
      if (t === 'tropic') { const x0 = W * .2, x1 = W * .8; for (let y = 0; y < H; y += u * 1.1) for (let x = x0, i = 0; x <= x1; x += u * 1.1, i++) { g.fillStyle = 'rgba(0,0,0,.24)'; g.fillRect(x, y, u * .5, u * .5); g.fillStyle = `rgba(255,255,255,${luzes * .5})`; g.fillRect(x + u * .55, y + u * .55, u * .4, u * .4); } for (let y = u * 4; y < H; y += u * 6.6) for (const x of [.32, .5, .68]) furo(W * x, y, u * .82, u * .82); for (const x of [.13, .87]) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(W * x, 0, u * .2, H); } }
      if (t === 'ranhurada') for (const x of [.24, .37, .5, .63, .76]) { const q = g.createLinearGradient(W * x - u * .6, 0, W * x + u * .6, 0); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(.35, 'rgba(0,0,0,.55)'); q.addColorStop(.75, `rgba(255,255,255,${luzes * .8})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(W * x - u * .6, 0, u * 1.2, H); } }
    if (t === 'rally') for (let y = op.ladrilho ? u * 3 : u * 7, j = 0; y < H; y += u * 4.4, j++) for (const [x, q] of j % 2 ? [[.34, .8], [.66, .8]] : [[.5, 1.15]]) { g.fillStyle = `rgba(255,255,255,${luzes})`; g.beginPath(); g.arc(W * x, y + u * .16, u * q, 0, 7); g.fill(); g.fillStyle = '#0d0b0a'; g.beginPath(); g.arc(W * x, y, u * q, 0, 7); g.fill(); }
    if (f === 'couro') { // borda pintada e sulco
      for (const l of [0, 1]) { const q = g.createLinearGradient(l ? W : 0, 0, l ? W - u * 1.1 : u * 1.1, 0); q.addColorStop(0, 'rgba(0,0,0,.5)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(l ? W - u * 1.1 : 0, 0, u * 1.1, H); }
    }
    const cs = s.costura || 'nenhuma'; if (cs !== 'nenhuma' && (f === 'couro' || t === 'lona')) {
      const c = s.corCostura || '#e8dcc2', ponto = (x, y, w, h) => { g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x + u * .06, y + u * .1, w, h); g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, Math.min(w, h) / 2); g.fill(); g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(x + w * .2, y + h * .12, w * .3, h * .7); };
      const lin = (m, de, ate) => { for (const x of [m, W - m - u * .3]) { g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x - u * .08, de, u * .46, ate - de); for (let y = de; y < ate; y += u * 1.35) ponto(x, y, u * .3, u * .95); } };
      if (cs === 'reta' || cs === 'dupla') lin(u * 1.5, 0, H); if (cs === 'dupla') lin(u * 2.7, 0, H);
      if (cs === 'curta' && !op.ladrilho) lin(u * 1.5, u * 1.2, u * 6.4);
    }
    if (s.acab === 'brilho') { const q = g.createLinearGradient(0, 0, W, 0); q.addColorStop(.1, 'rgba(255,255,255,0)'); q.addColorStop(.33, `rgba(255,255,255,${claro ? .42 : .24})`); q.addColorStop(.46, 'rgba(255,255,255,.05)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); }
  }

  function metal(g, W, H, u, s, al) {
    const M = METAIS[s.metal] || METAIS.aco, O = METAIS.dourado.c, ac = s.acab || 'misto', t = s.tipo;
    g.fillStyle = mix(M.c[2], '#000000', .55); g.fillRect(0, 0, W, H);
    const elo = (x, y, w, h, c, pol, r) => {
      x += u * .06; w -= u * .12; y += u * .06; h -= u * .12; const q = g.createLinearGradient(0, y, 0, y + h);
      if (pol) { q.addColorStop(0, c[2]); q.addColorStop(.12, c[1]); q.addColorStop(.38, c[0]); q.addColorStop(.52, mix(c[2], c[0], .35)); q.addColorStop(.7, c[0]); q.addColorStop(.88, c[1]); q.addColorStop(1, c[2]); }
      else { q.addColorStop(0, mix(c[0], c[2], .55)); q.addColorStop(.12, mix(c[0], c[1], .75)); q.addColorStop(.45, c[0]); q.addColorStop(.85, mix(c[0], c[2], .45)); q.addColorStop(1, c[2]); }
      g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip(); g.fillStyle = q; g.fillRect(x, y, w, h);
      if (!pol) for (let i = 0; i < w / u * 7; i++) { g.fillStyle = `rgba(${al() > .5 ? '255,255,255' : '0,0,0'},.07)`; g.fillRect(x + al() * w, y, u * .07, h); }
      const e = g.createLinearGradient(x, 0, x + w, 0); e.addColorStop(0, 'rgba(0,0,0,.34)'); e.addColorStop(Math.min(.3, u * .5 / w), 'rgba(255,255,255,.14)'); e.addColorStop(1 - Math.min(.3, u * .5 / w), 'rgba(255,255,255,0)'); e.addColorStop(1, 'rgba(0,0,0,.4)'); g.fillStyle = e; g.fillRect(x, y, w, h); g.restore();
    };
    const P = centro => ac === 'polido' || (ac === 'misto' && centro), C = centro => s.metal === 'bicolor' && centro ? O : M.c;
    const cols = (p, l, des, r) => { for (let y = -p; y < H + p; y += p) l.forEach(([x, w, c], i) => elo(W * x, y + (des && i % 2 ? p / 2 : 0), W * w, p, C(c), P(c), r)); };
    if (t === 'tres') cols(u * 4.6, [[0, .3, 0], [.3, .4, 1], [.7, .3, 0]], false, u * .4);
    else if (t === 'cinco') cols(u * 3.1, [[0, .24, 0], [.24, .173, 1], [.413, .174, 1], [.587, .173, 1], [.76, .24, 0]], true, u * .75);
    else if (t === 'redondos') cols(u * 3.5, [[0, .32, 0], [.32, .36, 1], [.68, .32, 0]], false, u * 1.5);
    else if (t === 'arroz') cols(u * 2.5, [[0, .17, 0], [.17, .132, 1], [.302, .132, 1], [.434, .132, 1], [.566, .132, 1], [.698, .132, 1], [.83, .17, 0]], true, u * 1.1);
    else if (t === 'inteiro') cols(u * 4, [[0, 1, 0]], false, u * .5);
    else if (t === 'h') { const p = u * 5.4; for (let y = -p; y < H + p; y += p) { elo(0, y, W * .3, p, C(0), P(0), u * .4); elo(W * .7, y, W * .3, p, C(0), P(0), u * .4); elo(W * .3, y, W * .4, p * .42, C(0), P(0), u * .3); elo(W * .3, y + p * .42, W * .4, p * .58, C(1), P(1), u * .4); } }
    else { g.fillStyle = mix(M.c[0], M.c[2], .45); g.fillRect(0, 0, W, H); const p = u * .92; for (let y = -p, j = 0; y < H + p; y += p * .6, j++) for (let x = -p; x < W + p; x += p) { const X = x + (j % 2) * p / 2; g.lineWidth = p * .27; g.strokeStyle = mix(M.c[2], '#000000', .35); g.beginPath(); g.ellipse(X, y + p * .1, p * .42, p * .26, .5, 0, 7); g.stroke(); g.strokeStyle = ac === 'polido' ? M.c[1] : mix(M.c[0], M.c[1], .35); g.lineWidth = p * .15; g.beginPath(); g.ellipse(X, y, p * .42, p * .26, .5, 3.2, 6.1); g.stroke(); } for (const l of [0, 1]) { const q = g.createLinearGradient(l ? W - u * .7 : 0, 0, l ? W : u * .7, 0); q.addColorStop(0, M.c[2]); q.addColorStop(.5, M.c[1]); q.addColorStop(1, M.c[2]); g.fillStyle = q; g.fillRect(l ? W - u * .7 : 0, 0, u * .7, H); } }
  }
  const nomeCor = s => { const f = TIPOS[s.tipo].f; if (f === 'metal') return METAIS[s.metal || 'aco'].nome; return Object.keys(CORES[f]).find(k => CORES[f][k] === s.cor) || 'Cor própria'; };
  window.Pulseiras = { FAMILIAS, TIPOS, CORES, METAIS, ACAB, COSTURAS, LISTRAS, pintar, nomeCor, mix, lum };
})();
