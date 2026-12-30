/* Reuniões da Confraria: o livro de encontros, com presença, fotos, anotações e comentários. */
(function () {
  'use strict';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const dt = s => new Date(s + 'T12:00:00'), longa = s => { const t = dt(s).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); return t[0].toUpperCase() + t.slice(1); }, mes = s => dt(s).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
  const quando = s => new Date(s).toLocaleString('pt-BR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }), n = (q, um, mais) => q === 1 ? '1 ' + um : q + ' ' + mais;

  function criar(ctx) {
    const { main, dlg, recado, ocupado, confirma, dados: D } = ctx, $ = (s, r = main) => r.querySelector(s), $$ = (s, r = main) => [...r.querySelectorAll(s)], real = D.modo === 'confraria';
    const eu = () => ctx.eu(), admin = () => !real || !!eu().admin, cuida = r => admin() || r.autor === eu().id, lista = () => [...ctx.lista()].sort((a, b) => b.data.localeCompare(a.data));
    const pessoa = id => id === eu().id ? eu() : ctx.confrades().find(c => c.id === id), nome = id => pessoa(id)?.nome || (id === eu().id ? 'Você' : 'Confrade'), quem = p => p.perfil_id ? nome(p.perfil_id) : p.nome;
    const fotosEm = r => $$('img[data-rf]', r).forEach(im => { const f = ctx.lista().flatMap(x => x.fotos).find(x => x.id === im.dataset.rf); if (f) D.urlFoto(f).then(u => { im.src = u; }).catch(() => { im.alt = 'Foto indisponível'; }); });
    const refaz = async id => { await ctx.recarregar(); id ? reuniao(id) : pagina(); };

    function pagina() {
      const l = lista();
      main.innerHTML = `<section class="faixa"><div class="cab"><div><h1>Reuniões da Confraria</h1><p>O registro dos nossos encontros: quem foi, as fotos e o que rolou na mesa.</p></div>${D.semReunioes ? '' : '<button class="bt" id="rNova">Registrar encontro</button>'}</div>
      ${D.semReunioes ? '<p>O banco deste site ainda não tem a parte de reuniões. Quem administra precisa rodar de novo o arquivo banco.sql no Supabase.</p>' : l.length ? `<ul class="rL">${l.map((r, i) => `<li><a href="#reuniao-${esc(r.id)}"><time datetime="${esc(r.data)}"><b>${dt(r.data).getDate()}</b>${mes(r.data)}<span>${r.data.slice(0, 4)}</span></time><div><h2>${esc(r.titulo)}</h2>${r.local ? `<p>${esc(r.local)}</p>` : ''}<p class="rM">${[r.presentes.length ? n(r.presentes.length, 'presente', 'presentes') : 'Lista de presença vazia', r.fotos.length ? n(r.fotos.length, 'foto', 'fotos') : '', r.comentarios.length ? n(r.comentarios.length, 'comentário', 'comentários') : ''].filter(Boolean).join(', ')}</p></div>${r.fotos.length ? `<div class="rP">${r.fotos.slice(0, 3).map(f => `<img data-rf="${esc(f.id)}" alt="">`).join('')}</div>` : ''}</a></li>`).join('')}</ul>` : '<div class="vazio"><h2>Nenhum encontro registrado</h2><p>Registre o primeiro com a data e, se quiser, o lugar.</p></div>'}</section>`;
      fotosEm(main); if ($('#rNova')) $('#rNova').onclick = () => editar(null);
    }

    function editar(r) {
      const hoje = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10); dlg.className = '';
      dlg.innerHTML = `<form><h2 id="dlgT">${r ? 'Editar encontro' : 'Registrar encontro'}</h2><label for="rT">Nome do encontro<input id="rT" maxlength="120" required value="${esc(r ? r.titulo : `${lista().length + 1}º encontro da Confraria`)}"></label><label for="rD">Data<input id="rD" type="date" required value="${esc(r ? r.data : hoje)}"></label><label for="rC">Lugar<input id="rC" maxlength="160" value="${esc(r?.local)}" placeholder="Opcional"></label><p class="erro" role="alert"></p><div class="bts"><button class="bt">Salvar</button><button class="bt vaz" type="button" data-x>Cancelar</button>${r ? '<button class="bt per" type="button" id="rX">Apagar encontro</button>' : ''}</div></form>`;
      $('form', dlg).onsubmit = e => { e.preventDefault(); ocupado(e.submitter, async () => { const v = await D.salvarReuniao({ ...(r ? { id: r.id } : {}), titulo: $('#rT', dlg).value.trim(), data: $('#rD', dlg).value, local: $('#rC', dlg).value.trim() }); dlg.close(); recado(r ? 'Encontro salvo.' : 'Encontro registrado.'); await ctx.recarregar(); if (r) reuniao(v.id); else location.hash = 'reuniao-' + v.id; }, $('.erro', dlg)); };
      if (r) $('#rX', dlg).onclick = () => { dlg.close(); confirma('Apagar este encontro?', 'A lista de presença, as fotos, as anotações e os comentários dele serão apagados. Não dá para desfazer.', 'Apagar encontro', async () => { await D.excluirReuniao(r); await ctx.recarregar(); recado('Encontro apagado.'); location.hash = 'reunioes'; }); };
      dlg.showModal();
    }

    function reuniao(id) {
      const r = ctx.lista().find(x => x.id === id); if (!r) { main.innerHTML = '<section class="faixa vazio"><h1>Não encontrado</h1><p>Este encontro não está mais no registro.</p><a class="bt" href="#reunioes">Ver as reuniões</a></section>'; return; }
      const meu = cuida(r), fui = r.presentes.find(p => p.perfil_id === eu().id), rascunho = $('#rTx')?.value || '';
      main.innerHTML = `<section class="faixa rD"><a class="liga" href="#reunioes">Todas as reuniões</a><div class="cab"><div><h1>${esc(r.titulo)}</h1><p>${longa(r.data)}${r.local ? `, ${esc(r.local)}` : ''}</p></div>${meu ? '<button class="bt vaz" id="rEd">Editar encontro</button>' : ''}</div>
      <div class="rG"><div><h2>Lista de presença</h2>${r.presentes.length ? `<ul class="rPr">${r.presentes.map(p => `<li>${p.perfil_id && pessoa(p.perfil_id) ? ctx.avatar(pessoa(p.perfil_id), 46) : `<i aria-hidden="true">${esc((quem(p) || '?').trim()[0].toUpperCase())}</i>`}<span>${p.perfil_id && real ? `<a href="#perfil-${esc(p.perfil_id)}">${esc(quem(p))}</a>` : esc(quem(p))}</span>${meu || p.perfil_id === eu().id ? `<button type="button" data-tp="${esc(p.id)}" aria-label="Tirar ${esc(quem(p))} da lista">×</button>` : ''}</li>`).join('')}</ul>` : '<p class="rV">Ninguém marcado ainda.</p>'}
        <div class="bts">${fui ? '' : '<button class="bt" id="rEu">Eu estava lá</button>'}${meu ? '<button class="bt vaz" id="rAd">Adicionar presentes</button>' : ''}</div></div>
      <div><h2>Anotações</h2>${r.notas ? `<p class="rN">${esc(r.notas)}</p>` : '<p class="rV">Nada anotado ainda.</p>'}${meu ? `<div class="bts"><button class="bt vaz" id="rNo">${r.notas ? 'Editar anotações' : 'Escrever anotações'}</button></div>` : ''}</div></div>
      <div class="rS"><h2>Fotos</h2><div class="rF">${r.fotos.map((f, i) => `<button type="button" data-vf="${i}" aria-label="Abrir foto ${i + 1}"><img data-rf="${esc(f.id)}" alt="Foto ${i + 1} do encontro"></button>`).join('')}<label class="rFn" for="rFi"><b>+</b><span id="rFt">Adicionar fotos</span><input class="arq" type="file" id="rFi" accept="image/*" multiple></label></div></div>
      <div class="rS"><h2>Comentários</h2>${r.comentarios.length ? `<ul class="rC">${r.comentarios.map(c => `<li>${pessoa(c.autor) ? ctx.avatar(pessoa(c.autor), 46) : '<i aria-hidden="true">?</i>'}<div><p><b>${esc(nome(c.autor))}</b><span>${quando(c.criado_em)}</span></p><p>${esc(c.texto)}</p></div>${c.autor === eu().id || admin() ? `<button type="button" class="liga" data-tc="${esc(c.id)}">Apagar</button>` : ''}</li>`).join('')}</ul>` : '<p class="rV">Nenhum comentário ainda.</p>'}
        <form class="rFc"><label for="rTx">Seu comentário<textarea id="rTx" maxlength="1500" rows="3" required>${esc(rascunho)}</textarea></label><p class="erro" role="alert"></p><button class="bt">Comentar</button></form>${real ? '' : '<p class="vNota">Neste modo só você comenta. No site com contas, todos os confrades aprovados participam.</p>'}</div></section>`;
      fotosEm(main); ctx.rostos(); const vai = (b, f, t) => ocupado(b, async () => { await f(); await refaz(r.id); if (t) recado(t); });
      if ($('#rEd')) $('#rEd').onclick = () => editar(r); if ($('#rEu')) $('#rEu').onclick = e => vai(e.currentTarget, () => D.porPresenca(r, [{ perfil_id: eu().id }]), 'Presença marcada.');
      $$('[data-tp]').forEach(b => b.onclick = () => vai(b, () => D.tirarPresenca(r, b.dataset.tp))); if ($('#rAd')) $('#rAd').onclick = () => presenca(r); if ($('#rNo')) $('#rNo').onclick = () => notas(r);
      $('#rFi').onchange = async e => { const a = [...e.target.files]; let ok = 0; for (const [i, x] of a.entries()) { $('#rFt').textContent = `Enviando ${i + 1} de ${a.length}`; try { await D.porFotoReuniao(r, x); ok++; } catch (y) { recado(y.message); } } await ctx.recarregar(); if (location.hash === '#reuniao-' + r.id) reuniao(r.id); if (ok && ok === a.length) recado(n(ok, 'foto adicionada.', 'fotos adicionadas.')); };
      $$('[data-vf]').forEach(b => b.onclick = () => ver(r, +b.dataset.vf));
      $$('[data-tc]').forEach(b => b.onclick = () => confirma('Apagar este comentário?', 'Ele deixa de aparecer para todos.', 'Apagar comentário', async () => { await D.tirarComentario(r, b.dataset.tc); await ctx.recarregar(); setTimeout(() => reuniao(r.id), 0); }));
      $('.rFc').onsubmit = e => { e.preventDefault(); const t = $('#rTx').value.trim(); if (!t) return; ocupado(e.submitter, async () => { await D.comentar(r, t); $('#rTx').value = ''; await refaz(r.id); recado('Comentário enviado.'); }, $('.rFc .erro')); };
    }

    function ver(r, i) {
      const f = r.fotos[i], v = r.fotos.length; dlg.className = 'foto'; dlg.innerHTML = `<div><h2 id="dlgT" hidden>Foto ${i + 1} de ${v}</h2><img data-rf="${esc(f.id)}" alt="Foto ${i + 1} do encontro"><div class="bts">${v > 1 ? '<button class="bt vaz" data-p="-1">Anterior</button><button class="bt vaz" data-p="1">Próxima</button>' : ''}<button class="bt" data-x>Fechar</button>${admin() || f.autor === eu().id ? '<button class="bt per" id="rFx">Apagar foto</button>' : ''}</div></div>`; fotosEm(dlg); if (!dlg.open) dlg.showModal();
      $$('[data-p]', dlg).forEach(b => b.onclick = () => ver(r, (i + +b.dataset.p + v) % v)); if ($('#rFx', dlg)) $('#rFx', dlg).onclick = e => ocupado(e.currentTarget, async () => { await D.tirarFotoReuniao(r, f); dlg.close(); await refaz(r.id); recado('Foto apagada.'); });
    }
    function presenca(r) {
      const fora = real ? ctx.confrades().filter(c => c.aprovado && !r.presentes.some(p => p.perfil_id === c.id)) : []; dlg.className = '';
      dlg.innerHTML = `<form><h2 id="dlgT">Adicionar presentes</h2>${fora.length ? `<fieldset class="tEsc"><legend>Confrades</legend>${fora.map(c => `<label class="lin"><input type="checkbox" value="${esc(c.id)}">${esc(c.nome || 'Sem nome')}</label>`).join('')}</fieldset>` : ''}<label for="rNs">${real ? 'Quem não tem conta no site' : 'Nomes'}<textarea id="rNs" rows="5" maxlength="2000" placeholder="Um nome por linha"></textarea></label><p class="erro" role="alert"></p><div class="bts"><button class="bt">Adicionar</button><button class="bt vaz" type="button" data-x>Cancelar</button></div></form>`; dlg.showModal();
      $('form', dlg).onsubmit = e => { e.preventDefault(); ocupado(e.submitter, async () => { const ja = new Set(r.presentes.map(p => (quem(p) || '').toLowerCase())), ns = $('#rNs', dlg).value.split(/[\n;,]+/).map(x => x.trim().slice(0, 80)).filter(x => { const k = x.toLowerCase(); if (!k || ja.has(k)) return false; ja.add(k); return true; }), v = [...$$('input:checked', dlg).map(x => ({ perfil_id: x.value })), ...ns.map(x => ({ nome: x }))]; if (!v.length) throw new Error('Escolha ou escreva pelo menos um nome que ainda não esteja na lista.'); await D.porPresenca(r, v); dlg.close(); await refaz(r.id); recado(n(v.length, 'presença adicionada.', 'presenças adicionadas.')); }, $('.erro', dlg)); };
    }
    function notas(r) {
      dlg.className = ''; dlg.innerHTML = `<form><h2 id="dlgT">Anotações do encontro</h2><label for="rNt">O que vale lembrar<textarea id="rNt" rows="10" maxlength="8000" placeholder="Relógios que apareceram, trocas, combinados, próximo encontro">${esc(r.notas)}</textarea></label><p class="erro" role="alert"></p><div class="bts"><button class="bt">Salvar</button><button class="bt vaz" type="button" data-x>Cancelar</button></div></form>`; dlg.showModal();
      $('form', dlg).onsubmit = e => { e.preventDefault(); ocupado(e.submitter, async () => { await D.salvarReuniao({ id: r.id, notas: $('#rNt', dlg).value.trim() }); dlg.close(); await refaz(r.id); recado('Anotações salvas.'); }, $('.erro', dlg)); };
    }
    return { pagina, reuniao };
  }
  window.Reunioes = { criar };
})();
