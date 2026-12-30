/* Copa de relógios: 32 marcas, uma copa por mês, uma fase por semana. Começa no primeiro domingo do mês.
   8 categorias com 4 marcas. As duas primeiras fases são dentro da categoria; depois, campeã contra campeã. */
(function () {
  'use strict';
  /* Cada marca aparece em uma categoria só. A mesma lista está em copa_banco(), no banco.sql. */
  const BANCO = [
    ['Brasileiras', ['Technos', 'Seculus', 'Condor', 'Statera', 'Roue', 'Terranova', 'Saint Germain']],
    ['Japonesas', ['Seiko', 'Citizen', 'Orient', 'Casio', 'Grand Seiko', 'Orient Star', 'Credor']],
    ['Aventura', ['G-Shock', 'Garmin', 'Suunto', 'Luminox', 'Victorinox', 'Timex', 'Marathon']],
    ['Suíças acessíveis', ['Tissot', 'Swatch', 'Certina', 'Mido', 'Hamilton', 'Glycine', 'Rado']],
    ['Mergulho', ['Doxa', 'Squale', 'Zodiac', 'Aquastar', 'Panerai', 'Vostok']],
    ['Microbrands', ['Baltic', 'Lorier', 'Halios', 'Farer', 'Studio Underd0g', 'Venezianico', 'Traska']],
    ['Chinesas', ['San Martin', 'Sea-Gull', 'Pagani Design', 'Addiesdive', 'Berny', 'Cadisen', 'Steeldive']],
    ['Suíças de prestígio', ['Rolex', 'Omega', 'Breitling', 'IWC', 'TAG Heuer', 'Zenith', 'Tudor', 'Longines']],
    ['Alta relojoaria', ['Patek Philippe', 'Audemars Piguet', 'Vacheron Constantin', 'Breguet', 'Blancpain', 'Jaeger-LeCoultre', 'Girard-Perregaux']],
    ['Independentes', ['F.P. Journe', 'Greubel Forsey', 'MB&F', 'H. Moser & Cie.', 'De Bethune', 'Urwerk', 'Voutilainen']],
    ['Alemãs', ['Nomos', 'Sinn', 'Junghans', 'Laco', 'Stowa', 'Glashütte Original', 'A. Lange & Söhne']],
    ['Joalheria e moda', ['Cartier', 'Bulgari', 'Chopard', 'Piaget', 'Hermès', 'Chanel']]
  ];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const utc = s => new Date(s + 'T12:00:00Z'), iso = d => d.toISOString().slice(0, 10), mais = (s, n) => { const d = utc(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); }, hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza' }).format(new Date());
  const mesDe = s => s.slice(0, 7) + '-01', outroMes = (m, n) => { const d = utc(m); d.setUTCMonth(d.getUTCMonth() + n); return iso(d); }, inicioDe = m => mais(m, (7 - utc(m).getUTCDay()) % 7), nomeMes = m => utc(m).toLocaleDateString('pt-BR', { month: 'long', timeZone: 'UTC' });
  const NOMES = ['', 'Primeira fase', 'Oitavas de final', 'Quartas de final', 'Semifinal', 'Final'], DIAS = [0, 0, 7, 14, 21, 25, 28], JOGOS = [0, 16, 8, 4, 2, 1];
  const faseDe = (inicio, h = hoje()) => { const d = Math.round((utc(h) - utc(inicio)) / 864e5); return d < 0 ? 0 : d >= 28 ? 6 : [1, 2, 3, 4, 5].findLast(f => d >= DIAS[f]); }, marcas = c => c.grupos.flatMap(g => g.marcas);
  /* quem ocupa o lado s (0 ou 1) do jogo j na fase f: número de 0 a 31, ou null se ainda não saiu */
  const lado = (res, f, j, s) => f === 1 ? 2 * j + s : res[f - 1]?.[2 * j + s]?.v ?? null;
  const mistura = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  /* o que ficou de fora no mês anterior entra primeiro, para a copa mudar de verdade */
  function sortear(antes) {
    const gA = new Set((antes?.grupos || []).map(g => g.nome)), mA = new Set((antes?.grupos || []).flatMap(g => g.marcas)), novo = (l, s, f) => { const x = mistura(l); return [...x.filter(v => !s.has(f(v))), ...x.filter(v => s.has(f(v)))]; };
    return mistura(novo(BANCO, gA, b => b[0]).slice(0, 8)).map(([nome, l]) => ({ nome, marcas: mistura(novo(l, mA, v => v).slice(0, 4)) }));
  }
  const digest = s => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  /* fecha as fases que já terminaram (modo pessoal; com contas, quem faz isso é o banco) */
  function apurar(c, ate) {
    const r = { ...(c.resultados || {}) }, soma = {}; const v = c.votos || {};
    for (let f = 1; f <= Math.min(ate, 5); f++) { if (!r[f]) r[f] = Array.from({ length: JOGOS[f] }, (_, j) => { const a = lado(r, f, j, 0), b = lado(r, f, j, 1), m = v[f + '-' + j], na = +(m === 0), nb = +(m === 1), da = na - nb || (soma[a] || 0) - (soma[b] || 0) || (digest(c.id + f + '-' + a) < digest(c.id + f + '-' + b) ? 1 : -1); return { v: da > 0 ? a : b, a: na, b: nb }; }); r[f].forEach((x, j) => { for (const [s, n] of [[0, x.a], [1, x.b]]) { const m = lado(r, f, j, s); soma[m] = (soma[m] || 0) + n; } }); }
    return r;
  }
  const erroGrupos = g => { const l = g.flatMap(x => x.marcas.map(m => m.trim().toLowerCase())); return g.length !== 8 || g.some(x => !x.nome.trim() || x.marcas.length !== 4) || l.some(x => !x) ? 'Preencha as 8 categorias, com 4 marcas em cada.' : new Set(l).size !== 32 ? `"${g.flatMap(x => x.marcas).find((m, i, t) => t.findIndex(y => y.trim().toLowerCase() === m.trim().toLowerCase()) !== i)}" está repetido. Cada nome entra uma vez só.` : ''; };

  const TACA = '<svg viewBox="0 0 48 56" aria-hidden="true"><path d="M13 5h22v14a11 11 0 0 1-22 0zM13 9H5v4a9 9 0 0 0 9 9M35 9h8v4a9 9 0 0 1-9 9M24 30v10M15 51h18l-3-11H18z"/><path d="M24 11v6l4 3"/></svg>';
  /* card da página inicial: aparece logo e recebe os dados em seguida */
  const card = (txt, duelo, bt, forte) => `<div class="cpH">${TACA}<div class="cpHt"><h2>Copa Watch</h2><p>${txt}</p></div>${duelo}<a class="bt${forte ? '' : ' vaz'}" href="#copa">${bt}</a></div>`, CARD = card('32 marcas, uma campeã por mês.', '<div class="cpHd"></div>', 'Ver a chave');
  /* ---------- tela ---------- */
  function criar(ctx) {
    const { main, dlg, recado, ocupado, confirma, dados: D } = ctx, $ = (s, r = main) => r.querySelector(s), $$ = (s, r = main) => [...r.querySelectorAll(s)]; let E = null, vez = null, ultimo = '', meuC = null;
    const admin = () => D.modo === 'pessoal' || !!ctx.eu().admin, dia = s => utc(s).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }), fimDe = (c, f) => mais(c.inicio, DIAS[f + 1] - 1);
    const pl = (c, f, j) => (c.placar || []).find(x => x.f === f && x.j === j) || { f, j, a: null, b: null, meu: null }, votos = n => n === 1 ? '1 voto' : n + ' votos', faltam = c => { const f = faseDe(c.inicio); return f < 1 || f > 5 ? [] : Array.from({ length: JOGOS[f] }, (_, j) => j).filter(j => pl(c, f, j).meu === null); };
    const cat = (c, f, j) => f < 3 ? c.grupos[f === 1 ? j >> 1 : j].nome : '';
    const nomeia = c => c && { ...c, titulo: c.titulo.replace(/^Copa de (?=\S+$)/, 'Copa Watch de ') }, busca = async () => { const r = await D.copa(); E = { ...r, atual: nomeia(r.atual), proxima: nomeia(r.proxima), passadas: (r.passadas || []).map(nomeia) }; return E; };
    const falha = e => { main.innerHTML = `<section class="faixa vazio"><h1>Copa Watch</h1><p>${/copa_dados|function/.test(e.message) ? 'O banco deste site ainda não tem a parte da copa. Quem administra precisa rodar de novo o arquivo banco.sql.' : esc(e.message)}</p></section>`; };
    async function pagina(op) { const h = location.hash; if (!E) main.innerHTML = '<section class="faixa"><h1>Copa Watch</h1><p>Montando a chave…</p></section>'; if (!op) { vez = null; ultimo = ''; } try { await busca(); } catch (e) { if (location.hash === h) falha(e); return; } if (location.hash === h) pinta(); }
    const placa = (nome, extra, attr = '') => `<button type="button" class="cpP" ${attr}><b>${esc(nome)}</b>${extra || ''}</button>`;
    /* a chave inteira: metade de cada lado, campeã no meio */
    function chave(c, res, quem) {
      const M = marcas(c), n = i => i === null || i === undefined ? '' : esc(M[i]), jogo = (f, j) => { const x = res[f]?.[j], l = [0, 1].map(s => { const i = lado(res, f, j, s); return `<span class="${i === null ? 'nd' : x ? x.v === i ? 'vn' : 'ps' : ''}">${n(i) || '&nbsp;'}${x && x.a !== undefined ? `<small>${s ? x.b : x.a}</small>` : ''}</span>`; }).join(''); return `<li class="${j % 2 ? 'dn' : 'up'}"><div class="cpJ">${l}</div></li>`; };
      const col = (f, d) => { const q = JOGOS[f] / 2, js = Array.from({ length: q }, (_, k) => k + d * q); return `<div class="cpC f${f}"><p>${NOMES[f].replace(' de final', '')}</p><ol>${f === 1 ? Array.from({ length: 4 }, (_, g) => `<li class="cpG"><ol>${jogo(1, 2 * (g + d * 4))}<li class="cpM">${esc(c.grupos[g + d * 4].nome)}</li>${jogo(1, 2 * (g + d * 4) + 1)}</ol></li>`).join('') : js.map(j => jogo(f, j)).join('')}</ol></div>`; };
      const cp = res[5]?.[0]?.v;
      return `<div class="cpR" tabindex="0" role="region" aria-label="${esc(quem)}"><div class="cpK"><div class="cpL">${[1, 2, 3, 4].map(f => col(f, 0)).join('')}</div><div class="cpF"><p>Final</p><div class="cpJ">${[0, 1].map(s => { const i = lado(res, 5, 0, s); return `<span class="${i === null ? 'nd' : cp === undefined ? '' : cp === i ? 'vn' : 'ps'}">${n(i) || '&nbsp;'}</span>`; }).join('')}</div>${cp !== undefined ? `<div class="cpT">${TACA}<b>${n(cp)}</b></div>` : `<div class="cpT vz">${TACA}</div>`}</div><div class="cpL dir">${[4, 3, 2, 1].map(f => col(f, 1)).join('')}</div></div></div>`;
    }
    const barra = (a, t) => { const p = t ? Math.round(a / t * 100) : 0; return `<i>${p}%, ${votos(a)}</i>`; };
    function duelo(c, f, j) {
      const M = marcas(c), a = M[lado(c.resultados, f, j, 0)], b = M[lado(c.resultados, f, j, 1)], x = pl(c, f, j), t = (x.a || 0) + (x.b || 0), ap = s => `data-j="${j}" data-s="${s}" aria-pressed="${x.meu === s}"`, r = x.meu !== null; return { a, b, x, h: `<div class="cpD">${placa(a, r ? barra(x.a, t) : '', ap(0))}<span class="cpX" aria-hidden="true">x</span>${placa(b, r ? barra(x.b, t) : '', ap(1))}</div>` };
    }
    function agora(c) {
      const f = faseDe(c.inicio), fal = faltam(c), n = JOGOS[f], js = Array.from({ length: n }, (_, j) => j); if (vez === null || pl(c, f, vez).meu !== null) vez = fal[0] ?? null;
      const topo = `<div class="cab"><div><h1>${esc(c.titulo)}</h1><p>${NOMES[f]}. ${f === 1 ? 'Marcas da mesma categoria se enfrentam. ' : f === 2 ? 'Cada duelo decide a campeã de uma categoria. ' : f === 3 ? 'Agora as campeãs de categorias diferentes se cruzam. ' : ''}Vote até ${dia(fimDe(c, f))}.</p></div></div>`;
      if (vez === null) return topo + `<div class="cpOk"><h2>${n === 1 ? 'Seu voto está na final' : 'Você votou em todos os duelos'}</h2><p>${f < 5 ? `A próxima fase, ${NOMES[f + 1].toLowerCase()}, abre ${dia(mais(c.inicio, DIAS[f + 1]))}.` : `A campeã sai ${dia(mais(c.inicio, 28))}.`} Dá para trocar o voto até a fase fechar: é só tocar na outra marca.</p></div><ol class="cpDs">${js.map(j => `<li>${cat(c, f, j) ? `<p>${esc(cat(c, f, j))}</p>` : ''}${duelo(c, f, j).h}</li>`).join('')}</ol>`;
      const d = duelo(c, f, vez); return topo + `<div class="cpS">${ultimo ? `<p class="cpU" role="status">${ultimo}</p>` : ''}<p class="cpN">${cat(c, f, vez) ? `<b>${esc(cat(c, f, vez))}</b>` : ''}<span>Duelo ${n - fal.length + 1} de ${n}</span></p><h2 id="cpQ" tabindex="-1">${esc(d.a)} ou ${esc(d.b)}?</h2>${d.h}${fal.length > 1 ? '<button type="button" class="liga" id="cpV">Decidir depois</button>' : ''}</div>`;
    }
    function espera(c) { return `<div class="cab"><div><h1>${esc(c.titulo)}</h1><p>A votação começa ${dia(c.inicio)}. Uma fase por semana, e a final vai de ${utc(mais(c.inicio, 25)).toLocaleDateString('pt-BR', { weekday: 'long', timeZone: 'UTC' })} a ${dia(mais(c.inicio, 27))}.</p></div></div>`; }
    const bts = c => { const pode = faseDe(c.inicio) === 0; return `<div class="bts"><button type="button" class="bt${pode ? '' : ' vaz'}" data-min="${c.id}">${c.chave?.length === 31 ? 'Ver a minha chave' : c.chave?.length ? 'Continuar a minha chave' : 'Montar a minha chave'}</button>${pode && admin() ? `<button type="button" class="bt vaz" data-ed="${c.id}">Editar marcas</button>` : ''}</div>`; };
    function pinta() {
      const a = E.atual, p = E.proxima, f = a ? faseDe(a.inicio) : 0, viva = a && f >= 1 && f <= 5; let h;
      if (viva) h = agora(a) + `<div class="cpB"><div class="cab"><div><h2>A chave</h2><p>Quem perde sai. Empate vai para quem somou mais votos na copa; se continuar igual, o site sorteia.</p></div>${bts(a)}</div>${chave(a, a.resultados, 'Chave da ' + a.titulo)}</div>`;
      else h = (a && a.resultados[5] ? `<div class="cpW">${TACA}<div><p>Campeã da ${esc(a.titulo)}</p><h2>${esc(marcas(a)[a.resultados[5][0].v])}</h2></div></div>` : '') + espera(p) + bts(p) + `<div class="cpB">${chave(p, p.resultados, 'Chave da ' + p.titulo)}</div>` + (a && a.resultados[5] ? `<div class="cpB"><h2>${esc(a.titulo)}</h2>${chave(a, a.resultados, 'Chave da ' + a.titulo)}</div>` : '');
      if (viva) h += `<div class="cpB cpPx"><h2>Mês que vem</h2><p>${esc(p.titulo)}, a partir de ${dia(p.inicio)}: ${p.grupos.map(g => esc(g.nome)).join(', ')}.</p>${bts(p)}</div>`;
      const ant = (E.passadas || []).filter(x => !a || x.id !== a.id || viva); if (ant.length) h += `<div class="cpB"><h2>Campeãs</h2><ul class="ptH">${ant.map(x => `<li><span>${esc(utc(x.id).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric', timeZone: 'UTC' }))}</span><b>${esc(x.campea)}</b> ${esc(x.titulo)}</li>`).join('')}</ul></div>`;
      main.innerHTML = `<section class="faixa cp">${h}</section>`; liga(viva ? a : null, f);
    }
    const qual = id => [E.atual, E.proxima].find(c => c?.id === id);
    function liga(c, f) {
      $$('[data-min]').forEach(b => b.onclick = () => { meuC = b.dataset.min; location.hash = 'minha-chave'; }); $$('[data-ed]').forEach(b => b.onclick = () => editar(qual(b.dataset.ed)));
      if ($('#cpV')) $('#cpV').onclick = () => { const l = faltam(c), i = l.indexOf(vez); vez = l[(i + 1) % l.length]; ultimo = ''; pinta(); $('#cpQ').focus({ preventScroll: true }); };
      $$('.cpD [data-s]').forEach(b => b.onclick = () => ocupado(b, async () => {
        const j = +b.dataset.j, s = +b.dataset.s, um = vez !== null; if (pl(c, f, j).meu === s) return; const h = location.hash; await D.votarCopa(c, f, j, s); await busca(); if (location.hash !== h) return; const k = E.atual;
        if (!k || faseDe(k.inicio) !== f) { recado('Esta fase acabou de fechar.'); return pinta(); }
        if (um) { const d = duelo(k, f, j), t = d.x.a + d.x.b; ultimo = `${esc(d.a)} ${Math.round(d.x.a / t * 100)}% x ${Math.round(d.x.b / t * 100)}% ${esc(d.b)}`; } else recado('Voto trocado.');
        pinta(); const q = um ? $('#cpQ') : $(`[data-j="${j}"][data-s="${s}"]`); if (q) q.focus({ preventScroll: true }); if (um && !q) scrollTo(0, 0);
      }));
    }
    /* ---------- minha chave: a pessoa decide a copa inteira sozinha, de uma vez ---------- */
    const resDe = e => { const r = {}; let i = 0; for (let f = 1; f <= 5; f++) for (let j = 0; j < JOGOS[f]; j++, i++) { if (i >= e.length) return r; (r[f] ||= [])[j] = { v: lado(r, f, j, e[i]) }; } return r; };
    async function minha() {
      const h = location.hash; if (!E) { main.innerHTML = '<section class="faixa"><h1>Minha chave</h1><p>Montando a chave…</p></section>'; try { await busca(); } catch (e) { return falha(e); } if (location.hash !== h) return; }
      const c = qual(meuC) || (E.atual && faseDe(E.atual.inicio) <= 5 ? E.atual : E.proxima); meuC = c.id; pintaM(c);
    }
    function pintaM(c) {
      const e = c.chave ||= [], r = resDe(e), M = marcas(c); let f = 1, j = e.length; while (f < 6 && j >= JOGOS[f]) { j -= JOGOS[f]; f++; }
      const fim = f === 6, a = fim ? '' : M[lado(r, f, j, 0)], b = fim ? '' : M[lado(r, f, j, 1)];
      main.innerHTML = `<section class="faixa cp"><p><a href="#copa">Voltar para a copa</a></p>${fim ? `<div class="cpW">${TACA}<div><p>Na minha chave da ${esc(c.titulo)}, a campeã é</p><h1>${esc(M[r[5][0].v])}</h1></div></div><div class="bts"><button class="bt" id="cmI">Baixar imagem para o grupo</button><button class="bt vaz" id="cmR">Refazer</button></div>` : `<div class="cab"><div><h1>Minha chave</h1><p>Aqui você decide a copa inteira sozinho, do começo à final. Não conta como voto e só você vê.</p></div></div><div class="cpS"><p class="cpN"><b>${NOMES[f]}</b><span>Duelo ${e.length + 1} de 31</span></p><h2 id="cpQ" tabindex="-1">${esc(a)} ou ${esc(b)}?</h2><div class="cpD">${placa(a, '', 'data-e="0"')}<span class="cpX" aria-hidden="true">x</span>${placa(b, '', 'data-e="1"')}</div>${e.length ? '<button type="button" class="liga" id="cmD">Desfazer o último</button>' : ''}</div>`}<div class="cpB">${chave(c, r, 'Minha chave')}</div></section>`;
      const grava = () => D.salvarChave(c, [...e]).catch(x => recado(x.message)), foco = () => { const q = $('#cpQ'); if (q) q.focus({ preventScroll: true }); else scrollTo(0, 0); };
      $$('[data-e]').forEach(x => x.onclick = () => { e.push(+x.dataset.e); pintaM(c); foco(); if (e.length % 8 === 0 || e.length > 28) grava(); });
      if ($('#cmD')) $('#cmD').onclick = () => { e.pop(); pintaM(c); foco(); grava(); };
      if ($('#cmR')) $('#cmR').onclick = () => confirma('Refazer a sua chave?', 'As 31 escolhas atuais são apagadas.', 'Refazer', async () => { c.chave = []; await D.salvarChave(c, []); setTimeout(() => pintaM(c), 0); });
      if ($('#cmI')) $('#cmI').onclick = x => ocupado(x.currentTarget, () => imagem(c, r));
    }
    async function imagem(c, r) {
      await Promise.all(['500 40px "Bodoni Moda"', '600 20px "Hanken Grotesk"', '600 40px Cinzel'].map(f => document.fonts.load(f))).catch(() => { }); const W = 1080, H = 1350, k = document.createElement('canvas'), g = k.getContext('2d'), M = marcas(c), OU = '#deb05c', MA = '#f3ecdd', FR = '#afa695'; k.width = W; k.height = H;
      g.fillStyle = '#0b0d0f'; g.fillRect(0, 0, W, H); const lz = g.createRadialGradient(540, 180, 20, 540, 180, 700); lz.addColorStop(0, '#4a390f'); lz.addColorStop(1, '#0b0d0f00'); g.fillStyle = lz; g.fillRect(0, 0, W, H); g.strokeStyle = '#8d7340'; g.lineWidth = 2; g.strokeRect(24, 24, W - 48, H - 48);
      const tx = (t, x, y, f, cor, larg, al = 'center') => { g.font = f; g.fillStyle = cor; g.textAlign = al; g.textBaseline = 'middle'; let z = parseFloat(f.match(/(\d+)px/)[1]); while (g.measureText(t).width > larg && z > 9) { z--; g.font = f.replace(/\d+px/, z + 'px'); } g.fillText(t, x, y); };
      tx('CONFRARIA DO TEMPO', 540, 82, '600 34px Cinzel', MA, 700); tx(c.titulo + ', minha chave', 540, 132, '500 30px "Hanken Grotesk"', FR, 800); tx(M[r[5][0].v], 540, 226, '500 84px "Bodoni Moda"', OU, 920); tx('é a minha campeã', 540, 292, '500 28px "Hanken Grotesk"', MA, 700);
      const y0 = 350, alt = 900, X = [112, 262, 390, 466], LG = [142, 124, 112, 104], caixa = (f, j, d) => { const q = JOGOS[f] / 2, i = j - d * q, h = f === 5 ? 0 : alt / q, y = y0 + h * (i + .5); return [d ? W - X[f - 1] : X[f - 1], y]; };
      g.lineWidth = 1.5; for (let f = 1; f < 4; f++) for (let j = 0; j < JOGOS[f]; j++) { const d = +(j >= JOGOS[f] / 2), [x, y] = caixa(f, j, d), [x2, y2] = caixa(f + 1, j >> 1, d), s = d ? -1 : 1, x1 = x + s * LG[f - 1] / 2; g.strokeStyle = '#8d7340'; g.beginPath(); g.moveTo(x1, y); g.lineTo(x1 + s * 8, y); g.lineTo(x1 + s * 8, y2); if (f < 3) g.lineTo(x2 - s * LG[f] / 2, y2); g.stroke(); }
      for (const x of [500, 580]) { g.beginPath(); g.moveTo(x, y0 + alt / 2); g.lineTo(x, y0 + alt / 2 + 110); g.stroke(); }
      for (let f = 1; f < 5; f++) for (let j = 0; j < JOGOS[f]; j++) { const d = +(j >= JOGOS[f] / 2); const [x, y] = caixa(f, j, d), w = LG[f - 1], a = lado(r, f, j, 0), b = lado(r, f, j, 1); g.fillStyle = '#16191c'; g.strokeStyle = '#8d7340'; g.beginPath(); g.roundRect(x - w / 2, y - 27, w, 54, 7); g.fill(); g.stroke(); tx(M[a], x, y - 12, '600 17px "Hanken Grotesk"', r[f][j].v === a ? OU : FR, w - 12); tx(M[b], x, y + 13, '600 17px "Hanken Grotesk"', r[f][j].v === b ? OU : FR, w - 12); }
      const a = lado(r, 5, 0, 0), b = lado(r, 5, 0, 1), y = y0 + alt / 2 + 125; g.fillStyle = '#1f1a0f'; g.strokeStyle = OU; g.lineWidth = 2.5; g.beginPath(); g.roundRect(468, y - 52, 144, 104, 10); g.fill(); g.stroke(); tx(M[a], 540, y - 22, '600 23px "Hanken Grotesk"', r[5][0].v === a ? OU : FR, 130); tx(M[b], 540, y + 22, '600 23px "Hanken Grotesk"', r[5][0].v === b ? OU : FR, 130);
      const bl = await new Promise(o => k.toBlob(o, 'image/png')); await ctx.baixar(`minha-chave-${c.id.slice(0, 7)}.png`, bl);
    }
    /* ---------- edição: só a administração, e só antes de começar ---------- */
    function editar(c) {
      dlg.className = 'largo'; let g = structuredClone(c.grupos), t = c.titulo;
      const des = () => { dlg.innerHTML = `<form><h2 id="dlgT">Editar marcas</h2><p>Troque o que quiser até ${dia(mais(c.inicio, -1))}. Também serve para uma copa de modelos: basta escrever os nomes dos relógios.</p><label for="ceT">Nome da copa<input id="ceT" maxlength="50" required value="${esc(t)}"></label><div class="ceG">${g.map((x, i) => `<fieldset><legend>Categoria ${i + 1}</legend><input aria-label="Nome da categoria ${i + 1}" data-c="${i}" maxlength="30" required value="${esc(x.nome)}">${x.marcas.map((m, k) => `<input aria-label="Marca ${k + 1} da categoria ${i + 1}" data-c="${i}" data-m="${k}" maxlength="30" required value="${esc(m)}">`).join('')}</fieldset>`).join('')}</div><p class="erro" role="alert"></p><div class="bts"><button class="bt">Salvar copa</button><button class="bt vaz" type="button" id="ceS">Sortear de novo</button><button class="bt vaz" type="button" data-x>Cancelar</button></div></form>`;
        $('#ceS', dlg).onclick = () => { t = $('#ceT', dlg).value; g = sortear({ grupos: g }); des(); $('#ceS', dlg).focus(); };
        $('form', dlg).onsubmit = e => { e.preventDefault(); ocupado(e.submitter, async () => { $$('[data-c]', dlg).forEach(i => { const v = i.value.trim(); i.dataset.m === undefined ? g[i.dataset.c].nome = v : g[i.dataset.c].marcas[i.dataset.m] = v; }); const er = erroGrupos(g); if (er) throw new Error(er); await D.editarCopa(c, $('#ceT', dlg).value.trim(), g); dlg.close(); recado('Copa salva.'); await pagina(); }, $('.erro', dlg)); }; };
      des(); dlg.showModal();
    }
    /* chamada na página inicial */
    async function chamada(el) {
      try { await busca(); } catch (e) { el.hidden = true; return; } if (!el.isConnected) return;
      const a = E.atual, f = a ? faseDe(a.inicio) : 0, viva = a && f >= 1 && f <= 5, c = viva ? a : E.proxima, fal = viva ? faltam(a) : []; if (!c) { el.hidden = true; return; }
      const M = marcas(c), fd = viva ? f : 1, j = fal[0] ?? 0, par = [0, 1].map(s => esc(M[lado(c.resultados, fd, j, s)])), cp = !viva && a?.resultados[5] ? esc(marcas(a)[a.resultados[5][0].v]) : '';
      const txt = viva ? `${NOMES[f]}, até ${dia(fimDe(a, f))}. ${fal.length ? fal.length === 1 ? 'Falta 1 voto seu.' : `Faltam ${fal.length} votos seus.` : 'Seus votos estão dados.'}` : `${cp ? `${cp} venceu a última. ` : ''}A votação começa ${dia(c.inicio)}.`;
      el.innerHTML = card(txt, `<div class="cpHd"><b>${par[0]}</b><i aria-label="contra">x</i><b>${par[1]}</b></div>`, fal.length ? 'Votar agora' : 'Ver a chave', fal.length);
    }
    return { pagina, minha, chamada };
  }
  window.Copa = { criar, CARD, BANCO, sortear, apurar, lado, faseDe, inicioDe, mesDe, outroMes, nomeMes, hoje, erroGrupos, JOGOS, marcas, resumo: c => ({ id: c.id, titulo: c.titulo, campea: marcas(c)[c.resultados[5][0].v] }) };
})();
