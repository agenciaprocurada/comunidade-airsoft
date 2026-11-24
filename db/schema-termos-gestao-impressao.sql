-- ============================================================
-- Comunidade Airsoft — gestao: imprimir os termos assinados
--
-- Quem entra na gestao (link + senha) pode baixar/imprimir o termo assinado
-- dos inscritos que JA estao ligados a uma assinatura. Diferente do resto da
-- gestao, aqui sai o termo COMPLETO (CPF, telefone, e-mail, assinatura):
-- decisao do dono, que so repassa o link e a senha a quem e de confianca.
--
--   * Exige sessao valida da gestao; so enxerga o evento da propria sessao.
--   * p_inscrito = null devolve todos (ordem da lista); com id, so aquele.
--   * Devolve o mesmo formato de termo_assinado() + o nome do inscrito.
--
-- Aplicar DEPOIS de schema-termos-gestao.sql. Pode rodar mais de uma vez.
-- ============================================================

create or replace function public.gestao_termos(p_sessao text, p_inscrito uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_ev uuid := public.gestao_evento(p_sessao);
begin
  if v_ev is null then
    return null;
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'inscrito_nome', i.nome,
      'evento', jsonb_build_object(
        'nome', e.nome, 'data_evento', e.data_evento, 'horario', e.horario,
        'local_evento', e.local_evento, 'organizador', e.organizador,
        'texto', coalesce(a.texto, e.texto), 'texto_hash', a.texto_hash
      ),
      'assinatura', jsonb_build_object(
        'nome', a.nome, 'email', a.email, 'telefone', a.telefone, 'cpf', a.cpf,
        'nascimento', a.nascimento, 'equipe', a.equipe, 'assinatura', a.assinatura,
        'texto_hash', a.texto_hash, 'ip', a.ip, 'user_agent', a.user_agent,
        'assinado_em', a.assinado_em
      )
    ) order by case i.lado when 'PMC/VIETCONG' then 1 when 'MILITAR' then 2 else 3 end, i.ordem, i.criado_em)
    from public.termos_inscritos i
    join public.termos_assinaturas a on a.id = i.assinatura_id
    join public.termos_eventos e on e.id = i.evento_id
    where i.evento_id = v_ev
      and (p_inscrito is null or i.id = p_inscrito)
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.gestao_termos(text, uuid) from public;
grant execute on function public.gestao_termos(text, uuid) to anon, authenticated;
