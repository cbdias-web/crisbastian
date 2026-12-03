import { base44 } from '@/api/base44Client';
import { buildQuotePdf, downloadQuotePdf } from '@/cambio/lib/quotePdf';

const pad = (n) => String(n).padStart(6, '0');

export async function nextQuoteNumber() {
  const prefix = `VE-${new Date().getFullYear()}-`;
  try {
    const count = await base44.entities.CotacaoCambio.count({ number: { $regex: `^${prefix}` } });
    return `${prefix}${pad(Number(count || 0) + 1)}`;
  } catch (error) {
    return `${prefix}${pad(Date.now() % 999999)}`;
  }
}

export async function createQuote(payload, status) {
  const number = await nextQuoteNumber();
  return base44.entities.CotacaoCambio.create({ ...payload, number, status });
}

export async function finalizeEmission(created, { settings } = {}) {
  try {
    const blob = await buildQuotePdf(created, settings || {});
    const file = new File([blob], `cotacao-${created.number}.pdf`, { type: 'application/pdf' });
    const upload = await base44.integrations.Core.UploadPrivateFile({ file });
    if (!upload?.file_uri) return created;
    return await base44.entities.CotacaoCambio.update(created.id, { pdf_url: upload.file_uri });
  } catch (error) {
    return created;
  }
}

export async function openQuotePdf(quote, settings) {
  if (quote?.pdf_url) {
    try {
      const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({
        file_uri: quote.pdf_url,
        expires_in: 600,
      });
      window.open(signed_url, '_blank');
      return;
    } catch (error) {
      // gera novamente abaixo
    }
  }
  await downloadQuotePdf(quote, settings || {});
}

export function quoteSummaryText(quote, currencyCode) {
  const lines = [
    `*Cotação ${quote.number}*`,
    `Operação: ${quote.operation_label}`,
    `Cliente: ${quote.client_name}`,
    `Valor: ${currencyCode} ${Number(quote.valor_me || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    `Taxa: ${Number(quote.taxa_cliente || 0).toLocaleString('pt-BR', { minimumFractionDigits: 4, maximumFractionDigits: 4 })}`,
    `Total: R$ ${Number(quote.total_cliente || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    `VET: R$ ${Number(quote.vet || 0).toLocaleString('pt-BR', { minimumFractionDigits: 4, maximumFractionDigits: 4 })}`,
    `Válida até ${new Date(quote.validade).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}`,
    'Villela Exchange — cotação indicativa.',
  ];
  return lines.join('\n');
}