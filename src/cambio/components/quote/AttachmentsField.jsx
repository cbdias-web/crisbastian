import { useRef, useState } from 'react';
import { Paperclip, X, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

export default function AttachmentsField({ form, update }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const attachments = form.attachments || [];

  const handleFiles = async (files) => {
    if (!files?.length) return;
    setUploading(true);
    try {
      const uploaded = [];
      for (const file of Array.from(files)) {
        const result = await base44.integrations.Core.UploadPrivateFile({ file });
        if (result?.file_uri) uploaded.push({ name: file.name, uri: result.file_uri });
      }
      update({ attachments: [...attachments, ...uploaded] });
    } catch (error) {
      toast.error('Falha ao enviar o anexo');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
        accept=".pdf,.png,.jpg,.jpeg,.xlsx,.csv,.docx"
      />
      <Button
        type="button"
        variant="outline"
        className="h-10 w-full gap-2 border-dashed"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
      >
        {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
        {uploading ? 'Enviando anexos...' : 'Anexar invoice, contrato ou comprovante'}
      </Button>

      {attachments.length > 0 && (
        <ul className="space-y-1.5">
          {attachments.map((file, index) => (
            <li
              key={`${file.uri}-${index}`}
              className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface-muted px-2.5 py-1.5"
            >
              <span className="truncate text-[11px]">{file.name}</span>
              <button
                type="button"
                onClick={() => update({ attachments: attachments.filter((_, i) => i !== index) })}
                className="text-muted-foreground transition-colors hover:text-negative"
                aria-label="Remover anexo"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="text-[10px] text-muted-foreground">Arquivos armazenados de forma privada, vinculados à cotação.</p>
    </div>
  );
}