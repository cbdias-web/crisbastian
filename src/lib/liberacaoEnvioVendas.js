import { base44 } from '@/api/base44Client';

export const MOTIVO_PADRAO_LIBERACAO = 'Pagamento negociado para depois da implantação';

// Liberação ativa do contrato (envio para Vendas sem pagamento concluído)
export async function buscarLiberacaoAtiva(contratoId) {
  if (!contratoId) return null;
  const lista = await base44.entities.LiberacaoEnvioVendas.filter({ contrato_id: contratoId, ativo: true });
  return lista[0] || null;
}

export async function liberarEnvioSemPagamento({ contrato, motivo }) {
  const user = await base44.auth.me().catch(() => null);
  const existente = await buscarLiberacaoAtiva(contrato.id);
  const dados = {
    contrato_id: contrato.id,
    contrato_nome: contrato.nome || '',
    contrato_tipo: contrato.tipo || '',
    valor_total: Number(contrato.valor_total) || 0,
    motivo: (motivo || '').trim() || MOTIVO_PADRAO_LIBERACAO,
    ativo: true,
    liberado_por_nome: user?.nome_tratamento || user?.full_name || '',
    liberado_por_email: user?.email || '',
    liberado_em: new Date().toISOString(),
  };
  if (existente) return base44.entities.LiberacaoEnvioVendas.update(existente.id, dados);
  return base44.entities.LiberacaoEnvioVendas.create(dados);
}

export async function revogarLiberacao(liberacao) {
  const user = await base44.auth.me().catch(() => null);
  return base44.entities.LiberacaoEnvioVendas.update(liberacao.id, {
    ativo: false,
    revogado_por: user?.email || '',
    revogado_em: new Date().toISOString(),
  });
}