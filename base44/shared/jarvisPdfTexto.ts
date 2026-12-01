// Parágrafos com entrelinha real, recuo de listas e controle de linhas órfãs.
export function renderJarvisPdfText(ctx, value) {
  const { doc } = ctx;
  const lineHeight = 5.8;
  const drawLine = (line, x, width, justify) => {
    const words = line.trim().split(/\s+/);
    const space = doc.getTextWidth(' ');
    const wordWidths = words.map(word => doc.getTextWidth(word));
    const gap = words.length > 1 ? (width - wordWidths.reduce((sum, w) => sum + w, 0)) / (words.length - 1) : 0;
    // Não estica nem aperta: quando o espaço extra é mínimo, a linha fica natural.
    if (!justify || words.length < 3 || gap < space * 1.08 || gap > space * 1.9) {
      doc.text(line, x, ctx.y);
      return;
    }
    let cursor = x;
    words.forEach((word, index) => {
      doc.text(word, cursor, ctx.y);
      cursor += wordWidths[index] + gap;
    });
  };
  for (const raw of String(value ?? '').split(/\r?\n/)) {
    if (!raw.trim()) continue;
    const subheading = /^#{1,6}\s+/.test(raw.trim());
    const text = ctx.text(raw.trim().replace(/^#{1,6}\s+/, ''));
    const item = text.match(/^(\d+[.)]|[a-zA-Z][.)]|[-•*])\s+(.+)$/);
    const indent = item ? 9 : 0;
    const body = item ? item[2] : text;
    ctx.font(subheading ? 12 : 11, subheading);
    const lines = doc.splitTextToSize(body, ctx.contentWidth - indent);
    const blockHeight = lines.length * lineHeight + 4;
    // Mantém parágrafos usuais inteiros; os extensos continuam sem cortar texto.
    ctx.ensure(blockHeight <= ctx.bottom - 34 ? blockHeight : lineHeight * 3);
    let offset = 0;
    while (offset < lines.length) {
      let count = Math.floor((ctx.bottom - ctx.y) / lineHeight);
      if (count < Math.min(2, lines.length - offset)) {
        ctx.newPage();
        continue;
      }
      count = Math.min(count, lines.length - offset);
      if (lines.length - offset - count === 1 && count > 2) count--;
      ctx.font(subheading ? 12 : 11, subheading);
      if (item && offset === 0) {
        ctx.font(10, true, ctx.accent);
        doc.text(item[1] === '*' || item[1] === '-' ? '•' : item[1], ctx.left, ctx.y);
        ctx.font(11);
      }
      for (let index = 0; index < count; index++) {
        const isLast = offset + index === lines.length - 1;
        drawLine(lines[offset + index], ctx.left + indent, ctx.contentWidth - indent, !subheading && !isLast);
        ctx.y += lineHeight;
      }
      offset += count;
      if (offset < lines.length) ctx.newPage();
    }
    ctx.y += subheading ? 3 : 4;
  }
}