import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { acharVendedor } from '../../shared/vendedorResolver.ts';
import { calcularJornada, carregarComuns, usuariosDoVendedor, VERSAO_JORNADA } from '../../shared/retrospectiva.ts';

// "Sua Jornada {ano}" — retrospectiva anual do gerente/vendedor (estilo Spotify Wrapped).
// Calculada no servidor e guardada em JornadaAnual: cada usuário só recebe os próprios números.
// Body: { ano?, vendedor_id? (só admin — prévia/espelhamento), acao?: 'assistida' }
const VALIDADE_H = 12;

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req); // bloqueio-perfil-consulta
    const me = await base44.auth.me().catch(() => null);
    if (!me) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (me.role === 'consulta' || me.role === 'indicador') return Response.json({ error: 'Retrospectiva disponível apenas para gerentes e vendedores.' }, { status: 403 });

    const body = (await req.json().catch(() => ({}))) || {};
    const ano = Number(body.ano) || new Date().getFullYear();
    const sr = base44.asServiceRole.entities;
    const admin = me.role === 'admin';

    const vendedores = await sr.Vendedor.list('nome', 1000);
    const r = admin && body.vendedor_id ? acharVendedor(vendedores, { vendedor_id: body.vendedor_id }) : acharVendedor(vendedores, { user: me });
    const v = r?.vendedor;
    if (!v) return Response.json({ success: true, disponivel: false, motivo: 'Seu usuário não está ligado a um cadastro de gerente/vendedor.' });

    const cache = (await sr.JornadaAnual.filter({ vendedor_id: v.id, ano }, '-calculado_em', 1).catch(() => []))[0];

    if (body.acao === 'assistida') {
      if (cache && !(admin && body.vendedor_id)) await sr.JornadaAnual.update(cache.id, { assistida_em: new Date().toISOString() });
      return Response.json({ success: true });
    }

    const fresco = cache?.dados && cache.dados.versao === VERSAO_JORNADA && cache.calculado_em && (Date.now() - new Date(cache.calculado_em).getTime()) < VALIDADE_H * 3600_000;
    if (fresco && !body.recalcular) return Response.json({ ...cache.dados, assistida: !!cache.assistida_em, cache: true });

    const comuns = await carregarComuns(sr, ano);
    const contas = admin && body.vendedor_id ? usuariosDoVendedor(comuns, v) : [me, ...usuariosDoVendedor(comuns, v)];
    const dados = await calcularJornada(sr, comuns, v, contas, ano);
    const reg = { vendedor_id: v.id, user_id: contas[0]?.id || '', ano, dados, calculado_em: new Date().toISOString() };
    if (cache) await sr.JornadaAnual.update(cache.id, reg); else await sr.JornadaAnual.create(reg);
    return Response.json({ ...dados, assistida: !!cache?.assistida_em });
  } catch (error: any) {
    return Response.json({ error: String(error?.message || error).slice(0, 300) }, { status: 500 });
  }
});
