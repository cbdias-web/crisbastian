import { useCallback, useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { ShieldCheck, ChevronDown, Loader2, ShieldOff, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { comprovantesDoContrato } from '@/lib/vendaProducao';
import { liberarEnvioSemPagamento, revogarLiberacao, MOTIVO_PADRAO_LIBERACAO } from '@/lib/liberacaoEnvioVendas';

const A = { surface: '#111A2B', surface2: '#17223A', border: 'rgba(255,255,255,0.08)', text: '#e6edf3', muted: 'rgba(230,237,243,0.5)', amber: '#fbbf24' };
const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const fmtData = (d) => (d ? new Date(d).toLocaleDateString('pt-BR') : '—');

const STATUS_LABEL = {
  rascunho: 'Rascunho', gerado: 'PDF gerado', assinado: 'Assinado',
  aguardando_pagamento: 'Aguardando pagamento', pago: 'Pago', no_pipeline: 'No pipeline', cancelado: 'Cancelado',
};

// Admin: contratos que ainda não podem ir para Vendas por falta de pagamento concluído,
// com a liberação manual (ex.: pagamento negociado para depois da implantação).
export default function LiberacoesEnvioVendas() {
  const [pendentes, setPendentes] = useState([]);
  const [liberadas, setLiberadas] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [aberto, setAberto] = useState(false);
  const [alvo, setAlvo] = useState(null);
  const [motivo, setMotivo] = useState(MOTIVO_PADRAO_LIBERACAO);
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const [contratos, libs] = await Promise.all([
        base44.entities.Contrato.filter({ status: { $in: ['gerado', 'assinado', 'aguardando_pagamento'] } }, '-created_date', 200),
        base44.entities.LiberacaoEnvioVendas.filter({ ativo: true }, '-created_date', 200),
      ]);
      const idsLiberados = new Set(libs.map(l => l.contrato_id));
      setLiberadas(libs);
      setPendentes(contratos.filter(c => comprovantesDoContrato(c).length === 0 && !idsLiberados.has(c.id)));
    } catch (e) {
      /* segue sem a lista */
    }
    setCarregando(false);
  }, []);

  useEffect(() => { carregar(); }, [carregar]);

  const liberar = async () => {
    if (!alvo) return;
    setSalvando(true);
    try {
      await liberarEnvioSemPagamento({ contrato: alvo, motivo });
      toast.success('Envio liberado sem pagamento concluído.');
      setAlvo(null); setMotivo(MOTIVO_PADRAO_LIBERACAO);
      await carregar();
    } catch (e) {
      toast.error('Não foi possível liberar: ' + e.message);
    }
    setSalvando(false);
  };

  const revogar = async (lib) => {
    setSalvando(true);
    try {
      await revogarLiberacao(lib);
      toast.success('Liberação revogada.');
      await carregar();
    } catch (e) {
      toast.error('Não foi possível revogar: ' + e.message);
    }
    setSalvando(false);
  };

  const total = pendentes.length + liberadas.length;
  if (carregando || total === 0) return null;

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: A.surface, border: `1px solid rgba(251,191,36,0.22)` }}>
      <button onClick={() => setAberto(o => !o)} className="w-full flex items-center gap-2 px-5 py-3 text-left">
        <ShieldCheck className="w-4 h-4" style={{ color: A.amber }} />
        <span className="text-sm font-semibold" style={{ color: A.text }}>Envio para Vendas sem pagamento</span>
        <span className="text-[10px] px-2 py-0.5 rounded-full font-bold"
          style={{ background: 'rgba(251,191,36,0.15)', color: A.amber }}>
          {pendentes.length} aguardando · {liberadas.length} liberado{liberadas.length !== 1 ? 's' : ''}
        </span>
        <ChevronDown className="w-4 h-4 ml-auto transition-transform" style={{ color: A.muted, transform: aberto ? 'rotate(180deg)' : 'none' }} />
      </button>

      {aberto && (
        <div className="px-5 pb-4 space-y-3">
          {pendentes.length > 0 && (
            <div>
              <p className="text-[10px] uppercase tracking-wider font-semibold mb-1.5" style={{ color: A.muted }}>Sem pagamento concluído</p>
              <div className="space-y-1.5">
                {pendentes.map(c => (
                  <div key={c.id} className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: A.surface2 }}>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold truncate" style={{ color: A.text }}>{c.nome}</p>
                      <p className="text-[10px]" style={{ color: A.muted }}>
                        {c.tipo} · {brl(c.valor_total)} · {STATUS_LABEL[c.status] || c.status}
                      </p>
                    </div>
                    <button onClick={() => { setAlvo(c); setMotivo(MOTIVO_PADRAO_LIBERACAO); }}
                      className="text-[11px] font-semibold px-2.5 py-1 rounded-lg flex-shrink-0"
                      style={{ background: 'rgba(251,191,36,0.12)', color: A.amber, border: '1px solid rgba(251,191,36,0.35)' }}>
                      Liberar envio
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {alvo && (
            <div className="rounded-xl p-3 space-y-2" style={{ background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.3)' }}>
              <p className="text-[11px] font-semibold flex items-center gap-1.5" style={{ color: A.amber }}>
                <AlertTriangle className="w-3.5 h-3.5" /> Liberar {alvo.nome} para Vendas sem pagamento concluído
              </p>
              <input value={motivo} onChange={e => setMotivo(e.target.value)} placeholder={MOTIVO_PADRAO_LIBERACAO}
                className="w-full px-3 py-2 text-xs rounded-lg focus:outline-none"
                style={{ background: '#0B111C', border: '1px solid rgba(251,191,36,0.3)', color: A.text }} />
              <div className="flex items-center gap-2">
                <button onClick={liberar} disabled={salvando}
                  className="flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1.5 rounded-lg disabled:opacity-50"
                  style={{ background: 'linear-gradient(135deg,#EAD49C,#CFAE68)', color: '#1A1508' }}>
                  {salvando ? <Loader2 className="w-3 h-3 animate-spin" /> : <ShieldCheck className="w-3 h-3" />}
                  Confirmar
                </button>
                <button onClick={() => setAlvo(null)} className="text-[11px] px-2 py-1.5" style={{ color: A.muted }}>Cancelar</button>
              </div>
            </div>
          )}

          {liberadas.length > 0 && (
            <div>
              <p className="text-[10px] uppercase tracking-wider font-semibold mb-1.5" style={{ color: A.muted }}>Liberados</p>
              <div className="space-y-1.5">
                {liberadas.map(l => (
                  <div key={l.id} className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: A.surface2 }}>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold truncate" style={{ color: A.text }}>{l.contrato_nome || 'Contrato'}</p>
                      <p className="text-[10px] truncate" style={{ color: A.muted }}>
                        {l.motivo} · {l.liberado_por_nome || l.liberado_por_email} · {fmtData(l.liberado_em)}
                      </p>
                    </div>
                    <button onClick={() => revogar(l)} disabled={salvando}
                      className="flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg flex-shrink-0 disabled:opacity-50"
                      style={{ background: 'rgba(255,255,255,0.05)', color: A.muted, border: `1px solid ${A.border}` }}>
                      <ShieldOff className="w-3 h-3" /> Revogar
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}