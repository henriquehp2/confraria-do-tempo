-- Confraria do Tempo: banco de dados (Supabase / Postgres)
-- Cole tudo no SQL Editor do Supabase e clique em Run. Pode ser executado mais de uma vez.

create table if not exists public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '' check (char_length(nome) <= 80),
  cidade text not null default '' check (char_length(cidade) <= 80),
  sobre text not null default '' check (char_length(sobre) <= 600),
  foto jsonb check (foto is null or pg_column_size(foto) < 1000),
  destaque text not null default '' check (char_length(destaque) <= 80),
  vistos jsonb check (vistos is null or pg_column_size(vistos) < 20000),
  maleta jsonb check (maleta is null or pg_column_size(maleta) < 1000),
  aprovado boolean not null default false,
  admin boolean not null default false,
  criado_em timestamptz not null default now()
);

create table if not exists public.modelos (
  id uuid primary key default gen_random_uuid(),
  autor uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  marca text not null check (char_length(marca) between 1 and 80),
  nome text not null check (char_length(nome) between 1 and 120),
  referencia text not null default '' check (char_length(referencia) <= 80),
  estilo text not null default 'Outro',
  movimento text not null default 'Outro',
  calibre text not null default '',
  diametro numeric, altura numeric, espessura numeric, lug numeric, lugalug numeric,
  material text not null default '',
  resistencia integer, ano integer,
  descricao text not null default '' check (char_length(descricao) <= 2000),
  render jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now()
);

create table if not exists public.pecas (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  modelo_id text not null,
  situacao text not null default 'colecao' check (situacao in ('colecao','desejo','passado')),
  apelido text not null default '' check (char_length(apelido) <= 120),
  estado text not null default '',
  adquirido_em date,
  revisao_em date,
  notas text not null default '' check (char_length(notas) <= 4000),
  autenticidade text not null default '',
  ano_fab text not null default '' check (char_length(ano_fab) <= 120),
  visivel boolean not null default true,
  fotos jsonb not null default '[]'::jsonb,
  capa text not null default '' check (char_length(capa) <= 60),
  para_troca boolean not null default false,
  publica boolean not null default true,
  usos text[] not null default '{}',
  criado_em timestamptz not null default now()
);
-- degrau na vitrine dos desejados: vazio para o que não é desejo
alter table public.pecas add column if not exists prazo text not null default '' check (prazo in ('', 'curto', 'medio', 'longo', 'sonho'));
create index if not exists pecas_dono on public.pecas(dono);
create index if not exists pecas_modelo on public.pecas(modelo_id);

-- Valores, número de série, loja e anotações privadas ficam separados: só o dono lê.
create table if not exists public.pecas_privado (
  peca_id uuid primary key references public.pecas(id) on delete cascade,
  valor_pago numeric,
  valor_estimado numeric,
  avaliacao jsonb check (avaliacao is null or pg_column_size(avaliacao) < 20000),
  fiel jsonb check (fiel is null or pg_column_size(fiel) < 4000),
  serie text not null default '',
  loja text not null default '',
  motivo text not null default '' check (char_length(motivo) <= 1000),
  notas_privadas text not null default '' check (char_length(notas_privadas) <= 6000)
);

-- Para quem já tinha criado o banco com a primeira versão deste arquivo
alter table public.perfis add column if not exists foto jsonb, add column if not exists destaque text not null default '', add column if not exists vistos jsonb, add column if not exists maleta jsonb;
-- Categorias novas: converte os nomes antigos
update public.modelos set estilo = case estilo when 'Social' then 'Dress' when 'Mergulho' then 'Diver' when 'Aviador' then 'Pilot' when 'Smartwatch' then 'Smart' else 'Outro' end where estilo in ('Social','Mergulho','Aviador','Smartwatch','Casual','Campo','Esportivo');
alter table public.modelos add column if not exists lugalug numeric, add column if not exists material text not null default '';
alter table public.pecas add column if not exists publica boolean not null default true, add column if not exists usos text[] not null default '{}', add column if not exists para_troca boolean not null default false, add column if not exists capa text not null default '', add column if not exists autenticidade text not null default '', add column if not exists ano_fab text not null default '';
alter table public.pecas_privado add column if not exists valor_estimado numeric, add column if not exists avaliacao jsonb, add column if not exists fiel jsonb, add column if not exists loja text not null default '', add column if not exists motivo text not null default '', add column if not exists notas_privadas text not null default '';

-- Quem é aprovado / administrador
create or replace function public.eu_aprovado() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.perfis where id = auth.uid() and aprovado) $$;

create or replace function public.eu_admin() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.perfis where id = auth.uid() and admin and aprovado) $$;

-- Perfil criado junto com a conta. A primeira conta vira administradora.
create or replace function public.novo_confrade() returns trigger
language plpgsql security definer set search_path = '' as $$
declare primeiro boolean;
begin
  perform pg_advisory_xact_lock(71001);
  select not exists (select 1 from public.perfis) into primeiro;
  insert into public.perfis (id, nome, aprovado, admin)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'nome', ''), 80), primeiro, primeiro);
  return new;
end $$;
drop trigger if exists ao_criar_conta on auth.users;
create trigger ao_criar_conta after insert on auth.users for each row execute function public.novo_confrade();

create or replace function public.definir_aprovacao(alvo uuid, valor boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.eu_admin() then raise exception 'Só a administração pode aprovar confrades.'; end if;
  if alvo = auth.uid() then raise exception 'Você não pode alterar a sua própria aprovação.'; end if;
  if valor and exists (select 1 from public.pedidos where perfil_id = alvo and situacao <> 'aprovado') then perform public.pedido_encerrar(alvo, 'aprovado'); return; end if;
  update public.perfis set aprovado = valor where id = alvo;
end $$;

-- Um modelo em uso numa coleção não pode ser apagado
create or replace function public.protege_modelo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.pecas where modelo_id = old.id::text) then
    raise exception 'Este modelo está em uma coleção e não pode ser apagado.';
  end if;
  return old;
end $$;
drop trigger if exists ao_apagar_modelo on public.modelos;
create trigger ao_apagar_modelo before delete on public.modelos for each row execute function public.protege_modelo();

-- Regras de acesso
alter table public.perfis enable row level security;
alter table public.modelos enable row level security;
alter table public.pecas enable row level security;
alter table public.pecas_privado enable row level security;

drop policy if exists perfis_ler on public.perfis;
create policy perfis_ler on public.perfis for select to authenticated using (id = auth.uid() or public.eu_admin() or (aprovado and public.eu_aprovado()));
drop policy if exists perfis_editar on public.perfis;
create policy perfis_editar on public.perfis for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists modelos_ler on public.modelos;
create policy modelos_ler on public.modelos for select to authenticated using (public.eu_aprovado());
drop policy if exists modelos_criar on public.modelos;
create policy modelos_criar on public.modelos for insert to authenticated with check (public.eu_aprovado() and autor = auth.uid());
drop policy if exists modelos_editar on public.modelos;
create policy modelos_editar on public.modelos for update to authenticated using (public.eu_aprovado() and (autor = auth.uid() or public.eu_admin())) with check (public.eu_aprovado());
drop policy if exists modelos_apagar on public.modelos;
create policy modelos_apagar on public.modelos for delete to authenticated using (public.eu_aprovado() and (autor = auth.uid() or public.eu_admin()));

drop policy if exists pecas_ler on public.pecas;
create policy pecas_ler on public.pecas for select to authenticated using (public.eu_aprovado() and (dono = auth.uid() or visivel));
drop policy if exists pecas_criar on public.pecas;
create policy pecas_criar on public.pecas for insert to authenticated with check (public.eu_aprovado() and dono = auth.uid());
drop policy if exists pecas_editar on public.pecas;
create policy pecas_editar on public.pecas for update to authenticated using (public.eu_aprovado() and dono = auth.uid()) with check (dono = auth.uid());
drop policy if exists pecas_apagar on public.pecas;
create policy pecas_apagar on public.pecas for delete to authenticated using (dono = auth.uid());

drop policy if exists privado_dono on public.pecas_privado;
create policy privado_dono on public.pecas_privado for all to authenticated
  using (exists (select 1 from public.pecas p where p.id = peca_id and p.dono = auth.uid()))
  with check (exists (select 1 from public.pecas p where p.id = peca_id and p.dono = auth.uid()));

-- Permissões explícitas (projetos novos do Supabase exigem). Visitante sem conta não acessa nada.
revoke all on public.perfis, public.modelos, public.pecas, public.pecas_privado from anon, authenticated;
grant usage on schema public to authenticated;
grant select on public.perfis to authenticated;
grant update (nome, cidade, sobre, foto, destaque, vistos, maleta) on public.perfis to authenticated;
grant select, delete on public.modelos to authenticated;
grant insert (id, autor, marca, nome, referencia, estilo, movimento, calibre, diametro, altura, espessura, lug, lugalug, material, resistencia, ano, descricao, render) on public.modelos to authenticated;
grant update (marca, nome, referencia, estilo, movimento, calibre, diametro, altura, espessura, lug, lugalug, material, resistencia, ano, descricao, render) on public.modelos to authenticated;
grant select, insert, update, delete on public.pecas, public.pecas_privado to authenticated;
revoke execute on function public.definir_aprovacao(uuid, boolean), public.eu_aprovado(), public.eu_admin(), public.novo_confrade(), public.protege_modelo() from public, anon;
grant execute on function public.definir_aprovacao(uuid, boolean), public.eu_aprovado(), public.eu_admin() to authenticated;

-- Trocas entre confrades. A tabela só é lida pelas duas partes e só muda pelas funções abaixo,
-- que conferem de quem é cada peça, de quem é a vez e se a peça continua disponível.
create table if not exists public.trocas (
  id uuid primary key default gen_random_uuid(),
  de uuid not null references public.perfis(id) on delete cascade,
  para uuid not null references public.perfis(id) on delete cascade,
  status text not null default 'aberta' check (status in ('aberta','aceita','recusada','cancelada','concluida')),
  vez uuid,
  resposta text not null default '' check (char_length(resposta) <= 600),
  fechado jsonb,
  registrou_de boolean not null default false,
  registrou_para boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  check (de <> para)
);
create index if not exists trocas_de on public.trocas(de);
create index if not exists trocas_para on public.trocas(para);

create table if not exists public.trocas_lances (
  id bigint generated always as identity primary key,
  troca_id uuid not null references public.trocas(id) on delete cascade,
  autor uuid not null references public.perfis(id) on delete cascade,
  dou jsonb not null,
  quero jsonb not null,
  dou_um boolean not null default false,
  quero_um boolean not null default false,
  mensagem text not null default '' check (char_length(mensagem) <= 600),
  criado_em timestamptz not null default now()
);
create index if not exists lances_troca on public.trocas_lances(troca_id);

-- Confere as peças de um lado e devolve um retrato delas
create or replace function public.troca_itens(ids uuid[], de_quem uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare n integer; r jsonb;
begin
  n := coalesce(array_length(ids, 1), 0);
  if n < 1 then raise exception 'Escolha pelo menos uma peça de cada lado.'; end if;
  if n > 10 then raise exception 'Escolha até 10 peças de cada lado.'; end if;
  if (select count(distinct x) from unnest(ids) x) <> n then raise exception 'Há uma peça repetida na proposta.'; end if;
  if exists (select 1 from public.trocas t, jsonb_each(t.fechado) l, jsonb_array_elements(l.value) i where t.status = 'aceita' and (i->>'id')::uuid = any(ids)) then
    raise exception 'Uma das peças já está em um acordo de troca.';
  end if;
  select jsonb_agg(jsonb_build_object('id', p.id, 'modelo_id', p.modelo_id, 'apelido', p.apelido, 'estado', p.estado, 'autenticidade', p.autenticidade, 'ano_fab', p.ano_fab) order by array_position(ids, p.id))
    into r from public.pecas p where p.id = any(ids) and p.dono = de_quem and p.situacao = 'colecao' and p.visivel and p.autenticidade <> 'Réplica';
  if coalesce(jsonb_array_length(r), 0) <> n then raise exception 'Uma das peças não está mais disponível para troca.'; end if;
  return r;
end $$;

create or replace function public.propor_troca(p_para uuid, p_dou uuid[], p_quero uuid[], p_dou_um boolean, p_quero_um boolean, p_mensagem text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare eu uuid := auth.uid(); novo uuid; a jsonb; b jsonb;
begin
  if not public.eu_aprovado() then raise exception 'Sua entrada ainda não foi aprovada.'; end if;
  if p_para = eu or not exists (select 1 from public.perfis where id = p_para and aprovado) then raise exception 'Escolha outro confrade.'; end if;
  if (select count(*) from public.trocas where de = eu and status = 'aberta') >= 30 then raise exception 'Você já tem 30 propostas abertas. Encerre alguma antes de enviar outra.'; end if;
  a := public.troca_itens(p_dou, eu); b := public.troca_itens(p_quero, p_para);
  insert into public.trocas (de, para, vez) values (eu, p_para, p_para) returning id into novo;
  insert into public.trocas_lances (troca_id, autor, dou, quero, dou_um, quero_um, mensagem)
  values (novo, eu, a, b, coalesce(p_dou_um, false) and jsonb_array_length(a) > 1, coalesce(p_quero_um, false) and jsonb_array_length(b) > 1, left(coalesce(p_mensagem, ''), 600));
  perform public.troca_avisar(novo, 'troca_proposta');
  return novo;
end $$;

-- p_acao: aceitar, recusar, contrapor, cancelar, desfazer ou registrar.
-- p_dou e p_quero são sempre do ponto de vista de quem chama.
create or replace function public.responder_troca(p_troca uuid, p_acao text, p_dou uuid[] default null, p_quero uuid[] default null, p_dou_um boolean default false, p_quero_um boolean default false, p_mensagem text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare eu uuid := auth.uid(); t public.trocas; l public.trocas_lances; outro uuid; a jsonb; b jsonb; pd uuid[]; pq uuid[]; i jsonb; nova uuid; nome_outro text;
begin
  if not public.eu_aprovado() then raise exception 'Sua entrada ainda não foi aprovada.'; end if;
  select * into t from public.trocas where id = p_troca and eu in (de, para) for update;
  if not found then raise exception 'Esta troca não existe.'; end if;
  outro := case when t.de = eu then t.para else t.de end;

  if p_acao in ('aceitar', 'recusar', 'contrapor', 'cancelar') and t.status <> 'aberta' then raise exception 'Esta proposta já foi encerrada.'; end if;
  if p_acao in ('aceitar', 'recusar', 'contrapor') and t.vez is distinct from eu then raise exception 'Agora é a vez do outro confrade responder.'; end if;

  if p_acao = 'recusar' then
    update public.trocas set status = 'recusada', vez = null, resposta = left(coalesce(p_mensagem, ''), 600), atualizado_em = now() where id = t.id;
    perform public.troca_avisar(t.id, 'troca_recusada');

  elsif p_acao = 'cancelar' then
    if t.vez = eu then raise exception 'Para encerrar, recuse a proposta.'; end if;
    update public.trocas set status = 'cancelada', vez = null, atualizado_em = now() where id = t.id;

  elsif p_acao = 'contrapor' then
    if (select count(*) from public.trocas_lances where troca_id = t.id) >= 40 then raise exception 'Esta conversa já teve muitas rodadas. Comece uma proposta nova.'; end if;
    if not exists (select 1 from public.perfis where id = outro and aprovado) then raise exception 'Este confrade não está mais ativo.'; end if;
    a := public.troca_itens(p_dou, eu); b := public.troca_itens(p_quero, outro);
    insert into public.trocas_lances (troca_id, autor, dou, quero, dou_um, quero_um, mensagem)
    values (t.id, eu, a, b, coalesce(p_dou_um, false) and jsonb_array_length(a) > 1, coalesce(p_quero_um, false) and jsonb_array_length(b) > 1, left(coalesce(p_mensagem, ''), 600));
    update public.trocas set vez = outro, atualizado_em = now() where id = t.id;
    perform public.troca_avisar(t.id, 'troca_contra');

  elsif p_acao = 'aceitar' then
    perform pg_advisory_xact_lock(71002);
    if not exists (select 1 from public.perfis where id = outro and aprovado) then raise exception 'Este confrade não está mais ativo.'; end if;
    select * into l from public.trocas_lances where troca_id = t.id order by id desc limit 1;
    select array_agg((x->>'id')::uuid) into pd from jsonb_array_elements(l.quero) x;
    select array_agg((x->>'id')::uuid) into pq from jsonb_array_elements(l.dou) x;
    if l.quero_um then if coalesce(array_length(p_dou, 1), 0) <> 1 or not p_dou <@ pd then raise exception 'Escolha qual peça você entrega.'; end if; pd := p_dou; end if;
    if l.dou_um then if coalesce(array_length(p_quero, 1), 0) <> 1 or not p_quero <@ pq then raise exception 'Escolha qual peça você recebe.'; end if; pq := p_quero; end if;
    a := public.troca_itens(pd, eu); b := public.troca_itens(pq, outro);
    update public.trocas set status = 'aceita', vez = null, resposta = left(coalesce(p_mensagem, ''), 600), atualizado_em = now(),
      fechado = case when t.de = eu then jsonb_build_object('de', a, 'para', b) else jsonb_build_object('de', b, 'para', a) end where id = t.id;
    perform public.troca_avisar(t.id, 'troca_aceita');

  elsif p_acao = 'desfazer' then
    if t.status <> 'aceita' then raise exception 'Só um acordo fechado pode ser desfeito.'; end if;
    if t.registrou_de or t.registrou_para then raise exception 'Um dos lados já registrou a troca na coleção.'; end if;
    update public.trocas set status = 'cancelada', atualizado_em = now() where id = t.id;

  elsif p_acao = 'registrar' then
    if t.status <> 'aceita' then raise exception 'Esta troca não está em acordo.'; end if;
    if (t.de = eu and t.registrou_de) or (t.para = eu and t.registrou_para) then raise exception 'Você já registrou esta troca.'; end if;
    a := t.fechado->(case when t.de = eu then 'de' else 'para' end); b := t.fechado->(case when t.de = eu then 'para' else 'de' end);
    select coalesce(nullif(nome, ''), 'confrade') into nome_outro from public.perfis where id = outro;
    for i in select * from jsonb_array_elements(a) loop
      update public.pecas set situacao = 'passado' where id = (i->>'id')::uuid and dono = eu returning id into nova;
      if found then insert into public.pecas_privado (peca_id, motivo) values (nova, 'Troca com ' || nome_outro) on conflict (peca_id) do update set motivo = case when public.pecas_privado.motivo = '' then excluded.motivo else public.pecas_privado.motivo end; end if;
    end loop;
    for i in select * from jsonb_array_elements(b) loop
      insert into public.pecas (dono, modelo_id, estado, autenticidade, ano_fab, adquirido_em)
      values (eu, i->>'modelo_id', coalesce(i->>'estado', ''), coalesce(i->>'autenticidade', ''), coalesce(i->>'ano_fab', ''), (now() at time zone 'America/Fortaleza')::date) returning id into nova;
      insert into public.pecas_privado (peca_id, loja) values (nova, 'Troca com ' || nome_outro);
    end loop;
    update public.trocas set registrou_de = registrou_de or de = eu, registrou_para = registrou_para or para = eu, atualizado_em = now(),
      status = case when (registrou_de or de = eu) and (registrou_para or para = eu) then 'concluida' else 'aceita' end where id = t.id;

  else raise exception 'Ação desconhecida.';
  end if;
end $$;

alter table public.trocas enable row level security;
alter table public.trocas_lances enable row level security;
drop policy if exists trocas_ler on public.trocas;
create policy trocas_ler on public.trocas for select to authenticated using (public.eu_aprovado() and auth.uid() in (de, para));
drop policy if exists lances_ler on public.trocas_lances;
create policy lances_ler on public.trocas_lances for select to authenticated using (exists (select 1 from public.trocas t where t.id = troca_id));
revoke all on public.trocas, public.trocas_lances from anon, authenticated;
grant select on public.trocas, public.trocas_lances to authenticated;
revoke execute on function public.troca_itens(uuid[], uuid) from public, anon, authenticated;
revoke execute on function public.propor_troca(uuid, uuid[], uuid[], boolean, boolean, text), public.responder_troca(uuid, text, uuid[], uuid[], boolean, boolean, text) from public, anon;
grant execute on function public.propor_troca(uuid, uuid[], uuid[], boolean, boolean, text), public.responder_troca(uuid, text, uuid[], uuid[], boolean, boolean, text) to authenticated;

-- Reuniões da Confraria. Todo confrade aprovado lê, registra encontros, marca a própria presença, põe fotos e comenta.
-- Editar o encontro e a lista de presença: quem registrou ou a administração.
create table if not exists public.reunioes (
  id uuid primary key default gen_random_uuid(),
  autor uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  data date not null,
  titulo text not null check (char_length(titulo) between 1 and 120),
  local text not null default '' check (char_length(local) <= 160),
  notas text not null default '' check (char_length(notas) <= 8000),
  criado_em timestamptz not null default now()
);
create table if not exists public.reunioes_presencas (
  id uuid primary key default gen_random_uuid(),
  reuniao_id uuid not null references public.reunioes(id) on delete cascade,
  perfil_id uuid references public.perfis(id) on delete cascade,
  nome text not null default '' check (char_length(nome) <= 80),
  criado_em timestamptz not null default now(),
  unique (reuniao_id, perfil_id),
  check (perfil_id is not null or char_length(nome) > 0)
);
create table if not exists public.reunioes_fotos (
  id uuid primary key default gen_random_uuid(),
  reuniao_id uuid not null references public.reunioes(id) on delete cascade,
  autor uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  caminho text not null check (char_length(caminho) <= 200),
  criado_em timestamptz not null default now(),
  check (caminho like autor::text || '/reuniao/%')
);
create table if not exists public.reunioes_comentarios (
  id uuid primary key default gen_random_uuid(),
  reuniao_id uuid not null references public.reunioes(id) on delete cascade,
  autor uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  texto text not null check (char_length(texto) between 1 and 1500),
  criado_em timestamptz not null default now()
);
create or replace function public.cuido_reuniao(r uuid) returns boolean
language sql stable security definer set search_path = '' as
$$ select public.eu_aprovado() and (public.eu_admin() or exists (select 1 from public.reunioes where id = r and autor = auth.uid())) $$;

alter table public.reunioes enable row level security;
alter table public.reunioes_presencas enable row level security;
alter table public.reunioes_fotos enable row level security;
alter table public.reunioes_comentarios enable row level security;
drop policy if exists reunioes_ler on public.reunioes;
create policy reunioes_ler on public.reunioes for select to authenticated using (public.eu_aprovado());
drop policy if exists reunioes_criar on public.reunioes;
create policy reunioes_criar on public.reunioes for insert to authenticated with check (public.eu_aprovado() and autor = auth.uid());
drop policy if exists reunioes_editar on public.reunioes;
create policy reunioes_editar on public.reunioes for update to authenticated using (public.cuido_reuniao(id)) with check (public.eu_aprovado());
drop policy if exists reunioes_apagar on public.reunioes;
create policy reunioes_apagar on public.reunioes for delete to authenticated using (public.cuido_reuniao(id));
drop policy if exists presencas_ler on public.reunioes_presencas;
create policy presencas_ler on public.reunioes_presencas for select to authenticated using (public.eu_aprovado());
drop policy if exists presencas_criar on public.reunioes_presencas;
create policy presencas_criar on public.reunioes_presencas for insert to authenticated with check (public.cuido_reuniao(reuniao_id) or (public.eu_aprovado() and perfil_id = auth.uid() and nome = ''));
drop policy if exists presencas_apagar on public.reunioes_presencas;
create policy presencas_apagar on public.reunioes_presencas for delete to authenticated using (public.cuido_reuniao(reuniao_id) or (public.eu_aprovado() and perfil_id = auth.uid()));
drop policy if exists rfotos_ler on public.reunioes_fotos;
create policy rfotos_ler on public.reunioes_fotos for select to authenticated using (public.eu_aprovado());
drop policy if exists rfotos_criar on public.reunioes_fotos;
create policy rfotos_criar on public.reunioes_fotos for insert to authenticated with check (public.eu_aprovado() and autor = auth.uid());
drop policy if exists rfotos_apagar on public.reunioes_fotos;
create policy rfotos_apagar on public.reunioes_fotos for delete to authenticated using (public.eu_aprovado() and (autor = auth.uid() or public.eu_admin()));
drop policy if exists rcom_ler on public.reunioes_comentarios;
create policy rcom_ler on public.reunioes_comentarios for select to authenticated using (public.eu_aprovado());
drop policy if exists rcom_criar on public.reunioes_comentarios;
create policy rcom_criar on public.reunioes_comentarios for insert to authenticated with check (public.eu_aprovado() and autor = auth.uid());
drop policy if exists rcom_apagar on public.reunioes_comentarios;
create policy rcom_apagar on public.reunioes_comentarios for delete to authenticated using (public.eu_aprovado() and (autor = auth.uid() or public.eu_admin()));
revoke all on public.reunioes, public.reunioes_presencas, public.reunioes_fotos, public.reunioes_comentarios from anon, authenticated;
grant select, insert, delete on public.reunioes, public.reunioes_presencas, public.reunioes_fotos, public.reunioes_comentarios to authenticated;
grant update (data, titulo, local, notas) on public.reunioes to authenticated;
revoke execute on function public.cuido_reuniao(uuid) from public, anon;
grant execute on function public.cuido_reuniao(uuid) to authenticated;

-- Diário de uso: um registro por peça e por dia. Só o dono lê.
create or replace function public.hoje() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'America/Fortaleza')::date $$;
create table if not exists public.usos (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  peca_id uuid not null references public.pecas(id) on delete cascade,
  data date not null,
  nota text not null default '' check (char_length(nota) <= 280),
  foto text not null default '' check (char_length(foto) <= 200),
  criado_em timestamptz not null default now(),
  unique (peca_id, data),
  check (foto = '' or foto like dono::text || '/uso/%')
);
create index if not exists usos_dono on public.usos(dono, data);
alter table public.usos enable row level security;
drop policy if exists usos_dono_tudo on public.usos;
create policy usos_dono_tudo on public.usos for all to authenticated using (dono = auth.uid() and public.eu_aprovado())
  with check (dono = auth.uid() and public.eu_aprovado() and data <= public.hoje() and data >= date '2000-01-01' and exists (select 1 from public.pecas p where p.id = peca_id and p.dono = auth.uid()));
revoke all on public.usos from anon, authenticated;
grant select, insert, delete on public.usos to authenticated;
grant update (nota, foto) on public.usos to authenticated;

-- Pitacos no relógio da casa. A semana vai de domingo a sábado; no domingo sai o resultado e abre a próxima.
create or replace function public.semana_atual() returns date language sql stable set search_path = '' as $$ select public.hoje() - extract(dow from public.hoje())::int $$;
create table if not exists public.pitacos (
  id uuid primary key default gen_random_uuid(),
  autor uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  semana date not null default public.semana_atual(),
  parte text not null check (char_length(parte) between 1 and 30),
  opcao text not null default '' check (char_length(opcao) <= 40),
  texto text not null default '' check (char_length(texto) <= 280),
  aplicado_em timestamptz,
  criado_em timestamptz not null default now(),
  check (opcao <> '' or char_length(texto) > 0)
);
create index if not exists pitacos_semana on public.pitacos(semana);
create table if not exists public.pitacos_votos (
  pitaco_id uuid not null references public.pitacos(id) on delete cascade,
  perfil_id uuid not null references public.perfis(id) on delete cascade,
  voto smallint not null check (voto in (-1, 0, 1)),
  primary key (pitaco_id, perfil_id)
);
create table if not exists public.casa_mudancas (
  id bigint generated always as identity primary key,
  config jsonb not null check (pg_column_size(config) < 2000),
  descricao text not null default '' check (char_length(descricao) <= 300),
  pitaco_id uuid references public.pitacos(id) on delete set null,
  criado_em timestamptz not null default now()
);
alter table public.pitacos enable row level security;
alter table public.pitacos_votos enable row level security;
alter table public.casa_mudancas enable row level security;
revoke all on public.pitacos, public.pitacos_votos, public.casa_mudancas from anon, authenticated;

create or replace function public.pitacos_lista() returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when not public.eu_aprovado() then '[]'::jsonb else coalesce((select jsonb_agg(to_jsonb(x) order by x.semana desc, x.criado_em) from (
    select p.id, p.autor, p.semana, p.parte, p.opcao, p.texto, p.aplicado_em, p.criado_em,
      (select count(*) from public.pitacos_votos v where v.pitaco_id = p.id and v.voto = 1) as pos,
      (select count(*) from public.pitacos_votos v where v.pitaco_id = p.id and v.voto = 0) as neu,
      (select count(*) from public.pitacos_votos v where v.pitaco_id = p.id and v.voto = -1) as neg,
      (select v.voto from public.pitacos_votos v where v.pitaco_id = p.id and v.perfil_id = auth.uid()) as meu
    from public.pitacos p where p.semana >= public.semana_atual() - 56) x), '[]'::jsonb) end $$;
create or replace function public.dar_pitaco(p_parte text, p_opcao text, p_texto text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare novo uuid;
begin
  if not public.eu_aprovado() then raise exception 'Sua entrada ainda não foi aprovada.'; end if;
  if (select count(*) from public.pitacos where autor = auth.uid() and semana = public.semana_atual()) >= 5 then raise exception 'Você já deu 5 pitacos nesta semana. No domingo começa outra.'; end if;
  if p_opcao <> '' and exists (select 1 from public.pitacos where semana = public.semana_atual() and parte = p_parte and opcao = p_opcao) then raise exception 'Alguém já deu esse pitaco nesta semana. Vote nele.'; end if;
  insert into public.pitacos (autor, parte, opcao, texto) values (auth.uid(), p_parte, coalesce(p_opcao, ''), left(coalesce(p_texto, ''), 280)) returning id into novo;
  insert into public.pitacos_votos values (novo, auth.uid(), 1);
  return novo;
end $$;
create or replace function public.votar_pitaco(p_pitaco uuid, p_voto integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.eu_aprovado() then raise exception 'Sua entrada ainda não foi aprovada.'; end if;
  if not exists (select 1 from public.pitacos where id = p_pitaco and semana = public.semana_atual()) then raise exception 'A votação deste pitaco já terminou.'; end if;
  if p_voto is null then delete from public.pitacos_votos where pitaco_id = p_pitaco and perfil_id = auth.uid();
  else insert into public.pitacos_votos values (p_pitaco, auth.uid(), p_voto) on conflict (pitaco_id, perfil_id) do update set voto = excluded.voto; end if;
end $$;
create or replace function public.apagar_pitaco(p_pitaco uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.pitacos where id = p_pitaco and public.eu_aprovado() and ((autor = auth.uid() and semana = public.semana_atual()) or public.eu_admin());
  if not found then raise exception 'Este pitaco não pode mais ser apagado.'; end if;
end $$;
create or replace function public.mudar_casa(p_config jsonb, p_descricao text, p_pitaco uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.eu_admin() then raise exception 'Só a administração muda o relógio da casa.'; end if;
  if p_config is not null then insert into public.casa_mudancas (config, descricao, pitaco_id) values (p_config, left(coalesce(p_descricao, ''), 300), p_pitaco); end if;
  if p_pitaco is not null then update public.pitacos set aplicado_em = now() where id = p_pitaco; end if;
end $$;
-- O desenho atual do relógio da casa é público; o histórico, só dos confrades
create or replace function public.casa_atual() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('config', coalesce((select config from public.casa_mudancas order by id desc limit 1), '{}'::jsonb),
    'historico', case when public.eu_aprovado() then coalesce((select jsonb_agg(jsonb_build_object('descricao', h.descricao, 'criado_em', h.criado_em) order by h.id desc) from (select * from public.casa_mudancas order by id desc limit 20) h), '[]'::jsonb) else '[]'::jsonb end) $$;

-- Copa Watch: uma copa por semana, de segunda a domingo. Cada confrade decide os 31 duelos de uma vez e registra a votação.
-- O voto registrado aparece para os outros. Pode ser refeito até 3 vezes, mas não depois de abrir o voto de outra pessoa.
create table if not exists public.copa_semanas (
  semana date primary key check (extract(isodow from semana) = 1),
  titulo text not null check (char_length(titulo) between 1 and 50),
  grupos jsonb not null check (pg_column_size(grupos) < 6000),
  criado_em timestamptz not null default now()
);
create table if not exists public.copa_cedulas (
  semana date not null references public.copa_semanas(semana) on delete cascade,
  perfil_id uuid not null references public.perfis(id) on delete cascade,
  escolhas text check (escolhas ~ '^[01]{31}$'),           -- voto registrado; nulo enquanto não registrar
  rascunho text not null default '' check (rascunho ~ '^[01]{0,31}$'),
  registrada_em timestamptz,
  refeitas smallint not null default 0 check (refeitas between 0 and 3),
  viu_em timestamptz,                                      -- quando abriu o voto de outra pessoa pela primeira vez
  primary key (semana, perfil_id)
);
alter table public.copa_semanas enable row level security;
alter table public.copa_cedulas enable row level security;
revoke all on public.copa_semanas, public.copa_cedulas from anon, authenticated;

-- A mesma lista de site/js/copa.js
create or replace function public.copa_banco() returns jsonb language sql immutable set search_path = '' as $$ select '[{"nivel": 1, "nome": "Brasileiras tradicionais", "evita": [], "marcas": ["Technos", "Seculus", "Condor", "Magnum", "Champion", "Mondaine", "Lince"]}, {"nivel": 1, "nome": "Japonesas clássicas", "evita": [], "marcas": ["Seiko", "Citizen", "Orient", "Casio", "G-Shock", "Orient Star"]}, {"nivel": 1, "nome": "Chinesas de entrada", "evita": [], "marcas": ["Pagani Design", "Addiesdive", "Berny", "Cadisen", "Steeldive"]}, {"nivel": 1, "nome": "Populares do mundo", "evita": [], "marcas": ["Timex", "Swatch", "Invicta", "Bulova", "Vostok", "Festina"]}, {"nivel": 2, "nome": "Suíças de entrada", "evita": [], "marcas": ["Tissot", "Certina", "Mido", "Hamilton", "Glycine", "Victorinox", "Luminox"]}, {"nivel": 2, "nome": "Microbrands acessíveis", "evita": [], "marcas": ["Baltic", "Lorier", "Traska", "Studio Underd0g", "Venezianico", "Dan Henry", "Zelos", "Roue", "Terranova"]}, {"nivel": 2, "nome": "Chinesas em ascensão", "evita": [], "marcas": ["San Martin", "Sea-Gull", "Atelier Wen", "CIGA Design", "Fiyta"]}, {"nivel": 3, "nome": "Alemãs", "evita": [], "marcas": ["Nomos", "Sinn", "Junghans", "Laco", "Stowa", "Mühle Glashütte", "Damasko"]}, {"nivel": 3, "nome": "Suíças tradicionais", "evita": [], "marcas": ["Longines", "Oris", "Rado", "Frederique Constant", "Maurice Lacroix", "Raymond Weil", "Baume & Mercier"]}, {"nivel": 3, "nome": "Microbrands de autor", "evita": [], "marcas": ["Halios", "Farer", "Christopher Ward", "Monta", "anOrdain", "Fears", "Serica", "Statera"]}, {"nivel": 3, "nome": "Mergulho e ferramenta", "evita": [], "marcas": ["Doxa", "Squale", "Zodiac", "Aquastar", "Marathon"]}, {"nivel": 4, "nome": "Luxo consagrado", "evita": ["Alta relojoaria", "Independentes"], "marcas": ["Rolex", "Omega", "Breitling", "IWC", "TAG Heuer", "Zenith", "Tudor", "Panerai", "Grand Seiko"]}, {"nivel": 4, "nome": "Joalherias", "evita": ["Alta relojoaria", "Independentes"], "marcas": ["Cartier", "Bulgari", "Chopard", "Piaget", "Hermès", "Chanel"]}, {"nivel": 4, "nome": "Grandes manufaturas", "evita": [], "marcas": ["Jaeger-LeCoultre", "Blancpain", "Girard-Perregaux", "Glashütte Original", "Ulysse Nardin", "Credor"]}, {"nivel": 4, "nome": "Alta relojoaria", "evita": ["Luxo consagrado", "Joalherias", "Independentes"], "marcas": ["Patek Philippe", "Audemars Piguet", "Vacheron Constantin", "Breguet", "A. Lange & Söhne"]}, {"nivel": 4, "nome": "Independentes", "evita": ["Luxo consagrado", "Joalherias", "Alta relojoaria"], "marcas": ["F.P. Journe", "Greubel Forsey", "MB&F", "H. Moser & Cie.", "De Bethune", "Urwerk", "Voutilainen"]}]'::jsonb $$;
create or replace function public.copa_segunda(p_dia date) returns date
language sql immutable set search_path = '' as $$ select p_dia - (extract(isodow from p_dia)::int - 1) $$;
-- Quem vence a chave descrita pelas 31 escolhas (de 0 a 31)
create or replace function public.copa_campea(p_escolhas text) returns integer
language plpgsql immutable set search_path = '' as $$
declare v int[]; n int[]; i int := 0; j int; k int;
begin
  if p_escolhas is null or p_escolhas !~ '^[01]{31}$' then return null; end if;
  select array_agg(x order by x) into v from generate_series(0, 31) x;
  while cardinality(v) > 1 loop
    n := '{}'; k := cardinality(v) / 2;
    for j in 0..k - 1 loop i := i + 1; n := n || v[2 * j + 1 + substr(p_escolhas, i, 1)::int]; end loop;
    v := n;
  end loop;
  return v[1];
end $$;
-- Duas categorias por nível (posições 1-2, 3-4, 5-6 e 7-8 da chave). O que ficou de fora na semana anterior entra primeiro.
create or replace function public.copa_sortear(p_semana date) returns void
language plpgsql security definer set search_path = '' as $$
declare antes jsonb; g jsonb := '[]'; a jsonb; b jsonb; x jsonb; n int; par jsonb[];
begin
  if exists (select 1 from public.copa_semanas where semana = p_semana) then return; end if;
  select grupos into antes from public.copa_semanas where semana = p_semana - 7; antes := coalesce(antes, '[]'::jsonb);
  for n in 1..4 loop
    select c.v into a from jsonb_array_elements(public.copa_banco()) c(v) where (c.v->>'nivel')::int = n
      order by exists (select 1 from jsonb_array_elements(antes) y where y->>'nome' = c.v->>'nome'), random() limit 1;
    select c.v into b from jsonb_array_elements(public.copa_banco()) c(v) where (c.v->>'nivel')::int = n and c.v->>'nome' <> a->>'nome' and not (a->'evita') ? (c.v->>'nome')
      order by exists (select 1 from jsonb_array_elements(antes) y where y->>'nome' = c.v->>'nome'), random() limit 1;
    par := case when random() < 0.5 then array[a, b] else array[b, a] end;
    foreach x in array par loop
      g := g || jsonb_build_array(jsonb_build_object('nome', x->>'nome', 'marcas', (select jsonb_agg(m.v order by random()) from (select t.v from jsonb_array_elements_text(x->'marcas') t(v)
        order by exists (select 1 from jsonb_array_elements(antes) y where y->'marcas' ? t.v), random() limit 4) m)));
    end loop;
  end loop;
  insert into public.copa_semanas (semana, titulo, grupos) values (p_semana, 'Copa Watch nº ' || (select count(*) + 1 from public.copa_semanas where semana < p_semana), g) on conflict do nothing;
end $$;
-- Na copa aberta, dos outros aparece o nome; a campeã deles, só para quem já registrou o próprio voto. Nas encerradas, os votos inteiros.
create or replace function public.copa_dados() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s date := public.copa_segunda(public.hoje()); eu uuid := auth.uid(); votei boolean;
begin
  if not public.eu_aprovado() then raise exception 'Sua entrada ainda não foi aprovada.'; end if;
  perform public.copa_sortear(s); perform public.copa_sortear(s + 7);
  votei := exists (select 1 from public.copa_cedulas where semana = s and perfil_id = eu and escolhas is not null);
  return jsonb_build_object(
    'atual', (select jsonb_build_object('id', c.semana, 'titulo', c.titulo, 'grupos', c.grupos,
      'minha', coalesce((select jsonb_build_object('escolhas', k.escolhas, 'rascunho', k.rascunho, 'registrada_em', k.registrada_em, 'refeitas', k.refeitas, 'viu', k.viu_em is not null) from public.copa_cedulas k where k.semana = c.semana and k.perfil_id = eu),
        '{"escolhas": null, "rascunho": "", "registrada_em": null, "refeitas": 0, "viu": false}'::jsonb),
      'votos', coalesce((select jsonb_agg(jsonb_build_object('p', p.id, 'nome', p.nome, 'campea', case when votei then public.copa_campea(k.escolhas) end) order by k.registrada_em) from public.copa_cedulas k join public.perfis p on p.id = k.perfil_id and p.aprovado where k.semana = c.semana and k.escolhas is not null), '[]'::jsonb))
      from public.copa_semanas c where c.semana = s),
    'proxima', (select jsonb_build_object('id', c.semana, 'titulo', c.titulo, 'grupos', c.grupos) from public.copa_semanas c where c.semana = s + 7 and public.eu_admin()),
    'passadas', coalesce((select jsonb_agg(jsonb_build_object('id', c.semana, 'titulo', c.titulo, 'grupos', c.grupos, 'votos', v.l) order by c.semana desc)
      from (select * from public.copa_semanas where semana < s order by semana desc limit 60) c,
        lateral (select jsonb_agg(jsonb_build_object('p', p.id, 'nome', p.nome, 'e', k.escolhas) order by k.registrada_em) as l from public.copa_cedulas k join public.perfis p on p.id = k.perfil_id and p.aprovado where k.semana = c.semana and k.escolhas is not null) v
      where v.l is not null), '[]'::jsonb));
end $$;
-- Guarda o andamento da votação. Ninguém mais vê.
create or replace function public.copa_rascunho(p_semana date, p_escolhas text) returns void
language plpgsql security definer set search_path = '' as $$
declare k public.copa_cedulas;
begin
  if not public.eu_aprovado() then raise exception 'Sua entrada ainda não foi aprovada.'; end if;
  if p_semana is distinct from public.copa_segunda(public.hoje()) then raise exception 'Esta copa já fechou.'; end if;
  select * into k from public.copa_cedulas where semana = p_semana and perfil_id = auth.uid() for update;
  if k.escolhas is not null and p_escolhas <> '' and (k.viu_em is not null or k.refeitas >= 3) then raise exception 'Sua votação desta semana não pode mais ser refeita.'; end if;
  insert into public.copa_cedulas (semana, perfil_id, rascunho) values (p_semana, auth.uid(), p_escolhas) on conflict (semana, perfil_id) do update set rascunho = excluded.rascunho;
end $$;
create or replace function public.copa_registrar(p_semana date, p_escolhas text) returns void
language plpgsql security definer set search_path = '' as $$
declare k public.copa_cedulas;
begin
  if not public.eu_aprovado() then raise exception 'Sua entrada ainda não foi aprovada.'; end if;
  if p_semana is distinct from public.copa_segunda(public.hoje()) then raise exception 'Esta copa já fechou.'; end if;
  if p_escolhas is null or p_escolhas !~ '^[01]{31}$' then raise exception 'Decida os 31 duelos antes de registrar.'; end if;
  insert into public.copa_cedulas (semana, perfil_id) values (p_semana, auth.uid()) on conflict do nothing;
  select * into k from public.copa_cedulas where semana = p_semana and perfil_id = auth.uid() for update;
  if k.escolhas is not null and k.escolhas <> p_escolhas then
    if k.viu_em is not null then raise exception 'Você já abriu o voto de outra pessoa, então a sua votação não pode mais ser refeita.'; end if;
    if k.refeitas >= 3 then raise exception 'Você já refez a votação 3 vezes nesta semana.'; end if;
  end if;
  update public.copa_cedulas set refeitas = k.refeitas + (k.escolhas is not null and k.escolhas <> p_escolhas)::int, escolhas = p_escolhas, rascunho = '', registrada_em = case when k.escolhas is null then now() else k.registrada_em end where semana = p_semana and perfil_id = auth.uid();
end $$;
-- Abre o voto de outra pessoa. Na copa em andamento, isso trava o refazer de quem abriu.
create or replace function public.copa_ver(p_semana date, p_perfil uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare e text;
begin
  if not public.eu_aprovado() then raise exception 'Sua entrada ainda não foi aprovada.'; end if;
  select k.escolhas into e from public.copa_cedulas k join public.perfis p on p.id = k.perfil_id and p.aprovado where k.semana = p_semana and k.perfil_id = p_perfil;
  if e is null then raise exception 'Esta pessoa não registrou votação nesta copa.'; end if;
  if p_perfil <> auth.uid() and p_semana = public.copa_segunda(public.hoje()) and not exists (select 1 from public.copa_cedulas where semana = p_semana and perfil_id = auth.uid() and escolhas is not null) then raise exception 'Registre a sua votação antes de ver a dos outros.'; end if;
  if p_perfil <> auth.uid() and p_semana = public.copa_segunda(public.hoje()) then
    insert into public.copa_cedulas (semana, perfil_id, viu_em) values (p_semana, auth.uid(), now())
      on conflict (semana, perfil_id) do update set viu_em = coalesce(copa_cedulas.viu_em, now()), rascunho = case when copa_cedulas.escolhas is null then copa_cedulas.rascunho else '' end;
  end if;
  return e;
end $$;
create or replace function public.copa_editar(p_mes date, p_titulo text, p_dados jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare g jsonb;
begin
  if not public.eu_admin() then raise exception 'Só a administração edita a copa.'; end if;
  if p_mes <= public.copa_segunda(public.hoje()) or not exists (select 1 from public.copa_semanas where semana = p_mes) then raise exception 'Esta copa já começou.'; end if;
  select jsonb_agg(jsonb_build_object('nome', left(trim(x->>'nome'), 30), 'marcas', (select jsonb_agg(left(trim(y), 30)) from jsonb_array_elements_text(x->'marcas') y))) into g from jsonb_array_elements(p_dados->'grupos') x;
  if g is null or jsonb_array_length(g) <> 8 or exists (select 1 from jsonb_array_elements(g) x where coalesce(x->>'nome', '') = '' or jsonb_array_length(x->'marcas') <> 4)
    or (select count(distinct lower(y)) from jsonb_array_elements(g) x, jsonb_array_elements_text(x->'marcas') y where y <> '') <> 32 then raise exception 'São 8 categorias com 4 marcas em cada, sem repetir.'; end if;
  update public.copa_semanas set titulo = left(trim(p_titulo), 50), grupos = g where semana = p_mes;
end $$;
-- Quem já usava a copa mensal: as funções antigas deixam de valer
do $$ declare f text; begin foreach f in array array['copa_votar(date, integer, integer, integer)', 'copa_chave(date, text)', 'copa_apurar(date)', 'copa_criar(date)', 'copa_vista(date)'] loop
  if to_regprocedure('public.' || f) is not null then execute 'revoke execute on function public.' || f || ' from public, anon, authenticated'; end if; end loop; end $$;
revoke execute on function public.copa_banco(), public.copa_segunda(date), public.copa_campea(text), public.copa_sortear(date), public.copa_dados(), public.copa_rascunho(date, text), public.copa_registrar(date, text), public.copa_ver(date, uuid), public.copa_editar(date, text, jsonb) from public, anon, authenticated;
grant execute on function public.copa_dados(), public.copa_rascunho(date, text), public.copa_registrar(date, text), public.copa_ver(date, uuid), public.copa_editar(date, text, jsonb) to authenticated;

-- Vitrine para quem não tem conta: só o modelo e as fotos. Sem dono, apelido, valores, estado nem autenticidade.
-- Réplicas não aparecem, nem fotos do fundo da caixa, que podem mostrar o número de série.
create or replace function public.vitrine() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('modelo_id', x.modelo_id, 'modelo', x.modelo, 'fotos', x.fotos) order by md5(x.modelo_id)), '[]'::jsonb) from (
    select p.modelo_id,
      (select jsonb_build_object('marca', m.marca, 'nome', m.nome, 'referencia', m.referencia, 'estilo', m.estilo, 'movimento', m.movimento, 'diametro', m.diametro, 'altura', m.altura, 'espessura', m.espessura, 'lug', m.lug, 'lugalug', m.lugalug, 'render', m.render) from public.modelos m where m.id::text = p.modelo_id) as modelo,
      coalesce(jsonb_agg(f.v->>'caminho') filter (where f.v->>'caminho' like 'pecas/%' and coalesce(f.v->>'angulo', '') <> 'fundo'), '[]'::jsonb) as fotos
    from public.pecas p join public.perfis d on d.id = p.dono and d.aprovado left join lateral jsonb_array_elements(p.fotos) f(v) on true
    where p.situacao = 'colecao' and p.visivel and p.publica and p.autenticidade <> 'Réplica'
    group by p.modelo_id) x $$;
create or replace function public.foto_publica(n text) returns boolean
language sql stable security definer set search_path = '' as $$
  select n like 'pecas/%' and exists (select 1 from public.pecas p join public.perfis d on d.id = p.dono and d.aprovado, jsonb_array_elements(p.fotos) f(v)
    where p.id::text = split_part(n, '/', 2) and f.v->>'caminho' = n and coalesce(f.v->>'angulo', '') <> 'fundo' and p.situacao = 'colecao' and p.visivel and p.publica and p.autenticidade <> 'Réplica') $$;

-- Pedidos de entrada: dados de contato, decisão, indicação por membro e votação.
-- Só a administração lê telefone e endereço. Tudo passa pelas funções abaixo.
create table if not exists public.pedidos (
  perfil_id uuid primary key references public.perfis(id) on delete cascade,
  nome text not null check (char_length(nome) between 3 and 80),
  telefone text not null default '' check (char_length(telefone) <= 20),
  cep text not null default '' check (char_length(cep) <= 9),
  rua text not null default '' check (char_length(rua) <= 120),
  bairro text not null default '' check (char_length(bairro) <= 80),
  cidade text not null check (char_length(cidade) between 2 and 80),
  uf text not null check (uf ~ '^[A-Z]{2}$'),
  apresentacao text not null default '' check (char_length(apresentacao) <= 600),
  situacao text not null default 'novo' check (situacao in ('novo','negado','indicou','votacao','decidir','aprovado','recusado')),
  indicado_nome text not null default '', indicado_contato text not null default '', indicacoes smallint not null default 0,
  padrinho uuid references public.perfis(id) on delete set null,
  votacao_ate date,
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now()
);
create table if not exists public.pedidos_votos (
  perfil_id uuid not null references public.pedidos(perfil_id) on delete cascade,
  eleitor uuid not null references public.perfis(id) on delete cascade,
  sim boolean not null, primary key (perfil_id, eleitor)
);
-- Fila de e-mails: um script na conta Google da administração busca e envia
create table if not exists public.correio (
  id bigint generated always as identity primary key,
  para text not null, assunto text not null, corpo text not null,
  situacao text not null default 'fila' check (situacao in ('fila','enviado','falhou')),
  tentativas smallint not null default 0, erro text not null default '',
  apos timestamptz not null default now(), criado_em timestamptz not null default now(), enviado_em timestamptz
);
create table if not exists public.ajustes (chave text primary key, valor text not null default '');
alter table public.pedidos enable row level security;
alter table public.pedidos_votos enable row level security;
alter table public.correio enable row level security;
alter table public.ajustes enable row level security;
revoke all on public.pedidos, public.pedidos_votos, public.correio, public.ajustes from anon, authenticated;

-- Os mesmos textos estão em site/js/entrada.js, para a simulação
create or replace function public.correio_texto(tipo text, d jsonb) returns jsonb
language sql immutable set search_path = '' as $fn$
  select jsonb_build_object('assunto', t.a, 'corpo', t.c || E'\n\nConfraria do Tempo Tianguá\n' || (d->>'site')) from (select
    case tipo
      when 'novo' then 'Novo pedido de entrada: ' || (d->>'nome')
      when 'aprovado' then 'Seu cadastro na Confraria do Tempo foi aprovado'
      when 'negado' then 'Seu pedido de entrada na Confraria do Tempo'
      when 'indicacao' then (d->>'nome') || ' indicou você na Confraria do Tempo'
      when 'sem_par' then 'Indicação para conferir: ' || (d->>'nome')
      when 'nao_confirmou' then 'Sua indicação na Confraria do Tempo'
      when 'votacao' then 'Votação aberta: entrada de ' || (d->>'nome')
      when 'em_votacao' then 'Seu cadastro está em votação'
      when 'decidir' then 'Falta a sua decisão: ' || (d->>'nome')
      when 'troca_proposta' then (d->>'nome') || ' propôs uma troca'
      when 'troca_contra' then (d->>'nome') || ' fez uma contraproposta'
      when 'troca_aceita' then (d->>'nome') || ' aceitou a troca'
      when 'troca_recusada' then (d->>'nome') || ' recusou a troca'
      when 'backup' then 'O backup da Confraria do Tempo está parado'
      when 'recusado' then 'Resultado do seu pedido na Confraria do Tempo' end as a,
    case tipo
      when 'novo' then (d->>'nome') || ', de ' || (d->>'cidade') || ', pediu para entrar na confraria.' || E'\n\nVeja o cadastro e responda em:\n' || (d->>'site') || '#confrades'
      when 'aprovado' then 'Olá, ' || (d->>'nome') || '.' || E'\n\nSeu cadastro foi aprovado. Que bom ter você na confraria.\n\nEntre com o e-mail e a senha que você cadastrou:\n' || (d->>'site') || '#entrar'
      when 'negado' then 'Olá, ' || (d->>'nome') || '.' || E'\n\nObrigado pelo interesse na Confraria do Tempo. Por enquanto, seu cadastro não foi aceito. Somos uma comunidade fechada, e para entrar é preciso ser convidado por um membro.\n\nSe você conhece alguém da confraria, indique essa pessoa. Entre com o seu e-mail e a sua senha e preencha "Indicar um membro":\n' || (d->>'site') || E'#entrar\n\nQuando ela confirmar o convite, os membros votam por 7 dias se aceitam ou não o seu cadastro. O resultado chega por e-mail.'
      when 'indicacao' then 'Olá, ' || (d->>'membro') || '.' || E'\n\n' || (d->>'nome') || ', de ' || (d->>'cidade') || E', pediu para entrar na confraria e indicou você como quem faz o convite.\n\nConfirme ou recuse em:\n' || (d->>'site') || E'#confrades\n\nSe você confirmar, os membros votam por 7 dias.'
      when 'sem_par' then (d->>'nome') || ' indicou "' || (d->>'indicado') || E'", e o site não encontrou um membro com esse nome.\n\nEscolha quem é, ou recuse o pedido, em:\n' || (d->>'site') || '#confrades'
      when 'nao_confirmou' then 'Olá, ' || (d->>'nome') || '.' || E'\n\nA indicação que você fez não foi confirmada.' || case when (d->>'restam')::int > 0 then E' Se conhecer outro membro, você pode indicar de novo:\n' || (d->>'site') || '#entrar' else ' Com isso, o pedido foi encerrado. Agradecemos o interesse.' end
      when 'votacao' then 'Olá, ' || (d->>'membro') || '.' || E'\n\n' || (d->>'nome') || ', de ' || (d->>'cidade') || ', quer entrar na confraria a convite de ' || (d->>'padrinho') || '.' || E'\n\nVote até ' || (d->>'ate') || E':\n' || (d->>'site') || '#confrades'
      when 'em_votacao' then 'Olá, ' || (d->>'nome') || '.' || E'\n\nSeu convite foi confirmado, e os membros estão votando a sua entrada até ' || (d->>'ate') || '. O resultado chega por e-mail.'
      when 'decidir' then 'A votação sobre ' || (d->>'nome') || ' terminou sem decisão: ' || (d->>'sim') || ' a favor e ' || (d->>'nao') || ' contra. É preciso ter pelo menos 3 votos e não haver empate.' || E'\n\nDecida em:\n' || (d->>'site') || '#confrades'
      when 'troca_proposta' then 'Olá, ' || (d->>'membro') || '.' || E'\n\n' || (d->>'nome') || ' propôs uma troca com você.' || E'\n\n' || (d->>'itens') || case when (d->>'recado')::boolean then E'\n\nHá um recado para você no site.' else '' end || E'\n\nVeja e responda em:\n' || (d->>'site') || '#trocas'
      when 'troca_contra' then 'Olá, ' || (d->>'membro') || '.' || E'\n\n' || (d->>'nome') || ' fez uma contraproposta. A troca agora seria assim:' || E'\n\n' || (d->>'itens') || case when (d->>'recado')::boolean then E'\n\nHá um recado para você no site.' else '' end || E'\n\nVeja e responda em:\n' || (d->>'site') || '#trocas'
      when 'troca_aceita' then 'Olá, ' || (d->>'membro') || '.' || E'\n\n' || (d->>'nome') || ' aceitou a troca. O acordo ficou assim:' || E'\n\n' || (d->>'itens') || case when (d->>'recado')::boolean then E'\n\nHá um recado para você no site.' else '' end || E'\n\nCombinem a entrega e depois registrem a troca em:\n' || (d->>'site') || '#trocas'
      when 'troca_recusada' then 'Olá, ' || (d->>'membro') || '.' || E'\n\n' || (d->>'nome') || ' recusou esta troca:' || E'\n\n' || (d->>'itens') || case when (d->>'recado')::boolean then E'\n\nHá um recado para você no site.' else '' end || E'\n\nVeja em:\n' || (d->>'site') || '#trocas'
      when 'backup' then 'O backup semanal não dá certo há mais de 8 dias. Último backup completo: ' || (d->>'quando') || E'.\n\nAbra o script do backup em https://script.google.com e execute "fazerBackup" para ver o erro. A situação aparece em Administração, na página:\n' || (d->>'site') || '#confrades'
      when 'recusado' then 'Olá, ' || (d->>'nome') || '.' || E'\n\nDesta vez, seu cadastro na Confraria do Tempo não foi aprovado. Seu telefone e seu endereço foram apagados do site.\n\nAgradecemos o interesse.' end as c) t $fn$;
create or replace function public.avisar(p_para text, p_tipo text, p_dados jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare t jsonb;
begin
  if coalesce(p_para, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return; end if;
  t := public.correio_texto(p_tipo, p_dados || jsonb_build_object('site', coalesce((select valor from public.ajustes where chave = 'site'), '')));
  insert into public.correio (para, assunto, corpo) values (p_para, left(regexp_replace(t->>'assunto', '[[:cntrl:]]+', ' ', 'g'), 150), t->>'corpo');
end $$;
create or replace function public.avisar_admin(p_tipo text, p_dados jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin perform public.avisar(u.email, p_tipo, p_dados) from public.perfis p join auth.users u on u.id = p.id where p.admin and p.aprovado; end $$;
create or replace function public.sem_acento(t text) returns text language sql immutable set search_path = '' as
$$ select regexp_replace(translate(lower(trim(coalesce(t, ''))), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc'), '\s+', ' ', 'g') $$;

-- Encerra um pedido e avisa a pessoa
create or replace function public.pedido_encerrar(p_perfil uuid, p_situacao text) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.pedidos; em text := (select email from auth.users where id = p_perfil);
begin
  update public.pedidos set situacao = p_situacao, atualizado_em = now() where perfil_id = p_perfil returning * into d;
  if p_situacao = 'aprovado' then update public.perfis set aprovado = true where id = p_perfil; end if;
  if p_situacao = 'recusado' then update public.pedidos set telefone = '', cep = '', rua = '', bairro = '' where perfil_id = p_perfil; end if;
  if d.perfil_id is not null then perform public.avisar(em, p_situacao, jsonb_build_object('nome', d.nome)); end if;
end $$;
-- Apura as votações que terminaram: prazo vencido ou todos já votaram
create or replace function public.pedidos_apurar() returns void
language plpgsql security definer set search_path = '' as $$
declare d public.pedidos; s int; n int; m int;
begin
  select count(*) into m from public.perfis where aprovado;
  for d in select * from public.pedidos where situacao = 'votacao' for update skip locked loop
    select count(*) filter (where v.sim), count(*) filter (where not v.sim) into s, n from public.pedidos_votos v join public.perfis p on p.id = v.eleitor and p.aprovado where v.perfil_id = d.perfil_id;
    continue when d.votacao_ate >= public.hoje() and s + n < m;
    if s + n >= 3 and s <> n then perform public.pedido_encerrar(d.perfil_id, case when s > n then 'aprovado' else 'recusado' end);
    else update public.pedidos set situacao = 'decidir', atualizado_em = now() where perfil_id = d.perfil_id; perform public.avisar_admin('decidir', jsonb_build_object('nome', d.nome, 'sim', s, 'nao', n)); end if;
  end loop;
  -- pedido negado e parado há 90 dias não guarda telefone nem endereço
  update public.pedidos set telefone = '', cep = '', rua = '', bairro = '' where situacao = 'negado' and atualizado_em < now() - interval '90 days' and telefone || cep || rua || bairro <> '';
end $$;

create or replace function public.pedir_entrada(p_dados jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare eu uuid := auth.uid(); tel text := regexp_replace(coalesce(p_dados->>'telefone', ''), '\D', '', 'g'); cp text := regexp_replace(coalesce(p_dados->>'cep', ''), '\D', '', 'g'); antes text; nm text := trim(regexp_replace(coalesce(p_dados->>'nome', ''), '\s+', ' ', 'g')); ci text := trim(coalesce(p_dados->>'cidade', '')); est text := upper(trim(coalesce(p_dados->>'uf', '')));
begin
  if eu is null or not exists (select 1 from public.perfis where id = eu) then raise exception 'Entre na sua conta para enviar o pedido.'; end if;
  if exists (select 1 from public.perfis where id = eu and aprovado) then return; end if;
  select situacao into antes from public.pedidos where perfil_id = eu;
  if antes is not null and antes <> 'novo' then raise exception 'Seu pedido já foi respondido.'; end if;
  if char_length(nm) not between 3 and 80 or char_length(ci) not between 2 and 80 then raise exception 'Preencha o nome completo e a cidade.'; end if;
  if est not in ('AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO') then raise exception 'Escolha o estado.'; end if;
  if char_length(tel) not between 10 and 13 then raise exception 'Informe o telefone com DDD.'; end if;
  if cp <> '' and char_length(cp) <> 8 then raise exception 'O CEP tem 8 números.'; end if;
  if coalesce((p_dados->>'aceite')::boolean, false) is not true then raise exception 'Marque que você concorda com o uso dos dados.'; end if;
  if antes is null and (select count(*) from public.pedidos where criado_em > now() - interval '1 day') >= 30 then raise exception 'Recebemos muitos pedidos hoje. Tente de novo amanhã.'; end if;
  insert into public.pedidos (perfil_id, nome, telefone, cep, rua, bairro, cidade, uf, apresentacao)
  values (eu, nm, tel, cp, left(trim(coalesce(p_dados->>'rua', '')), 120), left(trim(coalesce(p_dados->>'bairro', '')), 80), ci, est, left(trim(coalesce(p_dados->>'apresentacao', '')), 600))
  on conflict (perfil_id) do update set nome = excluded.nome, telefone = excluded.telefone, cep = excluded.cep, rua = excluded.rua, bairro = excluded.bairro, cidade = excluded.cidade, uf = excluded.uf, apresentacao = excluded.apresentacao, atualizado_em = now();
  update public.perfis set nome = nm, cidade = ci where id = eu;
  if antes is null then perform public.avisar_admin('novo', jsonb_build_object('nome', nm, 'cidade', ci)); end if;
end $$;
create or replace function public.meu_pedido() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.pedidos_apurar();
  return (select jsonb_build_object('situacao', situacao, 'nome', nome, 'cidade', cidade, 'indicado', indicado_nome, 'restam', 3 - indicacoes, 'ate', votacao_ate, 'aprovado', (select aprovado from public.perfis where id = auth.uid())) from public.pedidos where perfil_id = auth.uid());
end $$;
-- A pessoa indica um membro. A resposta é igual exista ou não alguém com esse nome, para não revelar quem participa.
create or replace function public.indicar_membro(p_nome text, p_contato text) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.pedidos; quem uuid[]; ct text := lower(trim(coalesce(p_contato, ''))); tl text := regexp_replace(ct, '\D', '', 'g');
begin
  select * into d from public.pedidos where perfil_id = auth.uid() for update;
  if d.situacao is distinct from 'negado' then raise exception 'Não há indicação a fazer agora.'; end if;
  if d.indicacoes >= 3 then raise exception 'Você já fez as 3 indicações possíveis.'; end if;
  if char_length(trim(coalesce(p_nome, ''))) < 3 then raise exception 'Escreva o nome do membro.'; end if;
  select array_agg(p.id) into quem from public.perfis p join auth.users u on u.id = p.id left join public.pedidos x on x.perfil_id = p.id
    where p.aprovado and case when ct like '%@%' then lower(u.email) = ct when char_length(tl) >= 10 then right(x.telefone, 11) = right(tl, 11) else public.sem_acento(p.nome) = public.sem_acento(p_nome) end;
  update public.pedidos set situacao = 'indicou', indicado_nome = left(trim(p_nome), 80), indicado_contato = left(trim(coalesce(p_contato, '')), 120), indicacoes = indicacoes + 1, padrinho = case when cardinality(quem) = 1 then quem[1] end, atualizado_em = now() where perfil_id = d.perfil_id;
  if cardinality(quem) = 1 then perform public.avisar(u.email, 'indicacao', jsonb_build_object('nome', d.nome, 'cidade', d.cidade, 'membro', p.nome)) from public.perfis p join auth.users u on u.id = p.id where p.id = quem[1];
  else perform public.avisar_admin('sem_par', jsonb_build_object('nome', d.nome, 'indicado', left(trim(p_nome), 80))); end if;
end $$;
-- Quem desistiu, ou não foi aceito, pode apagar a conta e todos os dados
create or replace function public.apagar_pedido() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.perfis where id = auth.uid() and not aprovado and not admin) then raise exception 'Fale com a administração para sair da confraria.'; end if;
  if exists (select 1 from public.pecas where dono = auth.uid()) then raise exception 'Fale com a administração para apagar esta conta.'; end if;
  delete from auth.users where id = auth.uid();
end $$;

create or replace function public.pedidos_lista() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.eu_admin() then raise exception 'Só a administração vê os pedidos.'; end if; perform public.pedidos_apurar();
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'nome', coalesce(d.nome, p.nome), 'email', u.email, 'telefone', d.telefone, 'cep', d.cep, 'rua', d.rua, 'bairro', d.bairro, 'cidade', coalesce(d.cidade, p.cidade), 'uf', d.uf, 'apresentacao', d.apresentacao,
    'situacao', coalesce(d.situacao, 'incompleto'), 'aprovado', p.aprovado, 'indicado', d.indicado_nome, 'contato', d.indicado_contato, 'padrinho', (select nome from public.perfis where id = d.padrinho), 'ate', d.votacao_ate, 'criado_em', coalesce(d.criado_em, p.criado_em),
    'sim', (select count(*) from public.pedidos_votos v join public.perfis e on e.id = v.eleitor and e.aprovado where v.perfil_id = p.id and v.sim), 'nao', (select count(*) from public.pedidos_votos v join public.perfis e on e.id = v.eleitor and e.aprovado where v.perfil_id = p.id and not v.sim)) order by coalesce(d.criado_em, p.criado_em))
    from public.perfis p join auth.users u on u.id = p.id left join public.pedidos d on d.perfil_id = p.id where not p.admin and (d.perfil_id is not null or not p.aprovado)), '[]'::jsonb);
end $$;
-- Primeira negativa abre a chance de indicar um membro; depois da indicação, a recusa é final
create or replace function public.decidir_pedido(p_perfil uuid, p_aceitar boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare s text;
begin
  if not public.eu_admin() then raise exception 'Só a administração decide os pedidos.'; end if;
  select situacao into s from public.pedidos where perfil_id = p_perfil for update;
  if s is null then if p_aceitar then update public.perfis set aprovado = true where id = p_perfil; return; end if; raise exception 'Esta pessoa ainda não enviou o cadastro.'; end if;
  if s = 'aprovado' or (s = 'recusado' and not p_aceitar) or (s = 'negado' and not p_aceitar) then raise exception 'Este pedido já foi respondido.'; end if;
  perform public.pedido_encerrar(p_perfil, case when p_aceitar then 'aprovado' when s = 'novo' then 'negado' else 'recusado' end);
end $$;
create or replace function public.escolher_padrinho(p_perfil uuid, p_membro uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.pedidos;
begin
  if not public.eu_admin() then raise exception 'Só a administração escolhe quem confirma.'; end if;
  if not exists (select 1 from public.perfis where id = p_membro and aprovado) then raise exception 'Escolha um membro.'; end if;
  update public.pedidos set padrinho = p_membro, atualizado_em = now() where perfil_id = p_perfil and situacao = 'indicou' returning * into d;
  if d.perfil_id is null then raise exception 'Este pedido não espera uma indicação.'; end if;
  perform public.avisar(u.email, 'indicacao', jsonb_build_object('nome', d.nome, 'cidade', d.cidade, 'membro', p.nome)) from public.perfis p join auth.users u on u.id = p.id where p.id = p_membro;
end $$;
create or replace function public.responder_indicacao(p_perfil uuid, p_sim boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.pedidos; em text := (select email from auth.users where id = p_perfil); ate date := public.hoje() + 6; pn text;
begin
  select * into d from public.pedidos where perfil_id = p_perfil and situacao = 'indicou' and padrinho = auth.uid() for update;
  if d.perfil_id is null or not public.eu_aprovado() then raise exception 'Esta indicação não está com você.'; end if;
  if p_sim then
    select nome into pn from public.perfis where id = auth.uid();
    update public.pedidos set situacao = 'votacao', votacao_ate = ate, atualizado_em = now() where perfil_id = p_perfil; delete from public.pedidos_votos where perfil_id = p_perfil;
    insert into public.pedidos_votos values (p_perfil, auth.uid(), true);
    perform public.avisar(em, 'em_votacao', jsonb_build_object('nome', d.nome, 'ate', to_char(ate, 'DD/MM')));
    perform public.avisar(u.email, 'votacao', jsonb_build_object('nome', d.nome, 'cidade', d.cidade, 'membro', p.nome, 'padrinho', pn, 'ate', to_char(ate, 'DD/MM'))) from public.perfis p join auth.users u on u.id = p.id where p.aprovado and p.id <> auth.uid();
    perform public.pedidos_apurar();
  elsif d.indicacoes >= 3 then
    update public.pedidos set situacao = 'recusado', telefone = '', cep = '', rua = '', bairro = '', atualizado_em = now() where perfil_id = p_perfil;
    perform public.avisar(em, 'nao_confirmou', jsonb_build_object('nome', d.nome, 'restam', 0));
  else
    update public.pedidos set situacao = 'negado', padrinho = null, atualizado_em = now() where perfil_id = p_perfil;
    perform public.avisar(em, 'nao_confirmou', jsonb_build_object('nome', d.nome, 'restam', 3 - d.indicacoes));
  end if;
end $$;
-- O que espera por mim: convites a confirmar e votações abertas. Sem telefone, e-mail nem endereço.
create or replace function public.entradas() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.eu_aprovado() then raise exception 'Sua entrada ainda não foi aprovada.'; end if; perform public.pedidos_apurar();
  return jsonb_build_object(
    'convites', coalesce((select jsonb_agg(jsonb_build_object('id', perfil_id, 'nome', nome, 'cidade', cidade, 'uf', uf, 'apresentacao', apresentacao) order by atualizado_em) from public.pedidos where situacao = 'indicou' and padrinho = auth.uid()), '[]'::jsonb),
    'votos', coalesce((select jsonb_agg(jsonb_build_object('id', d.perfil_id, 'nome', d.nome, 'cidade', d.cidade, 'uf', d.uf, 'apresentacao', d.apresentacao, 'padrinho', (select nome from public.perfis where id = d.padrinho), 'ate', d.votacao_ate,
      'meu', (select sim from public.pedidos_votos v where v.perfil_id = d.perfil_id and v.eleitor = auth.uid()), 'votaram', (select count(*) from public.pedidos_votos v where v.perfil_id = d.perfil_id)) order by d.votacao_ate) from public.pedidos d where d.situacao = 'votacao'), '[]'::jsonb),
    'adm', case when public.eu_admin() then (select count(*) from public.pedidos where situacao in ('novo', 'decidir') or (situacao = 'indicou' and padrinho is null)) else 0 end);
end $$;
create or replace function public.votar_pedido(p_perfil uuid, p_sim boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.eu_aprovado() then raise exception 'Sua entrada ainda não foi aprovada.'; end if; if p_sim is null then raise exception 'Escolha a favor ou contra.'; end if;
  if not exists (select 1 from public.pedidos where perfil_id = p_perfil and situacao = 'votacao' and votacao_ate >= public.hoje() for update) then raise exception 'Esta votação já terminou.'; end if;
  insert into public.pedidos_votos values (p_perfil, auth.uid(), p_sim) on conflict (perfil_id, eleitor) do update set sim = excluded.sim; perform public.pedidos_apurar();
end $$;

-- Ligação com o e-mail: a chave só aparece para a administração, e o script a usa para buscar a fila
create or replace function public.correio_situacao(p_site text, p_trocar boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.eu_admin() then raise exception 'Só a administração configura os e-mails.'; end if;
  if p_site is not null then if p_site !~ '^https://[^\s#]+$' then raise exception 'O endereço do site começa com https://'; end if; insert into public.ajustes values ('site', left(p_site, 200)) on conflict (chave) do update set valor = excluded.valor; end if;
  if p_trocar or not exists (select 1 from public.ajustes where chave = 'correio') then
    insert into public.ajustes values ('correio', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')) on conflict (chave) do update set valor = excluded.valor; delete from public.ajustes where chave = 'correio_visto'; end if;
  return jsonb_build_object('site', (select valor from public.ajustes where chave = 'site'), 'chave', (select valor from public.ajustes where chave = 'correio'), 'visto', (select valor from public.ajustes where chave = 'correio_visto'),
    'fila', (select count(*) from public.correio where situacao = 'fila' and criado_em > now() - interval '7 days'), 'enviados', (select count(*) from public.correio where situacao = 'enviado'),
    'falhas', coalesce((select jsonb_agg(jsonb_build_object('para', para, 'assunto', assunto, 'erro', erro) order by id desc) from (select * from public.correio where situacao = 'falhou' order by id desc limit 5) x), '[]'::jsonb));
end $$;
create or replace function public.correio_fila(p_chave text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r jsonb;
begin
  if p_chave is null or not exists (select 1 from public.ajustes where chave = 'correio' and valor = p_chave) then raise exception 'Chave inválida.'; end if;
  insert into public.ajustes values ('correio_visto', now()::text) on conflict (chave) do update set valor = excluded.valor;
  perform public.pedidos_apurar(); perform public.backup_vigiar(); delete from public.correio where criado_em < now() - interval '60 days';
  -- reserva por 20 minutos, para nenhum e-mail sair duas vezes; o que passou de 7 dias não é mais enviado
  with x as (update public.correio c set apos = now() + interval '20 minutes', tentativas = tentativas + 1 where c.id in (select id from public.correio where situacao = 'fila' and apos <= now() and criado_em > now() - interval '7 days' order by id limit 20 for update skip locked) returning c.*)
  select jsonb_agg(jsonb_build_object('id', id, 'para', para, 'assunto', assunto, 'corpo', corpo) order by id) into r from x;
  return coalesce(r, '[]'::jsonb);
end $$;
create or replace function public.correio_feito(p_chave text, p_id bigint, p_erro text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_chave is null or not exists (select 1 from public.ajustes where chave = 'correio' and valor = p_chave) then raise exception 'Chave inválida.'; end if;
  if coalesce(p_erro, '') = '' then update public.correio set situacao = 'enviado', enviado_em = now(), erro = '' where id = p_id;
  else update public.correio set erro = left(p_erro, 200), situacao = case when tentativas >= 5 then 'falhou' else 'fila' end, apos = now() + interval '3 hours' where id = p_id and situacao = 'fila'; end if;
end $$;
revoke execute on function public.correio_texto(text, jsonb), public.avisar(text, text, jsonb), public.avisar_admin(text, jsonb), public.sem_acento(text), public.pedido_encerrar(uuid, text), public.pedidos_apurar(), public.pedir_entrada(jsonb), public.meu_pedido(), public.indicar_membro(text, text), public.apagar_pedido(), public.pedidos_lista(), public.decidir_pedido(uuid, boolean), public.escolher_padrinho(uuid, uuid), public.responder_indicacao(uuid, boolean), public.entradas(), public.votar_pedido(uuid, boolean), public.correio_situacao(text, boolean), public.correio_fila(text), public.correio_feito(text, bigint, text) from public, anon, authenticated;
grant execute on function public.pedir_entrada(jsonb), public.meu_pedido(), public.indicar_membro(text, text), public.apagar_pedido(), public.pedidos_lista(), public.decidir_pedido(uuid, boolean), public.escolher_padrinho(uuid, uuid), public.responder_indicacao(uuid, boolean), public.entradas(), public.votar_pedido(uuid, boolean), public.correio_situacao(text, boolean) to authenticated;
grant execute on function public.correio_fila(text), public.correio_feito(text, bigint, text) to anon;

-- Validação de modelos: um modelo novo fica pendente até que seus dados sejam encontrados em uma página na internet.
-- Não tem relação com a peça ser ou não réplica. Modelos anteriores a esta regra ficam sem situação ('').
alter table public.modelos add column if not exists validacao text not null default '' check (validacao in ('', 'pendente', 'validado')), add column if not exists fonte text not null default '' check (char_length(fonte) <= 1000), add column if not exists validado_em timestamptz;
alter table public.modelos alter column validacao set default 'pendente';
-- Páginas que a busca do site leu de verdade: é a prova usada na validação. Apagadas depois de 7 dias.
create table if not exists public.buscas (
  id bigint generated always as identity primary key,
  perfil_id uuid not null references public.perfis(id) on delete cascade,
  url text not null, texto text not null, criado_em timestamptz not null default now()
);
create index if not exists buscas_perfil on public.buscas(perfil_id, criado_em);
create table if not exists public.buscas_dia (perfil_id uuid not null references public.perfis(id) on delete cascade, dia date not null, vezes integer not null default 1, primary key (perfil_id, dia));
alter table public.buscas enable row level security;
alter table public.buscas_dia enable row level security;
revoke all on public.buscas, public.buscas_dia from anon, authenticated;
create or replace function public.so_letras(t text) returns text language sql immutable set search_path = '' as $$ select regexp_replace(public.sem_acento(t), '[^a-z0-9]', '', 'g') $$;
-- 20 buscas por membro ao dia e 1000 no mês no site todo, para caber na cota grátis
create or replace function public.gastar_busca() returns uuid
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not public.eu_aprovado() then raise exception 'Entre na sua conta para procurar.'; end if;
  if (select coalesce(sum(vezes), 0) from public.buscas_dia where dia >= date_trunc('month', public.hoje())::date) >= 1000 then raise exception 'A cota grátis de buscas do mês acabou. Cole o texto da página ou cadastre à mão.'; end if;
  insert into public.buscas_dia values (auth.uid(), public.hoje(), 1) on conflict (perfil_id, dia) do update set vezes = public.buscas_dia.vezes + 1 returning vezes into n;
  if n > 20 then raise exception 'Você já fez as 20 buscas de hoje. Cole o texto da página ou cadastre à mão.'; end if;
  return auth.uid();
end $$;
create or replace function public.registrar_buscas(p_perfil uuid, p_paginas jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.buscas where criado_em < now() - interval '7 days'; delete from public.buscas_dia where dia < public.hoje() - 60;
  insert into public.buscas (perfil_id, url, texto) select p_perfil, left(x->>'url', 1000), left(x->>'texto', 6000) from jsonb_array_elements(p_paginas) x where x->>'url' ~ '^https?://' limit 10;
end $$;
-- Mudar marca, nome ou referência desfaz a validação, salvo quando a administração corrige
create or replace function public.revalida_modelo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.validacao = 'validado' and new.validacao = 'validado' and (public.so_letras(old.marca), public.so_letras(old.nome), public.so_letras(old.referencia)) is distinct from (public.so_letras(new.marca), public.so_letras(new.nome), public.so_letras(new.referencia)) and not public.eu_admin() then new.validacao := 'pendente'; new.fonte := ''; new.validado_em := null; end if;
  return new;
end $$;
drop trigger if exists ao_mudar_modelo on public.modelos;
create trigger ao_mudar_modelo before update on public.modelos for each row execute function public.revalida_modelo();
-- Valida com uma página que a busca leu para esta pessoa e que cita a marca e a referência (ou o nome).
-- Só a administração pode validar sem isso.
create or replace function public.validar_modelo(p_modelo uuid, p_fonte text, p_manual boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare m public.modelos; ok boolean := false; mc text; rf text; pal text[];
begin
  select * into m from public.modelos where id = p_modelo for update;
  if m.id is null or not public.eu_aprovado() or (m.autor <> auth.uid() and not public.eu_admin()) then raise exception 'Só quem cadastrou o modelo ou a administração pode validar.'; end if;
  if coalesce(p_fonte, '') <> '' and p_fonte !~ '^https?://[^\s]+$' then raise exception 'O link da página não é válido.'; end if;
  if p_manual and public.eu_admin() then ok := true;
  else
    mc := public.so_letras(regexp_replace(m.marca, '\(.*?\)', '', 'g')); rf := public.so_letras(m.referencia);
    select array_agg(w) into pal from regexp_split_to_table(public.sem_acento(m.nome), '[^a-z0-9]+') w where char_length(w) >= 3;
    select exists (select 1 from public.buscas b, lateral (select public.so_letras(b.texto || ' ' || b.url) as t) x where b.perfil_id = auth.uid() and b.url = p_fonte and b.criado_em > now() - interval '2 days'
      and char_length(mc) >= 2 and position(mc in x.t) > 0
      and case when char_length(rf) >= 3 then position(rf in x.t) > 0 else cardinality(pal) > 0 and (select bool_and(position(w in x.t) > 0) from unnest(pal) w) end) into ok;
  end if;
  if ok then update public.modelos set validacao = 'validado', fonte = left(coalesce(p_fonte, ''), 1000), validado_em = now() where id = p_modelo; return 'validado'; end if;
  if m.validacao = '' then update public.modelos set validacao = 'pendente' where id = p_modelo; end if;
  return case when m.validacao = 'validado' then 'validado' else 'pendente' end;
end $$;
revoke execute on function public.so_letras(text), public.gastar_busca(), public.registrar_buscas(uuid, jsonb), public.revalida_modelo(), public.validar_modelo(uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.gastar_busca(), public.validar_modelo(uuid, text, boolean) to authenticated;
do $$ begin if exists (select 1 from pg_roles where rolname = 'service_role') then grant usage on schema public to service_role; grant execute on function public.registrar_buscas(uuid, jsonb) to service_role; end if; end $$;

-- Mensagens do botão Contato: ficam guardadas aqui mesmo que o e-mail falhe. Só a administração lê.
create table if not exists public.contatos (
  id bigint generated always as identity primary key,
  nome text not null, email text not null, assunto text not null default '', mensagem text not null,
  criado_em timestamptz not null default now()
);
alter table public.contatos enable row level security;
revoke all on public.contatos from anon, authenticated;
grant select, delete on public.contatos to authenticated;
drop policy if exists contatos_ler on public.contatos;
create policy contatos_ler on public.contatos for select to authenticated using (public.eu_admin());
drop policy if exists contatos_apagar on public.contatos;
create policy contatos_apagar on public.contatos for delete to authenticated using (public.eu_admin());
create or replace function public.enviar_contato(p_nome text, p_email text, p_assunto text, p_mensagem text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if char_length(trim(coalesce(p_nome, ''))) < 2 or coalesce(p_email, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(trim(coalesce(p_mensagem, ''))) < 5 then raise exception 'Preencha nome, e-mail e mensagem.'; end if;
  if (select count(*) from public.contatos where criado_em > now() - interval '1 day') >= 40 then raise exception 'Muitas mensagens hoje. Tente de novo amanhã.'; end if;
  insert into public.contatos (nome, email, assunto, mensagem) values (left(trim(p_nome), 100), left(trim(p_email), 160), left(coalesce(p_assunto, ''), 60), left(trim(p_mensagem), 3000));
  insert into public.correio (para, assunto, corpo) select u.email, 'Contato pelo site: ' || left(regexp_replace(coalesce(p_assunto, ''), '[[:cntrl:]]+', ' ', 'g'), 60), left(trim(p_nome), 100) || ' <' || left(trim(p_email), 160) || '> escreveu:' || E'\n\n' || left(trim(p_mensagem), 3000) from public.perfis p join auth.users u on u.id = p.id where p.admin and p.aprovado and u.email is not null;
end $$;

-- Cotas de fotos, para caber no plano gratuito (1 GB) com cerca de 20 membros
create or replace function public.cabe_foto(n text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare eu text := auth.uid()::text; pasta text := split_part(n, '/', 2); mes timestamptz := date_trunc('month', now() at time zone 'America/Fortaleza') at time zone 'America/Fortaleza';
begin
  if n like 'pecas/%' then return (select count(*) from storage.objects o join public.pecas p on p.id::text = split_part(o.name, '/', 2) where o.bucket_id = 'fotos' and o.name like 'pecas/%' and p.dono = auth.uid()) < 200; end if;
  if pasta = 'uso' then return (select count(*) from storage.objects o where o.bucket_id = 'fotos' and o.name like eu || '/uso/%' and o.created_at >= mes) < 10; end if;
  if pasta = 'reuniao' then return (select count(*) from storage.objects o where o.bucket_id = 'fotos' and o.name like eu || '/reuniao/%' and o.created_at >= mes) < 40; end if;
  if pasta = 'perfil' then return (select count(*) from storage.objects o where o.bucket_id = 'fotos' and o.name like eu || '/perfil/%') < 4; end if;
  return false;
end $$;
create or replace function public.uso_hospedagem() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.eu_admin() then raise exception 'Só a administração vê o uso da hospedagem.'; end if;
  return jsonb_build_object('banco', pg_database_size(current_database()), 'fotos', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects where bucket_id = 'fotos'), 'arquivos', (select count(*) from storage.objects where bucket_id = 'fotos'), 'membros', (select count(*) from public.perfis where aprovado), 'pecas', (select count(*) from public.pecas));
end $$;

revoke execute on function public.hoje(), public.semana_atual(), public.pitacos_lista(), public.dar_pitaco(text, text, text), public.votar_pitaco(uuid, integer), public.apagar_pitaco(uuid), public.mudar_casa(jsonb, text, uuid), public.casa_atual(), public.vitrine(), public.foto_publica(text), public.enviar_contato(text, text, text, text), public.cabe_foto(text), public.uso_hospedagem() from public, anon, authenticated;
grant execute on function public.hoje(), public.semana_atual(), public.pitacos_lista(), public.dar_pitaco(text, text, text), public.votar_pitaco(uuid, integer), public.apagar_pitaco(uuid), public.mudar_casa(jsonb, text, uuid), public.cabe_foto(text), public.uso_hospedagem() to authenticated;
grant usage on schema public to anon;
grant execute on function public.casa_atual(), public.vitrine(), public.foto_publica(text), public.enviar_contato(text, text, text, text) to anon, authenticated;

-- Fotos: espaço privado, até 1 MB por imagem (o site já reduz antes de enviar).
-- Caminhos: pecas/<peça>/<arquivo>, <pessoa>/perfil/, <pessoa>/reuniao/ e <pessoa>/uso/. O caminho das peças não revela o dono.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 1048576, array['image/jpeg','image/webp','image/png'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.minha_pasta(n text) returns boolean
language sql stable security definer set search_path = '' as $$
  select split_part(n, '/', 1) = auth.uid()::text or (n like 'pecas/%' and exists (select 1 from public.pecas p where p.id::text = split_part(n, '/', 2) and p.dono = auth.uid())) $$;
revoke execute on function public.minha_pasta(text) from public, anon;
grant execute on function public.minha_pasta(text) to authenticated;

drop policy if exists fotos_ler on storage.objects;
create policy fotos_ler on storage.objects for select to authenticated using (
  bucket_id = 'fotos' and public.eu_aprovado() and (public.minha_pasta(name)
    or (storage.foldername(name))[2] in ('perfil', 'reuniao')
    or exists (select 1 from public.pecas p where p.id::text = (storage.foldername(storage.objects.name))[2] and p.visivel)));
drop policy if exists fotos_ler_visitante on storage.objects;
create policy fotos_ler_visitante on storage.objects for select to anon using (bucket_id = 'fotos' and public.foto_publica(name));
drop policy if exists fotos_enviar on storage.objects;
create policy fotos_enviar on storage.objects for insert to authenticated with check (
  bucket_id = 'fotos' and public.eu_aprovado() and public.minha_pasta(name) and public.cabe_foto(name));
drop policy if exists fotos_apagar on storage.objects;
create policy fotos_apagar on storage.objects for delete to authenticated using (
  bucket_id = 'fotos' and (public.minha_pasta(name) or ((storage.foldername(name))[2] = 'reuniao' and public.eu_admin())));

-- Base de modelos: só texto, para escolher ao adicionar um relógio. Só confrades aprovados consultam, pelas funções abaixo.
create table if not exists public.base_modelos (
  id integer primary key,
  marca text not null, nome text not null, referencia text not null default '',
  estilo text not null default 'Outro', movimento text not null default 'Outro', calibre text not null default '',
  diametro numeric, espessura numeric, lug numeric, material text not null default '', resistencia integer,
  descricao text not null default '', render jsonb not null default '{"espera":1}'::jsonb,
  fonte smallint not null default 0,
  chave text not null default '',  -- referências só com letras e números, cada uma precedida de espaço
  busca text not null default ''   -- palavras sem acento, cada uma precedida de espaço; vazia = item oculto
);
alter table public.base_modelos enable row level security;
revoke all on public.base_modelos from anon, authenticated;
alter table public.modelos add column if not exists base_id integer;
create index if not exists modelos_base on public.modelos(base_id);
create index if not exists base_marca on public.base_modelos (public.so_letras(marca), chave);
do $$ begin
  create extension if not exists pg_trgm with schema extensions;
  create index if not exists base_busca on public.base_modelos using gin (busca extensions.gin_trgm_ops);
  create index if not exists base_chave on public.base_modelos using gin (chave extensions.gin_trgm_ops);
exception when others then raise notice 'Busca sem índice: %', sqlerrm; end $$;

create or replace function public.base_total() returns jsonb language sql stable security definer set search_path = '' as
$$ select case when public.eu_aprovado() then (select jsonb_build_object('modelos', count(*), 'marcas', count(distinct marca)) from public.base_modelos where busca <> '') end $$;

-- Procura enquanto a pessoa digita: todas as palavras precisam aparecer no nome ou na referência.
create or replace function public.base_buscar(p_q text, p_desde integer) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare rf text := public.so_letras(left(p_q, 120)); pal text[]; w text; cond text := 'true'; r jsonb; d integer := greatest(0, least(coalesce(p_desde, 0), 480));
begin
  if not public.eu_aprovado() then raise exception 'Sua entrada ainda não foi aprovada.'; end if;
  if char_length(rf) < 2 then return jsonb_build_object('itens', '[]'::jsonb, 'mais', false); end if;
  select array_agg(x) into pal from (select x from regexp_split_to_table(public.sem_acento(left(p_q, 120)), '[^a-z0-9]+') with ordinality t(x, n) where x <> '' and x !~ '^\d+mm$' and x not in ('relogio', 'watch', 'de', 'do', 'da', 'com', 'mm') order by n limit 8) z;
  -- as palavras só têm letras e números, então podem entrar no texto da consulta
  foreach w in array coalesce(pal, '{}') loop cond := cond || format(' and (busca like %L or chave like %L)', '% ' || w || '%', '%' || w || '%'); end loop;
  if pal is null then return jsonb_build_object('itens', '[]'::jsonb, 'mais', false); end if;
  if rf ~ '\d' then cond := format('((%s) or chave like %L)', cond, '% ' || rf || '%'); end if;
  execute format($q$ select jsonb_agg(to_jsonb(x) - 'n' order by n) from (select id, marca, nome, referencia, estilo, movimento, calibre, diametro, espessura, material, resistencia, descricao,
      row_number() over (order by case when chave || ' ' like %L then 0 when chave like %L then 1 else 2 end, case fonte when 1 then 0 else 1 end, char_length(nome), nome, referencia) n
    from public.base_modelos where %s order by n limit 25 offset %s) x $q$, '% ' || rf || ' %', '% ' || rf || '%', cond, d) into r;
  return jsonb_build_object('itens', coalesce(r - 24, '[]'::jsonb), 'mais', coalesce(jsonb_array_length(r), 0) > 24);
end $$;

-- Leva um modelo da base para o acervo (ou devolve o que já está lá). Entra sem 3D, que nasce da primeira foto.
create or replace function public.base_usar(p_id integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare b public.base_modelos; m public.modelos;
begin
  if not public.eu_aprovado() then raise exception 'Sua entrada ainda não foi aprovada.'; end if;
  select * into b from public.base_modelos where id = p_id; if b.id is null then raise exception 'Este modelo não está mais na base.'; end if;
  perform pg_advisory_xact_lock(71003, p_id);
  select * into m from public.modelos where base_id = p_id or (b.referencia <> '' and public.so_letras(referencia) = public.so_letras(b.referencia) and public.so_letras(marca) = public.so_letras(b.marca)) order by base_id nulls last, criado_em limit 1;
  if m.id is null then
    insert into public.modelos (autor, marca, nome, referencia, estilo, movimento, calibre, diametro, espessura, lug, material, resistencia, descricao, render, base_id, validacao, fonte, validado_em)
    values (auth.uid(), b.marca, b.nome, b.referencia, b.estilo, b.movimento, b.calibre, b.diametro, b.espessura, b.lug, b.material, b.resistencia, b.descricao, b.render, b.id, 'validado', 'base', now()) returning * into m;
  end if;
  return to_jsonb(m);
end $$;

-- O 3D de um modelo sem 3D pode vir da foto de qualquer confrade que tenha a peça
create or replace function public.modelo_3d(p_modelo uuid, p_receita jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.modelos;
begin
  if not public.eu_aprovado() then raise exception 'Sua entrada ainda não foi aprovada.'; end if;
  if jsonb_typeof(p_receita) is distinct from 'object' or pg_column_size(p_receita) > 4000 or p_receita ? 'espera' or not p_receita ? 'forma' then raise exception 'O 3D não pôde ser salvo. Tente com outra foto.'; end if;
  select * into m from public.modelos where id = p_modelo for update; if m.id is null then raise exception 'Este modelo não está mais no acervo.'; end if;
  if m.autor <> auth.uid() and not public.eu_admin() and not exists (select 1 from public.pecas where modelo_id = p_modelo::text and dono = auth.uid()) then raise exception 'Só quem tem este relógio pode gerar o 3D.'; end if;
  if m.render ? 'espera' then update public.modelos set render = p_receita where id = p_modelo returning * into m; end if;
  return to_jsonb(m);
end $$;
revoke execute on function public.base_total(), public.base_buscar(text, integer), public.base_usar(integer), public.modelo_3d(uuid, jsonb) from public, anon;
grant execute on function public.base_total(), public.base_buscar(text, integer), public.base_usar(integer), public.modelo_3d(uuid, jsonb) to authenticated;

-- Backup: um script na conta Google da administração copia os dados e as fotos para o Google Drive.
-- O banco guarda só o resumo (SHA-256) da chave. Quem tem a chave pode ler tudo, mas não muda nada além da data do último backup.
create or replace function public.backup_chave(p_chave text) returns boolean
language sql stable security definer set search_path = '' as $$
  select char_length(coalesce(p_chave, '')) = 64 and exists (select 1 from public.ajustes where chave = 'backup' and valor = encode(sha256(convert_to(p_chave, 'UTF8')), 'hex')) $$;

-- Para a administração: situação do backup e, quando pedido, uma chave nova, que aparece só nessa hora
create or replace function public.backup_situacao(p_nova boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare k text;
begin
  if not public.eu_admin() then raise exception 'Só a administração configura o backup.'; end if;
  if p_nova then
    k := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
    insert into public.ajustes values ('backup', encode(sha256(convert_to(k, 'UTF8')), 'hex')), ('backup_desde', now()::text) on conflict (chave) do update set valor = excluded.valor;
    delete from public.ajustes where chave = 'backup_avisado';
  end if;
  return jsonb_build_object('chave', k, 'email', (select email from auth.users where id = auth.uid()), 'desde', (select valor from public.ajustes where chave = 'backup_desde'),
    'visto', (select valor from public.ajustes where chave = 'backup_visto'), 'info', (select valor::jsonb from public.ajustes where chave = 'backup_info'));
end $$;

-- Para o script: 'tabelas' (tudo de uma vez), 'base' (em partes), 'fotos' (lista) e 'feito' (registra o sucesso)
create or replace function public.backup(p_chave text, p_parte text, p_apos integer default 0, p_info jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r jsonb; q text;
begin
  if not public.backup_chave(p_chave) then raise exception 'Chave inválida.'; end if;
  if p_parte = 'tabelas' then
    -- tabela nova entra sozinha; ficam de fora as chaves, a fila de e-mails, as buscas temporárias e a base grande, que vai à parte
    select string_agg(format('select %L::text t, (select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from public.%I x) l', c.relname, c.relname), ' union all ' order by c.relname) into q
      from pg_catalog.pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not c.relispartition and c.relname not in ('ajustes', 'correio', 'buscas', 'buscas_dia', 'base_modelos');
    -- uma consulta só, para as tabelas saírem todas do mesmo instante
    execute 'select jsonb_build_object(''em'', now(), ''tabelas'', (select jsonb_object_agg(t, l) from (' || q || ') y), ''contas'', (select coalesce(jsonb_agg(jsonb_build_object(''id'', id, ''email'', email, ''criado_em'', created_at, ''confirmado_em'', email_confirmed_at) order by created_at), ''[]''::jsonb) from auth.users where email is not null))' into r;
  elsif p_parte = 'base' then
    select coalesce(jsonb_agg(to_jsonb(x) order by x.id), '[]'::jsonb) into r from (select * from public.base_modelos where id > p_apos order by id limit 4000) x;
  elsif p_parte = 'fotos' then
    select coalesce(jsonb_agg(jsonb_build_object('c', name, 't', (metadata->>'size')::bigint) order by name), '[]'::jsonb) into r from storage.objects where bucket_id = 'fotos';
  elsif p_parte = 'feito' then
    if jsonb_typeof(p_info) is distinct from 'object' or pg_column_size(p_info) > 2000 then raise exception 'Resumo inválido.'; end if;
    insert into public.ajustes values ('backup_visto', now()::text), ('backup_info', p_info::text) on conflict (chave) do update set valor = excluded.valor;
    delete from public.ajustes where chave = 'backup_avisado'; r := 'true'::jsonb;
  else raise exception 'Parte desconhecida.'; end if;
  return r;
end $$;

-- As fotos saem pelo armazenamento, com a chave no cabeçalho do pedido
create or replace function public.foto_backup() returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin return public.backup_chave(nullif(current_setting('request.headers', true), '')::jsonb->>'x-backup-chave');
exception when others then return false; end $$;
drop policy if exists fotos_ler_backup on storage.objects;
create policy fotos_ler_backup on storage.objects for select to anon using (bucket_id = 'fotos' and (select public.foto_backup()));

-- Se o backup ficar mais de 8 dias sem dar certo, a fila de e-mails avisa a administração, uma vez por semana
create or replace function public.backup_vigiar() returns void
language plpgsql security definer set search_path = '' as $$
declare u timestamptz; a timestamptz;
begin
  select max(valor::timestamptz) into u from public.ajustes where chave in ('backup_visto', 'backup_desde');
  if u is null or u > now() - interval '8 days' then return; end if;
  select valor::timestamptz into a from public.ajustes where chave = 'backup_avisado'; if a > now() - interval '7 days' then return; end if;
  insert into public.ajustes values ('backup_avisado', now()::text) on conflict (chave) do update set valor = excluded.valor;
  perform public.avisar_admin('backup', jsonb_build_object('quando', coalesce((select to_char(valor::timestamptz at time zone 'America/Fortaleza', 'DD/MM/YYYY') from public.ajustes where chave = 'backup_visto'), 'nunca')));
-- um problema aqui não pode parar os e-mails
exception when others then raise warning 'backup_vigiar: %', sqlerrm; end $$;
revoke execute on function public.backup_chave(text), public.backup_situacao(boolean), public.backup(text, text, integer, jsonb), public.foto_backup(), public.backup_vigiar() from public, anon, authenticated;
grant execute on function public.backup_situacao(boolean) to authenticated;
grant execute on function public.backup(text, text, integer, jsonb), public.foto_backup() to anon;

-- Avisos de troca por e-mail: só a outra pessoa recebe, sem valores, telefone, endereço nem o recado escrito.
-- Nomes dos modelos fixos do site. Precisam ficar iguais aos de js/catalogo.js.
create or replace function public.modelo_nome(p_id text) returns text
language sql stable security definer set search_path = '' as $$
  select left(regexp_replace(coalesce((select m.marca || ' ' || m.nome from public.modelos m where m.id::text = p_id), ('{"cartier-wsta0041": "Cartier Tank Must (grande)", "cartier-wsta0040": "Cartier Tank Must (extragrande)", "cartier-wssa0018": "Cartier Santos de Cartier (grande)", "casio-f91w": "Casio F-91W", "casio-a158w": "Casio A158W", "casio-dw5600e": "Casio G-Shock DW-5600E", "casio-ga2100": "Casio G-Shock GA-2100", "citizen-bn0150": "Citizen Promaster Diver", "citizen-bn0151": "Citizen Promaster Diver", "citizen-nj0150": "Citizen Tsuyosa", "gs-sbga211": "Grand Seiko Snowflake", "hamilton-h69439931": "Hamilton Khaki Field Mechanical", "iwc-iw328201": "IWC Pilot''s Watch Mark XX", "longines-l37814566": "Longines HydroConquest", "longines-l37814966": "Longines HydroConquest", "nomos-tangente38": "Nomos Tangente 38", "omega-speedmaster-3861": "Omega Speedmaster Moonwatch", "omega-seamaster-azul": "Omega Seamaster Diver 300M", "omega-seamaster-preto": "Omega Seamaster Diver 300M", "orient-kamasu-preto": "Orient Kamasu (Mako III)", "orient-kamasu-azul": "Orient Kamasu (Mako III)", "orient-kamasu-verde": "Orient Kamasu (Mako III)", "orient-bambino38": "Orient Bambino 38", "rolex-124060": "Rolex Submariner", "rolex-126610ln": "Rolex Submariner Date", "rolex-124270": "Rolex Explorer", "rolex-126500ln": "Rolex Cosmograph Daytona (branco)", "rolex-126710blro": "Rolex GMT-Master II", "rolex-126234": "Rolex Datejust 36", "seiko-skx007": "Seiko SKX007", "seiko-srpd55": "Seiko 5 Sports", "seiko-srpe55": "Seiko 5 Sports 40 mm", "seiko-ssk001": "Seiko 5 Sports GMT", "seiko-ssk003": "Seiko 5 Sports GMT", "seiko-snk809": "Seiko 5 Militar", "seiko-srpb41": "Seiko Presage Cocktail Time", "seiko-srpb43": "Seiko Presage Cocktail Time", "seiko-spb143": "Seiko Prospex Diver 1965", "seiko-spb121": "Seiko Prospex Alpinist", "swatch-moonswatch": "Swatch MoonSwatch Mission to the Moon", "tag-monaco": "TAG Heuer Monaco Calibre 11", "tissot-prx-azul": "Tissot PRX Powermatic 80", "tissot-prx-preto": "Tissot PRX Powermatic 80", "tudor-bb58-preto": "Tudor Black Bay 58", "tudor-bb58-azul": "Tudor Black Bay 58", "tudor-pelagos39": "Tudor Pelagos 39"}'::jsonb)->>p_id, 'Relógio do acervo'), '\s+', ' ', 'g'), 160) $$;

create or replace function public.troca_lista(p_rotulo text, p_itens jsonb, p_um boolean) returns text
language sql stable security definer set search_path = '' as $$
  select case when count(*) = 1 then p_rotulo || ': ' || max(n) else p_rotulo || case when p_um then ' um destes' else '' end || E':\n- ' || string_agg(n, E'\n- ' order by o) end
    from (select public.modelo_nome(i->>'modelo_id') n, o from jsonb_array_elements(p_itens) with ordinality e(i, o)) x $$;

create or replace function public.troca_avisar(p_troca uuid, p_tipo text) returns void
language plpgsql security definer set search_path = '' as $$
declare eu uuid := auth.uid(); t public.trocas; l public.trocas_lances; outro uuid; rec jsonb; ent jsonb; rec_um boolean := false; ent_um boolean := false;
begin
  select * into t from public.trocas where id = p_troca; outro := case when t.de = eu then t.para else t.de end;
  select * into l from public.trocas_lances where troca_id = t.id order by id desc limit 1;
  -- até 10 avisos por dia de um membro para o mesmo colega
  if (select count(*) from public.trocas_lances x join public.trocas y on y.id = x.troca_id where x.autor = eu and outro in (y.de, y.para) and x.criado_em > now() - interval '1 day')
    + (select count(*) from public.trocas y where eu in (y.de, y.para) and outro in (y.de, y.para) and y.status in ('aceita', 'recusada', 'concluida') and y.atualizado_em > now() - interval '1 day'
        and (select x.autor from public.trocas_lances x where x.troca_id = y.id order by x.id desc limit 1) = outro) > 10 then return; end if;
  -- sempre do ponto de vista de quem recebe o e-mail
  if p_tipo = 'troca_aceita' then
    rec := t.fechado->(case when t.de = eu then 'de' else 'para' end); ent := t.fechado->(case when t.de = eu then 'para' else 'de' end);
  elsif l.autor = eu then rec := l.dou; rec_um := l.dou_um; ent := l.quero; ent_um := l.quero_um;
  else rec := l.quero; rec_um := l.quero_um; ent := l.dou; ent_um := l.dou_um; end if;
  perform public.avisar(u.email, p_tipo, jsonb_build_object(
      'nome', coalesce((select nullif(trim(regexp_replace(nome, '\s+', ' ', 'g')), '') from public.perfis where id = eu), 'Um confrade'), 'membro', coalesce(nullif(trim(regexp_replace(p.nome, '\s+', ' ', 'g')), ''), 'confrade'),
      'itens', public.troca_lista('Você recebe', rec, rec_um) || E'\n' || public.troca_lista('Você entrega', ent, ent_um),
      'recado', case when p_tipo in ('troca_proposta', 'troca_contra') then l.mensagem <> '' else t.resposta <> '' end))
    from public.perfis p join auth.users u on u.id = p.id where p.id = outro and p.aprovado;
-- um problema no aviso não pode impedir a troca
exception when others then raise warning 'troca_avisar: %', sqlerrm; end $$;
revoke execute on function public.modelo_nome(text), public.troca_lista(text, jsonb, boolean), public.troca_avisar(uuid, text) from public, anon, authenticated;
