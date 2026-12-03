import { AlertTriangle } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { pct } from '@/cambio/lib/format';

export default function PricingFields({ form, update, settings, currency, spreadOutOfRange }) {
  const isPercent = form.spreadType === 'percent';
  const feeCurrency = form.feeCurrency || 'BRL';

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label className="mb-1.5 block text-xs text-muted-foreground">Tipo de spread</Label>
          <div className="flex rounded-xl border border-border p-1">
            {[
              { id: 'percent', label: '% sobre a taxa' },
              { id: 'nominal', label: 'R$ por unidade' },
            ].map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => update({ spreadType: option.id, spreadValue: 0 })}
                className={cn(
                  'flex-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-all',
                  form.spreadType === option.id
                    ? 'bg-brand text-brand-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <Label className="mb-1.5 block text-xs text-muted-foreground">
            Spread {isPercent ? '(%)' : '(R$ por unidade)'}
          </Label>
          <div className="relative">
            <Input
              value={form.spreadValue}
              onChange={(e) => update({ spreadValue: e.target.value })}
              inputMode="decimal"
              className="num h-11 pr-10 text-right font-semibold"
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
              {isPercent ? '%' : 'R$'}
            </span>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <Label className="text-xs text-muted-foreground">Tarifa fixa</Label>
            <div className="flex rounded-lg border border-border p-0.5">
              {['BRL', currency.code].map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => update({ feeCurrency: code })}
                  className={cn(
                    'rounded-md px-1.5 py-0.5 text-[10px] font-semibold transition-all',
                    feeCurrency === code
                      ? 'bg-brand text-brand-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>
          <Input
            value={form.fee}
            onChange={(e) => update({ fee: e.target.value })}
            inputMode="decimal"
            className="num h-11 text-right"
            placeholder="0,00"
          />
          {feeCurrency !== 'BRL' && (
            <p className="mt-1 text-[10px] text-muted-foreground">
              Tarifa em {feeCurrency}, convertida pela taxa do cliente nos totais.
            </p>
          )}
        </div>
        <div className="flex items-end">
          <div className="w-full rounded-xl border border-border bg-surface-muted px-3 py-2">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Limite da mesa</p>
            <p className="num text-xs font-semibold">
              {pct(settings?.spread_min_pct ?? 0, 2)} – {pct(settings?.spread_max_pct ?? 0, 2)}
            </p>
          </div>
        </div>
      </div>

      {spreadOutOfRange && (
        <div className="flex items-start gap-2 rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 text-[11px] text-warning">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            Spread fora do limite configurado. Será necessário registrar justificativa no campo de observações
            para emitir.
          </span>
        </div>
      )}
    </div>
  );
}