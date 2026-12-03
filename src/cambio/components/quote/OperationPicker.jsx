import { ArrowDownLeft, ArrowUpRight, FileCheck2 } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { OPERATIONS, operationById } from '@/cambio/lib/operations';
import { cn } from '@/lib/utils';

export default function OperationPicker({ form, update }) {
  const operation = operationById(form.operationId);

  return (
    <div className="space-y-4">
      <div>
        <Label className="mb-1.5 block text-xs text-muted-foreground">Tipo de operação</Label>
        <Select
          value={form.operationId}
          onValueChange={(value) => update({ operationId: value, nature: '' })}
        >
          <SelectTrigger className="h-11">
            <SelectValue placeholder="Selecione a operação" />
          </SelectTrigger>
          <SelectContent className="max-h-72">
            {OPERATIONS.map((op) => (
              <SelectItem key={op.id} value={op.id}>
                <span className="flex items-center gap-2">
                  {op.direction === 'buy' ? (
                    <ArrowUpRight className="h-3.5 w-3.5 text-warning" />
                  ) : (
                    <ArrowDownLeft className="h-3.5 w-3.5 text-positive" />
                  )}
                  {op.label}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="mt-1.5 text-[11px] text-muted-foreground">{operation.hint}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div
          className={cn(
            'rounded-xl border px-3 py-2.5',
            operation.direction === 'buy'
              ? 'border-warning/30 bg-warning/5'
              : 'border-positive/30 bg-positive/5'
          )}
        >
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Direção</p>
          <p className="mt-0.5 text-xs font-semibold">
            {operation.direction === 'buy' ? 'Cliente compra moeda estrangeira' : 'Cliente vende moeda estrangeira'}
          </p>
        </div>
        <div>
          <Label className="mb-1.5 block text-xs text-muted-foreground">Natureza do câmbio (BACEN)</Label>
          <Input
            value={form.nature || operation.nature}
            onChange={(e) => update({ nature: e.target.value })}
            className="h-11 num"
            maxLength={12}
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {operation.docs.map((doc) => (
          <span
            key={doc}
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface-muted px-2 py-1 text-[11px] text-muted-foreground"
          >
            <FileCheck2 className="h-3 w-3" />
            {doc}
          </span>
        ))}
      </div>
    </div>
  );
}