import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getImpersonatedVendedor } from '@/lib/impersonation';
 import { base44 } from '@/api/base44Client';
import { listarTodosClientes } from '@/lib/clientesBusca';
 import { Button } from '@/components/ui/button';
 import { FileText, Filter, Download, Search, X, CheckCircle2, Clock, XCircle, MinusCircle, Users, Eye, Phone, Mail, MapPin, Save, Trash2, Edit2, ChevronRight } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
 import { format, parseISO } from 'date-fns';

 import { toast } from 'sonner';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { confirmar } from '@/lib/confirmar';
import { todayBrasilia } from '@/lib/dateUtils';
import AtalhosPeriodo from '@/components/padrao/AtalhosPeriodo';

const today = () => todayBrasilia();
const firstOfMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
};

const resultadoConfig = {
  'Positivo': { color: 'bg-emerald-100 text-emerald-700', icon: CheckCircle2 },
  'Neutro': { color: 'bg-blue-50 text-blue-600', icon: MinusCircle },
  'Negativo': { color: 'bg-red-100 text-red-600', icon: XCircle },
  'Sem resposta': { color: 'bg-gray-100 text-gray-500', icon: Clock },
};

export default function RelatorioInteracoes() {
  const [user, setUser] = useState(null);
  const [vendedor, setVendedor] = useState(null);
  const [dataInicio, setDataInicio] = useState(today());
  const [dataFim, setDataFim] = useState(today());
  const [filtroVendedor, setFiltroVendedor] = useState('todos');
  const [filtroResultado, setFiltroResultado] = useState('todos');
  const [filtroTipo, setFiltroTipo] = useState('todos');
  const [busca, setBusca] = useState('');
  const [gerandoPDF, setGerandoPDF] = useState(false);
  const [perfilCliente, setPerfilCliente] = useState(null);
  const [showSalvarClienteModal, setShowSalvarClienteModal] = useState(null);
  const [gerenteSelecionado, setGerenteSelecionado] = useState('');
  const [salvandoCliente, setSalvandoCliente] = useState(false);
  const [editandoInteracao, setEditandoInteracao] = useState(null);
  const [editInteracaoForm, setEditInteracaoForm] = useState({});
  const [salvandoInteracao, setSalvandoInteracao] = useState(false);
  const [expandedVendedores, setExpandedVendedores] = useState(new Set());
  const queryClient = useQueryClient();

  const toggleVendedor = (nome) => setExpandedVendedores(prev => {
    const next = new Set(prev);
    next.has(nome) ? next.delete(nome) : next.add(nome);
    return next;
  });

  const toggleAllVendedores = (nomes) => {
    setExpandedVendedores(prev => prev.size === nomes.length ? new Set() : new Set(nomes));
  };

  const { data: clientes = [] } = useQuery({
    queryKey: ['clientes-relatorio-perfil'],
    queryFn: () => listarTodosClientes(),
    enabled: !!user
  });

  useEffect(() => {
    const load = async () => {
      const u = await base44.auth.me().catch(() => null);
      if (!u) return;
      setUser(u);
      const isAdm = u.role === 'admin' || u.permissao_admin === true;
      const impersonado = isAdm ? getImpersonatedVendedor() : null;
      if (impersonado) {
        setVendedor(impersonado);
      } else {
        const vendedores = await base44.entities.Vendedor.filter({ email: u.email });
        if (vendedores.length > 0) setVendedor(vendedores[0]);
      }
    };
    load();
    window.addEventListener('impersonation-change', load);
    return () => window.removeEventListener('impersonation-change', load);
  }, []);

  const isAdmin = user?.role === 'admin' || user?.permissao_admin === true;

  const { data: interacoes = [], isLoading } = useQuery({
    queryKey: ['interacoes-relatorio'],
    queryFn: () => base44.entities.InteracaoCliente.list('-data_interacao'),
    enabled: !!user
  });

  const { data: vendedores = [] } = useQuery({
    queryKey: ['vendedores-relatorio'],
    queryFn: () => base44.entities.Vendedor.filter({ ativo: true }, 'nome'),
    enabled: isAdmin
  });

  const deleteInteracaoMutation = useMutation({
    mutationFn: (id) => base44.entities.InteracaoCliente.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['interacoes-relatorio']);
      toast.success('Interação removida!');
    },
    onError: () => {
      toast.error('Erro ao remover interação');
    }
  });

  const updateInteracaoMutation = useMutation({
    mutationFn: (data) => base44.entities.InteracaoCliente.update(data.id, data.updates),
    onSuccess: () => {
      queryClient.invalidateQueries(['interacoes-relatorio']);
      setEditandoInteracao(null);
      toast.success('Interação atualizada!');
    },
    onError: () => {
      toast.error('Erro ao atualizar interação');
    }
  });

  const handleDeleteInteracao = async (id) => {
    if ((await confirmar('Tem certeza que deseja remover esta interação?'))) {
      deleteInteracaoMutation.mutate(id);
    }
  };

  const handleEditarInteracao = (interacao, e) => {
    e.stopPropagation();
    const podEditar = isAdmin || interacao.vendedor_id === vendedor?.id || interacao.created_by === user?.email;
    if (!podEditar) {
      toast.error('Você pode editar apenas suas próprias interações');
      return;
    }
    setEditandoInteracao(interacao);
    setEditInteracaoForm({
      tipo: interacao.tipo,
      descricao: interacao.descricao,
      data_interacao: interacao.data_interacao,
      proximo_contato: interacao.proximo_contato || '',
      resultado: interacao.resultado
    });
  };

  const salvarEdicaoInteracao = () => {
    const podEditar = isAdmin || editandoInteracao?.vendedor_id === vendedor?.id || editandoInteracao?.created_by === user?.email;
    if (!podEditar) {
      toast.error('Você pode editar apenas suas próprias interações');
      return;
    }
    if (!editInteracaoForm.descricao?.trim()) {
      toast.error('Descrição é obrigatória');
      return;
    }
    setSalvandoInteracao(true);
    updateInteracaoMutation.mutate({
      id: editandoInteracao.id,
      updates: editInteracaoForm
    });
    setSalvandoInteracao(false);
  };

  const handleSalvarCliente = async () => {
    if (!perfilCliente || !gerenteSelecionado) {
      toast.error('Selecione um gerente');
      return;
    }
    setSalvandoCliente(true);
    try {
      const vendedorSelecionado = vendedores.find(v => v.id === gerenteSelecionado);
      await base44.entities.Cliente.create({
        nome: perfilCliente.nome,
        cpf_cnpj: perfilCliente.cpf_cnpj || '',
        telefone: perfilCliente.telefone || '',
        email: perfilCliente.email || '',
        cidade: perfilCliente.cidade || '',
        estado: perfilCliente.estado || '',
        vendedor_id: gerenteSelecionado,
        vendedor_nome: vendedorSelecionado?.nome || '',
        observacao: `Salvo do Relatório de Interações`
      });
      toast.success('Cliente salvo em Meus Clientes!');
      setShowSalvarClienteModal(null);
      setGerenteSelecionado('');
      setPerfilCliente(null);
    } catch (e) {
      toast.error('Erro ao salvar cliente');
    }
    setSalvandoCliente(false);
  };

  const interacoesFiltradas = interacoes.filter(i => {
    if (!isAdmin && vendedor && i.vendedor_id !== vendedor.id) return false;
    if (dataInicio && i.data_interacao < dataInicio) return false;
    if (dataFim && i.data_interacao > dataFim) return false;
    if (filtroVendedor !== 'todos' && i.vendedor_nome !== filtroVendedor) return false;
    if (filtroResultado !== 'todos' && i.resultado !== filtroResultado) return false;
    if (filtroTipo !== 'todos' && i.tipo !== filtroTipo) return false;
    const term = busca.toLowerCase();
    if (term && !(i.cliente_nome?.toLowerCase().includes(term) || i.descricao?.toLowerCase().includes(term) || i.vendedor_nome?.toLowerCase().includes(term))) return false;
    return true;
  });

  const resumoPorVendedor = interacoesFiltradas.reduce((acc, i) => {
    const key = i.vendedor_nome || 'Sem vendedor';
    if (!acc[key]) acc[key] = { total: 0, positivo: 0, negativo: 0, neutro: 0, semResposta: 0 };
    acc[key].total++;
    if (i.resultado === 'Positivo') acc[key].positivo++;
    if (i.resultado === 'Negativo') acc[key].negativo++;
    if (i.resultado === 'Neutro') acc[key].neutro++;
    if (i.resultado === 'Sem resposta') acc[key].semResposta++;
    return acc;
  }, {});

  const tipos = [...new Set(interacoes.map(i => i.tipo).filter(Boolean))];
  const dadosPorTipo = tipos.map(tipo => ({
    tipo,
    quantidade: interacoesFiltradas.filter(i => i.tipo === tipo).length
  })).sort((a, b) => b.quantidade - a.quantidade);

  const maxTipo = dadosPorTipo[0]?.quantidade || 1;

  const abrirPerfil = (interacao, e) => {
    e.stopPropagation();
    const c = clientes.find(c => c.id === interacao.cliente_id);
    setPerfilCliente(c || { nome: interacao.cliente_nome, id: interacao.cliente_id });
  };

  const gerarRelatorioEmTela = () => {
    const vendedoresLista = isAdmin
      ? [...new Set(interacoesFiltradas.map(i => i.vendedor_nome).filter(Boolean))].sort()
      : [vendedor?.nome].filter(Boolean);

    const resumoRows = vendedoresLista.map(v => {
      const ints = interacoesFiltradas.filter(i => i.vendedor_nome === v);
      const pos = ints.filter(i => i.resultado === 'Positivo').length;
      const neu = ints.filter(i => i.resultado === 'Neutro').length;
      const neg = ints.filter(i => i.resultado === 'Negativo').length;
      const sr = ints.filter(i => i.resultado === 'Sem resposta').length;
      const pct = ints.length > 0 ? Math.round((pos / ints.length) * 100) : 0;
      return `<tr>
        <td>${v}</td>
        <td style="text-align:center">${ints.length}</td>
        <td style="text-align:center;color:#10b981;font-weight:bold">${pos}</td>
        <td style="text-align:center;color:#3b82f6">${neu}</td>
        <td style="text-align:center;color:#ef4444">${neg}</td>
        <td style="text-align:center;color:#9ca3af">${sr}</td>
        <td style="text-align:center;font-weight:bold;color:${pct >= 60 ? '#10b981' : pct >= 30 ? '#f59e0b' : '#ef4444'}">${pct}%</td>
      </tr>`;
    }).join('');

    // Canal de Contato
    const tiposData = tipos.map(tipo => ({
      tipo,
      quantidade: interacoesFiltradas.filter(i => i.tipo === tipo).length
    })).sort((a, b) => b.quantidade - a.quantidade).filter(d => d.quantidade > 0);
    const maxQ = tiposData[0]?.quantidade || 1;
    const totalInts = interacoesFiltradas.length || 1;
    const canalRows = tiposData.map(d => {
      const pct = Math.round((d.quantidade / maxQ) * 100);
      const pctTotal = Math.round((d.quantidade / totalInts) * 100);
      return `<tr>
        <td style="width:120px;font-weight:500">${d.tipo}</td>
        <td style="width:100%;padding:0 12px">
          <div style="background:#e5e7eb;border-radius:4px;height:10px;width:100%">
            <div style="background:#1a3150;border-radius:4px;height:10px;width:${pct}%"></div>
          </div>
        </td>
        <td style="text-align:right;color:#6b7280;width:40px">${pctTotal}%</td>
        <td style="text-align:right;font-weight:bold;width:30px">${d.quantidade}</td>
      </tr>`;
    }).join('');

    // Produtividade por Vendedor
    const prodRows = Object.entries(resumoPorVendedor)
      .sort((a, b) => b[1].total - a[1].total)
      .map(([nome, d]) => {
        const pctPos = d.total > 0 ? Math.round((d.positivo / d.total) * 100) : 0;
        const pctNeu = d.total > 0 ? Math.round((d.neutro / d.total) * 100) : 0;
        const pctNeg = d.total > 0 ? Math.round((d.negativo / d.total) * 100) : 0;
        const initial = nome.charAt(0).toUpperCase();
        return `<tr>
          <td style="width:32px">
            <div style="width:28px;height:28px;border-radius:50%;background:#1a3150;color:white;display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:12px;text-align:center;line-height:28px">${initial}</div>
          </td>
          <td style="font-weight:600;text-transform:uppercase;font-size:11px;padding:4px 8px">${nome}</td>
          <td style="padding:4px 8px;width:200px">
            <div style="display:flex;height:8px;border-radius:4px;overflow:hidden;background:#e5e7eb">
              <div style="width:${pctPos + pctNeu}%;background:#3b82f6"></div>
              <div style="width:${pctNeg}%;background:#f87171"></div>
            </div>
          </td>
          <td style="text-align:right;font-weight:bold;width:30px">${d.total}</td>
          <td style="text-align:right;color:#ef4444;width:40px">${pctNeg}%</td>
        </tr>`;
      }).join('');

    const periodoLabel = `${dataInicio ? format(parseISO(dataInicio), 'dd/MM/yyyy') : '—'} a ${dataFim ? format(parseISO(dataFim), 'dd/MM/yyyy') : '—'}`;

    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>Relatório de Interações</title>
    <style>
      body { font-family: Arial, sans-serif; font-size: 12px; color: #1a1a1a; padding: 20px; }
      h1 { color: #0f1e35; font-size: 18px; margin-bottom: 4px; }
      h2 { color: #1a3150; font-size: 14px; margin-top: 24px; margin-bottom: 8px; }
      .sub { color: #666; font-size: 11px; margin-bottom: 16px; }
      .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: 8px; }
      .card { border: 1px solid #e5e7eb; border-radius: 10px; padding: 16px; }
      .card-title { font-size: 12px; font-weight: 700; color: #374151; margin-bottom: 12px; text-transform: uppercase; letter-spacing: 0.05em; }
      table { width: 100%; border-collapse: collapse; }
      th { background: #0f1e35; color: white; padding: 8px 10px; text-align: left; font-size: 11px; }
      td { padding: 7px 10px; border-bottom: 1px solid #e5e7eb; font-size: 11px; vertical-align: middle; }
      tr:nth-child(even) td { background: #f9fafb; }
      .chart-table td { border: none; padding: 5px 4px; background: transparent !important; }
      @media print { button { display: none; } }
    </style></head><body>
    <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;padding-bottom:10px;margin-bottom:14px;border-bottom:2px solid #0B111C"><div style="display:flex;align-items:center;gap:10px"><img src="${window.location.origin}/marca/simbolo.png" style="height:38px;width:38px" alt=""><div><div style="font-weight:800;font-size:15px;color:#0B111C">Villela Exchange</div><div style="font-size:11px;color:#64748b">Uma vertical do Grupo Villela</div></div></div><img src="${window.location.origin}/marca/grupo-villela.png" style="height:36px" alt="Grupo Villela"></div><h1>Relatório de Interações</h1>
    <p class="sub">Período: ${periodoLabel} · ${filtroVendedor !== 'todos' ? `Vendedor: ${filtroVendedor} · ` : ''}Gerado em: ${format(new Date(), 'dd/MM/yyyy HH:mm')}</p>
    <button onclick="window.print()" style="padding:6px 16px;background:#0f1e35;color:white;border:none;border-radius:6px;cursor:pointer;margin-bottom:16px;">Imprimir / Salvar PDF</button>

    <h2>Resumo por Vendedor</h2>
    <table><thead><tr><th>Vendedor</th><th style="text-align:center">Total</th><th style="text-align:center">Positivas</th><th style="text-align:center">Neutras</th><th style="text-align:center">Negativas</th><th style="text-align:center">Sem Resposta</th><th style="text-align:center">% Positivo</th></tr></thead>
    <tbody>${resumoRows}</tbody></table>

    <div class="grid2">
      <div class="card">
        <div class="card-title">Canal de Contato</div>
        <table class="chart-table"><tbody>${canalRows}</tbody></table>
      </div>
      <div class="card">
        <div class="card-title">Produtividade por Vendedor</div>
        <table class="chart-table"><tbody>${prodRows}</tbody></table>
        <div style="margin-top:10px;display:flex;gap:16px;font-size:10px;color:#6b7280">
          <span><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#3b82f6;margin-right:4px"></span>Positivo/Neutro</span>
          <span><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#f87171;margin-right:4px"></span>Negativo</span>
        </div>
      </div>
    </div>
    </body></html>`;

    const janela = window.open('', '_blank');
    janela.document.write(html);
    janela.document.close();
  };

  const gerarPDF = async () => {
    setGerandoPDF(true);
    try {
      const response = await base44.functions.invoke('relatorioInteracoesPDF', {
        dataInicio,
        dataFim,
        filtroVendedor: filtroVendedor === 'todos' ? null : filtroVendedor,
        filtroResultado: filtroResultado === 'todos' ? null : filtroResultado,
        filtroTipo: filtroTipo === 'todos' ? null : filtroTipo,
        busca: busca || null,
        vendedorId: isAdmin ? null : vendedor?.id,
      });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `relatorio-interacoes-${todayBrasilia()}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Relatório gerado!');
    } catch (e) {
      toast.error('Erro ao gerar PDF');
    }
    setGerandoPDF(false);
  };

  if (!user) return (

    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="w-8 h-8 border-2 border-[#1a3150] border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <>
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto space-y-5">

        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Relatório de Interações</h1>
            <p className="text-sm text-gray-500 mt-1">Acompanhe o desempenho de suas interações com clientes</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-xs text-gray-500">Total no período</p>
              <p className="text-2xl font-bold text-[#0f1e35]">{interacoesFiltradas.length}</p>
            </div>
            <Button
              onClick={gerarRelatorioEmTela}
              disabled={interacoesFiltradas.length === 0}
              variant="outline"
              className="border-[#0f1e35] text-[#0f1e35]"
            >
              <FileText className="w-4 h-4 mr-2" />
              Relatório em Tela
            </Button>
            <Button
              onClick={gerarPDF}
              disabled={gerandoPDF || interacoesFiltradas.length === 0}
              className="bg-[#0f1e35] hover:bg-[#1a3150] text-white"
            >
              {gerandoPDF ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
              ) : (
                <Download className="w-4 h-4 mr-2" />
              )}
              Exportar PDF
            </Button>
          </div>
        </div>

        {/* Filtros em linha horizontal */}
        <div className="flex items-end gap-3 flex-wrap">
          <div className="vx-linha-periodo"><AtalhosPeriodo inicio={dataInicio} fim={dataFim} onChange={(i, f) => { setDataInicio(i); setDataFim(f); }} /></div>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Data início</label>
            <input type="date" value={dataInicio} onChange={e => setDataInicio(e.target.value)}
              className="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#1a3150]" />
          </div>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Data fim</label>
            <input type="date" value={dataFim} onChange={e => setDataFim(e.target.value)}
              className="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#1a3150]" />
          </div>
          {isAdmin && (
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Vendedor</label>
              <select value={filtroVendedor} onChange={e => setFiltroVendedor(e.target.value)}
                className="px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-[#1a3150]">
                <option value="todos">Todos Vendedores</option>
                {vendedores.map(v => <option key={v.id}>{v.nome}</option>)}
              </select>
            </div>
          )}
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Resultado</label>
            <select value={filtroResultado} onChange={e => setFiltroResultado(e.target.value)}
              className="px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-[#1a3150]">
              <option value="todos">Todos Resultados</option>
              {['Positivo','Neutro','Negativo','Sem resposta'].map(r => <option key={r}>{r}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Tipo</label>
            <select value={filtroTipo} onChange={e => setFiltroTipo(e.target.value)}
              className="px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-[#1a3150]">
              <option value="todos">Todos Tipos</option>
              {tipos.map(t => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div className="flex-1">
            <label className="text-xs text-gray-500 mb-1 block">Busca</label>
            <div className="flex items-center gap-2 border border-gray-200 rounded-lg px-3">
              <Search className="w-4 h-4 text-gray-400 flex-shrink-0" />
              <input type="text" value={busca} onChange={e => setBusca(e.target.value)}
                placeholder="Cliente, vendedor, descrição..."
                className="flex-1 py-2 text-sm outline-none bg-transparent" />
              {busca && <button onClick={() => setBusca('')}><X className="w-3.5 h-3.5 text-gray-400" /></button>}
            </div>
          </div>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Total de Interações', value: interacoesFiltradas.length, icon: FileText, base: 'bg-[#0f1e35]', hover: 'hover:bg-[#1a3150]', text: 'text-white', iconBg: 'bg-white/10', iconColor: 'text-white' },
            { label: 'Positivas', value: interacoesFiltradas.filter(i => i.resultado === 'Positivo').length, icon: CheckCircle2, base: 'bg-white border border-emerald-100', hover: 'hover:bg-emerald-50 hover:border-emerald-300 hover:shadow-emerald-100', text: 'text-emerald-700', iconBg: 'bg-emerald-50', iconColor: 'text-emerald-500' },
            { label: 'Negativas', value: interacoesFiltradas.filter(i => i.resultado === 'Negativo').length, icon: XCircle, base: 'bg-white border border-red-100', hover: 'hover:bg-red-50 hover:border-red-300 hover:shadow-red-100', text: 'text-red-600', iconBg: 'bg-red-50', iconColor: 'text-red-400' },
            { label: 'Sem Resposta', value: interacoesFiltradas.filter(i => i.resultado === 'Sem resposta').length, icon: Clock, base: 'bg-white border border-gray-200', hover: 'hover:bg-gray-50 hover:border-gray-300 hover:shadow-gray-100', text: 'text-gray-600', iconBg: 'bg-gray-100', iconColor: 'text-gray-400' },
          ].map(kpi => {
            const Icon = kpi.icon;
            return (
              <div key={kpi.label} className={`rounded-xl px-4 py-3 shadow-sm flex items-center justify-between gap-2 cursor-default transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 ${kpi.base} ${kpi.hover}`}>
                <div>
                  <p className={`text-[11px] font-medium mb-0.5 opacity-70 ${kpi.text}`}>{kpi.label}</p>
                  <p className={`text-2xl font-bold leading-none ${kpi.text}`}>{kpi.value}</p>
                  {interacoesFiltradas.length > 0 && (
                    <p className={`text-[10px] mt-1 opacity-50 ${kpi.text}`}>
                      {Math.round((kpi.value / interacoesFiltradas.length) * 100)}% do total
                    </p>
                  )}
                </div>
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 transition-all duration-200 ${kpi.iconBg}`}>
                  <Icon className={`w-4 h-4 ${kpi.iconColor}`} />
                </div>
              </div>
            );
          })}
        </div>

        {/* Painéis */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Canal de Contato */}
          {dadosPorTipo.length > 0 && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="px-5 py-3 border-b border-gray-100 flex items-center gap-2">
                <FileText className="w-4 h-4 text-gray-400" />
                <h3 className="text-sm font-semibold text-gray-700">Canal de Contato</h3>
              </div>
              <div className="p-4 space-y-2">
                {dadosPorTipo.map(d => {
                  const pct = maxTipo > 0 ? Math.round((d.quantidade / maxTipo) * 100) : 0;
                  const pctTotal = interacoesFiltradas.length > 0 ? Math.round((d.quantidade / interacoesFiltradas.length) * 100) : 0;
                  return (
                    <div key={d.tipo} className="flex items-center gap-3 py-1.5 hover:bg-gray-50 px-2 rounded-lg transition cursor-default">
                      <span className="w-20 text-sm text-gray-700 font-medium truncate flex-shrink-0">{d.tipo}</span>
                      <div className="flex-1 bg-gray-100 rounded-full h-2">
                        <div className="bg-[#1a3150] h-2 rounded-full transition-all" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-xs text-gray-400 w-8 text-right flex-shrink-0">{pctTotal}%</span>
                      <span className="text-sm font-bold text-gray-800 w-6 text-right flex-shrink-0">{d.quantidade}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Produtividade por Vendedor */}
          {isAdmin && Object.keys(resumoPorVendedor).length > 0 && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="px-5 py-3 border-b border-gray-100 flex items-center gap-2">
                <Users className="w-4 h-4 text-gray-400" />
                <h3 className="text-sm font-semibold text-gray-700">Produtividade por Vendedor</h3>
              </div>
              <div className="p-4 space-y-3 max-h-80 overflow-y-auto">
                {Object.entries(resumoPorVendedor)
                  .sort((a, b) => b[1].total - a[1].total)
                  .map(([nome, d]) => {
                    const pctPos = d.total > 0 ? Math.round((d.positivo / d.total) * 100) : 0;
                    const pctNeg = d.total > 0 ? Math.round((d.negativo / d.total) * 100) : 0;
                    const pctNeu = d.total > 0 ? Math.round((d.neutro / d.total) * 100) : 0;
                    return (
                      <div key={nome} className="flex items-center gap-3 hover:bg-gray-50 px-2 py-1.5 rounded-lg transition cursor-default">
                        <div className="w-7 h-7 rounded-full bg-[#1a3150] flex items-center justify-center text-white font-bold text-xs flex-shrink-0">
                          {nome.charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-gray-800 uppercase truncate">{nome}</p>
                          <div className="flex items-center gap-0.5 mt-1 h-2">
                            <div className="bg-blue-500 h-2 rounded-l" style={{ width: `${pctPos + pctNeu}%` }} />
                            <div className="bg-red-400 h-2 rounded-r" style={{ width: `${pctNeg}%` }} />
                            {(pctPos + pctNeu + pctNeg) < 100 && <div className="bg-gray-100 h-2 flex-1 rounded-r" />}
                          </div>
                        </div>
                        <span className="text-sm font-bold text-gray-800 flex-shrink-0 w-6 text-right">{d.total}</span>
                        <span className="text-xs text-red-500 flex-shrink-0 w-8 text-right">{pctNeg}%</span>
                      </div>
                    );
                  })}
              </div>
              <div className="px-5 py-2 border-t border-gray-50 flex items-center gap-4">
                <span className="flex items-center gap-1.5 text-[10px] text-gray-500"><span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block" />Positivo</span>
                <span className="flex items-center gap-1.5 text-[10px] text-gray-500"><span className="w-2.5 h-2.5 rounded-full bg-blue-300 inline-block" />Neutro</span>
                <span className="flex items-center gap-1.5 text-[10px] text-gray-500"><span className="w-2.5 h-2.5 rounded-full bg-red-400 inline-block" />Negativo</span>
              </div>
            </div>
          )}
        </div>

        {/* Detalhamento agrupado por usuário */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-700">Detalhamento por Usuário ({interacoesFiltradas.length} registros)</h3>
            {(() => {
              const nomes = [...new Set(interacoesFiltradas.map(i => i.vendedor_nome || 'Sem vendedor'))];
              return nomes.length > 0 ? (
                <button onClick={() => toggleAllVendedores(nomes)} className="text-xs text-[#1a3150] hover:underline font-medium">
                  {expandedVendedores.size === nomes.length ? 'Retrair todos' : 'Expandir todos'}
                </button>
              ) : null;
            })()}
          </div>
          {isLoading ? (
            <div className="py-16 flex justify-center"><div className="w-7 h-7 border-2 border-[#1a3150] border-t-transparent rounded-full animate-spin" /></div>
          ) : interacoesFiltradas.length === 0 ? (
            <div className="py-16 text-center text-gray-400">
              <FileText className="w-10 h-10 mx-auto mb-2 text-gray-200" />
              <p className="text-sm">Nenhuma interação encontrada</p>
            </div>
          ) : (() => {
            const grupos = {};
            interacoesFiltradas.forEach(i => {
              const key = i.vendedor_nome || 'Sem vendedor';
              if (!grupos[key]) grupos[key] = [];
              grupos[key].push(i);
            });
            const nomesOrdenados = Object.keys(grupos).sort();
            return (
              <div className="divide-y divide-gray-100">
                {nomesOrdenados.map(vendedorNome => {
                  const ints = grupos[vendedorNome];
                  const isOpen = expandedVendedores.has(vendedorNome);
                  const positivos = ints.filter(i => i.resultado === 'Positivo').length;
                  const negativos = ints.filter(i => i.resultado === 'Negativo').length;
                  const semResposta = ints.filter(i => i.resultado === 'Sem resposta').length;
                  const pctPositivo = ints.length > 0 ? Math.round((positivos / ints.length) * 100) : 0;
                  return (
                    <div key={vendedorNome}>
                      <button
                        onClick={() => toggleVendedor(vendedorNome)}
                        className="w-full flex items-center gap-4 px-5 py-4 hover:bg-gray-50 transition text-left group"
                      >
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0 transition ${
                          isOpen ? 'bg-[#0f1e35]' : 'bg-[#1a3150]'
                        }`}>
                          {vendedorNome.charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-gray-900 text-sm">{vendedorNome}</span>
                            <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{ints.length} interação{ints.length !== 1 ? 'ões' : ''}</span>
                            <span className="text-xs bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full">{positivos} positivas</span>
                            {negativos > 0 && <span className="text-xs bg-red-50 text-red-600 px-2 py-0.5 rounded-full">{negativos} negativas</span>}
                            {semResposta > 0 && <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">{semResposta} s/ resposta</span>}
                          </div>
                          <div className="flex items-center gap-2 mt-1.5">
                            <div className="w-32 bg-gray-100 rounded-full h-1.5">
                              <div className="bg-emerald-500 h-1.5 rounded-full transition-all" style={{ width: `${pctPositivo}%` }} />
                            </div>
                            <span className="text-[10px] text-gray-400">{pctPositivo}% positivo</span>
                          </div>
                        </div>
                        <ChevronRight className={`w-4 h-4 text-gray-400 flex-shrink-0 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
                      </button>
                      {isOpen && (
                        <div className="border-t border-gray-50 bg-[#0B111C]/40">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b border-gray-100">
                                <th className="px-6 py-2.5 text-left text-[10px] font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap">Data</th>
                                <th className="px-4 py-2.5 text-left text-[10px] font-semibold text-gray-500 uppercase tracking-wider">Cliente</th>
                                <th className="px-4 py-2.5 text-left text-[10px] font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap">Tipo</th>
                                <th className="px-4 py-2.5 text-left text-[10px] font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap">Resultado</th>
                                <th className="px-4 py-2.5 text-left text-[10px] font-semibold text-gray-500 uppercase tracking-wider">Descrição</th>
                                <th className="px-4 py-2.5 text-left text-[10px] font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap">Próx. Contato</th>
                                <th className="px-4 py-2.5 text-left text-[10px] font-semibold text-gray-500 uppercase tracking-wider">Ações</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                              {ints.sort((a, b) => b.data_interacao?.localeCompare(a.data_interacao)).map(i => {
                                const res = resultadoConfig[i.resultado] || resultadoConfig['Neutro'];
                                const ResIcon = res.icon;
                                return (
                                  <tr key={i.id} onClick={() => {
                                    setEditandoInteracao(i);
                                    setEditInteracaoForm({ tipo: i.tipo, descricao: i.descricao, data_interacao: i.data_interacao, proximo_contato: i.proximo_contato || '', resultado: i.resultado });
                                  }} className="hover:bg-[#17223A] transition cursor-pointer">
                                    <td className="px-6 py-3 text-xs text-gray-500 whitespace-nowrap">
                                      {i.data_interacao ? format(parseISO(i.data_interacao), 'dd/MM/yyyy') : '—'}
                                    </td>
                                    <td className="px-4 py-3 text-xs font-medium text-gray-800 max-w-[180px] truncate">{i.cliente_nome}</td>
                                    <td className="px-4 py-3 text-xs text-gray-600 whitespace-nowrap">{i.tipo}</td>
                                    <td className="px-4 py-3">
                                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium flex items-center gap-0.5 w-fit ${res.color}`}>
                                        <ResIcon className="w-2.5 h-2.5" />{i.resultado}
                                      </span>
                                    </td>
                                    <td className="px-4 py-3 text-xs text-gray-600 max-w-xs truncate">{i.descricao}</td>
                                    <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">
                                      {i.resultado === 'Negativo' ? <span className="text-gray-300">—</span> : (i.proximo_contato ? format(parseISO(i.proximo_contato), 'dd/MM/yyyy') : '—')}
                                    </td>
                                    <td className="px-4 py-3 flex items-center gap-1">
                                      <button onClick={(e) => abrirPerfil(i, e)} className="p-1.5 hover:bg-gray-100 rounded-lg text-gray-300 hover:text-[#1a3150] transition" title="Ver perfil">
                                        <Eye className="w-3.5 h-3.5" />
                                      </button>
                                      <button onClick={(e) => handleEditarInteracao(i, e)} className="p-1.5 hover:bg-blue-50 rounded-lg text-gray-300 hover:text-blue-600 transition" title="Editar">
                                        <Edit2 className="w-3.5 h-3.5" />
                                      </button>
                                      <button onClick={(e) => { e.stopPropagation(); handleDeleteInteracao(i.id); }} disabled={deleteInteracaoMutation.isPending} className="p-1.5 hover:bg-red-50 rounded-lg text-gray-300 hover:text-red-500 transition" title="Excluir">
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>

      </div>
    </div>

    {/* Modal Editar Interação */}
    {editandoInteracao && (
      <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h3 className="font-semibold text-gray-900">Editar Interação</h3>
            <button onClick={() => setEditandoInteracao(null)} className="p-1.5 hover:bg-gray-100 rounded-lg"><X className="w-4 h-4" /></button>
          </div>
          <div className="p-6 space-y-3">
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Tipo</label>
              <select value={editInteracaoForm.tipo} onChange={e => setEditInteracaoForm(p => ({ ...p, tipo: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-[#1a3150]">
                {['Ligação','WhatsApp','E-mail','Reunião','Visita','Outro'].map(t => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Resultado</label>
              <select value={editInteracaoForm.resultado} onChange={e => setEditInteracaoForm(p => ({ ...p, resultado: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-[#1a3150]">
                {['Positivo','Neutro','Negativo','Sem resposta'].map(r => <option key={r}>{r}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Data</label>
              <input type="date" value={editInteracaoForm.data_interacao} onChange={e => setEditInteracaoForm(p => ({ ...p, data_interacao: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-[#1a3150]" />
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Próximo contato</label>
              <input type="date" value={editInteracaoForm.proximo_contato} disabled={editInteracaoForm.resultado === 'Negativo'} onChange={e => setEditInteracaoForm(p => ({ ...p, proximo_contato: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-[#1a3150] disabled:opacity-40 disabled:cursor-not-allowed" />
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">Descrição *</label>
              <textarea value={editInteracaoForm.descricao} onChange={e => setEditInteracaoForm(p => ({ ...p, descricao: e.target.value }))}
                rows={3} placeholder="Descrição da interação..."
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-[#1a3150] resize-none" />
            </div>
          </div>
          <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-2">
            <button onClick={() => setEditandoInteracao(null)} className="px-4 py-2 text-sm border border-gray-200 rounded-lg hover:bg-gray-50">Cancelar</button>
            <button onClick={salvarEdicaoInteracao} disabled={salvandoInteracao} className="px-4 py-2 text-sm bg-[#0f1e35] text-white rounded-lg hover:bg-[#1a3150]">
              {salvandoInteracao ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </div>
      </div>
    )}

    {/* Modal perfil cliente */}
    {perfilCliente && (
      <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h3 className="font-semibold text-gray-900">Perfil do Cliente</h3>
            <button onClick={() => setPerfilCliente(null)} className="p-1.5 hover:bg-gray-100 rounded-lg"><X className="w-4 h-4" /></button>
          </div>
          <div className="p-6 space-y-3">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-12 h-12 rounded-full bg-[#0f1e35] flex items-center justify-center text-white font-bold text-lg">
                {(perfilCliente.nome || '?').charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="font-semibold text-gray-900">{perfilCliente.nome}</p>
                {perfilCliente.origem === 'lead' && <span className="text-[10px] bg-amber-100 text-amber-700 font-semibold px-2 py-0.5 rounded-full">🎯 Lead</span>}
                {perfilCliente.origem === 'lead_convertido' && <span className="text-[10px] bg-emerald-100 text-emerald-700 font-semibold px-2 py-0.5 rounded-full">✅ Convertido</span>}
              </div>
            </div>
            {[
              { icon: FileText, label: 'CPF / CNPJ', value: perfilCliente.cpf_cnpj },
              { icon: Phone, label: 'Telefone', value: perfilCliente.telefone },
              { icon: Mail, label: 'E-mail', value: perfilCliente.email },
              { icon: MapPin, label: 'Cidade / UF', value: [perfilCliente.cidade, perfilCliente.estado].filter(Boolean).join(' / ') },
              { icon: Users, label: 'Gerente', value: perfilCliente.vendedor_nome },
            ].map(({ icon: Icon, label, value }) => value ? (
              <div key={label} className="flex items-center gap-3">
                <Icon className="w-4 h-4 text-gray-400 flex-shrink-0" />
                <div>
                  <p className="text-[10px] text-gray-400">{label}</p>
                  <p className="text-sm text-gray-800">{value}</p>
                </div>
              </div>
            ) : null)}
            {!perfilCliente.cpf_cnpj && !perfilCliente.telefone && !perfilCliente.email && (
              <p className="text-xs text-amber-600 bg-amber-50 rounded-xl p-3">Cadastro incompleto — sem CPF/CNPJ, telefone ou e-mail.</p>
            )}
          </div>
          <div className="pt-3 border-t border-gray-100 flex justify-end">
            <Button 
              size="sm" 
              onClick={() => {
                setShowSalvarClienteModal(perfilCliente);
                setGerenteSelecionado(vendedor?.id || '');
              }}
              className="bg-[#0f1e35] hover:bg-[#1a3150] text-white gap-2"
            >
              <Save className="w-3.5 h-3.5" />
              Salvar em Meus Clientes
            </Button>
          </div>
        </div>
      </div>
    )}

    {/* Modal salvar cliente em Meus Clientes */}
    {showSalvarClienteModal && (
      <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h3 className="font-semibold text-gray-900">Selecionar Gerente</h3>
            <button onClick={() => { setShowSalvarClienteModal(null); setGerenteSelecionado(''); }} className="p-1.5 hover:bg-gray-100 rounded-lg">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-6 space-y-4">
            <p className="text-sm text-gray-600">
              Qual gerente será responsável por este cliente?
            </p>
            <select 
              value={gerenteSelecionado} 
              onChange={e => setGerenteSelecionado(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none focus:border-[#1a3150]"
            >
              <option value="">Selecione um gerente...</option>
              {vendedores.map(v => <option key={v.id} value={v.id}>{v.nome}</option>)}
            </select>
          </div>
          <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-2">
            <Button variant="outline" onClick={() => { setShowSalvarClienteModal(null); setGerenteSelecionado(''); }}>Cancelar</Button>
            <Button 
              onClick={handleSalvarCliente} 
              disabled={!gerenteSelecionado || salvandoCliente}
              className="bg-[#0f1e35] hover:bg-[#1a3150]"
            >
              {salvandoCliente ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
              Salvar
            </Button>
          </div>
        </div>
      </div>
    )}
    </>
  );
}