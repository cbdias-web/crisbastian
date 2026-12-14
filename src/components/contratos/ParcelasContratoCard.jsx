import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { CalendarClock, Loader2, CheckCircle2, DollarSign, X, Upload, Trash2, Paperclip, RotateCcw, Split } from 'lucide-react';
import { toast } from 'sonner';
import { todayBrasilia } from '@/lib/dateUtils';
import DividirParcelaForm from '@/components/contratos/DividirParcelaForm';
import { confirmar } from '@/lib/confirmar';

const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const fmtData = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—');
const EXT_OK = /\.(pdf|png|jpe?g)$/i;

const STATUS = {
  pendente: { label: 'Pendente', cor: '#fbbf24' },
  recebida: { label: 'Recebida', cor: '#34d399' },
  inadimplente: { label: 'Inadimplente', cor: '#f87171' },
};

// Parcelas futuras do contrato: liquidação no próprio registro de pagamento.
// O recebimento usa a mesma rotina das Parcelas Vincendas — cria a venda de recorrência
// (com comissão) e baixa a parcela da esteira do Pipeline.
export default function ParcelasContratoCard({ contrato, onAtualizar }) {
  const queryClient = useQueryClient();
  const [parcelas, setParcelas] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [aberta, setAberta] = useState(null);
  const [dividindo, setDividindo] = useState(null);
  const [reabrindo, setReabrindo] = useState(false);
  const [form, setForm] = useState({ data: todayBrasilia(), valor: '' });
  const [comprovantes, setComprovantes] = useState([]);
  const [enviandoAnexo, setEnviandoAnexo] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const inputRef = useRef(null);

  const carregar = async () => {
    const vendas = await base44.entities.Venda.filter({ contrato_id: contrato.id }, '-created_date', 100).catch(() => []);
    let ps = [];
    for (const v of vendas) {
      const l = await base44.entities.ParcelaVenda.filter({ venda_id: v.id }, 'numero_parcela', 100).catch(() => []);
      ps.push(...l);
    }
    // Contratos antigos: parcela gerada sem o vínculo direto com a venda — busca pelo documento
    if (!ps.length && contrato.cpf_cnpj) {
      ps = await base44.entities.ParcelaVenda.filter({ cliente_cpf_cnpj: contrato.cpf_cnpj }, 'data_vencimento', 100).catch(() => []);
    }
    setParcelas(ps.sort((a, b) => (a.data_vencimento || '').localeCompare(b.data_vencimento || '')));
    setCarregando(false);
  };

  useEffect(() => { carregar(); }, [contrato.id]);

  const abrir = (p) => {
    setAberta(p.id);
    setForm({ data: todayBrasilia(), valor: String(p.valor_parcela ?? '') });
    setComprovantes([]);
  };

  const anexar = async (file) => {
    if (!file) return;
    if (!EXT_OK.test(file.name || '')) { toast.error('Formato não aceito. Use PDF, PNG ou JPG.'); return; }
    if (comprovantes.length >= 3) { toast.error('Máximo de 3 comprovantes por parcela.'); return; }
    setEnviandoAnexo(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setComprovantes(c => [...c, { url: file_url, nome: file.name }]);
    } catch (e) { toast.error('Erro ao enviar o comprovante: ' + e.message); }
    setEnviandoAnexo(false);
  };

  const liquidar = async (p) => {
    if (!form.data || !(Number(form.valor) > 0)) { toast.error('Informe a data e o valor recebido.'); return; }
    setSalvando(true);
    try {
      const r = await base44.functions.invoke('receberParcelaVenda', {
        parcela_id: p.id,
        data_recebimento: form.data,
        valor_recebido: Number(form.valor),
        contrato_id: contrato.id,
        comprovantes,
      });
      const d = r?.data || r;
      if (d?.error) throw new Error(d.error);
      toast.success(d.ja_recebida
        ? 'Esta parcela já havia sido liquidada — nada foi duplicado.'
        : `Parcela ${p.numero_parcela}/${p.total_parcelas} liquidada — venda de recorrência registrada em Vendas.`);
      setAberta(null);
      setComprovantes([]);
      await carregar();
      ['vendas', 'parcelas-venda-pipeline', 'pipeline', 'comissoes', 'contratos'].forEach(k => queryClient.invalidateQueries([k]));
      onAtualizar?.();
    } catch (e) {
      toast.error('Erro ao liquidar: ' + (e?.response?.data?.error || e.message));
    }
    setSalvando(false);
  };

  // Reabre a baixa: remove a venda de recorrência gerada e devolve a parcela para pendente
  const reabrir = async (p) => {
    if (!(await confirmar(`Reabrir a parcela ${p.numero_parcela}/${p.total_parcelas} de ${brl(p.valor_parcela)}?\nA venda de recorrência e a comissão geradas serão removidas e a parcela voltará para "pendente".`))) return;
    setReabrindo(true);
    try {
      const r = await base44.functions.invoke('estornarParcelaVenda', { parcela_id: p.id });
      const d = r?.data || r;
      if (d?.error) throw new Error(d.error);
      toast.success('Parcela reaberta — voltou para pendente.');
      await carregar();
      ['vendas', 'parcelas-venda-pipeline', 'pipeline', 'comissoes', 'contratos'].forEach(k => queryClient.invalidateQueries([k]));
      onAtualizar?.();
    } catch (e) {
      toast.error('Erro ao reabrir: ' + (e?.response?.data?.error || e.message));
    }
    setReabrindo(false);
  };

  const pendentes = parcelas.filter(p => p.status === 'pendente').length;
  const totalPendente = parcelas.filter(p => p.status === 'pendente').reduce((s, p) => s + (Number(p.valor_parcela) || 0), 0);
  const inpBox = { background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.12)', color: '#e6edf3' };

  return (
    <div className="rounded-2xl shadow-sm overflow-hidden" style={{ background: '#111A2B', border: '1px solid rgba(0,212,170,0.12)' }}>
      <div className="px-5 py-3 flex items-center gap-2" style={{ borderBottom: '1px solid rgba(0,212,170,0.1)', background: '#17223A' }}>
        <CalendarClock className="w-4 h-4" style={{ color: '#fbbf24' }} />
        <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'rgba(230,237,243,0.6)' }}>Parcelas do contrato</p>
        {pendentes > 0 && (
          <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: 'rgba(251,191,36,0.15)', color: '#fbbf24' }}>
            {pendentes} pendente{pendentes > 1 ? 's' : ''} · {brl(totalPendente)}
          </span>
        )}
      </div>

      <div className="p-5 space-y-2">
        <p className="text-[11px]" style={{ color: 'rgba(230,237,243,0.45)' }}>
          Liquide aqui as demais parcelas: o recebimento entra em Vendas como recorrência e sai das Parcelas Vincendas do Pipeline.
        </p>

        {carregando ? (
          <div className="py-4 text-center"><Loader2 className="w-4 h-4 animate-spin inline" style={{ color: 'rgba(230,237,243,0.4)' }} /></div>
        ) : parcelas.length === 0 ? (
          <p className="text-xs rounded-xl px-3 py-2.5" style={{ background: 'rgba(0,212,170,0.06)', border: '1px solid rgba(0,212,170,0.18)', color: 'rgba(230,237,243,0.6)' }}>
            {Number(contrato.num_parcelas) > 0
              ? 'As parcelas aparecem aqui depois que o primeiro pagamento é enviado para Vendas (é o envio que gera o cronograma).'
              : 'Contrato sem parcelas futuras — pagamento à vista.'}
          </p>
        ) : (
          parcelas.map(p => {
            const st = STATUS[p.status] || STATUS.pendente;
            const editando = aberta === p.id;
            return (
              <div key={p.id} className="rounded-xl" style={{ background: '#17223A', border: '1px solid rgba(0,212,170,0.14)' }}>
                <div className="flex items-center gap-2 px-3 py-2 flex-wrap">
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: 'rgba(0,212,170,0.12)', color: '#00D4AA' }}>
                    {p.numero_parcela}/{p.total_parcelas}
                  </span>
                  <span className="text-xs" style={{ color: 'rgba(230,237,243,0.7)' }}>venc. {fmtData(p.data_vencimento)}</span>
                  <span className="text-sm font-bold" style={{ color: '#e6edf3' }}>{brl(p.valor_parcela)}</span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${st.cor}22`, color: st.cor }}>{st.label}</span>
                  {p.status === 'recebida' && p.data_recebimento && (
                    <span className="text-[10px]" style={{ color: 'rgba(230,237,243,0.45)' }}>em {fmtData(p.data_recebimento)}</span>
                  )}
                  {p.status === 'pendente' && !editando && (
                    <div className="ml-auto flex items-center gap-1.5">
                      <button onClick={() => { setAberta(null); setDividindo(p.id); }}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition"
                        style={{ background: 'rgba(0,212,170,0.12)', color: '#00D4AA', border: '1px solid rgba(0,212,170,0.3)' }}>
                        <Split className="w-3 h-3" /> Dividir
                      </button>
                      <button onClick={() => { setDividindo(null); abrir(p); }}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition"
                        style={{ background: 'rgba(52,211,153,0.15)', color: '#34d399', border: '1px solid rgba(52,211,153,0.35)' }}>
                        <DollarSign className="w-3 h-3" /> Liquidar
                      </button>
                    </div>
                  )}
                  {p.status === 'recebida' && (
                    <div className="ml-auto flex items-center gap-1.5">
                      <button onClick={() => reabrir(p)} disabled={reabrindo}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold disabled:opacity-50"
                        style={{ background: 'rgba(251,191,36,0.12)', color: '#fbbf24', border: '1px solid rgba(251,191,36,0.3)' }}>
                        <RotateCcw className="w-3 h-3" /> Reabrir
                      </button>
                      <CheckCircle2 className="w-4 h-4" style={{ color: '#34d399' }} />
                    </div>
                  )}
                </div>

                {editando && (
                  <div className="px-3 pb-3 space-y-2" style={{ borderTop: '1px solid rgba(0,212,170,0.12)', paddingTop: 10 }}>
                    {/* Comprovante desta parcela — clique ou arraste */}
                    {comprovantes.length > 0 && (
                      <div className="space-y-1">
                        {comprovantes.map(c => (
                          <div key={c.url} className="flex items-center gap-2 text-xs rounded-lg px-2.5 py-1.5"
                            style={{ background: 'rgba(0,212,170,0.06)', border: '1px solid rgba(0,212,170,0.2)' }}>
                            <Paperclip className="w-3.5 h-3.5 flex-shrink-0" style={{ color: '#00D4AA' }} />
                            <a href={c.url} target="_blank" rel="noreferrer" className="truncate hover:underline" style={{ color: '#e6edf3' }}>{c.nome}</a>
                            <button onClick={() => setComprovantes(l => l.filter(x => x.url !== c.url))}
                              className="ml-auto flex-shrink-0" style={{ color: '#f87171' }} title="Remover comprovante">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    {comprovantes.length < 3 && (
                      <div role="button" tabIndex={0}
                        onClick={() => !enviandoAnexo && inputRef.current?.click()}
                        onKeyDown={e => { if ((e.key === 'Enter' || e.key === ' ') && !enviandoAnexo) { e.preventDefault(); inputRef.current?.click(); } }}
                        onDragEnter={e => { e.preventDefault(); setArrastando(true); }}
                        onDragOver={e => { e.preventDefault(); setArrastando(true); }}
                        onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setArrastando(false); }}
                        onDrop={e => { e.preventDefault(); setArrastando(false); anexar(e.dataTransfer.files?.[0]); }}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer"
                        style={{
                          background: arrastando ? 'rgba(0,212,170,0.12)' : 'rgba(255,255,255,0.025)',
                          border: `1px dashed ${arrastando ? '#00D4AA' : 'rgba(255,255,255,0.16)'}`,
                          transition: 'background .15s ease, border-color .15s ease',
                        }}>
                        <input ref={inputRef} type="file" accept=".pdf,.png,.jpg,.jpeg" className="hidden"
                          onClick={e => e.stopPropagation()}
                          onChange={e => { anexar(e.target.files?.[0]); e.target.value = ''; }} />
                        {enviandoAnexo ? <Loader2 className="w-4 h-4 animate-spin" style={{ color: '#00D4AA' }} /> : <Upload className="w-4 h-4" style={{ color: '#00D4AA' }} />}
                        <span className="text-xs" style={{ color: 'rgba(230,237,243,0.7)' }}>
                          {comprovantes.length ? 'Anexar outro comprovante' : 'Anexe o comprovante de pagamento (clique ou arraste)'} · PDF, PNG ou JPG
                        </span>
                      </div>
                    )}

                    <div className="flex items-end gap-2 flex-wrap">
                      <div>
                        <label className="text-[10px] block mb-1" style={{ color: 'rgba(230,237,243,0.5)' }}>Data de recebimento</label>
                        <input type="date" value={form.data} onChange={e => setForm(f => ({ ...f, data: e.target.value }))}
                          className="px-2 py-1.5 text-xs rounded-lg focus:outline-none" style={inpBox} />
                      </div>
                      <div>
                        <label className="text-[10px] block mb-1" style={{ color: 'rgba(230,237,243,0.5)' }}>Valor recebido</label>
                        <input type="number" step="0.01" min="0" value={form.valor} onChange={e => setForm(f => ({ ...f, valor: e.target.value }))}
                          className="px-2 py-1.5 text-xs rounded-lg focus:outline-none w-32 text-right" style={inpBox} />
                      </div>
                      <button onClick={() => liquidar(p)} disabled={salvando}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold disabled:opacity-50"
                        style={{ background: '#34d399', color: '#0B111C' }}>
                        {salvando ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3" />} Confirmar baixa
                      </button>
                      <button onClick={() => setAberta(null)} disabled={salvando}
                        className="p-1.5 rounded-lg" style={{ color: 'rgba(230,237,243,0.5)' }}><X className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                )}

                {dividindo === p.id && (
                  <DividirParcelaForm parcela={p} contrato={contrato}
                    onCancel={() => setDividindo(null)}
                    onDone={async () => {
                      setDividindo(null);
                      await carregar();
                      ['vendas', 'parcelas-venda-pipeline', 'pipeline', 'comissoes', 'contratos'].forEach(k => queryClient.invalidateQueries([k]));
                      onAtualizar?.();
                    }} />
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}