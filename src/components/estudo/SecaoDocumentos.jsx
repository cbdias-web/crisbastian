import { useState } from 'react';
import { Upload, Loader2, CheckCircle2, Circle, Paperclip, Trash2 } from 'lucide-react';

const AURORA = {
  surface2: '#17223A',
  border: 'rgba(255,255,255,0.08)', borderActive: 'rgba(0,212,170,0.35)',
  accent: '#00D4AA', accentDim: 'rgba(0,212,170,0.12)',
  text: '#e6edf3', textMuted: 'rgba(230,237,243,0.55)',
  gold: '#fbbf24', danger: '#f87171',
};

// Área de anexos do formulário público do estudo: soltar vários arquivos (a IA identifica
// cada um) ou anexar direto no item do checklist. Usada também depois do envio, quando o
// link continua servindo para coletar documentos da implantação.
export default function SecaoDocumentos({ checklist = [], documentos = [], onUpload, onUploadAuto, onRemover, uploading, enviandoAuto }) {
  const [arrastandoTipo, setArrastandoTipo] = useState(null);
  const [arrastandoAuto, setArrastandoAuto] = useState(false);
  const [arrastandoArquivo, setArrastandoArquivo] = useState(false);

  return (
    <>
      <div
        onDragOver={e => { e.preventDefault(); setArrastandoAuto(true); }}
        onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setArrastandoAuto(false); }}
        onDrop={e => { e.preventDefault(); setArrastandoAuto(false); onUploadAuto(e.dataTransfer?.files); }}
        onClick={() => document.getElementById('estudo-docs-auto')?.click()}
        className="rounded-xl px-5 py-6 text-center cursor-pointer transition"
        style={{
          background: arrastandoAuto ? AURORA.accentDim : 'rgba(0,212,170,0.05)',
          border: `2px dashed ${arrastandoAuto ? AURORA.accent : AURORA.borderActive}`,
        }}>
        <input id="estudo-docs-auto" type="file" className="hidden" multiple disabled={enviandoAuto}
          accept=".pdf,.jpg,.jpeg,.png,.webp,.heic,.xls,.xlsx,.csv,.doc,.docx"
          onChange={e => { onUploadAuto(e.target.files); e.target.value = ''; }} />
        {enviandoAuto
          ? <Loader2 className="w-7 h-7 mx-auto mb-2 animate-spin" style={{ color: AURORA.accent }} />
          : <Upload className="w-7 h-7 mx-auto mb-2" style={{ color: AURORA.accent }} />}
        <p className="text-sm font-bold" style={{ color: AURORA.text }}>
          {enviandoAuto ? 'Enviando e identificando os arquivos…' : 'Arraste os documentos aqui'}
        </p>
        <p className="text-[11px] mt-1" style={{ color: AURORA.textMuted }}>
          Pode soltar vários de uma vez — a IA identifica o item de cada arquivo. Ou clique para escolher do computador ou celular.
        </p>
      </div>

      <div className="space-y-2"
        onDragOver={e => { e.preventDefault(); if (!uploading) setArrastandoArquivo(true); }}
        onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) { setArrastandoArquivo(false); setArrastandoTipo(null); } }}
        onDrop={() => { setArrastandoArquivo(false); setArrastandoTipo(null); }}>
        {checklist.map(d => {
          const enviados = documentos.filter(x => x.tipo === d.tipo);
          const ok = enviados.length > 0;
          const alvo = arrastandoTipo === d.tipo;
          const sugerido = alvo || (arrastandoArquivo && !ok);
          return (
            <div key={d.tipo} className="rounded-lg p-3 transition"
              onDragOver={e => { if (uploading) return; e.preventDefault(); setArrastandoTipo(d.tipo); }}
              onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setArrastandoTipo(null); }}
              onDrop={e => { e.preventDefault(); setArrastandoTipo(null); setArrastandoArquivo(false); if (!uploading) onUpload(d.tipo, e.dataTransfer?.files); }}
              style={{
                background: alvo ? AURORA.accentDim : AURORA.surface2,
                border: `1px ${sugerido ? 'dashed' : 'solid'} ${alvo ? AURORA.accent : sugerido ? AURORA.borderActive : (ok ? 'rgba(16,185,129,0.35)' : AURORA.border)}`,
              }}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2 min-w-0">
                  {ok ? <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" style={{ color: '#34d399' }} /> : <Circle className="w-4 h-4 mt-0.5 flex-shrink-0" style={{ color: AURORA.textMuted }} />}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold" style={{ color: AURORA.text }}>
                      {d.descricao}{d.obrigatorio && <span style={{ color: AURORA.danger }}> *</span>}
                    </p>
                    {d.recomendado && !d.obrigatorio && <span className="text-[10px] font-semibold" style={{ color: AURORA.gold }}>Recomendado</span>}
                  </div>
                </div>
                <label className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg cursor-pointer flex-shrink-0"
                  style={{ background: AURORA.accentDim, color: AURORA.accent, opacity: uploading ? 0.6 : 1 }}>
                  {uploading === d.tipo ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
                  {alvo ? 'Solte aqui' : ok && !d.multiplo ? 'Substituir' : 'Anexar'}
                  <input type="file" className="hidden" multiple={!!d.multiplo} disabled={!!uploading}
                    accept=".pdf,.jpg,.jpeg,.png,.webp,.heic,.xls,.xlsx,.csv,.doc,.docx"
                    onChange={e => { onUpload(d.tipo, e.target.files); e.target.value = ''; }} />
                </label>
              </div>
              {enviados.length > 0 && (
                <ul className="mt-2 space-y-1 pl-6">
                  {enviados.map(f => (
                    <li key={f.url} className="flex items-center justify-between gap-2 text-[11px]" style={{ color: AURORA.textMuted }}>
                      <a href={f.url} target="_blank" rel="noreferrer" className="flex items-center gap-1 truncate hover:underline">
                        <Paperclip className="w-3 h-3 flex-shrink-0" /> <span className="truncate">{f.nome_arquivo}</span>
                      </a>
                      {f.origem === 'equipe' ? (
                        <span className="text-[10px] flex-shrink-0" style={{ color: '#34d399' }}>enviado pela equipe</span>
                      ) : (
                        <button onClick={() => onRemover(f.url)} style={{ color: AURORA.danger }} title="Remover"><Trash2 className="w-3 h-3" /></button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}