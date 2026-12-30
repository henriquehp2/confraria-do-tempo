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

