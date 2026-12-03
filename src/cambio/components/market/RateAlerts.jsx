import { useEffect, useState } from 'react';
import { Bell, BellRing, Plus, Trash2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { base44 } from '@/api/base44Client';
import { CURRENCIES, currencyByCode } from '@/cambio/lib/currencies';
import { toArray } from '@/cambio/lib/data';
import { num, dateTimeBR } from '@/cambio/lib/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';

export default function RateAlerts({ rates }) {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ currency_code: 'USD', condition: 'below', target_value: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    base44.entities.AlertaCambio.list({ sort: '-created_date', limit: 50 })
      .then((result) => setAlerts(toArray(result)))
      .catch(() => setAlerts([]))
      .finally(() => setLoading(false));
  }, []);

  const create = async () => {
    if (!form.target_value) {
      toast.error('Informe o valor do alerta');
      return;
    }
    setSaving(true);
    try {
      const user = await base44.auth.me().catch(() => null);
      const created = await base44.entities.AlertaCambio.create({
        currency_code: form.currency_code,
        condition: form.condition,
        target_value: Number(String(form.target_value).replace(',', '.')),
        user_email: user?.email || '',
        active: true,
      });
      setAlerts((prev) => [created, ...prev]);
      setForm((prev) => ({ ...prev, target_value: '' }));
      toast.success('Alerta criado');
    } catch (error) {
      toast.error('Não foi possível criar o alerta');
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (alert, active) => {
    try {
      const updated = await base44.entities.AlertaCambio.update(alert.id, { active });
      setAlerts((prev) => prev.map((item) => (item.id === alert.id ? updated : item)));
    } catch (error) {
      toast.error('Não foi possível atualizar o alerta');
    }
  };

  const remove = async (alert) => {
    try {
      await base44.entities.AlertaCambio.delete(alert.id);
      setAlerts((prev) => prev.filter((item) => item.id !== alert.id));
      toast.success('Alerta removido');
    } catch (error) {
      toast.error('Não foi possível remover o alerta');
    }
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <Select value={form.currency_code} onValueChange={(v) => setForm((f) => ({ ...f, currency_code: v }))}>
            <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
            <SelectContent className="max-h-72">
              {CURRENCIES.map((currency) => (
                <SelectItem key={currency.code} value={currency.code}>{currency.code}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={form.condition} onValueChange={(v) => setForm((f) => ({ ...f, condition: v }))}>
            <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="below">Abaixo de</SelectItem>
              <SelectItem value="above">Acima de</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex gap-2">
          <Input
            value={form.target_value}
            onChange={(e) => setForm((f) => ({ ...f, target_value: e.target.value }))}
            placeholder="Valor alvo (ex.: 5,3010)"
            inputMode="decimal"
            className="num h-10 flex-1"
          />
          <Button onClick={create} disabled={saving} className="h-10 shrink-0 gap-1.5">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Criar
          </Button>
        </div>
      </div>

      {loading ? (
        <p className="py-4 text-center text-xs text-muted-foreground">Carregando alertas…</p>
      ) : alerts.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border py-6 text-center text-xs text-muted-foreground">
          Nenhum alerta criado. Ex.: “USD abaixo de 5,30”.
        </p>
      ) : (
        <ul className="space-y-2">
          {alerts.map((alert) => {
            const currency = currencyByCode(alert.currency_code);
            const current = rates?.[alert.currency_code]?.bid;
            const hit =
              alert.condition === 'above'
                ? current >= Number(alert.target_value)
                : current <= Number(alert.target_value);
            return (
              <li key={alert.id} className="flex items-center gap-3 rounded-xl border border-border px-3 py-2.5">
                <span className="text-base">{currency.flag}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium">
                    {alert.currency_code} {alert.condition === 'above' ? 'acima de' : 'abaixo de'}{' '}
                    <span className="num">{num(alert.target_value, currency.decimals)}</span>
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    {alert.triggered_at
                      ? `Disparado em ${dateTimeBR(alert.triggered_at)} a ${num(alert.triggered_value, currency.decimals)}`
                      : `Atual ${num(current, currency.decimals)}`}
                  </p>
                </div>
                {hit && !alert.triggered_at && <BellRing className="h-3.5 w-3.5 text-warning" />}
                <Switch checked={!!alert.active} onCheckedChange={(checked) => toggle(alert, checked)} />
                <button
                  onClick={() => remove(alert)}
                  className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:text-negative"
                  aria-label="Remover alerta"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <p className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
        <Bell className="h-3 w-3" /> Alertas são verificados a cada 15 minutos e avisados por e-mail.
      </p>
    </div>
  );
}