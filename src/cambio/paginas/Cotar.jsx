import { useEffect, useMemo, useState } from 'react';
import { addDays } from 'date-fns';
import { toast } from 'sonner';
import { RefreshCw, Users, SlidersHorizontal, Banknote, Percent, Landmark, CalendarClock, AlertTriangle } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { CURRENCIES, currencyByCode } from '@/cambio/lib/currencies';
import { operationById } from '@/cambio/lib/operations';
import { DEFAULT_TAX_RULES } from '@/cambio/lib/defaultTaxRules';
import { DEFAULT_SETTINGS } from '@/cambio/lib/defaultSettings';
import { applicableRules, computeQuote } from '@/cambio/lib/quoteEngine';
import { buildQuotePayload } from '@/cambio/lib/quotePayload';
import { createQuote, finalizeEmission, openQuotePdf, quoteSummaryText } from '@/cambio/lib/quoteActions';
import { toArray } from '@/cambio/lib/data';
import { brl, dateBR, mmss, toNumber } from '@/cambio/lib/format';
import { rateStatus } from '@/cambio/lib/rateStatus';
import { useMarket } from '@/cambio/MarketProvider';
import { useMarketHistory } from '@/cambio/hooks/useMarketHistory';
import { useCountdown } from '@/cambio/hooks/useCountdown';
import { useCurrencies } from '@/cambio/hooks/useCurrencies';
import SectionCard from '@/cambio/components/quote/SectionCard';
import ClientPicker from '@/cambio/components/quote/ClientPicker';
import OperationPicker from '@/cambio/components/quote/OperationPicker';
import AmountField from '@/cambio/components/quote/AmountField';
import PricingFields from '@/cambio/components/quote/PricingFields';
import TaxFields from '@/cambio/components/quote/TaxFields';
import AttachmentsField from '@/cambio/components/quote/AttachmentsField';
import QuoteSummary from '@/cambio/components/quote/QuoteSummary';
import QuoteActions from '@/cambio/components/quote/QuoteActions';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

const DEFAULT_FORM = {
  clientId: null,
  clientName: '',
  clientDoc: '',
  clientEmail: '',
  clientType: 'PJ',
  operationId: 'import_bens',
  nature: '',
  currencyCode: 'USD',
  amount: '10000',
  amountSide: 'me',
  spreadType: 'percent',
  spreadValue: 0.6,
  fee: '',
  feeCurrency: 'BRL',
  country: 'Estados Unidos',
  favored: false,
  grossUp: false,
  settlement: 'D0',
  notes: '',
  attachments: [],
};

export default function Home() {
  const { user } = useAuth();
  const market = useMarket();
  const [form, setForm] = useState(DEFAULT_FORM);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [rules, setRules] = useState(DEFAULT_TAX_RULES);
  const [period, setPeriod] = useState('15m');
  const [saving, setSaving] = useState(false);
  const [lastQuote, setLastQuote] = useState(null);
  const [lockedRate, setLockedRate] = useState(0);
  const [lockedUntil, setLockedUntil] = useState(null);
  const remaining = useCountdown(lockedUntil);

  const update = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  useEffect(() => {
    const raw = sessionStorage.getItem('ve-recotar');
    if (!raw) return;
    sessionStorage.removeItem('ve-recotar');
    try {
      const quote = JSON.parse(raw);
      setForm((prev) => ({
        ...prev,
        clientId: quote.client_id || null,
        clientName: quote.client_name || '',
        clientDoc: quote.client_doc || '',
        clientEmail: quote.client_email || '',
        clientType: quote.client_type || 'PJ',
        operationId: quote.operation_id || prev.operationId,
        nature: quote.nature_code || '',
        currencyCode: quote.currency_code || prev.currencyCode,
        amount: String(quote.valor_me ?? prev.amount),
        amountSide: 'me',
        spreadType: quote.tipo_spread || 'percent',
        spreadValue: quote.spread ?? prev.spreadValue,
        fee: quote.tarifa_moeda && quote.tarifa_moeda !== 'BRL' ? String(quote.tarifa_valor ?? '') : quote.tarifa ? String(quote.tarifa) : prev.fee,
        feeCurrency: quote.tarifa_moeda || 'BRL',
        grossUp: !!quote.gross_up,
        country: quote.country || prev.country,
        favored: !!quote.favored,
        settlement: quote.settlement || 'D0',
      }));
      toast.success(`Cotação ${quote.number} carregada para recotação`);
    } catch (error) {
      // ignora payload inválido
    }
  }, []);

  useEffect(() => {
    base44.entities.ConfigCambio.list({ limit: 1 })
      .then((result) => {
        const record = toArray(result)[0];
        if (record) setSettings({ ...DEFAULT_SETTINGS, ...record });
      })
      .catch(() => {});
    base44.entities.RegraCambio.list({ limit: 500 })
      .then((result) => {
        const list = toArray(result);
        if (list.length) setRules(list);
      })
      .catch(() => {});
  }, []);

  const currencies = useCurrencies();
  const currency = currencies.find((c) => c.code === form.currencyCode) || currencyByCode(form.currencyCode);
  const operation = operationById(form.operationId);
  const rate = market?.rates?.[currency.code] || {};
  const ptax = market?.ptax?.[currency.code];
  const statusTaxa = rateStatus(market, currency.code);
  const { series } = useMarketHistory(currency.code, period);

  const feeCurrency = form.feeCurrency === 'BRL' ? 'BRL' : currency.code;

  const activeRules = useMemo(
    () => applicableRules(rules, operation.id, new Date(), form.favored),
    [rules, operation.id, form.favored]
  );

  const model = useMemo(
    () =>
      computeQuote({
        operation,
        rate,
        ptax,
        rules: activeRules,
        amount: form.amount,
        amountSide: form.amountSide,
        spreadType: form.spreadType,
        spreadValue: form.spreadValue,
        fee: form.fee,
        feeCurrency,
        currencyCode: currency.code,
        grossUp: form.grossUp,
        lockedClientRate: remaining > 0 ? lockedRate : 0,
      }),
    [operation, rate, ptax, activeRules, form, remaining, lockedRate]
  );

  const spreadOutOfRange =
    form.spreadType === 'percent' &&
    (toNumber(form.spreadValue) < Number(settings.spread_min_pct ?? 0) ||
      toNumber(form.spreadValue) > Number(settings.spread_max_pct ?? 999));

  const settlementDate = addDays(new Date(), Number(String(form.settlement).replace('D', '')) || 0);

  const handleLock = () => {
    setLockedRate(model.clientRate);
    setLockedUntil(new Date(Date.now() + (Number(settings.validity_minutes) || 10) * 60000).toISOString());
    toast.success('Cotação travada');
  };

  const handleRecote = () => {
    setLockedRate(0);
    setLockedUntil(null);
  };

  const persist = async (status) => {
    if (!form.clientName.trim()) {
      toast.error('Informe o cliente antes de continuar');
      return null;
    }
    if (status === 'emitida' && !statusTaxa.live) {
      toast.error(`Taxa de mercado não está ao vivo: ${statusTaxa.motivo}. Atualize antes de emitir.`);
      return null;
    }
    if (status === 'emitida' && spreadOutOfRange && !form.notes.trim()) {
      toast.error('Spread fora do limite: registre a justificativa nas observações');
      return null;
    }
    setSaving(true);
    try {
      const payload = buildQuotePayload({
        form,
        model,
        operation,
        currency,
        rate,
        market,
        settings,
        user,
        status,
      });
      const created = await createQuote(payload, status);
      if (status === 'emitida') {
        const finished = await finalizeEmission(created, { settings, user, ptax });
        setLastQuote(finished);
        setLockedRate(model.clientRate);
        setLockedUntil(
          finished.validade || new Date(Date.now() + (Number(settings.validity_minutes) || 10) * 60000).toISOString()
        );
        toast.success(`Cotação ${finished.number} emitida`);
        return finished;
      }
      toast.success('Rascunho salvo');
      return created;
    } catch (error) {
      toast.error('Não foi possível salvar a cotação');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async () => {
    const target =
      lastQuote ||
      buildQuotePayload({ form, model, operation, currency, rate, market, settings, user, status: 'rascunho' });
    try {
      await navigator.clipboard.writeText(quoteSummaryText(target, currency.code));
      toast.success('Resumo copiado para o WhatsApp');
    } catch (error) {
      toast.error('Não foi possível copiar o resumo');
    }
  };

  const handlePdf = async () => {
    const quote = lastQuote || (await persist('rascunho'));
    if (!quote) return;
    try {
      await openQuotePdf(quote, settings);
    } catch (error) {
      toast.error('Não foi possível gerar o PDF');
    }
  };

  const handleEmail = async () => {
    if (!form.clientEmail) {
      toast.error('Informe o e-mail do cliente para enviar');
      return;
    }
    const quote = lastQuote || (await persist('emitida'));
    if (!quote) return;
    try {
      const response = await base44.functions.invoke('cambioEnviarCotacao', {
        quoteId: quote.id,
        to: form.clientEmail,
      });
      const payload = response?.data ?? response;
      if (payload?.success === false) {
        toast.error(payload.message || 'Envio recusado pelo provedor de e-mail');
        return;
      }
      toast.success('Cotação enviada por e-mail');
    } catch (error) {
      toast.error('Não foi possível enviar o e-mail');
    }
  };

  const expired = lockedUntil && remaining === 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Mesa de câmbio
          </p>
          <h1 className="mt-1 font-heading text-2xl font-bold tracking-tight sm:text-3xl">Nova cotação</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Monte a operação, ajuste o spread e emita com PDF institucional em segundos.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {market?.stale && (
            <span className="rounded-full border border-warning/40 bg-warning/10 px-2.5 py-1 text-[10px] font-semibold text-warning">
              dados de exemplo
            </span>
          )}
          <Button variant="outline" size="sm" className="h-9 gap-2" onClick={() => market?.refresh?.()}>
            <RefreshCw className={cn('h-3.5 w-3.5', market?.refreshing && 'animate-spin')} />
            Atualizar agora
          </Button>
        </div>
      </div>

      {!statusTaxa.live && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-xs text-destructive">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            <strong>Taxa {currency.code} não está ao vivo</strong> — {statusTaxa.motivo}. A cotação deve usar a
            taxa de mercado do momento; atualize antes de emitir.
          </span>
          <button
            onClick={() => market?.refresh?.()}
            className="ml-auto font-semibold underline underline-offset-2"
          >
            Atualizar agora
          </button>
        </div>
      )}

      {expired && (
        <div className="flex items-center gap-2 rounded-xl border border-warning/40 bg-warning/10 px-4 py-2.5 text-xs text-warning">
          <AlertTriangle className="h-4 w-4" />
          Cotação travada expirou. Recote com a taxa atual antes de emitir novamente.
          <button onClick={handleRecote} className="ml-auto font-semibold underline underline-offset-2">
            Recotar
          </button>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-5">
          <SectionCard title="Cliente" icon={Users} subtitle="Busque na carteira ou cadastre rapidamente">
            <ClientPicker form={form} update={update} />
          </SectionCard>

          <SectionCard title="Operação" icon={SlidersHorizontal} subtitle="Define direção, natureza e tributos">
            <OperationPicker form={form} update={update} />
          </SectionCard>

          <SectionCard title="Valor e moeda" icon={Banknote} subtitle="Cálculo nos dois sentidos">
            <AmountField
              form={form}
              update={update}
              rate={rate}
              decimals={currency.decimals}
              currencies={currencies}
            />
          </SectionCard>

          <SectionCard title="Spread e tarifa" icon={Percent} subtitle="Precificação da mesa">
            <PricingFields
              form={form}
              update={update}
              settings={settings}
              currency={currency}
              spreadOutOfRange={spreadOutOfRange}
            />
          </SectionCard>

          <SectionCard title="Tributação" icon={Landmark} subtitle="Regras vigentes na data da cotação">
            <TaxFields form={form} update={update} taxDisclaimer={settings.tax_disclaimer} />
          </SectionCard>

          <SectionCard title="Liquidação e anexos" icon={CalendarClock}>
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-[auto_1fr]">
                <div>
                  <Label className="mb-1.5 block text-xs text-muted-foreground">Liquidação</Label>
                  <div className="flex rounded-xl border border-border p-1">
                    {['D0', 'D1', 'D2'].map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => update({ settlement: option })}
                        className={cn(
                          'rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-all',
                          form.settlement === option
                            ? 'bg-brand text-brand-foreground'
                            : 'text-muted-foreground hover:text-foreground'
                        )}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-end">
                  <div className="w-full rounded-xl border border-border bg-surface-muted px-3 py-2">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Data prevista</p>
                    <p className="num text-sm font-semibold">{dateBR(settlementDate)}</p>
                  </div>
                </div>
              </div>

              <div>
                <Label className="mb-1.5 block text-xs text-muted-foreground">Observações</Label>
                <Textarea
                  value={form.notes}
                  onChange={(e) => update({ notes: e.target.value })}
                  placeholder="Justificativa de spread, condições combinadas com o cliente, dados da operação…"
                  className="min-h-[76px] resize-none text-sm"
                />
              </div>

              <AttachmentsField form={form} update={update} />
            </div>
          </SectionCard>
        </div>

        <div className="space-y-4 xl:sticky xl:top-[104px] xl:self-start">
          <QuoteSummary
            model={model}
            market={market}
            operation={operation}
            currency={currency}
            series={series}
            period={period}
            onPeriod={setPeriod}
            lockedUntil={lockedUntil}
            remaining={remaining}
            onLock={handleLock}
            onRecote={handleRecote}
          />
          <QuoteActions
            saving={saving}
            canEmit={!!form.clientName.trim() && model.valorMe > 0}
            onEmit={() => persist('emitida')}
            onSave={() => persist('rascunho')}
            onPdf={handlePdf}
            onCopy={handleCopy}
            onEmail={handleEmail}
            onDuplicate={async () => {
              const created = await persist('rascunho');
              if (created) toast.success(`Cotação ${created.number} duplicada como rascunho`);
            }}
          />
          <div className="rounded-2xl border border-border bg-card/60 px-4 py-3">
            <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Validade padrão</p>
            <p className="mt-0.5 text-xs">
              {settings.validity_minutes} minutos
              {remaining > 0 && <span className="ml-1 font-semibold text-brand">({mmss(remaining)})</span>}
            </p>
            <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
              {settings.disclaimer}
            </p>
            {model.valorReais > 0 && (
              <p className="mt-2 text-[10px] text-muted-foreground">
                Valor convertido: <span className="num font-semibold text-foreground">{brl(model.valorReais)}</span>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}