// Células crescem conforme o conteúdo, sem encolher a fonte ou sobrepor linhas.
export function renderJarvisPdfTable(ctx, section) {
  const { doc } = ctx;
  const padding = 3;
  const leading = 4.8;
  const columns = section.colunas.map(ctx.text);
  const rows = section.linhas.map(row => columns.map((_, index) => ctx.text(row[index])));
  const key = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  ctx.font(9.5);
  const specs = columns.map((label, index) => {
    const numeric = /^(valor|volume|vendas$|qtd|quantidade|total|comissao)/.test(key(label));
    const date = /^(data|vencimento)/.test(key(label));
    const measured = Math.max(doc.getTextWidth(label), ...rows.map(row => doc.getTextWidth(row[index])));
    return { numeric, fixed: numeric || date, desired: numeric || date ? Math.max(23, measured + padding * 2) : Math.min(92, Math.max(30, Math.sqrt(measured) * 7)) };
  });
  const fixedTotal = specs.reduce((sum, spec) => sum + (spec.fixed ? spec.desired : 0), 0);
  const flexTotal = specs.reduce((sum, spec) => sum + (!spec.fixed ? spec.desired : 0), 0);
  const widths = specs.map(spec => !flexTotal ? spec.desired * ctx.contentWidth / fixedTotal : spec.fixed ? spec.desired : spec.desired * (ctx.contentWidth - fixedTotal) / flexTotal);
  // Um conjunto excepcional de colunas numéricas ainda fica dentro da página.
  if (widths.some(width => width < padding * 2 + 5)) widths.fill(ctx.contentWidth / columns.length);
  const wrap = (row, bold = false) => {
    ctx.font(9.5, bold);
    return row.map((cell, index) => doc.splitTextToSize(cell, widths[index] - padding * 2));
  };
  const headerLines = wrap(columns, true);
  const headerHeight = Math.max(...headerLines.map(lines => lines.length)) * leading + padding * 2;
  const firstRowLines = rows.length ? wrap(rows[0]) : [['']];
  const firstRowHeight = Math.max(...firstRowLines.map(lines => lines.length)) * leading + padding * 2;
  // Tabela que cabe inteira numa folha não é partida ao meio: se não couber no
  // espaço restante, começa na página seguinte com o título.
  const alturaTotal = headerHeight + rows.reduce((sum, row) => {
    const lines = wrap(row);
    return sum + Math.max(...lines.map(l => l.length)) * leading + padding * 2;
  }, 0) + 10;
  const blocoTotal = alturaTotal + (section.titulo ? 14 : 0);
  if (blocoTotal <= ctx.bottom - 34 && ctx.y + blocoTotal > ctx.bottom) ctx.newPage();
  if (section.titulo) ctx.heading(section.titulo, headerHeight + Math.min(firstRowHeight, 35));
  else ctx.ensure(headerHeight + Math.min(firstRowHeight, 35));
  const drawCells = (cells, height, header, total) => {
    if (header || total) {
      doc.setFillColor(...(header ? [235, 243, 243] : [241, 245, 249]));
      doc.rect(ctx.left, ctx.y, ctx.contentWidth, height, 'F');
    }
    ctx.font(9.5, header || total, header ? [15, 30, 53] : ctx.ink);
    let x = ctx.left;
    cells.forEach((lines, index) => {
      const right = specs[index].numeric;
      lines.forEach((line, lineIndex) => doc.text(line, right ? x + widths[index] - padding : x + padding, ctx.y + padding + 3.2 + lineIndex * leading, { align: right ? 'right' : 'left' }));
      x += widths[index];
    });
    ctx.y += height;
    ctx.rule(ctx.y);
  };
  const header = () => drawCells(headerLines, headerHeight, true, false);
  const continuation = () => {
    ctx.newPage();
    if (section.titulo) {
      ctx.font(10, true, ctx.accent);
      const lines = doc.splitTextToSize(`${ctx.text(section.titulo)} (continuação)`, ctx.contentWidth);
      lines.forEach(line => { doc.text(line, ctx.left, ctx.y); ctx.y += 5; });
      ctx.y += 3;
    }
    header();
  };
  header();
  if (!rows.length) {
    ctx.ensure(15);
    ctx.font(10);
    doc.text('Nenhum registro informado.', ctx.left + padding, ctx.y + 7);
    ctx.y += 17;
  }
  rows.forEach((row) => {
    const total = row.slice(0, 2).some(cell => /^total\b/i.test(cell.trim()));
    const cells = wrap(row, total);
    const lineCount = Math.max(1, ...cells.map(lines => lines.length));
    const height = lineCount * leading + padding * 2;
    const pageCapacity = ctx.bottom - 34 - headerHeight - (section.titulo ? 20 : 0);
    if (height <= pageCapacity && ctx.y + height > ctx.bottom) continuation();
    let offset = 0;
    while (offset < lineCount) {
      const available = Math.floor((ctx.bottom - ctx.y - padding * 2) / leading);
      if (available < 1) { continuation(); continue; }
      const count = Math.min(available, lineCount - offset);
      drawCells(cells.map(lines => lines.slice(offset, offset + count)), count * leading + padding * 2, false, total);
      offset += count;
      if (offset < lineCount) continuation();
    }
  });
  ctx.y += 10;
}