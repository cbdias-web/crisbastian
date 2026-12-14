import { useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { CheckCircle2, Loader2, Paperclip, Trash2, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { todayBrasilia } from '@/lib/dateUtils';

const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const EXT_OK = /\.(pdf|png|jpe?g)$/i;

// Divide a parcela em duas: a parte paga agora (baixada na hora) e o saldo no vencimento final.
export default function DividirParcelaForm({ parcela, contrato, onDone, onCancel }) {
  const total = Number(parcela.valor_parcela) || 0;
  const [form, setForm] = useState({
    valor: '',
    data: todayBrasilia(),
    vencimento: parcela.data_vencimento || todayBrasilia(),
  });
  const [comprovantes, setComprovantes] = useState([]);
  const [enviandoAnexo, setEnviandoAnexo] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const inputRef = useRef(null);

  const pago = Number(form.valor) || 0;
  const saldo = Math.max(0, Math.round((total - pago) * 100) / 100);
  const inpBox = { background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.12)', color: '#e6edf3' };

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

  const dividir = async () => {
    if (!(pago > 0) || pago >= total) { toast.error('O valor pago agora deve ser maior que zero e menor que o valor da parcela.'); return; }
    if (!form.data || !form.vencimento) { toast.error('Informe a data do pagamento e o vencimento do saldo.'); return; }
    setSalvando(true);
    try {
      const r = await base44.functions.invoke('dividirParcelaVenda', {
        parcela_id: parcela.id,
        valor_pago: pago,
        data_pagamento: form.data,
        data_vencimento_saldo: form.vencimento,
        contrato_id: contrato?.id,
        comprovantes,
      });
      const d = r?.data || r;
      if (d?.error) throw new Error(d.error);
      toast.success(`Parcela dividida: ${brl(pago)} recebido agora e ${brl(saldo)} pendente para o vencimento.`);
      onDone?.();
    } catch (e) {
      toast.error('Erro ao dividir a parcela: ' + (e?.response?.data?.error || e.message));
    }
    setSalvando(false);
  };

  return (
    <div className="px-3 pb-3 space-y-2" style={{ borderTop: '1px solid rgba(0,212,170,0.12)', paddingTop: 10 }}>
      <p className="text-[11px]" style={{ color: 'rgba(230,237,243,0.55)' }}>
        Pagamento parcial: a parte recebida agora é baixada na hora e o saldo fica pendente no vencimento informado.
      </p>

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
            Comprovante do valor recebido (clique ou arraste) · PDF, PNG ou JPG
          </span>
        </div>
      )}

      <div className="flex items-end gap-2 flex-wrap">
        <div>
          <label className="text-[10px] block mb-1" style={{ color: 'rgba(230,237,243,0.5)' }}>Valor pago agora</label>
          <input type="number" step="0.01" min="0" max={total} value={form.valor}
            onChange={e => setForm(f => ({ ...f, valor: e.target.value }))}
            placeholder="0,00" className="px-2 py-1.5 text-xs rounded-lg focus:outline-none w-32 text-right" style={inpBox} />
        </div>
        <div>
          <label className="text-[10px] block mb-1" style={{ color: 'rgba(230,237,243,0.5)' }}>Data do pagamento</label>
          <input type="date" value={form.data} onChange={e => setForm(f => ({ ...f, data: e.target.value }))}
            className="px-2 py-1.5 text-xs rounded-lg focus:outline-none" style={inpBox} />
        </div>
        <div>
          <label className="text-[10px] block mb-1" style={{ color: 'rgba(230,237,243,0.5)' }}>Vencimento do saldo</label>
          <input type="date" value={form.vencimento} onChange={e => setForm(f => ({ ...f, vencimento: e.target.value }))}
            className="px-2 py-1.5 text-xs rounded-lg focus:outline-none" style={inpBox} />
        </div>
        <div className="text-[11px] px-2 py-1.5 rounded-lg" style={{ background: 'rgba(251,191,36,0.1)', color: '#fbbf24', border: '1px solid rgba(251,191,36,0.25)' }}>
          Saldo: <strong>{brl(saldo)}</strong>
        </div>
        <button onClick={dividir} disabled={salvando}
          className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold disabled:opacity-50"
          style={{ background: '#00D4AA', color: '#0B111C' }}>
          {salvando ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3" />} Dividir parcela
        </button>
        <button onClick={onCancel} disabled={salvando}
          className="p-1.5 rounded-lg" style={{ color: 'rgba(230,237,243,0.5)' }}><X className="w-3.5 h-3.5" /></button>
      </div>
    </div>
  );
}