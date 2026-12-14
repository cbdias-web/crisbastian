import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { estornarParcela } from '../../shared/parcelaRecebimento.ts';

// Reabre uma parcela já baixada: remove a venda de recorrência gerada (e suas comissões)
// e devolve a parcela para "pendente", pronta para nova baixa ou para ser dividida.
//
// Body: { parcela_id }
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req); // bloqueio-perfil-consulta
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role === 'consulta') return Response.json({ error: 'Acesso não permitido para este perfil.' }, { status: 403 });
    const body = await req.json().catch(() => ({})) || {};
    if (!body.parcela_id) return Response.json({ error: 'parcela_id é obrigatório' }, { status: 400 });

    const sr = base44.asServiceRole.entities;
    const parcela = await sr.ParcelaVenda.get(body.parcela_id).catch((e: any) => (e?.status === 404 ? null : Promise.reject(e)));
    if (!parcela) return Response.json({ error: 'Parcela não encontrada' }, { status: 404 });

    const resultado = await estornarParcela(base44, parcela);
    return Response.json({ success: true, ...resultado });
  } catch (error: any) {
    console.error('estornarParcelaVenda:', error?.message);
    return Response.json({ error: String(error?.message || error).slice(0, 300) }, { status: 500 });
  }
});