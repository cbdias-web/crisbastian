import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Download } from 'lucide-react';

// Relatório do período do Dashboard: prévia elegante na tela (folha A4 sobre o portal) e "Baixar PDF"
// pela impressão do navegador — o PDF sai com a mesma tipografia, cores e gráficos, sem montar o arquivo
// à mão no servidor. Os números chegam prontos da tela (mesma regra de produção do Dash).
const brl = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const brlCurto = (v) => {
  const n = Number(v) || 0;
  if (Math.abs(n) >= 1e6) return `R$ ${(n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`;
  if (Math.abs(n) >= 1e3) return `R$ ${(n / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`;
  return brl(n);
};
const dt = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—');
const pct = (v, t) => (t > 0 ? Math.round((v / t) * 100) : 0);
const plural = (n, s, p) => `${Number(n) || 0} ${Number(n) === 1 ? s : p}`;

const COR = { navy: '#0F1E35', ink: '#1B2433', corpo: '#3F4A5C', suave: '#7A8394', fio: '#E6E9EE', fundo: '#F6F7F9', ouro: '#B8924A', ouroClaro: '#E9D9B4', verde: '#2E8B6F' };

const CSS = `
.vx-rel-overlay{position:fixed;inset:0;z-index:120;background:rgba(3,6,10,.72);backdrop-filter:blur(6px);overflow:auto;display:flex;flex-direction:column;align-items:center;padding:0 16px 48px}
.vx-rel-barra{position:sticky;top:0;z-index:2;width:100%;max-width:820px;display:flex;align-items:center;gap:10px;padding:14px 0}
.vx-rel-folha{width:100%;max-width:820px;background:#fff;color:${COR.ink};border-radius:6px;box-shadow:0 40px 90px -40px rgba(0,0,0,.9);padding:44px 48px 36px;font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;font-size:12.5px;line-height:1.55}
.vx-rel-folha h2{font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:${COR.navy};margin:0 0 12px;display:flex;align-items:center;gap:8px}
.vx-rel-folha h2::before{content:"";width:6px;height:6px;border-radius:2px;background:${COR.ouro}}
.vx-rel-sec{margin-top:28px;break-inside:avoid}
.vx-rel-rotulo{font-size:9.5px;letter-spacing:.09em;text-transform:uppercase;color:${COR.suave};font-weight:600}
.vx-rel-tabela{width:100%;border-collapse:collapse;font-size:11.5px}
.vx-rel-tabela th{font-size:9.5px;letter-spacing:.07em;text-transform:uppercase;color:${COR.suave};font-weight:600;text-align:left;padding:0 8px 7px;border-bottom:1.5px solid ${COR.navy}}
.vx-rel-tabela td{padding:7px 8px;border-bottom:1px solid ${COR.fio};color:${COR.corpo};vertical-align:top}
.vx-rel-tabela tr{break-inside:avoid}
.vx-rel-tabela .num{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.vx-rel-tabela thead{display:table-header-group}
@media print{
  @page{size:A4;margin:12mm 12mm 14mm}
  html,body{background:#fff !important}
  body *{visibility:hidden !important}
  .vx-rel-overlay,.vx-rel-overlay *{visibility:visible !important}
  .vx-rel-overlay{position:absolute !important;inset:0 auto auto 0 !important;width:100% !important;background:#fff !important;backdrop-filter:none !important;padding:0 !important;overflow:visible !important;display:block !important}
  .vx-rel-barra{display:none !important}
  .vx-rel-folha{max-width:none !important;box-shadow:none !important;border-radius:0 !important;padding:0 !important}
  .vx-rel-folha *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
}
`;

function Barra({ valor, total, cor = COR.navy }) {
  const p = total > 0 ? Math.max(2, (valor / total) * 100) : 0;
  return (
    <div style={{ height: 8, borderRadius: 4, background: COR.fundo, overflow: 'hidden' }}>
      <div style={{ width: `${p}%`, height: '100%', borderRadius: 4, background: cor }} />
    </div>
  );
}

function Ranking({ itens, total, rotulo, detalhe }) {
  const maior = Math.max(0, ...itens.map(i => i.valor));
  if (!itens.length) return <p style={{ color: COR.suave }}>Nenhum registro no período.</p>;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {itens.map((it, i) => (
        <div key={it.nome} style={{ display: 'grid', gridTemplateColumns: '22px minmax(0,1.3fr) minmax(0,2fr) 110px 44px', alignItems: 'center', gap: 12, breakInside: 'avoid' }}>
          <span style={{ fontSize: 10.5, fontWeight: 700, color: i === 0 ? COR.ouro : COR.suave }}>{String(i + 1).padStart(2, '0')}</span>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 600, color: COR.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{it.nome}</div>
            {detalhe && <div style={{ fontSize: 10.5, color: COR.suave }}>{detalhe(it)}</div>}
          </div>
          <Barra valor={it.valor} total={maior} cor={i === 0 ? COR.ouro : COR.navy} />
          <span style={{ textAlign: 'right', fontWeight: 700, color: COR.navy, fontVariantNumeric: 'tabular-nums' }}>{brl(it.valor)}</span>
          <span style={{ textAlign: 'right', fontSize: 11, color: COR.suave }}>{pct(it.valor, total)}%</span>
        </div>
      ))}
      <span className="vx-rel-rotulo" style={{ marginTop: 2 }}>{rotulo}</span>
    </div>
  );
}

export default function RelatorioDashboard({ dados, onClose }) {
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', esc);
    const tituloAnterior = document.title;
    document.title = `Relatório Villela Exchange ${dt(dados.dataInicio)} a ${dt(dados.dataFim)}`;
    return () => { document.removeEventListener('keydown', esc); document.title = tituloAnterior; };
  }, [onClose, dados.dataInicio, dados.dataFim]);

  const { kpis = {}, ranking = [], produtos = [], vendas = [], filtros = {} } = dados;
  const total = Number(kpis.valorTotal) || 0;
  const periodo = `${dt(dados.dataInicio)} a ${dt(dados.dataFim)}`;
  const gerentesTxt = filtros.gerentes?.length ? filtros.gerentes.join(', ') : 'Todos os gerentes';
  const produtosTxt = filtros.produtos?.length ? filtros.produtos.join(', ') : 'Todos os produtos';
  const top = ranking[0];
  const topProd = produtos[0];
  const metaPct = kpis.metaTime ? Math.min(100, Number(kpis.metaPct) || 0) : null;

  const leitura = [
    `No período de ${periodo}, a operação registrou ${plural(kpis.totalVendas, 'venda nova', 'vendas novas')}, somando ${brl(kpis.valorNovas)}, e recebeu ${plural(kpis.totalRecorrencias, 'parcela', 'parcelas')} de contratos já firmados, no valor de ${brl(kpis.valorRecorrencia)}.`,
    `O volume total produzido foi de ${brl(total)}, com ticket médio de ${brl(kpis.ticketMedio)} nas vendas novas.`,
    top ? `${top.nome} lidera o período com ${brl(top.total)} (${pct(top.total, total)}% do total).` : '',
    topProd ? `O produto de maior resultado foi ${topProd.produto}, com ${brl(topProd.valor)}.` : '',
  ].filter(Boolean).join(' ');

  const indicadores = [
    { rotulo: 'Total produzido', valor: brl(total), sub: 'novas + recorrências', destaque: true },
    { rotulo: 'Vendas novas', valor: brl(kpis.valorNovas), sub: plural(kpis.totalVendas, 'venda', 'vendas') },
    { rotulo: 'Recorrências', valor: brl(kpis.valorRecorrencia), sub: plural(kpis.totalRecorrencias, 'parcela', 'parcelas') },
    { rotulo: 'Ticket médio', valor: brl(kpis.ticketMedio), sub: 'vendas novas' },
  ];

  // Renderizado direto no <body>: na impressão a folha começa no topo da página, sem herdar o
  // deslocamento do cabeçalho fixo e do conteúdo do portal.
  return createPortal(
    <div className="vx-rel-overlay" role="dialog" aria-modal="true" aria-label="Relatório do período" data-manter-jarvis
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <style>{CSS}</style>
      <div className="vx-rel-barra">
        <span style={{ color: '#F4EFE3', fontWeight: 600, fontSize: 15 }}>Relatório do período</span>
        <span style={{ color: '#8E97A8', fontSize: 12 }}>{periodo}</span>
        <div style={{ flex: 1 }} />
        <button type="button" onClick={() => window.print()} className="vx-btn vx-btn-primary" style={{ height: 38, padding: '0 16px', fontSize: 13 }}>
          <Download className="w-4 h-4" /> Baixar PDF
        </button>
        <button type="button" onClick={onClose} aria-label="Fechar relatório" className="vx-btn vx-btn-ghost" style={{ width: 38, height: 38, padding: 0 }}>
          <X className="w-4 h-4" />
        </button>
      </div>

      <article className="vx-rel-folha">
        {/* Cabeçalho */}
        <header style={{ display: 'flex', alignItems: 'flex-start', gap: 16, paddingBottom: 18, borderBottom: `2px solid ${COR.navy}` }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ width: 34, height: 34, borderRadius: 8, background: COR.navy, color: COR.ouroClaro, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 13, letterSpacing: '.04em' }}>VX</span>
            <div>
              <div style={{ fontWeight: 800, fontSize: 12.5, letterSpacing: '.12em', color: COR.navy }}>VILLELA EXCHANGE</div>
              <div style={{ fontSize: 10, color: COR.suave }}>RNC · Soluções financeiras e internacionais</div>
            </div>
          </div>
          <div style={{ flex: 1 }} />
          <div style={{ textAlign: 'right' }}>
            <div className="vx-rel-rotulo">Relatório de desempenho</div>
            <div style={{ fontSize: 13, fontWeight: 700, color: COR.navy }}>{periodo}</div>
          </div>
        </header>

        <section style={{ marginTop: 26 }}>
          <h1 style={{ fontSize: 26, lineHeight: 1.15, fontWeight: 700, color: COR.navy, margin: 0, letterSpacing: '-.01em' }}>Desempenho da operação</h1>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 18px', marginTop: 10, fontSize: 11, color: COR.suave }}>
            <span><b style={{ color: COR.corpo, fontWeight: 600 }}>Gerentes:</b> {gerentesTxt}</span>
            <span><b style={{ color: COR.corpo, fontWeight: 600 }}>Produtos:</b> {produtosTxt}</span>
            <span>Emitido em {new Date().toLocaleString('pt-BR')}{dados.geradoPor ? ` por ${dados.geradoPor}` : ''}</span>
          </div>
        </section>

        {/* Indicadores */}
        <section style={{ marginTop: 24, display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 10, breakInside: 'avoid' }}>
          {indicadores.map(k => (
            <div key={k.rotulo} style={{ padding: '14px 14px 12px', borderRadius: 8, background: k.destaque ? COR.navy : COR.fundo, border: k.destaque ? 'none' : `1px solid ${COR.fio}` }}>
              <div className="vx-rel-rotulo" style={{ color: k.destaque ? COR.ouroClaro : COR.suave }}>{k.rotulo}</div>
              <div style={{ fontSize: 17, fontWeight: 800, marginTop: 6, color: k.destaque ? '#fff' : COR.navy, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{k.valor}</div>
              <div style={{ fontSize: 10.5, marginTop: 2, color: k.destaque ? 'rgba(255,255,255,.7)' : COR.suave }}>{k.sub}</div>
            </div>
          ))}
        </section>

        {/* Linha secundária: comissão, gerentes e meta */}
        <section style={{ marginTop: 10, display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr) minmax(0,2fr)', gap: 10, breakInside: 'avoid' }}>
          <div style={{ padding: '10px 14px', borderRadius: 8, border: `1px solid ${COR.fio}` }}>
            <div className="vx-rel-rotulo">Comissão gerada</div>
            <div style={{ fontWeight: 700, color: COR.navy, marginTop: 2 }}>{brl(kpis.comissaoGerada)}</div>
          </div>
          <div style={{ padding: '10px 14px', borderRadius: 8, border: `1px solid ${COR.fio}` }}>
            <div className="vx-rel-rotulo">Gerentes com venda</div>
            <div style={{ fontWeight: 700, color: COR.navy, marginTop: 2 }}>{Number(kpis.vendedoresAtivos) || 0}</div>
          </div>
          <div style={{ padding: '10px 14px', borderRadius: 8, border: `1px solid ${COR.fio}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span className="vx-rel-rotulo">Meta do time</span>
              <span style={{ fontWeight: 700, color: metaPct != null && metaPct >= 100 ? COR.verde : COR.navy }}>
                {kpis.metaTime ? `${Number(kpis.metaPct) || 0}% de ${brlCurto(kpis.metaTime)}` : 'Não cadastrada no período'}
              </span>
            </div>
            {metaPct != null && <div style={{ marginTop: 7 }}><Barra valor={metaPct} total={100} cor={metaPct >= 100 ? COR.verde : COR.ouro} /></div>}
          </div>
        </section>

        {/* Leitura */}
        <section className="vx-rel-sec">
          <h2>Leitura do período</h2>
          <p style={{ margin: 0, color: COR.corpo, textAlign: 'justify', fontSize: 12.5, lineHeight: 1.65 }}>{leitura}</p>
        </section>

        {/* Gerentes */}
        <section className="vx-rel-sec">
          <h2>Resultado por gerente</h2>
          <Ranking total={total} rotulo="Valores que contam na produção (autorizados e com documentos)"
            itens={ranking.map(r => ({ ...r, valor: Number(r.total) || 0 }))}
            detalhe={(r) => `${plural(r.novas, 'nova', 'novas')} · ${plural(r.recorrencias, 'recorrência', 'recorrências')}`} />
        </section>

        {/* Produtos */}
        <section className="vx-rel-sec">
          <h2>Resultado por produto</h2>
          <Ranking total={total} rotulo="Participação sobre o total produzido"
            itens={produtos.map(p => ({ nome: p.produto, valor: Number(p.valor) || 0, qtd: p.qtd }))}
            detalhe={(p) => plural(p.qtd, 'venda', 'vendas')} />
        </section>

        {/* Vendas */}
        <section className="vx-rel-sec" style={{ breakInside: 'auto' }}>
          <h2>Vendas do período <span style={{ marginLeft: 'auto', fontSize: 10.5, fontWeight: 500, letterSpacing: 0, textTransform: 'none', color: COR.suave }}>{plural(vendas.length, 'registro', 'registros')}</span></h2>
          {vendas.length === 0 ? <p style={{ color: COR.suave }}>Nenhuma venda no período.</p> : (
            <table className="vx-rel-tabela">
              <thead>
                <tr><th>Data</th><th>Cliente</th><th>Produto</th><th>Gerente</th><th>Tipo</th><th className="num">Valor</th></tr>
              </thead>
              <tbody>
                {vendas.map((v, i) => (
                  <tr key={i}>
                    <td style={{ whiteSpace: 'nowrap' }}>{dt(v.data)}</td>
                    <td style={{ color: COR.ink, fontWeight: 500 }}>{v.cliente || '—'}</td>
                    <td>{v.produto || '—'}</td>
                    <td>{v.gerente || '—'}</td>
                    <td>{v.tipo === 'Recorrência' ? 'Recorrência' : 'Nova'}</td>
                    <td className="num" style={{ color: COR.navy, fontWeight: 700 }}>{brl(v.valor)}</td>
                  </tr>
                ))}
                <tr>
                  <td colSpan={5} style={{ borderBottom: 'none', fontWeight: 700, color: COR.navy, paddingTop: 10 }}>Total</td>
                  <td className="num" style={{ borderBottom: 'none', fontWeight: 800, color: COR.navy, paddingTop: 10 }}>{brl(vendas.reduce((s, v) => s + (Number(v.valor) || 0), 0))}</td>
                </tr>
              </tbody>
            </table>
          )}
        </section>

        <footer style={{ marginTop: 30, paddingTop: 10, borderTop: `1px solid ${COR.fio}`, display: 'flex', justifyContent: 'space-between', fontSize: 9.5, color: COR.suave }}>
          <span>Villela Exchange · Relatório de desempenho · uso interno</span>
          <span>Fonte: Dashboard do portal, mesma regra de produção</span>
        </footer>
      </article>
    </div>,
    document.body
  );
}
