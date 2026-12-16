import { jsPDF } from 'jspdf';
import { SIMBOLO_PNG, GRUPO_BRANCO_PNG, MARCA_DIM } from '@/lib/marcaImagens';

const NAVY = [15, 30, 53];
const NAVY_SOFT = [26, 49, 80];
const BRAND = [0, 214, 171];
const INK = [17, 24, 39];
const MUTED = [107, 114, 128];
const LINE = [229, 231, 235];
const SURFACE = [246, 247, 249];

const money = (value, digits = 2) =>
  `R$ ${Number(value || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;

const number = (value, digits = 2) =>
  Number(value || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });

const dateTime = (value) => {
  if (!value) return '—';
  return new Date(value).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
};

const loadImage = async (url) => {
  if (!url) return null;
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    const format = blob.type.includes('png') ? 'PNG' : 'JPEG';
    return { dataUrl, format };
  } catch (error) {
    return null;
  }
};

export async function buildQuotePdf(quote, settings = {}) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const width = 210;
  const margin = 16;

  const header = (page) => {
    doc.setFillColor(...NAVY);
    doc.rect(0, 0, width, 34, 'F');
    doc.setFillColor(...BRAND);
    doc.rect(0, 34, width, 1.6, 'F');

    doc.addImage(SIMBOLO_PNG, 'PNG', margin, 10.5, 11.5, 11.5 * MARCA_DIM.simbolo[1] / MARCA_DIM.simbolo[0]);
    // Logo do Grupo Villela no canto direito (quando não há logo próprio configurado)
    if (!settings.logo_url) { const lw = 34; doc.addImage(GRUPO_BRANCO_PNG, 'PNG', width - margin - lw, 10, lw, lw * MARCA_DIM.grupo[1] / MARCA_DIM.grupo[0]); }
    doc.setFont('helvetica', 'bold');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(13);
    doc.text(settings.company_name || 'Villela Exchange', margin + 14, 16.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(150, 168, 190);
    doc.text(`Cotação de Câmbio · ${settings.legal_name || 'RNC'}`, margin + 14, 21.5);

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(`Nº ${quote.number}`, width - margin, 16.5, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(150, 168, 190);
    doc.text(dateTime(quote.created_date || new Date().toISOString()), width - margin, 21.5, { align: 'right' });
    doc.text(`Página ${page}`, width - margin, 26.5, { align: 'right' });
  };

  header(1);
  let y = 44;

  const sectionTitle = (title) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(String(title).toUpperCase(), margin, y);
    y += 2;
    doc.setDrawColor(...LINE);
    doc.line(margin, y, width - margin, y);
    y += 5;
  };

  const fieldRow = (items) => {
    let x = margin;
    const colWidth = (width - margin * 2) / items.length;
    items.forEach((item) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(...MUTED);
      doc.text(item.label, x, y);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...INK);
      doc.text(String(item.value ?? '—').slice(0, 42), x, y + 5);
      x += colWidth;
    });
    y += 12;
  };

  // Cliente
  sectionTitle('Cliente');
  fieldRow([
    { label: quote.client_type === 'PF' ? 'Nome' : 'Razão social', value: quote.client_name },
    { label: quote.client_type === 'PF' ? 'CPF' : 'CNPJ', value: quote.client_doc || '—' },
  ]);
  fieldRow([
    { label: 'E-mail', value: quote.client_email || '—' },
    { label: 'Gerente responsável', value: quote.gerente_nome || quote.gerente || '—' },
  ]);

  // Operação
  sectionTitle('Operação');
  fieldRow([
    { label: 'Tipo de operação', value: quote.operation_label },
    { label: 'Natureza (BACEN)', value: quote.nature_code },
  ]);
  fieldRow([
    { label: 'Moeda', value: quote.currency_code },
    { label: 'Valor em moeda estrangeira', value: `${quote.currency_code} ${number(quote.valor_me, 4)}` },
    { label: 'Taxa aplicada', value: number(quote.taxa_cliente, 4) },
  ]);
  fieldRow([
    { label: 'PTAX de referência', value: number(quote.ptax, 4) },
    { label: 'Liquidação', value: quote.settlement || 'D0' },
    { label: 'País do beneficiário', value: quote.country || '—' },
  ]);

  // Composição
  sectionTitle('Composição do valor');
  doc.setFillColor(...SURFACE);
  doc.rect(margin, y - 5, width - margin * 2, 7, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED);
  doc.text('Descrição', margin + 3, y);
  doc.text('Alíquota', width - margin - 62, y, { align: 'right' });
  doc.text('Base de cálculo', width - margin - 26, y, { align: 'right' });
  doc.text('Valor', width - margin - 3, y, { align: 'right' });
  y += 8;

  const line = (label, sub, aliquota, base, valor, bold = false) => {
    if (y > 255) {
      doc.addPage();
      header(doc.getNumberOfPages());
      y = 44;
    }
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...INK);
    doc.text(label, margin + 3, y);
    if (sub) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(...MUTED);
      doc.text(doc.splitTextToSize(sub, 92)[0] || '', margin + 3, y + 3.2);
    }
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...INK);
    if (aliquota !== undefined) doc.text(aliquota, width - margin - 62, y, { align: 'right' });
    if (base !== undefined) doc.text(base, width - margin - 26, y, { align: 'right' });
    doc.text(valor, width - margin - 3, y, { align: 'right' });
    y += sub ? 8.5 : 7;
    doc.setDrawColor(...LINE);
    doc.line(margin, y - 4, width - margin, y - 4);
  };

  line('Valor convertido', undefined, '', '', money(quote.valor_reais));
  (quote.tributos || []).forEach((tax) => {
    line(
      tax.label || tax.tipo,
      tax.base_legal || '',
      `${number(tax.aliquota, 2)}%`,
      money(tax.base),
      money(tax.valor)
    );
  });
  if (quote.gross_up) {
    doc.setFontSize(7);
    doc.setTextColor(...MUTED);
    doc.text('Gross-up aplicado: a fonte pagadora assume o IRRF.', margin + 3, y - 1);
    y += 4;
  }
  const feeForeign = quote.tarifa_moeda && quote.tarifa_moeda !== 'BRL';
  line(
    'Tarifa',
    feeForeign ? `${money(quote.tarifa)} convertidos pela taxa aplicada` : undefined,
    '',
    '',
    feeForeign ? `${quote.tarifa_moeda} ${number(quote.tarifa_valor, 2)}` : money(quote.tarifa)
  );
  line('Total ao cliente', undefined, '', '', money(quote.total_cliente), true);

  // VET
  if (y > 235) {
    doc.addPage();
    header(doc.getNumberOfPages());
    y = 44;
  }
  doc.setFillColor(...NAVY_SOFT);
  doc.rect(margin, y + 1, width - margin * 2, 20, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text('VET · VALOR EFETIVO TOTAL', margin + 4, y + 7);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(money(quote.vet, 4), margin + 4, y + 15.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(180, 195, 214);
  doc.text(`por 1 ${quote.currency_code}`, width - margin - 4, y + 15.5, { align: 'right' });
  y += 26;

  // Validade e fonte
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...INK);
  doc.text(`Válida até ${dateTime(quote.validade)}`, margin, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED);
  doc.text(
    `Fonte da taxa: ${quote.fonte_taxa || 'mercado'} · ${dateTime(quote.timestamp_taxa)} · Spread e receita da mesa não integram este documento.`,
    margin,
    y + 4.5
  );
  if (quote.observacoes) {
    doc.text(doc.splitTextToSize(`Observações: ${quote.observacoes}`, width - margin * 2), margin, y + 9.5);
  }

  // Rodapé
  const footerY = 279;
  doc.setDrawColor(...LINE);
  doc.line(margin, footerY, width - margin, footerY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...NAVY);
  doc.text(`${settings.company_name || 'Villela Exchange'} — ${settings.legal_name || 'RNC'}${settings.cnpj ? ` · CNPJ ${settings.cnpj}` : ''}`, margin, footerY + 4.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(...MUTED);
  doc.text(
    doc.splitTextToSize(
      settings.disclaimer ||
        'Cotação indicativa sujeita a variação de mercado e à confirmação no fechamento do contrato de câmbio. Cálculos tributários estimativos.',
      width - margin * 2
    ),
    margin,
    footerY + 9
  );

  const logo = await loadImage(settings.logo_url);
  if (logo) {
    try {
      doc.addImage(logo.dataUrl, logo.format, width - margin - 12, 9.5, 12, 12);
    } catch (error) {
      // logo opcional
    }
  }

  return doc.output('blob');
}

export async function downloadQuotePdf(quote, settings) {
  const blob = await buildQuotePdf(quote, settings);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `cotacao-${quote.number || 've'}.pdf`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}