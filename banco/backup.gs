// Confraria do Tempo: backup semanal do site no seu Google Drive.
// Guarde só para você: a chave abaixo permite ler todos os dados do site.
const BANCO = __BANCO__;
const PUBLICA = __PUBLICA__;
const CHAVE = __CHAVE__;
const SITE = __SITE__;
const AVISAR = __AVISAR__;

const PASTA = 'Backup Confraria do Tempo';
const COPIAS = 8;        // cópias semanais guardadas
const COPIAS_BASE = 3;   // cópias mensais da base de modelos
const DIAS_FOTO = 56;    // a foto apagada no site fica mais 8 semanas aqui
const LIMITE = 240000;   // o Google encerra o script em 6 minutos: aos 4, ele para e continua depois

// Escolha "ligar" no alto da tela e clique em Executar. É só uma vez.
function ligar() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('fazerBackup').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(3).inTimezone('America/Fortaleza').create();
  fazerBackup();
}

// Roda todo domingo de madrugada. Você também pode executar quando quiser.
function fazerBackup() {
  PropertiesService.getScriptProperties().deleteProperty('voltas');
  rodar(false);
}
function continuar() { rodar(true); }

function rodar(seguindo) {
  const trava = LockService.getScriptLock();
  if (!trava.tryLock(5000)) return;
  const memo = PropertiesService.getScriptProperties(), inicio = Date.now(), falta = () => Date.now() - inicio > LIMITE;
  try {
    ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'continuar').forEach(t => ScriptApp.deleteTrigger(t));
    const raiz = abrirPasta();
    if (!seguindo) memo.setProperty('resumo', JSON.stringify(copiarTabelas(raiz)));
    const resumo = JSON.parse(memo.getProperty('resumo') || '{}');
    const pronto = copiarFotos(raiz, resumo, falta) && copiarBase(raiz, resumo, () => Date.now() - inicio > LIMITE / 2);
    if (!pronto) {
      const v = Number(memo.getProperty('voltas') || 0) + 1;
      if (v > 30) throw new Error('O backup não terminou depois de 30 tentativas.');
      memo.setProperty('voltas', String(v));
      ScriptApp.newTrigger('continuar').timeBased().after(60000).create();
      return;
    }
    // só agora, com a cópia nova conferida, as antigas saem
    limpar(raiz, /^confraria-\d{4}-\d{2}-\d{2}\.zip$/, COPIAS);
    limpar(raiz, /^base-modelos-\d{4}-\d{2}\.zip$/, COPIAS_BASE);
    chamar({ p_parte: 'feito', p_info: resumo });
    console.log('Backup completo: ' + JSON.stringify(resumo));
  } catch (e) {
    const erro = String(e && e.message || e).split(CHAVE).join('[chave]').slice(0, 500);
    MailApp.sendEmail({ to: AVISAR, subject: 'O backup da Confraria do Tempo falhou', name: 'Confraria do Tempo',
      body: 'O backup de hoje não terminou.\n\nErro: ' + erro + '\n\nAs cópias anteriores continuam guardadas. Para tentar de novo, abra o script em https://script.google.com, escolha "fazerBackup" e clique em Executar.' });
    throw new Error(erro);
  } finally { trava.releaseLock(); }
}

/* ---------- conversa com o site ---------- */
function buscar(url, opcoes) {
  let erro = '';
  for (let i = 0; i < 4; i++) {
    if (i) Utilities.sleep(2000 * i);
    let r; try { r = UrlFetchApp.fetch(url, Object.assign({ muteHttpExceptions: true }, opcoes)); } catch (e) { erro = 'sem conexão com o site (' + String(e.message || e).slice(0, 120) + ')'; continue; }
    const c = r.getResponseCode(); if (c < 300) return r;
    erro = 'resposta ' + c + ': ' + r.getContentText().slice(0, 200);
    if (c < 500 && c !== 429) break;
  }
  throw new Error(erro);
}
function chamar(dados) {
  return JSON.parse(buscar(BANCO + '/rest/v1/rpc/backup', { method: 'post', contentType: 'application/json', headers: { apikey: PUBLICA }, payload: JSON.stringify(Object.assign({ p_chave: CHAVE }, dados)) }).getContentText());
}

/* ---------- pasta ---------- */
function abrirPasta() {
  const memo = PropertiesService.getScriptProperties(), id = memo.getProperty('pasta'); let p = null;
  if (id) { try { p = DriveApp.getFolderById(id); if (p.isTrashed()) p = null; } catch (e) { p = null; } }
  if (!p) { p = DriveApp.createFolder(PASTA); memo.setProperty('pasta', p.getId()); }
  const dono = p.getOwner() ? p.getOwner().getEmail() : '', outros = p.getEditors().concat(p.getViewers()).filter(u => u.getEmail() !== dono);
  if (p.getSharingAccess() !== DriveApp.Access.PRIVATE || outros.length)
    throw new Error('A pasta "' + PASTA + '" está compartilhada. Ela guarda telefone e endereço de membros: remova o compartilhamento no Google Drive e execute de novo.');
  return p;
}
function subpasta(pai, nome) { const i = pai.getFoldersByName(nome); return i.hasNext() ? i.next() : pai.createFolder(nome); }
function gravar(pasta, nome, conteudos) {
  const antigos = [], i = pasta.getFilesByName(nome); while (i.hasNext()) antigos.push(i.next());
  const novo = pasta.createFile(Utilities.zip(conteudos.map(c => Utilities.newBlob(c[1], 'text/plain', c[0])), nome));
  return { novo, trocar: () => antigos.forEach(f => f.setTrashed(true)) };
}
function limpar(pasta, padrao, quantas) {
  const l = [], i = pasta.getFiles(); while (i.hasNext()) { const f = i.next(); if (padrao.test(f.getName())) l.push(f); }
  l.sort((a, b) => a.getName() < b.getName() ? 1 : -1).slice(quantas).forEach(f => f.setTrashed(true));
}

/* ---------- tabelas: uma cópia por semana ---------- */
function copiarTabelas(raiz) {
  const d = chamar({ p_parte: 'tabelas' }), dia = Utilities.formatDate(new Date(), 'America/Fortaleza', 'yyyy-MM-dd');
  if (!d.contas || !d.contas.length || !d.tabelas.perfis || !d.tabelas.perfis.length) throw new Error('O site respondeu sem nenhum membro. Nada foi gravado.');
  let banco = ''; try { banco = buscar(SITE + 'banco/banco.sql').getContentText(); } catch (e) { banco = '-- Não foi possível baixar hoje. Use o arquivo banco/banco.sql do repositório do site no GitHub.'; }
  const g = gravar(raiz, 'confraria-' + dia + '.zip', [['LEIA-ME.txt', leiaMe(dia)], ['1-banco.sql', banco], ['2-restaurar.sql', restaurar(d)], ['3-base-antes.sql', BASE_ANTES], ['4-base-depois.sql', BASE_DEPOIS], ['dados.json', JSON.stringify(d)]]);
  // abre a cópia recém-gravada e confere linha por linha
  const volta = Utilities.unzip(g.novo.getBlob().setContentType('application/zip')).filter(b => b.getName() === 'dados.json')[0];
  if (!volta || volta.getDataAsString('UTF-8') !== JSON.stringify(d)) { g.novo.setTrashed(true); throw new Error('A cópia gravada no Drive não confere com os dados do site.'); }
  g.trocar();
  const n = k => (d.tabelas[k] || []).length; let linhas = 0; Object.keys(d.tabelas).forEach(k => linhas += n(k));
  return { dia, membros: n('perfis'), pecas: n('pecas'), linhas, tabelas: Object.keys(d.tabelas).length };
}

/* ---------- fotos: só as novas ---------- */
function copiarFotos(raiz, resumo, falta) {
  const lista = chamar({ p_parte: 'fotos' }), fotos = subpasta(raiz, 'fotos'), tem = {}, hoje = new Date().toISOString().slice(0, 10);
  const andar = (p, cam) => {
    const i = p.getFiles(); while (i.hasNext()) { const f = i.next(); tem[cam + f.getName()] = f; }
    const j = p.getFolders(); while (j.hasNext()) { const s = j.next(); andar(s, cam + s.getName() + '/'); }
  };
  andar(fotos, '');
  const pastas = {}, noSite = {};
  for (const x of lista) {
    noSite[x.c] = 1; const f = tem[x.c];
    if (f && (x.t === null || f.getSize() === x.t)) { if (f.getDescription()) f.setDescription(''); continue; }
    if (falta()) return false;
    const partes = x.c.split('/'), nome = partes.pop(), cam = partes.join('/');
    let b; try { b = buscar(BANCO + '/storage/v1/object/authenticated/fotos/' + x.c.split('/').map(encodeURIComponent).join('/'), { headers: { apikey: PUBLICA, 'x-backup-chave': CHAVE } }).getBlob(); } catch (e) {
      if (chamar({ p_parte: 'fotos' }).some(y => y.c === x.c)) throw new Error('foto ' + x.c + ', ' + e.message); continue;  // apagada no site agora há pouco
    }
    if (x.t !== null && b.getBytes().length !== x.t) throw new Error('A foto ' + x.c + ' veio incompleta.');
    if (!pastas[cam]) pastas[cam] = partes.reduce(subpasta, fotos);
    pastas[cam].createFile(b.setName(nome)); if (f) f.setTrashed(true);
  }
  // apagada no site: marca a data e, depois de 8 semanas, apaga aqui também
  Object.keys(tem).filter(c => !noSite[c]).forEach(c => {
    const f = tem[c], m = /apagada do site em (\d{4}-\d{2}-\d{2})/.exec(f.getDescription() || '');
    if (!m) f.setDescription('apagada do site em ' + hoje); else if (Date.now() - new Date(m[1]).getTime() > DIAS_FOTO * 864e5) f.setTrashed(true);
  });
  resumo.fotos = lista.length; return true;
}

/* ---------- base de modelos: uma cópia por mês ---------- */
const COLUNAS = ['id', 'marca', 'nome', 'referencia', 'estilo', 'movimento', 'calibre', 'diametro', 'espessura', 'lug', 'material', 'resistencia', 'descricao', 'render', 'fonte', 'chave', 'busca'];
function copiarBase(raiz, resumo, falta) {
  const nome = 'base-modelos-' + Utilities.formatDate(new Date(), 'America/Fortaleza', 'yyyy-MM') + '.zip';
  if (raiz.getFilesByName(nome).hasNext()) return true;
  if (falta()) return false;
  const cel = v => v === null || v === undefined ? '' : '"' + (typeof v === 'object' ? JSON.stringify(v) : String(v)).replace(/"/g, '""') + '"';
  const linhas = [COLUNAS.join(',')]; let apos = 0;
  for (; ;) {
    const l = chamar({ p_parte: 'base', p_apos: apos }); if (!l.length) break;
    const nova = Object.keys(l[0]).filter(c => COLUNAS.indexOf(c) < 0); if (nova.length) throw new Error('A base de modelos ganhou colunas novas (' + nova.join(', ') + '). Gere de novo o código do backup no site.');
    l.forEach(x => linhas.push(COLUNAS.map(c => cel(x[c])).join(','))); apos = l[l.length - 1].id;
  }
  gravar(raiz, nome, [['base_modelos.csv', linhas.join('\n') + '\n']]);
  resumo.base = linhas.length - 1; return true;
}

/* ---------- arquivos para restaurar ---------- */
const texto = v => "'" + String(v).replace(/'/g, "''") + "'";
function restaurar(d) {
  const m = '$r' + Utilities.getUuid().replace(/-/g, '') + '$', s = [];
  s.push('-- Restaura os dados da Confraria do Tempo. Rode só em um projeto NOVO, depois do 1-banco.sql.', 'begin;',
    'do ' + m + " begin if exists (select 1 from public.perfis) or exists (select 1 from auth.users) then raise exception 'Este banco já tem membros. Restaure em um projeto novo.'; end if; end " + m + ';',
    'set local session_replication_role = replica;  -- os gatilhos ficam parados enquanto os dados entram',
    "create temp table contas_backup on commit drop as select * from jsonb_to_recordset(" + texto(JSON.stringify(d.contas)) + "::jsonb) x(id uuid, email text, criado_em timestamptz, confirmado_em timestamptz);",
    "insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, confirmation_token, recovery_token, email_change_token_new, email_change, raw_app_meta_data, raw_user_meta_data, created_at, updated_at) select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email, '', coalesce(confirmado_em, criado_em), '', '', '', '', '{\"provider\":\"email\",\"providers\":[\"email\"]}', '{}', criado_em, now() from contas_backup;",
    "insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at, last_sign_in_at) select id::text, id, jsonb_build_object('sub', id, 'email', email, 'email_verified', true, 'phone_verified', false), 'email', criado_em, now(), now() from contas_backup;");
  Object.keys(d.tabelas).forEach(t => {
    const l = d.tabelas[t]; if (!l.length) return;
    const c = Object.keys(l[0]).map(x => '"' + x.replace(/"/g, '""') + '"').join(', '), q = '"' + t.replace(/"/g, '""') + '"';
    s.push('do ' + m + ' begin if to_regclass(' + texto('public.' + q) + ") is null then raise notice 'Tabela antiga, sem uso: %', " + texto(t) + '; return; end if;\n  delete from public.' + q + ';\n  insert into public.' + q + ' (' + c + ') overriding system value select ' + c + ' from jsonb_populate_recordset(null::public.' + q + ', ' + texto(JSON.stringify(l)) + '::jsonb);\nend ' + m + ';');
  });
  s.push('do ' + m + " declare r record; n bigint; begin for r in select c.relname t, a.attname c from pg_attribute a join pg_class c on c.oid = a.attrelid where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and a.attidentity <> '' loop execute format('select coalesce(max(%I), 0) + 1 from public.%I', r.c, r.t) into n; perform setval(pg_get_serial_sequence(format('public.%I', r.t), r.c), n, false); end loop; end " + m + ';', 'commit;',
    "select (select count(*) from auth.users) as contas, (select count(*) from public.perfis) as membros, (select count(*) from public.pecas) as pecas;  -- esperado: " + d.contas.length + ', ' + d.tabelas.perfis.length + ', ' + (d.tabelas.pecas || []).length);
  return s.join('\n') + '\n';
}
const BASE_ANTES = '-- Cria uma tabela de passagem. Depois de rodar, importe o base_modelos.csv nela (Table Editor > base_entrada > Insert > Import data from CSV).\ncreate table public.base_entrada (' + COLUNAS.map(c => c + ' text').join(', ') + ');\nalter table public.base_entrada enable row level security;\nrevoke all on public.base_entrada from anon, authenticated;\n';
const BASE_DEPOIS = (() => {
  const num = { id: 'integer', diametro: 'numeric', espessura: 'numeric', lug: 'numeric', resistencia: 'integer', fonte: 'smallint' };
  return '-- Passa os modelos para a tabela definitiva e apaga a de passagem.\nbegin;\ninsert into public.base_modelos (' + COLUNAS.join(', ') + ') select ' + COLUNAS.map(c => num[c] ? "nullif(" + c + ", '')::" + num[c] : c === 'render' ? "coalesce(nullif(render, ''), '{\"espera\":1}')::jsonb" : 'coalesce(' + c + ", '')").join(', ') + ' from public.base_entrada on conflict (id) do nothing;\ndrop table public.base_entrada;\ncommit;\nselect count(*) as modelos from public.base_modelos;\n';
})();
function leiaMe(dia) {
  return ['BACKUP DA CONFRARIA DO TEMPO, ' + dia.split('-').reverse().join('/'), '', 'Este arquivo tem telefone, endereço e e-mail de membros. Não compartilhe.', '',
    'PARA CONSULTAR UM DADO', 'Abra o dados.json. Cada tabela do site está lá, com todas as linhas.', '',
    'PARA RESTAURAR O SITE INTEIRO', 'Faça em um projeto NOVO do Supabase, nunca por cima do atual.',
    '1. Crie o projeto em https://supabase.com/dashboard. No SQL Editor, cole e rode o 1-banco.sql.',
    '2. Cole e rode o 2-restaurar.sql. No fim ele mostra quantos membros e peças entraram.',
    '3. Em Storage > fotos, envie as pastas que estão dentro de "fotos", no Google Drive, mantendo os nomes.',
    '4. Base de modelos: rode o 3-base-antes.sql, importe o base_modelos.csv (está no base-modelos-ANO-MÊS.zip mais recente) na tabela base_entrada e rode o 4-base-depois.sql.',
    '5. No config.js do site, troque o endereço e a chave pública pelos do projeto novo.',
    '6. Em Authentication > URL Configuration, ponha o endereço do site. Em Providers > Email, deixe "Confirm email" desligado.',
    '7. Configure de novo o SMTP do Gmail e o modelo "Reset password".',
    '8. Entre no site, abra Administração e ligue de novo os e-mails automáticos e o backup. Publique de novo a função "procurar", com a chave da busca na internet.', '',
    'O QUE NÃO VEM NO BACKUP', '- Senhas: cada membro cria uma nova em "Esqueci a senha", com o mesmo e-mail.', '- Chaves e configurações do Supabase (SMTP, modelo do e-mail, chave da busca).', '- Fila de e-mails e histórico de buscas, que são temporários.', '- O código do site, que está no GitHub.', ''].join('\r\n');
}
