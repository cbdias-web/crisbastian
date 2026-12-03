import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FileText, Target, Wallet, TrendingUp, Trophy, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { toArray } from '@/cambio/lib/data';
import { brl, num, pct } from '@/cambio/lib/format';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import SectionCard from '@/cambio/components/quote/SectionCard';
import { cn } from '@/lib/utils';

const chartTooltip = {
  contentStyle: {
    background: 'hsl(var(--popover))',
    border: '1px solid hsl(var(--border))',
    borderRadius: 12,
    fontSize: 11,
  },
  labelStyle: { color: 'hsl(var(--muted-foreground))', fontSize: 10 },
};

const Kpi = ({ label, value, hint, icon: Icon }) => (
  <div className="rounded-2xl border border-border bg-card/80 p-4">
    <div className="flex items-center justify-between">
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      <Icon className="h-3.5 w-3.5 text-brand" />
    </div>
    <p className="num mt-2 font-heading text-2xl font-bold tracking-tight">{value}</p>
    {hint && <p className="mt-1 text-[10px] text-muted-foreground">{hint}</p>}
  </div>
);

export default function Dashboard() {
  const { user } = useAuth();
  const isAdmin = (user?.role === 'admin' || user?.permissao_admin === true);
  const [period, setPeriod] = useState('90');
  const [manager, setManager] = useState('all');
  const [managers, setManagers] = useState([]);
  const [rows, setRows] = useState({ status: [], currency: [], operation: [], month: [], managers: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAdmin) return;
    base44.entities.User.list()
      .then((users) => setManagers(toArray(users)))
      .catch(() => setManagers([]));
  }, [isAdmin]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const query = {};
    if (period !== 'all') {
      query.created_date = { $gte: new Date(Date.now() - Number(period) * 86400000).toISOString() };
    }
    if (manager !== 'all') query.gerente = manager;

    const safe = (promise) => promise.catch(() => ({ rows: [] }));
    Promise.all([
      safe(base44.entities.CotacaoCambio.aggregate({ query, groupBy: 'status' })),
      safe(base44.entities.CotacaoCambio.aggregate({ query, groupBy: 'currency_code', sum: ['valor_reais', 'receita_ve'] })),
      safe(base44.entities.CotacaoCambio.aggregate({ query, groupBy: 'operation_label', sum: ['valor_reais'] })),
      safe(
        base44.entities.CotacaoCambio.aggregate({
          query,
          dateBucket: { field: 'created_date', unit: 'month' },
          sum: ['receita_ve', 'valor_reais'],
        })
      ),
      safe(base44.entities.CotacaoCambio.aggregate({ query, groupBy: 'gerente_nome', sum: ['valor_reais', 'receita_ve'] })),
    ]).then(([status, currency, operation, month, managersAgg]) => {
      if (!active) return;
      setRows({
        status: status?.rows || [],
        currency: currency?.rows || [],
        operation: operation?.rows || [],
        month: month?.rows || [],
        managers: managersAgg?.rows || [],
      });
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [period, manager, isAdmin]);

  const kpis = useMemo(() => {
    const statusMap = rows.status.reduce((acc, row) => {
      acc[row.status] = row.count;
      return acc;
    }, {});
    const total = Object.values(statusMap).reduce((sum, value) => sum + value, 0);
    const issued = ['emitida', 'aceita', 'expirada', 'liquidada'].reduce(
      (sum, key) => sum + (statusMap[key] || 0),
      0
    );
    const accepted = (statusMap.aceita || 0) + (statusMap.liquidada || 0);
    const volume = rows.currency.reduce((sum, row) => sum + Number(row.sum_valor_reais || 0), 0);
    const revenue = rows.currency.reduce((sum, row) => sum + Number(row.sum_receita_ve || 0), 0);
    return {
      total,
      issued,
      accepted,
      conversion: issued ? (accepted / issued) * 100 : 0,
      volume,
      revenue,
      ticket: total ? volume / total : 0,
    };
  }, [rows]);

  const currencyData = rows.currency
    .map((row) => ({ name: row.currency_code || '—', value: Number(row.sum_valor_reais || 0), count: row.count }))
    .sort((a, b) => b.value - a.value);

  const operationData = rows.operation
    .map((row) => ({
      name: String(row.operation_label || '—').replace(' (recebimento)', '').slice(0, 26),
      value: Number(row.sum_valor_reais || 0),
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);

  const monthData = rows.month
    .map((row) => {
      const key = row.date_bucket || row.date || row.created_date || row._id || '';
      return {
        name: String(key).slice(0, 7),
        receita: Number(row.sum_receita_ve || 0),
        volume: Number(row.sum_valor_reais || 0),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const managerRanking = rows.managers
    .map((row) => ({
      name: row.gerente_nome || row.gerente || '—',
      volume: Number(row.sum_valor_reais || 0),
      receita: Number(row.sum_receita_ve || 0),
      count: row.count,
    }))
    .sort((a, b) => b.receita - a.receita)
    .slice(0, 8);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Gestão</p>
          <h1 className="mt-1 font-heading text-2xl font-bold tracking-tight sm:text-3xl">Dashboard</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {isAdmin ? 'Visão consolidada de toda a mesa' : 'Seus números como gerente'}
          </p>
        </div>
        <div className="flex gap-2">
          {isAdmin && (
            <Select value={manager} onValueChange={setManager}>
              <SelectTrigger className="h-9 w-[180px]"><SelectValue placeholder="Gerente" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os gerentes</SelectItem>
                {managers.map((item) => (
                  <SelectItem key={item.id} value={item.email}>{item.full_name || item.email}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="h-9 w-[150px]"><SelectValue placeholder="Período" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="30">Últimos 30 dias</SelectItem>
              <SelectItem value="90">Últimos 90 dias</SelectItem>
              <SelectItem value="365">Último ano</SelectItem>
              <SelectItem value="all">Todo o período</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-20 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Consolidando dados…
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi label="Cotações emitidas" value={num(kpis.issued, 0)} hint={`${num(kpis.total, 0)} registros no período`} icon={FileText} />
            <Kpi label="Taxa de conversão" value={pct(kpis.conversion, 1)} hint={`${num(kpis.accepted, 0)} aceitas/liquidadas`} icon={Target} />
            <Kpi label="Volume em R$" value={brl(kpis.volume, 0)} hint="valor convertido das operações" icon={Wallet} />
            <Kpi label="Receita de spread" value={brl(kpis.revenue, 0)} hint={`ticket médio ${brl(kpis.ticket, 0)}`} icon={TrendingUp} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <SectionCard title="Volume por moeda" subtitle="Valor convertido em R$">
              <div className="h-[240px]">
                {currencyData.length === 0 ? (
                  <p className="flex h-full items-center justify-center text-xs text-muted-foreground">Sem dados no período.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={currencyData} margin={{ top: 6, right: 6, left: -14, bottom: 0 }}>
                      <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                      <YAxis
                        tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(value) => `${num(value / 1000, 0)}k`}
                      />
                      <Tooltip {...chartTooltip} formatter={(value) => [brl(value, 0), 'Volume']} />
                      <Bar dataKey="value" radius={[6, 6, 0, 0]} fill="hsl(var(--brand))" />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </SectionCard>

            <SectionCard title="Volume por operação" subtitle="Top 6 operações">
              <div className="h-[240px]">
                {operationData.length === 0 ? (
                  <p className="flex h-full items-center justify-center text-xs text-muted-foreground">Sem dados no período.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={operationData} layout="vertical" margin={{ top: 4, right: 12, left: 8, bottom: 0 }}>
                      <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" horizontal={false} />
                      <XAxis
                        type="number"
                        tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(value) => `${num(value / 1000, 0)}k`}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={130}
                        tick={{ fontSize: 9, fill: 'hsl(var(--muted-foreground))' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip {...chartTooltip} formatter={(value) => [brl(value, 0), 'Volume']} />
                      <Bar dataKey="value" radius={[0, 6, 6, 0]} fill="hsl(var(--chart-2))" />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </SectionCard>
          </div>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
            <SectionCard title="Receita por mês" subtitle="Spread estimado da mesa">
              <div className="h-[230px]">
                {monthData.length === 0 ? (
                  <p className="flex h-full items-center justify-center text-xs text-muted-foreground">Sem dados no período.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={monthData} margin={{ top: 6, right: 8, left: -14, bottom: 0 }}>
                      <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                      <YAxis
                        tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(value) => `${num(value / 1000, 0)}k`}
                      />
                      <Tooltip {...chartTooltip} formatter={(value) => [brl(value, 0), 'Receita']} />
                      <Line type="monotone" dataKey="receita" stroke="hsl(var(--brand))" strokeWidth={2.2} dot={{ r: 2 }} />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </SectionCard>

            <SectionCard title="Ranking de gerentes" icon={Trophy} subtitle="Por receita de spread">
              {managerRanking.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">Sem dados no período.</p>
              ) : (
                <ul className="space-y-2">
                  {managerRanking.map((item, index) => (
                    <li key={`${item.name}-${index}`} className="flex items-center gap-2.5">
                      <span
                        className={cn(
                          'flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold',
                          index === 0 ? 'bg-brand text-brand-foreground' : 'bg-surface-muted text-muted-foreground'
                        )}
                      >
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium">{item.name}</p>
                        <p className="text-[10px] text-muted-foreground">{item.count} cotações · {brl(item.volume, 0)}</p>
                      </div>
                      <span className="num text-[11px] font-semibold">{brl(item.receita, 0)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>
          </div>
        </>
      )}
    </div>
  );
}