import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req); // bloqueio-perfil-consulta
    if ((await base44.auth.me().catch(() => null))?.role === 'consulta') return Response.json({ error: 'Acesso não permitido para este perfil.' }, { status: 403 });
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { venda_id, venda_data, event_type } = body;

    // Se veio de automação de entidade, o payload trará event + data
    const venda = venda_data || body.data || null;
    const vId = venda_id || body.event?.entity_id || body.entity_id || null;

    if (!venda || !vId) {
      return Response.json({ error: 'Dados da venda não fornecidos' }, { status: 400 });
    }

    // Skip vendas de recorrência (parcelas — não geram implantação)
    if (venda.tipo_venda === 'recorrencia') {
      return Response.json({ skipped: true, reason: 'recorrencia' });
    }

    // Produtos sem implantação (Câmbio: apenas NF e pagamento) não geram registro
    const produtoVenda = String(venda.produto || '').toUpperCase();
    if (produtoVenda.includes('CÂMBIO') || produtoVenda.includes('CAMBIO')) {
      return Response.json({ skipped: true, reason: 'produto_sem_implantacao' });
    }

    // Idempotência: verifica se já existe implantação para esta venda
    const existentes = await base44.asServiceRole.entities.Implantacao.filter({ venda_id: vId });
    if (existentes.length > 0) {
      return Response.json({ skipped: true, reason: 'ja_existe', implantacao_id: existentes[0].id });
    }

    // Buscar contrato relacionado (por CPF/CNPJ ou nome)
    let contratoVinculado = null;
    let contratoEncontrado = false;
    try {
      if (venda.cpf_cnpj) {
        const contratos = await base44.asServiceRole.entities.Contrato.filter({ cpf_cnpj: venda.cpf_cnpj });
        if (contratos.length > 0) {
          contratoVinculado = contratos[0];
          contratoEncontrado = true;
        }
      }
      if (!contratoVinculado && venda.cliente) {
        const contratosPorNome = await base44.asServiceRole.entities.Contrato.filter({ nome: venda.cliente.trim() });
        if (contratosPorNome.length > 0) {
          contratoVinculado = contratosPorNome[0];
          contratoEncontrado = true;
        }
      }
    } catch (e) {
      console.log('Erro ao buscar contrato:', e.message);
    }

    const etapasImplantacao = [
      { fase: 'Contratos & Compliance', descricao: 'Revisão e validação do contrato assinado', concluida: false, concluida_em: '' },
      { fase: 'Contratos & Compliance', descricao: 'KYC (Know Your Customer) — verificação de identidade', concluida: false, concluida_em: '' },
      { fase: 'Contratos & Compliance', descricao: 'Due diligence e checagem em listas restritivas (PLD/FT)', concluida: false, concluida_em: '' },
      { fase: 'Contratos & Compliance', descricao: 'Aprovação de compliance e risco', concluida: false, concluida_em: '' },
      { fase: 'Documentação', descricao: 'Coleta de documentos pessoais/empresariais (RG, CNH, contrato social)', concluida: false, concluida_em: '' },
      { fase: 'Documentação', descricao: 'Comprovante de residência e renda', concluida: false, concluida_em: '' },
      { fase: 'Documentação', descricao: 'Validação e organização da documentação', concluida: false, concluida_em: '' },
      { fase: 'Onboarding', descricao: 'Abertura de conta / cadastro em plataformas', concluida: false, concluida_em: '' },
      { fase: 'Onboarding', descricao: 'Setup técnico e parametrização do produto', concluida: false, concluida_em: '' },
      { fase: 'Onboarding', descricao: 'Configuração de credenciais e acessos', concluida: false, concluida_em: '' },
      { fase: 'Configuração & Liberação', descricao: 'Testes de funcionamento e conectividade', concluida: false, concluida_em: '' },
      { fase: 'Configuração & Liberação', descricao: 'Ativação e liberação de acesso ao cliente', concluida: false, concluida_em: '' },
      { fase: 'Configuração & Liberação', descricao: 'Confirmação de operação ativa', concluida: false, concluida_em: '' },
      { fase: 'Treinamento & Handover', descricao: 'Treinamento do cliente sobre uso do produto', concluida: false, concluida_em: '' },
      { fase: 'Treinamento & Handover', descricao: 'Entrega de manuais e credenciais', concluida: false, concluida_em: '' },
      { fase: 'Treinamento & Handover', descricao: 'Apresentação do suporte pós-venda', concluida: false, concluida_em: '' },
    ];

    // Padrinho do produto (responsável pela gestão da implantação)
    let padrinhoId = '';
    let padrinhoNome = '';
    let padrinhoEmail = '';
    if (venda.produto) {
      try {
        const padrinhos = await base44.asServiceRole.entities.PadrinhoProduto.filter({ produto: venda.produto, ativo: true });
        if (padrinhos.length > 0) {
          padrinhoId = padrinhos[0].user_id || '';
          padrinhoNome = padrinhos[0].user_nome || '';
          padrinhoEmail = padrinhos[0].user_email || '';
        }
      } catch (e) {
        console.log('Erro ao buscar padrinho:', e.message);
      }
    }

    const observacaoHistorico = contratoEncontrado
      ? `Implantação criada automaticamente via formalização de venda. Contrato vinculado: ${contratoVinculado.tipo || '—'}`
      : 'Implantação criada automaticamente via formalização de venda. Contrato não localizado no sistema — aguardando anexamento manual.';

    const implantacao = await base44.asServiceRole.entities.Implantacao.create({
      venda_id: vId,
      contrato_id: contratoVinculado?.id || '',
      contrato_encontrado: contratoEncontrado,
      cliente_nome: venda.cliente || '',
      cpf_cnpj: venda.cpf_cnpj || '',
      produto: venda.produto || '',
      tipo_contrato: Number(venda.num_parcelas) > 1 ? 'parcelamento' : 'contrato',
      vendedor_id: venda.vendedor_id || '',
      vendedor_nome: venda.assessor_comercial || '',
      padrinho_id: padrinhoId,
      padrinho_nome: padrinhoNome,
      padrinho_email: padrinhoEmail,
      valor_contrato: venda.valor_total_contrato || venda.valor || 0,
      data_entrada: venda.data || new Date().toISOString().split('T')[0],
      status: 'aguardando_documentacao',
      prioridade: 'media',
      etapas: etapasImplantacao,
      historico: [{
        status_anterior: '',
        status_novo: 'aguardando_documentacao',
        observacao: observacaoHistorico,
        atualizado_por: venda.assessor_comercial || 'Sistema',
        data: new Date().toISOString(),
      }],
    });

    // Notificação automática de implantação removida por solicitação:
    // o envio automático de e-mail/Jarvis foi desativado; permanecem apenas
    // movimentações de leads, contratos e vendas para os envolvidos.

    return Response.json({ success: true, implantacao_id: implantacao.id });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});