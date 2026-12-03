import { useEffect, useState } from 'react';
import { Save, Upload, ShieldAlert, Loader2, Building2, Percent, Landmark, Image as ImageIcon, Coins } from 'lucide-react';
import { toast } from 'sonner';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { useSettings } from '@/cambio/hooks/useSettings';
import { toArray } from '@/cambio/lib/data';
import { OPERATIONS } from '@/cambio/lib/operations';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import SectionCard from '@/cambio/components/quote/SectionCard';
import { num } from '@/cambio/lib/format';
import { cn } from '@/lib/utils';

export default function SettingsPage() {
  const { user } = useAuth();
  const isAdmin = (user?.role === 'admin' || user?.permissao_admin === true);
  const { settings, recordId, setSettings } = useSettings();
  const [draft, setDraft] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [currencies, setCurrencies] = useState([]);
  const [rules, setRules] = useState([]);

  useEffect(() => setDraft(settings), [settings]);

  useEffect(() => {
    base44.entities.MoedaCambio.list({ limit: 100 })
      .then((result) => setCurrencies(toArray(result)))
      .catch(() => setCurrencies([]));
    base44.entities.RegraCambio.list({ limit: 300 })
      .then((result) => setRules(toArray(result)))
      .catch(() => setRules([]));
  }, []);

  const update = (patch) => setDraft((prev) => ({ ...prev, ...patch }));

  const uploadLogo = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });
      update({ logo_url: file_url });
      localStorage.setItem('ve-logo', file_url);
      toast.success('Logo carregado');
    } catch (error) {
      toast.error('Não foi possível enviar o logo');
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    if (!isAdmin) {
      toast.error('Apenas administradores podem alterar as configurações');
      return;
    }
    setSaving(true);
    try {
      const payload = { ...draft };
      delete payload.id;
      delete payload.created_date;
      delete payload.updated_date;
      delete payload.created_by_id;
      const saved = recordId
        ? await base44.entities.ConfigCambio.update(recordId, payload)
        : await base44.entities.ConfigCambio.create(payload);
      setSettings({ ...draft, ...saved });
      if (draft.logo_url) localStorage.setItem('ve-logo', draft.logo_url);
      toast.success('Configurações salvas');
    } catch (error) {
      toast.error('Não foi possível salvar as configurações');
    } finally {
      setSaving(false);
    }
  };

  const updateCurrency = async (currency, patch) => {
    try {
      const saved = await base44.entities.MoedaCambio.update(currency.id, patch);
      setCurrencies((prev) => prev.map((item) => (item.id === currency.id ? saved : item)));
      toast.success('Moeda atualizada');
    } catch (error) {
      toast.error('Não foi possível atualizar a moeda');
    }
  };

  const updateRule = async (rule, patch) => {
    try {
      const saved = await base44.entities.RegraCambio.update(rule.id, patch);
      setRules((prev) => prev.map((item) => (item.id === rule.id ? saved : item)));
      toast.success('Regra fiscal atualizada');
    } catch (error) {
      toast.error('Não foi possível atualizar a regra');
    }
  };

  const operationSpread = (operationId) => {
    const found = (draft.operation_spread_defaults || []).find((item) => item.operation_id === operationId);
    return found?.spread_pct ?? '';
  };

  const setOperationSpread = (operationId, value) => {
    const list = [...(draft.operation_spread_defaults || [])].filter((item) => item.operation_id !== operationId);
    if (value !== '') list.push({ operation_id: operationId, spread_pct: Number(String(value).replace(',', '.')) });
    update({ operation_spread_defaults: list });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Administração</p>
          <h1 className="mt-1 font-heading text-2xl font-bold tracking-tight sm:text-3xl">Configurações</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {isAdmin ? 'Identidade, precificação e motor fiscal' : 'Somente leitura — edição restrita a administradores'}
          </p>
        </div>
        {isAdmin && (
          <Button onClick={save} disabled={saving} className="h-9 gap-2">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Salvar alterações
          </Button>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Identidade da empresa" icon={Building2} subtitle="Usada no app, no PDF e nos e-mails">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl border border-border bg-surface-muted">
                {draft.logo_url ? (
                  <img src={draft.logo_url} alt="Logo" className="h-full w-full object-contain" />
                ) : (
                  <ImageIcon className="h-5 w-5 text-muted-foreground" />
                )}
              </div>
              <div>
                <input
                  id="logo-upload"
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml"
                  className="hidden"
                  onChange={(e) => uploadLogo(e.target.files?.[0])}
                />
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  disabled={!isAdmin || uploading}
                  onClick={() => document.getElementById('logo-upload')?.click()}
                >
                  {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                  Enviar logo
                </Button>
                <p className="mt-1 text-[10px] text-muted-foreground">PNG ou JPG · armazenado publicamente</p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label className="mb-1.5 block text-xs text-muted-foreground">Nome fantasia</Label>
                <Input value={draft.company_name || ''} disabled={!isAdmin} onChange={(e) => update({ company_name: e.target.value })} className="h-10" />
              </div>
              <div>
                <Label className="mb-1.5 block text-xs text-muted-foreground">Razão social</Label>
                <Input value={draft.legal_name || ''} disabled={!isAdmin} onChange={(e) => update({ legal_name: e.target.value })} className="h-10" />
              </div>
              <div>
                <Label className="mb-1.5 block text-xs text-muted-foreground">CNPJ</Label>
                <Input value={draft.cnpj || ''} disabled={!isAdmin} onChange={(e) => update({ cnpj: e.target.value })} className="num h-10" />
              </div>
              <div>
                <Label className="mb-1.5 block text-xs text-muted-foreground">Telefone</Label>
                <Input value={draft.phone || ''} disabled={!isAdmin} onChange={(e) => update({ phone: e.target.value })} className="num h-10" />
              </div>
            </div>
            <div>
              <Label className="mb-1.5 block text-xs text-muted-foreground">Endereço</Label>
              <Input value={draft.address || ''} disabled={!isAdmin} onChange={(e) => update({ address: e.target.value })} className="h-10" />
            </div>
            <div>
              <Label className="mb-1.5 block text-xs text-muted-foreground">Site</Label>
              <Input value={draft.site || ''} disabled={!isAdmin} onChange={(e) => update({ site: e.target.value })} className="h-10" />
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Precificação e limites" icon={Percent} subtitle="Spread, tarifa e validade da cotação">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label className="mb-1.5 block text-xs text-muted-foreground">Validade padrão (min)</Label>
              <Input
                value={draft.validity_minutes ?? 10}
                disabled={!isAdmin}
                inputMode="numeric"
                onChange={(e) => update({ validity_minutes: Number(e.target.value.replace(',', '.')) || 0 })}
                className="num h-10"
              />
            </div>
            <div>
              <Label className="mb-1.5 block text-xs text-muted-foreground">Tarifa padrão (R$)</Label>
              <Input
                value={draft.default_fee ?? 0}
                disabled={!isAdmin}
                inputMode="decimal"
                onChange={(e) => update({ default_fee: Number(e.target.value.replace(',', '.')) || 0 })}
                className="num h-10"
              />
            </div>
            <div>
              <Label className="mb-1.5 block text-xs text-muted-foreground">Spread mínimo (%)</Label>
              <Input
                value={draft.spread_min_pct ?? 0}
                disabled={!isAdmin}
                inputMode="decimal"
                onChange={(e) => update({ spread_min_pct: Number(e.target.value.replace(',', '.')) || 0 })}
                className="num h-10"
              />
            </div>
            <div>
              <Label className="mb-1.5 block text-xs text-muted-foreground">Spread máximo (%)</Label>
              <Input
                value={draft.spread_max_pct ?? 0}
                disabled={!isAdmin}
                inputMode="decimal"
                onChange={(e) => update({ spread_max_pct: Number(e.target.value.replace(',', '.')) || 0 })}
                className="num h-10"
              />
            </div>
          </div>

          <div className="mt-4">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Spread padrão por operação (%)
            </p>
            <div className="grid max-h-[190px] gap-1.5 overflow-y-auto pr-1 scrollbar-thin sm:grid-cols-2">
              {OPERATIONS.map((operation) => (
                <div key={operation.id} className="flex items-center gap-2 rounded-lg border border-border px-2 py-1.5">
                  <span className="min-w-0 flex-1 truncate text-[10px]" title={operation.label}>{operation.label}</span>
                  <Input
                    value={operationSpread(operation.id)}
                    disabled={!isAdmin}
                    inputMode="decimal"
                    placeholder="—"
                    onChange={(e) => setOperationSpread(operation.id, e.target.value)}
                    className="num h-7 w-16 text-right text-[11px]"
                  />
                </div>
              ))}
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Moedas" icon={Coins} subtitle="Spread padrão e casas decimais por moeda">
          {currencies.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">Nenhuma moeda cadastrada.</p>
          ) : (
            <div className="max-h-[300px] space-y-1 overflow-y-auto pr-1 scrollbar-thin">
              {currencies.map((currency) => (
                <div key={currency.id} className="flex items-center gap-2 rounded-lg border border-border px-2 py-1.5">
                  <span className="text-sm">{currency.flag || '🌐'}</span>
                  <span className="w-10 text-[11px] font-semibold">{currency.code}</span>
                  <span className="min-w-0 flex-1 truncate text-[10px] text-muted-foreground">{currency.name}</span>
                  <Input
                    value={currency.spread_default ?? ''}
                    disabled={!isAdmin}
                    inputMode="decimal"
                    onChange={(e) =>
                      setCurrencies((prev) =>
                        prev.map((item) =>
                          item.id === currency.id ? { ...item, spread_default: e.target.value } : item
                        )
                      )
                    }
                    onBlur={(e) =>
                      updateCurrency(currency, { spread_default: Number(String(e.target.value).replace(',', '.')) || 0 })
                    }
                    className="num h-7 w-16 text-right text-[11px]"
                  />
                  <Switch
                    checked={currency.active !== false}
                    disabled={!isAdmin}
                    onCheckedChange={(checked) => {
                      setCurrencies((prev) =>
                        prev.map((item) => (item.id === currency.id ? { ...item, active: checked } : item))
                      );
                      updateCurrency(currency, { active: checked });
                    }}
                  />
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard title="Avisos e disclaimer" subtitle="Textos exibidos na cotação e no PDF">
          <div className="space-y-3">
            <div>
              <Label className="mb-1.5 block text-xs text-muted-foreground">Disclaimer da cotação</Label>
              <Textarea
                value={draft.disclaimer || ''}
                disabled={!isAdmin}
                onChange={(e) => update({ disclaimer: e.target.value })}
                className="min-h-[90px] text-xs"
              />
            </div>
            <div>
              <Label className="mb-1.5 block text-xs text-muted-foreground">Aviso tributário</Label>
              <Textarea
                value={draft.tax_disclaimer || ''}
                disabled={!isAdmin}
                onChange={(e) => update({ tax_disclaimer: e.target.value })}
                className="min-h-[70px] text-xs"
              />
            </div>
          </div>
        </SectionCard>
      </div>

      <SectionCard
        title="Motor fiscal — TaxRule"
        icon={Landmark}
        subtitle={isAdmin ? 'Alterações valem para novas cotações' : 'Edição restrita a administradores'}
        action={
          <Badge variant="outline" className="gap-1 border-warning/40 bg-warning/10 text-[10px] text-warning">
            <ShieldAlert className="h-3 w-3" /> validar com o time tributário
          </Badge>
        }
      >
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground">
                <th className="px-2 py-2 font-medium">Operação</th>
                <th className="px-2 py-2 font-medium">Tributo</th>
                <th className="px-2 py-2 font-medium">Condição</th>
                <th className="px-2 py-2 text-right font-medium">Alíquota %</th>
                <th className="px-2 py-2 font-medium">Base legal</th>
                <th className="px-2 py-2 text-right font-medium">Ativo</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => (
                <tr key={rule.id} className="border-b border-border/60 last:border-0">
                  <td className="max-w-[190px] truncate px-2 py-2 text-[11px]">
                    {OPERATIONS.find((o) => o.id === rule.operation_id)?.label || rule.operation_id}
                  </td>
                  <td className="px-2 py-2 text-[11px] font-semibold">{rule.tax}</td>
                  <td className="px-2 py-2 text-[10px] text-muted-foreground">
                    {rule.condition === 'tributacao_favorecida' ? 'País favorecido' : 'Sempre'}
                  </td>
                  <td className="px-2 py-2 text-right">
                    <Input
                      value={rule.rate}
                      disabled={!isAdmin}
                      inputMode="decimal"
                      onChange={(e) =>
                        setRules((prev) =>
                          prev.map((item) =>
                            item.id === rule.id ? { ...item, rate: e.target.value } : item
                          )
                        )
                      }
                      onBlur={(e) => updateRule(rule, { rate: Number(String(e.target.value).replace(',', '.')) || 0 })}
                      className={cn('num h-7 w-20 text-right text-[11px]')}
                    />
                  </td>
                  <td className="max-w-[220px] truncate px-2 py-2 text-[10px] text-muted-foreground" title={rule.legal_basis}>
                    {rule.legal_basis}
                  </td>
                  <td className="px-2 py-2 text-right">
                    <Switch
                      checked={rule.active !== false}
                      disabled={!isAdmin}
                      onCheckedChange={(checked) => {
                        setRules((prev) => prev.map((item) => (item.id === rule.id ? { ...item, active: checked } : item)));
                        updateRule(rule, { active: checked });
                      }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[10px] text-muted-foreground">
          A alíquota vigente na data da cotação é aplicada automaticamente. Cotações já emitidas preservam os valores
          gravados. Total de regras: {num(rules.length, 0)}.
        </p>
      </SectionCard>
    </div>
  );
}