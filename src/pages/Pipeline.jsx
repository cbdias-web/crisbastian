import React, { useState, useEffect, useRef } from 'react';
import { todayBrasilia, isoNowBrasilia } from '@/lib/dateUtils';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Plus, X, Pencil, Trash2, FileText, ShoppingCart, UserPlus, Check, DollarSign, CalendarClock, LayoutList, Settings, ScrollText, CalendarPlus, AlertTriangle } from 'lucide-react';
import { gerarRelatorioVencidosPDF } from '@/lib/relatorioPipelineVencidos';
import { filtrarGerentesConsulta, ehGerenteConsulta } from '@/lib/gerentesConsulta';
import { mesmoNome } from '@/lib/nomes';
import { listarTodosClientes } from '@/lib/clientesBusca';
import ParcelasVincendasModal from '@/components/parcelas/ParcelasVincendasModal';
import CampoMoeda from '@/components/ui/campo-moeda';
import CampoMascara from '@/components/ui/campo-mascara';
import AgendaMeetModal from '@/components/agenda/AgendaMeetModal';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useNavigate } from 'react-router-dom';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { usaNovoPortal } from '@/lib/novoPortal';
import { CELULAS, JORNADAS, celulaDoProdutoPipeline } from '@/lib/celulas';
import { confirmar } from '@/lib/confirmar';
import AtalhosPeriodo from '@/components/padrao/AtalhosPeriodo';

const TEMPERATURAS = [
  { value: 'Frio', dot: 'bg-blue-500', emoji: '🧊' },
  { value: 'Morno', dot: 'bg-yellow-500', emoji: '🌤️' },
  { value: 'Quente', dot: 'bg-orange-500', emoji: '🔥' },
  { value: 'Fechado', dot: 'bg-emerald-500', emoji: '✅' },
  { value: 'Perdido', dot: 'bg-red-400', emoji: '❌' },
];

const ORIGENS = ['Carteira', 'Lead', 'Indicação', 'Prospecção Ativa', 'Outro'];

const fmtVal = (v) => v?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) ?? 'R$ 0,00';
const fmtDate = (d) => d ? format(new Date(d + 'T00:00:00'), 'dd/MM/yyyy') : '—';

const EMPTY = {
  cliente_nome: '', cliente_cpf_cnpj: '', cliente_telefone: '', cliente_id: '',
  produto: '', valor_estimado: '', data_prevista: '', temperatura: 'Frio',
  descricao: '', origem: 'Prospecção Ativa', proximo_contato: '', observacao: '',
  vendedor_id: '', vendedor_nome: '',
  tipo_contato: 'Ligação', resultado_contato: 'Neutro', data_contato: todayBrasilia(),
};

// ── Componente de busca de cliente com autocomplete ──────────────────────────
function ClienteSearch({ clientes, form, setForm }) {
  const [query, setQuery] = useState(form.cliente_nome || '');
  const [open, setOpen] = useState(false);
  const [novoCliente, setNovoCliente] = useState(false);
  const ref = useRef(null);

  // Só sincroniza quando o form é resetado (cliente_nome vai a '')
  useEffect(() => {
    if (!form.cliente_nome) setQuery('');
  }, [form.cliente_nome]);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const filtered = query.length >= 2
    ? clientes.filter(c =>
        c.nome?.toLowerCase().includes(query.toLowerCase()) ||
        (c.cpf_cnpj && c.cpf_cnpj.includes(query))
      ).slice(0, 10)
    : [];

  const selectCliente = (c) => {
    setQuery(c.nome);
    setForm(f => ({
      ...f,
      cliente_nome: c.nome,
      cliente_id: c.id,
      cliente_cpf_cnpj: c.cpf_cnpj || f.cliente_cpf_cnpj,
      cliente_telefone: c.telefone || f.cliente_telefone,
    }));
    setOpen(false);
    setNovoCliente(false);
  };

  const handleInput = (e) => {
    const val = e.target.value;
    setQuery(val);
    setForm(f => ({ ...f, cliente_nome: val, cliente_id: '' }));
    setOpen(true);
    setNovoCliente(false);
  };

  const handleNovoCliente = () => {
    setNovoCliente(true);
    setOpen(false);
  };

  return (
    <div ref={ref} className="relative">
      <div className="relative">
        <input
          value={query}
          onChange={handleInput}
          onFocus={() => query.length >= 2 && setOpen(true)}
          placeholder="Busque ou digite o nome do cliente"
          required
          className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-[#1a3150]"
        />
        {form.cliente_id && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-emerald-500">
            <Check className="w-4 h-4" />
          </span>
        )}
      </div>

      {open && query.length >= 2 && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
          {filtered.length > 0 ? (
            filtered.slice(0, 8).map(c => (
              <button key={c.id} type="button" onClick={() => selectCliente(c)}
                className="w-full text-left px-3 py-2.5 hover:bg-blue-50 transition text-sm border-b border-gray-50 last:border-0">
                <p className="font-medium text-gray-800">{c.nome}</p>
                {c.cpf_cnpj && <p className="text-[10px] text-gray-400">{c.cpf_cnpj}</p>}
              </button>
            ))
          ) : (
            <div className="px-3 py-2.5 text-sm text-gray-400 text-center">
              Nenhum cliente encontrado
            </div>
          )}
          <button type="button" onClick={handleNovoCliente}
            className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-blue-600 hover:bg-blue-50 transition border-t border-gray-100 font-medium">
            <UserPlus className="w-3.5 h-3.5" /> Inserir como novo cliente
          </button>
        </div>
      )}

      {novoCliente && (
        <div className="mt-2 bg-blue-50 border border-blue-100 rounded-xl px-3 py-2 flex items-center gap-2">
          <UserPlus className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
          <p className="text-xs text-blue-700">
            <strong>"{query}"</strong> será salvo como novo cliente na base ao confirmar.
          </p>
        </div>
      )}
    </div>
  );
}

export default function Pipeline() {
  const [user, setUser] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [filtroTemp, setFiltroTemp] = useState('Todos');
  const [filtroVendedor, setFiltroVendedor] = useState('Todos');
  const [filtroProduto, setFiltroProduto] = useState('Todos');
  const [filtroDataInicio, setFiltroDataInicio] = useState('');
  const [filtroDataFim, setFiltroDataFim] = useState('');
  const [busca, setBusca] = useState('');
  const [convertendo, setConvertendo] = useState(null);
  const [recebenndoParcela, setRecebenndoParcela] = useState(null);
  const [modalReceber, setModalReceber] = useState(null); // parcela a receber
  const [recebimentoForm, setRecebimentoForm] = useState({ data: '', valor: '' });
  const [aba, setAba] = useState('pipeline'); // 'pipeline' | 'parcelas'
  const [showParcelasModal, setShowParcelasModal] = useState(false);
  const [sincronizando, setSincronizando] = useState(false);
  const [editandoProduto, setEditandoProduto] = useState(null); // negócio_id que está sendo editado
  const [produtoTemp, setProdutoTemp] = useState('');
  const [agendaModal, setAgendaModal] = useState(null); // negócio para agendar
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {});
  }, []);

  const isAdmin = user?.role === 'admin' || user?.permissao_admin === true;

  const { data: negociosRaw = [] } = useQuery({
    queryKey: ['pipeline'],
    queryFn: () => base44.entities.Pipeline.list('-created_date', 2000),
    enabled: !!user,
  });

  const { data: vendedores = [] } = useQuery({
    queryKey: ['vendedores-pipeline'],
    queryFn: async () => filtrarGerentesConsulta(await base44.entities.Vendedor.filter({ ativo: true }, 'nome')),
    // (usado nos filtros da tela — somente ativos e gerentes de negócios)
  });

  // Todos os gerentes (inclui inativos) — usado para excluir inativos do relatório de vencidos
  const { data: todosVendedores = [] } = useQuery({
    queryKey: ['vendedores-todos-relatorio'],
    queryFn: () => base44.entities.Vendedor.list('nome'),
    enabled: isAdmin,
  });

  // Vendedor do usuário logado (para não-admin saberem o vendedor_id correto)
  const { data: vendedorAtual = null } = useQuery({
    queryKey: ['vendedor-atual-pipeline', user?.email],
    queryFn: async () => {
      const res = await base44.entities.Vendedor.filter({ email: user.email });
      return res[0] || null;
    },
    enabled: !!user?.email,
  });

  const { data: clientes = [] } = useQuery({
    queryKey: ['clientes-pipeline'],
    queryFn: () => listarTodosClientes(),
    enabled: !!user,
    staleTime: 60000,
  });

  const { data: produtos = [] } = useQuery({
    queryKey: ['produtos-pipeline'],
    queryFn: () => base44.entities.Produto.filter({ ativo: true }, 'nome'),
    enabled: !!user,
  });

  const { data: parcelasVenda = [] } = useQuery({
    queryKey: ['parcelas-venda-pipeline'],
    queryFn: () => base44.entities.ParcelaVenda.list('-data_vencimento', 1000),
    enabled: !!user,
    staleTime: 30000,
  });

  // Apenas pendentes para KPIs e tabela inline
  const parcelasVendaPendentes = parcelasVenda.filter(p => {
    if (p.status !== 'pendente') return false;
    if (!isAdmin) return true; // não-admin já vê só as suas pela query
    if (filtroVendedor !== 'Todos') {
      const vend = vendedores.find(v => mesmoNome(v.nome, filtroVendedor));
      const vendOk = vend ? p.vendedor_id === vend.id : mesmoNome(p.vendedor_nome, filtroVendedor);
      if (!vendOk) return false;
    }
    return true;
  });

  // Parcelas filtradas por período + produto (quando filtros ativos — usa data_vencimento)
  const parcelasVendaFiltradas = parcelasVendaPendentes.filter(p => {
    if (filtroProduto !== 'Todos' && p.produto !== filtroProduto) return false;
    if (filtroDataInicio && p.data_vencimento && p.data_vencimento < filtroDataInicio) return false;
    if (filtroDataFim && p.data_vencimento && p.data_vencimento > filtroDataFim) return false;
    return true;
  });

  // Cards do Pipeline gerados para parcelas vincendas: aparecem só na aba "Parcelas Vincendas",
  // nunca no Kanban (não são negociações abertas).
  const parcelaPipelineIds = new Set(parcelasVenda.map(p => p.pipeline_id).filter(Boolean));

  const negocios = negociosRaw.filter(n => {
    if (parcelaPipelineIds.has(n.id)) return false;
    if (!isAdmin) return n.vendedor_id === user?.id || n.created_by === user?.email;
    return true;
  });

  const produtosUnicos = [...new Set(negocios.map(n => n.produto).filter(Boolean))].sort();

  const negociosFiltrados = negocios.filter(n => {
    const tempOk = filtroTemp === 'Todos' || n.temperatura === filtroTemp;
    const vendOk = filtroVendedor === 'Todos' ||
      mesmoNome(n.vendedor_nome, filtroVendedor) ||
      n.vendedor_id === vendedores.find(v => mesmoNome(v.nome, filtroVendedor))?.id;
    const prodOk = filtroProduto === 'Todos' || n.produto === filtroProduto;
    const dataOk = (!filtroDataInicio || (n.data_prevista && n.data_prevista >= filtroDataInicio)) &&
                   (!filtroDataFim || (n.data_prevista && n.data_prevista <= filtroDataFim));
    const buscaOk = !busca || n.cliente_nome?.toLowerCase().includes(busca.toLowerCase()) || n.produto?.toLowerCase().includes(busca.toLowerCase());
    return tempOk && vendOk && prodOk && dataOk && buscaOk;
  });

  const saveMutation = useMutation({
    mutationFn: async (data) => {
      let pipeline;
      if (editing) {
        pipeline = await base44.entities.Pipeline.update(editing.id, data);
      } else {
        pipeline = await base44.entities.Pipeline.create(data);
      }
      // Registrar interação no histórico do cliente (se existir cliente vinculado)
      if (data.cliente_id && data.descricao?.trim()) {
        try {
          await base44.entities.InteracaoCliente.create({
            cliente_id: data.cliente_id,
            cliente_nome: data.cliente_nome || '',
            vendedor_id: data.vendedor_id || '',
            vendedor_nome: data.vendedor_nome || '',
            tipo: data.tipo_contato || 'Outro',
            descricao: data.descricao,
            data_interacao: data.data_contato || todayBrasilia(),
            proximo_contato: data.proximo_contato || '',
            resultado: data.resultado_contato || 'Neutro',
          });
        } catch (e) { /* silently fail */ }
      }
      // Se tem próximo contato, criar entrada na AgendaContato
      if (data.proximo_contato && data.cliente_id && data.vendedor_id) {
        try {
          const agendas = await base44.entities.AgendaContato.filter({ lead_id: data.cliente_id, data_agendada: data.proximo_contato });
          if (agendas.length === 0) {
            await base44.entities.AgendaContato.create({
              lead_id: data.cliente_id,
              lead_nome: data.cliente_nome || '',
              lead_cpf_cnpj: data.cliente_cpf_cnpj || '',
              lead_telefone: data.cliente_telefone || '',
              vendedor_id: data.vendedor_id,
              vendedor_nome: data.vendedor_nome || '',
              data_agendada: data.proximo_contato,
              posicao_dia: 0,
              status: 'pendente',
              resultado: '',
            });
          }
        } catch (e) { /* silently fail */ }
      }
      return pipeline;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['pipeline']);
      queryClient.invalidateQueries(['agenda-contatos']);
      setShowForm(false);
      setEditing(null);
      setForm(EMPTY);
      toast.success(editing ? 'Negócio atualizado!' : 'Negócio adicionado ao pipeline!');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Pipeline.delete(id),
    onSuccess: () => { queryClient.invalidateQueries(['pipeline']); toast.success('Removido do pipeline.'); },
  });

  const moveTemperaturaMutation = useMutation({
    mutationFn: ({ id, temperatura }) => base44.entities.Pipeline.update(id, { temperatura }),
    onSuccess: () => {
      queryClient.invalidateQueries(['pipeline']);
    },
  });

  const onDragEnd = (result) => {
    const { destination, source, draggableId } = result;
    if (!destination) return;
    if (destination.droppableId === source.droppableId) return;
    const novaTemp = destination.droppableId;
    moveTemperaturaMutation.mutate({ id: draggableId, temperatura: novaTemp });
    toast.success(`Movido para "${novaTemp}"`);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const data = { ...form, valor_estimado: parseFloat(form.valor_estimado) || 0 };
    if (!isAdmin && user) {
      data.vendedor_id = user.id;
      data.vendedor_nome = user.nome_tratamento || user.full_name || user.email;
    }
    // Se cliente não existe na base, criar
    if (!data.cliente_id && data.cliente_nome) {
      try {
        const novoC = await base44.entities.Cliente.create({
          nome: data.cliente_nome,
          cpf_cnpj: data.cliente_cpf_cnpj || '',
          telefone: data.cliente_telefone || '',
          vendedor_id: data.vendedor_id || '',
          vendedor_nome: data.vendedor_nome || '',
        });
        data.cliente_id = novoC.id;
        queryClient.invalidateQueries(['clientes-pipeline']);
        toast.success(`Cliente "${data.cliente_nome}" criado na base!`);
      } catch {}
    }
    saveMutation.mutate(data);
  };

  const openEdit = (n) => {
    setEditing(n);
    setForm({ ...EMPTY, ...n, valor_estimado: n.valor_estimado || '' });
    setShowForm(true);
  };

  const salvarProdutoEditado = async (negocioId, novoProduto) => {
    try {
      await base44.entities.Pipeline.update(negocioId, { produto: novoProduto });
      queryClient.invalidateQueries(['pipeline']);
      setEditandoProduto(null);
      toast.success('Produto atualizado!');
    } catch (err) {
      toast.error('Erro ao atualizar: ' + err.message);
    }
  };

  const openNew = () => {
    setEditing(null);
    setForm(EMPTY);
    setShowForm(true);
  };

  // Receber parcela de venda parcelada
  const receberParcela = async (n) => {
    if (!(await confirmar(`Confirmar recebimento da parcela de ${fmtVal(n.valor_estimado)} de "${n.cliente_nome}"? Uma venda será criada e ela contará na meta do mês.`))) return;
    setRecebenndoParcela(n.id);
    try {
      // Buscar a ParcelaVenda vinculada a este pipeline e baixar pelo caminho único (servidor)
      const parcelas = await base44.entities.ParcelaVenda.filter({ pipeline_id: n.id });
      const parcela = parcelas[0];
      if (!parcela) throw new Error('Parcela vinculada a este item do Pipeline não encontrada.');
      const r = await base44.functions.invoke('receberParcelaVenda', { parcela_id: parcela.id });
      const d = r?.data || r;
      if (d?.error) throw new Error(d.error);

      queryClient.invalidateQueries(['pipeline']);
      queryClient.invalidateQueries(['vendas']);
      queryClient.invalidateQueries(['comissoes']);
      toast.success('Parcela recebida! Venda registrada e meta atualizada.');
    } catch (err) {
      toast.error('Erro ao registrar recebimento: ' + err.message);
    }
    setRecebenndoParcela(null);
  };

  // Produtos que seguem o fluxo de Contratos (não vão direto para Vendas)
  const PRODUTOS_CONTRATO = ['CONTA GLOBAL', 'CONTA INTERNACIONAL', 'DOLARIZE', 'ROF', 'CANAL BANCÁRIO', 'OFFSHORE', 'GARANTIAS'];
  const isProdutoContrato = (produto) => {
    if (!produto) return false;
    const p = produto.toUpperCase().trim();
    return p.includes('CONTA GLOBAL') || p.includes('CONTA INTERNACIONAL') || p.includes('DOLARIZE') || p.includes('ROF') || p.includes('CANAL BANC') || p.includes('OFFSHORE') || p.includes('GARANTIA') || p.includes('MONITORE');
  };

  // Dados do cliente para pré-preencher contrato/estudo
  const buscarClienteData = async (n) => {
    if (!n.cliente_id) return {};
    try {
      const c = await base44.entities.Cliente.get(n.cliente_id);
      return {
        nome: c.nome || n.cliente_nome || '',
        cpf_cnpj: c.cpf_cnpj || n.cliente_cpf_cnpj || '',
        telefone: c.telefone || n.cliente_telefone || '',
        email: c.email || '',
        cidade: c.cidade || '',
        estado: c.estado || '',
        cliente_id: c.id,
      };
    } catch { return {}; }
  };

  // Nova capa: o negócio vai para a célula do produto (Produtos estruturados abre o estudo;
  // Área internacional e Operações cross abrem o contrato em rascunho) e a célula abre na operação.
  const destinoCelula = (n) => (usaNovoPortal(user) ? celulaDoProdutoPipeline(n.produto) : null);
  const enviarParaCelula = async (n, destino) => {
    const nomeCelula = CELULAS[destino.celula].nome;
    const nomeProduto = JORNADAS[destino.produto].nome;
    const acao = destino.celula === 'estruturados' ? 'um estudo de viabilidade será aberto (começando pelo NDA)' : 'um contrato em rascunho será criado';
    if (!(await confirmar(`"${n.cliente_nome}" será enviado para a célula ${nomeCelula} · ${nomeProduto}: ${acao} e a operação será aberta na célula.`))) return;
    setConvertendo(n.id);
    try {
      const cd = await buscarClienteData(n);
      const doc = cd.cpf_cnpj || n.cliente_cpf_cnpj || '';
      let opId;
      if (destino.celula === 'estruturados') {
        // Responsável = gerente do negócio (e-mail do cadastro de Vendedor, para ele enxergar o estudo)
        let respEmail = user?.email || '';
        let respNome = n.vendedor_nome || user?.nome_tratamento || user?.full_name || '';
        if (n.vendedor_id) {
          try {
            const v = await base44.entities.Vendedor.get(n.vendedor_id);
            if (v?.email) respEmail = v.email;
            if (v?.nome) respNome = v.nome;
          } catch { /* mantém o usuário */ }
        }
        const estudo = await base44.entities.EstudoViabilidade.create({
          produto: destino.produto,
          tipo_cliente: doc.replace(/\D/g, '').length === 14 ? 'PJ' : 'PF',
          cliente_id: cd.cliente_id || n.cliente_id || '',
          cliente_nome: cd.nome || n.cliente_nome || '',
          cliente_documento: doc,
          cliente_email: cd.email || '',
          cliente_telefone: cd.telefone || n.cliente_telefone || '',
          responsavel_email: respEmail,
          responsavel_nome: respNome,
          status: 'rascunho',
          respostas: {},
          documentos: [],
          observacoes_internas: `Originado do Pipeline.${n.descricao ? ' ' + n.descricao : ''}`,
        });
        opId = estudo.id;
      } else {
        if (!destino.tipoContrato) {
          toast.message(`${nomeProduto} ainda não tem contrato no portal: a negociação segue acompanhada na célula.`);
          opId = 'p_' + n.id;
        } else {
          const ct = await base44.entities.Contrato.create({
            tipo: destino.tipoContrato,
            nome: cd.nome || n.cliente_nome || '',
            cpf_cnpj: doc,
            telefone: cd.telefone || n.cliente_telefone || '',
            email: cd.email || '',
            cidade: cd.cidade || '',
            estado: cd.estado || '',
            cliente_id: cd.cliente_id || n.cliente_id || '',
            pipeline_id: n.id,
            vendedor_id: n.vendedor_id || '',
            vendedor_nome: n.vendedor_nome || '',
            valor_total: n.valor_estimado || 0,
            valor_adesao: n.valor_estimado || 0,
            data_contrato: todayBrasilia(),
            status: 'rascunho',
            observacoes: n.descricao || '',
          });
          opId = ct.id;
        }
      }
      if (opId && !String(opId).startsWith('p_')) {
        await base44.entities.Pipeline.update(n.id, { temperatura: 'Fechado' });
      }
      queryClient.invalidateQueries(['pipeline']);
      toast.success(`Enviado para ${nomeCelula} · ${nomeProduto}`);
      navigate({ pathname: '/Pipeline', search: `?celula=${destino.celula}&produto=${destino.produto}&op=${opId}` });
    } catch (err) {
      toast.error('Erro: ' + err.message);
    }
    setConvertendo(null);
  };

  // Converter prospecção: produtos de contrato → aba Contratos; demais → aba Vendas
  const converterEmVenda = async (n) => {
    const destino = destinoCelula(n);
    if (destino) return enviarParaCelula(n, destino);
    const ehContrato = isProdutoContrato(n.produto);

    if (ehContrato) {
      if (!(await confirmar(`"${n.cliente_nome}" negocia um produto que requer contrato (${n.produto}). Um contrato em rascunho será criado e você será direcionado para a aba Contratos.`))) return;
      setConvertendo(n.id);
      try {
        // Buscar dados do cliente para pré-preencher o contrato
        let clienteData = {};
        if (n.cliente_id) {
          try {
            const c = await base44.entities.Cliente.get(n.cliente_id);
            clienteData = {
              nome: c.nome || n.cliente_nome || '',
              cpf_cnpj: c.cpf_cnpj || n.cliente_cpf_cnpj || '',
              telefone: c.telefone || n.cliente_telefone || '',
              email: c.email || '',
              cidade: c.cidade || '',
              estado: c.estado || '',
              cliente_id: c.id,
            };
          } catch {}
        }

        // Normaliza produto para tipo do contrato
        const prodUp = n.produto?.toUpperCase().trim() || '';
        const tipoContrato = prodUp.includes('DOLARIZE') ? 'DOLARIZE'
          : prodUp.includes('ROF') ? 'ROF'
          : prodUp.includes('CANAL BANC') ? 'CANAL BANCÁRIO'
          : prodUp.includes('OFFSHORE') ? 'OFFSHORE'
          : prodUp.includes('GARANTIA') ? 'GARANTIAS'
          : prodUp.includes('MONITORE') ? 'MONITORE'
          : n.produto;
        // Criar contrato em rascunho com dados do pipeline
        await base44.entities.Contrato.create({
          tipo: tipoContrato,
          nome: clienteData.nome || n.cliente_nome || '',
          cpf_cnpj: clienteData.cpf_cnpj || n.cliente_cpf_cnpj || '',
          telefone: clienteData.telefone || n.cliente_telefone || '',
          email: clienteData.email || '',
          cidade: clienteData.cidade || '',
          estado: clienteData.estado || '',
          cliente_id: clienteData.cliente_id || n.cliente_id || '',
          pipeline_id: n.id,
          vendedor_id: n.vendedor_id || '',
          vendedor_nome: n.vendedor_nome || '',
          valor_total: n.valor_estimado || 0,
          valor_adesao: n.valor_estimado || 0,
          data_contrato: todayBrasilia(),
          status: 'rascunho',
          observacoes: n.descricao || '',
        });

        // Marca o pipeline como Fechado
        await base44.entities.Pipeline.update(n.id, { temperatura: 'Fechado' });
        queryClient.invalidateQueries(['pipeline']);
        toast.success('Contrato criado! Redirecionando para Contratos...');
        setTimeout(() => navigate('/Contratos'), 1000);
      } catch (err) {
        toast.error('Erro: ' + err.message);
      }
      setConvertendo(null);
      return;
    }

    // Fluxo normal: criar venda e ir para Vendas
    if (!(await confirmar(`Converter "${n.cliente_nome}" em venda? Você será direcionado para a página de Vendas para completar os detalhes.`))) return;
    setConvertendo(n.id);
    try {
      const vendedorNome = n.vendedor_nome || '';
      const vendedorId = n.vendedor_id || '';
      const novaVenda = await base44.entities.Venda.create({
        produto: n.produto || '',
        assessor_comercial: vendedorNome,
        vendedor_id: vendedorId,
        cliente: n.cliente_nome || '',
        cpf_cnpj: n.cliente_cpf_cnpj || '',
        valor: n.valor_estimado || 0,
        data: todayBrasilia(),
        tipo_venda: 'nova',
        observacao: `Originado do Pipeline. ${n.descricao || ''}`.trim(),
      });
      await base44.entities.Pipeline.update(n.id, { temperatura: 'Fechado' });
      queryClient.invalidateQueries(['pipeline']);
      toast.success('Venda criada! Redirecionando para Vendas...');
      setTimeout(() => navigate('/Vendas'), 1200);
    } catch (err) {
      toast.error('Erro ao converter: ' + err.message);
    }
    setConvertendo(null);
  };

  // KPI parcelas pendentes (usa filtradas quando há período ou produto selecionado)
  const parcelasParaExibir = (filtroDataInicio || filtroDataFim || filtroProduto !== 'Todos') ? parcelasVendaFiltradas : parcelasVendaPendentes;
  const totalParcelasPendentes = parcelasParaExibir.length;
  const valorParcelasPendentes = parcelasParaExibir.reduce((s, p) => s + (p.valor_parcela || 0), 0);

  // KPIs — totais gerais (todos os negócios, sem filtro de gerente/temperatura/busca)
  const totalAtivos = negocios.filter(n => n.temperatura !== 'Perdido').length;
  const temFiltroPeriodo = !!(filtroDataInicio || filtroDataFim);
  const baseKpiValor = temFiltroPeriodo ? negociosFiltrados : negocios;
  const valorTotal = baseKpiValor.filter(n => n.temperatura !== 'Perdido' && n.temperatura !== 'Fechado').reduce((s, n) => s + (n.valor_estimado || 0), 0);
  const valorFechado = negocios.filter(n => n.temperatura === 'Fechado').reduce((s, n) => s + (n.valor_estimado || 0), 0);
  const totalGeral = negocios.length;
  const vendedoresUnicos = [...new Set(negocios.map(n => n.vendedor_nome).filter(Boolean))]
    .filter(nome => ehGerenteConsulta({ nome }));

  // KPIs do gerente selecionado
  const vendedorSelecionado = vendedores.find(v => mesmoNome(v.nome, filtroVendedor));
  const negociosGerente = filtroVendedor !== 'Todos'
    ? negocios.filter(n =>
        n.vendedor_nome?.toLowerCase() === filtroVendedor.toLowerCase() ||
        (vendedorSelecionado && n.vendedor_id === vendedorSelecionado.id)
      )
    : null;
  const gerenteAtivos = negociosGerente?.filter(n => n.temperatura !== 'Perdido').length ?? 0;
  const gerenteEmNegociacao = negociosGerente?.filter(n => n.temperatura !== 'Perdido' && n.temperatura !== 'Fechado').reduce((s, n) => s + (n.valor_estimado || 0), 0) ?? 0;
  const gerenteFechados = negociosGerente?.filter(n => n.temperatura === 'Fechado').length ?? 0;
  const gerenteVolumeFechado = negociosGerente?.filter(n => n.temperatura === 'Fechado').reduce((s, n) => s + (n.valor_estimado || 0), 0) ?? 0;

  const gerarRelatorio = () => {
    const dados = negociosFiltrados;
    const totalVal = dados.reduce((s, n) => s + (n.valor_estimado || 0), 0);
    const fechados = dados.filter(n => n.temperatura === 'Fechado');
    const valFechado = fechados.reduce((s, n) => s + (n.valor_estimado || 0), 0);
    const linhas = dados.map(n => `
      <tr>
        <td>${n.cliente_nome || '—'}</td>
        <td>${n.produto || '—'}</td>
        <td>${n.vendedor_nome || '—'}</td>
        <td>${fmtVal(n.valor_estimado)}</td>
        <td>${n.temperatura || '—'}</td>
        <td>${fmtDate(n.data_prevista)}</td>
        <td>${fmtDate(n.proximo_contato)}</td>
        <td>${n.descricao || '—'}</td>
      </tr>`).join('');
    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Relatório Pipeline</title>
<style>body{font-family:Arial,sans-serif;margin:0;padding:20px;color:#333}.header{background:linear-gradient(135deg,#0f1e35,#1a3150);color:white;padding:20px 24px;border-radius:8px;margin-bottom:20px}.header h1{margin:0;font-size:20px}.header p{margin:4px 0 0;font-size:11px;opacity:.7}.kpis{display:flex;gap:12px;margin-bottom:20px;flex-wrap:wrap}.kpi{background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px 16px;flex:1;min-width:120px}.kpi .val{font-size:18px;font-weight:bold;color:#0f1e35}.kpi .lbl{font-size:10px;color:#64748b;margin-top:2px}table{width:100%;border-collapse:collapse;font-size:11px}thead tr{background:#0f1e35;color:white}th{padding:8px 10px;text-align:left;font-weight:600}td{padding:7px 10px;border-bottom:1px solid #f1f5f9}tr:nth-child(even) td{background:#f8fafc}.footer{margin-top:20px;text-align:center;font-size:10px;color:#94a3b8}@media print{body{padding:10px}}</style>
</head><body>
<div style="display:flex;align-items:center;justify-content:space-between;gap:16px;padding-bottom:10px;margin-bottom:14px;border-bottom:2px solid #0B111C"><div style="display:flex;align-items:center;gap:10px"><img src="${window.location.origin}/marca/simbolo.png" style="height:38px;width:38px" alt=""><div><div style="font-weight:800;font-size:15px;color:#0B111C">Villela Exchange</div><div style="font-size:11px;color:#64748b">Uma vertical do Grupo Villela</div></div></div><img src="${window.location.origin}/marca/grupo-villela.png" style="height:36px" alt="Grupo Villela"></div><div class="header"><h1>Relatório de Pipeline</h1><p>Villela Exchange — Gerado em ${format(new Date(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}</p></div>
<div class="kpis">
  <div class="kpi"><div class="val">${dados.length}</div><div class="lbl">Negócios</div></div>
  <div class="kpi"><div class="val">${fmtVal(totalVal)}</div><div class="lbl">Em negociação</div></div>
  <div class="kpi"><div class="val">${fechados.length}</div><div class="lbl">Fechados</div></div>
  <div class="kpi"><div class="val">${fmtVal(valFechado)}</div><div class="lbl">Volume fechado</div></div>
</div>
<table><thead><tr><th>Cliente</th><th>Produto</th><th>Gerente</th><th>Valor Est.</th><th>Temperatura</th><th>Prev. Fechamento</th><th>Próx. Contato</th><th>Descrição</th></tr></thead>
<tbody>${linhas}</tbody></table>
<div class="footer">Villela Exchange — Pipeline Comercial</div></body></html>`;
    const win = window.open('', '_blank');
    win.document.write(html);
    win.document.close();
    setTimeout(() => win.print(), 500);
  };

  // Relatório enxuto das operações em pipeline com fechamento vencido / status desatualizado
  const gerarRelatorioVencidos = () => {
    const res = gerarRelatorioVencidosPDF(negociosFiltrados, todosVendedores);
    if (res.total === 0) toast.info('Nenhuma operação em pipeline com fechamento vencido ou status desatualizado.');
    else toast.success(`${res.total} operação(ões) no relatório de vencidos.`);
  };

  if (!user) return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="w-7 h-7 border-2 border-[#1a3150] border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-6">
      <div className="max-w-7xl mx-auto space-y-5">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Pipeline Comercial</h1>
            <p className="text-sm text-gray-500 mt-0.5">Gerencie suas prospecções e negociações em andamento</p>
          </div>
          <div className="flex gap-2">
            {/* Abas */}
            <div className="flex border border-gray-200 rounded-xl overflow-hidden">
              <button onClick={() => setAba('pipeline')}
                className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium transition ${aba === 'pipeline' ? 'bg-[#0f1e35] text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}>
                <LayoutList className="w-4 h-4" /> Pipeline
              </button>
              <button onClick={() => setAba('parcelas')}
                className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium transition relative ${aba === 'parcelas' ? 'bg-[#0f1e35] text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}>
                <CalendarClock className="w-4 h-4" /> Parcelas Vincendas
                {totalParcelasPendentes > 0 && (
                  <span className={`ml-1 text-[10px] font-bold px-1.5 py-0.5 rounded-full ${aba === 'parcelas' ? 'bg-white/20 text-white' : 'bg-amber-500 text-white'}`}>
                    {totalParcelasPendentes}
                  </span>
                )}
              </button>
            </div>
            <Button variant="outline" onClick={gerarRelatorio} className="border-gray-200 text-gray-600 hover:bg-gray-50">
              <FileText className="w-4 h-4 mr-2" /> Relatório PDF
            </Button>
            <Button variant="outline" onClick={gerarRelatorioVencidos}
              className="border-amber-500/40 text-amber-500 hover:bg-amber-500/10">
              <AlertTriangle className="w-4 h-4 mr-2" /> Vencidos
            </Button>
            <Button data-novo onClick={openNew} className="vx-novo">
              <Plus className="w-4 h-4" /> Nova negociação
            </Button>
          </div>
        </div>

        {/* KPIs — barra única (muda de contexto conforme gerente selecionado) */}
        {(() => {
          const showingGerente = isAdmin && filtroVendedor !== 'Todos' && negociosGerente;
          const kpiTotal = showingGerente ? negociosGerente.length : totalGeral;
          const kpiAtivos = showingGerente ? gerenteAtivos : totalAtivos;
          const kpiEmNegociacao = showingGerente ? gerenteEmNegociacao : valorTotal;
          const kpiFechados = showingGerente ? gerenteFechados : negocios.filter(n => n.temperatura === 'Fechado').length;
          const kpiVolumeFechado = showingGerente ? gerenteVolumeFechado : valorFechado;
          const kpiParcelasBase = showingGerente
            ? parcelasVendaPendentes.filter(p => vendedorSelecionado && p.vendedor_id === vendedorSelecionado.id)
            : parcelasVendaPendentes;
          const kpiParcelas = kpiParcelasBase.filter(p => filtroProduto === 'Todos' || p.produto === filtroProduto);
          const kpiValorParcelas = kpiParcelas.reduce((s, p) => s + (p.valor_parcela || 0), 0);

          return (
            <div className="rounded-2xl p-3" style={{ background: 'rgba(27,29,46,0.6)', border: '1px solid rgba(0,212,170,0.12)' }}>
              {showingGerente && (
                <p className="text-[10px] font-semibold uppercase tracking-wider mb-2" style={{ color: '#818cf8' }}>
                  📊 Totais de {filtroVendedor}
                </p>
              )}
              <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
                <div className="rounded-xl p-2.5 text-center transition hover:shadow-lg" style={{ background: 'rgba(20,184,166,0.08)', border: '1px solid rgba(20,184,166,0.2)' }}>
                  <p className="text-lg font-bold" style={{ color: '#2dd4bf' }}>{fmtVal(kpiEmNegociacao)}</p>
                  <p className="text-[10px] mt-0.5" style={{ color: '#5ee7d4' }}>Em negociação{temFiltroPeriodo ? ' *' : ''}</p>
                </div>
                <div className="rounded-xl p-2.5 text-center transition hover:shadow-lg" style={{ background: 'rgba(20,184,166,0.08)', border: '1px solid rgba(20,184,166,0.2)' }}>
                  <p className="text-lg font-bold" style={{ color: '#2dd4bf' }}>{kpiTotal}</p>
                  <p className="text-[10px] mt-0.5" style={{ color: '#5ee7d4' }}>Negócios</p>
                </div>
                <div className="rounded-xl p-2.5 text-center transition hover:shadow-lg" style={{ background: 'rgba(20,184,166,0.08)', border: '1px solid rgba(20,184,166,0.2)' }}>
                  <p className="text-lg font-bold" style={{ color: '#2dd4bf' }}>{kpiAtivos}</p>
                  <p className="text-[10px] mt-0.5" style={{ color: '#5ee7d4' }}>Ativos</p>
                </div>
                <div className="rounded-xl p-2.5 text-center transition hover:shadow-lg" style={{ background: 'rgba(20,184,166,0.08)', border: '1px solid rgba(20,184,166,0.2)' }}>
                  <p className="text-lg font-bold" style={{ color: '#2dd4bf' }}>{kpiFechados}</p>
                  <p className="text-[10px] mt-0.5" style={{ color: '#5ee7d4' }}>Fechados</p>
                </div>
                <div className="rounded-xl p-2.5 text-center transition hover:shadow-lg" style={{ background: 'rgba(20,184,166,0.08)', border: '1px solid rgba(20,184,166,0.2)' }}>
                  <p className="text-base font-bold" style={{ color: '#2dd4bf' }}>{fmtVal(kpiVolumeFechado)}</p>
                  <p className="text-[10px] mt-0.5" style={{ color: '#5ee7d4' }}>Volume fechado</p>
                </div>
                <div className="rounded-xl p-2.5 text-center transition hover:shadow-lg" style={{ background: kpiParcelas.length > 0 ? 'rgba(251,191,36,0.1)' : 'rgba(22,27,34,0.5)', border: kpiParcelas.length > 0 ? '1px solid rgba(251,191,36,0.3)' : '1px solid rgba(0,212,170,0.1)' }}>
                  <p className="text-base font-bold" style={{ color: '#fbbf24' }}>{fmtVal(kpiValorParcelas)}</p>
                  <p className="text-[10px] mt-0.5 font-medium" style={{ color: '#fbbf24' }}>
                    💰 Parcelas {kpiParcelas.length > 0 && `(${kpiParcelas.length})`}
                  </p>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Filtros — linha única */}
        <div className="rounded-2xl p-3" style={{ background: 'rgba(27,29,46,0.6)', border: '1px solid rgba(0,212,170,0.12)' }}>
          <div className="flex flex-wrap gap-3 items-center">
            {/* Busca */}
            <input type="text" value={busca} onChange={e => setBusca(e.target.value)}
              placeholder="Cliente ou produto..."
              className="px-3 py-1.5 text-sm rounded-lg focus:outline-none w-40" style={{ background: '#17223A', border: '1px solid rgba(0,212,170,0.2)', color: '#e6edf3' }} />

            {/* Temperatura */}
            <div className="flex gap-1">
              {['Todos', ...TEMPERATURAS.map(t => t.value)].map(t => (
                <button key={t} onClick={() => setFiltroTemp(t)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition"
                  style={filtroTemp === t
                    ? { background: 'rgba(255,255,255,0.08)', borderColor: 'rgba(0,212,170,0.4)', color: '#00D4AA' }
                    : { background: 'transparent', borderColor: 'rgba(255,255,255,0.08)', color: '#7b8495' }}>
                  {t}
                </button>
              ))}
            </div>

            {/* Gerente */}
            {isAdmin && (
              <select value={filtroVendedor} onChange={e => setFiltroVendedor(e.target.value)}
                className="px-3 py-1.5 text-sm rounded-lg focus:outline-none font-medium"
                style={{ background: '#17223A', border: `1px solid ${filtroVendedor !== 'Todos' ? 'rgba(0,212,170,0.4)' : 'rgba(0,212,170,0.2)'}`, color: '#e6edf3' }}>
                <option value="Todos">Todos os gerentes</option>
                {vendedores.length > 0
                  ? vendedores.map(v => <option key={v.id} value={v.nome}>{v.nome}</option>)
                  : vendedoresUnicos.map(v => <option key={v} value={v}>{v}</option>)}
              </select>
            )}

            {/* Produto */}
            <select value={filtroProduto} onChange={e => setFiltroProduto(e.target.value)}
              className="px-3 py-1.5 text-sm rounded-lg focus:outline-none"
              style={{ background: '#17223A', border: `1px solid ${filtroProduto !== 'Todos' ? 'rgba(0,212,170,0.4)' : 'rgba(0,212,170,0.2)'}`, color: '#e6edf3' }}>
              <option value="Todos">Todos os produtos</option>
              {produtosUnicos.map(p => <option key={p} value={p}>{p}</option>)}
            </select>

            <AtalhosPeriodo inicio={filtroDataInicio} fim={filtroDataFim} onChange={(i, f) => { setFiltroDataInicio(i); setFiltroDataFim(f); }} />
            {/* Período */}
            <div className="flex items-center gap-1.5">
              <input type="date" value={filtroDataInicio} onChange={e => setFiltroDataInicio(e.target.value)}
                className="px-2 py-1.5 text-xs rounded-lg focus:outline-none" style={{ background: '#17223A', border: '1px solid rgba(0,212,170,0.2)', color: '#e6edf3' }} />
              <span className="text-xs" style={{ color: '#7b8495' }}>até</span>
              <input type="date" value={filtroDataFim} onChange={e => setFiltroDataFim(e.target.value)}
                className="px-2 py-1.5 text-xs rounded-lg focus:outline-none" style={{ background: '#17223A', border: '1px solid rgba(0,212,170,0.2)', color: '#e6edf3' }} />
            </div>

            {/* Contador */}
            <span className="ml-auto text-xs font-bold" style={{ color: '#e6edf3' }}>{negociosFiltrados.length} negócio(s)</span>

            {/* Limpar filtros */}
            {(filtroDataInicio || filtroDataFim || filtroProduto !== 'Todos' || busca || filtroTemp !== 'Todos' || filtroVendedor !== 'Todos') && (
              <button
                onClick={() => { setFiltroDataInicio(''); setFiltroDataFim(''); setFiltroProduto('Todos'); setBusca(''); setFiltroTemp('Todos'); setFiltroVendedor('Todos'); }}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition"
                style={{ color: '#f87171', background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.2)' }}>
                <X className="w-3 h-3" /> Limpar
              </button>
            )}
          </div>
        </div>

        {/* ABA PARCELAS VINCENDAS */}
        {aba === 'parcelas' && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-gray-800 flex items-center gap-2">
                  <CalendarClock className="w-4 h-4 text-amber-500" /> Parcelas Vincendas
                </h2>
                <p className="text-xs text-gray-400 mt-0.5">
                  {parcelasParaExibir.length} parcela(s) pendente(s) · Total: {fmtVal(valorParcelasPendentes)}
                  {(filtroDataInicio || filtroDataFim) && <span className="ml-2 text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-semibold">filtrado por período</span>}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowParcelasModal(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#0f1e35] text-white rounded-lg hover:bg-[#1a3150] transition"
                >
                  <Settings className="w-3.5 h-3.5" /> Gerenciar / Editar
                </button>
                <button
                  onClick={async () => {
                    setSincronizando(true);
                    try {
                      const res = await base44.functions.invoke('sincronizarParcelasVendas', {});
                      toast.success(res.data?.message || 'Parcelas sincronizadas!');
                      queryClient.invalidateQueries(['parcelas-venda-pipeline']);
                    } catch (e) {
                      toast.error('Erro ao sincronizar: ' + e.message);
                    }
                    setSincronizando(false);
                  }}
                  disabled={sincronizando}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 transition disabled:opacity-50"
                >
                  {sincronizando
                    ? <div className="w-3 h-3 border border-gray-400 border-t-transparent rounded-full animate-spin" />
                    : <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>
                  }
                  {sincronizando ? 'Sincronizando...' : 'Atualizar'}
                </button>
              </div>
            </div>
            {parcelasParaExibir.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-gray-400">
                <CalendarClock className="w-10 h-10 mb-3 opacity-30" />
                <p className="text-sm">Nenhuma parcela encontrada {(filtroDataInicio || filtroDataFim) ? 'no período selecionado' : 'vincenda'}</p>
                <p className="text-xs mt-1">Parcelas de vendas parceladas aparecem aqui</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 text-xs text-gray-500 uppercase tracking-wider">
                      <th className="px-4 py-3 text-left font-semibold">Parcela</th>
                      <th className="px-4 py-3 text-left font-semibold">Cliente</th>
                      <th className="px-4 py-3 text-left font-semibold">Produto</th>
                      <th className="px-4 py-3 text-left font-semibold">Vendedor</th>
                      <th className="px-4 py-3 text-left font-semibold">Vencimento</th>
                      <th className="px-4 py-3 text-right font-semibold">Valor</th>
                      <th className="px-4 py-3 text-center font-semibold">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {[...parcelasParaExibir].sort((a, b) => (a.data_vencimento || '').localeCompare(b.data_vencimento || '')).map(p => {
                      const vencido = p.data_vencimento && p.data_vencimento < todayBrasilia();
                      return (
                        <tr key={p.id} className={`hover:bg-gray-50 transition ${vencido ? 'bg-red-50' : ''}`}>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center gap-1">
                              <span className="text-xs font-bold text-[#1a3150]">{p.numero_parcela}</span>
                              <span className="text-xs text-gray-400">/{p.total_parcelas}</span>
                            </span>
                            {vencido && <span className="ml-2 text-[10px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded-full font-semibold">Vencida</span>}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-gray-800">{p.cliente_nome || '—'}</p>
                            {p.cliente_cpf_cnpj && <p className="text-[10px] text-gray-400">{p.cliente_cpf_cnpj}</p>}
                          </td>
                          <td className="px-4 py-3 text-gray-600">{p.produto || '—'}</td>
                          <td className="px-4 py-3 text-gray-600">{p.vendedor_nome || '—'}</td>
                          <td className="px-4 py-3">
                            <span className={`font-semibold ${vencido ? 'text-red-600' : 'text-gray-700'}`}>
                              {fmtDate(p.data_vencimento)}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-bold text-[#1a3150]">{fmtVal(p.valor_parcela)}</td>
                          <td className="px-4 py-3 text-center">
                            <button
                              onClick={() => {
                                setModalReceber(p);
                                setRecebimentoForm({ data: todayBrasilia(), valor: String(p.valor_parcela || '') });
                              }}
                              disabled={recebenndoParcela === p.id}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition disabled:opacity-50"
                            >
                              <DollarSign className="w-3 h-3" /> Receber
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
        )}

        {/* Kanban com Drag & Drop */}
        {aba === 'pipeline' && <DragDropContext onDragEnd={onDragEnd}>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            {TEMPERATURAS.map(temp => {
              const items = negociosFiltrados.filter(n => n.temperatura === temp.value);
              const total = items.reduce((s, n) => s + (n.valor_estimado || 0), 0);
              return (
                <div key={temp.value} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex flex-col">
                  <div className="px-3 py-2.5 border-b border-gray-100 flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full ${temp.dot}`} />
                      <span className="text-xs font-semibold text-gray-700">{temp.emoji} {temp.value}</span>
                    </div>
                    <span className="text-[10px] font-bold text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded-full">{items.length}</span>
                  </div>
                  {total > 0 && (
                    <div className="px-3 py-1.5 bg-gray-50 border-b border-gray-100">
                      <p className="text-[10px] text-gray-500 font-medium">{fmtVal(total)}</p>
                    </div>
                  )}
                  <Droppable droppableId={temp.value}>
                    {(provided, snapshot) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        className={`p-2 space-y-2 min-h-24 max-h-96 overflow-y-auto flex-1 transition-colors ${snapshot.isDraggingOver ? 'bg-blue-50' : ''}`}
                      >
                        {items.length === 0 && !snapshot.isDraggingOver && (
                          <p className="text-[10px] text-gray-300 text-center py-4">Nenhum negócio</p>
                        )}
                        {items.map((n, index) => {
                          const isParcela = parcelaPipelineIds.has(n.id);
                          return (
                            <Draggable key={n.id} draggableId={n.id} index={index}>
                              {(provided, snapshot) => (
                                <div
                                  ref={provided.innerRef}
                                  {...provided.draggableProps}
                                  {...provided.dragHandleProps}
                                  className={`rounded-xl p-2.5 transition group ${snapshot.isDragging ? 'shadow-lg ring-2 ring-blue-300 rotate-1 opacity-90' : 'hover:bg-blue-50'} ${isParcela ? 'bg-amber-50 border border-amber-100' : 'bg-gray-50'}`}
                                >
                                  <div className="flex items-start justify-between gap-1">
                                    <div className="flex-1 min-w-0">
                                      <button onClick={() => openEdit(n)} className="text-xs font-semibold leading-tight hover:underline text-left w-full truncate" style={{ color: '#e6edf3' }}>
                                        {n.cliente_nome}
                                      </button>
                                      {isParcela && <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold" style={{ background: 'rgba(251,191,36,0.2)', color: '#fbbf24' }}>💰 PARCELA</span>}
                                    </div>
                                    <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition">
                                      {isParcela && (
                                        <button
                                          onClick={() => receberParcela(n)}
                                          disabled={recebenndoParcela === n.id}
                                          title="Registrar recebimento da parcela"
                                          className="p-0.5 text-gray-400 hover:text-emerald-600"
                                        >
                                          {recebenndoParcela === n.id
                                            ? <div className="w-3 h-3 border border-emerald-400 border-t-transparent rounded-full animate-spin" />
                                            : <DollarSign className="w-3 h-3" />}
                                        </button>
                                      )}
                                      {!isParcela && (
                                       <button
                                         onClick={() => converterEmVenda(n)}
                                         disabled={convertendo === n.id}
                                         title={destinoCelula(n) ? `Enviar para ${CELULAS[destinoCelula(n).celula].nome}` : isProdutoContrato(n.produto) ? 'Ir para Contratos' : 'Converter em venda'}
                                         className={`p-0.5 text-gray-400 ${destinoCelula(n) || isProdutoContrato(n.produto) ? 'hover:text-amber-600' : 'hover:text-emerald-600'}`}
                                       >
                                         {convertendo === n.id
                                           ? <div className="w-3 h-3 border border-emerald-400 border-t-transparent rounded-full animate-spin" />
                                           : destinoCelula(n) || isProdutoContrato(n.produto)
                                             ? <ScrollText className="w-3 h-3" />
                                             : <ShoppingCart className="w-3 h-3" />}
                                       </button>
                                      )}
                                      <button onClick={() => setAgendaModal(n)} title="Agendar reunião / Meet" className="p-0.5 text-gray-400 hover:text-indigo-600">
                                        <CalendarPlus className="w-3 h-3" />
                                      </button>
                                      <button onClick={() => { setEditandoProduto(n.id); setProdutoTemp(n.produto || ''); }} title="Editar produto" className="p-0.5 text-gray-400 hover:text-amber-600">
                                        <Pencil className="w-3 h-3" />
                                      </button>
                                      <button onClick={() => openEdit(n)} title="Editar completo" className="p-0.5 text-gray-400 hover:text-blue-600">
                                        <Settings className="w-3 h-3" />
                                      </button>
                                      <button onClick={async () => { if ((await confirmar('Remover este negócio?'))) deleteMutation.mutate(n.id); }} title="Remover" className="p-0.5 text-gray-400 hover:text-red-500">
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </div>
                                  </div>
                                  {editandoProduto === n.id ? (
                                    <div className="mt-1 flex gap-1">
                                      <input
                                        type="text"
                                        value={produtoTemp}
                                        onChange={e => setProdutoTemp(e.target.value)}
                                        list="produtos-list-inline"
                                        placeholder="Produto"
                                        autoFocus
                                        className="flex-1 px-2 py-1 text-[10px] border border-amber-300 rounded-lg focus:outline-none focus:border-amber-600 bg-amber-50"
                                      />
                                      <datalist id="produtos-list-inline">
                                        {produtos.map(p => <option key={p.id} value={p.nome} />)}
                                      </datalist>
                                      <button
                                        onClick={() => salvarProdutoEditado(n.id, produtoTemp)}
                                        className="px-2 py-1 text-[10px] font-semibold bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition"
                                      >
                                        ✓
                                      </button>
                                      <button
                                        onClick={() => setEditandoProduto(null)}
                                        className="px-2 py-1 text-[10px] font-semibold bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 transition"
                                      >
                                        ✕
                                      </button>
                                    </div>
                                  ) : (
                                    <p className="text-[10px] mt-0.5" style={{ color: '#9da7b3' }}>{n.produto}</p>
                                  )}
                                  {n.valor_estimado > 0 && <p className="text-[10px] font-bold mt-1" style={{ color: '#00D4AA' }}>{fmtVal(n.valor_estimado)}</p>}
                                  {n.data_prevista && <p className="text-[10px] mt-0.5" style={{ color: isParcela ? '#fbbf24' : '#8b96a3', fontWeight: isParcela ? 600 : 400 }}>Venc: {fmtDate(n.data_prevista)}</p>}
                                  {isAdmin && n.vendedor_nome && <p className="text-[10px] mt-0.5" style={{ color: '#60a5fa' }}>{n.vendedor_nome}</p>}
                                </div>
                              )}
                            </Draggable>
                          );
                        })}
                        {provided.placeholder}
                      </div>
                    )}
                  </Droppable>
                </div>
              );
            })}
          </div>
        </DragDropContext>}
      </div>

      {/* Modal Receber Parcela */}
      {modalReceber && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-gray-900">Confirmar Recebimento</h3>
              <button onClick={() => setModalReceber(null)} className="p-1.5 hover:bg-gray-100 rounded-lg">
                <X className="w-4 h-4 text-gray-400" />
              </button>
            </div>
            <div className="bg-gray-50 rounded-xl p-3 text-sm space-y-1">
              <p className="font-medium text-gray-800">{modalReceber.cliente_nome}</p>
              <p className="text-gray-500 text-xs">Parcela {modalReceber.numero_parcela}/{modalReceber.total_parcelas} · {modalReceber.produto}</p>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1 block">Data de recebimento *</label>
                <input
                  type="date"
                  value={recebimentoForm.data}
                  onChange={e => setRecebimentoForm(f => ({ ...f, data: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-[#1a3150]"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1 block">Valor recebido *</label>
                <input
                  type="number"
                  step="0.01"
                  value={recebimentoForm.valor}
                  onChange={e => setRecebimentoForm(f => ({ ...f, valor: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-[#1a3150]"
                />
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <button onClick={() => setModalReceber(null)}
                className="flex-1 px-4 py-2 text-sm border border-gray-200 rounded-xl text-gray-600 hover:bg-gray-50">
                Cancelar
              </button>
              <button
                disabled={!recebimentoForm.data || !recebimentoForm.valor || recebenndoParcela === modalReceber.id}
                onClick={async () => {
                  const p = modalReceber;
                  const dataReceb = recebimentoForm.data;
                  const valorReceb = parseFloat(recebimentoForm.valor) || p.valor_parcela;
                  setRecebenndoParcela(p.id);
                  try {
                    const r = await base44.functions.invoke('receberParcelaVenda', { parcela_id: p.id, data_recebimento: dataReceb, valor_recebido: valorReceb });
                    const d = r?.data || r;
                    if (d?.error) throw new Error(d.error);
                    queryClient.invalidateQueries(['parcelas-venda-pipeline']);
                    queryClient.invalidateQueries(['pipeline']);
                    queryClient.invalidateQueries(['vendas']);
                    queryClient.invalidateQueries(['comissoes']);
                    toast.success('Parcela recebida! Venda registrada.');
                    setModalReceber(null);
                  } catch (err) {
                    toast.error('Erro: ' + err.message);
                  }
                  setRecebenndoParcela(null);
                }}
                className="flex-1 px-4 py-2 text-sm bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 font-medium disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                {recebenndoParcela === modalReceber.id
                  ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  : <><DollarSign className="w-3.5 h-3.5" /> Confirmar Recebimento</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Parcelas Vincendas */}
      {showParcelasModal && (
        <ParcelasVincendasModal user={user} onClose={() => { setShowParcelasModal(false); queryClient.invalidateQueries(['parcelas-venda-pipeline']); }} />
      )}

      {/* Modal Agendar Reunião / Meet */}
      {agendaModal && (
        <AgendaMeetModal
          user={user}
          vendedorId={agendaModal.vendedor_id || vendedorAtual?.id || ''}
          vendedorNome={agendaModal.vendedor_nome || vendedorAtual?.nome || ''}
          clienteNome={agendaModal.cliente_nome || ''}
          clienteId={agendaModal.cliente_id || ''}
          clienteTelefone={agendaModal.cliente_telefone || ''}
          clienteCpfCnpj={agendaModal.cliente_cpf_cnpj || ''}
          pipelineId={agendaModal.id}
          dataInicial={agendaModal.proximo_contato || ''}
          onClose={() => setAgendaModal(null)}
          onSaved={() => {
            queryClient.invalidateQueries({ queryKey: ['agenda-contatos'], exact: false });
            queryClient.invalidateQueries(['agenda-contatos-global']);
            setAgendaModal(null);
          }}
        />
      )}

      {/* Modal form */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between sticky top-0 bg-white z-10">
              <h3 className="font-semibold text-gray-900">{editing ? 'Editar Prospecção' : 'Nova Prospecção'}</h3>
              <button onClick={() => { setShowForm(false); setEditing(null); }} className="p-1.5 hover:bg-gray-100 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">

              {isAdmin && (
                <div>
                  <label className="text-xs font-medium text-gray-600 mb-1 block">Gerente / Vendedor</label>
                  <select value={form.vendedor_id} onChange={e => {
                    const v = vendedores.find(x => x.id === e.target.value);
                    setForm(f => ({ ...f, vendedor_id: e.target.value, vendedor_nome: v?.nome || '' }));
                  }} className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-[#1a3150]">
                    <option value="">Selecione...</option>
                    {vendedores.map(v => <option key={v.id} value={v.id}>{v.nome}</option>)}
                  </select>
                </div>
              )}

              {/* Campo cliente com busca */}
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1 block">Cliente / Prospect *</label>
                <ClienteSearch clientes={clientes} form={form} setForm={setForm} />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-600 mb-1 block">CPF / CNPJ</label>
                  <CampoMascara tipo="cpfcnpj" value={form.cliente_cpf_cnpj} onChange={e => setForm(f => ({ ...f, cliente_cpf_cnpj: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-[#1a3150]" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 mb-1 block">Telefone</label>
                  <CampoMascara tipo="telefone" value={form.cliente_telefone} onChange={e => setForm(f => ({ ...f, cliente_telefone: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-[#1a3150]" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-600 mb-1 block">Produto *</label>
                  <input value={form.produto} onChange={e => setForm(f => ({ ...f, produto: e.target.value }))}
                    placeholder="Produto em negociação" required list="produtos-list"
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-[#1a3150]" />
                  <datalist id="produtos-list">
                    {produtos.map(p => <option key={p.id} value={p.nome} />)}
                  </datalist>
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 mb-1 block">Valor Estimado</label>
                  <CampoMoeda
                    asString
                    value={form.valor_estimado}
                    onChange={v => setForm(f => ({ ...f, valor_estimado: v }))}
                    placeholder="0,00"
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-[#1a3150]" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-600 mb-1 block">Temperatura *</label>
                  <select value={form.temperatura} onChange={e => setForm(f => ({ ...f, temperatura: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-[#1a3150]">
                    {TEMPERATURAS.map(t => <option key={t.value} value={t.value}>{t.emoji} {t.value}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 mb-1 block">Origem</label>
                  <select value={form.origem} onChange={e => setForm(f => ({ ...f, origem: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-[#1a3150]">
                    {ORIGENS.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                </div>
              </div>

              {/* Seção Interação — visual igual ao ClienteInteracaoModal */}
              <div className="bg-blue-50/50 border border-blue-100 rounded-xl p-4 space-y-3">
                <p className="text-xs font-semibold text-gray-600 uppercase tracking-wider">Registrar Interação</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-gray-500 mb-1 block">Tipo</label>
                    <select value={form.tipo_contato} onChange={e => setForm(f => ({ ...f, tipo_contato: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-[#1a3150]">
                      {['Ligação','WhatsApp','E-mail','Reunião','Visita','Outro'].map(t => <option key={t}>{t}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 mb-1 block">Resultado</label>
                    <select value={form.resultado_contato} onChange={e => setForm(f => ({ ...f, resultado_contato: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-[#1a3150]">
                      {['Positivo','Neutro','Negativo','Sem resposta'].map(r => <option key={r}>{r}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 mb-1 block">Data do contato</label>
                    <input type="date" value={form.data_contato} onChange={e => setForm(f => ({ ...f, data_contato: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-[#1a3150]" />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 mb-1 block">Próximo contato <span className="text-indigo-500 font-semibold">(agenda)</span></label>
                    <input type="date" value={form.proximo_contato} disabled={form.resultado_contato === 'Negativo'} onChange={e => setForm(f => ({ ...f, proximo_contato: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-[#1a3150] disabled:opacity-40 disabled:cursor-not-allowed" />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-1 block">Descrição / Próximos Passos</label>
                  <textarea value={form.descricao} onChange={e => setForm(f => ({ ...f, descricao: e.target.value }))}
                    placeholder="Descreva o que foi tratado e os próximos passos..."
                    rows={3}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-[#1a3150] resize-none" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-600 mb-1 block">Prev. Fechamento</label>
                  <input type="date" value={form.data_prevista} onChange={e => setForm(f => ({ ...f, data_prevista: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-[#1a3150]" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 mb-1 block">Observações</label>
                  <input value={form.observacao} onChange={e => setForm(f => ({ ...f, observacao: e.target.value }))}
                    placeholder="Observações adicionais..."
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-[#1a3150]" />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => { setShowForm(false); setEditing(null); }}>Cancelar</Button>
                <Button type="submit" disabled={saveMutation.isPending} className="bg-[#0f1e35] hover:bg-[#1a3150]">
                  {saveMutation.isPending ? 'Salvando...' : editing ? 'Atualizar' : 'Adicionar ao Pipeline'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}