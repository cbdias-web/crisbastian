import React, { useState, useRef, useEffect } from 'react';
import ImportarVendasModal from '../components/vendas/ImportarVendasModal';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import VendaForm from '../components/vendas/VendaForm';
import ModalCodigoLiberacao from '../components/vendas/ModalCodigoLiberacao';
import GerenciarCodigosModal from '../components/vendas/GerenciarCodigosModal';
import { Plus, Pencil, Trash2, Search, BarChart3, Loader2, ExternalLink, Download, Filter, FileSpreadsheet, FileText, ChevronDown, Check, CheckSquare, Square, ShieldCheck, ShieldX, FileWarning, KeyRound, SlidersHorizontal, MoreHorizontal, X } from 'lucide-react';
import { vendaContaProducao, tipoContratoDoProduto, produtoSemContrato } from '@/lib/vendaProducao';
import { filtrarGerentesConsulta } from '@/lib/gerentesConsulta';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { format, parseISO } from 'date-fns';
import { Link } from 'react-router-dom';
import { createPageUrl } from '../utils';
import { toast } from 'sonner';
import { confirmar } from '@/lib/confirmar';
import { todayBrasilia } from '@/lib/dateUtils';
import AtalhosPeriodo from '@/components/padrao/AtalhosPeriodo';
import { perfilRestrito } from '@/lib/acessoRestrito';

const brlV = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dataV = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—');

// Resumo da venda para quem tem acesso só de consulta (sem formulário de edição).
function DetalheVendaConsulta({ venda, onClose }) {
  const linhas = [
    ['Data', dataV(venda.data)], ['Produto', venda.produto || '—'], ['Cliente', venda.cliente || '—'], ['CPF/CNPJ', venda.cpf_cnpj || '—'],
    ['Gerente', venda.assessor_comercial || '—'], ['Time', venda.time || '—'], ['Valor recebido', brlV(venda.valor)],
    ['Valor total do contrato', venda.valor_total_contrato ? brlV(venda.valor_total_contrato) : '—'],
    ['Parcelas', venda.num_parcelas ? `${venda.num_parcelas}x` : '—'], ['Forma de pagamento', venda.forma_pagamento || '—'],
    ['Tipo', venda.tipo_venda === 'recorrencia' ? `Recorrência${venda.numero_parcela ? ` ${venda.numero_parcela}/${venda.total_parcelas || '?'}` : ''}` : venda.tipo_venda === 'nova' ? 'Nova' : '—'],
    ['Indicação', (venda.indicadores || []).length ? venda.indicadores.map(i => i.nome).join(', ') : (venda.espelhamento || '—')],
  ];
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(3,6,10,0.65)' }} role="dialog" aria-modal="true" aria-label="Detalhes da venda"
      onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="w-full max-w-xl rounded-2xl p-6" style={{ background: '#111A2B', border: '1px solid rgba(255,255,255,0.1)', color: '#DCE2EA' }}>
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <p className="text-lg font-semibold" style={{ color: '#F4EFE3' }}>{venda.cliente || 'Venda'}</p>
            <p className="text-xs" style={{ color: '#8E97A8' }}>Consulta — sem permissão para alterar</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" style={{ color: '#8E97A8' }}><X className="w-5 h-5" /></button>
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
          {linhas.map(([k, v]) => (
            <div key={k}><p className="text-[11px]" style={{ color: '#8E97A8' }}>{k}</p><p style={{ color: '#F4EFE3' }}>{v}</p></div>
          ))}
        </div>
        {venda.observacao && <p className="text-xs mt-4" style={{ color: '#8E97A8' }}>{venda.observacao}</p>}
        <div className="flex flex-wrap gap-2 mt-5">
          {(venda.comprovantes || []).filter(x => x?.url).map((x, i) => (
            <a key={i} href={x.url} target="_blank" rel="noreferrer" className="vx-contorno" style={{ height: 32 }}>Comprovante {i + 1} <ExternalLink className="w-3 h-3" /></a>
          ))}
          {venda.contrato_assinado_url && <a href={venda.contrato_assinado_url} target="_blank" rel="noreferrer" className="vx-contorno" style={{ height: 32 }}>Contrato assinado <ExternalLink className="w-3 h-3" /></a>}
        </div>
      </div>
    </div>
  );
}

export default function Vendas() {
  const [showForm, setShowForm] = useState(false);
  const [editingVenda, setEditingVenda] = useState(null);
  const [showImportar, setShowImportar] = useState(false);
  const [showCodigo, setShowCodigo] = useState(false);
  const [codigoLiberacao, setCodigoLiberacao] = useState('');
  const [showCodigos, setShowCodigos] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [user, setUser] = useState(null);
  const now = new Date();
  const [dataInicio, setDataInicio] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`);
  const [dataFim, setDataFim] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`);
  const [produtosFiltro, setProdutosFiltro] = useState([]);
  const [vendedoresFiltro, setVendedoresFiltro] = useState([]);
  const [vendedorDropOpen, setVendedorDropOpen] = useState(false);
  const [produtoDropOpen, setProdutoDropOpen] = useState(false);
  const vendedorDropRef = useRef(null);
  const produtoDropRef = useRef(null);
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [detalheConsulta, setDetalheConsulta] = useState(null);
  const [menuFerramentas, setMenuFerramentas] = useState(false);
  const ferramentasRef = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (vendedorDropRef.current && !vendedorDropRef.current.contains(e.target)) setVendedorDropOpen(false);
      if (produtoDropRef.current && !produtoDropRef.current.contains(e.target)) setProdutoDropOpen(false);
      if (ferramentasRef.current && !ferramentasRef.current.contains(e.target)) setMenuFerramentas(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const [gerandoRelatorioPDF, setGerandoRelatorioPDF] = useState(false);
  const [gerandoRelatorioSelecionadas, setGerandoRelatorioSelecionadas] = useState(false);
  const queryClient = useQueryClient();

  React.useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {});
  }, []);

  const isAdmin = user?.role === 'admin' || user?.permissao_admin === true;
  // Acesso só de consulta (perfil restrito): sem lançar, editar ou excluir vendas.
  const somenteConsulta = !!perfilRestrito(user)?.somenteLeitura;

  const { data: vendas = [], isLoading } = useQuery({
    queryKey: ['vendas'],
    queryFn: () => base44.entities.Venda.list('-data'),
  });

  const { data: produtos = [] } = useQuery({
    queryKey: ['produtos'],
    queryFn: () => base44.entities.Produto.list('nome'),
  });

  const { data: vendedores = [] } = useQuery({
    queryKey: ['vendedores'],
    queryFn: async () => filtrarGerentesConsulta(await base44.entities.Vendedor.list('nome')),
  });

  const sleep = (ms) => new Promise(r => setTimeout(r, ms));

  const createMutation = useMutation({
    mutationFn: async (data) => {
      // Recorrência vinculada a uma parcela: caminho único no servidor (1 parcela = 1 venda, sem duplicar)
      if (data.tipo_venda === 'recorrencia' && data._parcelaId) {
        const r = await base44.functions.invoke('receberParcelaVenda', {
          parcela_id: data._parcelaId, valor_recebido: parseFloat(data.valor) || undefined, data_recebimento: data.data,
          observacao: data.observacao || undefined,
        });
        const d = r?.data || r;
        if (d?.error) throw new Error(d.error);
        return { id: d.venda_id, ja_recebida: !!d.ja_recebida };
      }
      // Trava: nenhuma venda sem vendedor responsável definido
      if (!data.vendedor_id || !data.assessor_comercial) {
        throw new Error('Selecione o vendedor responsável pela venda.');
      }
      // Venda manual bloqueada: exige código de liberação da gerência (uso único)
      if (!isAdmin && !codigoLiberacao) {
        throw new Error('É necessário um código de liberação da gerência para lançar uma venda manual.');
      }
      const { _parcelasPreview, _parcelaId, ...vendaData } = data;
      // Câmbio: venda contabilizada apenas com a NF e o pagamento (sem contrato)
      // Trava anti-duplicidade: mesmo cliente + produto + valor + data já lançado (por qualquer vendedor)
      if (vendaData.cpf_cnpj) {
        const mesmoDia = await base44.entities.Venda.filter({ cpf_cnpj: vendaData.cpf_cnpj, data: vendaData.data });
        const igual = mesmoDia.find(d => Math.abs((Number(d.valor) || 0) - (parseFloat(vendaData.valor) || 0)) < 0.005 && (d.produto || '') === (vendaData.produto || ''));
        if (igual) throw new Error(`Já existe um lançamento igual: ${igual.produto}, ${Number(igual.valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}, vendedor ${igual.assessor_comercial || '—'}, em ${String(vendaData.data).split('-').reverse().join('/')}. Para evitar lançamento e comissão em duplicidade, confirme com a gerência.`);
      }
      const venda = await base44.entities.Venda.create({
        ...vendaData,
        origem_registro: 'manual',
        exige_documentos: !produtoSemContrato(data.produto),
        codigo_liberacao: codigoLiberacao || '',
        autorizacao_status: 'autorizada',
        autorizada_por: user?.email || '',
        autorizada_em: new Date().toISOString(),
      });
      await sleep(400);

      // Consome o código de liberação (uso único, vinculado a esta venda)
      if (codigoLiberacao) {
        try {
          await base44.functions.invoke('codigoLiberacaoVenda', {
            acao: 'consumir',
            codigo: codigoLiberacao,
            venda_id: venda.id,
          });
          setCodigoLiberacao('');
        } catch (e) {
          toast.warning('Venda criada, mas o código de liberação não foi marcado como usado: ' + e.message);
        }
      }

      // Comissão do vendedor (sobre o valor da entrada)
      if (data.vendedor_id && data.valor && data.percentual_comissao) {
        await base44.entities.Comissao.create({
          venda_id: venda.id,
          vendedor_id: data.vendedor_id,
          vendedor_nome: data.assessor_comercial,
          valor_venda: data.valor,
          percentual: data.percentual_comissao,
          valor_comissao: (data.valor * data.percentual_comissao) / 100,
          data_venda: data.data,
          pago: false
        });
        await sleep(300);
      }

      // Comissões dos indicadores (múltiplos) — sequencial com delay
      const indicadores = data.indicadores || [];
      for (const ind of indicadores) {
        if (ind.id && ind.percentual > 0) {
          if (ind.tipo === 'vendedor') {
            await base44.entities.Comissao.create({
              venda_id: venda.id,
              vendedor_id: ind.id,
              vendedor_nome: ind.nome,
              valor_venda: data.valor,
              percentual: ind.percentual,
              valor_comissao: (data.valor * ind.percentual) / 100,
              data_venda: data.data,
              pago: false,
              tipo: 'comissao'
            });
          } else {
            await base44.entities.ComissaoEspelhamento.create({
              venda_id: venda.id,
              vendedor_id: ind.id,
              vendedor_nome: ind.nome,
              valor_venda: data.valor,
              percentual: ind.percentual,
              valor_comissao: (data.valor * ind.percentual) / 100,
              data_venda: data.data,
              pago: false
            });
          }
          await sleep(300);
        }
      }

      // Auto-vincula o cliente ao vendedor da venda
      if (data.cliente && data.cliente.trim() && data.vendedor_id) {
        const clientesExistentes = await base44.entities.Cliente.filter({ nome: data.cliente.trim() });
        if (clientesExistentes.length > 0) {
          const cli = clientesExistentes[0];
          if (!cli.vendedor_id) {
            await base44.entities.Cliente.update(cli.id, {
              vendedor_id: data.vendedor_id,
              vendedor_nome: data.assessor_comercial
            });
          }
        } else {
          await sleep(300);
          await base44.entities.Cliente.create({
            nome: data.cliente.trim(),
            cpf_cnpj: data.cpf_cnpj || '',
            vendedor_id: data.vendedor_id,
            vendedor_nome: data.assessor_comercial
          });
        }
      }

      // Criar parcelas via backend function (evita rate limit)
      const parcelas = _parcelasPreview || [];
      if (parcelas.length > 0) {
        await sleep(500);
        await base44.functions.invoke('criarParcelasVenda', {
          venda_id: venda.id,
          parcelas,
          venda_data: {
            cliente: data.cliente || '',
            cpf_cnpj: data.cpf_cnpj || '',
            produto: data.produto || '',
            vendedor_id: data.vendedor_id || '',
            assessor_comercial: data.assessor_comercial || '',
            percentual_comissao: data.percentual_comissao || 0,
            indicadores: data.indicadores || [],
            forma_pagamento: data.forma_pagamento || '',
          },
        });
      }

      // Contrato obrigatório: todo novo registro de venda já nasce com o contrato gerado
      // (Câmbio não gera contrato — apenas a NF e o pagamento)
      if (!produtoSemContrato(data.produto)) {
        try {
          const totalContrato = parseFloat(data.valor_total_contrato) || parseFloat(data.valor) || 0;
          const contrato = await base44.entities.Contrato.create({
            tipo: tipoContratoDoProduto(data.produto),
            nome: (data.cliente || '').trim() || 'Cliente a definir',
            cpf_cnpj: data.cpf_cnpj || '',
            valor_total: totalContrato,
            valor_adesao: parseFloat(data.valor) || 0,
            vendedor_id: data.vendedor_id,
            vendedor_nome: data.assessor_comercial,
            data_contrato: data.data,
            status: 'rascunho',
            observacoes: `Contrato gerado automaticamente a partir do lançamento de venda${data.observacao ? ` — ${data.observacao}` : ''}`,
          });
          await base44.entities.Venda.update(venda.id, { contrato_id: contrato.id });
          venda.contrato_id = contrato.id;
        } catch (e) {
          toast.warning('Venda criada, mas não foi possível gerar o contrato vinculado: ' + e.message);
        }
      }

      // Implantação agora é criada automaticamente pela automação de entidade (criarImplantacaoAutomatica)

      return venda;
    },
    onError: (err) => {
      toast.error(err?.message || 'Erro ao salvar a venda.');
    },
    onSuccess: (_, data) => {
      queryClient.invalidateQueries(['vendas']);
      queryClient.invalidateQueries(['comissoes']);
      queryClient.invalidateQueries(['comissoesEspelhamento']);
      queryClient.invalidateQueries(['clientes']);
      queryClient.invalidateQueries(['pipeline']);
      queryClient.invalidateQueries(['agenda-contatos']);
      queryClient.invalidateQueries(['implantacoes']);
      queryClient.invalidateQueries(['contratos']);
      queryClient.invalidateQueries(['codigos-liberacao-venda']);
      setShowForm(false);
      setCodigoLiberacao('');
      const np = data.num_parcelas || 1;
      toast.success(np > 1 ? `Venda criada! ${np - 1} parcela(s) adicionada(s) ao Pipeline.` : 'Venda criada com sucesso!');
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      const { _parcelasPreview, ...vendaData } = data;
      // Garante que o produto e demais campos são explicitamente enviados
      const venda = await base44.entities.Venda.update(id, {
        ...vendaData,
        produto: data.produto,
      });

      // Atualiza comissão do vendedor
      const comissoesVend = await base44.entities.Comissao.filter({ venda_id: id });
      if (comissoesVend.length > 0) {
        await base44.entities.Comissao.update(comissoesVend[0].id, {
          vendedor_id: data.vendedor_id,
          vendedor_nome: data.assessor_comercial,
          valor_venda: data.valor,
          percentual: data.percentual_comissao,
          valor_comissao: (data.valor * data.percentual_comissao) / 100,
          data_venda: data.data
        });
      } else if (data.vendedor_id) {
        await base44.entities.Comissao.create({
          venda_id: id,
          vendedor_id: data.vendedor_id,
          vendedor_nome: data.assessor_comercial,
          valor_venda: data.valor,
          percentual: data.percentual_comissao ?? 0,
          valor_comissao: (data.valor * (data.percentual_comissao ?? 0)) / 100,
          data_venda: data.data,
          pago: false
        });
      }

      // Reconstrói comissões de indicadores — apaga todas e recria
      const [comissoesEsp, todasComissoes, parcelas] = await Promise.all([
        base44.entities.ComissaoEspelhamento.filter({ venda_id: id }),
        base44.entities.Comissao.filter({ venda_id: id }),
        base44.entities.ParcelaVenda.filter({ venda_id: id }),
      ]);

      await Promise.all(comissoesEsp.map(c => base44.entities.ComissaoEspelhamento.delete(c.id)));

      // Remove comissões extras de vendedores usados como indicadores (mantém bônus)
      const comissaoVendedorPrincipal = todasComissoes.find(c => c.vendedor_id === data.vendedor_id && c.tipo !== 'bonus');
      await Promise.all(
        todasComissoes
          .filter(c => c.id !== comissaoVendedorPrincipal?.id && c.tipo !== 'bonus')
          .map(c => base44.entities.Comissao.delete(c.id))
      );

      const indicadores = data.indicadores || [];
      for (const ind of indicadores) {
        if (ind.id && ind.percentual > 0) {
          if (ind.tipo === 'vendedor') {
            await base44.entities.Comissao.create({
              venda_id: id, vendedor_id: ind.id, vendedor_nome: ind.nome,
              valor_venda: data.valor, percentual: ind.percentual,
              valor_comissao: (data.valor * ind.percentual) / 100,
              data_venda: data.data, pago: false, tipo: 'comissao'
            });
          } else {
            await base44.entities.ComissaoEspelhamento.create({
              venda_id: id, vendedor_id: ind.id, vendedor_nome: ind.nome,
              valor_venda: data.valor, percentual: ind.percentual,
              valor_comissao: (data.valor * ind.percentual) / 100,
              data_venda: data.data, pago: false
            });
          }
        }
      }

      // Atualiza parcelas vinculadas usando valores editados pelo usuário (_parcelasPreview) quando disponíveis
      const totalParc = data.num_parcelas || 1;
      const novoValorRestante = (parseFloat(data.valor_total_contrato) || parseFloat(data.valor) || 0) - (parseFloat(data.valor) || 0);

      for (const parcela of parcelas) {
        // Busca o valor editado pelo usuário para este número de parcela
        const parcelaEditada = _parcelasPreview?.find(p => p.numero === parcela.numero_parcela);
        const novoValorParcela = parcelaEditada?.valor ?? (totalParc > 0 ? novoValorRestante / totalParc : parcela.valor_parcela);
        const novoVencimento = parcelaEditada?.vencimento ?? parcela.data_vencimento;

        await base44.entities.ParcelaVenda.update(parcela.id, {
          cliente_nome: data.cliente || parcela.cliente_nome,
          cliente_cpf_cnpj: data.cpf_cnpj || parcela.cliente_cpf_cnpj,
          produto: data.produto || parcela.produto,
          vendedor_id: data.vendedor_id || parcela.vendedor_id,
          vendedor_nome: data.assessor_comercial || parcela.vendedor_nome,
          percentual_comissao: data.percentual_comissao ?? parcela.percentual_comissao,
          indicadores: data.indicadores || parcela.indicadores,
          valor_parcela: novoValorParcela,
          data_vencimento: novoVencimento,
          total_parcelas: totalParc,
        });

        // Atualiza o Pipeline vinculado
        if (parcela.pipeline_id) {
          await base44.entities.Pipeline.update(parcela.pipeline_id, {
            cliente_nome: data.cliente || '',
            cliente_cpf_cnpj: data.cpf_cnpj || '',
            produto: `${data.produto} (Parcela ${parcela.numero_parcela}/${totalParc})`,
            valor_estimado: novoValorParcela,
            vendedor_id: data.vendedor_id || '',
            vendedor_nome: data.assessor_comercial || '',
          });
        }
      }

      // Cria parcelas faltantes (quando num_parcelas aumentou ou nunca foram criadas)
      const numerosExistentes = new Set(parcelas.map(p => p.numero_parcela));
      const parcelasFaltantes = (_parcelasPreview || []).filter(p => !numerosExistentes.has(p.numero));
      if (parcelasFaltantes.length > 0) {
        await base44.functions.invoke('criarParcelasVenda', {
          venda_id: id,
          parcelas: parcelasFaltantes,
          venda_data: {
            cliente: data.cliente || '',
            cpf_cnpj: data.cpf_cnpj || '',
            produto: data.produto || '',
            vendedor_id: data.vendedor_id || '',
            assessor_comercial: data.assessor_comercial || '',
            percentual_comissao: data.percentual_comissao || 0,
            indicadores: data.indicadores || [],
            forma_pagamento: data.forma_pagamento || '',
          },
        });
      }

      // Atualiza AgendaContato vinculados (lead_id = venda.id)
      const agendas = await base44.entities.AgendaContato.filter({ lead_id: id });
      await Promise.all(
        agendas.filter(a => a.status === 'pendente').map(a =>
          base44.entities.AgendaContato.update(a.id, {
            lead_nome: `${data.cliente || 'Cliente'} — Parcela`,
            lead_cpf_cnpj: data.cpf_cnpj || '',
            vendedor_id: data.vendedor_id || a.vendedor_id,
            vendedor_nome: data.assessor_comercial || a.vendedor_nome,
          })
        )
      );

      return venda;
    },
    onSuccess: async (updatedVenda) => {
      await queryClient.invalidateQueries(['vendas']);
      await queryClient.refetchQueries(['vendas']);
      queryClient.invalidateQueries(['comissoes']);
      queryClient.invalidateQueries(['comissoesEspelhamento']);
      queryClient.invalidateQueries(['pipeline']);
      queryClient.invalidateQueries(['parcelas-venda-pipeline']);
      queryClient.invalidateQueries(['agenda-contatos']);
      setShowForm(false);
      setEditingVenda(null);
      toast.success('Venda e registros vinculados atualizados!');
    },
  });

  // Autorização da gerência para cada lançamento manual
  const autorizarMutation = useMutation({
    mutationFn: ({ venda, aprovada }) => base44.entities.Venda.update(venda.id, {
      autorizacao_status: aprovada ? 'autorizada' : 'rejeitada',
      autorizada_por: user?.email || '',
      autorizada_em: new Date().toISOString(),
    }),
    onSuccess: (_, { aprovada }) => {
      queryClient.invalidateQueries(['vendas']);
      toast.success(aprovada ? 'Lançamento autorizado pela gerência.' : 'Lançamento não autorizado.');
    },
    onError: (err) => toast.error('Erro: ' + err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      // Busca todas entidades relacionadas em paralelo
      const [comissoes, comissoesEsp, parcelas, agendas, notasFiscais] = await Promise.all([
        base44.entities.Comissao.filter({ venda_id: id }),
        base44.entities.ComissaoEspelhamento.filter({ venda_id: id }),
        base44.entities.ParcelaVenda.filter({ venda_id: id }),
        base44.entities.AgendaContato.filter({ lead_id: id }),
        base44.entities.NotaFiscal.filter({ venda_id: id }),
      ]);

      // Coleta os pipeline_ids vinculados às parcelas para remover do Pipeline
      const pipelineIds = parcelas.map(p => p.pipeline_id).filter(Boolean);

      // Remove tudo em paralelo
      await Promise.all([
        ...comissoes.map(c => base44.entities.Comissao.delete(c.id)),
        ...comissoesEsp.map(c => base44.entities.ComissaoEspelhamento.delete(c.id)),
        ...parcelas.map(p => base44.entities.ParcelaVenda.delete(p.id)),
        ...agendas.map(a => base44.entities.AgendaContato.delete(a.id)),
        // Desvincula NFs (não deleta a NF, apenas remove o venda_id)
        ...notasFiscais.map(nf => base44.entities.NotaFiscal.update(nf.id, { venda_id: '', paga: false })),
      ]);

      // Remove registros do Pipeline vinculados às parcelas
      await Promise.all(pipelineIds.map(pid => base44.entities.Pipeline.delete(pid)));

      return base44.entities.Venda.delete(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['vendas']);
      queryClient.invalidateQueries(['comissoes']);
      queryClient.invalidateQueries(['comissoesEspelhamento']);
      queryClient.invalidateQueries(['pipeline']);
      queryClient.invalidateQueries(['parcelas-venda-pipeline']);
      queryClient.invalidateQueries(['agenda-contatos']);
      queryClient.invalidateQueries(['notasfiscais']);
      toast.success('Venda e todos os registros vinculados foram excluídos!');
    },
  });

  const handleSave = (data) => {
    if (editingVenda) {
      updateMutation.mutate({ id: editingVenda.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleEdit = (venda) => {
    setEditingVenda(venda);
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    if ((await confirmar('Tem certeza que deseja excluir esta venda?'))) {
      deleteMutation.mutate(id);
    }
  };

  const handleDuplicate = async (venda) => {
    if (!(await confirmar(`Duplicar a venda de "${venda.cliente || venda.produto}"?`))) return;
    const { id, created_date, updated_date, created_by, ...dados } = venda;
    createMutation.mutate({ ...dados, data: todayBrasilia() });
  };

  const filteredVendas = vendas.filter(venda => {
    const term = searchTerm.toLowerCase();
    const matchSearch = (
      venda.produto?.toLowerCase().includes(term) ||
      venda.assessor_comercial?.toLowerCase().includes(term) ||
      venda.cliente?.toLowerCase().includes(term) ||
      venda.cpf_cnpj?.includes(term)
    );

    const matchData = (!dataInicio || venda.data >= dataInicio) && (!dataFim || venda.data <= dataFim);
    const matchProduto = produtosFiltro.length === 0 || produtosFiltro.some(p => venda.produto?.includes(p));
    const matchVendedor = vendedoresFiltro.length === 0 || vendedoresFiltro.some(nome => venda.assessor_comercial?.includes(nome));

    return matchSearch && matchData && matchProduto && matchVendedor;
  });

  // Produção: somente vendas autorizadas e com contrato assinado + comprovante anexados
  const vendasEmProducao = filteredVendas.filter(vendaContaProducao);
  const vendasAguardandoAutorizacao = filteredVendas.filter(v => v.autorizacao_status === 'pendente').length;
  const vendasSemDocumentos = filteredVendas.filter(v =>
    v.autorizacao_status !== 'pendente' && v.autorizacao_status !== 'rejeitada' &&
    v.exige_documentos && !vendaContaProducao(v)
  ).length;

  const totalAcumulado = vendasEmProducao.reduce((sum, v) => sum + (v.valor || 0), 0);

  const exportarVendas = () => {
    const csv = [
      ['Data', 'Produto', 'Cliente', 'CPF/CNPJ', 'Vendedor', 'Valor', 'Forma Pagamento'],
      ...filteredVendas.map(v => [
        v.data ? format(parseISO(v.data), 'dd/MM/yyyy') : '',
        v.produto || '',
        v.cliente || '',
        v.cpf_cnpj || '',
        v.assessor_comercial || '',
        v.valor || '',
        v.forma_pagamento || ''
      ])
    ].map(row => row.join(';')).join('\n');
    
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `vendas_${todayBrasilia()}.csv`;
    link.click();
    toast.success('Vendas exportadas!');
  };

  const exportarClientes = () => {
    const clientesUnicos = [...new Set(filteredVendas
      .filter(v => v.cliente && v.cliente.trim())
      .map(v => ({ cliente: v.cliente, cpf_cnpj: v.cpf_cnpj }))
      .map(c => JSON.stringify(c)))]
      .map(c => JSON.parse(c));
    
    const csv = [
      ['Cliente', 'CPF/CNPJ'],
      ...clientesUnicos.map(c => [c.cliente, c.cpf_cnpj || ''])
    ].map(row => row.join(';')).join('\n');
    
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `clientes_${todayBrasilia()}.csv`;
    link.click();
    toast.success('Clientes exportados!');
  };

  const toggleSelecaoMutation = useMutation({
    mutationFn: async ({ id, selecionada }) => {
      return base44.entities.Venda.update(id, { selecionada_relatorio: selecionada });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['vendas']);
    },
  });

  const vendasSelecionadas = filteredVendas.filter(v => v.selecionada_relatorio === true);

  const gerarRelatorioSelecionadasPDF = async () => {
    if (vendasSelecionadas.length === 0) {
      toast.error('Nenhuma venda selecionada. Marque o quadrado à esquerda da linha para incluir no relatório.');
      return;
    }
    setGerandoRelatorioSelecionadas(true);
    try {
      const response = await base44.functions.invoke('gerarRelatorioVendasPDF', {
        vendasIds: vendasSelecionadas.map(v => v.id),
      });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `relatorio-vendas-selecionadas-${todayBrasilia()}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Relatório gerado com ${vendasSelecionadas.length} venda(s) selecionada(s)!`);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Erro ao gerar relatório');
    }
    setGerandoRelatorioSelecionadas(false);
  };

  const limparSelecao = async () => {
    if (vendasSelecionadas.length === 0) return;
    if (!(await confirmar(`Limpar a seleção de ${vendasSelecionadas.length} venda(s)?`))) return;
    await Promise.all(vendasSelecionadas.map(v => base44.entities.Venda.update(v.id, { selecionada_relatorio: false })));
    queryClient.invalidateQueries(['vendas']);
    toast.success('Seleção limpa.');
  };

  const gerarRelatorioVendasPDF = async () => {
    setGerandoRelatorioPDF(true);
    try {
      const response = await base44.functions.invoke('gerarRelatorioVendasPDF', {
        dataInicio,
        dataFim,
        // Seleção múltipla: o relatório considera todos os produtos e gerentes marcados
        vendedores: vendedoresFiltro,
        produtos: produtosFiltro
      });
      
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `relatorio-vendas-${todayBrasilia()}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Relatório gerado!');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Erro ao gerar relatório');
    }
    setGerandoRelatorioPDF(false);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6 vx-pagina-padrao">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex justify-between items-center flex-wrap gap-3">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Gestão de Vendas</h1>
            <p className="text-gray-600 mt-1">Controle completo das suas vendas</p>
          </div>
          <div className="flex gap-2 items-center">
            {isAdmin && vendasSelecionadas.length > 0 && (
              <button type="button" onClick={gerarRelatorioSelecionadasPDF} disabled={gerandoRelatorioSelecionadas} className="vx-contorno">
                {gerandoRelatorioSelecionadas ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckSquare className="w-4 h-4" />}
                Relatório das selecionadas ({vendasSelecionadas.length})
              </button>
            )}
            {isAdmin && (
              <div ref={ferramentasRef} className="relative">
                <button type="button" onClick={() => setMenuFerramentas(o => !o)} className="vx-contorno" aria-haspopup="menu" aria-expanded={menuFerramentas}>
                  <MoreHorizontal className="w-4 h-4" /> Ferramentas <ChevronDown className={`w-3.5 h-3.5 transition-transform ${menuFerramentas ? 'rotate-180' : ''}`} />
                </button>
                {menuFerramentas && (
                  <div role="menu" className="vx-menu-flutuante">
                    {[
                      ['Dashboard', BarChart3, null, createPageUrl('Dashboard')],
                      ['Importar histórico', FileSpreadsheet, () => setShowImportar(true)],
                      [gerandoRelatorioPDF ? 'Gerando relatório…' : 'Relatório PDF do período', FileText, gerarRelatorioVendasPDF, null, gerandoRelatorioPDF],
                      ['Exportar vendas (CSV)', Download, exportarVendas],
                      ['Exportar clientes (CSV)', Download, exportarClientes],
                      ['Códigos de liberação', KeyRound, () => setShowCodigos(true)],
                    ].map(([rotulo, Icone, acao, link, ocupado]) => link ? (
                      <Link key={rotulo} to={link} role="menuitem" className="vx-menu-item" onClick={() => setMenuFerramentas(false)}><Icone className="w-4 h-4" /> {rotulo}</Link>
                    ) : (
                      <button key={rotulo} type="button" role="menuitem" disabled={!!ocupado} className="vx-menu-item" onClick={() => { setMenuFerramentas(false); acao(); }}><Icone className="w-4 h-4" /> {rotulo}</button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {!somenteConsulta && <Button
              onClick={() => {
                if (isAdmin) {
                  setEditingVenda(null);
                  setShowForm(true);
                } else {
                  setCodigoLiberacao('');
                  setShowCodigo(true);
                }
              }}
              className="vx-novo" data-novo
            >
              <Plus className="w-4 h-4" />
              {isAdmin ? 'Nova venda' : 'Nova venda (com código)'}
            </Button>}
          </div>
        </div>

        {detalheConsulta && <DetalheVendaConsulta venda={detalheConsulta} onClose={() => setDetalheConsulta(null)} />}

        {showImportar && (
          <ImportarVendasModal onClose={() => setShowImportar(false)} />
        )}

        {showCodigo && (
          <ModalCodigoLiberacao
            onClose={() => setShowCodigo(false)}
            onConfirm={(codigo) => {
              setCodigoLiberacao(codigo);
              setShowCodigo(false);
              setEditingVenda(null);
              setShowForm(true);
            }}
          />
        )}

        {showCodigos && user && (
          <GerenciarCodigosModal user={user} onClose={() => setShowCodigos(false)} />
        )}

        {showForm && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl my-6 relative">
              <button
                onClick={() => { setShowForm(false); setEditingVenda(null); }}
                className="absolute top-4 right-4 z-10 p-1.5 hover:bg-gray-100 rounded-lg text-gray-400 hover:text-gray-700 transition"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
              </button>
              <VendaForm
                venda={editingVenda}
                onSave={handleSave}
                onCancel={() => {
                  setShowForm(false);
                  setEditingVenda(null);
                  setCodigoLiberacao('');
                }}
                isLoading={createMutation.isPending || updateMutation.isPending}
                isAdmin={isAdmin}
              />
            </div>
          </div>
        )}

        {/* Regras de produção */}
        <div className="rounded-2xl px-4 py-3 text-[11px] flex flex-wrap items-center gap-x-3 gap-y-1"
          style={{ background: 'rgba(0,212,170,0.06)', border: '1px solid rgba(255,255,255,0.08)', color: 'rgba(230,237,243,0.6)' }}>
          <span className="font-bold uppercase tracking-wider" style={{ color: '#00D4AA' }}>Conta na produção:</span>
          <span>vendedor responsável definido</span>
          <span>· contrato gerado automaticamente</span>
          <span>· código de liberação da gerência (venda manual)</span>
          <span>· contrato assinado + comprovante de pagamento anexados</span>
        </div>

        {/* Contadores */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex items-center gap-4">
            <div className="p-3 rounded-xl bg-blue-50">
              <BarChart3 className="w-5 h-5 text-[#1a3150]" />
            </div>
            <div>
              <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">Total Cadastradas</p>
              <p className="text-2xl font-bold text-gray-900">{vendas.length}</p>
            </div>
          </div>
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex items-center gap-4">
            <div className="p-3 rounded-xl bg-amber-50">
              <Filter className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">No Período Filtrado</p>
              <p className="text-2xl font-bold text-gray-900">{filteredVendas.length}</p>
            </div>
          </div>
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex items-center gap-4">
            <div className="p-3 rounded-xl bg-emerald-50">
              <Search className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">Volume do Período (produção)</p>
              <p className="text-2xl font-bold text-emerald-600">{totalAcumulado.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
              <p className="text-[10px] text-gray-400 mt-0.5">
                {vendasEmProducao.length} na produção
                {vendasAguardandoAutorizacao > 0 && ` · ${vendasAguardandoAutorizacao} aguardando gerência`}
                {vendasSemDocumentos > 0 && ` · ${vendasSemDocumentos} sem documentos`}
              </p>
            </div>
          </div>
        </div>

        {/* Barra de busca e filtros (compacta, no padrão das células) */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <label className="vx-busca-pill">
              <Search className="w-4 h-4" style={{ color: '#6F7888' }} aria-hidden="true" />
              <input value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Cliente, CPF/CNPJ, produto ou vendedor" aria-label="Buscar vendas" />
              {searchTerm && <button type="button" onClick={() => setSearchTerm('')} aria-label="Limpar busca" style={{ color: '#8E97A8' }}><X className="w-3.5 h-3.5" /></button>}
            </label>
            <AtalhosPeriodo inicio={dataInicio} fim={dataFim} onChange={(i, f) => { setDataInicio(i); setDataFim(f); }} />
            <div className="flex-1" />
            <button type="button" onClick={() => setMostrarFiltros(o => !o)} className={`vx-contorno ${mostrarFiltros ? 'ativo' : ''}`} aria-expanded={mostrarFiltros}>
              <SlidersHorizontal className="w-4 h-4" /> Filtros
              {(vendedoresFiltro.length + produtosFiltro.length) > 0 && <span className="vx-contador">{vendedoresFiltro.length + produtosFiltro.length}</span>}
            </button>
          </div>
          {(vendedoresFiltro.length > 0 || produtosFiltro.length > 0) && (
            <div className="flex flex-wrap gap-2">
              {vendedoresFiltro.map(n => (
                <button key={`v-${n}`} type="button" className="vx-etiqueta" onClick={() => setVendedoresFiltro(p => p.filter(x => x !== n))} title="Remover filtro">Vendedor: {n} <X className="w-3 h-3" /></button>
              ))}
              {produtosFiltro.map(n => (
                <button key={`p-${n}`} type="button" className="vx-etiqueta" onClick={() => setProdutosFiltro(p => p.filter(x => x !== n))} title="Remover filtro">Produto: {n} <X className="w-3 h-3" /></button>
              ))}
            </div>
          )}
          {mostrarFiltros && (
          <div className="vx-painel-filtros">
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              <div>
                <Label>Data Início</Label>
                <Input
                  type="date"
                  value={dataInicio}
                  onChange={(e) => setDataInicio(e.target.value)}
                />
              </div>
              <div>
                <Label>Data Fim</Label>
                <Input
                  type="date"
                  value={dataFim}
                  onChange={(e) => setDataFim(e.target.value)}
                />
              </div>
              <div ref={vendedorDropRef}>
                <Label>Vendedor</Label>
                <div className="relative">
                  <button type="button" onClick={() => setVendedorDropOpen(o => !o)}
                    className="w-full flex items-center justify-between px-3 py-2 border border-input rounded-md text-sm bg-background hover:bg-gray-50 transition text-left h-9">
                    <span className={vendedoresFiltro.length === 0 ? 'text-gray-500' : 'text-gray-900 truncate'}>
                      {vendedoresFiltro.length === 0 ? 'Todos Vendedores' : vendedoresFiltro.length === 1 ? vendedoresFiltro[0] : `${vendedoresFiltro.length} selecionados`}
                    </span>
                    <ChevronDown className={`w-4 h-4 text-gray-400 flex-shrink-0 ml-1 transition-transform ${vendedorDropOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {vendedorDropOpen && (
                    <div className="absolute z-40 left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg max-h-64 overflow-y-auto">
                      <button type="button" onClick={() => setVendedoresFiltro([])}
                        className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-gray-50 text-left text-sm transition">
                        <span className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${vendedoresFiltro.length === 0 ? 'bg-[#1a3150] border-[#1a3150]' : 'border-gray-300'}`}>
                          {vendedoresFiltro.length === 0 && <Check className="w-3 h-3 text-white" />}
                        </span>
                        <span className="text-gray-800 font-medium">Todos</span>
                      </button>
                      {vendedores.filter(v => v.ativo).map(v => (
                        <button key={v.id} type="button" onClick={() => setVendedoresFiltro(prev => prev.includes(v.nome) ? prev.filter(n => n !== v.nome) : [...prev, v.nome])}
                          className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-gray-50 text-left text-sm transition">
                          <span className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${vendedoresFiltro.includes(v.nome) ? 'bg-[#1a3150] border-[#1a3150]' : 'border-gray-300'}`}>
                            {vendedoresFiltro.includes(v.nome) && <Check className="w-3 h-3 text-white" />}
                          </span>
                          <span className="text-gray-800 uppercase">{v.nome}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div ref={produtoDropRef}>
                <Label>Produto</Label>
                <div className="relative">
                  <button type="button" onClick={() => setProdutoDropOpen(o => !o)}
                    className="w-full flex items-center justify-between px-3 py-2 border border-input rounded-md text-sm bg-background hover:bg-gray-50 transition text-left h-9">
                    <span className={produtosFiltro.length === 0 ? 'text-gray-500' : 'text-gray-900 truncate'}>
                      {produtosFiltro.length === 0 ? 'Todos os Produtos' : produtosFiltro.length === 1 ? produtosFiltro[0] : `${produtosFiltro.length} selecionados`}
                    </span>
                    <ChevronDown className={`w-4 h-4 text-gray-400 flex-shrink-0 ml-1 transition-transform ${produtoDropOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {produtoDropOpen && (
                    <div className="absolute z-40 left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg max-h-64 overflow-y-auto">
                      <button type="button" onClick={() => setProdutosFiltro([])}
                        className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-gray-50 text-left text-sm transition">
                        <span className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${produtosFiltro.length === 0 ? 'bg-[#1a3150] border-[#1a3150]' : 'border-gray-300'}`}>
                          {produtosFiltro.length === 0 && <Check className="w-3 h-3 text-white" />}
                        </span>
                        <span className="text-gray-800 font-medium">Todos</span>
                      </button>
                      {produtos.map(p => (
                        <button key={p.id} type="button" onClick={() => setProdutosFiltro(prev => prev.includes(p.nome) ? prev.filter(n => n !== p.nome) : [...prev, p.nome])}
                          className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-gray-50 text-left text-sm transition">
                          <span className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${produtosFiltro.includes(p.nome) ? 'bg-[#1a3150] border-[#1a3150]' : 'border-gray-300'}`}>
                            {produtosFiltro.includes(p.nome) && <Check className="w-3 h-3 text-white" />}
                          </span>
                          <span className="text-gray-800">{p.nome}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div className="flex items-end">
                <Button 
                  variant="outline" 
                  onClick={() => {
                    const n = new Date();
                    setDataInicio(`${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-01`);
                    setDataFim(`${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')}`);
                    setProdutosFiltro([]);
                    setVendedoresFiltro([]);
                  }}
                >
                  Limpar filtros
                </Button>
              </div>
            </div>
          </div>
          )}
        </div>

        <Card>
          <CardHeader>
            <div className="flex justify-between items-center">
              <CardTitle>Vendas ({filteredVendas.length})</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    {isAdmin && <TableHead className="w-10 text-center">
                      <button onClick={limparSelecao} title="Limpar seleção" disabled={vendasSelecionadas.length === 0}
                        className="inline-flex" style={{ opacity: vendasSelecionadas.length === 0 ? 0.4 : 1 }}>
                        <CheckSquare className="w-4 h-4" style={{ color: vendasSelecionadas.length > 0 ? '#00D4AA' : undefined }} />
                      </button>
                    </TableHead>}
                    <TableHead>Data</TableHead>
                    <TableHead>Produto</TableHead>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Vendedor</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead>Valor</TableHead>
                    <TableHead>Forma Pgto</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredVendas.map((venda) => (
                    <TableRow key={venda.id} className="cursor-pointer hover:bg-gray-50" onClick={() => (somenteConsulta ? setDetalheConsulta(venda) : handleEdit(venda))}>
                      {isAdmin && (
                        <TableCell className="text-center" onClick={e => { e.stopPropagation(); toggleSelecaoMutation.mutate({ id: venda.id, selecionada: !venda.selecionada_relatorio }); }}>
                          {venda.selecionada_relatorio
                            ? <CheckSquare className="w-4 h-4 inline-flex" style={{ color: '#00D4AA' }} />
                            : <Square className="w-4 h-4 inline-flex text-gray-400" />}
                        </TableCell>
                      )}
                      <TableCell>
                        {venda.data ? format(parseISO(venda.data), 'dd/MM/yyyy') : '-'}
                      </TableCell>
                      <TableCell className="font-medium">{venda.produto}</TableCell>
                      <TableCell>{venda.cliente || '-'}</TableCell>
                      <TableCell>{venda.assessor_comercial}</TableCell>
                      <TableCell>
                        {venda.time && <Badge variant="secondary">{venda.time}</Badge>}
                      </TableCell>
                      <TableCell>
                        <div className="font-semibold text-green-600">
                          {venda.valor?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                          {venda.valor_total_contrato && venda.valor_total_contrato > venda.valor && (
                            <div className="text-[10px] text-gray-400 font-normal">
                              Contrato: {venda.valor_total_contrato.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                              {venda.num_parcelas > 1 && ` · ${venda.num_parcelas}x`}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {venda.forma_pagamento && (
                          <Badge variant="outline">{venda.forma_pagamento}</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1 items-start">
                          {venda.tipo_venda === 'nova' && <Badge className="bg-emerald-100 text-emerald-700">Nova</Badge>}
                          {venda.tipo_venda === 'recorrencia' && <Badge className="bg-amber-100 text-amber-700" title={venda.venda_origem_id ? 'Vinculada à venda original' : 'Sem vínculo com a venda original (registro antigo)'}>Recorrência{venda.numero_parcela ? ` ${venda.numero_parcela}/${venda.total_parcelas || '?'}` : ''}</Badge>}
                          {!venda.tipo_venda && <Badge className="bg-red-100 text-red-700">⚠ Sem tipo</Badge>}
                          {venda.autorizacao_status === 'pendente' && (
                            <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full whitespace-nowrap"
                              style={{ background: 'rgba(251,191,36,0.15)', color: '#fbbf24' }}>Aguardando gerência</span>
                          )}
                          {venda.autorizacao_status === 'rejeitada' && (
                            <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full whitespace-nowrap"
                              style={{ background: 'rgba(239,68,68,0.15)', color: '#f87171' }}>Não autorizada</span>
                          )}
                          {venda.exige_documentos && !produtoSemContrato(venda.produto) && !venda.contrato_assinado_url && (
                            <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full whitespace-nowrap flex items-center gap-1"
                              style={{ background: 'rgba(239,68,68,0.12)', color: '#fca5a5' }}>
                              <FileWarning className="w-2.5 h-2.5" /> Sem contrato assinado
                            </span>
                          )}
                          {venda.exige_documentos && !produtoSemContrato(venda.produto) && venda.contrato_assinado_url && (venda.comprovantes || []).length === 0 && (
                            <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full whitespace-nowrap flex items-center gap-1"
                              style={{ background: 'rgba(251,191,36,0.12)', color: '#fcd34d' }}>
                              <FileWarning className="w-2.5 h-2.5" /> Sem comprovante
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right" onClick={e => e.stopPropagation()}>
                        <div className="flex justify-end gap-2">
                          {venda.bitrix && (
                            <Button
                              variant="ghost"
                              size="icon"
                              asChild
                            >
                              <a href={venda.bitrix} target="_blank" rel="noopener noreferrer">
                                <ExternalLink className="w-4 h-4" />
                              </a>
                            </Button>
                          )}
                          {isAdmin && venda.autorizacao_status === 'pendente' && (
                            <>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => autorizarMutation.mutate({ venda, aprovada: true })}
                                title="Autorizar lançamento"
                              >
                                <ShieldCheck className="w-4 h-4 text-green-600" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => autorizarMutation.mutate({ venda, aprovada: false })}
                                title="Não autorizar lançamento"
                              >
                                <ShieldX className="w-4 h-4 text-red-500" />
                              </Button>
                            </>
                          )}
                          {isAdmin && (
                            <>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDuplicate(venda)}
                                title="Duplicar venda"
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleEdit(venda)}
                              >
                                <Pencil className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDelete(venda.id)}
                              >
                                <Trash2 className="w-4 h-4 text-red-600" />
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filteredVendas.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={isAdmin ? 10 : 9} className="text-center py-8 text-gray-500">
                        Nenhuma venda encontrada
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}