import { hojeBrasilia } from './diaUtil.ts';

// Rotinas únicas de parcela, usadas por receberParcelaVenda, estornarParcelaVenda e dividirParcelaVenda.
// Regra: 1 parcela = 1 venda de recorrência vinculada (idempotente).

// Reabre (estorna) uma parcela liquidada: remove a venda de recorrência gerada,
// suas comissões e devolve a parcela para "pendente".
export async function estornarParcela(base44: any, parcela: any) {
  const sr = base44.asServiceRole.entities;
  let vendaRemovida = '';
  if (parcela.venda_gerada_id) {
    const venda = await sr.Venda.get(parcela.venda_gerada_id).catch((e: any) => (e?.status === 404 ? null : Promise.reject(e)));
    // só remove a venda criada por esta parcela
    if (venda && (!venda.parcela_id || venda.parcela_id === parcela.id)) {
      const [comissoes, espelhamentos] = await Promise.all([
        sr.Comissao.filter({ venda_id: venda.id }).catch(() => []),
        sr.ComissaoEspelhamento.filter({ venda_id: venda.id }).catch(() => []),
      ]);
      for (const c of comissoes) await sr.Comissao.delete(c.id).catch(() => {});
      for (const c of espelhamentos) await sr.ComissaoEspelhamento.delete(c.id).catch(() => {});
      await sr.Venda.delete(venda.id).catch(() => {});
      vendaRemovida = venda.id;
    }
  }
  await sr.ParcelaVenda.update(parcela.id, { status: 'pendente', data_recebimento: null, venda_gerada_id: null });
  if (parcela.pipeline_id) await sr.Pipeline.update(parcela.pipeline_id, { temperatura: 'Quente' }).catch(() => {});
  return { venda_removida: vendaRemovida };
}

// Recebe (baixa) uma parcela: cria a venda de recorrência com comissão e fecha a parcela.
export async function receberParcela(base44: any, parcela: any, opts: any = {}) {
  const sr = base44.asServiceRole.entities;

  if (parcela.status === 'recebida' && parcela.venda_gerada_id) {
    return { success: true, ja_recebida: true, venda_id: parcela.venda_gerada_id };
  }
  const ja = await sr.Venda.filter({ parcela_id: parcela.id }, '-created_date', 1);
  if (ja[0]) {
    await sr.ParcelaVenda.update(parcela.id, { status: 'recebida', data_recebimento: parcela.data_recebimento || ja[0].data, venda_gerada_id: ja[0].id });
    return { success: true, ja_recebida: true, venda_id: ja[0].id };
  }

  const origem = parcela.venda_id ? await sr.Venda.get(parcela.venda_id).catch(() => null) : null;
  const hoje = hojeBrasilia();
  const dataRec = /^\d{4}-\d{2}-\d{2}$/.test(opts.data_recebimento || '') ? opts.data_recebimento : hoje;
  const valor = Number(opts.valor_recebido) > 0 ? Number(opts.valor_recebido) : Number(parcela.valor_parcela) || 0;
  const contratoId = opts.contrato_id || origem?.contrato_id || '';

  const vendaData: any = {
    produto: parcela.produto || origem?.produto || '',
    assessor_comercial: parcela.vendedor_nome || origem?.assessor_comercial || '',
    vendedor_id: parcela.vendedor_id || origem?.vendedor_id || '',
    time: origem?.time || '',
    cliente: parcela.cliente_nome || origem?.cliente || '',
    cpf_cnpj: parcela.cliente_cpf_cnpj || origem?.cpf_cnpj || '',
    valor,
    valor_total_contrato: origem?.valor_total_contrato || valor,
    num_parcelas: parcela.total_parcelas || 1,
    data: dataRec,
    forma_pagamento: parcela.forma_pagamento || origem?.forma_pagamento || '',
    percentual_comissao: parcela.percentual_comissao || 0,
    indicadores: parcela.indicadores || origem?.indicadores || [],
    tipo_venda: 'recorrencia',
    estrutura_pagamento: 'parcela',
    venda_origem_id: parcela.venda_id || '',
    parcela_id: parcela.id,
    numero_parcela: parcela.numero_parcela,
    total_parcelas: parcela.total_parcelas,
    observacao: opts.observacao || `Parcela ${parcela.numero_parcela}/${parcela.total_parcelas} recebida`,
  };
  if (contratoId) vendaData.contrato_id = contratoId;
  if (Array.isArray(opts.comprovantes) && opts.comprovantes.length) vendaData.comprovantes = opts.comprovantes;
  for (const k of ['contrato_assinado_url', 'contrato_assinado_nome', 'boleto_url', 'boleto_nome']) if (opts[k]) vendaData[k] = opts[k];
  if (opts.contrato_id) { vendaData.origem_registro = 'contrato'; vendaData.autorizacao_status = 'autorizada'; }

  const venda = await sr.Venda.create(vendaData);

  if (parcela.vendedor_id && parcela.percentual_comissao) {
    await sr.Comissao.create({
      venda_id: venda.id,
      vendedor_id: parcela.vendedor_id,
      vendedor_nome: parcela.vendedor_nome,
      valor_venda: valor,
      percentual: parcela.percentual_comissao,
      valor_comissao: (valor * parcela.percentual_comissao) / 100,
      data_venda: dataRec,
      pago: false,
    }).catch(() => {});
  }
  await sr.ParcelaVenda.update(parcela.id, { status: 'recebida', data_recebimento: dataRec, venda_gerada_id: venda.id });
  if (parcela.pipeline_id) await sr.Pipeline.update(parcela.pipeline_id, { temperatura: 'Fechado' }).catch(() => {});

  return { success: true, venda_id: venda.id };
}