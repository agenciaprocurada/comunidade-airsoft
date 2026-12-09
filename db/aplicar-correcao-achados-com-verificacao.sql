-- Executar o arquivo inteiro no SQL Editor do banco da ComunidadeAirsoft.
-- Verifica corpo e atributos da versão anterior; não altera chaves,
-- cadastros ou preços. Em caso de divergência, nenhuma alteração é aplicada.
begin;
do $verificar_achados$
declare atual record;
begin
  select prosrc, prosecdef, proconfig, prolang, prorettype, provolatile,
         proisstrict, proparallel, proretset, prokind
    into atual from pg_catalog.pg_proc
  where oid = 'public.katachados_sincronizar(text,jsonb)'::regprocedure;
  if atual.prosecdef is distinct from true
     or atual.proconfig is distinct from array['search_path=public']::text[]
     or atual.prolang is distinct from (select oid from pg_catalog.pg_language where lanname = 'plpgsql')
     or atual.prorettype is distinct from 'pg_catalog.jsonb'::regtype
     or atual.provolatile is distinct from 'v'
     or atual.proisstrict is distinct from false
     or atual.proparallel is distinct from 'u'
     or atual.proretset is distinct from false
     or atual.prokind is distinct from 'f'
     or encode(sha256(convert_to(btrim(replace(atual.prosrc, chr(13), ''), E' \n\t'), 'UTF8')), 'hex') is distinct from '66cff77a555c06e094be56977ba12dc5fd320de4f44065b496f69bb1482b6827' then
    raise exception 'A função atual difere da versão revisada. A correção foi interrompida sem alterações.';
  end if;
end $verificar_achados$;

create or replace function public.katachados_sincronizar(p_chave text, p_itens jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item     jsonb;
  v_id       uuid;
  v_ref      text;
  v_nome     text;
  v_url      text;
  v_preco    numeric;
  v_cheio    numeric;
  v_hoje     date := (now() at time zone 'America/Sao_Paulo')::date;
  v_refs     text[] := '{}';
  v_entraram int := 0;
  v_ignorados int := 0;
  v_sairam   int;
begin
  if p_chave is null or not exists (
    select 1 from public.integracao_chaves
    where nome = 'katachados'
      and chave_hash = encode(sha256(convert_to(p_chave, 'UTF8')), 'hex')
  ) then
    raise exception 'chave invalida' using errcode = '28000';
  end if;
  if jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) > 300 then
    raise exception 'lista invalida (array de ate 300 itens)';
  end if;

  for v_item in select * from jsonb_array_elements(p_itens) loop
    v_ref   := nullif(trim(v_item->>'ref'), '');
    v_nome  := left(trim(coalesce(v_item->>'nome', '')), 120);
    v_url   := trim(coalesce(v_item->>'url', ''));
    v_preco := nullif(v_item->>'preco', '')::numeric;
    v_cheio := nullif(v_item->>'preco_cheio', '')::numeric;
    if v_ref is null or char_length(v_nome) < 2 or v_url !~* '^https://' or v_preco is null or v_preco <= 0 then
      v_ignorados := v_ignorados + 1;
      continue;
    end if;
    if v_cheio is not null and v_cheio <= v_preco then v_cheio := null; end if;

    insert into public.achados (nome, imagem_url, status, origem, origem_ref)
    values (v_nome,
            case when v_item->>'imagem_url' ~* '^https?://' then v_item->>'imagem_url' end,
            'publicado', 'katachados', v_ref)
    on conflict (origem, origem_ref) where origem_ref is not null
    do update set nome = excluded.nome,
                  imagem_url = coalesce(excluded.imagem_url, public.achados.imagem_url),
                  status = 'publicado'
    where public.achados.nome is distinct from excluded.nome
       or public.achados.imagem_url is distinct from coalesce(excluded.imagem_url, public.achados.imagem_url)
       or public.achados.status is distinct from 'publicado'
       or not exists (
         select 1 from public.achado_ofertas o
         where o.achado_id = public.achados.id and o.loja = 'mercadolivre'
           and o.url is not distinct from v_url
           and o.preco is not distinct from round(v_preco, 2)
           and o.preco_cheio is not distinct from round(v_cheio, 2)
       )
    returning id into v_id;

    -- ON CONFLICT sem mudança não retorna linha, mas a oferta ainda é processada.
    if v_id is null then
      select id into v_id from public.achados
      where origem = 'katachados' and origem_ref = v_ref;
    end if;

    insert into public.achado_ofertas (achado_id, loja, url, preco, preco_cheio, preco_visto_em)
    values (v_id, 'mercadolivre', v_url, round(v_preco, 2), round(v_cheio, 2), v_hoje)
    on conflict (achado_id, loja)
    do update set url = excluded.url, preco = excluded.preco,
                  preco_cheio = excluded.preco_cheio, preco_visto_em = excluded.preco_visto_em;

    v_refs := v_refs || v_ref;
    v_entraram := v_entraram + 1;
  end loop;

  update public.achados set status = 'rascunho'
  where origem = 'katachados' and status = 'publicado'
    and not (origem_ref = any (v_refs));
  get diagnostics v_sairam = row_count;

  return jsonb_build_object('publicados', v_entraram, 'ignorados', v_ignorados, 'sairam', v_sairam);
end;
$$;

commit;
