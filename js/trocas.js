/* Trocas entre confrades: proposta, contraproposta, acordo e registro na coleção.
   Com contas, tudo passa pelas funções do banco. No modo pessoal há só uma demonstração em memória,
   com um confrade fictício, que nunca altera a coleção de verdade. */
(function () {
  'use strict';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const FIC = 'exemplo-confrade', LIM = 10;
  const pode = p => p.situacao === 'colecao' && p.visivel !== false && p.autenticidade !== 'Réplica';
  const outroDe = (t, eu) => t.de === eu ? t.para : t.de;
  const registrei = (t, eu) => t.de === eu ? t.registrou_de : t.registrou_para;

  /* a proposta vista por uma das partes: o que ela entrega e o que recebe */
  function visao(t, eu) {
    if (t.fechado) return { entrega: t.fechado[t.de === eu ? 'de' : 'para'], recebe: t.fechado[t.de === eu ? 'para' : 'de'] };
    const l = t.lances[t.lances.length - 1]; return l.autor === eu ? { entrega: l.dou, recebe: l.quero, entregaUm: l.dou_um, recebeUm: l.quero_um, meu: true } : { entrega: l.quero, recebe: l.dou, entregaUm: l.quero_um, recebeUm: l.dou_um };
  }
  const pendentes = (l, eu) => l.filter(t => (t.status === 'aberta' && t.vez === eu) || (t.status === 'aceita' && !registrei(t, eu))).length;

  /* ---------- demonstração ---------- */
  function demonstracao(ctx) {
    const hora = () => new Date().toISOString(), foto = p => ({ id: p.id, modelo_id: p.modelo_id, apelido: p.apelido || '', estado: p.estado || '', autenticidade: p.autenticidade || '' });
    const dele = [['tudor-bb58-azul', 'Usado, excelente'], ['hamilton-h69439931', 'Usado, bom'], ['tissot-prx-azul', 'Novo'], ['seiko-spb121', 'Usado, excelente'], ['orient-kamasu-azul', 'Com marcas de uso'], ['casio-f91w', 'Usado, bom']].filter(([m]) => window.CATALOGO.some(x => x.id === m)).map(([m, e], i) => ({ id: 'ficticia-' + i, dono: FIC, modelo_id: m, situacao: 'colecao', apelido: '', estado: e, autenticidade: 'Original', visivel: true, fotos: [], para_troca: i === 1 || i === 2 }));
    const S = { olhar: null, dele, trocas: [], nome: 'Raimundo (fictício)' }, todas = () => [...ctx.pecas(), ...dele], acha = ids => { if (!ids || !ids.length) throw new Error('Escolha pelo menos uma peça de cada lado.'); return ids.map(i => { const p = todas().find(x => x.id === i); if (!p || !pode(p)) throw new Error('Uma das peças não está mais disponível para troca.'); if (S.trocas.some(t => t.status === 'aceita' && [...t.fechado.de, ...t.fechado.para].some(x => x.id === i))) throw new Error('Uma das peças já está em um acordo de troca.'); return foto(p); }); };
    let n = 0; const lance = (autor, v) => { const dou = acha(v.dou), quero = acha(v.quero); return { id: ++n, autor, dou, quero, dou_um: !!v.dou_um && dou.length > 1, quero_um: !!v.quero_um && quero.length > 1, mensagem: v.mensagem || '', criado_em: hora() }; };
    S.propor = (eu, v) => { const t = { id: 'demo-' + (++n), de: eu, para: v.para, status: 'aberta', vez: v.para, resposta: '', fechado: null, registrou_de: false, registrou_para: false, criado_em: hora(), atualizado_em: hora(), lances: [lance(eu, v)] }; S.trocas.push(t); return t.id; };
    S.responder = (eu, id, ac, v = {}) => {
      const t = S.trocas.find(x => x.id === id), o = outroDe(t, eu), l = t.lances[t.lances.length - 1];
      if (ac === 'recusar') Object.assign(t, { status: 'recusada', vez: null, resposta: v.mensagem || '' });
      if (ac === 'cancelar' || ac === 'desfazer') Object.assign(t, { status: 'cancelada', vez: null });
      if (ac === 'contrapor') { t.lances.push(lance(eu, v)); t.vez = o; }
      if (ac === 'aceitar') { const e = acha(l.quero_um ? v.dou : l.quero.map(x => x.id)), r = acha(l.dou_um ? v.quero : l.dou.map(x => x.id)); Object.assign(t, { status: 'aceita', vez: null, resposta: v.mensagem || '', fechado: t.de === eu ? { de: e, para: r } : { de: r, para: e } }); }
      if (ac === 'registrar') { t[t.de === eu ? 'registrou_de' : 'registrou_para'] = true; if (t.registrou_de && t.registrou_para) t.status = 'concluida'; }
      t.atualizado_em = hora();
    };
    const minhas = ctx.pecas().filter(pode); if (minhas.length) { const alvo = minhas[Math.min(1, minhas.length - 1)]; S.propor(FIC, { para: ctx.eu, dou: dele.slice(1, 3).map(p => p.id), quero: [alvo.id], dou_um: true, mensagem: 'Gosto muito desse seu. Pode escolher um dos dois meus.' }); }
    return S;
  }

  /* ---------- telas ---------- */
  function criar(ctx) {
    const { main, dlg, recado, ocupado, modelo } = ctx, $ = (s, r = main) => r.querySelector(s), $$ = (s, r = main) => [...r.querySelectorAll(s)];
    let demo = null; const D = ctx.dados, real = D.modo === 'confraria';
    const base = () => demo = demo || demonstracao({ eu: ctx.eu(), pecas: () => ctx.pecas() });
    const eu = () => real ? ctx.eu() : base().olhar || ctx.eu(), lista = () => real ? ctx.trocas() : base().trocas;
    const pecas = dono => (real ? ctx.pecas() : [...ctx.pecas(), ...base().dele]).filter(p => p.dono === dono), peca = i => (real ? ctx.pecas() : [...ctx.pecas(), ...base().dele]).find(p => p.id === i);
    const nome = id => id === FIC ? base().nome : id === ctx.eu() && !real ? (ctx.nome(id) || 'Dono da coleção') : ctx.nome(id) || 'confrade';
    const outros = () => real ? ctx.confrades().filter(c => c.aprovado && c.id !== eu()) : [{ id: eu() === FIC ? ctx.eu() : FIC }];
    const mandar = async (f, g) => { if (real) { await f(); await ctx.recarregar(); } else g(); };
    const nomeP = i => { const p = peca(i.id), m = modelo(i.modelo_id); return (p && p.apelido) || i.apelido || m.nome; }, nomeC = i => { const m = modelo(i.modelo_id), n = nomeP(i); return n === m.nome ? m.marca + ' ' + n : n; };
    const e = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1], ou = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' ou ' + l[l.length - 1];
    const frase = (l, um) => (um ? ou : e)(l.map(nomeC));
    const quando = s => new Date(s).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
    const imagem = i => { const p = peca(i.id), cf = p && p.capa && (p.fotos || []).find(f => f.id === p.capa); return cf ? `<div class="placa"><img data-cf="${esc(p.id)}" alt=""></div>` : `<div class="placa"><canvas data-m="${esc(i.modelo_id)}" aria-hidden="true"></canvas></div>`; };
    const detalhe = i => { const m = modelo(i.modelo_id), p = peca(i.id) || i; return [nomeP(i) === m.nome ? m.marca : m.marca + ' ' + m.nome, p.estado, p.autenticidade && p.autenticidade !== 'Original' ? p.autenticidade : ''].filter(Boolean).join(', '); }, disp = p => p.para_troca ? '<em>Disponível para troca</em>' : '';
    const some = i => { const p = peca(i.id); return !p || !pode(p); };
    const cartao = (i, vivo) => { const abre = real || i.id.indexOf('ficticia-') ? peca(i.id) && `#peca-${esc(i.id)}` : `#modelo-${esc(i.modelo_id)}`, c = `${imagem(i)}<b>${esc(nomeP(i))}</b><span>${esc(detalhe(i))}</span>${vivo && some(i) ? '<span class="avisoF">Não está mais disponível</span>' : ''}`; return abre ? `<a class="tCar" href="${abre}">${c}</a>` : `<div class="tCar">${c}</div>`; };

    const ORD = { aberta: 0, aceita: 1, concluida: 2, recusada: 2, cancelada: 2 };
    const situ = (t, x = eu()) => { const o = nome(outroDe(t, x)); return { aberta: t.vez === x ? 'Esperando sua resposta' : `Aguardando ${o}`, aceita: registrei(t, x) ? `Falta ${o} registrar` : 'Acordo fechado, falta registrar', recusada: 'Recusada', cancelada: 'Cancelada', concluida: 'Troca concluída' }[t.status]; };
    const faixaDemo = () => real ? '' : `<div class="tDemo"><p><b>Demonstração.</b> Aqui só existe a sua coleção, então o outro confrade é inventado. Nada muda nas suas peças, e tudo some ao recarregar a página.</p><div class="abas" role="group" aria-label="Ver a troca como"><button type="button" data-olhar="" aria-pressed="${eu() !== FIC}">Ver como eu</button><button type="button" data-olhar="${FIC}" aria-pressed="${eu() === FIC}">Ver como Raimundo</button></div></div>`;
    const ligaDemo = refaz => $$('[data-olhar]').forEach(b => b.onclick = () => { base().olhar = b.dataset.olhar || null; refaz(); });

    function pagina() {
      const x = eu(), l = [...lista()].sort((a, b) => ORD[a.status] - ORD[b.status] || b.atualizado_em.localeCompare(a.atualizado_em));
      const g = [['Esperando sua resposta', l.filter(t => t.status === 'aberta' && t.vez === x)], ['Acordos fechados', l.filter(t => t.status === 'aceita')], ['Aguardando o outro confrade', l.filter(t => t.status === 'aberta' && t.vez !== x)], ['Encerradas', l.filter(t => ORD[t.status] === 2)]].filter(y => y[1].length);
      const li = t => { const v = visao(t, x), o = outroDe(t, x); return `<li><a href="#troca-${esc(t.id)}"><div class="tMini">${v.recebe.slice(0, 2).map(imagem).join('')}<i aria-hidden="true">⇄</i>${v.entrega.slice(0, 2).map(imagem).join('')}</div><div><h3>${esc(nome(o))}</h3><p>Você recebe ${esc(frase(v.recebe, v.recebeUm))}</p><p>Você entrega ${esc(frase(v.entrega, v.entregaUm))}</p><span>${esc(situ(t))}, ${quando(t.atualizado_em)}</span></div></a></li>`; };
      if (D.semTrocas) { main.innerHTML = '<section class="faixa vazio"><h1>Trocas</h1><p>O banco deste site ainda não tem a parte de trocas. Quem administra precisa rodar de novo o arquivo banco.sql no Supabase.</p></section>'; return; }
      main.innerHTML = `<section class="faixa">${faixaDemo()}<div class="cab"><div><h1>Trocas</h1><p>Escolha o relógio de um confrade, diga o que você entrega e espere a resposta: aceitar, recusar ou contrapropor.</p></div>${outros().length ? '<a class="bt" href="#propor">Propor troca</a>' : ''}</div>
      ${g.map(([t, v]) => `<h2 class="tGr">${t}</h2><ul class="tLista">${v.map(li).join('')}</ul>`).join('') || `<div class="vazio"><h2>Nenhuma troca por aqui</h2><p>${outros().length ? 'Quando você propuser ou receber uma troca, ela aparece nesta página.' : 'As trocas começam quando houver outro confrade aprovado.'}</p></div>`}</section>`;
      ctx.capas(main); ligaDemo(pagina);
    }

    function troca(id) {
      const t = lista().find(y => y.id === id); if (!t) return falta('Esta troca não existe mais.');
      const x = eu(), v = visao(t, x), o = outroDe(t, x), l = t.lances[t.lances.length - 1], viva = t.status === 'aberta', falha = viva && [...v.recebe, ...v.entrega].some(some);
      const lado = (tit, itens, um, txt) => `<div class="tLado"><h2>${tit}</h2>${um ? `<p class="tUm">${txt}</p>` : ''}<div class="tCars">${itens.map(i => cartao(i, viva)).join('')}</div></div>`;
      const cita = (a, m) => m ? `<blockquote class="tFala"><b>${a === x ? 'Você' : esc(nome(a))}</b>${esc(m)}</blockquote>` : '';
      let acoes = '', aviso = '';
      if (viva && t.vez === x) { acoes = `<button class="bt" id="tAc"${falha ? ' disabled' : ''}>Aceitar troca</button><a class="bt vaz" href="#contrapor-${esc(t.id)}">Fazer contraproposta</a><button class="bt per" id="tRe">Recusar</button>`; if (falha) aviso = 'Uma das peças saiu da coleção. Faça uma contraproposta com outra ou recuse.'; }
      else if (viva) { acoes = '<button class="bt per" id="tCa">Cancelar proposta</button>'; aviso = `Agora é a vez de ${nome(o)} responder.`; }
      else if (t.status === 'aceita' && !registrei(t, x)) { acoes = `<button class="bt" id="tRg">Já trocamos, registrar</button>${t.registrou_de || t.registrou_para ? '' : '<button class="bt per" id="tDe">Desfazer acordo</button>'}`; aviso = `Combine a entrega com ${nome(o)}. Depois de receber o relógio, registre a troca para atualizar a sua coleção. Até lá, estas peças ficam reservadas.`; }
      else if (t.status === 'aceita') aviso = `Sua coleção já está atualizada. Falta ${nome(o)} registrar o lado dele.`;
      main.innerHTML = `<section class="faixa">${faixaDemo()}<a class="liga" href="#trocas">Todas as trocas</a><div class="cab"><div><h1>Troca com ${esc(nome(o))}</h1><p>${esc(situ(t))}</p></div></div>
      <div class="tPar">${lado('Você recebe', v.recebe, v.recebeUm, v.meu ? `Uma destas, à escolha de ${esc(nome(o))}.` : 'Uma destas, à sua escolha.')}${lado('Você entrega', v.entrega, v.entregaUm, v.meu ? `Uma destas, à escolha de ${esc(nome(o))}.` : 'Uma destas, à sua escolha.')}</div>
      ${cita(l.autor, l.mensagem)}${cita(t.status === 'aceita' || t.status === 'concluida' || t.status === 'recusada' ? outroDe(t, l.autor) : '', t.resposta)}
      ${aviso ? `<p class="tAviso">${esc(aviso)}</p>` : ''}${acoes ? `<div class="bts">${acoes}</div>` : ''}
      ${t.lances.length > 1 ? `<div class="tHist"><h2>Rodadas</h2><ol>${t.lances.map((q, i) => { const m = q.autor === x; return `<li><b>${m ? 'Você' : esc(nome(q.autor))} ${i ? 'contrapropôs' : 'propôs'}</b> em ${quando(q.criado_em)}: entregar ${esc(frase(q.dou, q.dou_um))} e receber ${esc(frase(q.quero, q.quero_um))}.${q.mensagem ? ` "${esc(q.mensagem)}"` : ''}</li>`; }).join('')}</ol></div>` : ''}</section>`;
      ctx.capas(main); ligaDemo(() => troca(id));
      const age = (ac, dados, ok) => mandar(() => D.responderTroca(t.id, ac, dados), () => base().responder(x, t.id, ac, dados)).then(() => { dlg.close(); recado(ok); troca(id); });
      const caixa = (tit, corpo, bt, ac, ok, ler = () => ({}), perigo) => { dlg.className = ''; dlg.innerHTML = `<form class="f"><h2 id="dlgT">${tit}</h2>${corpo}<p class="erro" role="alert"></p><div class="bts"><button class="bt${perigo ? ' per' : ''}">${bt}</button><button class="bt vaz" type="button" data-x>Voltar</button></div></form>`; $('form', dlg).onsubmit = ev => { ev.preventDefault(); ocupado(ev.submitter, () => age(ac, ler(), ok), $('.erro', dlg)); }; dlg.showModal(); };
      const msg = '<label for="tMsg">Recado, se quiser<textarea id="tMsg" maxlength="600" rows="3"></textarea></label>', lerMsg = () => $('#tMsg', dlg).value.trim();
      const escolha = (tit, itens, n) => `<fieldset class="tEsc"><legend>${tit}</legend>${itens.map((i, k) => `<label class="lin"><input type="radio" name="${n}" value="${esc(i.id)}"${k ? '' : ' checked'}>${esc(nomeC(i))}</label>`).join('')}</fieldset>`;
      if ($('#tAc')) $('#tAc').onclick = () => caixa('Aceitar esta troca?', `${v.recebeUm ? escolha('Qual você quer receber?', v.recebe, 'rq') : `<p>Você recebe ${esc(frase(v.recebe))}.</p>`}${v.entregaUm ? escolha('Qual você entrega?', v.entrega, 'rd') : `<p>Você entrega ${esc(frase(v.entrega))}.</p>`}${msg}`, 'Aceitar troca', 'aceitar', 'Acordo fechado.', () => ({ quero: v.recebeUm ? [$('[name=rq]:checked', dlg).value] : null, dou: v.entregaUm ? [$('[name=rd]:checked', dlg).value] : null, mensagem: lerMsg() }));
      if ($('#tRe')) $('#tRe').onclick = () => caixa('Recusar esta proposta?', `<p>A negociação se encerra. Se só falta ajustar, prefira uma contraproposta.</p>${msg}`, 'Recusar', 'recusar', 'Proposta recusada.', () => ({ mensagem: lerMsg() }), true);
      if ($('#tCa')) $('#tCa').onclick = () => caixa('Cancelar esta proposta?', `<p>${esc(nome(o))} não poderá mais aceitar.</p>`, 'Cancelar proposta', 'cancelar', 'Proposta cancelada.', undefined, true);
      if ($('#tDe')) $('#tDe').onclick = () => caixa('Desfazer este acordo?', '<p>As peças ficam livres para outras trocas, e o outro confrade verá que o acordo foi cancelado.</p>', 'Desfazer acordo', 'desfazer', 'Acordo desfeito.', undefined, true);
      if ($('#tRg')) $('#tRg').onclick = () => caixa('Registrar a troca?', real ? `<p>${esc(frase(v.entrega))} vai para "Passados adiante", e ${esc(frase(v.recebe))} entra na sua coleção com a data de hoje. Não dá para desfazer.</p>` : '<p>No site com contas, o que você entregou vai para "Passados adiante" e o que recebeu entra na sua coleção. Nesta demonstração, sua coleção não muda.</p>', 'Registrar troca', 'registrar', 'Troca registrada.');
    }

    /* monta a proposta; serve também para a contraproposta */
    function editor(o, ini, enviar) {
      const x = eu(), sel = { quero: new Set(ini.quero || []), dou: new Set(ini.dou || []) }, um = { quero: !!ini.quero_um, dou: !!ini.dou_um }, busca = { quero: '', dou: '' }, tudo = {};
      const L = { quero: { t: 'Você recebe', de: o, l: pecas(o).filter(pode), vazio: `${nome(o)} não tem peças disponíveis para troca.`, j: 'Todas juntas', u: `Uma delas, ${nome(o)} escolhe` }, dou: { t: 'Você entrega', de: x, l: pecas(x).filter(pode), vazio: 'Você não tem peças disponíveis para troca.', j: 'Todas juntas', u: `Uma delas, ${nome(o)} escolhe` } };
      for (const k in sel) for (const i of sel[k]) if (!L[k].l.some(p => p.id === i)) sel[k].delete(i);
      const limpo = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      main.innerHTML = `<section class="faixa tEd">${faixaDemo()}<a class="liga" href="${ini.volta}">${ini.voltaT}</a><div class="cab"><div><h1>${esc(ini.titulo)}</h1><p>Marque uma ou mais peças de cada lado. Réplicas e peças ocultas não entram em trocas.</p></div></div>
      <div class="tPar">${['quero', 'dou'].map(k => `<div class="tLado" data-k="${k}"><h2>${L[k].t}</h2>${L[k].l.length > 8 ? `<label for="bq-${k}">Buscar<input type="search" id="bq-${k}" autocomplete="off" placeholder="Nome ou marca"></label>` : ''}<div class="tPecas"></div><div class="tMod"></div></div>`).join('')}</div>
      <label class="tRec" for="tM">Recado para ${esc(nome(o))}<textarea id="tM" maxlength="600" rows="3" placeholder="Estado do relógio, caixa e documentos, como combinar a entrega"></textarea></label>
      <div class="tBarra"><p id="tRes" role="status"></p><p class="erro" role="alert"></p><button class="bt" id="tEnv">${ini.botao}</button></div></section>`;
      const pinta = k => {
        const c = $(`[data-k=${k}]`), b = limpo(busca[k]).split(/\s+/).filter(Boolean), l = L[k].l.filter(p => { const m = modelo(p.modelo_id), s = limpo([p.apelido, m.nome, m.marca, m.referencia].join(' ')); return b.every(q => s.includes(q)); }).sort((p, q) => sel[k].has(q.id) - sel[k].has(p.id) || !!q.para_troca - !!p.para_troca), corte = tudo[k] || b.length ? l : l.slice(0, Math.max(8, sel[k].size));
        $('.tPecas', c).innerHTML = (corte.map(p => `<label class="tPe"><input type="checkbox" value="${esc(p.id)}"${sel[k].has(p.id) ? ' checked' : ''}>${imagem(p)}<span><b>${esc(nomeP(p))}</b><small>${esc(detalhe(p))}</small>${disp(p)}</span></label>`).join('') || `<p>${esc(L[k].l.length ? 'Nenhuma peça com esse nome.' : L[k].vazio)}</p>`) + (corte.length < l.length ? `<button type="button" class="liga" data-mais>Mostrar todas as ${l.length}</button>` : '');
        $$('input', $('.tPecas', c)).forEach(i => i.onchange = () => { if (i.checked && sel[k].size >= LIM) { i.checked = false; return recado(`Até ${LIM} peças de cada lado.`); } i.checked ? sel[k].add(i.value) : sel[k].delete(i.value); modo(k); }); const mm = $('[data-mais]', c); if (mm) mm.onclick = () => { tudo[k] = true; pinta(k); }; ctx.capas(c); modo(k);
      };
      const modo = k => {
        const c = $(`[data-k=${k}] .tMod`); if (sel[k].size < 2) { c.innerHTML = ''; um[k] = sel[k].size ? um[k] : false; } else if (!c.firstChild) { c.innerHTML = `<fieldset class="tEsc"><legend>Com mais de uma peça marcada</legend>${[[0, L[k].j], [1, L[k].u]].map(([v, t]) => `<label class="lin"><input type="radio" name="m-${k}" value="${v}"${+um[k] === v ? ' checked' : ''}>${esc(t)}</label>`).join('')}</fieldset>`; $$('input', c).forEach(i => i.onchange = () => { um[k] = i.value === '1'; resumo(); }); } resumo();
      };
      const itens = k => [...sel[k]].map(i => L[k].l.find(p => p.id === i)), resumo = () => { const f = k => sel[k].size ? frase(itens(k), um[k] && sel[k].size > 1) : 'nada ainda'; $('#tRes').innerHTML = `<span>Você recebe <b>${esc(f('quero'))}</b></span><span>Você entrega <b>${esc(f('dou'))}</b></span>`; $('#tEnv').disabled = !sel.quero.size || !sel.dou.size; };
      for (const k of ['quero', 'dou']) { pinta(k); const q = $(`#bq-${k}`); if (q) q.oninput = () => { busca[k] = q.value; pinta(k); }; }
      ligaDemo(() => { location.hash = 'trocas'; });
      $('#tEnv').onclick = ev => ocupado(ev.currentTarget, async () => { const id = await enviar({ para: o, dou: [...sel.dou], quero: [...sel.quero], dou_um: um.dou && sel.dou.size > 1, quero_um: um.quero && sel.quero.size > 1, mensagem: $('#tM').value.trim() }); recado(ini.feito); location.hash = 'troca-' + id; }, $('.tBarra .erro'));
    }

    /* alvo: nada (escolhe o confrade), um confrade ou uma peça dele */
    function propor(alvo) {
      const p = alvo && peca(alvo), l = outros(), o = p ? p.dono : alvo && l.some(c => c.id === alvo) ? alvo : !alvo && l.length === 1 ? l[0].id : null; if (p && p.dono === eu()) return falta('Esta peça já é sua.');
      if (alvo && !o) return falta('Confrade não encontrado.');
      if (!o) { main.innerHTML = `<section class="faixa"><h1>Propor troca</h1><p style="margin:8px 0 20px">Com quem você quer trocar?</p>${l.length ? `<ul class="nomes">${l.map(c => { const n = pecas(c.id).filter(pode).length; return `<li>${ctx.avatar(c, 72)}<div><a href="#propor-${esc(c.id)}">${esc(c.nome || 'Sem nome')}</a><span>${n === 1 ? '1 peça disponível' : n + ' peças disponíveis'}</span></div></li>`; }).join('')}</ul>` : '<p>Ainda não há outro confrade aprovado.</p>'}</section>`; ctx.rostos(); return; }
      editor(o, { titulo: 'Propor troca a ' + nome(o), quero: p ? [p.id] : [], volta: '#trocas', voltaT: 'Todas as trocas', botao: 'Enviar proposta', feito: 'Proposta enviada.' }, async v => { let id; if (real) { id = await D.proporTroca(v); await ctx.recarregar(); } else id = base().propor(eu(), v); return id; });
    }
    function contrapor(id) {
      const t = lista().find(y => y.id === id), x = eu(); if (!t || t.status !== 'aberta' || t.vez !== x) return falta('Esta proposta não espera uma contraproposta sua.'); const v = visao(t, x);
      editor(outroDe(t, x), { titulo: 'Contraproposta a ' + nome(outroDe(t, x)), quero: v.recebe.map(i => i.id), dou: v.entrega.map(i => i.id), quero_um: v.recebeUm, dou_um: v.entregaUm, volta: '#troca-' + esc(id), voltaT: 'Voltar à proposta', botao: 'Enviar contraproposta', feito: 'Contraproposta enviada.' }, async d => { await mandar(() => D.responderTroca(id, 'contrapor', d), () => base().responder(x, id, 'contrapor', d)); return id; });
    }
    function falta(m) { main.innerHTML = `<section class="faixa vazio"><h1>Não encontrado</h1><p>${esc(m)}</p><a class="bt" href="#trocas">Ir para as trocas</a></section>`; }
    return { pagina, troca, propor, contrapor };
  }
  window.Trocas = { criar, pode, pendentes, visao };
})();
