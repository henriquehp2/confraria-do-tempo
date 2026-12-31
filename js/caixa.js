/* A coleção como uma caixa de relógios: couro, almofadas e fileiras sempre pares.
   Ao tocar em um relógio, ele sai da almofada e vem para a frente, em 3D, com as opções ao lado. */
(function () {
  'use strict';
  const R3 = window.Relogio3D, F = window.Fiel, par = v => v + v % 2;
  const PULS = [['', 'Original', '#8a8f98'], ['couro|#7a4122|#e6c48c|', 'Couro castanho', '#7a4122'], ['couro|#1a1614|#d9cbb8|', 'Couro preto', '#1a1614'], ['couro|#b9743c|#f1dcb4|vintage', 'Couro caramelo', '#b9743c'], ['couro|#2a3448|#9fb2d6|', 'Couro azul', '#2a3448'], ['nylon|#5b6142||', 'Nylon verde', '#5b6142'], ['nylon|#6b6e72||', 'Nylon cinza', '#6b6e72'], ['borracha|#17181b||', 'Borracha preta', '#17181b'], ['aco|||', 'Aço', '#d5d9dd'], ['milanesa|||', 'Malha milanesa', '#aeb4ba']];

  /* quantas almofadas por fileira cabem na largura, e quantas fileiras: os dois sempre pares */
  function medidas(larg, n) {
    const cel = larg < 520 ? 72 : larg < 900 ? 96 : 122, teto = larg < 520 ? 100 : larg < 900 ? 128 : 150, borda = larg < 520 ? 34 : 76;
    let cols = Math.floor((larg - borda) / cel); cols = Math.max(2, Math.min(10, cols - cols % 2)); while (cols > 4 && n <= cols * 2 - 4) cols -= 2;
    return { cols, fil: Math.max(2, par(Math.ceil(n / cols))), cel: Math.min(teto, Math.floor((larg - borda) / cols)) };
  }

  /* op: itens (peças), meu, vazia (texto), fiel (ligado), abrir */
  function montar(el, op, ctx) {
    const { esc, modelo } = ctx; let atual = 0, fim = false, ob;
    const pinta = () => {
      const l = op.itens, m = medidas(el.clientWidth, l.length + (op.livre ? 1 : 0)), ch = m.cols * 1000 + m.cel; if (!el.clientWidth || ch === atual) return; atual = ch; const total = m.cols * m.fil;
      const nome = p => { const x = modelo(p.modelo_id); return p.apelido || x.nome; };
      el.innerHTML = `<div class="cx${op.fiel() ? ' fiel' : ''}" style="--n:${m.cols};--cel:${m.cel}px"><div class="cxT" aria-hidden="true"><i></i></div><div class="cxB"><ul>${Array.from({ length: total }, (_, i) => {
        const p = l[i]; if (!p) return i === l.length && op.livre ? '<li class="livre"><a href="#acervo" aria-label="Adicionar relógio"><span>+</span></a></li>' : '<li class="livre" aria-hidden="true"></li>'; const x = modelo(p.modelo_id), t = window.Trocas.pode(p) && p.para_troca;
        return `<li><button type="button" data-cx="${esc(p.id)}" aria-label="${esc(x.marca + ' ' + nome(p))}${t ? ', disponível para troca' : ''}"><canvas class="n" aria-hidden="true"></canvas>${op.podeFiel && F.serve(p) ? '<canvas class="f" aria-hidden="true"></canvas>' : ''}${t ? '<em>Troca</em>' : ''}<span class="cxN" aria-hidden="true"><b>${esc(nome(p))}</b>${esc(x.marca)}</span></button></li>`;
      }).join('')}</ul><div class="cxF" aria-hidden="true"></div></div></div>${!l.length && op.vazia ? `<p class="cxV">${esc(op.vazia)}</p>` : ''}`;
      window.Maleta.veste(el.querySelector('.cx'), op.maleta && op.maleta());
      if (ob) ob.disconnect(); ob = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; ob.unobserve(e.target); const p = l.find(x => x.id === e.target.dataset.cx); R3.capa(e.target.querySelector('.n'), modelo(p.modelo_id), 1); }), { rootMargin: '500px' });
      el.querySelectorAll('[data-cx]').forEach(b => { ob.observe(b); b.onclick = () => op.abrir(l.find(x => x.id === b.dataset.cx), b); }); if (op.podeFiel) carregar(ch);
    };
    /* os modelos fiéis carregam aos poucos, escondidos sob os outros; com o botão ligado, na hora */
    async function carregar(ch) {
      await new Promise(r => setTimeout(r, op.fiel() ? 0 : 1800)); for (const c of [...el.querySelectorAll('canvas.f')]) { if (fim || ch !== atual || !c.isConnected) return; const p = op.itens.find(x => x.id === c.parentNode.dataset.cx); try { R3.capa(c, await F.preparar(p, modelo(p.modelo_id), ctx.urlFoto), 1); } catch (e) { c.remove(); } await new Promise(r => setTimeout(r, op.fiel() ? 10 : 90)); }
    }
    const ro = new ResizeObserver(pinta); ro.observe(el); pinta();
    return { fim() { fim = true; ro.disconnect(); if (ob) ob.disconnect(); }, fiel(v) { const c = el.querySelector('.cx'); if (c) c.classList.toggle('fiel', v); }, refaz() { atual = 0; pinta(); }, trocar(l) { op.itens = l; atual = 0; pinta(); } };
  }

  /* ---------- relógio em primeiro plano ---------- */
  function destacar(dl, p, botao, op, ctx) {
    const { esc, modelo, recado, ocupado } = ctx, m = modelo(p.modelo_id), $ = s => dl.querySelector(s), calmo = matchMedia('(prefers-reduced-motion:reduce)').matches; let palco, fechando = false, base = m, puls = '', fiel = op.fiel() && op.podeFiel && F.serve(p);
    const li = botao.closest('li'), fonte = () => (fiel && botao.querySelector('.f.pronto')) || botao.querySelector('.n');
    const tag = () => window.Trocas.pode(p) && p.para_troca ? '<p class="soTr">Disponível para troca</p>' : '';
    const loja = () => { const t = puls ? puls.split('|')[0] : (m.render?.pulseira || 'aco'), a = !fiel && (window.CONFRARIA?.afiliados || []).find(x => x.tipo === t.replace(/^aco.*/, 'aco') && /^https:\/\//.test(x.url || '')); return a ? `<a class="liga" href="${esc(a.url)}" target="_blank" rel="sponsored noopener noreferrer">Ver pulseiras parecidas${a.loja ? ' na ' + esc(a.loja) : ''}</a><small>Link de afiliado: a confraria pode receber comissão.</small>` : ''; };
    const pessoais = () => op.meu ? `<div class="soK" role="group" aria-label="Minhas categorias">${Object.entries(window.PESSOAIS).map(([k, [t, x]]) => `<button type="button" data-pk="${k}" aria-pressed="${(p.usos || []).includes(k)}" title="${esc(x)}">${t}</button>`).join('')}</div>` : '';
    const botoes = () => `${op.meu && p.situacao === 'colecao' ? `<button type="button" class="bt" id="soU">${op.usou(p) ? 'Usado hoje, registrar outro dia' : 'Usei hoje'}</button>` : ''}<a class="bt${op.meu && p.situacao === 'colecao' ? ' vaz' : ''}" href="#peca-${esc(p.id)}">Detalhes</a><button type="button" class="bt vaz" id="soP" aria-expanded="false"${R3.semFoto(m) ? ' hidden' : ''}>Testar pulseiras</button>${op.meu ? (p.situacao === 'colecao' && p.autenticidade !== 'Réplica' ? `<button type="button" class="bt vaz" id="soT">${p.para_troca ? 'Retirar das trocas' : 'Dispor para troca'}</button>` : '') : window.Trocas.pode(p) ? `<a class="bt vaz" href="#propor-${esc(p.id)}">Propor troca</a>` : ''}${op.podeFiel ? `${F.serve(p) ? `<button type="button" class="bt vaz" id="soF" aria-pressed="${!!fiel}">3D Fiel</button>` : ''}<a class="bt vaz" href="#fiel-${esc(p.id)}">${F.serve(p) ? 'Editar' : 'Criar'} 3D Fiel</a>` : ''}`;
    dl.innerHTML = `<div class="soC"><div id="soV"></div><div class="soI"><div><h2 id="soN">${esc(p.apelido || m.nome)}</h2><p>${esc(m.marca)}${p.apelido ? ' ' + esc(m.nome) : ''}${p.autenticidade && p.autenticidade !== 'Original' ? ', ' + esc(p.autenticidade) : ''}</p><div id="soG">${tag()}</div>${pessoais()}</div><div class="soO">${botoes()}</div><div id="soS" hidden><h3>Pulseiras no 3D</h3><div class="soQ">${PULS.map(([k, t, c]) => `<button type="button" data-ps="${esc(k)}" aria-pressed="${!k}"><i style="--c:${c}"></i>${t}</button>`).join('')}</div>${op.meu && (p.fotos || []).length ? '<button type="button" class="liga" id="soR">Testar na foto real, com sugestões</button>' : ''}<div id="soA"></div></div></div><button type="button" class="soX" id="soX" aria-label="Guardar na caixa">Guardar na caixa</button></div>`;
    dl.classList.remove('pronto'); dl.showModal();
    const vis = $('#soV'), receita = () => { const [tp, c, co, rel] = puls.split('|'); return puls ? { ...base, render: { ...base.render, pulseira: tp, corPulseira: c || '#3a2417', corPulseira2: c || '#8a8f98', corCostura: co || '', relevo: rel || 'liso' } } : base; };
    /* o voo: uma cópia da imagem vai da almofada até o lugar do 3D */
    const alvo = () => { const b = vis.getBoundingClientRect(), f = Math.max(1, .98 / (b.width / b.height)), h = b.height * 194.6 / (178 * f); return { x: b.left + b.width / 2, y: b.top + b.height / 2, h, w: h * 520 / 580 }; };
    const voa = (volta) => { const de = botao.getBoundingClientRect(), o = fonte(), a = alvo(), c = document.createElement('canvas'); if (!o || !o.width || calmo) return Promise.resolve(); c.width = o.width; c.height = o.height; c.getContext('2d').drawImage(o, 0, 0); c.className = 'voo'; Object.assign(c.style, { width: a.w + 'px', height: a.h + 'px', left: a.x - a.w / 2 + 'px', top: a.y - a.h / 2 + 'px' }); dl.append(c); const q = o.getBoundingClientRect(), r = q.width ? q : de, k = r.width / a.w, ini = `translate(${r.left + r.width / 2 - a.x}px,${r.top + r.height / 2 - a.y}px) scale(${k})`, sobe = `translate(${(r.left + r.width / 2 - a.x) * .82}px,${(r.top + r.height / 2 - a.y) * .82 - 26}px) scale(${k * 1.22 + .02})`; const an = c.animate([{ transform: ini }, { transform: sobe, offset: .28 }, { transform: 'none' }], { duration: volta ? 420 : 620, easing: 'cubic-bezier(.35,.05,.2,1)', direction: volta ? 'reverse' : 'normal', fill: 'both' }); return an.finished.catch(() => { }).then(() => c); };
    (async () => {
      const ida = voa(false); li.classList.add('fora'); await new Promise(r => setTimeout(r, calmo ? 0 : 60)); if (fiel) try { base = await F.preparar(p, m, ctx.urlFoto); } catch (e) { fiel = false; base = m; } if (!dl.open || fechando) return;
      palco = R3.palco(vis, receita(), { dist: 178, rx: .1, ry: 0, k: 1.04, zoom: true }); const c = await ida; await new Promise(r => setTimeout(r, 60)); dl.classList.add('pronto'); if (c) c.remove(); if (palco && !fechando) palco.pose(.24, -.5);
    })();
    const fechar = async () => { if (fechando) return; fechando = true; if (palco && !calmo) { palco.pose(.1, 0); await new Promise(r => setTimeout(r, 260)); } dl.classList.remove('pronto'); dl.classList.add('saindo'); const c = botao.isConnected && await voa(true); li.classList.remove('fora'); if (c) c.remove(); dl.classList.remove('saindo'); if (dl.open) dl.close(); };
    const limpa = () => { if (palco) palco.fim(); palco = null; li.classList.remove('fora'); dl.innerHTML = ''; dl.classList.remove('pronto', 'saindo'); dl.oncancel = dl.onclick = null; }; dl.addEventListener('close', limpa, { once: true });
    dl.oncancel = e => { e.preventDefault(); fechar(); }; dl.onclick = e => { if (e.target === dl || e.target.classList.contains('soC')) fechar(); }; $('#soX').onclick = fechar;
    dl.querySelectorAll('[data-pk]').forEach(b => b.onclick = () => ocupado(b, async () => { const k = b.dataset.pk, a = p.usos || []; p = await op.salvar({ ...p, usos: a.includes(k) ? a.filter(x => x !== k) : [...a, k] }); b.setAttribute('aria-pressed', p.usos.includes(k)); op.mudou(p); }));
    const liga = () => { $('#soA').innerHTML = loja(); if ($('#soU')) $('#soU').onclick = () => op.usar(p, () => { $('.soO').innerHTML = botoes(); liga(); });
      $('#soP').onclick = e => { const s = $('#soS'); s.hidden = !s.hidden; e.currentTarget.setAttribute('aria-expanded', !s.hidden); dl.classList.toggle('puls', !s.hidden); if (!s.hidden) s.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
      if ($('#soT')) $('#soT').onclick = e => ocupado(e.currentTarget, async () => { if (!p.para_troca && p.visivel === false) throw new Error('Esta peça está oculta para os confrades. Mude isso em Detalhes antes.'); p = await op.salvar({ ...p, para_troca: !p.para_troca }); $('#soG').innerHTML = tag(); $('.soO').innerHTML = botoes(); liga(); op.mudou(p); recado(p.para_troca ? 'Disponível para troca.' : 'Retirado das trocas.'); });
      if ($('#soF')) $('#soF').onclick = e => { const b = e.currentTarget; ocupado(b, async () => { fiel = !fiel; base = fiel ? await F.preparar(p, m, ctx.urlFoto) : m; if (palco) palco.trocar(receita()); b.setAttribute('aria-pressed', fiel); $('#soA').innerHTML = loja(); }); };
    }; liga();
    dl.querySelectorAll('[data-ps]').forEach(b => b.onclick = () => { puls = b.dataset.ps; dl.querySelectorAll('[data-ps]').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#soA').innerHTML = loja(); if (palco) palco.trocar(receita()); }); if ($('#soR')) $('#soR').onclick = e => ocupado(e.currentTarget, async () => { const u = await op.foto(p); dl.close(); await op.testar(u); });
  }
  window.Caixa = { montar, destacar, medidas };
})();
