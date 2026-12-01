// Diagramação do relatório do Jarvis. Todas as medidas são em milímetros.
export function pdfText(value) {
  return String(value ?? '').normalize('NFC').replace(/\r/g, '').replace(/\t/g, ' ').replace(/\u00a0/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1');
}

export function createJarvisPdfLayout(doc, { titulo, subtitulo, orientation = 'portrait' }) {
  const ctx = { doc, text: pdfText, left: 18, y: 0, orientation };
  ctx.ink = [30, 41, 59];
  ctx.accent = [0, 115, 105];
  ctx.font = (size = 11, bold = false, color = ctx.ink) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
    doc.setCharSpace(0);
  };
  ctx.measure = () => {
    ctx.width = doc.internal.pageSize.getWidth();
    ctx.height = doc.internal.pageSize.getHeight();
    ctx.contentWidth = ctx.width - ctx.left * 2;
    ctx.bottom = ctx.height - 22;
  };
  ctx.rule = (y) => {
    doc.setDrawColor(214, 223, 230);
    doc.setLineWidth(0.25);
    doc.line(ctx.left, y, ctx.width - ctx.left, y);
  };
  ctx.header = () => {
    ctx.measure();
    ctx.font(10, true, [15, 30, 53]);
    doc.text('VILLELA EXCHANGE', ctx.left, 17);
    ctx.font(8.5, false, [82, 98, 112]);
    doc.text('Relatório gerado pelo Jarvis', ctx.width - ctx.left, 17, { align: 'right' });
    ctx.rule(23);
    ctx.y = 34;
  };
  ctx.newPage = (nextOrientation = ctx.orientation) => {
    doc.addPage('a4', nextOrientation);
    ctx.orientation = nextOrientation;
    ctx.header();
  };
  ctx.ensure = (height) => {
    if (ctx.y + height > ctx.bottom) ctx.newPage();
  };
  ctx.heading = (title, reserve = 18) => {
    ctx.font(13, true, ctx.accent);
    const lines = doc.splitTextToSize(pdfText(title), ctx.contentWidth);
    ctx.ensure(lines.length * 6.2 + 7 + reserve);
    ctx.font(13, true, ctx.accent);
    lines.forEach((line, index) => doc.text(line, ctx.left, ctx.y + index * 6.2));
    ctx.y += lines.length * 6.2 + 5;
  };
  ctx.header();
  ctx.font(22, true, [15, 30, 53]);
  const titleLines = doc.splitTextToSize(pdfText(titulo), ctx.contentWidth);
  titleLines.forEach((line) => {
    ctx.ensure(10);
    ctx.font(22, true, [15, 30, 53]);
    doc.text(line, ctx.left, ctx.y);
    ctx.y += 9;
  });
  ctx.y += 2;
  if (subtitulo) {
    ctx.font(10, false, [71, 85, 105]);
    const lines = doc.splitTextToSize(pdfText(subtitulo), ctx.contentWidth);
    lines.forEach((line) => {
      ctx.ensure(5.5);
      ctx.font(10, false, [71, 85, 105]);
      doc.text(line, ctx.left, ctx.y);
      ctx.y += 5.5;
    });
    ctx.y += 3;
  }
  const issuedAt = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  ctx.ensure(15);
  ctx.font(8.5, false, [82, 98, 112]);
  doc.text(`Emitido em ${issuedAt} (Brasília)`, ctx.left, ctx.y);
  ctx.y += 5;
  ctx.rule(ctx.y);
  ctx.y += 11;
  ctx.finish = () => {
    const total = doc.getNumberOfPages();
    for (let page = 1; page <= total; page++) {
      doc.setPage(page);
      ctx.measure();
      ctx.rule(ctx.height - 16);
      ctx.font(8, false, [82, 98, 112]);
      doc.text('Villela Exchange | Relatório', ctx.left, ctx.height - 10);
      doc.text(`Página ${page} de ${total}`, ctx.width - ctx.left, ctx.height - 10, { align: 'right' });
    }
    doc.setProperties({ title: pdfText(titulo), subject: pdfText(subtitulo), author: 'Villela Exchange', creator: 'Jarvis' });
  };
  return ctx;
}