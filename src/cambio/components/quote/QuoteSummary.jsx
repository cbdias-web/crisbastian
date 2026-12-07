import { ArrowDownLeft, ArrowUpRight, Lock, LockOpen, RefreshCw, ShieldAlert } from 'lucide-react';
import { cn } from '@/lib/utils';
import { brl, num, pct, clockBR, dateBR, mmss, signedPct } from '@/cambio/lib/format';
import RateSparkline from '@/cambio/components/quote/RateSparkline';
import { rateStatus } from '@/cambio/lib/rateStatus';

const Row = ({ label, value, sub, className, valueClassName }) => (
  <div className={cn('flex items-baseline justify-between gap-3 py-1.5', className)}>
    <div className="min-w-0">
      <p className="text-[11px] leading-tight text-muted-foreground">{label}</p>
      {sub && <p className="mt-0.5 text-[10px] leading-tight text-muted-foreground/70">{sub}</p>}
    </div>
    <p className={cn('num shrink-0 text-sm font-semibold', valueClassName)}>{value}</p>
  </div>
);

export default function QuoteSummary({
  model,
  market,
  operation,
  currency,
  series,
  period,
  onPeriod,
  lockedUntil,
  remaining,
  onRecote,
  onLock,
}) {
  const rate = market?.rates?.[currency.code] || {};
  const ptax = market?.ptax?.[currency.code];
  const isBuy = operation.direction === 'buy';
  const up = Number(rate.pctChange) >= 0;
  const locked = remaining > 0;
  const statusTaxa = rateStatus(market, currency.code);

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_24px_60px_-45px_hsl(var(--foreground)/0.6)]">
      <div className="relative overflow-hidden bg-gradient-to-br from-navy-soft via-navy to-navy px-5 py-4 text-[#E6EDF3]">
        <div className="ve-grid-bg pointer-events-none absolute inset-0 opacity-25" />
        <div className="relative flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/50">Resumo ao vivo</p>
            <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold">
              {isBuy ? (
                <ArrowUpRight className="h-3.5 w-3.5 text-warning" />
              ) : (
                <ArrowDownLeft className="h-3.5 w-3.5 text-positive" />
              )}
              {isBuy ? 'Cliente compra' : 'Cliente vende'} {currency.code}
            </p>
          </div>
          <span className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-medium text-white/80">
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                locked ? 'bg-warning' : market?.marketOpen === false ? 'bg-white/40' : 'bg-brand animate-pulse'
              )}
            />
            {locked
              ? 'taxa travada'
              : market?.marketOpen === false
                ? 'mercado fechado'
                : 'mercado aberto'}
          </span>
        </div>

        <div className="relative mt-4">
          <p className="text-[10px] uppercase tracking-[0.14em] text-white/45">Taxa do cliente</p>
          <div className="mt-0.5 flex items-end gap-2">
            <p className="num font-heading text-[34px] font-bold leading-none tracking-tight">
              {num(model.clientRate, currency.decimals)}
            </p>
            <span className="pb-1 text-[11px] text-white/50">BRL / {currency.code}</span>
          </div>
          <p className="mt-1 text-[11px] text-white/45">
            Mercado {num(model.baseRate, currency.decimals)} · spread {pct(model.spreadPct, 2)}
            {locked && ` · trava expira em ${mmss(remaining)}`}
          </p>
        </div>
      </div>

      <div className="px-5 py-4">
        <div className="rounded-xl border border-brand/25 bg-brand/[0.07] px-4 py-3">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-brand">
              VET · Valor Efetivo Total
            </p>
            <span className="text-[10px] text-muted-foreground">BCB</span>
          </div>
          <p className="num mt-1 font-heading text-[28px] font-bold leading-none tracking-tight text-foreground">
            {brl(model.vet, 4)}
          </p>
          <p className="mt-1 text-[10px] text-muted-foreground">
            por 1 {currency.code} · total {brl(model.totalCliente)}
          </p>
        </div>

        <div className="mt-3 divide-y divide-border/60">
          <Row
            label={`Taxa de mercado (${isBuy ? 'venda' : 'compra'})`}
            sub={
              statusTaxa.live
                ? market?.source && market.source !== 'exemplo'
                  ? `Fonte: ${market.source}`
                  : 'Fonte: dados de exemplo'
                : `Não ao vivo · ${statusTaxa.motivo}`
            }
            value={num(model.baseRate, currency.decimals)}
            valueClassName={statusTaxa.live ? undefined : 'text-destructive'}
          />
          <Row
            label={`PTAX ${currency.code}`}
            sub={ptax ? `Boletim ${dateBR(ptax.date)}` : 'Sem PTAX disponível'}
            value={ptax ? num(ptax.venda, currency.decimals) : '—'}
          />
          <Row
            label={`Valor em ${currency.code}`}
            value={`${currency.code} ${num(model.valorMe, currency.decimals)}`}
          />
          <Row label="Valor convertido" value={brl(model.valorReais)} />
        </div>

        <div className="mt-3 rounded-xl border border-border bg-surface-muted/50 px-3 py-2">
          <div className="flex items-center justify-between pb-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Composição
            </p>
            <span className="text-[10px] text-muted-foreground">
              {model.taxes.length} tributo{model.taxes.length === 1 ? '' : 's'}
            </span>
          </div>
          {model.taxes.length === 0 && (
            <p className="py-1.5 text-[11px] text-muted-foreground">Nenhum tributo aplicável a esta operação.</p>
          )}
          {model.taxes.map((tax) => (
            <div key={tax.tipo} className="border-t border-border/50 py-1.5 first:border-t-0">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[11px] font-medium">{tax.label}</span>
                <span className="num text-[11px] font-semibold">{brl(tax.valor)}</span>
              </div>
              <div className="mt-0.5 flex items-baseline justify-between gap-2">
                <span className="text-[10px] text-muted-foreground">
                  {pct(tax.aliquota, 2)} sobre {brl(tax.base)}
                </span>
                {tax.base_legal && (
                  <span className="max-w-[46%] truncate text-right text-[9px] text-muted-foreground/70" title={tax.base_legal}>
                    {tax.base_legal}
                  </span>
                )}
              </div>
            </div>
          ))}
          <div className="mt-1 border-t border-border/60 pt-1.5">
            <Row
              label="Tarifa"
              sub={model.feeCurrency !== 'BRL' ? `equivale a ${brl(model.fee)}` : undefined}
              value={
                model.feeCurrency !== 'BRL'
                  ? `${model.feeCurrency} ${num(model.feeInput, 2)}`
                  : brl(model.fee)
              }
            />
            <Row
              label={isBuy ? 'Total ao cliente' : 'Total a receber'}
              value={brl(model.totalCliente)}
              className="pt-1"
              valueClassName="text-base text-brand"
            />
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-dashed border-border px-3 py-2">
          <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <ShieldAlert className="h-3 w-3" />
            Receita VE (não aparece no PDF)
          </div>
          <span className="num text-[11px] font-semibold">{brl(model.receitaVe)}</span>
        </div>

        <div className="mt-4">
          <div className="mb-1 flex items-center justify-between">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              {currency.code} · evolução
            </p>
            <div className="flex flex-wrap items-center justify-end gap-0.5 rounded-lg bg-surface-muted p-0.5">
              {['1m', '5m', '15m', '30m', '1h', '1D', '7D'].map((option) => (
                <button
                  key={option}
                  onClick={() => onPeriod(option)}
                  className={cn(
                    'rounded-md px-1.5 py-0.5 text-[10px] font-semibold transition-colors',
                    period === option ? 'bg-card text-brand shadow-sm' : 'text-muted-foreground'
                  )}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
          <RateSparkline series={series} decimals={currency.decimals} up={up} height={76} />
          <div className="mt-1 flex items-center justify-between text-[10px] text-muted-foreground">
            <span className={cn('num font-semibold', up ? 'text-positive' : 'text-negative')}>
              {signedPct(rate.pctChange, 2)}
            </span>
            <span className="num">
              {rate.low ? `${num(rate.low, currency.decimals)} – ${num(rate.high, currency.decimals)}` : '—'}
            </span>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/60 pt-3">
          <div className="text-[10px] text-muted-foreground">
            <p>Atualizado {market?.fetchedAt ? clockBR(market.fetchedAt) : '—'}</p>
            {locked && <p className="mt-0.5 text-warning">Cotação travada por {mmss(remaining)}</p>}
          </div>
          <div className="flex items-center gap-1">
            {locked ? (
              <button
                onClick={onRecote}
                className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-[10px] font-semibold text-muted-foreground transition-colors hover:text-foreground"
              >
                <LockOpen className="h-3 w-3" /> Recotar
              </button>
            ) : (
              <button
                onClick={onLock}
                className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-[10px] font-semibold text-muted-foreground transition-colors hover:text-foreground"
              >
                <Lock className="h-3 w-3" /> Travar
              </button>
            )}
            <button
              onClick={() => market?.refresh?.()}
              className="rounded-lg border border-border p-1 text-muted-foreground transition-colors hover:text-foreground"
              aria-label="Atualizar agora"
            >
              <RefreshCw className={cn('h-3 w-3', market?.refreshing && 'animate-spin')} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}