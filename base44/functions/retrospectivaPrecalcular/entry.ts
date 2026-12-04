import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { calcularJornada, carregarComuns, usuariosDoVendedor } from '../../shared/retrospectiva.ts';

// Pré-calcula a "Sua Jornada" de todos os gerentes/vendedores ativos (rotina diária em dez/jan),
// para que a retrospectiva abra na hora quando o usuário entra no portal.
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req); // bloqueio-perfil-consulta
    const me = await base44.auth.me().catch(() => null);
    if (me && me.role !== 'admin') return Response.json({ error: 'Apenas administradores.' }, { status: 403 });
    const hoje = new Date();
    const ano = hoje.getMonth() === 0 ? hoje.getFullYear() - 1 : hoje.getFullYear();
    const sr = base44.asServiceRole.entities;
    const comuns = await carregarComuns(sr, ano);
    const ativos = comuns.vendedores.filter((v: any) => v.ativo !== false);
    const existentes = await sr.JornadaAnual.filter({ ano }, '-calculado_em', 1000).catch(() => []);
    let ok = 0; const falhas: string[] = [];
    for (const v of ativos) {
      try {
        const contas = usuariosDoVendedor(comuns, v);
        const dados = await calcularJornada(sr, comuns, v, contas, ano);
        const reg = { vendedor_id: v.id, user_id: contas[0]?.id || '', ano, dados, calculado_em: new Date().toISOString() };
        const ex = existentes.find((e: any) => e.vendedor_id === v.id);
        if (ex) await sr.JornadaAnual.update(ex.id, reg); else await sr.JornadaAnual.create(reg);
        ok++;
      } catch (e: any) { falhas.push(`${v.nome}: ${String(e?.message || e).slice(0, 80)}`); }
    }
    return Response.json({ success: true, ano, calculadas: ok, falhas });
  } catch (error: any) {
    return Response.json({ error: String(error?.message || error).slice(0, 300) }, { status: 500 });
  }
});
