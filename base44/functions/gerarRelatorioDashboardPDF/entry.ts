import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { jsPDF } from 'npm:jspdf@4.0.0';
import {
  C, fill, rrect, rstroke, line, txt, normal, bold, header, footer, setupFont,
} from '../../shared/pdfManualHelpers.ts';

// Relatório do Dashboard: fotografia exata do período/filtros que a tela está exibindo.
// Os números chegam calculados pela própria tela (mesma regra de produção do Dash),
// e o PDF apenas apresenta — evitando divergência entre relatório e dashboard.
const brl = (v) => `R$ ${(Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dt = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—');

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req); // bloqueio-perfil-consulta
    if ((await base44.auth.me().catch(() => null))?.role === 'consulta') {
      return Response.json({ error: 'Acesso não permitido para este perfil.' }, { status: 403 });
    }
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const {
      dataInicio, dataFim, filtros = {}, kpis = {},
      ranking = [], produtos = [], vendas = [], geradoPor = '',
    } = body || {};

    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    await setupFont(doc);
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const M = 12;
    const LARG = pageW - M * 2;
    const periodo = `${dt(dataInicio)} a ${dt(dataFim)}`;

    const novaPagina = () => {
      doc.addPage();
      fill(doc, C.navy, 0, 0, pageW, 12);
      doc.setFontSize(7.2); bold(doc);
      txt(doc, C.white, 'VILLELA EXCHANGE · Relatório do Dashboard', M, 7.6);
      doc.setFontSize(6.4); normal(doc);
      txt(doc, [180, 199, 231], `Período: ${periodo}`, pageW - M, 7.6, { align: 'right' });
      fill(doc, C.accent, 0, 12, pageW, 0.7);
      return 20;
    };

    // Parágrafo justificado (distribui o espaço entre as palavras)
    const justificado = (texto, x, y, w, size, cor, lh) => {
      doc.setFontSize(size); normal(doc);
      const palavras = String(texto || '').split(/\s+/).filter(Boolean);
      const linhas = [];
      let atual = [];
      palavras.forEach((p) => {
        const teste = [...atual, p].join(' ');
        if (doc.getTextWidth(teste) > w && atual.length) { linhas.push(atual); atual = [p]; }
        else atual.push(p);
      });
      if (atual.length) linhas.push(atual);
      linhas.forEach((ln, i) => {
        const ultima = i === linhas.length - 1;
        const gapBase = doc.getTextWidth(' ');
        const gap = (!ultima && ln.length > 1)
          ? Math.min((w - doc.getTextWidth(ln.join(' '))) / (ln.length - 1), gapBase * 3)
          : gapBase;
        let cx = x;
        ln.forEach((p) => {
          txt(doc, cor, p, cx, y + i * lh);
          cx += doc.getTextWidth(p) + gap;
        });
      });
      return y + linhas.length * lh;
    };

    // ── Cabeçalho institucional ──
    header(doc, pageW, 'Relatório do Dashboard', `Período: ${periodo}`);
    let y = 26;

    doc.setFontSize(13); bold(doc);
    txt(doc, C.navy, 'Desempenho da operação', M, y);
    line(doc, C.accent, M, y + 2, M + 48, y + 2, 1.1);
    y += 8;

    const gerentes = Array.isArray(filtros.gerentes) && filtros.gerentes.length ? filtros.gerentes : ['Todos os gerentes'];
    const listaProdutos = Array.isArray(filtros.produtos) && filtros.produtos.length ? filtros.produtos : ['Todos os produtos'];
    doc.setFontSize(6.8); normal(doc);
    txt(doc, C.muted, `Gerentes: ${gerentes.join(', ')}`, M, y);
    y += 3.6;
    txt(doc, C.muted, `Produtos: ${listaProdutos.join(', ')}`, M, y);
    y += 3.6;
    txt(doc, C.muted, `Gerado em ${new Date().toLocaleString('pt-BR')}${geradoPor ? ` · ${geradoPor}` : ''}`, M, y);
    y += 8;

    // ── Indicadores ──
    const cards = [
      { label: 'Total vendido', valor: brl(kpis.valorTotal), sub: 'Novas + recorrências', cor: C.navy },
      { label: 'Vendas novas', valor: brl(kpis.valorNovas), sub: `${Number(kpis.totalVendas || 0)} venda(s)`, cor: C.green },
      { label: 'Recorrência', valor: brl(kpis.valorRecorrencia), sub: `${Number(kpis.totalRecorrencias || 0)} parcela(s) recebida(s)`, cor: C.blue },
      { label: 'Ticket médio', valor: brl(kpis.ticketMedio), sub: 'Somente vendas novas', cor: C.amber },
      { label: 'Comissão gerada', valor: brl(kpis.comissaoGerada), sub: 'Sobre as vendas do período', cor: C.violet },
      { label: 'Gerentes ativos', valor: String(Number(kpis.vendedoresAtivos || 0)), sub: 'Com venda no período', cor: C.accent },
      { label: 'Meta do time', valor: kpis.metaTime ? brl(kpis.metaTime) : '—', sub: kpis.metaPct != null ? `${kpis.metaPct}% atingido` : 'Sem meta cadastrada', cor: C.navy2 },
      { label: 'Vendas no período', valor: String(Number(kpis.totalVendas || 0) + Number(kpis.totalRecorrencias || 0)), sub: 'Novas + parcelas recebidas', cor: C.navy2 },
    ];
    const gap = 4;
    const cardW = (LARG - gap * 3) / 4;
    cards.forEach((c, i) => {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const x = M + col * (cardW + gap);
      const cy = y + row * 24;
      rrect(doc, C.surface, x, cy, cardW, 21, 2);
      rstroke(doc, C.border, x, cy, cardW, 21, 2, 0.3);
      fill(doc, c.cor, x + 0.2, cy + 1.6, 1.1, 17.8);
      doc.setFontSize(5.6); normal(doc);
      txt(doc, C.muted, c.label.toUpperCase(), x + 4, cy + 5.4);
      doc.setFontSize(10); bold(doc);
      txt(doc, c.cor, c.valor, x + 4, cy + 12.6);
      doc.setFontSize(5.5); normal(doc);
      const sub = doc.splitTextToSize(c.sub, cardW - 6)[0] || '';
      txt(doc, C.muted, sub, x + 4, cy + 17.4);
    });
    y += 48;

    // ── Resumo (texto justificado) ──
    const topGerente = ranking[0];
    const topProduto = produtos[0];
    const resumo =
      `No período de ${periodo}, a operação registrou ${Number(kpis.totalVendas || 0)} venda(s) nova(s), somando ${brl(kpis.valorNovas)}, ` +
      `além de ${Number(kpis.totalRecorrencias || 0)} parcela(s) de contratos já firmados, no valor de ${brl(kpis.valorRecorrencia)}. ` +
      `O volume total produzido no período foi de ${brl(kpis.valorTotal)}, com ticket médio de ${brl(kpis.ticketMedio)} nas vendas novas e ` +
      `comissão gerada de ${brl(kpis.comissaoGerada)}. ` +
      (topGerente ? `${topGerente.nome} lidera o período com ${brl(topGerente.total)}. ` : '') +
      (topProduto ? `O produto de maior resultado é ${topProduto.produto}, com ${brl(topProduto.valor)} em ${Number(topProduto.qtd || 0)} venda(s).` : '');
    doc.setFontSize(7.4);
    y = justificado(resumo, M, y, LARG, 7.4, C.text, 3.9) + 4;

    // ── Tabelas ──
    const tabela = (titulo, cols, rows, yIn) => {
      let yy = yIn;
      if (yy > pageH - 40) yy = novaPagina();
      doc.setFontSize(9); bold(doc);
      txt(doc, C.navy, titulo, M, yy);
      line(doc, C.accent, M, yy + 1.6, M + 34, yy + 1.6, 0.8);
      yy += 5;

      const desenhaCab = (y0) => {
        rrect(doc, C.navy, M, y0, LARG, 6.6, 1);
        doc.setFontSize(6.4); bold(doc);
        let cx = M + 2;
        cols.forEach((c) => {
          const al = c.align === 'right' ? { align: 'right' } : undefined;
          txt(doc, C.white, c.label, c.align === 'right' ? cx + c.w - 2 : cx, y0 + 4.3, al);
          cx += c.w;
        });
        return y0 + 6.6;
      };
      yy = desenhaCab(yy);

      if (!rows.length) {
        doc.setFontSize(6.6); normal(doc);
        txt(doc, C.muted, 'Nenhum registro no período selecionado.', M + 2, yy + 5);
        return yy + 9;
      }

      rows.forEach((r, i) => {
        if (yy > pageH - 20) { yy = novaPagina(); yy = desenhaCab(yy); }
        if (i % 2 === 0) fill(doc, C.surface, M, yy, LARG, 6);
        doc.setFontSize(6.6); normal(doc);
        let cx = M + 2;
        cols.forEach((c, ci) => {
          const valor = String(r[ci] ?? '—');
          const linha = doc.splitTextToSize(valor, c.w - 4)[0] || '—';
          const al = c.align === 'right' ? { align: 'right' } : undefined;
          txt(doc, C.text, linha, c.align === 'right' ? cx + c.w - 2 : cx, yy + 4.2, al);
          cx += c.w;
        });
        yy += 6;
      });
      line(doc, C.border, M, yy, pageW - M, yy, 0.3);
      return yy + 8;
    };

    y = tabela('Resultado por gerente', [
      { label: 'Gerente', w: 58 },
      { label: 'Novas', w: 16, align: 'right' },
      { label: 'Valor novas', w: 34, align: 'right' },
      { label: 'Recorr.', w: 16, align: 'right' },
      { label: 'Valor recorr.', w: 32, align: 'right' },
      { label: 'Total', w: 30, align: 'right' },
    ], (ranking || []).map((r) => [
      r.nome, Number(r.novas || 0), brl(r.valorNovas), Number(r.recorrencias || 0), brl(r.valorRecorrencia), brl(r.total),
    ]), y);

    y = tabela('Resultado por produto', [
      { label: 'Produto', w: 76 },
      { label: 'Vendas', w: 22, align: 'right' },
      { label: 'Valor', w: 44, align: 'right' },
      { label: 'Participação', w: 44, align: 'right' },
    ], (produtos || []).map((p) => {
      const totalGeral = Number(kpis.valorTotal || 0);
      const pct = totalGeral > 0 ? `${Math.round((Number(p.valor || 0) / totalGeral) * 100)}%` : '—';
      return [p.produto, Number(p.qtd || 0), brl(p.valor), pct];
    }), y);

    y = tabela('Vendas do período', [
      { label: 'Data', w: 18 },
      { label: 'Cliente', w: 50 },
      { label: 'Produto', w: 36 },
      { label: 'Gerente', w: 36 },
      { label: 'Tipo', w: 20 },
      { label: 'Valor', w: 26, align: 'right' },
    ], (vendas || []).map((v) => [
      dt(v.data), v.cliente || '—', v.produto || '—', v.gerente || '—', v.tipo || 'Nova', brl(v.valor),
    ]), y);

    // ── Rodapé em todas as páginas ──
    const total = doc.internal.getNumberOfPages();
    for (let i = 1; i <= total; i++) {
      doc.setPage(i);
      footer(doc, pageW, pageH, i, total, 'Relatório do Dashboard');
    }

    const bytes = doc.output('arraybuffer');
    return new Response(bytes, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename=relatorio-dashboard-${dataInicio || 'periodo'}-a-${dataFim || 'hoje'}.pdf`,
      },
    });
  } catch (error) {
    console.error('Erro ao gerar relatório do Dashboard:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
}