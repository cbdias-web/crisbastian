import { base44 } from '@/api/base44Client';

// Ponte entre o cotador de câmbio e a base de clientes do portal (entidade Cliente).
// O cotador foi escrito com campos em inglês (name, doc, type...); aqui eles são traduzidos para os
// campos do portal (nome, cpf_cnpj, tipo_pessoa...). Assim o câmbio usa a mesma carteira do portal.
const digitos = (v) => String(v || '').replace(/\D/g, '');

const paraCambio = (c) => (c ? {
  ...c,
  name: c.nome || '',
  doc: c.cpf_cnpj || '',
  type: c.tipo_pessoa || (digitos(c.cpf_cnpj).length > 11 ? 'PJ' : 'PF'),
  email: c.email || '',
  phone: c.telefone || '',
  notes: c.observacao || '',
  manager_email: '',
} : c);

const paraPortal = (d = {}) => {
  const out = {};
  if (d.name !== undefined) out.nome = String(d.name || '').trim();
  if (d.doc !== undefined) out.cpf_cnpj = d.doc || '';
  if (d.type !== undefined) out.tipo_pessoa = d.type;
  if (d.email !== undefined) out.email = d.email || '';
  if (d.phone !== undefined) out.telefone = d.phone || '';
  if (d.notes !== undefined) out.observacao = d.notes || '';
  return out;
};

const lista = (r) => (Array.isArray(r) ? r : r?.items || []);

export const ClienteCambio = {
  // Busca no servidor por nome ou CPF/CNPJ (a base tem milhares de clientes; nada de carregar tudo).
  async buscar(termo, limite = 8) {
    const t = String(termo || '').trim();
    if (t.length < 2) return [];
    const d = digitos(t);
    const ors = [{ nome: { $regex: t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } }];
    if (d.length >= 3) ors.push({ cpf_cnpj: { $regex: d } });
    const r = await base44.entities.Cliente.filter({ $or: ors }, '-updated_date', limite).catch(() => []);
    return lista(r).map(paraCambio);
  },
  async list(opts) {
    const limite = typeof opts === 'object' ? opts?.limit || 50 : 50;
    const r = await base44.entities.Cliente.list('-updated_date', limite);
    return lista(r).map(paraCambio);
  },
  async get(id) { return paraCambio(await base44.entities.Cliente.get(id)); },
  async create(dados) {
    const user = await base44.auth.me().catch(() => null);
    const novo = await base44.entities.Cliente.create({
      ...paraPortal(dados),
      origem: 'Câmbio',
      ...(user?.email ? { responsavel_origem: user.full_name || user.email } : {}),
    });
    return paraCambio(novo);
  },
  async update(id, dados) { return paraCambio(await base44.entities.Cliente.update(id, paraPortal(dados))); },
};
