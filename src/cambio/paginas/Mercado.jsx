import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from 'recharts';
import {
  ArrowDownRight,
  ArrowUpRight,
  Activity,
  Bell,
  Calculator,
  CandlestickChart,
  LineChart as LineChartIcon,
} from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useMarket } from '@/cambio/MarketProvider';
import { useMarketHistory, PERIODS, isIntraday } from '@/cambio/hooks/useMarketHistory';
import { CURRENCIES, currencyByCode } from '@/cambio/lib/currencies';
import { cn } from '@/lib/utils';
import { num, signedPct, dateBR, clockBR, timeBR, pct } from '@/cambio/lib/format';
import SectionCard from '@/cambio/components/quote/SectionCard';
import RateSparkline from '@/cambio/components/quote/RateSparkline';
import MarketCandleChart from '@/cambio/components/market/MarketCandleChart';
import RateAlerts from '@/cambio/components/market/RateAlerts';
import QuickConverter from '@/cambio/components/market/QuickConverter';

const COMPARE_CODES = ['USD', 'EUR', 'GBP', 'JPY', 'CNY'];

const chartTooltip = {
  contentStyle: {
    background: 'hsl(var(--popover))',
    border: '1px solid hsl(var(--border))',
    borderRadius: 12,
    fontSize: 11,
  },
  labelStyle: { color: 'hsl(var(--muted-foreground))', fontSize: 10 },
};

const stats = (series) => {
  const values = (series || []).map((point) => Number(point.value)).filter(Number.isFinite);
  if (values.length < 2) return null;
  const first = values[0];
  const last = values[values.length - 1];
  const max = Math.max(...values);
  const min = Math.min(...values);
  const avg = values.reduce((sum, v) => sum + v, 0) / values.length;
  const returns = values.slice(1).map((v, i) => v / values[i] - 1);
  const mean = returns.reduce((sum, r) => sum + r, 0) / returns.length;
  const variance = returns.reduce((sum, r) => sum + (r - mean) ** 2, 0) / returns.length;
  return {
    change: ((last - first) / first) * 100,
    max,
    min,
    avg,
    volatility: Math.sqrt(variance) * Math.sqrt(252) * 100,
  };
};

const mergeByDate = (a, b) => {
  const map = new Map();
  (a || []).forEach((point) => {
    map.set(String(point.date).slice(0, 10), { date: point.date, comercial: Number(point.value) });
  });
  (b || []).forEach((point) => {
    const key = String(point.date).slice(0, 10);
    const existing = map.get(key) || { date: point.date };
    existing.ptax = Number(point.value);
    map.set(key, existing);
  });
  return Array.from(map.values()).sort((x, y) => new Date(x.date) - new Date(y.date));
};

export default function Market() {
  const market = useMarket();
  const [code, setCode] = useState('USD');
  const [period, setPeriod] = useState('30D');
  const [chartMode, setChartMode] = useState('line');
  const [compare, setCompare] = useState({});
  const currency = currencyByCode(code);
  const rate = market?.rates?.[code] || {};
  const ptax = market?.ptax?.[code];
  const { series, ptaxSeries, loading } = useMarketHistory(code, period);

  useEffect(() => {
    let active = true;
    Promise.all(
      COMPARE_CODES.map((item) =>
        base44.functions
          .invoke('cambioMercado', { history: { currency: item, days: 30 } })
          .then((response) => [item, response?.data ?? response])
          .catch(() => [item, null])
      )
    ).then((results) => {
      if (!active) return;
      const next = {};
      results.forEach(([item, payload]) => {
        next[item] = Array.isArray(payload?.history) ? payload.history : [];
      });
      setCompare(next);
    });
    return () => {
      active = false;
    };
  }, []);

  const compareSeries = useMemo(() => {
    const dates = new Set();
    Object.values(compare).forEach((list) => list.forEach((point) => dates.add(String(point.date).slice(0, 10))));
    const sorted = Array.from(dates).sort();
    const baselines = {};
    return sorted.map((date) => {
      const row = { date };
      COMPARE_CODES.forEach((item) => {
        const list = compare[item] || [];
        const point = list.find((p) => String(p.date).slice(0, 10) === date);
        if (point) {
          if (!baselines[item]) baselines[item] = Number(point.value);
          row[item] = (Number(point.value) / baselines[item]) * 100;
        }
      });
      return row;
    });
  }, [compare]);

  const intraday = isIntraday(period);
  const axisLabel = (value) => (intraday ? timeBR(value) : dateBR(value).slice(0, 5));
  const periodStats = stats(series);
  const vsPtax = mergeByDate(series, ptaxSeries);
  // Variação do cabeçalho acompanha o gráfico (período selecionado); usa a da fonte como reserva.
  const changePct = Number.isFinite(periodStats?.change) ? periodStats.change : Number(rate.pctChange || 0);
  const up = changePct >= 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Mercado</p>
          <h1 className="mt-1 font-heading text-2xl font-bold tracking-tight sm:text-3xl">Cotações e gráficos</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Fonte {market?.source || '—'} · atualizado {market?.fetchedAt ? clockBR(market.fetchedAt) : '—'}
            {market?.marketOpen === false && ' · mercado fechado — última cotação disponível'}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CURRENCIES.map((item) => (
            <button
              key={item.code}
              onClick={() => setCode(item.code)}
              className={cn(
                'rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-all',
                code === item.code
                  ? 'border-brand/60 bg-brand/10 text-brand'
                  : 'border-border text-muted-foreground hover:text-foreground'
              )}
            >
              {item.flag} {item.code}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-card/80 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-lg">{currency.flag}</span>
                  <h2 className="font-heading text-sm font-semibold">{currency.code} / BRL</h2>
                  <span
                    className={cn(
                      'flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold',
                      up ? 'bg-positive/10 text-positive' : 'bg-negative/10 text-negative'
                    )}
                  >
                    {up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                    {signedPct(changePct, 2)}
                  </span>
                </div>
                <p className="num mt-2 font-heading text-3xl font-bold tracking-tight">
                  {num(rate.bid, currency.decimals)}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  compra {num(rate.bid, currency.decimals)} · venda {num(rate.ask, currency.decimals)} ·{' '}
                  {dateBR(rate.timestamp)}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1.5">
                <div className="flex gap-0.5 rounded-lg bg-surface-muted p-0.5">
                  {[
                    { id: 'line', label: 'Linha', icon: Activity },
                    { id: 'candle', label: 'Candle', icon: CandlestickChart },
                  ].map((option) => {
                    const Icon = option.icon;
                    return (
                      <button
                        key={option.id}
                        onClick={() => setChartMode(option.id)}
                        className={cn(
                          'flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors',
                          chartMode === option.id ? 'bg-card text-brand shadow-sm' : 'text-muted-foreground'
                        )}
                      >
                        <Icon className="h-3 w-3" />
                        {option.label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-0.5 rounded-lg bg-surface-muted p-0.5">
                  {PERIODS.map((option) => (
                    <button
                      key={option}
                      onClick={() => setPeriod(option)}
                      className={cn(
                        'rounded-md px-2 py-1 text-[11px] font-semibold transition-colors',
                        period === option ? 'bg-card text-brand shadow-sm' : 'text-muted-foreground'
                      )}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-4 h-[280px]">
              {loading ? (
                <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                  Carregando histórico…
                </div>
              ) : series.length < 2 ? (
                <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                  Sem histórico para este período.
                </div>
              ) : chartMode === 'candle' ? (
                <MarketCandleChart data={series} currency={currency} intraday={intraday} axisLabel={axisLabel} />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={series} margin={{ top: 6, right: 6, left: -14, bottom: 0 }}>
                    <defs>
                      <linearGradient id="marketArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="hsl(var(--brand))" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="hsl(var(--brand))" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tickFormatter={axisLabel}
                      tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                      axisLine={false}
                      tickLine={false}
                      minTickGap={24}
                    />
                    <YAxis
                      domain={['auto', 'auto']}
                      tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(value) => num(value, currency.decimals)}
                    />
                    <Tooltip
                      {...chartTooltip}
                      formatter={(value) => [num(value, currency.decimals), currency.code]}
                      labelFormatter={(label) => (intraday ? `${dateBR(label)} · ${timeBR(label)}` : dateBR(label))}
                    />
                    <Area
                      type="monotone"
                      dataKey="value"
                      stroke="hsl(var(--brand))"
                      strokeWidth={2}
                      fill="url(#marketArea)"
                      dot={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>

            {periodStats && (
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  { label: 'Variação', value: signedPct(periodStats.change, 2) },
                  { label: 'Máxima', value: num(periodStats.max, currency.decimals) },
                  { label: 'Mínima', value: num(periodStats.min, currency.decimals) },
                  { label: 'Volatilidade', value: pct(periodStats.volatility, 1) },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl border border-border bg-surface-muted/50 px-3 py-2">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{item.label}</p>
                    <p className="num mt-0.5 text-sm font-semibold">{item.value}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <SectionCard title="Comercial vs PTAX" icon={Activity} subtitle={`${currency.code} · ${period}`}>
              <div className="h-[220px]">
                {vsPtax.length < 2 ? (
                  <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                    Sem PTAX para o período.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={vsPtax} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
                      <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
                      <XAxis
                        dataKey="date"
                        tickFormatter={(value) => dateBR(value).slice(0, 5)}
                        tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                        axisLine={false}
                        tickLine={false}
                        minTickGap={28}
                      />
                      <YAxis
                        domain={['auto', 'auto']}
                        tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(value) => num(value, currency.decimals)}
                      />
                      <Tooltip {...chartTooltip} formatter={(value, name) => [num(value, currency.decimals), name]} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      <Line type="monotone" dataKey="comercial" name="Comercial" stroke="hsl(var(--brand))" dot={false} strokeWidth={2} />
                      <Line type="monotone" dataKey="ptax" name="PTAX" stroke="hsl(var(--chart-3))" dot={false} strokeWidth={2} strokeDasharray="4 3" />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
              <p className="mt-2 text-[10px] text-muted-foreground">
                PTAX do dia: {ptax ? `${num(ptax.venda, currency.decimals)} (${dateBR(ptax.date)})` : 'indisponível'}
              </p>
            </SectionCard>

            <SectionCard title="Comparativo base 100" icon={LineChartIcon} subtitle="Últimos 30 dias">
              <div className="h-[220px]">
                {compareSeries.length < 2 ? (
                  <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                    Carregando comparativo…
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={compareSeries} margin={{ top: 6, right: 6, left: -22, bottom: 0 }}>
                      <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
                      <XAxis
                        dataKey="date"
                        tickFormatter={(value) => dateBR(value).slice(0, 5)}
                        tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                        axisLine={false}
                        tickLine={false}
                        minTickGap={28}
                      />
                      <YAxis
                        domain={['auto', 'auto']}
                        tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip {...chartTooltip} formatter={(value, name) => [num(value, 1), name]} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      {COMPARE_CODES.map((item, index) => (
                        <Line
                          key={item}
                          type="monotone"
                          dataKey={item}
                          dot={false}
                          strokeWidth={1.8}
                          stroke={`hsl(var(--chart-${(index % 5) + 1}))`}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </SectionCard>
          </div>
        </div>

        <div className="space-y-4">
          <SectionCard title="Conversor rápido" icon={Calculator}>
            <QuickConverter rates={market?.rates} />
          </SectionCard>

          <SectionCard title="Alertas de cotação" icon={Bell} subtitle="Aviso no app e por e-mail">
            <RateAlerts rates={market?.rates} />
          </SectionCard>

          <SectionCard title="Outras moedas" subtitle="Compra do dia">
            <div className="space-y-1">
              {CURRENCIES.slice(0, 10).map((item) => {
                const itemRate = market?.rates?.[item.code];
                const itemUp = Number(itemRate?.pctChange) >= 0;
                return (
                  <button
                    key={item.code}
                    onClick={() => setCode(item.code)}
                    className="flex w-full items-center gap-2 rounded-lg px-1.5 py-1.5 text-left transition-colors hover:bg-accent"
                  >
                    <span className="text-sm">{item.flag}</span>
                    <span className="w-10 text-[11px] font-semibold text-muted-foreground">{item.code}</span>
                    <span className="num ml-auto text-xs font-semibold">{num(itemRate?.bid, item.decimals)}</span>
                    <span className={cn('num w-14 text-right text-[10px] font-semibold', itemUp ? 'text-positive' : 'text-negative')}>
                      {signedPct(itemRate?.pctChange, 2)}
                    </span>
                  </button>
                );
              })}
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}