import { toNumber } from '@/cambio/lib/format';

export function buildQuotePayload({ form, model, operation, currency, rate, market, settings, user, status }) {
  const minutes = Number(settings?.validity_minutes) || 10;
  const validity = new Date(Date.now() + minutes * 60000);
  const now = new Date().toISOString();

  return {
    client_id: form.clientId || '',
    client_name: form.clientName,
    client_doc: form.clientDoc,
    client_type: form.clientType,
    client_email: form.clientEmail || '',
    operation_id: operation.id,
    operation_label: operation.label,
    direction: operation.direction,
    nature_code: form.nature || operation.nature,
    currency_code: currency.code,
    valor_me: model.valorMe,
    valor_reais: model.valorReais,
    taxa_mercado: model.baseRate,
    fonte_taxa: market?.source || '',
    timestamp_taxa: rate?.timestamp || now,
    ptax: model.ptax,
    tipo_spread: form.spreadType,
    spread: toNumber(form.spreadValue),
    taxa_cliente: model.clientRate,
    tarifa: model.fee,
    tarifa_moeda: model.feeCurrency,
    tarifa_valor: model.feeInput,
    tributos: model.taxes,
    gross_up: !!form.grossUp,
    total_cliente: model.totalCliente,
    vet: model.vet,
    receita_ve: model.receitaVe,
    validade: validity.toISOString(),
    status,
    gerente: user?.email || '',
    gerente_nome: user?.full_name || '',
    settlement: form.settlement,
    country: form.country,
    favored: !!form.favored,
    observacoes: form.notes,
    anexos: form.attachments || [],
    audit: [
      {
        action: status === 'rascunho' ? 'Rascunho criado' : 'Cotação emitida',
        by: user?.email || '',
        at: now,
        detail:
          form.spreadType === 'percent'
            ? `Spread ${toNumber(form.spreadValue)}%`
            : `Spread R$ ${toNumber(form.spreadValue)}/unidade`,
      },
    ],
  };
}