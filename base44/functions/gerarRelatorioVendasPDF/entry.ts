import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';
import { jsPDF } from 'npm:jspdf@4.0.0';

// Relatório de Vendas — mesmo padrão editorial dos demais relatórios do portal
// (timbrado escuro, cartões de resumo, quadros por produto/gerente e detalhamento paginado).
function sanitize(text) {
  if (!text) return '';
  return String(text)
    .replace(/[—–]/g, '-')
    .replace(/[’‘]/g, "'").replace(/[“”]/g, '"')
    .replace(/\u2026/g, '...').replace(/\u00a0/g, ' ')
    .replace(/\u2022/g, '-').replace(/\u25CF/g, 'o')
    .replace(/\u2192/g, '->').replace(/\u00b7/g, '-')
    .replace(/\u2122/g, 'TM').replace(/\u00ae/g, '(R)')
    .replace(/\u00b0/g, ' deg ').replace(/\u00d7/g, 'x')
    .replace(/[\u2000-\u200F]/g, ' ').replace(/[\u2010-\u2015]/g, '-')
    .replace(/[\u2028-\u202F]/g, ' ').replace(/[\u2050-\u205F]/g, ' ')
    .replace(/[\u2190-\u21FF]/g, '->').replace(/[\u2200-\u22FF]/g, '')
    .replace(/[\u2300-\u23FF]/g, '').replace(/[\u25A0-\u25FF]/g, '')
    .replace(/[\u2600-\u26FF]/g, '')
    .trim();
}

const norm = (s) => sanitize(s).toUpperCase().trim();

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req); // bloqueio-perfil-consulta
    if ((await base44.auth.me().catch(() => null))?.role === 'consulta') return Response.json({ error: 'Acesso não permitido para este perfil.' }, { status: 403 });
    const user = await base44.auth.me();
    if (!user || (user.role !== 'admin' && !user.permissao_admin)) {
      return Response.json({ error: 'Unauthorized' }, { status: 403 });
    }

    let body = {};
    try { body = await req.json(); } catch {}
    const { dataInicio, dataFim, vendasIds } = body;
    // Aceita seleção múltipla de produtos/gerentes (e mantém o filtro simples antigo)
    const produtos = Array.isArray(body.produtos) ? body.produtos.filter(Boolean) : (body.produtoFiltro ? [body.produtoFiltro] : []);
    const vendedores = Array.isArray(body.vendedores) ? body.vendedores.filter(Boolean) : (body.vendedorFiltro ? [body.vendedorFiltro] : []);

    const vendas = await base44.asServiceRole.entities.Venda.list('-data', 5000);
    const modoSelecao = Array.isArray(vendasIds) && vendasIds.length > 0;

    const vendasFiltradas = (modoSelecao
      ? vendas.filter(v => vendasIds.includes(v.id))
      : vendas.filter(v => {
          const matchData = (!dataInicio || v.data >= dataInicio) && (!dataFim || v.data <= dataFim);
          // Mesma regra da tela: o produto/gerente selecionado entra por conter o nome
          const matchProduto = produtos.length === 0 || produtos.some(p => norm(v.produto || '').includes(norm(p)));
          const matchVendedor = vendedores.length === 0 || vendedores.some(nome => norm(v.assessor_comercial || '').includes(norm(nome)));
          return matchData && matchProduto && matchVendedor;
        })
    ).sort((a, b) => String(b.data || '').localeCompare(String(a.data || '')));

    const fmtVal = (v) => `R$ ${(Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const fmtData = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '-');

    const novas = vendasFiltradas.filter(v => v.tipo_venda !== 'recorrencia');
    const recorrencias = vendasFiltradas.filter(v => v.tipo_venda === 'recorrencia');
    const valorNovas = novas.reduce((s, v) => s + (parseFloat(v.valor) || 0), 0);
    const valorRecorr = recorrencias.reduce((s, v) => s + (parseFloat(v.valor) || 0), 0);
    const valorTotal = valorNovas + valorRecorr;
    const ticket = novas.length ? valorNovas / novas.length : 0;

    const agrupar = (campo, vazio) => {
      const m = new Map();
      vendasFiltradas.forEach(v => {
        const k = sanitize(v[campo] || vazio);
        const x = m.get(k) || { qtd: 0, valor: 0 };
        x.qtd += 1; x.valor += parseFloat(v.valor) || 0;
        m.set(k, x);
      });
      return [...m.entries()].sort((a, b) => b[1].valor - a[1].valor);
    };
    const porProduto = agrupar('produto', 'Nao informado');
    const porVendedor = agrupar('assessor_comercial', 'Nao informado');

    // ═══ PDF ═══
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const C = {
      darkBg: '#0d1117', darkBlue: '#16213e', accent: '#00D4AA',
      text: '#1a1a2e', textSecondary: '#334155', muted: '#64748b',
      white: '#ffffff', border: '#d1dae3', rowAlt: '#f8fafc',
      green: '#059669', greenBg: '#ecfdf5', amber: '#d97706', amberBg: '#fffbeb',
      blue: '#2563eb', blueBg: '#eff6ff', purple: '#7c3aed', purpleBg: '#f5f3ff',
    };
    const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
    const fill = (hex) => doc.setFillColor(...rgb(hex));
    const stroke = (hex) => doc.setDrawColor(...rgb(hex));
    const color = (hex) => doc.setTextColor(...rgb(hex));

    const periodoLabel = modoSelecao
      ? `Vendas selecionadas (${vendasFiltradas.length})`
      : (dataInicio || dataFim ? `${fmtData(dataInicio) || 'inicio'} a ${fmtData(dataFim) || 'hoje'}` : 'Todo o periodo');
    const filtrosLabel = [
      produtos.length ? produtos.join(', ') : 'Todos os produtos',
      vendedores.length ? vendedores.join(', ') : 'Todos os gerentes',
    ].join(' | ');

    const desenharCabecalho = () => {
      fill(C.darkBg);
      doc.rect(0, 0, pageW, 40, 'F');
      fill(C.accent);
      doc.rect(0, 40, pageW, 1.5, 'F');

      fill(C.accent);
      doc.roundedRect(14, 11, 16, 16, 3, 3, 'F');
      color(C.white);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text('VX', 22, 21, { align: 'center' });

      doc.setFontSize(17);
      doc.text(sanitize('Relatorio de Vendas'), 35, 18);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(180, 190, 200);
      doc.text(sanitize('Villela Exchange - Gestao Comercial'), 35, 25);
      doc.setFontSize(8);
      doc.text(sanitize(`Gerado em: ${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}`), 35, 31);

      fill(C.darkBlue);
      doc.roundedRect(pageW - 96, 9, 82, 26, 3, 3, 'F');
      color(C.accent);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.text('FILTROS', pageW - 93, 15);
      color(C.white);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      const linhas = doc.splitTextToSize(sanitize(`${filtrosLabel} | ${periodoLabel}`), 76).slice(0, 2);
      linhas.forEach((l, i) => doc.text(l, pageW - 93, 21 + i * 4));
      doc.setTextColor(180, 190, 200);
      doc.setFontSize(7);
      doc.text(sanitize(`${vendasFiltradas.length} venda(s)`), pageW - 93, 31);
    };

    const cabecalhoTabela = (cols, y) => {
      fill(C.darkBg);
      doc.rect(14, y, pageW - 28, 7, 'F');
      color(C.white);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      cols.forEach(c => doc.text(c.label, c.x, y + 4.8, c.align ? { align: c.align } : undefined));
      doc.setFont('helvetica', 'normal');
      color(C.text);
      return y + 7;
    };

    desenharCabecalho();

    // ═══ CARTÕES DE RESUMO ═══
    const cards = [
      { label: 'Total vendido', value: fmtVal(valorTotal), color: C.accent, bg: C.greenBg },
      { label: 'Vendas novas', value: `${novas.length}`, sub: fmtVal(valorNovas), color: C.blue, bg: C.blueBg },
      { label: 'Recorrencias', value: `${recorrencias.length}`, sub: fmtVal(valorRecorr), color: C.purple, bg: C.purpleBg },
      { label: 'Ticket medio (novas)', value: fmtVal(ticket), color: C.amber, bg: C.amberBg },
      { label: 'Produtos', value: `${porProduto.length}`, sub: `${porVendedor.length} gerente(s)`, color: C.green, bg: C.greenBg },
    ];
    const cardW = (pageW - 28 - 4 * 3) / 5;
    cards.forEach((card, i) => {
      const x = 14 + i * (cardW + 3);
      fill(card.bg);
      doc.roundedRect(x, 48, cardW, 18, 2, 2, 'F');
      fill(card.color);
      doc.roundedRect(x, 48, 1.4, 18, 0.5, 0.5, 'F');
      color(C.muted);
      doc.setFontSize(7);
      doc.text(sanitize(card.label.toUpperCase()), x + 4, 54);
      color(card.color);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text(sanitize(card.value), x + 4, 61);
      if (card.sub) {
        color(C.muted);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.text(sanitize(card.sub), x + 4, 64.5);
      }
      doc.setFont('helvetica', 'normal');
    });

    // ═══ QUADROS POR PRODUTO / POR GERENTE ═══
    let y = 74;
    const meiaLargura = (pageW - 28 - 6) / 2;
    const quadros = [
      { titulo: 'Vendas por produto', x: 14, w: meiaLargura, dados: porProduto.slice(0, 12), cor: C.accent },
      { titulo: 'Vendas por gerente', x: 14 + meiaLargura + 6, w: meiaLargura, dados: porVendedor.slice(0, 12), cor: C.blue },
    ];
    quadros.forEach(q => {
      color(C.text);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text(sanitize(q.titulo), q.x, y);
      doc.setFont('helvetica', 'normal');
      let yy = cabecalhoTabela([
        { label: 'Descricao', x: q.x + 2 },
        { label: 'Qtd', x: q.x + q.w - 42, align: 'right' },
        { label: 'Valor', x: q.x + q.w - 2, align: 'right' },
      ], y + 3);
      q.dados.forEach(([nome, d], i) => {
        if (i % 2 === 0) { fill(C.rowAlt); doc.rect(q.x, yy, q.w, 6, 'F'); }
        color(C.textSecondary);
        doc.setFontSize(7.5);
        doc.text(sanitize(nome).substring(0, 46), q.x + 2, yy + 4.2);
        color(C.muted);
        doc.text(String(d.qtd), q.x + q.w - 42, yy + 4.2, { align: 'right' });
        color(C.text);
        doc.setFont('helvetica', 'bold');
        doc.text(sanitize(fmtVal(d.valor)), q.x + q.w - 2, yy + 4.2, { align: 'right' });
        doc.setFont('helvetica', 'normal');
        yy += 6;
      });
      if (q.dados.length === 0) {
        color(C.muted);
        doc.setFontSize(8);
        doc.text('Sem vendas no periodo/filtro.', q.x + 2, yy + 5);
      }
    });

    // ═══ DETALHAMENTO ═══
    doc.addPage();
    desenharCabecalho();
    color(C.text);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(sanitize(`Detalhamento das vendas (${vendasFiltradas.length})`), 14, 52);
    doc.setFont('helvetica', 'normal');

    const colsDet = [
      { label: 'Data', x: 16, w: 20 },
      { label: 'Cliente', x: 38, w: 70 },
      { label: 'Produto', x: 110, w: 58 },
      { label: 'Gerente', x: 170, w: 50 },
      { label: 'Tipo', x: 222, w: 26 },
      { label: 'Valor', x: pageW - 16, w: 40, align: 'right' },
    ];
    let yd = cabecalhoTabela(colsDet, 56) + 1;
    if (vendasFiltradas.length === 0) {
      color(C.muted);
      doc.setFontSize(9);
      doc.text('Nenhuma venda encontrada com esses filtros.', 16, yd + 8);
    }
    vendasFiltradas.forEach((v, i) => {
      if (yd > pageH - 22) {
        doc.addPage();
        desenharCabecalho();
        color(C.text);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.text(sanitize('Relatorio de Vendas - continuacao'), 14, 52);
        doc.setFont('helvetica', 'normal');
        yd = cabecalhoTabela(colsDet, 56) + 1;
      }
      if (i % 2 === 0) { fill(C.rowAlt); doc.rect(14, yd, pageW - 28, 6.4, 'F'); }
      color(C.textSecondary);
      doc.setFontSize(7.5);
      doc.text(fmtData(v.data), colsDet[0].x, yd + 4.4);
      color(C.text);
      doc.text(sanitize(v.cliente || '-').substring(0, 40), colsDet[1].x, yd + 4.4);
      color(C.textSecondary);
      doc.text(sanitize(v.produto || '-').substring(0, 32), colsDet[2].x, yd + 4.4);
      doc.text(sanitize(v.assessor_comercial || '-').substring(0, 28), colsDet[3].x, yd + 4.4);
      color(v.tipo_venda === 'recorrencia' ? C.purple : C.blue);
      doc.text(sanitize(v.tipo_venda === 'recorrencia' ? 'Recorrencia' : 'Nova'), colsDet[4].x, yd + 4.4);
      color(C.text);
      doc.setFont('helvetica', 'bold');
      doc.text(sanitize(fmtVal(v.valor)), colsDet[5].x, yd + 4.4, { align: 'right' });
      doc.setFont('helvetica', 'normal');
      yd += 6.4;
    });

    // ═══ RODAPÉ ═══
    const totalPaginas = doc.internal.pages.length - 1;
    for (let i = 1; i <= totalPaginas; i++) {
      doc.setPage(i);
      color(C.muted);
      doc.setFontSize(7.5);
      doc.text(sanitize(`Villela Exchange  |  Pagina ${i} de ${totalPaginas}`), pageW / 2, pageH - 8, { align: 'center' });
    }

    return new Response(doc.output('arraybuffer'), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename=relatorio-vendas.pdf',
      },
    });
  } catch (error) {
    console.error('Erro ao gerar relatório:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});