// Pré-preenchimento dos formulários públicos (offshore, conta internacional,
// canal bancário/ROF/Dolarize e estudo de viabilidade) com os dados que o
// escritório já tem no cadastro do cliente e no contrato vinculado.

const vazio = (v: any) => v === null || v === undefined || String(v).trim() === '';

export const soDigitos = (v: any) => String(v ?? '').replace(/\D/g, '');

// Completa apenas os campos vazios do alvo (o que o cliente já digitou é preservado).
export function completar<T extends Record<string, any>>(alvo: T, fonte: Record<string, any>): T {
  const out: any = { ...alvo };
  for (const [k, v] of Object.entries(fonte)) {
    if (vazio(out[k]) && !vazio(v)) out[k] = v;
  }
  return out;
}

const formatarDocumento = (v: any) => {
  const d = soDigitos(v);
  if (d.length === 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  if (d.length === 14) return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  return d;
};

const enderecoCompleto = (c: any) =>
  [c?.endereco, c?.bairro, [c?.cidade, c?.estado].filter(Boolean).join('/')].filter(Boolean).join(' — ');

export type CadastroCliente = {
  nome?: string; documento?: string; rg?: string; nascimento?: string;
  nacionalidade?: string; estado_civil?: string; profissao?: string;
  email?: string; telefone?: string; cep?: string; endereco?: string;
  bairro?: string; cidade?: string; estado?: string;
  responsavel_legal?: string; cpf_responsavel?: string;
};

// Localiza o cliente/contrato e devolve os dados cadastrais disponíveis.
export async function cadastroDoCliente(base44: any, ref: {
  contrato_id?: string; cliente_id?: string; email?: string; documento?: string; nome?: string;
} = {}): Promise<CadastroCliente | null> {
  const ent = base44.asServiceRole.entities;
  let contrato: any = null;
  let cliente: any = null;

  if (ref.contrato_id) {
    try { contrato = await ent.Contrato.get(ref.contrato_id); } catch (_) { /* contrato pode não existir mais */ }
  }

  const doc = soDigitos(ref.documento || contrato?.cpf_cnpj);
  const email = String(ref.email || contrato?.email || '').trim().toLowerCase();

  if (ref.cliente_id) {
    try { cliente = await ent.Cliente.get(ref.cliente_id); } catch (_) { /* segue para as buscas */ }
  }
  if (!cliente && contrato?.cliente_id) {
    try { cliente = await ent.Cliente.get(contrato.cliente_id); } catch (_) { /* segue */ }
  }
  if (!cliente && doc) {
    for (const alvo of [doc, formatarDocumento(doc)]) {
      try {
        const lista = await ent.Cliente.filter({ cpf_cnpj: alvo });
        if (lista?.length) { cliente = lista[0]; break; }
      } catch (_) { /* segue */ }
    }
  }
  if (!cliente && email) {
    try {
      const lista = await ent.Cliente.filter({ email });
      if (lista?.length) cliente = lista[0];
    } catch (_) { /* segue */ }
  }
  if (!cliente && ref.nome) {
    try {
      const lista = await ent.Cliente.filter({ nome: ref.nome });
      if (lista?.length) cliente = lista[0];
    } catch (_) { /* segue */ }
  }
  if (!contrato && cliente?.id) {
    try {
      const lista = await ent.Contrato.filter({ cliente_id: cliente.id }, '-created_date', 1);
      if (lista?.length) contrato = lista[0];
    } catch (_) { /* segue */ }
  }

  if (!contrato && !cliente) return null;

  const juntar = (campoContrato: string, campoCliente: string) =>
    contrato?.[campoContrato] || cliente?.[campoCliente] || '';

  return {
    nome: juntar('nome', 'nome'),
    documento: juntar('cpf_cnpj', 'cpf_cnpj'),
    rg: contrato?.rg || '',
    nascimento: juntar('nascimento', 'nascimento'),
    nacionalidade: juntar('nacionalidade', 'nacionalidade'),
    estado_civil: juntar('estado_civil', 'estado_civil'),
    profissao: juntar('profissao', 'profissao'),
    email: juntar('email', 'email'),
    telefone: juntar('telefone', 'telefone'),
    cep: juntar('cep', 'cep'),
    endereco: juntar('endereco', 'endereco'),
    bairro: juntar('bairro', 'bairro'),
    cidade: juntar('cidade', 'cidade'),
    estado: juntar('estado', 'estado'),
    responsavel_legal: juntar('responsavel_legal', 'responsavel_legal'),
    cpf_responsavel: juntar('cpf_responsavel', 'cpf_responsavel'),
  };
}

// ── Canal bancário / ROF / Dolarize ──
export async function preencherRncCanal(base44: any, rnc: any) {
  const isPJ = rnc.tipo_canal === 'PJ';
  const c = await cadastroDoCliente(base44, {
    contrato_id: rnc.contrato_id,
    email: rnc.email,
    documento: rnc.cpf_cnpj,
    nome: rnc.cliente_nome || rnc.nome,
  });
  if (!c) return rnc;

  const preenchido = completar(rnc, {
    nome: c.nome || rnc.cliente_nome,
    cpf_cnpj: c.documento,
    rg_ie: isPJ ? undefined : c.rg,
    nascimento_fundacao: isPJ ? undefined : c.nascimento,
    nacionalidade: c.nacionalidade,
    profissao_natureza: c.profissao,
    estado_civil: isPJ ? undefined : c.estado_civil,
    email: c.email,
    telefone: c.telefone,
    cep: c.cep,
    endereco: c.endereco,
    bairro: c.bairro,
    cidade: c.cidade,
    estado: c.estado,
  });

  const socios = (rnc.socios || []).length > 0
    ? rnc.socios
    : (isPJ && c.responsavel_legal
      ? [{ nome: c.responsavel_legal, cpf: c.cpf_responsavel || '' }]
      : []);

  return { ...preenchido, socios };
}

// ── Conta internacional ──
export async function preencherContaInternacional(base44: any, rnc: any) {
  const isPJ = rnc.tipo_conta === 'PJ';
  const c = await cadastroDoCliente(base44, {
    contrato_id: rnc.contrato_id,
    email: rnc.secao1_email || rnc.secao3_email,
    documento: isPJ ? rnc.secao1_pj_cnpj : rnc.secao3_cpf,
    nome: rnc.cliente_nome,
  });
  if (!c) return rnc;

  const endereco = enderecoCompleto(c);
  const fonte = isPJ
    ? {
      secao1_pj_razao_social: c.nome || rnc.cliente_nome,
      secao1_pj_cnpj: c.documento,
      secao1_email: c.email,
      secao1_celular: c.telefone,
      secao1_endereco_correspondencia: endereco,
    }
    : {
      secao3_nome: c.nome || rnc.cliente_nome,
      secao3_cpf: c.documento,
      secao3_nascimento: c.nascimento,
      secao3_nacionalidade: c.nacionalidade,
      secao3_email: c.email,
      secao3_telefone: c.telefone,
      secao1_email: c.email,
      secao1_celular: c.telefone,
      secao1_endereco_correspondencia: endereco,
    };

  return completar(rnc, fonte);
}

// ── Offshore (LLC) ──
export async function preencherOffshore(base44: any, rnc: any) {
  const c = await cadastroDoCliente(base44, {
    contrato_id: rnc.contrato_id,
    email: rnc.contratante_email,
    documento: rnc.contratante_cpf,
    nome: rnc.cliente_nome || rnc.contratante_nome,
  });
  if (!c) return rnc;

  return completar(rnc, {
    contratante_nome: c.nome || rnc.cliente_nome,
    contratante_cpf: c.documento,
    contratante_rg: c.rg,
    contratante_nascimento: c.nascimento,
    contratante_nacionalidade: c.nacionalidade,
    contratante_estado_civil: c.estado_civil,
    contratante_profissao: c.profissao,
    contratante_email: c.email,
    contratante_telefone: c.telefone,
    contratante_cep: c.cep,
    contratante_endereco: c.endereco,
    contratante_bairro: c.bairro,
    contratante_cidade: c.cidade,
    contratante_estado: c.estado,
  });
}

// ── Estudo de viabilidade ──
export async function preencherEstudo(base44: any, estudo: any) {
  const isPJ = estudo.tipo_cliente === 'PJ';
  const c = await cadastroDoCliente(base44, {
    cliente_id: estudo.cliente_id,
    email: estudo.cliente_email,
    documento: estudo.cliente_documento,
    nome: estudo.cliente_nome,
  });
  if (!c) return estudo;

  const respostas = estudo.respostas || {};
  const fonte = isPJ
    ? {
      razao_social: c.nome || estudo.cliente_nome,
      cnpj: c.documento || estudo.cliente_documento,
      email: c.email || estudo.cliente_email,
      telefone: c.telefone || estudo.cliente_telefone,
      endereco: c.endereco,
      cidade: c.cidade,
      uf: c.estado,
      resp_nome: c.responsavel_legal,
      resp_cpf: c.cpf_responsavel,
    }
    : {
      nome: c.nome || estudo.cliente_nome,
      cpf: c.documento || estudo.cliente_documento,
      data_nascimento: c.nascimento,
      profissao: c.profissao,
      nacionalidade: c.nacionalidade,
      estado_civil: c.estado_civil,
      email: c.email || estudo.cliente_email,
      telefone: c.telefone || estudo.cliente_telefone,
      endereco: c.endereco,
      cidade: c.cidade,
      uf: c.estado,
    };

  return { ...estudo, respostas: completar(respostas, fonte) };
}