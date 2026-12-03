import { ClienteCambio } from '@/cambio/lib/clientes';
import { useEffect, useMemo, useState } from 'react';
import { Search, Plus, Check, UserRound, Building2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { toArray } from '@/cambio/lib/data';
import { toast } from 'sonner';

const onlyDigits = (v) => String(v || '').replace(/\D/g, '');

function formatDoc(doc, type) {
  const digits = onlyDigits(doc).slice(0, type === 'PF' ? 11 : 14);
  if (type === 'PF') {
    return digits
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  }
  return digits
    .replace(/(\d{2})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1/$2')
    .replace(/(\d{4})(\d{1,2})$/, '$1-$2');
}

export default function ClientPicker({ form, update }) {
  const [clients, setClients] = useState([]);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Busca na base de clientes do portal enquanto digita (nome ou CPF/CNPJ)
  const term = (form.clientName || '').trim();
  useEffect(() => {
    let vivo = true;
    const h = setTimeout(() => {
      ClienteCambio.buscar(term).then((r) => { if (vivo) setClients(r); }).catch(() => {});
    }, 250);
    return () => { vivo = false; clearTimeout(h); };
  }, [term]);
  const suggestions = useMemo(() => clients.slice(0, 6), [clients]);

  const selectClient = (client) => {
    update({
      clientId: client.id,
      clientName: client.name,
      clientDoc: client.doc || '',
      clientEmail: client.email || '',
      clientType: client.type || 'PJ',
    });
    setOpen(false);
  };

  const saveClient = async () => {
    if (!form.clientName) {
      toast.error('Informe o nome ou razão social');
      return;
    }
    setSaving(true);
    try {
      const created = await ClienteCambio.create({
        name: form.clientName,
        doc: form.clientDoc,
        email: form.clientEmail,
        type: form.clientType,
        manager_email: '',
      });
      setClients((prev) => [created, ...prev]);
      update({ clientId: created.id });
      toast.success('Cliente salvo na carteira');
    } catch (error) {
      toast.error('Não foi possível salvar o cliente');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {['PJ', 'PF'].map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => update({ clientType: type, clientDoc: '' })}
            className={cn(
              'flex flex-1 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all',
              form.clientType === type
                ? 'border-brand/60 bg-brand/10 text-brand'
                : 'border-border text-muted-foreground hover:border-border/80 hover:text-foreground'
            )}
          >
            {type === 'PJ' ? <Building2 className="h-3.5 w-3.5" /> : <UserRound className="h-3.5 w-3.5" />}
            {type === 'PJ' ? 'Pessoa jurídica' : 'Pessoa física'}
          </button>
        ))}
      </div>

      <div className="relative">
        <Label className="mb-1.5 block text-xs text-muted-foreground">
          {form.clientType === 'PJ' ? 'Razão social' : 'Nome completo'}
        </Label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={form.clientName}
            placeholder="Buscar por nome ou CNPJ/CPF"
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            onChange={(e) => {
              update({ clientName: e.target.value, clientId: null });
              setOpen(true);
            }}
            className="h-11 pl-9"
          />
        </div>

        {open && (
          <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-border bg-popover shadow-xl">
            {suggestions.length === 0 ? (
              <div className="flex items-center justify-between gap-2 px-3 py-3">
                <p className="text-xs text-muted-foreground">Nenhum cliente cadastrado com esse nome.</p>
                <Button size="sm" variant="ghost" className="h-7 gap-1 text-xs" onClick={saveClient} disabled={saving}>
                  <Plus className="h-3 w-3" /> Cadastrar
                </Button>
              </div>
            ) : (
              suggestions.map((client) => (
                <button
                  key={client.id}
                  type="button"
                  onMouseDown={() => selectClient(client)}
                  className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors hover:bg-accent"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{client.name}</p>
                    <p className="num truncate text-[11px] text-muted-foreground">
                      {client.type} · {client.doc || 'sem documento'}
                    </p>
                  </div>
                  {form.clientId === client.id && <Check className="h-4 w-4 text-brand" />}
                </button>
              ))
            )}
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <div>
          <Label className="mb-1.5 block text-xs text-muted-foreground">
            {form.clientType === 'PJ' ? 'CNPJ' : 'CPF'}
          </Label>
          <Input
            value={form.clientDoc}
            inputMode="numeric"
            placeholder={form.clientType === 'PJ' ? '00.000.000/0000-00' : '000.000.000-00'}
            onChange={(e) => update({ clientDoc: formatDoc(e.target.value, form.clientType) })}
            className="h-11 num"
          />
        </div>
        <div>
          <Label className="mb-1.5 block text-xs text-muted-foreground">E-mail</Label>
          <Input
            value={form.clientEmail || ''}
            type="email"
            placeholder="financeiro@empresa.com"
            onChange={(e) => update({ clientEmail: e.target.value })}
            className="h-11"
          />
        </div>
        <div className="flex items-end">
          <Button
            type="button"
            variant="outline"
            className="h-11 gap-2"
            onClick={saveClient}
            disabled={saving || !form.clientName}
          >
            <Plus className="h-4 w-4" /> {form.clientId ? 'Atualizar' : 'Salvar cliente'}
          </Button>
        </div>
      </div>
    </div>
  );
}