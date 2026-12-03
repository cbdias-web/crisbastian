import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Download,
  FileText,
  RefreshCcw,
  ChevronDown,
  Loader2,
  Inbox,
} from 'lucide-react';
import { toast } from 'sonner';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { useSettings } from '@/cambio/hooks/useSettings';
import { CURRENCIES } from '@/cambio/lib/currencies';
import { OPERATIONS } from '@/cambio/lib/operations';
import { STATUS_META, STATUS_OPTIONS } from '@/cambio/lib/statusMeta';
import { toArray } from '@/cambio/lib/data';
import { brl, num, dateTimeBR } from '@/cambio/lib/format';
import { openQuotePdf } from '@/cambio/lib/quoteActions';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 40;

export default function History() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { settings } = useSettings();
  const isAdmin = (user?.role === 'admin' || user?.permissao_admin === true);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [cursor, setCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [filters, setFilters] = useState({
    term: '',
    status: 'all',
    currency: 'all',
    operation: 'all',
    days: '90',
    manager: 'all',
  });

  const buildQuery = useCallback(() => {
    const query = {};
    if (filters.status !== 'all') query.status = filters.status;
    if (filters.currency !== 'all') query.currency_code = filters.currency;
    if (filters.operation !== 'all') query.operation_id = filters.operation;
    if (filters.manager !== 'all') query.gerente = filters.manager;
    if (filters.days !== 'all') {
      query.created_date = {
        $gte: new Date(Date.now() - Number(filters.days) * 86400000).toISOString(),
      };
    }
    const term = filters.term.trim();
    if (term) {
      query.$or = [
        { client_name: { $regex: term, $options: 'i' } },
        { number: { $regex: term, $options: 'i' } },
      ];
    }
    return query;
  }, [filters]);

  const load = useCallback(
    async (nextCursor) => {
      const query = buildQuery();
      const page = await base44.entities.CotacaoCambio.filter(query, {
        sort: '-created_date',
        limit: PAGE_SIZE,
        ...(nextCursor ? { cursor: nextCursor } : {}),
      });
      const list = toArray(page);
      setItems((prev) => (nextCursor ? [...prev, ...list] : list));
      setCursor(page?.next_cursor || null);
      setHasMore(!!page?.has_more);
    },
    [buildQuery]
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    load(null)
      .catch(() => {
        if (active) setItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [load]);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      await load(cursor);
    } catch (error) {
      toast.error('Não foi possível carregar mais cotações');
    } finally {
      setLoadingMore(false);
    }
  };

  const changeStatus = async (quote, status) => {
    try {
      const audit = [
        ...(quote.audit || []),
        { action: `Status alterado para ${STATUS_META[status]?.label || status}`, by: user?.email || '', at: new Date().toISOString() },
      ];
      const extra = status === 'liquidada' && !quote.liquidada_em ? { liquidada_em: new Date().toISOString().slice(0, 10) } : {};
      const updated = await base44.entities.CotacaoCambio.update(quote.id, { status, audit, ...extra });
      setItems((prev) => prev.map((item) => (item.id === quote.id ? updated : item)));
      toast.success(`Cotação ${quote.number}: ${STATUS_META[status]?.label || status}`);
    } catch (error) {
      toast.error('Não foi possível alterar o status');
    }
  };

  const recotar = (quote) => {
    sessionStorage.setItem('ve-recotar', JSON.stringify(quote));
    window.dispatchEvent(new CustomEvent('vx-cambio-aba', { detail: 'cotar' }));
  };

  const exportCsv = () => {
    if (!items.length) {
      toast.error('Nada para exportar');
      return;
    }
    const header = [
      'Numero', 'Data', 'Cliente', 'Documento', 'Operacao', 'Moeda',
      'Valor ME', 'Valor R$', 'Taxa cliente', 'Total', 'VET', 'Status', 'Gerente', 'Validade',
    ];
    const rows = items.map((q) => [
      q.number,
      dateTimeBR(q.created_date),
      q.client_name,
      q.client_doc,
      q.operation_label,
      q.currency_code,
      num(q.valor_me, 4),
      num(q.valor_reais, 2),
      num(q.taxa_cliente, 4),
      num(q.total_cliente, 2),
      num(q.vet, 4),
      STATUS_META[q.status]?.label || q.status,
      q.gerente,
      dateTimeBR(q.validade),
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(';'))
      .join('\n');
    const blob = new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cotacoes-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Operações</p>
          <h1 className="mt-1 font-heading text-2xl font-bold tracking-tight sm:text-3xl">Histórico de cotações</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {isAdmin ? 'Todas as cotações da mesa' : 'Suas cotações emitidas'} · filtros e exportação
          </p>
        </div>
        <Button variant="outline" className="h-9 gap-2" onClick={exportCsv}>
          <Download className="h-4 w-4" /> Exportar CSV
        </Button>
      </div>

      <div className="rounded-2xl border border-border bg-card/70 p-3">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={filters.term}
              onChange={(e) => setFilters((f) => ({ ...f, term: e.target.value }))}
              placeholder="Buscar por cliente ou número"
              className="h-10 pl-9"
            />
          </div>
          <Select value={filters.status} onValueChange={(v) => setFilters((f) => ({ ...f, status: v }))}>
            <SelectTrigger className="h-10"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os status</SelectItem>
              {STATUS_OPTIONS.map((status) => (
                <SelectItem key={status} value={status}>{STATUS_META[status].label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filters.currency} onValueChange={(v) => setFilters((f) => ({ ...f, currency: v }))}>
            <SelectTrigger className="h-10"><SelectValue placeholder="Moeda" /></SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value="all">Todas as moedas</SelectItem>
              {CURRENCIES.map((currency) => (
                <SelectItem key={currency.code} value={currency.code}>{currency.code}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filters.operation} onValueChange={(v) => setFilters((f) => ({ ...f, operation: v }))}>
            <SelectTrigger className="h-10"><SelectValue placeholder="Operação" /></SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value="all">Todas as operações</SelectItem>
              {OPERATIONS.map((operation) => (
                <SelectItem key={operation.id} value={operation.id}>{operation.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filters.days} onValueChange={(v) => setFilters((f) => ({ ...f, days: v }))}>
            <SelectTrigger className="h-10"><SelectValue placeholder="Período" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Últimos 7 dias</SelectItem>
              <SelectItem value="30">Últimos 30 dias</SelectItem>
              <SelectItem value="90">Últimos 90 dias</SelectItem>
              <SelectItem value="365">Último ano</SelectItem>
              <SelectItem value="all">Todo o período</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card/70">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Carregando cotações…
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
            <Inbox className="h-7 w-7 text-muted-foreground" />
            <p className="text-sm font-medium">Nenhuma cotação encontrada</p>
            <p className="text-xs text-muted-foreground">Ajuste os filtros ou emita a primeira cotação.</p>
          </div>
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Cotação</th>
                  <th className="px-4 py-3 font-medium">Cliente</th>
                  <th className="px-4 py-3 font-medium">Operação</th>
                  <th className="px-4 py-3 text-right font-medium">Valor</th>
                  <th className="px-4 py-3 text-right font-medium">Total</th>
                  <th className="px-4 py-3 text-right font-medium">VET</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Ações</th>
                </tr>
              </thead>
              <tbody>
                {items.map((quote) => (
                  <tr key={quote.id} className="border-b border-border/60 transition-colors last:border-0 hover:bg-accent/40">
                    <td className="px-4 py-3">
                      <p className="num font-semibold">{quote.number}</p>
                      <p className="text-[11px] text-muted-foreground">{dateTimeBR(quote.created_date)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="max-w-[200px] truncate font-medium">{quote.client_name}</p>
                      <p className="num text-[11px] text-muted-foreground">{quote.client_doc || quote.client_type}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="max-w-[220px] truncate text-xs">{quote.operation_label}</p>
                      <p className="text-[11px] text-muted-foreground">{quote.gerente_nome || quote.gerente}</p>
                    </td>
                    <td className="num px-4 py-3 text-right">
                      {quote.currency_code} {num(quote.valor_me, 4)}
                    </td>
                    <td className="num px-4 py-3 text-right font-semibold">{brl(quote.total_cliente)}</td>
                    <td className="num px-4 py-3 text-right">{num(quote.vet, 4)}</td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className={cn('border text-[10px] font-semibold', STATUS_META[quote.status]?.className)}>
                        {STATUS_META[quote.status]?.label || quote.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => openQuotePdf(quote, settings).catch(() => toast.error('Falha ao abrir o PDF'))}
                          className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                          title="Baixar PDF"
                        >
                          <FileText className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => recotar(quote)}
                          className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                          title="Recotar com a taxa atual"
                        >
                          <RefreshCcw className="h-4 w-4" />
                        </button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
                              <ChevronDown className="h-4 w-4" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Alterar status</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            {STATUS_OPTIONS.filter((status) => status !== quote.status).map((status) => (
                              <DropdownMenuItem key={status} onClick={() => changeStatus(quote, status)}>
                                {STATUS_META[status].label}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {hasMore && (
          <div className="border-t border-border p-3 text-center">
            <Button variant="ghost" size="sm" onClick={loadMore} disabled={loadingMore} className="gap-2">
              {loadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Carregar mais
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}