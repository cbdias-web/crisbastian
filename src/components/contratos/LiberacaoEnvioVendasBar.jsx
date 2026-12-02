import { useState } from 'react';
import { ShieldCheck, ShieldOff, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { liberarEnvioSemPagamento, revogarLiberacao, MOTIVO_PADRAO_LIBERACAO } from '@/lib/liberacaoEnvioVendas';

const fmtData = (d) => (d ? new Date(d).toLocaleDateString('pt-BR') : '');

// Permite ao admin liberar o envio do contrato para Vendas sem o pagamento concluído
// (ex.: pagamento negociado para depois da implantação). A liberação fica registrada no contrato.
export default function LiberacaoEnvioVendasBar({ contrato, isAdmin, liberacao, onChange }) {
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState(MOTIVO_PADRAO_LIBERACAO);
  const [salvando, setSalvando] = useState(false);

  const liberar = async () => {
    setSalvando(true);
    try {
      const nova = await liberarEnvioSemPagamento({ contrato, motivo });
      onChange?.(nova);
      setAberto(false);
      toast.success('Envio liberado sem pagamento concluído.');
    } catch (e) {
      toast.error('Não foi possível liberar: ' + e.message);
    }
    setSalvando(false);
  };

  const revogar = async () => {
    setSalvando(true);
    try {
      await revogarLiberacao(liberacao);
      onChange?.(null);
      toast.success('Liberação revogada — o envio volta a exigir pagamento concluído.');
    } catch (e) {
      toast.error('Não foi possível revogar: ' + e.message);
    }
    setSalvando(false);
  };

  if (liberacao) {
    return (
      <div className="rounded-xl px-4 py-3 mb-3 flex items-start gap-2.5"
        style={{ background: 'rgba(251,191,36,0.10)', border: '1px solid rgba(251,191,36,0.35)' }}>
        <ShieldCheck className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: '#fbbf24' }} />
        <div className="flex-1 text-xs" style={{ color: '#fcd34d' }}>
          <p className="font-semibold">Envio para Vendas liberado sem pagamento concluído</p>
          <p className="mt-0.5" style={{ color: 'rgba(252,211,77,0.8)' }}>
            {liberacao.motivo}
            {liberacao.liberado_por_nome ? ` · liberado por ${liberacao.liberado_por_nome}` : ''}
            {liberacao.liberado_em ? ` em ${fmtData(liberacao.liberado_em)}` : ''}
          </p>
        </div>
        {isAdmin && (
          <button onClick={revogar} disabled={salvando}
            className="flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg disabled:opacity-50"
            style={{ background: 'rgba(251,191,36,0.15)', color: '#fbbf24', border: '1px solid rgba(251,191,36,0.35)' }}>
            {salvando ? <Loader2 className="w-3 h-3 animate-spin" /> : <ShieldOff className="w-3 h-3" />}
            Revogar
          </button>
        )}
      </div>
    );
  }

  if (!isAdmin) return null;

  return (
    <div className="rounded-xl px-4 py-2.5 mb-3"
      style={{ background: 'rgba(255,255,255,0.03)', border: '1px dashed rgba(251,191,36,0.35)' }}>
      {!aberto ? (
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px]" style={{ color: 'rgba(230,237,243,0.6)' }}>
            Cliente com pagamento negociado para depois da implantação? Libere o envio sem o pagamento concluído.
          </p>
          <button onClick={() => setAberto(true)}
            className="flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg flex-shrink-0"
            style={{ background: 'rgba(251,191,36,0.12)', color: '#fbbf24', border: '1px solid rgba(251,191,36,0.35)' }}>
            <ShieldCheck className="w-3 h-3" /> Liberar envio
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-[11px] font-semibold" style={{ color: '#fbbf24' }}>Liberar envio sem pagamento concluído</p>
          <input value={motivo} onChange={e => setMotivo(e.target.value)} placeholder={MOTIVO_PADRAO_LIBERACAO}
            className="w-full px-3 py-2 text-xs rounded-lg focus:outline-none"
            style={{ background: '#17223A', border: '1px solid rgba(251,191,36,0.3)', color: '#e6edf3' }} />
          <div className="flex items-center gap-2">
            <button onClick={liberar} disabled={salvando}
              className="flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1.5 rounded-lg disabled:opacity-50"
              style={{ background: 'linear-gradient(135deg,#EAD49C,#CFAE68)', color: '#1A1508' }}>
              {salvando ? <Loader2 className="w-3 h-3 animate-spin" /> : <ShieldCheck className="w-3 h-3" />}
              Confirmar liberação
            </button>
            <button onClick={() => setAberto(false)} className="text-[11px] px-2 py-1.5" style={{ color: 'rgba(230,237,243,0.6)' }}>
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}