import { Info } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { FAVORED_COUNTRIES } from '@/cambio/lib/currencies';

export default function TaxFields({ form, update, taxDisclaimer }) {
  const onCountry = (value) => {
    update({
      country: value,
      favored: FAVORED_COUNTRIES.some((c) => c.toLowerCase() === value.trim().toLowerCase()),
    });
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label className="mb-1.5 block text-xs text-muted-foreground">País do beneficiário</Label>
          <Input
            value={form.country}
            onChange={(e) => onCountry(e.target.value)}
            placeholder="Ex.: Estados Unidos"
            className="h-11"
            list="favored-countries"
          />
          <datalist id="favored-countries">
            {FAVORED_COUNTRIES.map((country) => (
              <option key={country} value={country} />
            ))}
          </datalist>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2">
            <div>
              <p className="text-xs font-medium">País de tributação favorecida</p>
              <p className="text-[10px] text-muted-foreground">Aplica IRRF majorado</p>
            </div>
            <Switch
              checked={form.favored}
              onCheckedChange={(checked) => update({ favored: checked })}
            />
          </div>
          <div className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2">
            <div>
              <p className="text-xs font-medium">Gross-up de IRRF</p>
              <p className="text-[10px] text-muted-foreground">Fonte pagadora assume o imposto</p>
            </div>
            <Switch
              checked={form.grossUp}
              onCheckedChange={(checked) => update({ grossUp: checked })}
            />
          </div>
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-border bg-surface-muted px-3 py-2 text-[11px] text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
        <span>{taxDisclaimer}</span>
      </div>
    </div>
  );
}