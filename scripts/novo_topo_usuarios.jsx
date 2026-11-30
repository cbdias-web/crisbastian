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
                  <button type="button" role="menuitem" className="vx-menu-item" onClick={() => { setMenuFerramentas(false); liberarRodadasSelecionados(); }}>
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
            <button type="button" className="vx-contorno" style={{ height: 32 }} onClick={liberarRodadasSelecionados}><Gift className="w-4 h-4" /> Liberar rodadas</button>
            <button type="button" className="text-xs font-semibold px-2" style={{ color: '#8E97A8' }} onClick={() => setSelectedUserIds([])}>Limpar seleção</button>
          </div>
        )}
