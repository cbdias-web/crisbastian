import { useState, useEffect } from "react";
import AvatarPickerModal from "@/components/vendedores/AvatarPickerModal";
import VendedorPerformancePopup from "@/components/vendedores/VendedorPerformancePopup";
import { base44 } from "@/api/base44Client";
import { mesmoNome } from "@/lib/nomes";
import { Plus, X, Edit2, Trash2, UserCheck, Download, FileText, DollarSign, Mail, Send, CheckCircle2, BarChart3, Upload, Plane } from "lucide-react";
import FeriasModal from "@/components/vendedores/FeriasModal";
import { estaDeFerias, formatarPeriodoFerias } from "@/lib/ferias";
import { avatarDoVendedor, mapaAvataresUsuarios } from "@/lib/avatar";
import { toast } from "sonner";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import RelatorioConsolidadoModal from "@/components/vendedores/RelatorioConsolidadoModal";
import { normalizarCelular, formatarCelular } from "@/lib/celular";
import { confirmar } from '@/lib/confirmar';
import { todayBrasilia } from '@/lib/dateUtils';

const EMPTY = { nome: "", email: "", time: "", percentual_comissao: 10, ativo: true, celular_operadora: "", operadora: "Vivo" };

const exportCSV = (vendedores) => {
  const headers = ["Nome", "E-mail", "Time", "Comissão (%)", "Status"];
  const rows = vendedores.map(v => [v.nome || "", v.email || "", v.time || "", v.percentual_comissao ?? "", v.ativo ? "Ativo" : "Inativo"]);
  const csv = [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = "vendedores.csv"; a.click();
  URL.revokeObjectURL(url);
};

export default function Vendedores() {
  const [modal, setModal] = useState(null);
  const [showRelatorioConsolidado, setShowRelatorioConsolidado] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [statusFilter, setStatusFilter] = useState("ativo");
  const [mesFiltro, setMesFiltro] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [geratingPDF, setGeratingPDF] = useState(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [feriasVendedor, setFeriasVendedor] = useState(null);

  const handleAvatarUpload = async (file) => {
    setUploadingAvatar(true);
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    setForm(p => ({ ...p, avatar_url: file_url }));
    setUploadingAvatar(false);
  };

  const [pinnedVendedor, setPinnedVendedor] = useState(null);
  const [modalBonus, setModalBonus] = useState(null);
  const [valorBonus, setValorBonus] = useState("");
  const [sendingEmail, setSendingEmail] = useState(null);
  const [selectedForEmail, setSelectedForEmail] = useState([]);
  const [sendingBulk, setSendingBulk] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [enviosRealizados, setEnviosRealizados] = useState([]);

  const queryClient = useQueryClient();

  const { data: vendedores = [], isLoading } = useQuery({
    queryKey: ["vendedores"],
    queryFn: () => base44.entities.Vendedor.list("nome"),
  });

  const [user, setUser] = useState(null);

  useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {});
  }, []);

  const isAdmin = user?.role === "admin" || user?.permissao_admin === true;

  const { data: usuarios = [] } = useQuery({
    queryKey: ["usuarios"],
    queryFn: () => base44.entities.User.list(),
    enabled: isAdmin,
  });

  const { data: vendas = [] } = useQuery({
    queryKey: ["vendas"],
    queryFn: () => base44.entities.Venda.list(),
  });

  const { data: metas = [] } = useQuery({
    queryKey: ["metas"],
    queryFn: () => base44.entities.Meta.list(),
  });

  const updateUserMutation = useMutation({
    mutationFn: ({ id, permissao_admin }) => base44.entities.User.update(id, { permissao_admin }),
    onSuccess: () => { queryClient.invalidateQueries(["usuarios"]); toast.success("Permissão atualizada!"); },
  });

  const openCreate = () => { setForm(EMPTY); setModal("create"); };
  const openEdit = (v) => {
    setForm({ operadora: "Vivo", ...v, celular_operadora: formatarCelular(v.celular_operadora) });
    setModal(v);
  };

  const save = async () => {
    const tel = normalizarCelular(form.celular_operadora);
    if (tel === null) {
      toast.error("Celular inválido — informe DDD + número (ex.: 51 99999-8888)");
      return;
    }
    setSaving(true);
    const dados = { ...form, celular_operadora: tel };
    if (modal !== "create" && tel !== (modal.celular_operadora || "")) dados.celular_validado_em = null;
    if (modal === "create") {
      await base44.entities.Vendedor.create(dados);
      toast.success("Vendedor criado!");
    } else {
      await base44.entities.Vendedor.update(modal.id, dados);
      toast.success("Vendedor atualizado!");
    }
    setSaving(false);
    setModal(null);
    queryClient.invalidateQueries(["vendedores"]);
  };

  const remove = async (id) => {
    await base44.entities.Vendedor.delete(id);
    setDeleteConfirm(null);
    queryClient.invalidateQueries(["vendedores"]);
    toast.success("Vendedor excluído!");
  };

  const gerarRelatorio = async (vendedor) => {
    setGeratingPDF(vendedor.id);
    try {
      const response = await base44.functions.invoke('gerarRelatorioPDF', {
        tipo: 'vendedor',
        vendedor_id: vendedor.id,
        vendedor_nome: vendedor.nome,
        dataInicio: dateFrom,
        dataFim: dateTo
      });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `relatorio-${vendedor.nome.replace(/\s+/g, '-')}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Relatório gerado!');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Erro ao gerar relatório');
    }
    setGeratingPDF(null);
  };

  const gerarRelatorioGeral = async () => {
    if (comDados.length === 0) {
      toast.error('Nenhum vendedor com comissão no período');
      return;
    }
    setGeratingPDF('geral');
    try {
      const vendedoresIds = comDados.map(v => v.id);
      const vendedoresNomes = comDados.map(v => v.nome);
      const response = await base44.functions.invoke('gerarRelatorioComissoesPDF', {
        vendedores_ids: vendedoresIds,
        vendedores_nomes: vendedoresNomes,
        dataInicio: dateFrom,
        dataFim: dateTo
      });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `relatorio-vendedores-${mesFiltro}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Relatório geral gerado!');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Erro ao gerar relatório');
    }
    setGeratingPDF(null);
  };

  const enviarRelatorioPorEmail = async (vendedor) => {
    if (!vendedor.email) {
      toast.error('Vendedor não possui e-mail cadastrado');
      return;
    }
    if (!(await confirmar(`Enviar relatório do período para ${vendedor.email}?`))) return;
    setSendingEmail(vendedor.id);
    try {
      await base44.functions.invoke('enviarRelatorioPorEmail', {
        tipo: 'vendedor',
        vendedor_id: vendedor.id,
        vendedor_nome: vendedor.nome,
        vendedor_email: vendedor.email,
        dataInicio: dateFrom,
        dataFim: dateTo
      });
      toast.success(`Relatório enviado para ${vendedor.email}!`);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Erro ao enviar e-mail');
    }
    setSendingEmail(null);
  };

  const abrirModalEnvio = () => {
    const vendedoresComEmail = comDados.filter(v => v.email);
    if (vendedoresComEmail.length === 0) {
      toast.error('Nenhum vendedor com e-mail cadastrado');
      return;
    }
    const historicoKey = `envios_relatorios_${mesFiltro}`;
    const historico = JSON.parse(localStorage.getItem(historicoKey) || '[]');
    setEnviosRealizados(historico);
    setShowEmailModal(true);
  };

  const enviarRelatoriosEmMassa = async () => {
    const vendedoresSelecionados = comDados.filter(v => selectedForEmail.includes(v.id) && v.email);
    setSendingBulk(true);
    let sucessos = 0;
    let erros = 0;
    const novosEnvios = [];
    for (const v of vendedoresSelecionados) {
      try {
        await base44.functions.invoke('enviarRelatorioPorEmail', {
          tipo: 'vendedor',
          vendedor_id: v.id,
          vendedor_nome: v.nome,
          vendedor_email: v.email,
          dataInicio: dateFrom,
          dataFim: dateTo
        });
        sucessos++;
        novosEnvios.push({
          vendedor_id: v.id,
          vendedor_nome: v.nome,
          vendedor_email: v.email,
          data_envio: new Date().toISOString(),
          periodo: `${dateFrom} a ${dateTo}`
        });
      } catch (error) {
        erros++;
      }
    }
    const historicoKey = `envios_relatorios_${mesFiltro}`;
    const historicoAtual = JSON.parse(localStorage.getItem(historicoKey) || '[]');
    localStorage.setItem(historicoKey, JSON.stringify([...historicoAtual, ...novosEnvios]));
    setSendingBulk(false);
    setShowEmailModal(false);
    setSelectedForEmail([]);
    if (erros === 0) {
      toast.success(`${sucessos} relatório(s) enviado(s) com sucesso!`);
    } else {
      toast.warning(`${sucessos} enviado(s), ${erros} erro(s)`);
    }
  };

  const toggleSelectForEmail = (vendedorId) => {
    setSelectedForEmail(prev =>
      prev.includes(vendedorId) ? prev.filter(id => id !== vendedorId) : [...prev, vendedorId]
    );
  };

  const abrirModalBonus = async (vendedor) => {
    const bonusExistente = await base44.entities.Comissao.filter({
      vendedor_id: vendedor.id,
      mes_referencia: mesFiltro,
      tipo: 'bonus',
      venda_id: `BONUS_MANUAL_${mesFiltro}_${vendedor.id}`
    });
    const valorAtual = bonusExistente.length > 0 ? bonusExistente[0].valor_comissao : 0;
    setValorBonus(valorAtual.toString());
    setModalBonus({
      vendedor_id: vendedor.id,
      vendedor_nome: vendedor.nome,
      bonus_existente_id: bonusExistente.length > 0 ? bonusExistente[0].id : null
    });
  };

  const salvarBonus = async () => {
    if (valorBonus === "" || parseFloat(valorBonus) < 0) {
      toast.error('Valor inválido');
      return;
    }
    try {
      const valor = parseFloat(valorBonus);
      if (modalBonus.bonus_existente_id) {
        if (valor === 0) {
          await base44.entities.Comissao.delete(modalBonus.bonus_existente_id);
          toast.success('Bônus removido!');
        } else {
          await base44.entities.Comissao.update(modalBonus.bonus_existente_id, { valor_comissao: valor });
          toast.success('Bônus atualizado!');
        }
      } else {
        await base44.entities.Comissao.create({
          venda_id: `BONUS_MANUAL_${mesFiltro}_${modalBonus.vendedor_id}`,
          vendedor_id: modalBonus.vendedor_id,
          vendedor_nome: modalBonus.vendedor_nome,
          valor_venda: 0,
          percentual: 0,
          valor_comissao: valor,
          data_venda: todayBrasilia(),
          pago: false,
          tipo: 'bonus',
          mes_referencia: mesFiltro
        });
        toast.success('Bônus concedido!');
      }
      setModalBonus(null);
      queryClient.invalidateQueries(['vendedores', 'vendas', 'metas']);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Erro ao salvar bônus');
    }
  };

  const [anoFiltro, mesFiltroNum] = mesFiltro.split("-");
  const dateFrom = `${mesFiltro}-01`;
  const lastDay = new Date(parseInt(anoFiltro), parseInt(mesFiltroNum), 0).getDate();
  const dateTo = `${mesFiltro}-${String(lastDay).padStart(2, "0")}`;

  const vendedoresFiltrados = vendedores.filter(v => {
    if (!isAdmin && user?.email && v.email !== user.email) return false;
    if (statusFilter === "todos") return true;
    if (statusFilter === "em_ferias") return estaDeFerias(v);
    if (statusFilter === "ativo") return v.ativo !== false;
    return v.ativo === false;
  });

  const { data: comissoes = [] } = useQuery({
    queryKey: ["comissoes"],
    queryFn: () => base44.entities.Comissao.list(),
  });

  // Foto definida em "Meu Perfil" vale para o cadastro do gerente em todas as telas
  const avataresUsuarios = mapaAvataresUsuarios([...(usuarios || []), user].filter(Boolean));
  const fotoDoVendedor = (v) => avatarDoVendedor(v, avataresUsuarios);

  const visibleVendedores = vendedoresFiltrados.map(v => {
    const vendasV = vendas.filter(vd =>
      (vd.vendedor_id ? vd.vendedor_id === v.id : mesmoNome(vd.assessor_comercial, v.nome)) &&
      vd.data && vd.data >= dateFrom && vd.data <= dateTo
    );
    const comissoesV = comissoes.filter(c =>
      c.vendedor_id === v.id &&
      c.data_venda && c.data_venda >= dateFrom && c.data_venda <= dateTo
    );
    return { ...v, _temDados: vendasV.length > 0 || comissoesV.length > 0 };
  }).sort((a, b) => {
    if (a._temDados && !b._temDados) return -1;
    if (!a._temDados && b._temDados) return 1;
    return a.nome.localeCompare(b.nome);
  });

  const comDados = visibleVendedores.filter(v => v._temDados);
  const semDados = visibleVendedores.filter(v => !v._temDados);

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Vendedores</h2>
            <p className="text-gray-400 text-sm">{vendedores.length} vendedores na equipe</p>
          </div>
          {isAdmin && (
            <div className="flex gap-2">
              <button onClick={() => setShowRelatorioConsolidado(true)}
                className="flex items-center gap-2 px-4 py-2.5 border border-gray-200 text-gray-600 text-sm font-medium rounded-xl hover:bg-gray-50 transition">
                <BarChart3 className="w-4 h-4" /> Relatório Consolidado
              </button>
              <button onClick={() => exportCSV(visibleVendedores)}
                className="flex items-center gap-2 px-4 py-2.5 border border-gray-200 text-gray-600 text-sm font-medium rounded-xl hover:bg-gray-50 transition">
                <Download className="w-4 h-4" /> Exportar
              </button>
              <button
                onClick={gerarRelatorioGeral}
                disabled={geratingPDF === 'geral'}
                className="flex items-center gap-2 px-4 py-2.5 border border-gray-200 text-gray-600 text-sm font-medium rounded-xl hover:bg-gray-50 transition disabled:opacity-50">
                {geratingPDF === 'geral' ? (
                  <div className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <FileText className="w-4 h-4" />
                )}
                Relatório Geral
              </button>
              <button
                onClick={abrirModalEnvio}
                className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700 transition shadow-sm">
                <Send className="w-4 h-4" /> Enviar Relatórios
              </button>
              <button data-novo onClick={openCreate} className="vx-novo">
                <Plus className="w-4 h-4" /> Novo gerente
              </button>
            </div>
          )}
        </div>

        {/* Filter */}
        <div className="flex items-center gap-3">
          <input
            type="month"
            value={mesFiltro}
            onChange={e => setMesFiltro(e.target.value)}
            className="px-3 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-[#1a3150] bg-white text-gray-600"
          />
          {isAdmin && (
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
              className="px-3 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-[#1a3150] bg-white text-gray-600">
              <option value="ativo">Ativos</option>
              <option value="inativo">Inativos</option>
              <option value="em_ferias">Em férias</option>
              <option value="todos">Todos</option>
            </select>
          )}
        </div>

        {/* Cards grid */}
        {isLoading ? (
          <div className="flex justify-center py-16">
            <div className="w-7 h-7 border-2 border-[#1a3150] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : visibleVendedores.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 py-16 text-center text-gray-400">
            <UserCheck className="w-10 h-10 mx-auto mb-2 text-gray-200" />
            <p className="text-sm">Nenhum vendedor encontrado</p>
          </div>
        ) : (
          <>
            {comDados.length > 0 && (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {comDados.map(v => {
                    const vendasDoMes = vendas.filter(vd =>
                      (vd.vendedor_id ? vd.vendedor_id === v.id : mesmoNome(vd.assessor_comercial, v.nome)) &&
                      vd.data && vd.data >= dateFrom && vd.data <= dateTo
                    );
                    const volume = vendasDoMes.reduce((s, vd) => s + (parseFloat(vd.valor) || 0), 0);
                    const usuario = usuarios.find(u => u.email === v.email);
                    const temPermissao = usuario?.permissao_admin || false;
                    const metaIndividual = metas.find(m =>
                      m.mes === mesFiltro && m.tipo === "individual" && m.vendedor_id === v.id
                    );
                    const valorMeta = metaIndividual?.valor_meta || 0;
                    const progresso = valorMeta > 0 ? (volume / valorMeta) * 100 : 0;
                    const cor = progresso > 100 ? "bg-gradient-to-r from-yellow-400 to-yellow-500" : progresso >= 100 ? "bg-emerald-500" : progresso >= 70 ? "bg-blue-500" : progresso >= 40 ? "bg-yellow-400" : "bg-red-400";

                    return (
                      <div key={v.id} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 hover:shadow-xl hover:scale-[1.02] transition-all duration-200 cursor-pointer"
                        onClick={() => setPinnedVendedor(v)}
                      >
                        <div className="flex items-start justify-between mb-4">
                          <div className="flex items-center gap-3">
                            {fotoDoVendedor(v) ? (
                              <img src={fotoDoVendedor(v)} alt={v.nome} className="w-10 h-10 rounded-full object-cover flex-shrink-0 border border-gray-100" />
                            ) : (
                              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#0f1e35] to-[#1a3150] flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                                {v.nome?.charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <p className="font-semibold text-gray-900 text-sm">{v.nome}</p>
                              <p className="text-xs text-gray-400">{v.email || "—"}</p>
                            </div>
                          </div>
                          {estaDeFerias(v) ? (
                            <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-amber-50 text-amber-600" title={formatarPeriodoFerias(v)}>
                              Férias
                            </span>
                          ) : (
                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${v.ativo !== false ? "bg-emerald-50 text-emerald-600" : "bg-gray-100 text-gray-400"}`}>
                              {v.ativo !== false ? "Ativo" : "Inativo"}
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-3 gap-2 mb-4">
                          <div className="text-center p-2 bg-gray-50 rounded-xl">
                            <p className="text-lg font-bold text-gray-900">{vendasDoMes.length}</p>
                            <p className="text-[10px] text-gray-400">Vendas</p>
                          </div>
                          <div className="text-center p-2 bg-gray-50 rounded-xl">
                            <p className="text-xs font-bold text-gray-900">{new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(volume)}</p>
                            <p className="text-[10px] text-gray-400">Volume/mês</p>
                          </div>
                          <div className="text-center p-2 bg-blue-50 rounded-xl">
                            <p className="text-xs font-bold text-blue-700">{v.percentual_comissao ?? 0}%</p>
                            <p className="text-[10px] text-blue-400">Comissão</p>
                          </div>
                        </div>

                        {valorMeta > 0 && (
                          <div className="mb-3">
                            <div className="flex justify-between text-[10px] text-gray-400 mb-1">
                              <span>Meta: {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(valorMeta)}</span>
                              <span className={`font-semibold ${progresso > 100 ? "text-yellow-600" : progresso >= 100 ? "text-emerald-600" : progresso >= 70 ? "text-blue-600" : "text-gray-500"}`}>
                                {progresso > 100 ? `🏆 ${progresso.toFixed(0)}%` : `${progresso.toFixed(0)}%`}
                              </span>
                            </div>
                            <div className="w-full bg-gray-100 rounded-full h-2">
                              <div className={`${cor} h-2 rounded-full transition-all duration-500`} style={{ width: `${Math.min(progresso, 100)}%` }} />
                            </div>
                          </div>
                        )}

                        <div className="flex items-center justify-between text-xs text-gray-400">
                          <div className="flex items-center gap-2">
                            {v.time && <span className="bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full text-[10px] font-medium">{v.time}</span>}
                            {isAdmin && v.email && usuario && (
                              <div className="flex items-center gap-1">
                                <input type="checkbox" checked={temPermissao}
                                  onChange={e => updateUserMutation.mutate({ id: usuario.id, permissao_admin: e.target.checked })}
                                  className="w-3.5 h-3.5 accent-[#1a3150] cursor-pointer" />
                                <span className="text-[10px] text-gray-400">Admin</span>
                              </div>
                            )}
                          </div>
                          <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                            <button
                              onClick={() => gerarRelatorio(v)}
                              disabled={geratingPDF === v.id}
                              className="p-1.5 hover:bg-blue-50 rounded-lg transition disabled:opacity-50"
                              title="Gerar relatório PDF"
                            >
                              {geratingPDF === v.id ? (
                                <div className="w-3.5 h-3.5 border border-blue-400 border-t-transparent rounded-full animate-spin" />
                              ) : (
                                <FileText className="w-3.5 h-3.5 text-blue-500" />
                              )}
                            </button>
                            {isAdmin && v.email && (
                              <button
                                onClick={() => enviarRelatorioPorEmail(v)}
                                disabled={sendingEmail === v.id}
                                className="p-1.5 hover:bg-green-50 rounded-lg transition disabled:opacity-50"
                                title="Enviar relatório por e-mail"
                              >
                                {sendingEmail === v.id ? (
                                  <div className="w-3.5 h-3.5 border border-green-400 border-t-transparent rounded-full animate-spin" />
                                ) : (
                                  <Send className="w-3.5 h-3.5 text-green-600" />
                                )}
                              </button>
                            )}
                            {isAdmin && (
                              <>
                                <button
                                  onClick={() => abrirModalBonus(v)}
                                  className="p-1.5 hover:bg-amber-50 rounded-lg transition"
                                  title="Gerenciar bônus"
                                >
                                  <DollarSign className="w-3.5 h-3.5 text-amber-500" />
                                </button>
                                <button
                                  onClick={() => setFeriasVendedor(v)}
                                  className="p-1.5 hover:bg-amber-50 rounded-lg transition"
                                  title="Férias / redirecionar leads"
                                >
                                  <Plane className="w-3.5 h-3.5 text-amber-500" />
                                </button>
                                <button onClick={() => openEdit(v)} className="p-1.5 hover:bg-gray-100 rounded-lg transition">
                                  <Edit2 className="w-3.5 h-3.5 text-gray-400" />
                                </button>
                                <button onClick={() => setDeleteConfirm(v)} className="p-1.5 hover:bg-red-50 rounded-lg transition">
                                  <Trash2 className="w-3.5 h-3.5 text-red-400" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* Vendedores sem dados */}
            {semDados.length > 0 && (
              <>
                <div className="pt-4">
                  <p className="text-xs text-gray-400 uppercase tracking-wider font-medium mb-3">
                    Sem vendas ou comissões no período
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 opacity-60">
                  {semDados.map(v => {
                    const usuario = usuarios.find(u => u.email === v.email);
                    const temPermissao = usuario?.permissao_admin || false;
                    const metaIndividual = metas.find(m =>
                      m.mes === mesFiltro && m.tipo === "individual" && m.vendedor_id === v.id
                    );
                    return (
                      <div key={v.id} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
                        <div className="flex items-start justify-between mb-4">
                          <div className="flex items-center gap-3">
                            {fotoDoVendedor(v) ? (
                              <img src={fotoDoVendedor(v)} alt={v.nome} className="w-10 h-10 rounded-full object-cover flex-shrink-0 border border-gray-100" />
                            ) : (
                              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-gray-300 to-gray-400 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                                {v.nome?.charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <p className="font-semibold text-gray-900 text-sm">{v.nome}</p>
                              <p className="text-xs text-gray-400">{v.email || "—"}</p>
                            </div>
                          </div>
                          {estaDeFerias(v) ? (
                            <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-amber-50 text-amber-600" title={formatarPeriodoFerias(v)}>
                              Férias
                            </span>
                          ) : (
                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${v.ativo !== false ? "bg-emerald-50 text-emerald-600" : "bg-gray-100 text-gray-400"}`}>
                              {v.ativo !== false ? "Ativo" : "Inativo"}
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-3 gap-2 mb-4">
                          <div className="text-center p-2 bg-gray-50 rounded-xl">
                            <p className="text-lg font-bold text-gray-400">0</p>
                            <p className="text-[10px] text-gray-400">Vendas</p>
                          </div>
                          <div className="text-center p-2 bg-gray-50 rounded-xl">
                            <p className="text-xs font-bold text-gray-400">R$ 0,00</p>
                            <p className="text-[10px] text-gray-400">Volume/mês</p>
                          </div>
                          <div className="text-center p-2 bg-blue-50 rounded-xl">
                            <p className="text-xs font-bold text-blue-300">{v.percentual_comissao ?? 0}%</p>
                            <p className="text-[10px] text-blue-300">Comissão</p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-xs text-gray-400">
                          <div className="flex items-center gap-2">
                            {v.time && <span className="bg-gray-100 text-gray-400 px-2 py-0.5 rounded-full text-[10px] font-medium">{v.time}</span>}
                            {isAdmin && v.email && usuario && (
                              <div className="flex items-center gap-1">
                                <input type="checkbox" checked={temPermissao}
                                  onChange={e => updateUserMutation.mutate({ id: usuario.id, permissao_admin: e.target.checked })}
                                  className="w-3.5 h-3.5 accent-[#1a3150] cursor-pointer" />
                                <span className="text-[10px] text-gray-400">Admin</span>
                              </div>
                            )}
                          </div>
                          {isAdmin && (
                            <div className="flex gap-1">
                              <button
                                onClick={() => setFeriasVendedor(v)}
                                className="p-1.5 hover:bg-amber-50 rounded-lg transition"
                                title="Férias / redirecionar leads"
                              >
                                <Plane className="w-3.5 h-3.5 text-amber-500" />
                              </button>
                              <button onClick={() => openEdit(v)} className="p-1.5 hover:bg-gray-100 rounded-lg transition">
                                <Edit2 className="w-3.5 h-3.5 text-gray-400" />
                              </button>
                              <button onClick={() => setDeleteConfirm(v)} className="p-1.5 hover:bg-red-50 rounded-lg transition">
                                <Trash2 className="w-3.5 h-3.5 text-red-400" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </>
        )}

        {/* Performance Popup — clicado (modal fixo) */}
        {pinnedVendedor && (
          <div className="fixed inset-0 z-[190] flex items-center justify-center" onClick={() => setPinnedVendedor(null)}>
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
            <div className="relative z-10" onClick={e => e.stopPropagation()}>
              <button
                onClick={() => setPinnedVendedor(null)}
                className="absolute top-2 right-2 z-20 w-7 h-7 bg-white/90 hover:bg-white rounded-full flex items-center justify-center shadow-md text-gray-500 hover:text-gray-800 text-lg leading-none transition"
              >
                &times;
              </button>
              <VendedorPerformancePopup
                vendedor={pinnedVendedor}
                vendas={vendas}
                metas={metas}
                mesFiltro={mesFiltro}
                dateFrom={dateFrom}
                dateTo={dateTo}
                className="relative bg-white rounded-2xl shadow-2xl border border-gray-100 w-[420px] pointer-events-auto overflow-hidden"
                onGerarRelatorio={gerarRelatorio}
                geratingPDF={geratingPDF}
              />
            </div>
          </div>
        )}



        {/* Avatar Picker */}
        {showAvatarPicker && (
          <AvatarPickerModal
            onSelect={(url) => setForm(p => ({ ...p, avatar_url: url }))}
            onClose={() => setShowAvatarPicker(false)}
          />
        )}

        {/* Férias do gerente + redirecionamento de leads */}
        {feriasVendedor && (
          <FeriasModal
            vendedor={feriasVendedor}
            vendedores={vendedores}
            onClose={() => setFeriasVendedor(null)}
            onSaved={() => { queryClient.invalidateQueries(["vendedores"]); setFeriasVendedor(null); }}
          />
        )}

        {/* Modal create/edit */}
        {modal !== null && (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
              <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                <h3 className="font-semibold text-gray-900">{modal === "create" ? "Novo Vendedor" : "Editar Vendedor"}</h3>
                <button onClick={() => setModal(null)} className="p-1.5 hover:bg-gray-100 rounded-lg">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Avatar */}
                <div className="sm:col-span-2 flex items-center gap-4">
                  <div className="w-16 h-16 rounded-full overflow-hidden bg-gray-100 flex items-center justify-center flex-shrink-0 border border-gray-200">
                    {form.avatar_url ? (
                      <img src={form.avatar_url} alt="avatar" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-gray-400 text-xl font-bold">{(form.nome || '?').charAt(0).toUpperCase()}</span>
                    )}
                  </div>
                  <div className="flex-1">
                    <label className="text-xs font-medium text-gray-500 mb-1 block">Foto / Avatar</label>
                    <div className="flex items-center gap-2">
                      <label className="cursor-pointer flex items-center gap-2 px-3 py-2 text-sm border border-gray-200 rounded-lg hover:bg-gray-50 transition">
                        {uploadingAvatar ? (
                          <><div className="w-3.5 h-3.5 border border-gray-400 border-t-transparent rounded-full animate-spin" /> Enviando...</>
                        ) : (
                          <><Upload className="w-3.5 h-3.5 text-gray-400" /> Minha foto</>
                        )}
                        <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files[0] && handleAvatarUpload(e.target.files[0])} disabled={uploadingAvatar} />
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowAvatarPicker(true)}
                        className="flex items-center gap-2 px-3 py-2 text-sm border border-blue-200 text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition"
                      >
                        🎭 Personagens
                      </button>
                    </div>
                    {form.avatar_url && (
                      <button onClick={() => setForm(p => ({ ...p, avatar_url: '' }))} className="mt-1 text-xs text-red-400 hover:text-red-600">Remover foto</button>
                    )}
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-gray-500 mb-1 block">Nome completo *</label>
                  <input value={form.nome || ""} onChange={e => setForm(p => ({ ...p, nome: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#1a3150]" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">E-mail</label>
                  <input type="email" value={form.email || ""} onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#1a3150]" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">Time</label>
                  <input value={form.time || ""} onChange={e => setForm(p => ({ ...p, time: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#1a3150]" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">Celular (com DDD)</label>
                  <input value={form.celular_operadora || ""} onChange={e => setForm(p => ({ ...p, celular_operadora: e.target.value }))}
                    placeholder="(51) 99999-8888"
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#1a3150]" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">Operadora</label>
                  <select value={form.operadora || "Vivo"} onChange={e => setForm(p => ({ ...p, operadora: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#1a3150] bg-white">
                    {["Vivo", "Claro", "TIM", "Oi", "Outra"].map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">Comissão (%)</label>
                  <input type="number" step="0.1" value={form.percentual_comissao ?? ""} onChange={e => setForm(p => ({ ...p, percentual_comissao: e.target.value === "" ? "" : parseFloat(e.target.value) }))}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#1a3150]" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">Início na empresa</label>
                  <input type="date" value={form.data_inicio || ""} onChange={e => setForm(p => ({ ...p, data_inicio: e.target.value }))}
                    title="Usado na retrospectiva Sua Jornada: só conta o que aconteceu a partir desta data. Em branco = data da primeira conta no portal."
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#1a3150]" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">Status</label>
                  <select value={form.ativo === false ? "inativo" : "ativo"} onChange={e => setForm(p => ({ ...p, ativo: e.target.value === "ativo" }))}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#1a3150] bg-white">
                    <option value="ativo">Ativo</option>
                    <option value="inativo">Inativo</option>
                  </select>
                </div>
              </div>
              <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-2">
                <button onClick={() => setModal(null)} className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition">Cancelar</button>
                <button onClick={save} disabled={saving || !form.nome}
                  className="px-5 py-2 text-sm bg-gradient-to-r from-[#0f1e35] to-[#1a3150] text-white rounded-lg hover:opacity-90 transition disabled:opacity-50 font-medium">
                  {saving ? "Salvando..." : "Salvar"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal de Bônus */}
        {modalBonus && (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-semibold text-gray-900">Gerenciar Bônus</h3>
                  <p className="text-sm text-gray-400">{modalBonus.vendedor_nome}</p>
                </div>
                <button onClick={() => setModalBonus(null)} className="p-1.5 hover:bg-gray-100 rounded-lg">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="mb-4">
                <label className="text-xs font-medium text-gray-500 mb-1 block">Valor do Bônus (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={valorBonus}
                  onChange={(e) => setValorBonus(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#1a3150]"
                  placeholder="0.00"
                />
                <p className="text-xs text-gray-400 mt-1">
                  Mês de referência: {new Date(mesFiltro + '-15').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}
                </p>
                {parseFloat(valorBonus) === 0 && modalBonus.bonus_existente_id && (
                  <p className="text-xs text-amber-600 mt-1">⚠️ Valor zero irá remover o bônus existente</p>
                )}
                {parseFloat(valorBonus) === 0 && !modalBonus.bonus_existente_id && (
                  <p className="text-xs text-blue-500 mt-1">ℹ️ Será cadastrado bônus com valor R$ 0,00</p>
                )}
              </div>
              <div className="flex gap-2 justify-end">
                <button onClick={() => setModalBonus(null)} className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition">Cancelar</button>
                <button onClick={salvarBonus} className="px-5 py-2 text-sm bg-gradient-to-r from-[#0f1e35] to-[#1a3150] text-white rounded-lg hover:opacity-90 transition font-medium">Salvar</button>
              </div>
            </div>
          </div>
        )}

        {/* Modal de Envio em Massa */}
        {showEmailModal && (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[80vh] overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-gray-900">Enviar Relatórios por E-mail</h3>
                  <p className="text-xs text-gray-400 mt-0.5">Selecione os vendedores que receberão o relatório do período</p>
                </div>
                <button onClick={() => setShowEmailModal(false)} className="p-1.5 hover:bg-gray-100 rounded-lg">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-6 overflow-y-auto max-h-[calc(80vh-200px)]">
                <div className="bg-blue-50 rounded-xl p-4 mb-5">
                  <p className="text-xs text-gray-500 mb-1">Período do Relatório:</p>
                  <p className="text-sm font-semibold text-gray-900">
                    {new Date(dateFrom).toLocaleDateString('pt-BR')} até {new Date(dateTo).toLocaleDateString('pt-BR')}
                  </p>
                </div>
                <div className="mb-5">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-sm font-medium text-gray-700">Vendedores (com e-mail cadastrado)</p>
                    <button onClick={() => setSelectedForEmail([])} className="text-xs text-blue-600 hover:text-blue-700 font-medium">Desmarcar Todos</button>
                  </div>
                  <div className="space-y-2">
                    {comDados.filter(v => v.email).map(v => {
                      const vendasDoMes = vendas.filter(vd =>
                        (vd.vendedor_id ? vd.vendedor_id === v.id : mesmoNome(vd.assessor_comercial, v.nome)) &&
                        vd.data && vd.data >= dateFrom && vd.data <= dateTo
                      );
                      const volume = vendasDoMes.reduce((s, vd) => s + (parseFloat(vd.valor) || 0), 0);
                      const foiEnviado = enviosRealizados.find(e => e.vendedor_id === v.id);
                      return (
                        <div key={v.id} className={`flex items-center gap-3 p-3 rounded-lg ${foiEnviado ? 'bg-green-50 border border-green-200' : 'bg-gray-50'}`}>
                          <input type="checkbox" checked={selectedForEmail.includes(v.id)} onChange={() => toggleSelectForEmail(v.id)} className="w-4 h-4 accent-blue-600 cursor-pointer" />
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-medium text-gray-900">{v.nome}</p>
                              {foiEnviado && (
                                <span className="flex items-center gap-1 text-[10px] px-2 py-0.5 bg-green-100 text-green-700 rounded-full font-medium">
                                  <CheckCircle2 className="w-3 h-3" /> Enviado
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-gray-500">{v.email}</p>
                            {foiEnviado && (
                              <p className="text-[10px] text-green-600 mt-0.5">
                                Enviado em {new Date(foiEnviado.data_envio).toLocaleDateString('pt-BR')} às {new Date(foiEnviado.data_envio).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                              </p>
                            )}
                          </div>
                          <div className="text-right">
                            <p className="text-xs text-gray-500">{vendasDoMes.length} vendas</p>
                            <p className="text-xs font-semibold text-gray-700">{new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(volume)} pendente</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="bg-gray-50 rounded-xl p-4">
                  <p className="text-xs font-medium text-gray-500 mb-2">Mensagem do E-mail:</p>
                  <p className="text-xs text-gray-600 italic leading-relaxed">
                    "Relatório para conferência e acompanhamento da comissão gerada no período especificado. Caso haja alguma divergência ou necessidade de ajuste, falar com a gestão do produto.
                    <br /><br />
                    Atenciosamente!<br />
                    <strong>VILLELA EXCHANGE</strong>"
                  </p>
                </div>
              </div>
              <div className="px-6 py-4 border-t border-gray-100 flex justify-between items-center">
                <p className="text-sm text-gray-600">{selectedForEmail.length} vendedor(es) selecionado(s)</p>
                <div className="flex gap-2">
                  <button onClick={() => setShowEmailModal(false)} className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition">Cancelar</button>
                  <button
                    onClick={enviarRelatoriosEmMassa}
                    disabled={sendingBulk || selectedForEmail.length === 0}
                    className="flex items-center gap-2 px-5 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:opacity-50 font-medium"
                  >
                    {sendingBulk ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Enviando...
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        Enviar Relatórios
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Relatório Consolidado */}
        {showRelatorioConsolidado && (
          <RelatorioConsolidadoModal
            vendedores={vendedoresFiltrados}
            vendas={vendas}
            metas={metas}
            onClose={() => setShowRelatorioConsolidado(false)}
          />
        )}

        {/* Delete confirm */}
        {deleteConfirm && (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 text-center">
              <Trash2 className="w-10 h-10 text-red-400 mx-auto mb-3" />
              <h3 className="font-semibold text-gray-900 mb-1">Excluir vendedor?</h3>
              <p className="text-sm text-gray-400 mb-5"><strong>{deleteConfirm.nome}</strong> será removido permanentemente.</p>
              <div className="flex gap-2 justify-center">
                <button onClick={() => setDeleteConfirm(null)} className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition">Cancelar</button>
                <button onClick={() => remove(deleteConfirm.id)} className="px-4 py-2 text-sm bg-red-500 text-white rounded-lg hover:bg-red-600 transition font-medium">Excluir</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}