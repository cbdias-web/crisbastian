import { ArrowRightLeft } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CURRENCIES } from '@/cambio/lib/currencies';
import { brl, num } from '@/cambio/lib/format';
import { cn } from '@/lib/utils';

export default function AmountField({ form, update, rate, decimals, currencies = CURRENCIES }) {
  const isForeign = form.amountSide === 'me';

  const switchSide = () => {
    update({ amountSide: isForeign ? 'brl' : 'me' });
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[210px_1fr]">
        <div>
          <Label className="mb-1.5 block text-xs text-muted-foreground">Moeda</Label>
          <Select
            value={form.currencyCode}
            onValueChange={(code) => {
              const currency = currencies.find((c) => c.code === code);
              update({
                currencyCode: code,
                amountSide: 'me',
                spreadValue: currency?.spread_default ?? form.spreadValue,
              });
            }}
          >
            <SelectTrigger className="h-11">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              {currencies.filter((c) => c.active !== false).map((currency) => (
                <SelectItem key={currency.code} value={currency.code}>
                  <span className="flex items-center gap-2">
                    <span>{currency.flag}</span>
                    <span className="font-semibold">{currency.code}</span>
                    <span className="text-xs text-muted-foreground">{currency.name}</span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <Label className="text-xs text-muted-foreground">
              {isForeign ? 'Valor em moeda estrangeira' : 'Valor em reais'}
            </Label>
            <button
              type="button"
              onClick={switchSide}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-brand transition-colors hover:bg-brand/10"
            >
              <ArrowRightLeft className="h-3 w-3" />
              {isForeign ? 'digitar em R$' : 'digitar em moeda'}
            </button>
          </div>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground">
              {isForeign ? form.currencyCode : 'R$'}
            </span>
            <Input
              value={form.amount}
              onChange={(e) => update({ amount: e.target.value })}
              inputMode="decimal"
              className={cn('num h-11 pl-14 text-right text-lg font-semibold tracking-tight')}
              placeholder="0,00"
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
        <span>
          Compra <span className="num font-semibold text-foreground">{num(rate?.bid, decimals)}</span>
        </span>
        <span>
          Venda <span className="num font-semibold text-foreground">{num(rate?.ask, decimals)}</span>
        </span>
        <span>
          Mínima <span className="num">{num(rate?.low, decimals)}</span>
        </span>
        <span>
          Máxima <span className="num">{num(rate?.high, decimals)}</span>
        </span>
        <span className="ml-auto text-muted-foreground">{brl(rate?.ask || 0, 4)} / unidade</span>
      </div>
    </div>
  );
}