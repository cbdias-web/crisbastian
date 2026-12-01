import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { jsPDF } from 'npm:jspdf@4.0.0';
import { fill, line, txt, normal, bold, setupFont } from '../../shared/pdfManualHelpers.ts';

// Relatório do Dashboard: fotografia exata do período/filtros exibidos na tela.
// Os números chegam calculados pela própria tela (mesma regra de produção do Dash),
// e o PDF apenas apresenta — evitando divergência entre relatório e dashboard.
const brl = (v) => `R$ ${(Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dt = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—');

// Paleta editorial: navy institucional, teal de destaque e cinzas de apoio.
const S = {
  navy: [15, 43, 91],
  ink: [17, 24, 39],
  body: [55, 65, 81],
  muted: [122, 131, 145],
  hair: [232, 236, 241],
  rule: [203, 213, 225],
  accent: [0, 150, 136],
  white: [255, 255, 255],
};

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
    const M = 18;
    const LARG = pageW - M * 2;
    const periodo = `${dt(dataInicio)} — ${dt(dataFim)}`;
    const gerentes = Array.isArray(filtros.gerentes) && filtros.gerentes.length ? filtros.gerentes : ['Todos os gerentes'];
    const listaProdutos = Array.isArray(filtros.produtos) && filtros.produtos.length ? filtros.produtos : ['Todos os produtos'];
    const totalGeral = Number(kpis.valorTotal || 0);

    const rotulo = (t, x, y) => {
      doc.setFontSize(6); normal(doc);
      txt(doc, S.muted, String(t || '').toUpperCase(), x, y, { charSpace: 0.34 });
    };
    // Encurta um texto com reticências para caber na coluna
    const cortar = (t, larg) => {
      const str = String(t ?? '—');
      if (doc.getTextWidth(str) <= larg) return str;
      let s = str;
      while (s.length > 1 && doc.getTextWidth(`${s}…`) > larg) s = s.slice(0, -1);
      return `${s}…`;
    };
    const qtd = (v, sing, plur) => `${Number(v || 0)} ${Number(v || 0) === 1 ? sing : plur}`;
    const hair = (y, cor = S.hair, lw = 0.2) => line(doc, cor, M, y, pageW - M, y, lw);

    // Cabeçalho editorial (marca à esquerda, documento e período à direita)
    const cabecalho = (primeira) => {
      fill(doc, S.navy, 0, 0, pageW, 1);
      fill(doc, S.accent, M, 0, 24, 1);
      const yTop = primeira ? 12 : 9;
      fill(doc, S.accent, M, yTop, 7, 7);
      doc.setFontSize(6); bold(doc);
      txt(doc, S.white, 'VX', M + 3.5, yTop + 4.6, { align: 'center' });
      doc.setFontSize(7.8); bold(doc);
      txt(doc, S.navy, 'VILLELA EXCHANGE', M + 10, yTop + 3.3, { charSpace: 0.3 });
      doc.setFontSize(5.2); normal(doc);
      txt(doc, S.muted, 'Câmbio & Soluções Internacionais', M + 10, yTop + 6.7);
      doc.setFontSize(primeira ? 7.4 : 6.4); bold(doc);
      txt(doc, S.navy, 'Relatório do Dashboard', pageW - M, yTop + 3.3, { align: 'right' });
      doc.setFontSize(5.4); normal(doc);
      txt(doc, S.muted, periodo, pageW - M, yTop + 6.7, { align: 'right' });
      const yl = yTop + 10.5;
      hair(yl, S.rule, 0.25);
      return yl + 9;
    };

    let y = cabecalho(true);

    // ── Título e metadados ──
    doc.setFontSize(16.5); bold(doc);
    txt(doc, S.ink, 'Desempenho da operação', M, y);
    y += 5.6;
    doc.setFontSize(6.8); normal(doc);
    txt(doc, S.muted, `Gerentes · ${gerentes.join(', ')}`, M, y);
    y += 3.6;
    txt(doc, S.muted, `Produtos · ${listaProdutos.join(', ')}`, M, y);
    y += 3.6;
    txt(doc, S.muted, `Emitido em ${new Date().toLocaleString('pt-BR')}${geradoPor ? ` por ${geradoPor}` : ''}`, M, y);
    y += 7.5;
    hair(y);
    y += 10;

    // ── Indicadores principais (sem caixas: só fios e tipografia) ──
    const principais = [
      { label: 'Total vendido', valor: brl(kpis.valorTotal), sub: 'novas + recorrências' },
      { label: 'Vendas novas', valor: brl(kpis.valorNovas), sub: qtd(kpis.totalVendas, 'venda', 'vendas') },
      { label: 'Recorrências', valor: brl(kpis.valorRecorrencia), sub: qtd(kpis.totalRecorrencias, 'parcela', 'parcelas') },
      { label: 'Ticket médio', valor: brl(kpis.ticketMedio), sub: 'somente vendas novas' },
    ];
    const colW = LARG / 4;
    principais.forEach((k, i) => {
      const x = M + i * colW;
      if (i > 0) line(doc, S.hair, x - 6, y - 2.6, x - 6, y + 11.8, 0.2);
      rotulo(k.label, x, y);
      doc.setFontSize(12.5); bold(doc);
      txt(doc, S.navy, k.valor, x, y + 7.6);
      doc.setFontSize(6); normal(doc);
      txt(doc, S.muted, k.sub, x, y + 11.8);
    });
    y += 16.5;

    const metaTxt = kpis.metaTime
      ? `Meta do time ${brl(kpis.metaTime)}${kpis.metaPct != null ? ` (${kpis.metaPct}% atingido)` : ''}`
      : 'Meta do time não cadastrada no período';
    doc.setFontSize(6.4); normal(doc);
    txt(doc, S.muted, `Comissão gerada ${brl(kpis.comissaoGerada)}   ·   ${qtd(kpis.vendedoresAtivos, 'gerente com venda', 'gerentes com venda')} no período   ·   ${metaTxt}`, M, y);
    y += 4.5;
    hair(y);
    y += 11;

    // ── Leitura do período (texto justificado) ──
    const topGerente = ranking[0];
    const topProduto = produtos[0];
    const resumo =
      `No período de ${periodo.replace(' — ', ' a ')}, a operação registrou ${qtd(kpis.totalVendas, 'venda nova', 'vendas novas')}, ` +
      `somando ${brl(kpis.valorNovas)}, além de ${qtd(kpis.totalRecorrencias, 'parcela recebida', 'parcelas recebidas')} ` +
      `de contratos já firmados, no valor de ${brl(kpis.valorRecorrencia)}. O volume total produzido foi de ${brl(kpis.valorTotal)}, ` +
      `com ticket médio de ${brl(kpis.ticketMedio)} nas vendas novas e comissão gerada de ${brl(kpis.comissaoGerada)}. ` +
      (topGerente ? `${topGerente.nome} lidera o período com ${brl(topGerente.total)}. ` : '') +
      (topProduto ? `O produto de maior resultado é ${topProduto.produto}, com ${brl(topProduto.valor)} em ${qtd(topProduto.qtd, 'venda', 'vendas')}.` : '');

    rotulo('Leitura do período', M, y);
    y += 5;
    doc.setFontSize(7.8); normal(doc);
    const palavras = resumo.split(/\s+/).filter(Boolean);
    const linhas = [];
    let atual = [];
    palavras.forEach((p) => {
      const teste = [...atual, p].join(' ');
      if (doc.getTextWidth(teste) > LARG && atual.length) { linhas.push(atual); atual = [p]; }
      else atual.push(p);
    });
    if (atual.length) linhas.push(atual);
    const lh = 4.1;
    linhas.forEach((ln, i) => {
      const ultima = i === linhas.length - 1;
      const gapBase = doc.getTextWidth(' ');
      const gap = (!ultima && ln.length > 1)
        ? Math.min((LARG - doc.getTextWidth(ln.join(' '))) / (ln.length - 1), gapBase * 3)
        : gapBase;
      let cx = M;
      ln.forEach((p) => {
        txt(doc, S.body, p, cx, y + i * lh);
        cx += doc.getTextWidth(p) + gap;
      });
    });
    y += linhas.length * lh + 5;
    hair(y);
    y += 11;

    // ── Tabelas ──
    const novaPagina = () => cabecalho(false);

    const tabela = (titulo, nota, cols, rows, yIn) => {
      let yy = yIn;
      if (yy > pageH - 45) yy = novaPagina();

      fill(doc, S.accent, M, yy - 2.3, 1.7, 1.7);
      doc.setFontSize(8.2); bold(doc);
      txt(doc, S.navy, titulo, M + 4, yy);
      if (nota) {
        doc.setFontSize(5.6); normal(doc);
        txt(doc, S.muted, nota, pageW - M, yy, { align: 'right' });
      }
      yy += 4;

      const cab = (y0) => {
        let cx = M;
        cols.forEach((c) => {
          doc.setFontSize(5.8); normal(doc);
          const dir = c.align === 'right' ? { align: 'right' } : { charSpace: 0.3 };
          txt(doc, S.muted, c.label.toUpperCase(), c.align === 'right' ? cx + c.w : cx, y0 + 2.8, dir);
          cx += c.w;
        });
        hair(y0 + 4.6, S.rule, 0.3);
        return y0 + 7.4;
      };
      yy = cab(yy);

      if (!rows.length) {
        doc.setFontSize(7); normal(doc);
        txt(doc, S.muted, 'Nenhum registro no período selecionado.', M, yy + 3);
        return yy + 11;
      }

      rows.forEach((r) => {
        if (yy > pageH - 26) { yy = novaPagina(); yy = cab(yy); }
        let cx = M;
        cols.forEach((c, ci) => {
          doc.setFontSize(7);
          if (c.strong) bold(doc); else normal(doc);
          const linha = cortar(r[ci] ?? '—', c.w - 4);
          const dir = c.align === 'right' ? { align: 'right' } : undefined;
          txt(doc, c.strong ? S.navy : (c.align === 'right' ? S.ink : S.body), linha, c.align === 'right' ? cx + c.w : cx, yy + 4.4, dir);
          cx += c.w;
        });
        hair(yy + 5.9);
        yy += 7;
      });
      return yy + 7.5;
    };

    y = tabela('Resultado por gerente', 'Valores já líquidos de autorização e documentos', [
      { label: 'Gerente', w: 66 },
      { label: 'Vendas', w: 24, align: 'right' },
      { label: 'Valor', w: 48, align: 'right', strong: true },
      { label: 'Participação', w: 36, align: 'right' },
    ], (ranking || []).map((r) => [
      r.nome,
      String(Number(r.novas || 0) + Number(r.recorrencias || 0)),
      brl(r.total),
      totalGeral > 0 ? `${Math.round((Number(r.total || 0) / totalGeral) * 100)}%` : '—',
    ]), y);

    y = tabela('Resultado por produto', null, [
      { label: 'Produto', w: 78 },
      { label: 'Vendas', w: 24, align: 'right' },
      { label: 'Valor', w: 44, align: 'right', strong: true },
      { label: 'Participação', w: 28, align: 'right' },
    ], (produtos || []).map((p) => [
      p.produto,
      String(Number(p.qtd || 0)),
      brl(p.valor),
      totalGeral > 0 ? `${Math.round((Number(p.valor || 0) / totalGeral) * 100)}%` : '—',
    ]), y);

    y = tabela('Vendas do período', `${(vendas || []).length} registro(s)`, [
      { label: 'Data', w: 18 },
      { label: 'Cliente', w: 52 },
      { label: 'Produto', w: 38 },
      { label: 'Gerente', w: 32 },
      { label: 'Tipo', w: 14 },
      { label: 'Valor', w: 20, align: 'right', strong: true },
    ], (vendas || []).map((v) => [
      dt(v.data), v.cliente || '—', v.produto || '—', v.gerente || '—',
      v.tipo === 'Recorrência' ? 'Rec.' : 'Nova', brl(v.valor),
    ]), y);

    // ── Rodapé ──
    const total = doc.internal.getNumberOfPages();
    for (let i = 1; i <= total; i++) {
      doc.setPage(i);
      line(doc, S.hair, M, pageH - 13, pageW - M, pageH - 13, 0.2);
      doc.setFontSize(5.2); normal(doc);
      txt(doc, S.muted, 'Villela Exchange · Relatório do Dashboard', M, pageH - 8.5, { charSpace: 0.2 });
      txt(doc, S.muted, `${i} / ${total}`, pageW - M, pageH - 8.5, { align: 'right' });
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