import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { proximoDaRoleta } from '../../shared/roletaDistribuicao.ts';
import { estaDeFerias } from '../../shared/ferias.ts';
import { adicionarConversaNaFilaHoje } from '../../shared/filaContatoSync.ts';

// Handler público do formulário de indicação de parceiros.
// - action 'buscar': retorna o parceiro vinculado ao token (para exibir o nome no form)
// - action 'salvar': cria um LeadIndicacao com os dados preenchidos pelo parceiro
export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req); // bloqueio-perfil-consulta
    if ((await base44.auth.me().catch(() => null))?.role === 'consulta') return Response.json({ error: 'Acesso não permitido para este perfil.' }, { status: 403 });
    const body = await req.json();
    const { action, token } = body;

    if (!token) return Response.json({ error: 'Token obrigatório' }, { status: 400 });

    const parceiros = await base44.asServiceRole.entities.Parceiro.filter({ link_token: token, ativo: true });
    if (parceiros.length === 0) return Response.json({ error: 'Link inválido ou expirado' }, { status: 404 });
    const parceiro = parceiros[0];

    if (action === 'buscar') {
      return Response.json({
        parceiro: {
          nome: parceiro.nome,
          tipo: parceiro.tipo,
          email: parceiro.email,
        },
      });
    }

    if (action === 'salvar') {
      const dados = body.dados || {};
      // Sanitiza campos numéricos: strings vazias vindas do form viram null
      const numFields = ['valor_estimado', 'pf_renda', 'pj_faturamento'];
      for (const f of numFields) {
        if (dados[f] === '' || dados[f] === undefined) dados[f] = null;
      }
      // Validação mínima
      if (!dados.tipo || !dados.produto) {
        return Response.json({ error: 'Tipo e produto são obrigatórios' }, { status: 400 });
      }
      if (dados.tipo === 'PF' && !dados.pf_nome?.trim()) {
        return Response.json({ error: 'Nome do titular é obrigatório (PF)' }, { status: 400 });
      }
      if (dados.tipo === 'PJ' && !dados.pj_razao_social?.trim()) {
        return Response.json({ error: 'Razão Social é obrigatória (PJ)' }, { status: 400 });
      }

      const lead = await base44.asServiceRole.entities.LeadIndicacao.create({
        parceiro_id: parceiro.id,
        parceiro_nome: parceiro.nome,
        parceiro_email: parceiro.email,
        parceiro_percentual: parceiro.percentual_comissao ?? 0,
        link_token: token,
        link_preenchido_em: new Date().toISOString(),
        status: 'novo',
        ...dados,
      });

      // ── Cria também um card na Central de Leads (ConversaWhatsapp + Lead) com distribuição round-robin ──
      let conversa_id = null;
      let vendedor_atribuido = null;
      const telefoneRaw = dados.tipo === 'PF' ? (dados.pf_whatsapp || dados.pf_telefone) : (dados.pj_whatsapp || dados.pj_telefone);
      const telefone = telefoneRaw ? String(telefoneRaw).replace(/\D/g, '') : '';

      if (telefone) {
        try {
          const nomeLead = dados.tipo === 'PF' ? dados.pf_nome : dados.pj_razao_social;
          const docLead = dados.tipo === 'PF' ? dados.pf_cpf : dados.pj_cnpj;
          const emailLead = dados.tipo === 'PF' ? dados.pf_email : dados.pj_email;
          const valorTxt = dados.valor_estimado ? `Valor est.: R$ ${Number(dados.valor_estimado).toLocaleString('pt-BR')}` : '';
          const resumoTxt = dados.observacoes ? `Resumo de Vendas: ${dados.observacoes}` : '';
          const obsLead = ['Indicação de ' + parceiro.nome, valorTxt, resumoTxt].filter(Boolean).join(' · ');

          const todosVendedores = await base44.asServiceRole.entities.Vendedor.filter({ ativo: true }, 'nome');
          const vendedores = todosVendedores
            .filter(v => v.recebe_leads_indicacao !== false)
            .filter(v => !estaDeFerias(v));

          if (vendedores.length > 0) {
            const agora = new Date();
            const statusGerentes = await base44.asServiceRole.entities.StatusGerente.list();
            const statusMap: any = {};
            for (const s of statusGerentes) statusMap[s.vendedor_id] = s;
            const disponiveis = vendedores.filter(v => {
              const st = statusMap[v.id];
              if (!st) return true;
              if (!st.disponivel) {
                if (st.bloqueado_ate && new Date(st.bloqueado_ate) < agora) return true;
                return false;
              }
              return true;
            });
            const pool = disponiveis.length > 0 ? disponiveis : vendedores;

            const vendedor = await proximoDaRoleta(base44, pool);
            vendedor_atribuido = vendedor?.nome || null;

            const leadCentral = await base44.asServiceRole.entities.Lead.create({
              nome: nomeLead,
              telefone,
              email: emailLead || '',
              cpf_cnpj: docLead || '',
              vendedor_id: vendedor.id,
              vendedor_nome: vendedor.nome,
              status: 'novo',
              origem: `Indicação · ${parceiro.nome}`,
              observacao: obsLead,
              produto_interesse: dados.produto || '',
            });

            const conversa = await base44.asServiceRole.entities.ConversaWhatsapp.create({
              lead_id: leadCentral.id,
              lead_nome: nomeLead,
              telefone,
              vendedor_id: vendedor.id,
              vendedor_nome: vendedor.nome,
              status: 'ativa',
              origem: `Indicação · ${parceiro.nome}`,
              produto_interesse: dados.produto || '',
              observacao_ia: obsLead,
              mensagens: [{
                de: 'Sistema',
                texto: `Lead indicado por ${parceiro.nome} (parceiro). Produto: ${dados.produto || '—'}${dados.valor_estimado ? ' · Valor est.: R$ ' + Number(dados.valor_estimado).toLocaleString('pt-BR') : ''}${dados.observacoes ? ' · Resumo de Vendas: ' + dados.observacoes : ''}.`,
                timestamp: agora.toISOString(),
                tipo: 'sistema',
              }],
              nao_lidas: 0,
              ultima_mensagem_em: agora.toISOString(),
              primeira_mensagem_lead_em: agora.toISOString(),
              migracoes: [],
              alerta_sem_resposta: false,
            });
            conversa_id = conversa.id;
            // Já inclui na FilaContato de hoje para o lead aparecer na esteira imediatamente
            try {
              await adicionarConversaNaFilaHoje(base44, conversa, lead);
            } catch (e) {
              console.log('Falha ao adicionar na FilaContato:', e?.message || e);
            }
          }
        } catch (e) {
          console.log('Falha ao criar card na Central de Leads:', e.message);
        }
      }

      return Response.json({ success: true, lead_id: lead.id, conversa_id, vendedor_atribuido });
    }

    return Response.json({ error: 'Ação inválida' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}