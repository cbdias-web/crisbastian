import { base44 } from '@/api/base44Client';

// Consulta os dados da empresa na Receita Federal (via função backend).
export async function consultarCnpj(cnpj) {
  const digitos = String(cnpj || '').replace(/\D/g, '');
  if (digitos.length !== 14) return null;
  const res = await base44.functions.invoke('consultarCnpj', { cnpj: digitos });
  const dados = res?.data;
  if (!dados || dados.error) throw new Error(dados?.error || 'Não foi possível consultar o CNPJ.');
  return dados;
}