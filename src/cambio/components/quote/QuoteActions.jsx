import { Save, Lock, Copy, Mail, Repeat2, Loader2, FileDown } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function QuoteActions({
  onSave,
  onEmit,
  onDuplicate,
  onEmail,
  onCopy,
  onPdf,
  saving,
  canEmit,
}) {
  return (
    <div className="space-y-2">
      <Button
        onClick={onEmit}
        disabled={saving || !canEmit}
        className="h-12 w-full gap-2 rounded-xl text-sm font-semibold shadow-lg shadow-brand/20 transition-transform active:scale-[0.99]"
      >
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
        Travar e emitir cotação
      </Button>

      <Button variant="outline" onClick={onPdf} disabled={saving || !canEmit} className="h-10 w-full gap-2">
        <FileDown className="h-4 w-4" /> Abrir PDF da cotação
      </Button>

      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={onSave} disabled={saving} className="h-10 gap-2">
          <Save className="h-4 w-4" /> Rascunho
        </Button>
        <Button variant="outline" onClick={onCopy} className="h-10 gap-2">
          <Copy className="h-4 w-4" /> WhatsApp
        </Button>
        <Button variant="outline" onClick={onEmail} disabled={saving} className="h-10 gap-2">
          <Mail className="h-4 w-4" /> E-mail
        </Button>
        <Button variant="outline" onClick={onDuplicate} className="h-10 gap-2">
          <Repeat2 className="h-4 w-4" /> Duplicar
        </Button>
      </div>
      <p className="text-center text-[10px] text-muted-foreground">
        A cotação emitida gera PDF com identidade Villela Exchange.
      </p>
    </div>
  );
}