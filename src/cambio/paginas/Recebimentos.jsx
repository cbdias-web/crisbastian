import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Plus, Loader2, Send, FileText, ExternalLink, Upload, Landmark, CheckCircle2, X } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import CampoMoeda from '@/components/ui/campo-moeda';
import { confirmar } from '@/lib/confirmar';
import { todayBrasilia } from '@/lib/dateUtils';
import { lancarComissoesDaVenda } from '@/lib/enviarContratoVendas';

// Recebimentos do câmbio: as operações são liquidadas ao longo do mês e, no fechamento, o banco
// liquidante paga o prêmio/comissão (valor cheio, com NF e relatório). Cada recebimento registra esse
// valor, as operações cobertas e gera a venda CÂMBIO em Vendas (que entra no Dash e nas comissões).
const brl = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dataBR = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—');
const mesBR = (c) => { if (!c) return '—'; const [a, m] = String(c).split('-'); return `${m}/${a}`; };
const lista = (r) => (Array.isArray(r) ? r : r?.items || []);
const C = { card: 'rgba(255,255,255,0.03)', line: 'rgba(255,255,255,0.08)', txt: '#F4EFE3', txt2: '#C8D0DC', muted: '#8E97A8', ouro: '#D9BE7F', input: 'rgba(0,0,0,0.28)' };
const campo = { height: 40, padding: '0 12px', borderRadius: 12, background: C.input, border: `1px solid ${C.line}`, color: C.txt, fontSize: 14, width: '100%' };

async function resolverVendedor({ email, nome }) {
  const r = await base44.functions.invoke('resolverVendedorUsuario', { email: email || undefined, nome: nome || undefined }).catch(() => null);
  const d = r?.data || r;
  return d?.encontrado ? d.vendedor : null;
}

function Anexo({ rotulo, url, nome, onArquivo, enviando }) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 12, border: `1px dashed ${url ? 'rgba(52,211,153,.4)' : C.line}`, background: C.card, cursor: 'pointer' }}>
      <input type="file" accept=".pdf,.png,.jpg,.jpeg,.xlsx,.xls,.csv" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) onArquivo(f); e.target.value = ''; }} />
      {enviando ? <Loader2 className="w-4 h-4 animate-spin" style={{ color: C.ouro }} /> : url ? <CheckCircle2 className="w-4 h-4" style={{ color: '#8FD9B0' }} /> : <Upload className="w-4 h-4" style={{ color: C.ouro }} />}
      <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: C.txt }}>{rotulo}</span>
        <span style={{ fontSize: 11, color: C.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{url ? nome || 'Arquivo anexado' : 'Arraste ou clique para anexar'}</span>
      </span>
    </label>
  );
}

function NovoRecebimento({ onFechar, onSalvo, bancosSugeridos }) {
  const hoje = todayBrasilia();
  const [f, setF] = useState({ competencia: hoje.slice(0, 7), banco: bancosSugeridos[0] || '', data_recebimento: hoje, valor_recebido: '', forma_pagamento: 'TED', observacoes: '' });
  const [anexos, setAnexos] = useState({});
  const [subindo, setSubindo] = useState(null);
  const [ops, setOps] = useState(null);
  const [marcadas, setMarcadas] = useState([]);
  const [rateio, setRateio] = useState([]);
  const [vendedores, setVendedores] = useState([]);
  const [salvando, setSalvando] = useState(false);
  const set = (p) => setF(prev => ({ ...prev, ...p }));

  useEffect(() => {
    base44.entities.CotacaoCambio.filter({ status: 'liquidada' }, '-updated_date', 300)
      .then(r => setOps(lista(r).filter(q => !q.recebida))).catch(() => setOps([]));
    base44.entities.Vendedor.list('nome').then(r => setVendedores(lista(r).filter(v => v.ativo !== false))).catch(() => {});
  }, []);

  // Operações do mês de competência vêm marcadas por padrão
  const doMes = useMemo(() => (ops || []).filter(q => String(q.liquidada_em || q.updated_date || '').slice(0, 7) === f.competencia), [ops, f.competencia]);
  useEffect(() => { setMarcadas(doMes.map(q => q.id)); }, [doMes]);

  const selecionadas = (ops || []).filter(q => marcadas.includes(q.id));
  const receitaEstimada = selecionadas.reduce((s, q) => s + (Number(q.receita_ve) || 0), 0);
  const valor = Number(f.valor_recebido) || 0;

  // Rateio entre gerentes, proporcional à receita estimada das operações de cada um
  useEffect(() => {
    const porGerente = new Map();
    selecionadas.forEach(q => {
      const k = (q.gerente || q.gerente_nome || '').toLowerCase();
      const g = porGerente.get(k) || { gerente_email: q.gerente || '', gerente_nome: q.gerente_nome || q.gerente || 'Sem gerente', base: 0 };
      g.base += Number(q.receita_ve) || 0;
      porGerente.set(k, g);
    });
    const itens = [...porGerente.values()];
    const totalBase = itens.reduce((s, g) => s + g.base, 0);
    let acumulado = 0;
    setRateio(itens.map((g, i) => {
      const pct = totalBase > 0 ? (g.base / totalBase) * 100 : 100 / itens.length;
      const v = i === itens.length - 1 ? Math.round((valor - acumulado) * 100) / 100 : Math.round(valor * pct) / 100;
      acumulado += v;
      return { gerente_email: g.gerente_email, gerente_nome: g.gerente_nome, percentual: Math.round(pct * 100) / 100, valor: v, vendedor_id: '' };
    }));
  }, [marcadas.join(','), valor]);

  const subir = async (tipo, file) => {
    setSubindo(tipo);
    try { const { file_url } = await base44.integrations.Core.UploadFile({ file }); setAnexos(a => ({ ...a, [`${tipo}_url`]: file_url, [`${tipo}_nome`]: file.name })); }
    catch (e) { toast.error('Não foi possível anexar: ' + e.message); }
    setSubindo(null);
  };

  const enviar = async () => {
    if (!f.banco.trim()) return toast.error('Informe o banco liquidante');
    if (valor <= 0) return toast.error('Informe o valor recebido');
    if (!anexos.nf_url) return toast.error('Anexe a nota fiscal');
    const linhas = rateio.length ? rateio : [{ gerente_email: '', gerente_nome: '', valor, percentual: 100, vendedor_id: f.vendedor_id || '' }];
    if (!rateio.length && !f.vendedor_id) return toast.error('Sem operações marcadas: escolha o gerente responsável pela venda');
    const soma = linhas.reduce((s, l) => s + (Number(l.valor) || 0), 0);
    if (Math.abs(soma - valor) > 0.05) return toast.error(`O rateio soma ${brl(soma)}, diferente do valor recebido (${brl(valor)})`);
    if (!(await confirmar(`Registrar o recebimento de ${brl(valor)} do ${f.banco} e enviar para Vendas (${linhas.length} venda${linhas.length > 1 ? 's' : ''})?`))) return;

    setSalvando(true);
    try {
      const me = await base44.auth.me().catch(() => null);
      const rec = await base44.entities.RecebimentoCambio.create({
        ...f, valor_recebido: valor, receita_estimada: Math.round(receitaEstimada * 100) / 100, ...anexos,
        cotacao_ids: selecionadas.map(q => q.id), rateio: linhas, status: 'rascunho',
      });
      const comprovantes = [{ url: anexos.nf_url, nome: anexos.nf_nome || 'Nota fiscal' }, ...(anexos.relatorio_url ? [{ url: anexos.relatorio_url, nome: anexos.relatorio_nome || 'Relatório do banco' }] : [])];
      const vendaIds = [];
      for (const l of linhas) {
        let vend = l.vendedor_id ? vendedores.find(v => v.id === l.vendedor_id) : null;
        if (!vend) vend = await resolverVendedor({ email: l.gerente_email, nome: l.gerente_nome });
        if (!vend) throw new Error(`Não encontrei o cadastro de Vendedor de ${l.gerente_nome || l.gerente_email || 'gerente'}. Escolha o gerente no rateio.`);
        const venda = await base44.entities.Venda.create({
          produto: 'CÂMBIO', cliente: f.banco.trim().toUpperCase(), assessor_comercial: vend.nome, vendedor_id: vend.id, time: vend.time || '',
          valor: Number(l.valor) || 0, valor_total_contrato: Number(l.valor) || 0, num_parcelas: 1, data: f.data_recebimento,
          tipo_venda: 'nova', forma_pagamento: f.forma_pagamento, comprovantes,
          observacao: `Recebimento de câmbio ${mesBR(f.competencia)} — ${f.banco} · ${selecionadas.length} operação(ões) liquidada(s)${linhas.length > 1 ? ` · rateio ${l.percentual}%` : ''}.${f.observacoes ? ` ${f.observacoes}` : ''}`,
          origem_registro: 'cambio', autorizacao_status: 'autorizada', autorizada_por: me?.email || '', autorizada_em: new Date().toISOString(), exige_documentos: false,
          ...(Number(vend.percentual_comissao) > 0 ? { percentual_comissao: Number(vend.percentual_comissao) } : {}),
        });
        vendaIds.push(venda.id);
        await lancarComissoesDaVenda(venda, { vendedor: vend, pctVendedor: Number(vend.percentual_comissao) || 0, indicadores: [] }).catch(() => {});
      }
      for (const q of selecionadas) {
        await base44.entities.CotacaoCambio.update(q.id, { recebida: true, recebimento_id: rec.id, banco_liquidante: q.banco_liquidante || f.banco }).catch(() => {});
      }
      await base44.entities.RecebimentoCambio.update(rec.id, { status: 'enviado_vendas', venda_ids: vendaIds });
      toast.success(`Recebimento registrado. ${vendaIds.length} venda(s) de câmbio em Vendas e no Dash.`);
      onSalvo();
    } catch (e) {
      toast.error(e.message || 'Erro ao registrar o recebimento');
    }
    setSalvando(false);
  };

  const rotulo = { fontSize: 11, fontWeight: 600, letterSpacing: '.06em', textTransform: 'uppercase', color: C.muted, display: 'block', marginBottom: 6 };
  return (
    <div style={{ borderRadius: 18, background: C.card, border: `1px solid ${C.line}`, padding: 18, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Landmark className="w-5 h-5" style={{ color: C.ouro }} />
        <span style={{ fontSize: 16, fontWeight: 600, color: C.txt }}>Novo recebimento do banco</span>
        <div style={{ flex: 1 }} />
        <button type="button" onClick={onFechar} aria-label="Fechar" className="vx-btn vx-btn-ghost" style={{ width: 34, height: 34, padding: 0 }}><X className="w-4 h-4" /></button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
        <label><span style={rotulo}>Competência</span><input type="month" value={f.competencia} onChange={e => set({ competencia: e.target.value })} style={campo} /></label>
        <label><span style={rotulo}>Banco liquidante</span>
          <input list="vx-bancos-cambio" value={f.banco} onChange={e => set({ banco: e.target.value })} placeholder="Ex.: Braza Bank SA" style={campo} />
          <datalist id="vx-bancos-cambio">{bancosSugeridos.map(b => <option key={b} value={b} />)}</datalist>
        </label>
        <label><span style={rotulo}>Data do recebimento</span><input type="date" value={f.data_recebimento} onChange={e => set({ data_recebimento: e.target.value })} style={campo} /></label>
        <label><span style={rotulo}>Valor recebido (cheio)</span><CampoMoeda value={f.valor_recebido} onChange={v => set({ valor_recebido: v })} className="vx-campo-moeda" style={campo} /></label>
        <label><span style={rotulo}>Forma de pagamento</span>
          <select value={f.forma_pagamento} onChange={e => set({ forma_pagamento: e.target.value })} style={campo}>{['TED', 'PIX', 'Boleto', 'Outro'].map(o => <option key={o}>{o}</option>)}</select>
        </label>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
        <Anexo rotulo="Nota fiscal *" url={anexos.nf_url} nome={anexos.nf_nome} enviando={subindo === 'nf'} onArquivo={(file) => subir('nf', file)} />
        <Anexo rotulo="Relatório do banco" url={anexos.relatorio_url} nome={anexos.relatorio_nome} enviando={subindo === 'relatorio'} onArquivo={(file) => subir('relatorio', file)} />
      </div>

      <div>
        <span style={rotulo}>Operações liquidadas cobertas ({selecionadas.length})</span>
        {ops === null ? <span style={{ fontSize: 13, color: C.muted }}><Loader2 className="w-4 h-4 animate-spin inline" /> Carregando operações…</span>
          : ops.length === 0 ? <span style={{ fontSize: 13, color: C.muted }}>Nenhuma operação liquidada aguardando recebimento. Marque as operações como "Liquidada" na aba Operações.</span>
          : (
            <div style={{ maxHeight: 240, overflowY: 'auto', borderRadius: 12, border: `1px solid ${C.line}` }}>
              {ops.map(q => (
                <label key={q.id} style={{ display: 'grid', gridTemplateColumns: '22px 120px minmax(0,1fr) 140px 120px', gap: 10, alignItems: 'center', padding: '8px 12px', borderBottom: `1px solid ${C.line}`, fontSize: 13, color: C.txt2, cursor: 'pointer' }}>
                  <input type="checkbox" checked={marcadas.includes(q.id)} onChange={() => setMarcadas(m => m.includes(q.id) ? m.filter(x => x !== q.id) : [...m, q.id])} />
                  <span style={{ color: C.muted }}>{q.number} · {dataBR(q.liquidada_em || q.updated_date)}</span>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: C.txt }}>{q.client_name} · {q.operation_label} {q.currency_code}</span>
                  <span style={{ color: C.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{q.gerente_nome || q.gerente}</span>
                  <span style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{brl(q.receita_ve)}</span>
                </label>
              ))}
            </div>
          )}
        {selecionadas.length > 0 && (
          <p style={{ fontSize: 12, color: C.muted, marginTop: 8 }}>
            Receita estimada nas cotações: <b style={{ color: C.txt }}>{brl(receitaEstimada)}</b>
            {valor > 0 && <> · diferença para o recebido: <b style={{ color: Math.abs(valor - receitaEstimada) < 0.01 ? '#8FD9B0' : C.ouro }}>{brl(valor - receitaEstimada)}</b></>}
          </p>
        )}
      </div>

      <div>
        <span style={rotulo}>Venda em Vendas{rateio.length > 1 ? ' — rateio entre gerentes' : ''}</span>
        {rateio.length === 0 ? (
          <select value={f.vendedor_id || ''} onChange={e => set({ vendedor_id: e.target.value })} style={{ ...campo, maxWidth: 360 }}>
            <option value="">Escolha o gerente responsável…</option>
            {vendedores.map(v => <option key={v.id} value={v.id}>{v.nome}</option>)}
          </select>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {rateio.map((l, i) => (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 80px 180px', gap: 10, alignItems: 'center' }}>
                <select value={l.vendedor_id} onChange={e => setRateio(r => r.map((x, j) => j === i ? { ...x, vendedor_id: e.target.value } : x))} style={campo}>
                  <option value="">{l.gerente_nome} (vincular automaticamente)</option>
                  {vendedores.map(v => <option key={v.id} value={v.id}>{v.nome}</option>)}
                </select>
                <span style={{ fontSize: 13, color: C.muted, textAlign: 'right' }}>{l.percentual}%</span>
                <CampoMoeda value={l.valor} onChange={v => setRateio(r => r.map((x, j) => j === i ? { ...x, valor: v } : x))} style={campo} />
              </div>
            ))}
          </div>
        )}
      </div>

      <label><span style={rotulo}>Observações</span><textarea value={f.observacoes} onChange={e => set({ observacoes: e.target.value })} rows={2} style={{ ...campo, height: 'auto', padding: 10 }} /></label>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <button type="button" onClick={onFechar} className="vx-btn vx-btn-ghost" style={{ height: 40, padding: '0 16px', fontSize: 13 }}>Cancelar</button>
        <button type="button" onClick={enviar} disabled={salvando} className="vx-btn vx-btn-primary" style={{ height: 40, padding: '0 18px', fontSize: 13 }}>
          {salvando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Registrar e enviar para Vendas
        </button>
      </div>
    </div>
  );
}

export default function Recebimentos() {
  const [itens, setItens] = useState(null);
  const [bancos, setBancos] = useState([]);
  const [novo, setNovo] = useState(false);
  const carregar = () => {
    base44.entities.RecebimentoCambio.list('-data_recebimento', 100).then(r => setItens(lista(r))).catch(() => setItens([]));
    base44.entities.Venda.filter({ produto: 'CÂMBIO' }, '-data', 100).then(r => {
      setBancos([...new Set(lista(r).map(v => (v.cliente || '').trim()).filter(Boolean))]);
    }).catch(() => {});
  };
  useEffect(carregar, []);
  const totalAno = (itens || []).filter(i => String(i.competencia || '').startsWith(String(new Date().getFullYear()))).reduce((s, i) => s + (Number(i.valor_recebido) || 0), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 240 }}>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Fechamento com o banco</p>
          <h2 style={{ fontSize: 22, fontWeight: 600, color: C.txt }}>Recebimentos</h2>
          <p style={{ fontSize: 13, color: C.muted }}>Prêmio/comissão pago pelo banco liquidante sobre as operações liquidadas. Cada recebimento vira venda CÂMBIO em Vendas e no Dash.</p>
        </div>
        <span style={{ fontSize: 12, color: C.muted }}>Recebido no ano: <b style={{ color: C.ouro }}>{brl(totalAno)}</b></span>
        {!novo && <button type="button" onClick={() => setNovo(true)} className="vx-btn vx-btn-primary" style={{ height: 40, padding: '0 18px', fontSize: 13 }}><Plus className="w-4 h-4" /> Novo recebimento</button>}
      </div>
      {novo && <NovoRecebimento bancosSugeridos={bancos} onFechar={() => setNovo(false)} onSalvo={() => { setNovo(false); carregar(); }} />}
      <div style={{ borderRadius: 18, border: `1px solid ${C.line}`, overflow: 'hidden' }}>
        {itens === null ? <div style={{ padding: 20, color: C.muted, fontSize: 13 }}><Loader2 className="w-4 h-4 animate-spin inline" /> Carregando…</div>
          : itens.length === 0 ? <div style={{ padding: 20, color: C.muted, fontSize: 13 }}>Nenhum recebimento registrado ainda.</div>
          : itens.map(r => (
            <div key={r.id} style={{ display: 'grid', gridTemplateColumns: '90px minmax(0,1.2fr) 120px 140px minmax(0,1fr) auto', gap: 12, alignItems: 'center', padding: '12px 16px', borderBottom: `1px solid ${C.line}`, fontSize: 13, color: C.txt2 }}>
              <span style={{ color: C.txt, fontWeight: 600 }}>{mesBR(r.competencia)}</span>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.banco}<span style={{ color: C.muted }}> · {(r.cotacao_ids || []).length} operação(ões)</span></span>
              <span style={{ color: C.muted }}>{dataBR(r.data_recebimento)}</span>
              <span style={{ textAlign: 'right', fontWeight: 700, color: C.txt, fontVariantNumeric: 'tabular-nums' }}>{brl(r.valor_recebido)}</span>
              <span style={{ color: C.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{(r.rateio || []).map(x => x.gerente_nome).filter(Boolean).join(', ') || '—'}</span>
              <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                {r.status === 'enviado_vendas' && <span style={{ padding: '3px 9px', borderRadius: 999, fontSize: 11, background: 'rgba(52,211,153,.12)', color: '#8FD9B0' }}>Em Vendas</span>}
                {r.nf_url && <a href={r.nf_url} target="_blank" rel="noreferrer" className="vx-btn vx-btn-ghost" style={{ height: 28, padding: '0 10px', fontSize: 11 }}><FileText className="w-3.5 h-3.5" /> NF <ExternalLink className="w-3 h-3" /></a>}
                {r.relatorio_url && <a href={r.relatorio_url} target="_blank" rel="noreferrer" className="vx-btn vx-btn-ghost" style={{ height: 28, padding: '0 10px', fontSize: 11 }}>Relatório <ExternalLink className="w-3 h-3" /></a>}
              </span>
            </div>
          ))}
      </div>
    </div>
  );
}
