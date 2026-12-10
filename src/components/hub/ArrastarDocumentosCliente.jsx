import { useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';
import { Upload, Loader2, FileText, X, ExternalLink } from 'lucide-react';

// Documentos do cliente na abertura da operação: arrasta (ou clica), o arquivo sobe para o armazenamento
// privado, a IA lê os dados e completa o cadastro. O documento fica em Cliente.documentos e acompanha
// todas as rotinas do cliente — não precisa ser anexado de novo.

export const TIPOS_DOC = {
  RG: 'RG / CNH',
  CPF: 'CPF',
  CONTRATO_SOCIAL: 'Contrato social / estatuto',
  CARTAO_CNPJ: 'Cartão CNPJ',
  COMPROVANTE_ENDERECO: 'Comprovante de endereço',
  OUTRO: 'Documento',
};

export default function ArrastarDocumentosCliente({ acc = '#C9A962', tipoPessoa, documentos = [], onChange, onDados }) {
  const [enviando, setEnviando] = useState(0);
  const [sobre, setSobre] = useState(false);

  const enviar = async (lista) => {
    const arquivos = Array.from(lista || []);
    if (!arquivos.length) return;
    const novos = [];
    setEnviando(arquivos.length);
    for (const arq of arquivos) {
      try {
        const up = await base44.integrations.Core.UploadPrivateFile({ file: arq });
        const file_uri = up?.file_uri || up?.data?.file_uri;
        if (!file_uri) throw new Error('não foi possível enviar o arquivo');
        let tipo = 'OUTRO';
        try {
          const r = await base44.functions.invoke('extrairDocumentoCliente', { file_uri, tipo_pessoa: tipoPessoa });
          const out = r?.data || {};
          if (out.error) throw new Error(out.error);
          if (TIPOS_DOC[out.tipo_documento]) tipo = out.tipo_documento;
          const dados = out.dados || {};
          if (Object.keys(dados).length) onDados?.(dados);
          toast.success(`${arq.name}: dados lidos e documento anexado ao cliente.`);
        } catch (e) {
          toast.warning(`${arq.name} anexado, mas não consegui ler os dados: ${e.message || 'documento não reconhecido'}.`);
        }
        novos.push({ tipo, descricao: TIPOS_DOC[tipo], nome: arq.name, url: file_uri, enviado_em: new Date().toISOString() });
      } catch (e) {
        toast.error(`${arq.name}: ${e.message || 'falha no envio do arquivo'}`);
      } finally {
        setEnviando(n => Math.max(0, n - 1));
      }
    }
    if (novos.length) onChange([...(documentos || []), ...novos]);
  };

  const abrir = async (doc) => {
    try {
      const r = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: doc.url, expires_in: 600 });
      const url = r?.signed_url || r?.data?.signed_url;
      if (!url) throw new Error();
      window.open(url, '_blank', 'noopener');
    } catch { toast.error('Não foi possível abrir o documento.'); }
  };

  return (
    <div className="flex flex-col gap-2">
      <label
        onDragOver={e => { e.preventDefault(); e.stopPropagation(); setSobre(true); }}
        onDragLeave={() => setSobre(false)}
        onDrop={e => { e.preventDefault(); e.stopPropagation(); setSobre(false); enviar(e.dataTransfer.files); }}
        style={{
          display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', borderRadius: 14, cursor: 'pointer',
          border: `1.5px dashed ${sobre ? acc : 'rgba(255,255,255,0.18)'}`,
          background: sobre ? acc + '18' : 'rgba(255,255,255,0.03)',
          transition: 'border-color .18s ease, background .18s ease',
        }}>
        <input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp" className="sr-only"
          onChange={e => { enviar(e.target.files); e.target.value = ''; }} />
        <span style={{ width: 34, height: 34, flex: 'none', borderRadius: 17, display: 'flex', alignItems: 'center', justifyContent: 'center', background: acc + '22', border: `1px solid ${acc}66` }}>
          {enviando > 0 ? <Loader2 className="w-4 h-4 animate-spin" style={{ color: acc }} /> : <Upload className="w-4 h-4" style={{ color: acc }} />}
        </span>
        <span className="flex-1 min-w-0">
          <span style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#F4EFE3' }}>
            {enviando > 0 ? `Lendo ${enviando} documento(s)…` : 'Arraste os documentos do cliente aqui (ou clique para escolher)'}
          </span>
          <span style={{ display: 'block', fontSize: 11.5, color: '#8E97A8' }}>
            {tipoPessoa === 'PF'
              ? 'RG/CNH e comprovante de endereço — os dados completam o cadastro sozinhos.'
              : 'Contrato social, cartão CNPJ, RG/CNH do responsável e comprovante de endereço — os dados e o representante legal completam o cadastro sozinhos.'}
          </span>
        </span>
      </label>

      {documentos.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {documentos.map((doc, i) => (
            <div key={doc.url || i} className="flex items-center gap-2" style={{ padding: '7px 10px', borderRadius: 10, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)' }}>
              <FileText className="w-3.5 h-3.5 flex-none" style={{ color: acc }} />
              <span className="flex-1 min-w-0 truncate" style={{ fontSize: 12, color: '#DCE2EA' }}>
                {doc.descricao || TIPOS_DOC[doc.tipo] || 'Documento'} · <span style={{ color: '#8E97A8' }}>{doc.nome}</span>
              </span>
              <button type="button" onClick={() => abrir(doc)} title="Abrir documento" aria-label="Abrir documento"
                className="vx-btn vx-btn-ghost vx-icon-btn" style={{ height: 26, width: 26 }}><ExternalLink className="w-3 h-3" /></button>
              <button type="button" onClick={() => onChange(documentos.filter((_, j) => j !== i))} title="Remover documento" aria-label="Remover documento"
                className="vx-btn vx-btn-ghost vx-icon-btn" style={{ height: 26, width: 26 }}><X className="w-3 h-3" /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}