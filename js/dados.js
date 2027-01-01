/* Camada de dados. Duas versões com as mesmas funções:
   - pessoal: guarda tudo no navegador (IndexedDB) ou, dentro do Claude, na área privada de cada pessoa
   - confraria: contas, banco e fotos no Supabase */
(function () {
  'use strict';
  const cfg = window.CONFRARIA || {}, uid = () => crypto.randomUUID ? crypto.randomUUID() : 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2);

  /* reduz a foto e remove metadados (inclusive a localização) */
  async function reduzir(arquivo, max = 1400, alvo = 230e3, tipo = 'image/jpeg') {
    const url = URL.createObjectURL(arquivo);
    try {
      const im = new Image(); im.src = url;
      try { await im.decode(); } catch (e) { throw new Error('Não consegui abrir "' + arquivo.name + '". Use JPG, PNG ou WebP.'); }
      const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
      /* baixa a qualidade aos poucos até caber no tamanho combinado, para o espaço gratuito durar */
      const gera = (t, q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('Falha ao preparar a foto.')), t, q)); let b;
      for (const q of [.84, .76, .68, .6, .5]) { b = await gera(tipo, q); if (b.type !== tipo) { tipo = 'image/jpeg'; b = await gera(tipo, q); } if (b.size <= alvo) break; } return b;
    } finally { URL.revokeObjectURL(url); }
  }
  const paraTexto = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(b); });

  /* ---------- modo pessoal ---------- */
  function pessoal() {
    let db = null, nuv = null, arqs = null; const mem = { modelos: new Map(), pecas: new Map(), perfil: new Map(), reunioes: new Map(), usos: new Map(), pitacos: new Map(), casa: new Map(), copa: new Map() }; const D = { modo: 'pessoal', temporario: false };
    const op = (loja, modo, f) => new Promise((ok, no) => { const t = db.transaction(loja, modo), q = f(t.objectStore(loja)); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error || new Error('O navegador recusou a gravação. Talvez falte espaço.')); });
    const prazo = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('Os dados não responderam. Tente de novo em instantes.')), ms))]);
    const puro = v => JSON.parse(JSON.stringify(v));
    const todos = l => nuv ? prazo(nuv[l].limit(1000).get(), 20000).then(s => s.docs.map(d => ({ ...puro(d.data()), id: d.id }))) : db ? op(l, 'readonly', s => s.getAll()) : Promise.resolve([...mem[l].values()].map(x => structuredClone(x)));
    const por = (l, v) => nuv ? nuv[l].doc(v.id).set(puro(v)) : db ? op(l, 'readwrite', s => s.put(v)) : (mem[l].set(v.id, structuredClone(v)), Promise.resolve());
    const tira = (l, id) => nuv ? nuv[l].doc(id).delete() : db ? op(l, 'readwrite', s => s.delete(id)) : (mem[l].delete(id), Promise.resolve());
    /* dentro do Claude: coleção privada de quem abriu a página, a mesma em qualquer aparelho */
    async function nuvem() {
      if (!window.claude || !window.claude.use) return false;
      try { const [b, u, a] = await prazo(Promise.all([window.claude.use('db'), window.claude.use('user'), window.claude.use('assets')]), 12000); const id = b && u && await u.id(); if (!id) return false; const raiz = 'data/users/' + id + '/lists/'; nuv = { pecas: b.collection(raiz + 'pecas'), modelos: b.collection(raiz + 'modelos'), perfil: b.collection(raiz + 'perfil'), reunioes: b.collection(raiz + 'reunioes'), usos: b.collection(raiz + 'usos'), pitacos: b.collection(raiz + 'pitacos'), casa: b.collection(raiz + 'casa'), copa: b.collection(raiz + 'copa') }; arqs = a; D.dono = u.isOwner ? (await prazo(Promise.resolve(u.isOwner()), 8000).catch(() => false)) === true : false; D.nuvem = true; return true; } catch (e) { return false; }
    }
    const lePerfil = async () => ({ nome: '', cidade: '', sobre: '', ...(await todos('perfil')).find(x => x.id === 'eu'), id: 'eu', aprovado: true }), eu = () => lePerfil().catch(() => ({ id: 'eu', nome: '', cidade: '', sobre: '', aprovado: true, vistos: {}, semLer: true }));
    D.salvarPerfil = async v => { const { aprovado, semLer, ...p } = { ...await lePerfil(), ...v }; await por('perfil', p); return { ...p, aprovado: true }; };
    D.iniciar = async () => {
      if (await nuvem()) return eu();
      try { db = await new Promise((ok, no) => { const q = indexedDB.open('confraria-do-tempo', 5); q.onupgradeneeded = () => { for (const l of ['modelos', 'pecas', 'perfil', 'reunioes', 'usos', 'pitacos', 'casa', 'copa']) if (!q.result.objectStoreNames.contains(l)) q.result.createObjectStore(l, { keyPath: 'id' }); }; q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); setTimeout(() => no(new Error('tempo')), 4000); }); }
      catch (e) { db = null; D.temporario = true; }
      let visto = null; try { visto = localStorage.getItem('ct-visto'); localStorage.setItem('ct-visto', '1'); } catch (e) { }
      if (!visto && !(await todos('pecas')).length) for (const [i, m, a, n] of [[1, 'orient-kamasu-azul', 'O de todo dia', 'Peça de exemplo. Abra, edite ou apague.'], [2, 'hamilton-h69439931', '', 'Peça de exemplo.'], [3, 'casio-f91w', 'O primeiro', 'Peça de exemplo.']]) await por('pecas', { id: 'exemplo-' + i, dono: 'eu', modelo_id: m, situacao: 'colecao', apelido: a, estado: 'Usado, bom', adquirido_em: null, revisao_em: null, notas: n, visivel: true, fotos: [], valor_pago: null, serie: '', exemplo: true, criado_em: new Date(Date.now() - i * 1000).toISOString() });
      return eu();
    };
    D.modelos = () => todos('modelos'); D.pecas = async () => (await todos('pecas')).map(p => ({ ...p, dono: 'eu' }));
    D.salvarModelo = async m => { m = { ...m, id: m.id || uid(), autor: 'eu', validacao: m.validacao ?? (m.criado_em ? '' : 'pendente'), criado_em: m.criado_em || new Date().toISOString() }; await por('modelos', m); return m; };
    D.modelo3d = async (id, render) => { const m = { ...(await todos('modelos')).find(x => x.id === id), render }; await por('modelos', m); return m; };
    D.validarModelo = async (id, fonte) => { const m = (await todos('modelos')).find(x => x.id === id); if (!m) throw new Error('Este modelo não está mais no acervo.'); await por('modelos', { ...m, validacao: 'validado', fonte: fonte || '', validado_em: new Date().toISOString() }); return 'validado'; };
    D.excluirModelo = async id => { if ((await todos('pecas')).some(p => p.modelo_id === id)) throw new Error('Este modelo está na sua coleção. Retire a peça antes de apagar.'); await tira('modelos', id); };
    D.salvarPeca = async p => { p = { ...p, id: p.id || uid(), dono: 'eu', criado_em: p.criado_em || new Date().toISOString() }; delete p.exemplo; await por('pecas', p); return p; };
    D.excluirPeca = async p => { await tira('pecas', p.id); for (const f of p.fotos || []) await D.apagarFoto(f).catch(() => { }); };
    D.guardarFoto = async (p, arq) => { const b = await reduzir(arq, ...(p.id === 'uso' ? [1000, 110e3] : [])); if (!nuv) return { id: uid(), dados: await paraTexto(b) }; if (!arqs) throw new Error('Nesta visualização não é possível guardar fotos.'); const a = await arqs.upload(b); return { id: uid(), arquivo: a.id }; };
    D.apagarFoto = async f => { if (f.arquivo && arqs) await arqs.delete(f.arquivo); }; D.urlFoto = async f => f.arquivo ? '/_blob/' + f.arquivo : f.dados; D.confrades = async () => []; D.trocas = async () => [];
    /* diário de uso */
    const LIM = D.fotosMes = 10, doMes = l => { const m = new Date().toISOString().slice(0, 7); return l.filter(u => u.foto && (u.criado_em || '').slice(0, 7) === m).length; };
    D.usos = async () => todos('usos');
    D.marcarUso = async (v, arq) => { const l = await todos('usos'); if (l.some(u => u.peca_id === v.peca_id && u.data === v.data)) throw new Error('Este relógio já está marcado nesse dia.'); if (arq && doMes(l) >= LIM) throw new Error(`Você já usou as ${LIM} fotos deste mês. Dá para registrar sem foto.`); const u = { id: uid(), peca_id: v.peca_id, data: v.data, nota: v.nota || '', foto: arq ? await D.guardarFoto({ id: 'uso' }, arq) : null, criado_em: new Date().toISOString() }; await por('usos', u); return u; };
    D.desmarcarUso = async u => { await tira('usos', u.id); if (u.foto) await D.apagarFoto(u.foto).catch(() => { }); };
    /* pitacos: neste modo só há um voto, o seu */
    const pit = p => ({ autor: 'eu', opcao: '', texto: '', aplicado_em: null, meu: 1, ...p, pos: +((p.meu ?? 1) === 1), neu: +(p.meu === 0), neg: +(p.meu === -1) });
    D.pitacos = async () => (await todos('pitacos')).map(p => ({ ...pit(p), ...(p.meu === null ? { pos: 0, meu: null } : {}) }));
    D.darPitaco = async v => { const l = await todos('pitacos'); if (v.opcao && l.some(p => p.semana === v.semana && p.parte === v.parte && p.opcao === v.opcao)) throw new Error('Esse pitaco já foi dado nesta semana.'); await por('pitacos', { id: uid(), autor: 'eu', semana: v.semana, parte: v.parte, opcao: v.opcao || '', texto: v.texto || '', meu: 1, aplicado_em: null, criado_em: new Date().toISOString() }); };
    const achaP = async id => { const p = (await todos('pitacos')).find(x => x.id === id); if (!p) throw new Error('Este pitaco não existe mais.'); return p; };
    D.votar = async (p, v) => por('pitacos', { ...await achaP(p.id), meu: v }); D.apagarPitaco = p => tira('pitacos', p.id);
    D.casa = async () => { const l = (await todos('casa')).sort((a, b) => b.criado_em.localeCompare(a.criado_em)); return { config: l[0]?.config || {}, historico: l.map(h => ({ descricao: h.descricao, criado_em: h.criado_em })) }; };
    D.mudarCasa = async (config, descricao, p) => { if (config) await por('casa', { id: uid(), config, descricao: descricao || '', criado_em: new Date().toISOString() }); if (p) await por('pitacos', { ...await achaP(p.id), aplicado_em: new Date().toISOString() }); };
    /* copa: neste modo só há um voto, o seu. Uma operação por vez, para não sortear a semana duas vezes. */
    let filaC = Promise.resolve(); const umC = f => filaC = filaC.catch(() => { }).then(f), achaC = async id => { const c = (await todos('copa')).find(x => x.id === id && x.semanal); if (!c) throw new Error('Esta copa não existe mais.'); return c; }, abertaC = c => { if (c.id !== window.Copa.segundaDe(window.Copa.hoje())) throw new Error('Esta copa já fechou.'); };
    D.copa = () => umC(async () => {
      const K = window.Copa, l = (await todos('copa')).filter(c => c.semanal), acha = id => l.find(c => c.id === id), sem = K.segundaDe(K.hoje()), pr = K.mais(sem, 7), nome = () => 'Você';
      const cria = async id => { const c = { id, semanal: true, titulo: 'Copa Watch nº ' + (l.filter(x => x.id < id).length + 1), grupos: K.sortear(acha(K.mais(id, -7))), escolhas: null, rascunho: '', refeitas: 0, criado_em: new Date().toISOString() }; await por('copa', c); l.push(c); return c; };
      const a = acha(sem) || await cria(sem), p = acha(pr) || await cria(pr);
      return { atual: { id: a.id, titulo: a.titulo, grupos: a.grupos, minha: { escolhas: a.escolhas, rascunho: a.rascunho || '', refeitas: a.refeitas || 0, viu: false }, votos: a.escolhas ? [{ p: 'eu', nome: nome(), campea: K.campeaDe(a.escolhas) }] : [] }, proxima: { id: p.id, titulo: p.titulo, grupos: p.grupos }, passadas: l.filter(c => c.id < sem && c.escolhas).sort((x, y) => y.id.localeCompare(x.id)).slice(0, 60).map(c => ({ id: c.id, titulo: c.titulo, grupos: c.grupos, votos: [{ p: 'eu', nome: nome(), e: c.escolhas }] })) };
    });
    D.rascunhoCopa = (c, e) => umC(async () => { const x = await achaC(c.id); abertaC(x); await por('copa', { ...x, rascunho: e }); });
    D.registrarCopa = (c, e) => umC(async () => { const x = await achaC(c.id), muda = x.escolhas && x.escolhas !== e; abertaC(x); if (muda && x.refeitas >= 3) throw new Error('Você já refez a votação 3 vezes nesta semana.'); await por('copa', { ...x, escolhas: e, rascunho: '', refeitas: (x.refeitas || 0) + (muda ? 1 : 0) }); });
    D.verVotoCopa = async () => { throw new Error('Neste modo só existe o seu voto.'); };
    D.editarCopa = (c, titulo, grupos) => umC(async () => { const x = await achaC(c.id); if (x.id <= window.Copa.segundaDe(window.Copa.hoje())) throw new Error('Esta copa já começou.'); await por('copa', { ...x, titulo, grupos }); });
    /* reuniões: cada encontro é um registro só, com tudo dentro */
    const vazia = r => ({ titulo: '', local: '', notas: '', autor: 'eu', presentes: [], fotos: [], comentarios: [], ...r }), mudaR = async (id, f) => { const r = (await todos('reunioes')).find(x => x.id === id); if (!r) throw new Error('Este encontro não está mais no registro.'); const v = f(vazia(r)); await por('reunioes', v); return v; };
    D.reunioes = async () => (await todos('reunioes')).map(vazia);
    D.salvarReuniao = async v => v.id && (await todos('reunioes')).some(x => x.id === v.id) ? mudaR(v.id, r => ({ ...r, ...v })) : (v = vazia({ ...v, id: v.id || uid(), criado_em: v.criado_em || new Date().toISOString() }), await por('reunioes', v), v);
    D.excluirReuniao = async r => { await tira('reunioes', r.id); for (const f of r.fotos) await D.apagarFoto(f).catch(() => { }); };
    D.porPresenca = (r, l) => mudaR(r.id, x => ({ ...x, presentes: [...x.presentes, ...l.filter(p => !p.perfil_id || !x.presentes.some(y => y.perfil_id === p.perfil_id)).map(p => ({ id: uid(), perfil_id: p.perfil_id || null, nome: p.nome || '' }))] }));
    D.tirarPresenca = (r, id) => mudaR(r.id, x => ({ ...x, presentes: x.presentes.filter(p => p.id !== id) }));
    D.porFotoReuniao = async (r, arq) => { const f = { ...await D.guardarFoto({ id: 'reuniao' }, arq), autor: 'eu' }; return mudaR(r.id, x => ({ ...x, fotos: [...x.fotos, f] })); };
    D.tirarFotoReuniao = async (r, f) => { await mudaR(r.id, x => ({ ...x, fotos: x.fotos.filter(y => y.id !== f.id) })); await D.apagarFoto(f).catch(() => { }); };
    D.comentar = (r, texto) => mudaR(r.id, x => ({ ...x, comentarios: [...x.comentarios, { id: uid(), autor: 'eu', texto, criado_em: new Date().toISOString() }] }));
    D.tirarComentario = (r, id) => mudaR(r.id, x => ({ ...x, comentarios: x.comentarios.filter(c => c.id !== id) }));
    return D;
  }

  /* ---------- modo confraria ---------- */
  function confraria() {
    /* o Supabase apaga o # do endereço ao abrir: anota antes o que o link do e-mail trouxe */
    const veio = new URLSearchParams(location.hash.slice(1)), volta = { senha: veio.get('type') === 'recovery' && veio.has('access_token'), erro: veio.has('error_code') || veio.has('error') };
    const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseChave), D = { modo: 'confraria', sb, volta }; let eu = null; const urls = new Map();
    const ver = r => { if (r.error) throw new Error(traduz(r.error)); return r.data; };
    const traduz = e => { const m = e.message || String(e); return /Invalid login/i.test(m) ? 'E-mail ou senha incorretos.' : /already registered/i.test(m) ? 'Este e-mail já tem conta. Use Entrar.' : /not confirmed/i.test(m) ? 'Confirme o e-mail pelo link que você recebeu.' : /at least|weak/i.test(m) ? 'Senha fraca. Use pelo menos 8 caracteres.' : /different from the old/i.test(m) ? 'A senha nova precisa ser diferente da atual.' : /session missing|session_not_found/i.test(m) ? 'O link venceu. Peça outro em Esqueci a senha.' : /error sending|not authorized/i.test(m) ? 'O e-mail não pôde ser enviado agora. Tente mais tarde ou fale com a confraria.' : /rate limit|security purposes/i.test(m) ? 'Muitas tentativas. Aguarde alguns minutos.' : /fetch|network/i.test(m) ? 'Sem conexão com o banco. Se o site ficou mais de uma semana parado, reative o projeto no Supabase.' : m; };
    D.iniciar = async () => { const { data } = await sb.auth.getSession(); return data.session ? D.perfil(data.session.user.id) : null; };
    D.perfil = async id => { const v = ver(await sb.from('perfis').select('*').eq('id', id).maybeSingle()); eu = v; return v; };
    D.aoRecuperar = f => sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') setTimeout(f, 0); });
    D.entrar = async (email, password) => { const d = ver(await sb.auth.signInWithPassword({ email, password })); return D.perfil(d.user.id); };
    D.cadastrar = async (nome, email, password) => { const d = ver(await sb.auth.signUp({ email, password, options: { data: { nome }, emailRedirectTo: location.href.split('#')[0] } })); return d.session ? D.perfil(d.user.id) : null; };
    D.esqueci = async email => ver(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }));
    D.novaSenha = async password => ver(await sb.auth.updateUser({ password }));
    D.sair = async () => { await sb.auth.signOut(); eu = null; urls.clear(); };
    D.salvarPerfil = async p => { ver(await sb.from('perfis').update(Object.fromEntries(['nome', 'cidade', 'sobre', 'foto', 'destaque', 'vistos', 'maleta'].filter(k => p[k] !== undefined).map(k => [k, p[k]]))).eq('id', eu.id)); return D.perfil(eu.id); };
    D.confrades = async () => ver(await sb.from('perfis').select('*').order('nome'));
    D.aprovar = async (alvo, valor) => ver(await sb.rpc('definir_aprovacao', { alvo, valor }));
    /* o Supabase devolve no máximo 1000 linhas por vez: busca o resto em partes */
    const tudo = async (t, ordem = 'id') => { const r = []; for (let i = 0; ; i += 1000) { const l = ver(await sb.from(t).select('*').order(ordem).range(i, i + 999)); r.push(...l); if (l.length < 1000) return r; } };
    D.modelos = () => tudo('modelos');
    const CM = ['marca', 'nome', 'referencia', 'estilo', 'movimento', 'calibre', 'diametro', 'altura', 'espessura', 'lug', 'lugalug', 'material', 'resistencia', 'ano', 'descricao', 'render'];
    D.salvarModelo = async m => { const v = {}; CM.forEach(c => { if (m[c] !== undefined) v[c] = m[c]; }); return ver(m.id ? await sb.from('modelos').update(v).eq('id', m.id).select().single() : await sb.from('modelos').insert(v).select().single()); };
    D.excluirModelo = async id => ver(await sb.from('modelos').delete().eq('id', id));
    D.pecas = async () => { const [a, b] = await Promise.all([tudo('pecas'), tudo('pecas_privado', 'peca_id')]); const mp = new Map(b.map(x => [x.peca_id, x])); return a.map(p => ({ ...p, ...priv(mp.get(p.id) || {}) })); };
    const CP = ['modelo_id', 'situacao', 'apelido', 'estado', 'adquirido_em', 'revisao_em', 'notas', 'visivel', 'fotos', 'capa', 'autenticidade', 'ano_fab', 'para_troca', 'publica', 'usos', 'prazo'];
    const priv = p => ({ valor_pago: p.valor_pago ?? null, valor_estimado: p.valor_estimado ?? null, serie: p.serie || '', loja: p.loja || '', notas_privadas: p.notas_privadas || '', motivo: p.motivo || '', avaliacao: p.avaliacao || null, fiel: p.fiel || null });
    D.salvarPeca = async p => { const v = {}; CP.forEach(c => { if (p[c] !== undefined) v[c] = p[c]; }); const r = ver(p.id ? await sb.from('pecas').update(v).eq('id', p.id).select().single() : await sb.from('pecas').insert(v).select().single()); ver(await sb.from('pecas_privado').upsert({ peca_id: r.id, ...priv(p) })); return { ...r, ...priv(p) }; };
    D.excluirPeca = async p => { if (p.fotos?.length) await sb.storage.from('fotos').remove(p.fotos.map(f => f.caminho)); ver(await sb.from('pecas').delete().eq('id', p.id)); };
    D.guardarFoto = async (p, arq) => { const id = uid(), b = await reduzir(arq, ...(p.id === 'uso' ? [1000, 110e3] : [1400, 230e3]), 'image/webp'), caminho = `${['perfil', 'reuniao', 'uso'].includes(p.id) ? eu.id : 'pecas'}/${p.id}/${id}.${b.type === 'image/webp' ? 'webp' : 'jpg'}`; const r = await sb.storage.from('fotos').upload(caminho, b, { contentType: b.type }); if (r.error) throw new Error(/row-level|policy|Unauthorized/i.test(r.error.message || '') ? (p.id === 'uso' ? 'Você já usou as 10 fotos deste mês. Dá para registrar sem foto.' : 'Você chegou ao limite de fotos do site gratuito. Apague alguma antes de enviar outra.') : traduz(r.error)); return { id, caminho }; };
    D.apagarFoto = async f => ver(await sb.storage.from('fotos').remove([f.caminho]));
    D.urlFoto = async f => { const c = urls.get(f.caminho); if (c && c.ate > Date.now()) return c.u; const u = ver(await sb.storage.from('fotos').createSignedUrl(f.caminho, 3600)).signedUrl; urls.set(f.caminho, { u, ate: Date.now() + 3e6 }); return u; };
    /* diário de uso, pitacos, relógio da casa, vitrine, contato */
    D.fotosMes = 10; const usoDe = u => ({ ...u, foto: u.foto ? { id: u.id, caminho: u.foto } : null });
    D.usos = async () => (await tudo('usos')).map(usoDe);
    D.marcarUso = async (v, arq) => { const r = await sb.from('usos').insert({ peca_id: v.peca_id, data: v.data, nota: v.nota || '' }).select().single(); if (r.error) throw new Error(r.error.code === '23505' ? 'Este relógio já está marcado nesse dia.' : traduz(r.error)); if (!arq) return usoDe(r.data); try { const f = await D.guardarFoto({ id: 'uso' }, arq); return usoDe(ver(await sb.from('usos').update({ foto: f.caminho }).eq('id', r.data.id).select().single())); } catch (e) { await sb.from('usos').delete().eq('id', r.data.id); throw e; } };
    D.desmarcarUso = async u => { ver(await sb.from('usos').delete().eq('id', u.id)); if (u.foto) await D.apagarFoto(u.foto).catch(() => { }); };
    D.pitacos = async () => ver(await sb.rpc('pitacos_lista')) || []; D.darPitaco = async v => ver(await sb.rpc('dar_pitaco', { p_parte: v.parte, p_opcao: v.opcao || '', p_texto: v.texto || '' }));
    D.votar = async (p, v) => ver(await sb.rpc('votar_pitaco', { p_pitaco: p.id, p_voto: v })); D.apagarPitaco = async p => ver(await sb.rpc('apagar_pitaco', { p_pitaco: p.id }));
    D.copa = async () => ver(await sb.rpc('copa_dados')); D.rascunhoCopa = async (c, e) => ver(await sb.rpc('copa_rascunho', { p_semana: c.id, p_escolhas: e })); D.registrarCopa = async (c, e) => ver(await sb.rpc('copa_registrar', { p_semana: c.id, p_escolhas: e })); D.verVotoCopa = async (c, p) => ver(await sb.rpc('copa_ver', { p_semana: c.id, p_perfil: p })); D.editarCopa = async (c, t, g) => ver(await sb.rpc('copa_editar', { p_mes: c.id, p_titulo: t, p_dados: { grupos: g } }));
    D.casa = async () => ver(await sb.rpc('casa_atual')); D.mudarCasa = async (config, descricao, p) => ver(await sb.rpc('mudar_casa', { p_config: config || null, p_descricao: descricao || '', p_pitaco: p ? p.id : null }));
    D.vitrine = async () => ver(await sb.rpc('vitrine')) || []; D.contatar = async v => ver(await sb.rpc('enviar_contato', { p_nome: v.nome, p_email: v.email, p_assunto: v.assunto, p_mensagem: v.mensagem }));
    D.contatos = async () => ver(await sb.from('contatos').select('*').order('criado_em', { ascending: false }).limit(100)); D.apagarContato = async id => ver(await sb.from('contatos').delete().eq('id', id)); D.hospedagem = async () => ver(await sb.rpc('uso_hospedagem'));
    /* busca de relógios: a função "procurar" roda no Supabase */
    D.procurar = async v => { const { data, error } = await sb.functions.invoke('procurar', { body: v }); if (error) { let j = null; try { j = await error.context.json(); } catch (e) { } if (j?.erro) throw new Error(j.erro); throw new Error(error.context?.status === 404 ? 'A busca na internet ainda não foi ligada neste site. Cole o texto da página ou preencha à mão.' : 'A busca na internet não respondeu. Tente de novo, ou cole o texto da página.'); } return (data?.paginas || []).map(p => ({ url: String(p.url || ''), titulo: String(p.titulo || ''), texto: String(p.texto || '') })); };
    D.validarModelo = async (id, fonte, manual) => ver(await sb.rpc('validar_modelo', { p_modelo: id, p_fonte: fonte || '', p_manual: !!manual }));
    /* base de modelos em texto, e o 3D que nasce da primeira foto */
    D.base = { total: async () => ver(await sb.rpc('base_total')), buscar: async (q, desde) => ver(await sb.rpc('base_buscar', { p_q: q, p_desde: desde || 0 })), usar: async id => ver(await sb.rpc('base_usar', { p_id: id })) };
    D.modelo3d = async (id, receita) => ver(await sb.rpc('modelo_3d', { p_modelo: id, p_receita: receita }));
    /* pedido de entrada, votação e e-mails */
    D.pedirEntrada = async v => ver(await sb.rpc('pedir_entrada', { p_dados: v })); D.meuPedido = async () => ver(await sb.rpc('meu_pedido')); D.indicar = async (n, c) => ver(await sb.rpc('indicar_membro', { p_nome: n, p_contato: c || '' })); D.apagarPedido = async () => ver(await sb.rpc('apagar_pedido'));
    D.pedidos = async () => ver(await sb.rpc('pedidos_lista')) || []; D.decidirPedido = async (id, s) => ver(await sb.rpc('decidir_pedido', { p_perfil: id, p_aceitar: s })); D.apadrinhar = async (id, m) => ver(await sb.rpc('escolher_padrinho', { p_perfil: id, p_membro: m }));
    D.entradas = async () => ver(await sb.rpc('entradas')); D.responderIndicacao = async (id, s) => ver(await sb.rpc('responder_indicacao', { p_perfil: id, p_sim: s })); D.votarPedido = async (id, s) => ver(await sb.rpc('votar_pedido', { p_perfil: id, p_sim: s })); D.backup = async nova => ver(await sb.rpc('backup_situacao', { p_nova: !!nova })); D.correio = async (site, trocar) => ver(await sb.rpc('correio_situacao', { p_site: site || null, p_trocar: !!trocar }));
    /* reuniões */
    D.reunioes = async () => {
      const [a, p, f, c] = await Promise.all([sb.from('reunioes').select('*').limit(500), sb.from('reunioes_presencas').select('*').order('criado_em').limit(1000), sb.from('reunioes_fotos').select('*').order('criado_em').limit(1000), sb.from('reunioes_comentarios').select('*').order('criado_em').limit(1000)]);
      if (a.error && /42P01|PGRST205/.test(a.error.code || '')) { D.semReunioes = true; return []; } const P = ver(p), F = ver(f), C = ver(c), de = (l, id) => l.filter(x => x.reuniao_id === id); return ver(a).map(r => ({ ...r, presentes: de(P, r.id), fotos: de(F, r.id), comentarios: de(C, r.id) }));
    };
    D.salvarReuniao = async r => { const v = {}; ['titulo', 'data', 'local', 'notas'].forEach(k => { if (r[k] !== undefined) v[k] = r[k]; }); return ver(r.id ? await sb.from('reunioes').update(v).eq('id', r.id).select().single() : await sb.from('reunioes').insert(v).select().single()); };
    D.excluirReuniao = async r => { ver(await sb.from('reunioes').delete().eq('id', r.id)); if (r.fotos.length) await sb.storage.from('fotos').remove(r.fotos.map(f => f.caminho)); };
    D.porPresenca = async (r, l) => { for (const p of l) ver(await sb.from('reunioes_presencas').insert({ reuniao_id: r.id, perfil_id: p.perfil_id || null, nome: p.nome || '' })); };
    D.tirarPresenca = async (r, id) => ver(await sb.from('reunioes_presencas').delete().eq('id', id));
    D.porFotoReuniao = async (r, arq) => { const f = await D.guardarFoto({ id: 'reuniao' }, arq); try { ver(await sb.from('reunioes_fotos').insert({ reuniao_id: r.id, caminho: f.caminho })); } catch (e) { await D.apagarFoto(f).catch(() => { }); throw e; } };
    D.tirarFotoReuniao = async (r, f) => { ver(await sb.from('reunioes_fotos').delete().eq('id', f.id)); await D.apagarFoto(f).catch(() => { }); };
    D.comentar = async (r, texto) => ver(await sb.from('reunioes_comentarios').insert({ reuniao_id: r.id, texto }));
    D.tirarComentario = async (r, id) => ver(await sb.from('reunioes_comentarios').delete().eq('id', id));
    /* trocas: a leitura vem das tabelas; toda mudança passa por função do banco */
    D.trocas = async () => { const [a, b] = await Promise.all([sb.from('trocas').select('*').order('atualizado_em', { ascending: false }).limit(300), sb.from('trocas_lances').select('*').order('id').limit(1000)]); if (a.error && /42P01|PGRST205/.test(a.error.code || '')) { D.semTrocas = true; return []; } const l = ver(b); return ver(a).map(t => ({ ...t, lances: l.filter(x => x.troca_id === t.id).sort((x, y) => x.id - y.id) })).filter(t => t.lances.length); };
    D.proporTroca = async v => ver(await sb.rpc('propor_troca', { p_para: v.para, p_dou: v.dou, p_quero: v.quero, p_dou_um: !!v.dou_um, p_quero_um: !!v.quero_um, p_mensagem: v.mensagem || '' }));
    D.responderTroca = async (id, acao, v = {}) => ver(await sb.rpc('responder_troca', { p_troca: id, p_acao: acao, p_dou: v.dou || null, p_quero: v.quero || null, p_dou_um: !!v.dou_um, p_quero_um: !!v.quero_um, p_mensagem: v.mensagem || '' }));
    return D;
  }
  window.Dados = cfg.supabaseUrl && cfg.supabaseChave ? confraria() : pessoal();
  window.Dados.paraTexto = paraTexto;
})();
