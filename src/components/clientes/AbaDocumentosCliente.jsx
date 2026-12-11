import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { FileText, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { format, parseISO } from 'date-fns';

// Documentos anexados ao cadastro do cliente (identificação, contrato social, comprovantes...)
export default function AbaDocumentosCliente({ cliente }) {
  const documentos = cliente?.documentos || [];
  const [abrindo, setAbrindo] = useState(null);

  const abrir = async (doc) => {
    try {
      setAbrindo(doc.url);
      let url = doc.url;
      // Arquivos guardados de forma privada precisam de link assinado na hora de abrir
      if (!/^https?:\/\//.test(String(url))) {
        const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: url });
        url = signed_url;
      }
      window.open(url, '_blank');
    } catch (e) {
      toast.error('Não foi possível abrir o documento.');
    } finally {
      setAbrindo(null);
    }
  };

  return (
    <div className="p-5 space-y-3">
      <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
        Documentos ({documentos.length})
      </p>
      {documentos.length === 0 ? (
        <p className="text-xs text-gray-400 italic">
          Nenhum documento anexado a este cliente ainda. Os documentos enviados no cadastro e nos formulários aparecem aqui.
        </p>
      ) : (
        <div className="space-y-2">
          {documentos.map((doc, i) => (
            <div key={`${doc.url}-${i}`} className="flex items-center gap-3 p-3 rounded-xl border border-gray-200 bg-gray-50/50">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 bg-blue-50 border border-blue-100">
                <FileText className="w-4 h-4 text-blue-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-gray-800 truncate">{doc.nome || doc.descricao || 'Documento'}</p>
                <p className="text-[10px] text-gray-500">
                  {doc.descricao || doc.tipo || 'Documento'}
                  {doc.enviado_em ? ` · ${format(parseISO(doc.enviado_em), 'dd/MM/yyyy')}` : ''}
                </p>
              </div>
              <button
                onClick={() => abrir(doc)}
                disabled={!doc.url || abrindo === doc.url}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-blue-700 bg-blue-50 border border-blue-100 hover:bg-blue-100 transition disabled:opacity-50"
              >
                <ExternalLink className="w-3 h-3" />
                {abrindo === doc.url ? 'Abrindo...' : 'Abrir'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}