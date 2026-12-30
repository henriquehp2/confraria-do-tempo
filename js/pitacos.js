/* Dar pitaco: os confrades sugerem mudanças no relógio da casa e votam. A semana vai de domingo a sábado. */
(function () {
  'use strict';
  const C = window.RelogioCTT, R3 = window.Relogio3D, esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const iso = d => d.toISOString().slice(0, 10), hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza' }).format(new Date()), mais = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
  const semana = () => { const h = hoje(); return mais(h, -new Date(h + 'T12:00:00Z').getUTCDay()); }, dia = s => new Date(s + 'T12:00:00Z').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const nomeOp = p => p.opcao && C.OPCOES[p.parte]?.[p.opcao] ? C.OPCOES[p.parte][p.opcao][0] : '', titulo = p => nomeOp(p) ? `${p.parte}: ${nomeOp(p)[0].toLowerCase() + nomeOp(p).slice(1)}` : p.texto, saldo = p => p.pos - p.neg, ordena = l => [...l].sort((a, b) => saldo(b) - saldo(a) || b.pos - a.pos || a.criado_em.localeCompare(b.criado_em));
  const DEDO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10.5 11 3c1.5 0 2.5 1.1 2.3 2.6L12.8 9H18.3c1.4 0 2.4 1.3 2.1 2.6l-1.5 6.6c-.3 1.1-1.2 1.8-2.3 1.8H7zM3.5 10.5H7V20H3.5z"/></svg>', MEIO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9.5h14M5 14.5h14"/></svg>';

  function criar(ctx) {
    const { main, dlg, recado, ocupado, confirma, dados: D } = ctx, $ = (s, r = main) => r.querySelector(s), $$ = (s, r = main) => [...r.querySelectorAll(s)]; let lista = null; const admin = () => D.modo === 'pessoal' || !!ctx.eu().admin, nome = id => id === ctx.eu().id ? 'você' : ctx.nome(id) || 'um confrade';
    async function pagina() {
      if (!lista) { main.innerHTML = '<section class="faixa"><h1>Pitacos da semana</h1><p>Buscando os votos…</p></section>'; } const h = location.hash; try { lista = await D.pitacos(); } catch (e) { main.innerHTML = `<section class="faixa vazio"><h1>Pitacos da semana</h1><p>${/pitacos_lista|function/.test(e.message) ? 'O banco deste site ainda não tem a parte de pitacos. Quem administra precisa rodar de novo o arquivo banco.sql.' : esc(e.message)}</p></section>`; return; } if (location.hash === h) pinta();
    }
    function linha(p, i, aberta) {
      const b = (v, t, ic, n) => `<button type="button" class="vt${v < 0 ? ' bx' : ''}" data-v="${v}" data-p="${esc(p.id)}" aria-pressed="${p.meu === v}" aria-label="${t}: ${n}"${aberta ? '' : ' disabled'}>${ic}<b>${n}</b></button>`;
      return `<li${!i && saldo(p) > 0 ? ' class="um"' : ''}><span class="ptN">${i + 1}</span><div><h3>${esc(titulo(p))}</h3>${nomeOp(p) && p.texto ? `<p>${esc(p.texto)}</p>` : ''}<p class="ptM">${nomeOp(p) ? '' : esc(p.parte) + ', '}pitaco de ${esc(nome(p.autor))}${p.aplicado_em ? '. <b>Já está no relógio</b>' : ''}</p></div><div class="ptV" role="group" aria-label="Votos">${b(1, 'Gostei', DEDO, p.pos)}${b(0, 'Tanto faz', MEIO, p.neu)}${b(-1, 'Não gostei', DEDO, p.neg)}</div>${!aberta && admin() && !p.aplicado_em && saldo(p) > 0 ? `<button type="button" class="bt vaz" data-ap="${esc(p.id)}">${nomeOp(p) ? 'Aplicar no relógio' : 'Marcar como feito'}</button>` : ''}${(aberta && p.autor === ctx.eu().id) || (admin() && !p.aplicado_em) ? `<button type="button" class="liga" data-ax="${esc(p.id)}">Apagar</button>` : ''}</li>`;
    }
    function pinta() {
      const s = semana(), agora = ordena(lista.filter(p => p.semana === s)), antes = [...new Set(lista.filter(p => p.semana < s).map(p => p.semana))].sort().reverse(), hist = ctx.casa().historico || [];
      main.innerHTML = `<section class="faixa"><div class="cab"><div><h1>Pitacos da semana</h1><p>Dê sua dica para o CTT Confraria e vote nas dos outros. A votação vai até sábado, e as mudanças escolhidas podem entrar no relógio no domingo, ${dia(mais(s, 7))}.</p></div><button class="bt" id="ptD">Dar pitaco</button></div>
      ${agora.length ? `<ol class="ptL">${agora.map((p, i) => linha(p, i, true)).join('')}</ol>` : '<div class="vazio"><h2>Ninguém deu pitaco ainda</h2><p>Comece você: troque a pulseira, o mostrador, os ponteiros ou proponha outra coisa.</p></div>'}
      ${antes.slice(0, 4).map((x, k) => { const l = ordena(lista.filter(p => p.semana === x)); return `<div class="ptA"><h2>${k || x !== mais(s, -7) ? `Semana de ${dia(x)}` : 'Resultado da semana passada'}</h2><ol class="ptL">${l.slice(0, 5).map((p, i) => linha(p, i, false)).join('')}</ol></div>`; }).join('')}
      ${hist.length ? `<div class="ptA"><h2>O que já mudou no relógio</h2><ul class="ptH">${hist.map(x => `<li><span>${new Date(x.criado_em).toLocaleDateString('pt-BR')}</span>${esc(x.descricao)}</li>`).join('')}</ul></div>` : ''}</section>`;
      $('#ptD').onclick = abrir; const acha = id => lista.find(p => p.id === id);
      $$('[data-v]').forEach(b => b.onclick = () => ocupado(b, async () => { const p = acha(b.dataset.p), v = +b.dataset.v; await D.votar(p, p.meu === v ? null : v); await pagina(); const n = $(`[data-p="${b.dataset.p}"][data-v="${b.dataset.v}"]`); if (n) n.focus({ preventScroll: true }); }));
      $$('[data-ax]').forEach(b => b.onclick = () => confirma('Apagar este pitaco?', 'Os votos dele também somem.', 'Apagar pitaco', async () => { await D.apagarPitaco(acha(b.dataset.ax)); setTimeout(pagina, 0); }));
      $$('[data-ap]').forEach(b => b.onclick = () => { const p = acha(b.dataset.ap), op = nomeOp(p); confirma(op ? 'Aplicar no relógio da casa?' : 'Marcar como feito?', op ? `"${titulo(p)}" passa a valer na página inicial para todo mundo.` : 'Ideias escritas não mudam o relógio sozinhas. Marque quando a mudança estiver pronta.', op ? 'Aplicar mudança' : 'Marcar como feito', async () => { await D.mudarCasa(op ? C.somar(ctx.casa().config, p.parte, p.opcao) : null, titulo(p), p); await ctx.recarregarCasa(); recado(op ? 'O relógio da casa mudou.' : 'Marcado como feito.'); setTimeout(pagina, 0); }); });
    }
    function abrir() {
      const cfg = ctx.casa().config || {}, partes = Object.keys(C.OPCOES); dlg.className = '';
      dlg.innerHTML = `<form><h2 id="dlgT">Dar pitaco</h2><div class="ptF"><div class="placa"><canvas id="ptC" aria-hidden="true"></canvas></div><div class="ptG"><label for="ptP">O que você mudaria?<select id="ptP">${[...partes, 'Outra ideia'].map(p => `<option>${p}</option>`).join('')}</select></label><label for="ptO" id="ptOl">Para qual?<select id="ptO"></select></label><label for="ptT"><span id="ptTl"></span><textarea id="ptT" maxlength="280" rows="3"></textarea></label></div></div><p class="erro" role="alert"></p><div class="bts"><button class="bt">Enviar pitaco</button><button class="bt vaz" type="button" data-x>Cancelar</button></div></form>`;
      const P = $('#ptP', dlg), O = $('#ptO', dlg), prev = () => { const livre = P.value === 'Outra ideia'; R3.capa($('#ptC', dlg), C.modeloCasa(livre ? cfg : C.somar(cfg, P.value, O.value))); }, troca = () => { const livre = P.value === 'Outra ideia'; $('#ptOl', dlg).hidden = livre; $('#ptTl', dlg).textContent = livre ? 'Conte sua ideia' : 'Por quê? (opcional)'; $('#ptT', dlg).required = livre; if (!livre) O.innerHTML = Object.entries(C.OPCOES[P.value]).filter(([k]) => C.muda(cfg, P.value, k)).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join(''); prev(); };
      P.onchange = troca; O.onchange = prev; dlg.showModal(); troca();
      $('form', dlg).onsubmit = e => { e.preventDefault(); ocupado(e.submitter, async () => { const livre = P.value === 'Outra ideia'; await D.darPitaco({ semana: semana(), parte: livre ? 'Outra ideia' : P.value, opcao: livre ? '' : O.value, texto: $('#ptT', dlg).value.trim() }); dlg.close(); recado('Pitaco enviado.'); if (location.hash === '#pitacos') await pagina(); else location.hash = 'pitacos'; }, $('.erro', dlg)); };
    }
    return { pagina, abrir };
  }
  window.Pitacos = { criar, semana, titulo };
})();
