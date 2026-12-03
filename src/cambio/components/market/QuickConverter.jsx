import { useState } from 'react';
import { ArrowRightLeft } from 'lucide-react';
import { CURRENCIES } from '@/cambio/lib/currencies';
import { brl, num, parseAmount } from '@/cambio/lib/format';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export default function QuickConverter({ rates }) {
  const [amount, setAmount] = useState('1000');
  const [from, setFrom] = useState('USD');
  const [to, setTo] = useState('BRL');

  const value = parseAmount(amount);
  const priceOf = (code) => {
    if (code === 'BRL') return 1;
    const rate = rates?.[code];
    if (!rate) return null;
    return Number(rate.bid) || null;
  };

  const fromPrice = priceOf(from);
  const toPrice = priceOf(to);
  const converted =
    fromPrice && toPrice ? (value * fromPrice) / toPrice : null;

  const options = [{ code: 'BRL', name: 'Real brasileiro', flag: '🇧🇷', decimals: 2 }, ...CURRENCIES];

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">De</span>
          </div>
          <Select value={from} onValueChange={setFrom}>
            <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
            <SelectContent className="max-h-72">
              {options.map((currency) => (
                <SelectItem key={currency.code} value={currency.code}>{currency.flag} {currency.code}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="hidden pb-2.5 text-muted-foreground sm:block">
          <ArrowRightLeft className="h-4 w-4" />
        </div>
        <div>
          <span className="mb-1 block text-[10px] uppercase tracking-wider text-muted-foreground">Para</span>
          <Select value={to} onValueChange={setTo}>
            <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
            <SelectContent className="max-h-72">
              {options.map((currency) => (
                <SelectItem key={currency.code} value={currency.code}>{currency.flag} {currency.code}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <Input
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          inputMode="decimal"
          className="num h-11 text-right text-base font-semibold"
        />
        <div className="flex h-11 items-center justify-end rounded-xl border border-brand/30 bg-brand/[0.07] px-3">
          <span className="num text-base font-bold text-foreground">
            {converted === null
              ? '—'
              : to === 'BRL'
                ? brl(converted)
                : `${to} ${num(converted, options.find((c) => c.code === to)?.decimals ?? 2)}`}
          </span>
        </div>
      </div>
      <p className="text-[10px] text-muted-foreground">
        Conversão pela taxa de compra do mercado, sem spread comercial.
      </p>
    </div>
  );
}