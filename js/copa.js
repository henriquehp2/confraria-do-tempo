/* Copa Watch: 32 marcas, uma copa por semana, de segunda a domingo. Cada confrade decide os 31 duelos de uma vez e registra.
   8 categorias com 4 marcas, duas por nível. As duas primeiras fases são dentro da categoria; as quartas, dentro do nível. */
(function () {
  'use strict';
  /* Os quatro níveis põem frente a frente marcas parecidas em preço, história e fama. Cada nível ocupa um quarto da chave:
     níveis diferentes só se cruzam da semifinal em diante. Relógio inteligente e de corrida não entra.
     Cada linha: nível, categoria, com quem ela não divide o quarto da chave, marcas. A mesma lista está em copa_banco(), no banco.sql. */
  const BANCO = [
    [1, 'Brasileiras tradicionais', [], ['Technos', 'Seculus', 'Condor', 'Magnum', 'Champion', 'Mondaine', 'Lince']],
    [1, 'Japonesas clássicas', [], ['Seiko', 'Citizen', 'Orient', 'Casio', 'G-Shock', 'Orient Star']],
    [1, 'Chinesas de entrada', [], ['Pagani Design', 'Addiesdive', 'Berny', 'Cadisen', 'Steeldive']],
    [1, 'Populares do mundo', [], ['Timex', 'Swatch', 'Invicta', 'Bulova', 'Vostok', 'Festina']],
    [2, 'Suíças de entrada', [], ['Tissot', 'Certina', 'Mido', 'Hamilton', 'Glycine', 'Victorinox', 'Luminox']],
    [2, 'Microbrands acessíveis', [], ['Baltic', 'Lorier', 'Traska', 'Studio Underd0g', 'Venezianico', 'Dan Henry', 'Zelos', 'Roue', 'Terranova']],
    [2, 'Chinesas em ascensão', [], ['San Martin', 'Sea-Gull', 'Atelier Wen', 'CIGA Design', 'Fiyta']],
    [3, 'Alemãs', [], ['Nomos', 'Sinn', 'Junghans', 'Laco', 'Stowa', 'Mühle Glashütte', 'Damasko']],
    [3, 'Suíças tradicionais', [], ['Longines', 'Oris', 'Rado', 'Frederique Constant', 'Maurice Lacroix', 'Raymond Weil', 'Baume & Mercier']],
    [3, 'Microbrands de autor', [], ['Halios', 'Farer', 'Christopher Ward', 'Monta', 'anOrdain', 'Fears', 'Serica', 'Statera']],
    [3, 'Mergulho e ferramenta', [], ['Doxa', 'Squale', 'Zodiac', 'Aquastar', 'Marathon']],
    [4, 'Luxo consagrado', ['Alta relojoaria', 'Independentes'], ['Rolex', 'Omega', 'Breitling', 'IWC', 'TAG Heuer', 'Zenith', 'Tudor', 'Panerai', 'Grand Seiko']],
    [4, 'Joalherias', ['Alta relojoaria', 'Independentes'], ['Cartier', 'Bulgari', 'Chopard', 'Piaget', 'Hermès', 'Chanel']],
    [4, 'Grandes manufaturas', [], ['Jaeger-LeCoultre', 'Blancpain', 'Girard-Perregaux', 'Glashütte Original', 'Ulysse Nardin', 'Credor']],
    [4, 'Alta relojoaria', ['Luxo consagrado', 'Joalherias', 'Independentes'], ['Patek Philippe', 'Audemars Piguet', 'Vacheron Constantin', 'Breguet', 'A. Lange & Söhne']],
    [4, 'Independentes', ['Luxo consagrado', 'Joalherias', 'Alta relojoaria'], ['F.P. Journe', 'Greubel Forsey', 'MB&F', 'H. Moser & Cie.', 'De Bethune', 'Urwerk', 'Voutilainen']]
  ];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const utc = s => new Date(s + 'T12:00:00Z'), iso = d => d.toISOString().slice(0, 10), mais = (s, n) => { const d = utc(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); }, hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza' }).format(new Date());
  const segundaDe = s => mais(s, -((utc(s).getUTCDay() + 6) % 7)), marcas = c => c.grupos.flatMap(g => g.marcas);
  const NOMES = ['', 'Primeira fase', 'Oitavas de final', 'Quartas de final', 'Semifinal', 'Final'], JOGOS = [0, 16, 8, 4, 2, 1], VEZES = 3, NIVEIS = ['Populares', 'Entusiastas', 'Intermediárias', 'Luxo'];
  /* quem ocupa o lado s (0 ou 1) do jogo j na fase f: número de 0 a 31, ou null se ainda não saiu */
  const lado = (res, f, j, s) => f === 1 ? 2 * j + s : res[f - 1]?.[2 * j + s]?.v ?? null;
  /* 31 escolhas (texto ou lista de 0 e 1) viram a chave inteira */
  const resDe = e => { const r = {}; let i = 0; for (let f = 1; f <= 5; f++) for (let j = 0; j < JOGOS[f]; j++, i++) { if (i >= e.length) return r; (r[f] ||= [])[j] = { v: lado(r, f, j, +e[i]) }; } return r; };
  const campeaDe = e => e?.length === 31 ? resDe(e)[5][0].v : null;
  /* quantos duelos cada marca venceu nesse voto */
  const forca = e => { const n = Array(32).fill(0); for (const l of Object.values(resDe(e))) for (const x of l) n[x.v]++; return n; };
  const mistura = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  /* duas categorias por nível; o que ficou de fora na semana anterior entra primeiro, para a copa mudar de verdade */
  function sortear(antes) {
    const gA = new Set((antes?.grupos || []).map(g => g.nome)), mA = new Set((antes?.grupos || []).flatMap(g => g.marcas)), novo = (l, s, f) => { const x = mistura(l); return [...x.filter(v => !s.has(f(v))), ...x.filter(v => s.has(f(v)))]; };
    return [1, 2, 3, 4].flatMap(n => { const l = novo(BANCO.filter(b => b[0] === n), gA, b => b[1]), a = l[0], b = l.find(x => x !== a && !a[2].includes(x[1])); return mistura([a, b]); }).map(([, nome, , l]) => ({ nome, marcas: mistura(novo(l, mA, v => v).slice(0, 4)) }));
  }
  const digest = s => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  /* Resultado da semana. Em cada duelo, o voto de uma pessoa vai para a marca que chegou mais longe na chave dela.
     Empate: mais duelos vencidos na soma de todos; depois, mais títulos; persistindo, sorteio fixo. */
  function apurar(c) {
    const V = c.votos || []; if (!V.length) return {}; const P = V.map(v => forca(v.e)), soma = Array.from({ length: 32 }, (_, i) => P.reduce((n, p) => n + p[i], 0)), tit = Array(32).fill(0), r = {}; V.forEach(v => tit[campeaDe(v.e)]++);
    for (let f = 1; f <= 5; f++) r[f] = Array.from({ length: JOGOS[f] }, (_, j) => { const a = lado(r, f, j, 0), b = lado(r, f, j, 1), na = P.filter(p => p[a] > p[b]).length, nb = P.filter(p => p[b] > p[a]).length, d = na - nb || soma[a] - soma[b] || tit[a] - tit[b] || (digest(c.id + f + '-' + a) < digest(c.id + f + '-' + b) ? 1 : -1); return { v: d > 0 ? a : b, a: na, b: nb }; });
    return r;
  }
  const erroGrupos = g => { const l = g.flatMap(x => x.marcas.map(m => m.trim().toLowerCase())); return g.length !== 8 || g.some(x => !x.nome.trim() || x.marcas.length !== 4) || l.some(x => !x) ? 'Preencha as 8 categorias, com 4 marcas em cada.' : new Set(l).size !== 32 ? `"${g.flatMap(x => x.marcas).find((m, i, t) => t.findIndex(y => y.trim().toLowerCase() === m.trim().toLowerCase()) !== i)}" está repetido. Cada nome entra uma vez só.` : ''; };

  const TACA = '<svg viewBox="0 0 48 56" aria-hidden="true"><path d="M13 5h22v14a11 11 0 0 1-22 0zM13 9H5v4a9 9 0 0 0 9 9M35 9h8v4a9 9 0 0 1-9 9M24 30v10M15 51h18l-3-11H18z"/><path d="M24 11v6l4 3"/></svg>';
  /* card da página inicial: aparece logo e recebe os dados em seguida */
  const card = (txt, duelo, bt, forte) => `<div class="cpH">${TACA}<div class="cpHt"><h2>Copa Watch</h2><p>${txt}</p></div>${duelo}<a class="bt${forte ? '' : ' vaz'}" href="#copa">${bt}</a></div>`, CARD = card('32 marcas, uma campeã por semana.', '<div class="cpHd"></div>', 'Ver a copa');

  /* ---------- quadro com a ficha da marca: abre ao passar o mouse, ao clicar ou pelo teclado ---------- */
  const quadro = (() => {
    let el = null, dono = null, fixo = false, t;
    const fecha = () => { clearTimeout(t); if (!el) return; el.remove(); el = null; dono?.setAttribute('aria-expanded', 'false'); dono = null; fixo = false; };
    function abre(b, prende) {
      const m = window.Marcas?.ficha(b.dataset.mc); clearTimeout(t); if (!m) return; if (dono === b && el) { fixo ||= prende; return; } fecha(); dono = b; fixo = prende; b.setAttribute('aria-expanded', 'true');
      el = document.createElement('div'); el.className = 'mcQ'; el.id = 'mcQ'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Sobre ' + m.nome);
      el.innerHTML = `<h3>${esc(m.nome)}</h3><p class="mcL">${esc(m.local)}${m.local.includes(m.pais) ? '' : ', ' + esc(m.pais)}</p><p>${esc(m.texto)}</p><p class="mcE"><b>Estilo:</b> ${esc(m.estilos.join(', '))}</p><p class="mcE"><b>Modelos famosos:</b> ${m.modelos.map(esc).join(', ')}</p><button type="button" class="mcX" aria-label="Fechar">×</button>`;
      (b.closest('dialog') || document.body).append(el); el.querySelector('.mcX').onclick = () => { const d = dono; fecha(); d?.focus({ preventScroll: true }); }; el.onmouseenter = () => clearTimeout(t); el.onmouseleave = () => { if (!fixo) t = setTimeout(fecha, 220); };
      if (innerWidth > 700) { const r = b.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight, x = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2)), acima = r.bottom + h + 14 > innerHeight && r.top - h - 10 > 0; el.style.left = x + 'px'; el.style.top = Math.max(12, acima ? r.top - h - 8 : Math.min(r.bottom + 8, innerHeight - h - 12)) + 'px'; }
    }
    const alvo = e => e.target instanceof Element ? e.target.closest('[data-mc]') : null, mouse = matchMedia('(hover:hover) and (pointer:fine)');
    document.addEventListener('mouseover', e => { const b = alvo(e); if (!mouse.matches || !b || b === dono || fixo) return; clearTimeout(t); t = setTimeout(() => abre(b, false), b.dataset.so ? 550 : 220); });
    document.addEventListener('mouseout', e => { const b = alvo(e); if (!b || b.contains(e.relatedTarget) || fixo) return; clearTimeout(t); t = setTimeout(fecha, 220); });
    document.addEventListener('click', e => { const b = alvo(e); if (b && !b.dataset.so) { e.preventDefault(); dono === b && fixo ? fecha() : abre(b, true); } else if (el && !el.contains(e.target)) fecha(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && el) { e.preventDefault(); const d = dono; fecha(); d?.focus({ preventScroll: true }); } });
    addEventListener('hashchange', fecha); addEventListener('scroll', () => { if (el && !fixo) fecha(); }, { passive: true, capture: true }); return { fecha };
  })();
  /* nome de marca: vira botão quando existe ficha */
  const nomeM = n => window.Marcas?.ficha(n) ? `<button type="button" class="mcN" data-mc="${esc(n)}" aria-haspopup="dialog" aria-expanded="false">${esc(n)}</button>` : esc(n);

  /* ---------- tela ---------- */
  function criar(ctx) {
    const { main, dlg, recado, ocupado, confirma, dados: D } = ctx, $ = (s, r = main) => r.querySelector(s), $$ = (s, r = main) => [...r.querySelectorAll(s)]; let E = null, R = null, refaz = false, grv;
    const admin = () => D.modo === 'pessoal' || !!ctx.eu().admin, eu = () => D.modo === 'pessoal' ? 'eu' : ctx.eu().id, dia = s => utc(s).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }), curta = s => utc(s).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', ''), periodo = c => `${curta(c.id)} a ${curta(mais(c.id, 6))}`;
    const falha = e => { main.innerHTML = `<section class="faixa vazio"><h1>Copa Watch</h1><p>${/copa_dados|function|copa_/.test(e.message) ? 'O banco deste site ainda não tem a parte da copa. Quem administra precisa rodar de novo o arquivo banco.sql.' : esc(e.message)}</p></section>`; };
    async function busca() { E = await D.copa(); if (!refaz && E.atual.minha.escolhas && E.atual.minha.rascunho) refaz = true; R = [...E.atual.minha.rascunho].map(Number); return E; }
    /* abre com os dados do banco e só pinta se a pessoa ainda estiver na mesma página */
    async function com(titulo, f) { const h = location.hash; if (!E) main.innerHTML = `<section class="faixa"><h1>${titulo}</h1><p>Montando a chave…</p></section>`; try { await busca(); } catch (e) { if (location.hash === h) falha(e); return; } if (location.hash === h) f(); }
    const placa = (nome, attr) => `<div class="cpO"><button type="button" class="cpP" ${attr} data-mc="${esc(nome)}" data-so="1"><b>${esc(nome)}</b></button>${window.Marcas?.ficha(nome) ? `<button type="button" class="liga" data-mc="${esc(nome)}" aria-haspopup="dialog" aria-expanded="false" aria-label="Sobre ${esc(nome)}">Sobre a marca</button>` : ''}</div>`;
    /* a chave inteira: metade de cada lado, campeã no meio */
    function chave(c, res, quem) {
      const M = marcas(c), n = i => i === null || i === undefined ? '' : nomeM(M[i]), jogo = (f, j) => { const x = res[f]?.[j], l = [0, 1].map(s => { const i = lado(res, f, j, s); return `<span class="${i === null ? 'nd' : x ? x.v === i ? 'vn' : 'ps' : ''}">${n(i) || '&nbsp;'}${x && x.a !== undefined ? `<small>${s ? x.b : x.a}</small>` : ''}</span>`; }).join(''); return `<li class="${j % 2 ? 'dn' : 'up'}"><div class="cpJ">${l}</div></li>`; };
      const col = (f, d) => { const q = JOGOS[f] / 2, js = Array.from({ length: q }, (_, k) => k + d * q); return `<div class="cpC f${f}"><p>${NOMES[f].replace(' de final', '')}</p><ol>${f === 1 ? Array.from({ length: 4 }, (_, g) => `<li class="cpG"><ol>${jogo(1, 2 * (g + d * 4))}<li class="cpM">${esc(c.grupos[g + d * 4].nome)}</li>${jogo(1, 2 * (g + d * 4) + 1)}</ol></li>`).join('') : js.map(j => jogo(f, j)).join('')}</ol></div>`; };
      const fin = res[5]?.[0], cp = fin?.v;
      return `<div class="cpR" tabindex="0" role="region" aria-label="${esc(quem)}"><div class="cpK"><div class="cpL">${[1, 2, 3, 4].map(f => col(f, 0)).join('')}</div><div class="cpF"><p>Final</p><div class="cpJ">${[0, 1].map(s => { const i = lado(res, 5, 0, s); return `<span class="${i === null ? 'nd' : cp === undefined ? '' : cp === i ? 'vn' : 'ps'}">${n(i) || '&nbsp;'}${fin?.a !== undefined ? `<small>${s ? fin.b : fin.a}</small>` : ''}</span>`; }).join('')}</div>${cp !== undefined ? `<div class="cpT">${TACA}<b>${n(cp)}</b></div>` : `<div class="cpT vz">${TACA}</div>`}</div><div class="cpL dir">${[4, 3, 2, 1].map(f => col(f, 1)).join('')}</div></div></div>`;
    }
    const taca = (rot, nome, tag = 'h2') => `<div class="cpW">${TACA}<div><p>${esc(rot)}</p><${tag}>${nomeM(nome)}</${tag}></div></div>`;
    /* embaixo da chave: só o nome de cada confrade e a campeã dele */
    const oculto = c => c === E.atual && !c.minha.escolhas;
    /* mosaico igual para todos: não carrega nenhuma pista, porque o banco nem envia a campeã a quem ainda não votou */
    const MOSAICO = `<svg class="cpZ" viewBox="0 0 18 4" aria-hidden="true">${Array.from({ length: 72 }, (_, i) => { const x = i % 18, y = Math.floor(i / 18), v = ((i * 7919 + y * 104729) % 97) / 97, k = x % 6 === 5 ? .06 : (y % 3 ? .16 : .05) + v * v * (y % 3 ? .84 : .4); return `<rect x="${x}" y="${y}" width="1" height="1" fill-opacity="${k.toFixed(2)}"/>`; }).join('')}</svg>`;
    const votosDe = (c, l) => oculto(c) ? `<ul class="cpV">${l.map(v => `<li><div><b>${esc(v.nome)}</b><span>${MOSAICO}<span class="so">campeã escondida até você votar</span></span></div></li>`).join('')}</ul>` : `<ul class="cpV">${l.map(v => `<li><a href="#copa-${c.id}_${esc(v.p)}"><b>${esc(v.nome)}${v.p === eu() ? ' (você)' : ''}</b><span>${esc(marcas(c)[v.campea ?? campeaDe(v.e)])}</span></a></li>`).join('')}</ul>`;
    const grava = (c, ja) => { clearTimeout(grv); const e = R.join(''), f = () => D.rascunhoCopa(c, e).catch(x => recado(x.message)); c.minha.rascunho = e; ja ? f() : grv = setTimeout(f, 700); };
    const restam = m => VEZES - m.refeitas, pode = m => !m.viu && restam(m) > 0, resta = m => restam(m) === 1 ? 'mais 1 vez' : `mais ${restam(m)} vezes`;

    function pagina(id) {
      if (!id) return com('Copa Watch', pinta); const [sem, quem] = id.split('_');
      return com('Copa Watch', () => { const c = E.atual.id === sem ? E.atual : E.passadas.find(x => x.id === sem); if (!c) { main.innerHTML = '<section class="faixa vazio"><h1>Copa não encontrada</h1><p><a href="#copa">Voltar para a copa</a></p></section>'; return; } quem ? voto(c, quem) : c === E.atual ? pinta() : encerrada(c); });
    }
    function votacao(c) {
      const m = c.minha, r = resDe(R), M = marcas(c); let f = 1, j = R.length; while (f < 6 && j >= JOGOS[f]) { j -= JOGOS[f]; f++; }
      const volta = refaz ? '<button type="button" class="liga" id="cvM">Manter a votação anterior</button>' : '';
      if (f === 6) return `<div class="cpS">${taca('A sua campeã da semana', M[r[5][0].v])}<p>Confira a sua chave abaixo. Depois de registrar, os confrades podem ver o seu voto.${refaz ? ` Esta troca gasta 1 das ${restam(m)} que você ainda tem.` : ` Você pode refazer até ${VEZES} vezes, enquanto não abrir o voto de ninguém.`}</p><div class="bts"><button type="button" class="bt" id="cvG">${refaz ? 'Registrar nova votação' : 'Registrar votação'}</button><button type="button" class="bt vaz" id="cvD">Voltar um duelo</button><button type="button" class="bt vaz" id="cvZ">Recomeçar</button></div>${volta}</div>`;
      const a = M[lado(r, f, j, 0)], b = M[lado(r, f, j, 1)], g = f < 3 ? c.grupos[f === 1 ? j >> 1 : j].nome : '';
      return `<div class="cpS"><p class="cpN"><b>${g ? esc(g) : NOMES[f]}</b><span>${g ? NOMES[f] + ', duelo' : 'Duelo'} ${R.length + 1} de 31</span></p><progress max="31" value="${R.length}" aria-label="Duelos decididos"></progress><h2 id="cpQ" tabindex="-1">${esc(a)} ou ${esc(b)}?</h2><div class="cpD">${placa(a, 'data-e="0"')}<span class="cpX" aria-hidden="true">x</span>${placa(b, 'data-e="1"')}</div>${R.length ? '<button type="button" class="liga" id="cvD">Desfazer o último</button>' : ''}${volta}</div>`;
    }
    function feita(c) {
      const m = c.minha; return `<div class="cpS">${taca('A sua campeã da semana', marcas(c)[campeaDe(m.escolhas)])}<p>${pode(m) ? `Votação registrada. Você ainda pode refazer ${resta(m)}, enquanto não abrir o voto de ninguém.` : m.viu ? 'Votação registrada. Como você abriu o voto de outra pessoa, ela não pode mais ser refeita.' : `Votação registrada. Você já refez as ${VEZES} vezes desta semana.`}</p><div class="bts">${pode(m) ? '<button type="button" class="bt vaz" id="cvR">Refazer</button>' : ''}<button type="button" class="bt vaz" id="cvI">Baixar imagem para o grupo</button><a class="bt vaz" href="#gosto-${esc(eu())}">Ver o meu gosto</a></div></div>`;
    }
    function pinta() {
      const c = E.atual, m = c.minha, ok = m.escolhas && !refaz, ult = E.passadas[0], fim = mais(c.id, 6), p = E.proxima;
      main.innerHTML = `<section class="faixa cp"><div class="cab"><div><h1>${esc(c.titulo)}</h1><p>Vote até ${dia(fim)}. São 32 marcas e 31 duelos, decididos por você do começo à final. Cada um dos quatro níveis tem marcas do mesmo porte, e eles só se cruzam na semifinal. A campeã sai da soma dos votos, na segunda-feira.</p></div></div>
        ${ok ? feita(c) : votacao(c)}<div class="cpB"><div><h2>${ok ? 'A sua chave' : 'A chave'}</h2><p>Passe o mouse ou toque no nome de uma marca para conhecê-la.</p></div>${chave(c, resDe(ok ? m.escolhas : R), 'Chave da ' + c.titulo)}</div>
        <div class="cpB"><div><h2>Votos dos confrades</h2><p>${c.votos.length ? oculto(c) ? 'Estes confrades já votaram. A campeã de cada um aparece depois que você registrar o seu voto.' : pode(m) ? 'Toque em um nome para ver o voto inteiro. Depois disso, a sua votação desta semana não pode mais ser refeita.' : 'Toque em um nome para ver o voto inteiro.' : 'Ninguém registrou a votação ainda. Os nomes aparecem aqui, com a campeã de cada um.'}</p></div>${c.votos.length ? votosDe(c, c.votos) : ''}</div>
        <div class="cpB"><div class="cab"><div><h2>Gosto da confraria</h2><p>As votações mostram quais marcas, países e estilos cada um prefere.</p></div><div class="bts"><a class="bt vaz" href="#gosto">Ver estatísticas</a></div></div></div>
        ${E.passadas.length ? `<div class="cpB"><h2>Copas anteriores</h2><ul class="cpV">${E.passadas.map(x => `<li><a href="#copa-${x.id}"><b>${esc(x.titulo)}, ${periodo(x)}</b><span>${esc(marcas(x)[apurar(x)[5][0].v])}</span></a></li>`).join('')}</ul></div>` : ''}
        ${admin() && p ? `<div class="cpB cpPx"><h2>Semana que vem</h2><p>${esc(p.titulo)}, a partir de ${dia(p.id)}: ${p.grupos.map(g => esc(g.nome)).join(', ')}.</p><div class="bts"><button type="button" class="bt vaz" id="cvE">Editar marcas</button></div></div>` : ''}</section>`;
      const foco = () => { const q = $('#cpQ'); if (q) q.focus({ preventScroll: true }); else scrollTo(0, 0); }, um = f => { const y = scrollY; f(); pinta(); scrollTo(0, y); foco(); };
      $$('[data-e]').forEach(b => b.onclick = () => um(() => { quadro.fecha(); R.push(+b.dataset.e); grava(c, R.length === 31); }));
      if ($('#cvD')) $('#cvD').onclick = () => um(() => { R.pop(); grava(c); });
      if ($('#cvZ')) $('#cvZ').onclick = () => confirma('Recomeçar a votação?', 'As 31 escolhas que ainda não foram registradas são apagadas.', 'Recomeçar', async () => { R = []; grava(c, true); setTimeout(pinta, 0); });
      if ($('#cvM')) $('#cvM').onclick = () => { R = []; refaz = false; grava(c, true); pinta(); };
      if ($('#cvR')) $('#cvR').onclick = () => { refaz = true; R = []; pinta(); foco(); };
      if ($('#cvG')) $('#cvG').onclick = b => ocupado(b.currentTarget, async () => { clearTimeout(grv); const era = refaz, igual = R.join('') === m.escolhas; await D.registrarCopa(c, R.join('')); refaz = false; await busca(); recado(igual ? 'A votação ficou igual à anterior, então não gastou nenhuma vez.' : era ? 'Nova votação registrada.' : 'Votação registrada.'); if (/^#copa$/.test(location.hash)) { pinta(); scrollTo(0, 0); } });
      if ($('#cvI')) $('#cvI').onclick = b => ocupado(b.currentTarget, () => imagem(c, resDe(m.escolhas))); if ($('#cvE')) $('#cvE').onclick = () => editar(p);
    }
    function encerrada(c) {
      const r = apurar(c), M = marcas(c), n = c.votos.length;
      main.innerHTML = `<section class="faixa cp"><p><a href="#copa">Voltar para a copa</a></p>${taca(`Campeã da ${c.titulo}, ${periodo(c)}`, M[r[5][0].v], 'h1')}<div class="cpB"><div><h2>A chave da confraria</h2><p>${n === 1 ? '1 pessoa votou.' : n + ' pessoas votaram.'} O número ao lado de cada marca é a quantidade de confrades que a levaram mais longe que a adversária.</p></div>${chave(c, r, 'Chave da ' + c.titulo)}</div><div class="cpB"><div><h2>Votos dos confrades</h2><p>Toque em um nome para ver o voto inteiro.</p></div>${votosDe(c, c.votos)}</div></section>`;
    }
    function voto(c, quem) {
      const v = c.votos.find(x => x.p === quem), meu = quem === eu(), at = c === E.atual, volta = `<p><a href="#copa${at ? '' : '-' + c.id}">Voltar para a copa</a></p>`;
      if (!v) { main.innerHTML = `<section class="faixa vazio"><h1>Voto não encontrado</h1><p>Esta pessoa não registrou votação nesta copa.</p>${volta}</section>`; return; }
      const mostra = e => { const M = marcas(c), m = at ? c.minha.escolhas : c.votos.find(x => x.p === eu())?.e, ig = m && !meu ? [...m.slice(0, 16)].filter((x, i) => x === e[i]).length : null;
        main.innerHTML = `<section class="faixa cp">${volta}${taca(meu ? 'A sua campeã' : 'A campeã de ' + v.nome, M[campeaDe(e)], 'h1')}<div class="cpB"><div><h2>${meu ? 'O seu voto' : 'O voto de ' + esc(v.nome)}</h2><p>${esc(c.titulo)}, ${periodo(c)}.${ig !== null ? ` Na primeira fase, vocês escolheram igual em ${ig} de 16 duelos.` : ''}</p></div>${chave(c, resDe(e), 'Voto de ' + v.nome)}</div><div class="bts"><a class="bt vaz" href="#gosto-${esc(quem)}">${meu ? 'Ver o meu gosto' : 'Ver o gosto de ' + esc(v.nome.split(' ')[0])}</a></div></section>`; };
      if (!meu && oculto(c)) { main.innerHTML = `<section class="faixa cp">${volta}<div class="cpS"><h1>Vote primeiro</h1><p>O voto de ${esc(v.nome)} aparece depois que você registrar o seu.</p><div class="bts"><a class="bt" href="#copa">Votar agora</a></div></div></section>`; return; }
      if (v.e) return mostra(v.e); if (meu) return mostra(c.minha.escolhas);
      const abre = async b => { const h = location.hash; const e = await D.verVotoCopa(c, quem); c.minha.viu = true; if (c.minha.escolhas) { refaz = false; R = []; } if (location.hash === h) { mostra(e); scrollTo(0, 0); } };
      if (!pode(c.minha)) { main.innerHTML = `<section class="faixa cp">${volta}<p>Abrindo o voto…</p></section>`; abre().catch(falha); return; }
      const m = c.minha; main.innerHTML = `<section class="faixa cp">${volta}<div class="cpS"><h1>Ver o voto de ${esc(v.nome)}?</h1><p>Você ainda pode refazer a sua votação ${resta(m)}. Se abrir este voto, ela fica como está até o fim da semana.${refaz ? ' A troca que você começou será descartada.' : ''}</p><div class="bts"><button type="button" class="bt" id="cvS">Ver o voto</button><a class="bt vaz" href="#copa">Agora não</a></div></div></section>`;
      $('#cvS').onclick = b => ocupado(b.currentTarget, () => abre());
    }
    async function imagem(c, r) {
      await Promise.all(['500 40px "Bodoni Moda"', '600 20px "Hanken Grotesk"', '600 40px Cinzel'].map(f => document.fonts.load(f))).catch(() => { }); const W = 1080, H = 1350, k = document.createElement('canvas'), g = k.getContext('2d'), M = marcas(c), OU = '#deb05c', MA = '#f3ecdd', FR = '#afa695'; k.width = W; k.height = H;
      g.fillStyle = '#0b0d0f'; g.fillRect(0, 0, W, H); const lz = g.createRadialGradient(540, 180, 20, 540, 180, 700); lz.addColorStop(0, '#4a390f'); lz.addColorStop(1, '#0b0d0f00'); g.fillStyle = lz; g.fillRect(0, 0, W, H); g.strokeStyle = '#8d7340'; g.lineWidth = 2; g.strokeRect(24, 24, W - 48, H - 48);
      const tx = (t, x, y, f, cor, larg, al = 'center') => { g.font = f; g.fillStyle = cor; g.textAlign = al; g.textBaseline = 'middle'; let z = parseFloat(f.match(/(\d+)px/)[1]); while (g.measureText(t).width > larg && z > 9) { z--; g.font = f.replace(/\d+px/, z + 'px'); } g.fillText(t, x, y); };
      tx('CONFRARIA DO TEMPO', 540, 82, '600 34px Cinzel', MA, 700); tx(c.titulo + ', meu voto', 540, 132, '500 30px "Hanken Grotesk"', FR, 800); tx(M[r[5][0].v], 540, 226, '500 84px "Bodoni Moda"', OU, 920); tx('é a minha campeã', 540, 292, '500 28px "Hanken Grotesk"', MA, 700);
      const y0 = 350, alt = 900, X = [112, 262, 390, 466], LG = [142, 124, 112, 104], caixa = (f, j, d) => { const q = JOGOS[f] / 2, i = j - d * q, h = f === 5 ? 0 : alt / q, y = y0 + h * (i + .5); return [d ? W - X[f - 1] : X[f - 1], y]; };
      g.lineWidth = 1.5; for (let f = 1; f < 4; f++) for (let j = 0; j < JOGOS[f]; j++) { const d = +(j >= JOGOS[f] / 2), [x, y] = caixa(f, j, d), [x2, y2] = caixa(f + 1, j >> 1, d), s = d ? -1 : 1, x1 = x + s * LG[f - 1] / 2; g.strokeStyle = '#8d7340'; g.beginPath(); g.moveTo(x1, y); g.lineTo(x1 + s * 8, y); g.lineTo(x1 + s * 8, y2); if (f < 3) g.lineTo(x2 - s * LG[f] / 2, y2); g.stroke(); }
      for (const x of [500, 580]) { g.beginPath(); g.moveTo(x, y0 + alt / 2); g.lineTo(x, y0 + alt / 2 + 110); g.stroke(); }
      for (let f = 1; f < 5; f++) for (let j = 0; j < JOGOS[f]; j++) { const d = +(j >= JOGOS[f] / 2); const [x, y] = caixa(f, j, d), w = LG[f - 1], a = lado(r, f, j, 0), b = lado(r, f, j, 1); g.fillStyle = '#16191c'; g.strokeStyle = '#8d7340'; g.beginPath(); g.roundRect(x - w / 2, y - 27, w, 54, 7); g.fill(); g.stroke(); tx(M[a], x, y - 12, '600 17px "Hanken Grotesk"', r[f][j].v === a ? OU : FR, w - 12); tx(M[b], x, y + 13, '600 17px "Hanken Grotesk"', r[f][j].v === b ? OU : FR, w - 12); }
      const a = lado(r, 5, 0, 0), b = lado(r, 5, 0, 1), y = y0 + alt / 2 + 125; g.fillStyle = '#1f1a0f'; g.strokeStyle = OU; g.lineWidth = 2.5; g.beginPath(); g.roundRect(468, y - 52, 144, 104, 10); g.fill(); g.stroke(); tx(M[a], 540, y - 22, '600 23px "Hanken Grotesk"', r[5][0].v === a ? OU : FR, 130); tx(M[b], 540, y + 22, '600 23px "Hanken Grotesk"', r[5][0].v === b ? OU : FR, 130);
      const bl = await new Promise(o => k.toBlob(o, 'image/png')); await ctx.baixar(`copa-watch-${c.id}.png`, bl);
    }
    /* ---------- edição: só a administração, e só antes de começar ---------- */
    function editar(c) {
      dlg.className = 'largo'; let g = structuredClone(c.grupos), t = c.titulo;
      const des = () => { dlg.innerHTML = `<form><h2 id="dlgT">Editar marcas</h2><p>Só a administração vê esta tela. Troque o que quiser até ${dia(mais(c.id, -1))}. Também serve para uma copa de modelos: basta escrever os nomes dos relógios.</p><label for="ceT">Nome da copa<input id="ceT" maxlength="50" required value="${esc(t)}"></label><div class="ceG">${g.map((x, i) => `<fieldset><legend>${NIVEIS[i >> 1]}, categoria ${i % 2 + 1}</legend><input aria-label="Nome da categoria ${i + 1}" data-c="${i}" maxlength="30" required value="${esc(x.nome)}">${x.marcas.map((m, k) => `<input aria-label="Marca ${k + 1} da categoria ${i + 1}" data-c="${i}" data-m="${k}" maxlength="30" required value="${esc(m)}">`).join('')}</fieldset>`).join('')}</div><p class="erro" role="alert"></p><div class="bts"><button class="bt">Salvar copa</button><button class="bt vaz" type="button" id="ceS">Sortear de novo</button><button class="bt vaz" type="button" data-x>Cancelar</button></div></form>`;
        $('#ceS', dlg).onclick = () => { t = $('#ceT', dlg).value; g = sortear({ grupos: g }); des(); $('#ceS', dlg).focus(); };
        $('form', dlg).onsubmit = e => { e.preventDefault(); ocupado(e.submitter, async () => { $$('[data-c]', dlg).forEach(i => { const v = i.value.trim(); i.dataset.m === undefined ? g[i.dataset.c].nome = v : g[i.dataset.c].marcas[i.dataset.m] = v; }); const er = erroGrupos(g); if (er) throw new Error(er); await D.editarCopa(c, $('#ceT', dlg).value.trim(), g); dlg.close(); recado('Copa salva.'); await pagina(); }, $('.erro', dlg)); }; };
      des(); dlg.showModal();
    }
    /* chamada na página inicial */
    async function chamada(el) {
      try { await busca(); } catch (e) { el.hidden = true; return; } if (!el.isConnected) return;
      const c = E.atual, m = c.minha, M = marcas(c), n = c.votos.length, ate = dia(mais(c.id, 6)), ok = m.escolhas && !refaz, ult = E.passadas[0], venceu = ult ? `${esc(marcas(ult)[apurar(ult)[5][0].v])} venceu a última. ` : ''; let duelo, txt;
      if (ok) { txt = `Seu voto está registrado. ${n > 1 ? `${n} confrades já votaram.` : 'A campeã da semana sai na segunda-feira.'}`; duelo = `<div class="cpHd um"><b>${esc(M[campeaDe(m.escolhas)])}</b></div>`; }
      else { const r = resDe(R); let f = 1, j = R.length; while (f < 6 && j >= JOGOS[f]) { j -= JOGOS[f]; f++; } txt = `${venceu}Vote até ${ate}. ${R.length === 31 ? 'Falta registrar.' : R.length ? `Faltam ${31 - R.length} duelos.` : 'São 31 duelos rápidos.'}`; duelo = f === 6 ? `<div class="cpHd um"><b>${esc(M[r[5][0].v])}</b></div>` : `<div class="cpHd"><b>${esc(M[lado(r, f, j, 0)])}</b><i aria-label="contra">x</i><b>${esc(M[lado(r, f, j, 1)])}</b></div>`; }
      el.innerHTML = card(txt, duelo, ok ? 'Ver a copa' : R.length === 31 ? 'Registrar votação' : R.length ? 'Continuar votando' : 'Votar agora', !ok);
    }
    return { pagina, chamada, gosto: id => com('Gosto', () => window.Gosto.pagina(main, E, { eu: eu(), nomeM, taca: TACA }, id)) };
  }
  window.Copa = { criar, CARD, BANCO, NIVEIS, sortear, apurar, lado, resDe, campeaDe, forca, segundaDe, mais, hoje, erroGrupos, JOGOS, marcas };
})();
