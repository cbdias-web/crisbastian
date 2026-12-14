import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { receberParcela } from '../../shared/parcelaRecebimento.ts';

// ÚNICO caminho para receber (baixar) uma parcela. Substitui os 3 caminhos que existiam no front
// (Parcelas Vincendas, Pipeline "receber" e Pipeline com data/valor). Garante:
//  - 1 parcela = 1 venda de recorrência (idempotente: segunda chamada devolve a venda já criada)
//  - a venda de recorrência nasce VINCULADA (venda_origem_id, parcela_id, numero/total, contrato_id)
//  - valor_total_contrato = total do contrato (não o valor da parcela)
//  - data no fuso de Brasília
//  - comissão do vendedor sobre a parcela (mesma regra de antes)
//
// Body: { parcela_id, data_recebimento?, valor_recebido?, contrato_id?, comprovantes?, contrato_assinado_url?, contrato_assinado_nome?, boleto_url?, boleto_nome?, observacao? }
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

    const resultado = await receberParcela(base44, parcela, body);
    return Response.json(resultado);
  } catch (error: any) {
    console.error('receberParcelaVenda:', error?.message);
    return Response.json({ error: String(error?.message || error).slice(0, 300) }, { status: 500 });
  }
});