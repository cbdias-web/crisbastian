import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from "@/components/ui/button";
import { Users, Edit2, Save, X, Shield, UserPlus, Mail, Wifi, Trash2, ArrowRight, Lock, Unlock, MessageSquare, MessageSquareOff, Activity, Gift, Eye, Search, MoreHorizontal, ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import RelatorioAcessosModal from '../components/usuarios/RelatorioAcessosModal';
import RelatorioRoletaModal from '../components/roleta/RelatorioRoletaModal';
import RoletaPreviewModal from '../components/roleta/RoletaPreviewModal';
import { normalizarCelular, formatarCelular } from '@/lib/celular';
import { confirmar } from '@/lib/confirmar';

const menusDisponiveis = [
  { id: 'Dashboard', nome: 'Dashboard', descricao: 'Visão geral e métricas' },
  { id: 'Vendas', nome: 'Vendas', descricao: 'Gestão de vendas' },
  { id: 'Vendedores', nome: 'Vendedores', descricao: 'Perfil do vendedor' },
  { id: 'CentralLeads', nome: 'Central de Leads', descricao: 'Gestão de leads e conversas WhatsApp' },
  { id: 'Implantacoes', nome: 'Implantações', descricao: 'Acompanhamento de implantação de produtos' },
  { id: 'Comissoes', nome: 'Comissões', descricao: 'Gestão de comissões' },
  { id: 'RelatorioComissoes', nome: 'Relatório', descricao: 'Relatórios de comissões' },
  { id: 'Metas', nome: 'Metas', descricao: 'Gestão de metas' },
  { id: 'Clientes', nome: 'Clientes', descricao: 'Cadastro de clientes' },
  { id: 'Espelhamentos', nome: 'Indicadores', descricao: 'Gestão de indicadores' },
  { id: 'Produtos', nome: 'Produtos', descricao: 'Cadastro de produtos' },
  { id: 'Importar', nome: 'Importar', descricao: 'Importação de dados' },
  { id: 'Notificacoes', nome: 'Notificações', descricao: 'Autorizações e alertas' }
];

const menusDefault = ['Dashboard', 'Vendas', 'Vendedores'];

export default function Usuarios() {
  const [user, setUser] = useState(null);
  const [editingUser, setEditingUser] = useState(null);
  const [menusEditando, setMenusEditando] = useState([]);
  const [nomeEditando, setNomeEditando] = useState('');
  const [celularEditando, setCelularEditando] = useState('');
  const [operadoraEditando, setOperadoraEditando] = useState('Vivo');
  const [vendedorEditandoId, setVendedorEditandoId] = useState(null);
  const [showConviteModal, setShowConviteModal] = useState(false);
  const [conviteForm, setConviteForm] = useState({ email: '', nome: '', role: 'user' });
  const [enviandoConvite, setEnviandoConvite] = useState(false);
  const [conviteVendedorEmail, setConviteVendedorEmail] = useState('');
  const [enviandoConviteVendedor, setEnviandoConviteVendedor] = useState(null);
  const [migrandoClientes, setMigrandoClientes] = useState(false);
  const [showMigrarcaoModal, setShowMigrarcaoModal] = useState(false);
  const [showRelatorioAcessos, setShowRelatorioAcessos] = useState(false);
  const [showRelatorioRoleta, setShowRelatorioRoleta] = useState(false);
  const [showPreviewRoleta, setShowPreviewRoleta] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [migracaoForm, setMigracaoForm] = useState({ vendedor_origem_id: '', vendedor_destino_id: '' });
  const [liberandoRodadas, setLiberandoRodadas] = useState(false);
  const [showLiberarRodadasModal, setShowLiberarRodadasModal] = useState(false);
  const [tipoRoletaSelecionado, setTipoRoletaSelecionado] = useState('default');
  const queryClient = useQueryClient();

  React.useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {});
  }, []);

  const isAdmin = user?.role === 'admin' || user?.permissao_admin === true;

  const getOnlineStatus = (ultimoAcesso) => {
    if (!ultimoAcesso) return 'offline';
    const diff = (Date.now() - new Date(ultimoAcesso).getTime()) / 1000 / 60;
    if (diff <= 3) return 'online';
    if (diff <= 10) return 'ausente';
    return 'offline';
  };

  const getStatusLabel = (ultimoAcesso) => {
    if (!ultimoAcesso) return 'Nunca acessou';
    const diff = (Date.now() - new Date(ultimoAcesso).getTime()) / 1000 / 60;
    if (diff <= 3) return 'Online agora';
    if (diff <= 60) return `Há ${Math.round(diff)} min`;
    if (diff <= 1440) return `Há ${Math.round(diff / 60)}h`;
    return new Date(ultimoAcesso).toLocaleDateString('pt-BR');
  };

  const { data: usuarios = [], isLoading } = useQuery({
    queryKey: ['usuarios'],
    queryFn: () => base44.entities.User.list('full_name'),
    enabled: isAdmin,
    refetchInterval: 30000
  });

  const { data: vendedores = [] } = useQuery({
    queryKey: ['vendedores-lista'],
    queryFn: () => base44.entities.Vendedor.filter({ ativo: true }, 'nome'),
    enabled: isAdmin
  });

  // Vendedores inativos (origem da migração — saíram mas ainda podem ter carteira)
  const { data: vendedoresInativos = [] } = useQuery({
    queryKey: ['vendedores-inativos-lista'],
    queryFn: () => base44.entities.Vendedor.filter({ ativo: false }, 'nome'),
    enabled: isAdmin
  });

  // Todos os vendedores (inclui inativos) — o celular/operadora vive no cadastro do vendedor
  const { data: vendedoresTodos = [] } = useQuery({
    queryKey: ['vendedores-todos'],
    queryFn: () => base44.entities.Vendedor.list(),
    enabled: isAdmin
  });

  const { data: roletas = [] } = useQuery({
    queryKey: ['roletas-premios'],
    queryFn: () => base44.entities.RoletaPremio.list(),
    enabled: isAdmin,
    refetchInterval: 15000
  });

  const desativarRoleta = async (roleta, usuario) => {
    try {
      await base44.entities.RoletaPremio.update(roleta.id, { ativo: false });
      toast.success(`Roleta ${roleta.tipo === 'brincadeira' ? 'Brincadeira' : 'Padrão'} desativada para ${usuario.full_name || usuario.email}`);
      queryClient.invalidateQueries(['roletas-premios']);
    } catch (e) {
      toast.error('Erro ao desativar roleta');
    }
  };

  const abrirLiberarParaUsuario = (usuario) => {
    setSelectedUserIds([usuario.id]);
    setShowLiberarRodadasModal(true);
  };

  const getRoletasUsuario = (userId) => {
    return roletas.filter(r => r.user_id === userId && r.ativo);
  };

  // Vendedores sem acesso ao sistema (email não coincide com nenhum usuário)
  const emailsUsuarios = new Set(usuarios.map(u => u.email?.toLowerCase()));
  const vendedoresSemAcesso = vendedores.filter(v => v.email && !emailsUsuarios.has(v.email.toLowerCase()));

  // Convites pendentes: usuários que nunca acessaram o sistema
  const convitesPendentes = usuarios.filter(u => !u.ultimo_acesso);

  // Indicadores são gerenciados na aba "Indicadores" do Dash Parceiro.
  // Escondemos da lista de Usuários do portal para evitar confusão e gestão duplicada.
  const usuariosVisiveis = usuarios.filter(u => u.role !== 'indicador' && u.indicador !== true);
  const indicadoresOcultos = usuarios.length - usuariosVisiveis.length;
  const [buscaUsuario, setBuscaUsuario] = useState('');
  const semAcento = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const [filtroPapel, setFiltroPapel] = useState('todos');
  const [verTodosStatus, setVerTodosStatus] = useState(false);
  const [menuFerramentas, setMenuFerramentas] = useState(false);
  const ferramentasRef = React.useRef(null);
  React.useEffect(() => {
    if (!menuFerramentas) return;
    const fora = (e) => { if (ferramentasRef.current && !ferramentasRef.current.contains(e.target)) setMenuFerramentas(false); };
    document.addEventListener('mousedown', fora);
    return () => document.removeEventListener('mousedown', fora);
  }, [menuFerramentas]);
  const usuariosFiltrados = usuariosVisiveis.filter(u => {
    if (buscaUsuario.trim() && !semAcento(`${u.full_name} ${u.nome_tratamento} ${u.email}`).includes(semAcento(buscaUsuario.trim()))) return false;
    if (filtroPapel === 'online') return getOnlineStatus(u.ultimo_acesso) === 'online';
    if (filtroPapel === 'admin') return u.role === 'admin' || u.permissao_admin === true;
    if (filtroPapel === 'consulta') return u.role === 'consulta';
    return true;
  });

  const updateUserMutation = useMutation({
    mutationFn: async ({ id, data }) => base44.entities.User.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['usuarios']);
      setEditingUser(null);
      toast.success('Usuário atualizado!');
    },
    onError: () => toast.error('Erro ao atualizar usuário')
  });

  const deleteUserMutation = useMutation({
    mutationFn: async (id) => base44.entities.User.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['usuarios']);
      toast.success('Usuário removido!');
    },
    onError: () => toast.error('Erro ao remover usuário')
  });

  const iniciarEdicao = (usuario) => {
    // Cadastro de Vendedor do usuário: e-mail principal ou alternativo (ou nome), com prioridade ao ATIVO.
    const em = (usuario.email || '').toLowerCase();
    const nomesU = [usuario.nome_tratamento, usuario.full_name].filter(Boolean).map(s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase());
    const ligados = vendedoresTodos.filter(v => {
      const emails = [v.email, ...(v.emails_alternativos || [])].filter(Boolean).map(e => String(e).toLowerCase());
      if (em && emails.includes(em)) return true;
      const n = String(v.nome || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
      return !!n && nomesU.includes(n);
    });
    const vend = ligados.find(v => v.ativo !== false) || ligados[0];
    setEditingUser(usuario.id);
    setMenusEditando(usuario.menus_acesso || menusDefault);
    setNomeEditando(usuario.nome_tratamento || usuario.full_name || '');
    setVendedorEditandoId(vend?.id || null);
    setCelularEditando(formatarCelular(vend?.celular_operadora));
    setOperadoraEditando(vend?.operadora || 'Vivo');
  };

  const cancelarEdicao = () => {
    setEditingUser(null);
    setMenusEditando([]);
    setCelularEditando('');
    setOperadoraEditando('Vivo');
    setVendedorEditandoId(null);
  };

  const salvarUsuario = async (usuario) => {
    const tel = normalizarCelular(celularEditando);
    if (tel === null) {
      toast.error('Celular inválido — informe DDD + número (ex.: 51 99999-8888)');
      return;
    }
    try {
      if (vendedorEditandoId) {
        const vend = vendedoresTodos.find(v => v.id === vendedorEditandoId);
        const dados = { celular_operadora: tel, operadora: operadoraEditando };
        if (tel !== (vend?.celular_operadora || '')) dados.celular_validado_em = null;
        await base44.entities.Vendedor.update(vendedorEditandoId, dados);
      } else if (tel) {
        await base44.entities.Vendedor.create({
          nome: usuario.full_name || usuario.nome_tratamento || usuario.email,
          email: usuario.email,
          celular_operadora: tel,
          operadora: operadoraEditando,
          ativo: true,
        });
      }
      queryClient.invalidateQueries(['vendedores-todos']);
      queryClient.invalidateQueries(['vendedores-lista']);
    } catch (e) {
      toast.error(e.response?.data?.error || 'Erro ao salvar celular');
      return;
    }
    updateUserMutation.mutate({ id: usuario.id, data: { menus_acesso: menusEditando, role: usuario.role, nome_tratamento: nomeEditando.trim() } });
  };

  const toggleMenu = (menuId) => {
    setMenusEditando(prev =>
      prev.includes(menuId) ? prev.filter(m => m !== menuId) : [...prev, menuId]
    );
  };

  const toggleAtivo = async (usuario) => {
    const novoAtivo = usuario.ativo !== false ? false : true;
    if (!novoAtivo && !(await confirmar(`Bloquear ${usuario.full_name || usuario.email}? O usuário perderá acesso imediatamente.`))) return;
    updateUserMutation.mutate({ id: usuario.id, data: { ativo: novoAtivo } });
    toast.success(novoAtivo ? 'Usuário reativado!' : 'Usuário bloqueado!');
  };

  const toggleAdmin = (usuario) => {
    const virarAdmin = usuario.role !== 'admin' && usuario.permissao_admin !== true;
    const novoRole = virarAdmin ? 'admin' : 'user';
    updateUserMutation.mutate({
      id: usuario.id,
      data: {
        role: novoRole,
        permissao_admin: virarAdmin,
        menus_acesso: virarAdmin ? menusDisponiveis.map(m => m.id) : (usuario.menus_acesso || menusDefault)
      }
    });
  };

  const enviarConvite = async () => {
    if (!conviteForm.email || !conviteForm.nome) {
      toast.error('Preencha todos os campos obrigatórios');
      return;
    }
    setEnviandoConvite(true);
    try {
      // O módulo `users` do SDK só aceita 'user' e 'admin'; perfis do portal (ex.: 'consulta') vão pelo convite do módulo `auth`.
      if (['user', 'admin'].includes(conviteForm.role)) await base44.users.inviteUser(conviteForm.email.trim(), conviteForm.role);
      else await base44.auth.inviteUser(conviteForm.email.trim(), conviteForm.role);
      toast.success(`Convite enviado para ${conviteForm.email}! Ele aparece na lista depois do primeiro acesso.`);
      setShowConviteModal(false);
      setConviteForm({ email: '', nome: '', role: 'user' });
      queryClient.invalidateQueries(['usuarios']);
    } catch (error) {
      toast.error(error.message || 'Erro ao enviar convite');
    }
    setEnviandoConvite(false);
  };

  const enviarConviteVendedor = async (vendedor) => {
    setEnviandoConviteVendedor(vendedor.id);
    try {
      await base44.users.inviteUser(vendedor.email, 'user');
      toast.success(`Convite enviado para ${vendedor.email}!`);
      queryClient.invalidateQueries(['usuarios']);
    } catch (error) {
      toast.error(error.message || 'Erro ao enviar convite');
    }
    setEnviandoConviteVendedor(null);
  };

  const liberarRodadasSelecionados = async () => {
    if (selectedUserIds.length === 0) {
      toast.error('Selecione ao menos um usuário');
      return;
    }
    const usuariosSelecionados = usuarios.filter(u => selectedUserIds.includes(u.id));
    setLiberandoRodadas(true);
    let criadas = 0;
    let resetadas = 0;
    const usuariosNotificar = [];
    for (const u of usuariosSelecionados) {
      const existentes = roletas.filter(r => r.user_id === u.id && (r.tipo || 'default') === tipoRoletaSelecionado);
      const ativas = existentes.filter(r => r.ativo && !r.ja_girou);
      const giradas = existentes.filter(r => r.ativo && r.ja_girou);

      // Se já tem rodadas ativas não giradas deste tipo, pular (já tem rodada disponível)
      if (ativas.length > 0) continue;

      // Resetar registros já girados deste tipo (reativar com ja_girou=false)
      if (giradas.length > 0) {
        await base44.entities.RoletaPremio.update(giradas[0].id, { ja_girou: false, premio: '', girado_em: null });
        resetadas++;
      } else {
        // Criar nova roleta ativa do tipo selecionado
        await base44.entities.RoletaPremio.create({
          user_id: u.id,
          user_nome: u.full_name || u.email,
          user_email: u.email,
          tipo: tipoRoletaSelecionado,
          ativo: true,
          ja_girou: false,
        });
        criadas++;
      }
      usuariosNotificar.push({ id: u.id, email: u.email, nome: u.full_name || u.nome_tratamento || u.email });
    }

    // Notificar via Jarvis os usuários que receberam/resetaram a roleta
    if (usuariosNotificar.length > 0) {
      try {
        await base44.functions.invoke('notificarRoletaJarvis', {
          usuarios: usuariosNotificar,
          tipo: tipoRoletaSelecionado,
        });
      } catch (e) {
        console.error('Erro ao notificar Jarvis:', e);
      }
    }

    queryClient.invalidateQueries(['roletas-premios']);
    const tipoLabel = tipoRoletaSelecionado === 'brincadeira' ? 'Brincadeira' : 'Padrão';
    toast.success(`${selectedUserIds.length} usuário(s) processado(s) [Roleta ${tipoLabel}]! ${resetadas} rodada(s) resetada(s), ${criadas} nova(s) liberada(s). ${usuariosNotificar.length} notificado(s) via Jarvis.`);
    setShowLiberarRodadasModal(false);
    setLiberandoRodadas(false);
  };

  const executarMigracao = async () => {
    if (!(await confirmar('Executar migração de clientes de vendedores inativos? Fernando Huffel → Samuel Fraga; Christiano → Bruna'))) return;
    setMigrandoClientes(true);
    try {
      const res = await base44.functions.invoke('migrarClientesVendedoresInativos', {});
      toast.success(res.data.message);
    } catch (e) {
      toast.error(e.response?.data?.error || 'Erro ao migrar clientes');
    }
    setMigrandoClientes(false);
  };

  const executarMigriacaoPersonalizada = async () => {
    if (!migracaoForm.vendedor_origem_id || !migracaoForm.vendedor_destino_id) {
      toast.error('Selecione vendedor de origem e destino');
      return;
    }
    if (migracaoForm.vendedor_origem_id === migracaoForm.vendedor_destino_id) {
      toast.error('Vendedores devem ser diferentes');
      return;
    }
    if (!(await confirmar('Transferir todos os clientes do vendedor selecionado?'))) return;
    
    setMigrandoClientes(true);
    try {
      const res = await base44.functions.invoke('migrarClientesVendedor', {
        vendedor_origem_id: migracaoForm.vendedor_origem_id,
        vendedor_destino_id: migracaoForm.vendedor_destino_id
      });
      toast.success(res.data.message);
      setShowMigrarcaoModal(false);
      setMigracaoForm({ vendedor_origem_id: '', vendedor_destino_id: '' });
      queryClient.invalidateQueries(['usuarios']);
    } catch (e) {
      toast.error(e.response?.data?.error || 'Erro ao migrar clientes');
    }
    setMigrandoClientes(false);
  };

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="text-center">
          <Shield className="w-12 h-12 text-red-400 mx-auto mb-3" />
          <h2 className="text-lg font-semibold text-gray-900 mb-2">Acesso Restrito</h2>
          <p className="text-sm text-gray-500">Apenas administradores podem acessar esta página.</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#1a3150] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Abre o modal de liberação (a execução fica em liberarRodadasSelecionados)
  const abrirLiberarRodadas = () => {
    if (selectedUserIds.length === 0) { toast.error('Selecione os usuários na lista para liberar rodadas'); return; }
    setShowLiberarRodadasModal(true);
  };
  const onlineCount = usuariosVisiveis.filter(u => getOnlineStatus(u.ultimo_acesso) === 'online').length;

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto space-y-5">

        {/* Cabeçalho: título + Ferramentas + ação principal */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Gerenciar Usuários</h1>
            <p className="text-sm text-gray-500 mt-0.5">
              {usuariosVisiveis.length} usuário{usuariosVisiveis.length !== 1 ? 's' : ''} no portal
              {indicadoresOcultos > 0 && <span className="ml-1 text-xs text-gray-400">· {indicadoresOcultos} indicador{indicadoresOcultos !== 1 ? 'es' : ''} no Dash Parceiro</span>}
            </p>
          </div>
          <div className="flex gap-2 items-center">
            <div ref={ferramentasRef} className="relative">
              <button type="button" onClick={() => setMenuFerramentas(o => !o)} className="vx-contorno" aria-haspopup="menu" aria-expanded={menuFerramentas}>
                <MoreHorizontal className="w-4 h-4" /> Ferramentas <ChevronDown className={`w-3.5 h-3.5 transition-transform ${menuFerramentas ? 'rotate-180' : ''}`} />
              </button>
              {menuFerramentas && (
                <div role="menu" className="vx-menu-flutuante" style={{ minWidth: 260 }}>
                  <p className="px-3 pt-1 pb-1 text-[10px] font-semibold uppercase tracking-wider" style={{ color: '#6F7888' }}>Acessos</p>
                  <button type="button" role="menuitem" className="vx-menu-item" onClick={() => { setMenuFerramentas(false); setShowRelatorioAcessos(true); }}>
                    <Activity className="w-4 h-4" /> Relatório de acessos{selectedUserIds.length > 0 ? ` (${selectedUserIds.length})` : ''}
                  </button>
                  <p className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider" style={{ color: '#6F7888' }}>Roletas</p>
                  <button type="button" role="menuitem" className="vx-menu-item" onClick={() => { setMenuFerramentas(false); setShowPreviewRoleta(true); }}>
                    <Eye className="w-4 h-4" /> Visualizar roletas
                  </button>
                  <button type="button" role="menuitem" className="vx-menu-item" onClick={() => { setMenuFerramentas(false); abrirLiberarRodadas(); }}>
                    <Gift className="w-4 h-4" /> Liberar rodadas{selectedUserIds.length > 0 ? ` (${selectedUserIds.length})` : ''}
                  </button>
                  <button type="button" role="menuitem" className="vx-menu-item" onClick={() => { setMenuFerramentas(false); setShowRelatorioRoleta(true); }}>
                    <Gift className="w-4 h-4" /> Relatório de prêmios
                  </button>
                  <p className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider" style={{ color: '#6F7888' }}>Migração de clientes entre vendedores</p>
                  <button type="button" role="menuitem" className="vx-menu-item" onClick={() => { setMenuFerramentas(false); setShowMigrarcaoModal(true); }}>
                    <ArrowRight className="w-4 h-4" /> Migração personalizada
                  </button>
                  <button type="button" role="menuitem" className="vx-menu-item" disabled={migrandoClientes} onClick={() => { setMenuFerramentas(false); executarMigracao(); }}>
                    <ArrowRight className="w-4 h-4" /> {migrandoClientes ? 'Migrando…' : 'Migração automática'}
                  </button>
                </div>
              )}
            </div>
            <Button onClick={() => setShowConviteModal(true)} className="vx-novo" data-novo>
              <UserPlus className="w-4 h-4" />
              Convidar usuário
            </Button>
          </div>
        </div>

        {/* Faixa compacta: quem está online + pendências de acesso */}
        <div className="grid gap-3" style={{ gridTemplateColumns: vendedoresSemAcesso.length > 0 ? 'minmax(0, 2fr) minmax(0, 1fr)' : 'minmax(0, 1fr)' }}>
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-4 py-3">
            <div className="flex items-center gap-2 flex-wrap">
              <Wifi className="w-4 h-4 text-emerald-500" aria-hidden="true" />
              <span className="text-sm font-semibold text-gray-700">{onlineCount > 0 ? `${onlineCount} online agora` : 'Ninguém online agora'}</span>
              <span className="text-[11px] text-gray-400">· atualiza a cada 30s</span>
              <button type="button" onClick={() => setVerTodosStatus(v => !v)} className="ml-auto text-xs font-semibold" style={{ color: '#D9BE7F' }}>
                {verTodosStatus ? 'Mostrar só quem está ativo' : `Ver todos (${usuariosVisiveis.length})`}
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2.5">
              {usuariosVisiveis
                .filter(u => verTodosStatus || getOnlineStatus(u.ultimo_acesso) !== 'offline')
                .sort((a, b) => ['online', 'ausente', 'offline'].indexOf(getOnlineStatus(a.ultimo_acesso)) - ['online', 'ausente', 'offline'].indexOf(getOnlineStatus(b.ultimo_acesso)))
                .map(u => {
                  const status = getOnlineStatus(u.ultimo_acesso);
                  return (
                    <button key={u.id} type="button" title={`${u.email} · ${getStatusLabel(u.ultimo_acesso)} — ver relatório de acessos`}
                      onClick={() => { setSelectedUserIds([u.id]); setShowRelatorioAcessos(true); }}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs transition bg-white border-gray-200 text-gray-600 hover:border-[#CFAE68]">
                      <span className={`w-2 h-2 rounded-full flex-shrink-0 ${status === 'online' ? 'bg-emerald-500' : status === 'ausente' ? 'bg-amber-400' : 'bg-gray-300'}`} />
                      <span className="font-medium">{u.nome_tratamento || u.full_name || u.email}</span>
                      {status !== 'online' && <span className="text-[10px] text-gray-400">{getStatusLabel(u.ultimo_acesso)}</span>}
                    </button>
                  );
                })}
              {!verTodosStatus && onlineCount === 0 && usuariosVisiveis.every(u => getOnlineStatus(u.ultimo_acesso) === 'offline') && (
                <span className="text-xs text-gray-400">Clique em “Ver todos” para o último acesso de cada usuário.</span>
              )}
            </div>
          </div>

          {vendedoresSemAcesso.length > 0 && (
            <div className="rounded-2xl px-4 py-3" style={{ background: 'rgba(217,190,127,0.06)', border: '1px solid rgba(217,190,127,0.25)' }}>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4" style={{ color: '#D9BE7F' }} aria-hidden="true" />
                <span className="text-sm font-semibold" style={{ color: '#E3C982' }}>
                  {vendedoresSemAcesso.length} vendedor{vendedoresSemAcesso.length !== 1 ? 'es' : ''} sem acesso ao portal
                </span>
              </div>
              <div className="flex flex-col gap-1.5 mt-2" style={{ maxHeight: 132, overflowY: 'auto' }}>
                {vendedoresSemAcesso.map(v => (
                  <div key={v.id} className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-gray-900 truncate uppercase">{v.nome}</p>
                      <p className="text-[11px] text-gray-500 truncate">{v.email}</p>
                    </div>
                    <button type="button" onClick={() => enviarConviteVendedor(v)} disabled={enviandoConviteVendedor === v.id}
                      className="vx-contorno" style={{ height: 28, padding: '0 10px', fontSize: 11 }}>
                      {enviandoConviteVendedor === v.id ? 'Enviando…' : 'Convidar'}
                    </button>
                    <button type="button" title="Remover da lista" aria-label={`Remover ${v.nome} da lista`}
                      onClick={async () => {
                        if ((await confirmar(`Remover ${v.nome} da lista de pendentes?`))) {
                          base44.entities.Vendedor.update(v.id, { email: '' });
                          queryClient.invalidateQueries(['vendedores-lista']);
                          toast.success('Vendedor removido da lista!');
                        }
                      }}
                      className="p-1 rounded-lg text-gray-400 hover:text-red-500 transition">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Busca + filtros rápidos */}
        <div className="flex items-center gap-3 flex-wrap">
          <label className="vx-busca-pill">
            <Search className="w-4 h-4" style={{ color: '#6F7888' }} aria-hidden="true" />
            <input value={buscaUsuario} onChange={(e) => setBuscaUsuario(e.target.value)} placeholder="Nome ou e-mail do usuário" aria-label="Buscar usuário" />
            {buscaUsuario && <button type="button" onClick={() => setBuscaUsuario('')} aria-label="Limpar busca" style={{ color: '#8E97A8' }}><X className="w-3.5 h-3.5" /></button>}
          </label>
          <div className="vx-periodo" role="group" aria-label="Filtrar usuários">
            {[['todos', 'Todos'], ['online', 'Online'], ['admin', 'Administradores'], ['consulta', 'Consulta']].map(([id, rot]) => (
              <button key={id} type="button" className={`vx-periodo-op ${filtroPapel === id ? 'ativo' : ''}`} onClick={() => setFiltroPapel(id)}>{rot}</button>
            ))}
          </div>
          {(buscaUsuario.trim() || filtroPapel !== 'todos') && <span className="text-xs text-gray-500">{usuariosFiltrados.length} de {usuariosVisiveis.length}</span>}
        </div>

        {/* Ações para os usuários selecionados */}
        {selectedUserIds.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap rounded-2xl px-4 py-2.5" style={{ background: 'rgba(217,190,127,0.08)', border: '1px solid rgba(217,190,127,0.3)' }}>
            <span className="text-sm font-semibold" style={{ color: '#E3C982' }}>{selectedUserIds.length} selecionado{selectedUserIds.length !== 1 ? 's' : ''}</span>
            <div className="flex-1" />
            <button type="button" className="vx-contorno" style={{ height: 32 }} onClick={() => setShowRelatorioAcessos(true)}><Activity className="w-4 h-4" /> Relatório de acessos</button>
            <button type="button" className="vx-contorno" style={{ height: 32 }} onClick={abrirLiberarRodadas}><Gift className="w-4 h-4" /> Liberar rodadas</button>
            <button type="button" className="text-xs font-semibold px-2" style={{ color: '#8E97A8' }} onClick={() => setSelectedUserIds([])}>Limpar seleção</button>
          </div>
        )}

        {/* Tabela de usuários */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="px-3 py-3 text-center w-10">
                  <input
                    type="checkbox"
                    checked={selectedUserIds.length === usuariosFiltrados.length && usuariosFiltrados.length > 0}
                    onChange={(e) => setSelectedUserIds(e.target.checked ? usuariosFiltrados.map(u => u.id) : [])}
                    className="w-4 h-4 accent-[#00D4AA] cursor-pointer"
                    title="Selecionar todos"
                  />
                </th>
                <th className="px-5 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Nome</th>
                <th className="px-5 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase tracking-wider">E-mail</th>
                <th className="px-5 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Papel</th>
                <th className="px-5 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Status</th>
                <th className="px-5 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Chat</th>
                <th className="px-5 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Roletas</th>
                <th className="px-5 py-3 text-left text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {usuariosFiltrados.length === 0 && (
                <tr><td colSpan={8} className="px-5 py-8 text-center text-sm text-gray-500">Nenhum usuário encontrado. Quem foi convidado só aparece aqui depois do primeiro acesso.</td></tr>
              )}
              {usuariosFiltrados.map((usuario) => {
                const isEditing = editingUser === usuario.id;
                const menusUsuario = usuario.menus_acesso || menusDefault;
                const isAdminUser = usuario.role === 'admin' || usuario.permissao_admin === true;
                const initials = (usuario.full_name || usuario.email || 'U').charAt(0).toUpperCase();

                return (
                  <React.Fragment key={usuario.id}>
                    <tr className="hover:bg-gray-50/50 transition">
                      <td className="px-3 py-3.5 text-center">
                        <input
                          type="checkbox"
                          checked={selectedUserIds.includes(usuario.id)}
                          onChange={() => setSelectedUserIds(prev =>
                            prev.includes(usuario.id) ? prev.filter(id => id !== usuario.id) : [...prev, usuario.id]
                          )}
                          className="w-4 h-4 accent-[#00D4AA] cursor-pointer"
                        />
                      </td>
                       <td className="px-5 py-3.5">
                         <div className="flex items-center gap-3">
                           <div className="w-8 h-8 rounded-full bg-[#0f1e35] flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                             {initials}
                           </div>
                           <div className="min-w-0">
                             <p className="text-sm text-gray-800 font-medium truncate">{usuario.full_name || usuario.email}{usuario.role === 'consulta' && <span className="ml-2 text-[10px] font-semibold px-1.5 py-0.5 rounded-full" style={{ background: 'rgba(217,190,127,.15)', color: '#E3C982' }}>Consulta</span>}</p>
                             {usuario.nome_tratamento && usuario.nome_tratamento !== usuario.full_name && (
                               <p className="text-[10px] text-gray-500 truncate">{usuario.nome_tratamento}</p>
                             )}
                           </div>
                         </div>
                       </td>
                      <td className="px-5 py-3.5 text-sm text-gray-500">{usuario.email}</td>
                      <td className="px-5 py-3.5">
                        <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${
                          isAdminUser ? 'bg-amber-100 text-amber-700' : 'bg-blue-50 text-blue-600'
                        }`}>
                          {isAdminUser ? 'Admin' : 'Usuário'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${
                          usuario.ativo === false
                            ? 'bg-red-100 text-red-600'
                            : 'bg-emerald-50 text-emerald-600'
                        }`}>
                          {usuario.ativo === false ? 'Bloqueado' : 'Ativo'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <button
                          onClick={() => updateUserMutation.mutate({ id: usuario.id, data: { visivel_no_chat: usuario.visivel_no_chat === false ? true : false } })}
                          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                            usuario.visivel_no_chat === false
                              ? 'bg-gray-100 text-gray-400 hover:bg-gray-200'
                              : 'bg-blue-50 text-blue-600 hover:bg-blue-100'
                          }`}
                          title={usuario.visivel_no_chat === false ? 'Oculto no chat — clique para mostrar' : 'Visível no chat — clique para ocultar'}
                        >
                          {usuario.visivel_no_chat === false
                            ? <><MessageSquareOff className="w-3.5 h-3.5" /> Oculto</>
                            : <><MessageSquare className="w-3.5 h-3.5" /> Visível</>
                          }
                        </button>
                        </td>
                        <td className="px-5 py-3.5">
                        <div className="flex flex-wrap gap-1">
                         {(() => {
                           const roletasUsuario = getRoletasUsuario(usuario.id);
                           if (roletasUsuario.length === 0) {
                             return <span className="text-[10px] text-gray-300">—</span>;
                           }
                           return roletasUsuario.map(r => (
                             <button
                               key={r.id}
                               onClick={() => desativarRoleta(r, usuario)}
                               className={`px-1.5 py-0.5 rounded-full text-[9px] font-semibold transition cursor-pointer ${
                                 r.ja_girou
                                   ? 'bg-gray-100 text-gray-400 hover:bg-gray-200'
                                   : r.tipo === 'brincadeira'
                                     ? 'bg-amber-50 text-amber-600 hover:bg-amber-100'
                                     : 'bg-teal-50 text-teal-600 hover:bg-teal-100'
                               }`}
                               title={r.ja_girou
                                 ? `Já girou — ${r.premio || '—'} (clique para desativar)`
                                 : `Disponível — clique para desativar`}
                             >
                               {r.tipo === 'brincadeira' ? '🎉' : '🎁'} {r.ja_girou ? '✓' : '●'}
                             </button>
                           ));
                         })()}
                        </div>
                        </td>
                        <td className="px-5 py-3.5">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => isEditing ? cancelarEdicao() : iniciarEdicao(usuario)}
                            className="p-1.5 hover:bg-gray-100 rounded-lg transition text-gray-400 hover:text-blue-600"
                            title="Editar acessos"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => toggleAdmin(usuario)}
                            className={`p-1.5 hover:bg-gray-100 rounded-lg transition ${isAdminUser ? 'text-amber-500' : 'text-gray-400 hover:text-amber-500'}`}
                            title={isAdminUser ? 'Remover admin' : 'Tornar admin'}
                          >
                            <Shield className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => toggleAtivo(usuario)}
                            className={`p-1.5 rounded-lg transition ${
                              usuario.ativo === false
                                ? 'text-emerald-500 hover:bg-emerald-50'
                                : 'text-gray-400 hover:bg-red-50 hover:text-red-500'
                            }`}
                            title={usuario.ativo === false ? 'Reativar usuário' : 'Bloquear usuário'}
                          >
                            {usuario.ativo === false ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                          </button>
                          <button
                            onClick={() => abrirLiberarParaUsuario(usuario)}
                            className="p-1.5 rounded-lg transition text-gray-400 hover:text-amber-500 hover:bg-amber-50"
                            title="Liberar / gerenciar rodadas da roleta"
                          >
                            <Gift className="w-4 h-4" />
                          </button>
                          <button
                            onClick={async () => { if ((await confirmar(`Remover ${usuario.full_name || usuario.email}?`))) deleteUserMutation.mutate(usuario.id); }}
                            className="p-1.5 hover:bg-red-50 rounded-lg transition text-gray-300 hover:text-red-500"
                            title="Remover usuário"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                    {isEditing && (
                      <tr>
                        <td colSpan={8} className="px-5 py-4 bg-blue-50/50 border-t border-blue-100">
                          <div className="space-y-3">
                            <div>
                              <p className="text-xs font-semibold text-gray-600 uppercase tracking-wider mb-1">Nome de Tratamento</p>
                              <input
                                type="text"
                                value={nomeEditando}
                                onChange={e => setNomeEditando(e.target.value)}
                                placeholder="Nome de tratamento"
                                className="w-64 px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#1a3150]"
                              />
                            </div>
                            <div className="flex flex-wrap items-end gap-3">
                              <div>
                                <p className="text-xs font-semibold text-gray-600 uppercase tracking-wider mb-1">Celular (com DDD)</p>
                                <input
                                  type="text"
                                  value={celularEditando}
                                  onChange={e => setCelularEditando(e.target.value)}
                                  placeholder="(51) 99999-8888"
                                  className="w-48 px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#1a3150]"
                                />
                              </div>
                              <div>
                                <p className="text-xs font-semibold text-gray-600 uppercase tracking-wider mb-1">Operadora</p>
                                <select
                                  value={operadoraEditando}
                                  onChange={e => setOperadoraEditando(e.target.value)}
                                  className="w-32 px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-[#1a3150] bg-white">
                                  {['Vivo', 'Claro', 'TIM', 'Oi', 'Outra'].map(o => <option key={o} value={o}>{o}</option>)}
                                </select>
                              </div>
                              {!vendedorEditandoId && (
                                <p className="text-[10px] text-gray-400 pb-2">Sem cadastro de vendedor — será criado ao salvar o celular</p>
                              )}
                            </div>
                            <p className="text-xs font-semibold text-gray-600 uppercase tracking-wider">Menus de Acesso</p>
                            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2">
                              {menusDisponiveis.map((menu) => (
                                <label key={menu.id} className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition text-xs ${
                                  menusEditando.includes(menu.id) ? 'bg-blue-100 border-blue-300 text-blue-800' : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300'
                                }`}>
                                  <input type="checkbox" checked={menusEditando.includes(menu.id)}
                                    onChange={() => toggleMenu(menu.id)} className="w-3.5 h-3.5 accent-blue-600" />
                                  {menu.nome}
                                </label>
                              ))}
                            </div>
                            <div className="flex gap-2 pt-1">
                              <Button size="sm" onClick={() => salvarUsuario(usuario)} className="bg-[#0f1e35] hover:bg-[#1a3150]">
                                <Save className="w-3.5 h-3.5 mr-1.5" /> Salvar
                              </Button>
                              <Button size="sm" variant="outline" onClick={cancelarEdicao}>
                                <X className="w-3.5 h-3.5 mr-1.5" /> Cancelar
                              </Button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
              {usuariosVisiveis.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-gray-400">
                    <Users className="w-10 h-10 mx-auto mb-2 text-gray-200" />
                    <p className="text-sm">Nenhum usuário encontrado</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Modal de Migração Personalizada */}
        {showMigrarcaoModal && (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
              <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ArrowRight className="w-5 h-5 text-amber-600" />
                  <h3 className="font-semibold text-gray-900">Migração Personalizada</h3>
                </div>
                <button onClick={() => setShowMigrarcaoModal(false)} className="p-1.5 hover:bg-gray-100 rounded-lg transition">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-6 space-y-4">
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-2 block uppercase tracking-wider">Vendedor de Origem (Inativo) *</label>
                  <select value={migracaoForm.vendedor_origem_id} onChange={(e) => setMigracaoForm(p => ({ ...p, vendedor_origem_id: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-amber-600 bg-white">
                    <option value="">Selecione um vendedor...</option>
                    {vendedoresInativos.map(v => (
                      <option key={v.id} value={v.id}>{v.nome}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-2 block uppercase tracking-wider">Vendedor de Destino (Ativo) *</label>
                  <select value={migracaoForm.vendedor_destino_id} onChange={(e) => setMigracaoForm(p => ({ ...p, vendedor_destino_id: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-amber-600 bg-white">
                    <option value="">Selecione um vendedor...</option>
                    {vendedores.map(v => (
                      <option key={v.id} value={v.id}>{v.nome}</option>
                    ))}
                  </select>
                </div>
                <div className="bg-amber-50 rounded-xl p-3 border border-amber-200">
                  <p className="text-xs text-amber-700">
                    <strong>Atenção:</strong> Todos os clientes do vendedor de origem serão transferidos para o vendedor de destino.
                  </p>
                </div>
              </div>
              <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-2">
                <Button variant="outline" onClick={() => setShowMigrarcaoModal(false)} disabled={migrandoClientes}>Cancelar</Button>
                <Button onClick={executarMigriacaoPersonalizada} disabled={migrandoClientes || !migracaoForm.vendedor_origem_id || !migracaoForm.vendedor_destino_id}
                  className="bg-amber-600 hover:bg-amber-700">
                  {migrandoClientes ? (
                    <><div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />Migrando...</>
                  ) : (
                    <><ArrowRight className="w-4 h-4 mr-2" />Executar Migração</>
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Modal de Relatório de Acessos */}
        {showRelatorioAcessos && (
          <RelatorioAcessosModal
            usuarios={usuarios}
            preSelecionados={selectedUserIds}
            onClose={() => setShowRelatorioAcessos(false)}
          />
        )}

        {showRelatorioRoleta && (
          <RelatorioRoletaModal
            roletas={roletas}
            onClose={() => setShowRelatorioRoleta(false)}
          />
        )}

        {showPreviewRoleta && (
          <RoletaPreviewModal onClose={() => setShowPreviewRoleta(false)} />
        )}

        {/* Modal Liberar Rodadas */}
        {showLiberarRodadasModal && (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
              <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Gift className="w-5 h-5 text-amber-500" />
                  <h3 className="font-semibold text-gray-900">Liberar Rodadas da Roleta</h3>
                </div>
                <button onClick={() => setShowLiberarRodadasModal(false)} className="p-1.5 hover:bg-gray-100 rounded-lg transition">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-6 space-y-4">
                <div className="bg-amber-50 rounded-xl p-3 border border-amber-200">
                  <p className="text-xs text-amber-700">
                    <strong>{selectedUserIds.length} usuário(s) selecionado(s):</strong> {selectedUserIds.map(id => usuarios.find(u => u.id === id)?.full_name || usuarios.find(u => u.id === id)?.email).join(', ')}
                  </p>
                </div>
                {/* Seletor de tipo de roleta */}
                <div>
                  <label className="text-xs text-gray-500 mb-2 block font-semibold uppercase tracking-wider">Tipo de Roleta</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => setTipoRoletaSelecionado('default')}
                      className="px-3 py-2.5 rounded-xl text-sm font-medium transition border-2 text-left"
                      style={{
                        background: tipoRoletaSelecionado === 'default' ? 'rgba(0,212,170,0.1)' : 'white',
                        borderColor: tipoRoletaSelecionado === 'default' ? '#00D4AA' : '#e5e7eb',
                        color: tipoRoletaSelecionado === 'default' ? '#0B111C' : '#6b7280',
                      }}>
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-base">🎁</span>
                        <span className="font-semibold">Roleta Padrão</span>
                      </div>
                      <p className="text-[10px] text-gray-400">Almoço, Janta, Folga, R$100</p>
                    </button>
                    <button
                      onClick={() => setTipoRoletaSelecionado('brincadeira')}
                      className="px-3 py-2.5 rounded-xl text-sm font-medium transition border-2 text-left"
                      style={{
                        background: tipoRoletaSelecionado === 'brincadeira' ? 'rgba(245,158,11,0.1)' : 'white',
                        borderColor: tipoRoletaSelecionado === 'brincadeira' ? '#f59e0b' : '#e5e7eb',
                        color: tipoRoletaSelecionado === 'brincadeira' ? '#92400e' : '#6b7280',
                      }}>
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-base">🎉</span>
                        <span className="font-semibold">Brincadeira</span>
                      </div>
                      <p className="text-[10px] text-gray-400">🧉 Chimarrão, ☕ Café, 🧀 Pão de Queijo</p>
                    </button>
                  </div>
                </div>
                <div className="space-y-2">
                  <p className="text-sm text-gray-600">
                    Esta ação vai <strong>liberar uma rodada</strong> da roleta selecionada para cada usuário:
                  </p>
                  <ul className="text-xs text-gray-500 space-y-1 ml-4 list-disc">
                    <li>Quem já girou terá a rodada <strong>resetada</strong> (poderá girar de novo)</li>
                    <li>Quem não tem roleta deste tipo terá uma <strong>nova criada</strong></li>
                    <li>Quem já tem rodada disponível deste tipo será <strong>mantido</strong></li>
                  </ul>
                  <p className="text-[10px] text-gray-400 mt-2">
                    Na tabela, 🎁 = Padrão, 🎉 = Brincadeira, ● = disponível, ✓ = já girou. Clique num badge para desativar.
                  </p>
                </div>
              </div>
              <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-2">
                <Button variant="outline" onClick={() => setShowLiberarRodadasModal(false)} disabled={liberandoRodadas}>Cancelar</Button>
                <Button onClick={liberarRodadasSelecionados} disabled={liberandoRodadas}
                  className="bg-amber-500 hover:bg-amber-600 text-white">
                  {liberandoRodadas ? (
                    <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />Liberando...</>
                  ) : (
                    <><Gift className="w-4 h-4 mr-2" />Confirmar Liberação</>
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Modal de Convite */}
        {showConviteModal && (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
              <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Mail className="w-5 h-5 text-[#1a3150]" />
                  <h3 className="font-semibold text-gray-900">Convidar Novo Usuário</h3>
                </div>
                <button onClick={() => setShowConviteModal(false)} className="p-1.5 hover:bg-gray-100 rounded-lg transition">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-6 space-y-4">
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block uppercase tracking-wider">Nome Completo *</label>
                  <input type="text" value={conviteForm.nome} onChange={(e) => setConviteForm(p => ({ ...p, nome: e.target.value }))}
                    placeholder="Digite o nome completo"
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-[#1a3150]" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block uppercase tracking-wider">E-mail *</label>
                  <input type="email" value={conviteForm.email} onChange={(e) => setConviteForm(p => ({ ...p, email: e.target.value }))}
                    placeholder="usuario@exemplo.com"
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-[#1a3150]" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block uppercase tracking-wider">Tipo de Acesso</label>
                  <select value={conviteForm.role} onChange={(e) => setConviteForm(p => ({ ...p, role: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-[#1a3150] bg-white">
                    <option value="user">Usuário Padrão</option>
                    <option value="consulta">Consulta — só Dashboard e Gestão de Vendas (sem alterar nada)</option>
                    <option value="admin">Administrador</option>
                  </select>
                  {conviteForm.role === 'consulta' && (
                    <p className="text-[11px] text-gray-500 mt-1.5">Vê apenas o Dashboard e a Gestão de Vendas, em modo consulta. Os dados das demais áreas ficam bloqueados também no servidor.</p>
                  )}
                </div>
                <div className="bg-blue-50 rounded-xl p-3 border border-blue-200">
                  <p className="text-xs text-blue-700">
                    <strong>Após o convite:</strong> O usuário receberá um e-mail com link para criar sua senha e acessar o sistema.
                  </p>
                </div>
              </div>
              <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-2">
                <Button variant="outline" onClick={() => setShowConviteModal(false)} disabled={enviandoConvite}>Cancelar</Button>
                <Button onClick={enviarConvite} disabled={enviandoConvite || !conviteForm.email || !conviteForm.nome}
                  className="bg-[#0f1e35] hover:bg-[#1a3150]">
                  {enviandoConvite ? (
                    <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />Enviando...</>
                  ) : (
                    <><Mail className="w-4 h-4 mr-2" />Enviar Convite</>
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}