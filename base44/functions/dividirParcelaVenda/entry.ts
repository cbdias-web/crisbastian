import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { hojeBrasilia } from '../../shared/diaUtil.ts';
import { estornarParcela, receberParcela } from '../../shared/parcelaRecebimento.ts';

// Divide uma parcela em duas: a parte paga agora (baixada na hora, com venda de recorrência)
// e o saldo, que fica pendente no vencimento final.
// Se a parcela já estava baixada, a baixa é estornada antes da divisão.
//
// Body: { parcela_id, valor_pago, data_pagamento?, data_vencimento_saldo?, contrato_id?, comprovantes?, observacao? }
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req); // bloqueio-perfil-consulta
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role === 'consulta') return Response.json({ error: 'Acesso não permitido para este perfil.' }, { status: 403 });
    const body = await req.json().catch(() => ({})) || {};
    if (!body.parcela_id) return Response.json({ error: 'parcela_id é obrigatório' }, { status: 400 });

    const sr = base44.asServiceRole.entities;
    let parcela = await sr.ParcelaVenda.get(body.parcela_id).catch((e: any) => (e?.status === 404 ? null : Promise.reject(e)));
    if (!parcela) return Response.json({ error: 'Parcela não encontrada' }, { status: 404 });

    // Reabre a baixa anterior, se houver, para dividir a parcela inteira
    if (parcela.status === 'recebida' || parcela.venda_gerada_id) {
      await estornarParcela(base44, parcela);
      parcela = await sr.ParcelaVenda.get(parcela.id);
    }

    const total = Math.round((Number(parcela.valor_parcela) || 0) * 100) / 100;
    const valorPago = Math.round((Number(body.valor_pago) || 0) * 100) / 100;
    if (!(valorPago > 0) || valorPago >= total) {
      return Response.json({ error: 'O valor pago agora deve ser maior que zero e menor que o valor da parcela.' }, { status: 400 });
    }
    const saldo = Math.round((total - valorPago) * 100) / 100;
    const dataPag = /^\d{4}-\d{2}-\d{2}$/.test(body.data_pagamento || '') ? body.data_pagamento : hojeBrasilia();
    const vencSaldo = /^\d{4}-\d{2}-\d{2}$/.test(body.data_vencimento_saldo || '') ? body.data_vencimento_saldo : (parcela.data_vencimento || dataPag);

    // Cronograma da venda, para renumerar as parcelas depois da divisão
    let cronograma = [parcela];
    if (parcela.venda_id) {
      const lista = await sr.ParcelaVenda.filter({ venda_id: parcela.venda_id }, 'numero_parcela', 100).catch(() => []);
      if (lista.length) cronograma = lista;
    }
    cronograma = cronograma.slice().sort((a: any, b: any) =>
      (Number(a.numero_parcela) || 0) - (Number(b.numero_parcela) || 0) ||
      String(a.data_vencimento || '').localeCompare(String(b.data_vencimento || '')));

    // Saldo: nova parcela com os mesmos dados da original, pendente no vencimento final
    const saldoParcela = await sr.ParcelaVenda.create({
      venda_id: parcela.venda_id || '',
      cliente_nome: parcela.cliente_nome || '',
      cliente_cpf_cnpj: parcela.cliente_cpf_cnpj || '',
      produto: parcela.produto || '',
      vendedor_id: parcela.vendedor_id || '',
      vendedor_nome: parcela.vendedor_nome || '',
      percentual_comissao: parcela.percentual_comissao || 0,
      indicadores: parcela.indicadores || [],
      forma_pagamento: parcela.forma_pagamento || '',
      valor_parcela: saldo,
      numero_parcela: (Number(parcela.numero_parcela) || 1) + 1,
      total_parcelas: (Number(parcela.total_parcelas) || 1) + 1,
      data_vencimento: vencSaldo,
      status: 'pendente',
      pipeline_id: parcela.pipeline_id || '',
    });

    // Renumera: a parte paga fica no lugar da parcela original e o saldo logo depois
    const ordem: string[] = [];
    for (const p of cronograma) {
      if (p.id === parcela.id) { ordem.push(p.id); ordem.push(saldoParcela.id); }
      else ordem.push(p.id);
    }
    if (!ordem.includes(parcela.id)) { ordem.unshift(parcela.id); ordem.push(saldoParcela.id); }
    for (let i = 0; i < ordem.length; i++) {
      await sr.ParcelaVenda.update(ordem[i], { numero_parcela: i + 1, total_parcelas: ordem.length });
    }

    // O compromisso em aberto (Pipeline) passa para o saldo
    await sr.ParcelaVenda.update(parcela.id, { valor_parcela: valorPago, pipeline_id: '' });

    const pagoAtual = await sr.ParcelaVenda.get(parcela.id);
    const recibo = await receberParcela(base44, pagoAtual, {
      data_recebimento: dataPag,
      valor_recebido: valorPago,
      contrato_id: body.contrato_id || '',
      comprovantes: body.comprovantes,
      observacao: body.observacao || `Parcela ${pagoAtual.numero_parcela}/${pagoAtual.total_parcelas} — pagamento parcial (saldo de ${saldo.toFixed(2)} em ${vencSaldo})`,
    });

    return Response.json({
      success: true,
      venda_id: recibo.venda_id,
      saldo_parcela_id: saldoParcela.id,
      valor_pago: valorPago,
      saldo,
      data_pagamento: dataPag,
      data_vencimento_saldo: vencSaldo,
      total_parcelas: ordem.length,
    });
  } catch (error: any) {
    console.error('dividirParcelaVenda:', error?.message);
    return Response.json({ error: String(error?.message || error).slice(0, 300) }, { status: 500 });
  }
});