import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Lê um documento do cliente (RG/CNH, CPF, contrato social, cartão CNPJ, comprovante de endereço)
// e devolve os campos do cadastro do cliente (Cliente) já preenchidos.
// O arquivo em si é guardado no cadastro do cliente (Cliente.documentos) pelo frontend.

const S = (description: string) => ({ type: 'string', description });

const SCHEMA = {
  type: 'object',
  properties: {
    tipo_documento: {
      type: 'string',
      enum: ['RG', 'CPF', 'CONTRATO_SOCIAL', 'CARTAO_CNPJ', 'COMPROVANTE_ENDERECO', 'OUTRO'],
      description: 'O que este documento é',
    },
    tipo_pessoa: { type: 'string', enum: ['PF', 'PJ'], description: 'PF se o documento é de pessoa física, PJ se é de empresa' },
    nome: S('Nome completo (PF) ou razão social (PJ) do CLIENTE titular do documento'),
    cpf_cnpj: S('CPF ou CNPJ do titular, com pontuação'),
    responsavel_legal: S('Nome do sócio administrador / responsável legal (somente PJ)'),
    cpf_responsavel: S('CPF do responsável legal (somente PJ)'),
    rg: S('Número do RG ou documento de identidade (PF)'),
    nascimento: S('Data de nascimento AAAA-MM-DD (PF)'),
    nacionalidade: S('Nacionalidade, ex.: brasileiro / brasileira'),
    profissao: S('Profissão (PF) ou ramo de atividade / CNAE principal (PJ)'),
    estado_civil: { type: 'string', enum: ['', 'Solteiro(a)', 'Casado(a)', 'Divorciado(a)', 'Viúvo(a)', 'União Estável'] },
    email: S('E-mail do titular'),
    telefone: S('Telefone / WhatsApp do titular'),
    cep: S('CEP do endereço'),
    endereco: S('Logradouro, número e complemento'),
    bairro: S('Bairro'),
    cidade: S('Cidade'),
    estado: S('UF com 2 letras'),
    resumo: S('Uma linha: o que é este documento e o que ele comprova'),
  },
  required: ['tipo_documento'],
};

const PROMPT = `Você vai ler UM documento do cliente (identificação, constituição da empresa ou comprovante de endereço) para preencher o cadastro do cliente no portal Villela Exchange.

Regras obrigatórias:
- Extraia apenas os dados do TITULAR do documento (o cliente). NUNCA use dados da Villela Exchange, Grupo Villela, cartório ou do órgão emissor.
- Deixe "" em todo campo que NÃO estiver escrito no documento. Nunca invente, deduza nem complete por suposição.
- Datas sempre AAAA-MM-DD. Preserve a pontuação original de CPF/CNPJ, CEP e telefones.
- tipo_documento: RG ou CPF para documento de pessoa física; CONTRATO_SOCIAL para contrato/estatuto/requerimento de empresário; CARTAO_CNPJ para o cartão de inscrição de CNPJ; COMPROVANTE_ENDERECO para conta de consumo/contrato de locação; OUTRO quando não se encaixar.
- Em CONTRATO_SOCIAL, preencha nome (razão social), cpf_cnpj, responsavel_legal (sócio administrador) e, se aparecer, cpf_responsavel, endereco, cidade, estado e o ramo de atividade em profissao.
- Em CARTAO_CNPJ, a razão social vai em nome, o CNPJ em cpf_cnpj e o sócio-administrador (quando aparecer no quadro societário) em responsavel_legal.
- Em COMPROVANTE_ENDERECO, preencha o endereço completo; o nome pode vir vazio se não estiver legível.
- Se o documento for de EMPRESA (PJ), identifique o REPRESENTANTE LEGAL — sócio administrador, administrador ou quem assina pela empresa: o nome vai em responsavel_legal e o CPF dele em cpf_responsavel. O nome da EMPRESA vai sempre em nome; NUNCA coloque o nome do sócio em nome.
- tipo_pessoa: PJ quando o documento for de empresa (CNPJ, contrato social, cartão CNPJ), PF quando for de pessoa física (RG, CPF, CNH).`;

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req); // bloqueio-perfil-consulta
    const user = await base44.auth.me().catch((e: any) => (e?.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Não autenticado' }, { status: 401 });
    if (user.role === 'consulta') return Response.json({ error: 'Acesso não permitido para este perfil.' }, { status: 403 });

    const { file_uri, tipo_pessoa } = await req.json().catch(() => ({}));
    if (!file_uri) return Response.json({ error: 'file_uri é obrigatório' }, { status: 400 });

    let fileUrl = file_uri;
    if (!/^https?:\/\//i.test(file_uri)) {
      const signed = await base44.integrations.Core.CreateFileSignedUrl({ file_uri, expires_in: 600 });
      fileUrl = signed?.signed_url || signed?.data?.signed_url || '';
    }
    if (!fileUrl) return Response.json({ error: 'Não foi possível abrir o arquivo enviado.' }, { status: 400 });

    const out: any = await base44.integrations.Core.InvokeLLM({
      prompt: tipo_pessoa ? `${PROMPT}\n\nO cadastro em questão é de ${tipo_pessoa === 'PJ' ? 'pessoa jurídica' : 'pessoa física'}.` : PROMPT,
      file_urls: [fileUrl],
      response_json_schema: SCHEMA,
    });

    const txt = (v: any) => String(v ?? '').trim();
    const dados: Record<string, string> = {};
    for (const k of ['nome', 'cpf_cnpj', 'responsavel_legal', 'cpf_responsavel', 'nacionalidade', 'profissao', 'email', 'telefone', 'cep', 'endereco', 'bairro', 'cidade']) {
      const v = txt(out?.[k]);
      if (v) dados[k] = v;
    }
    const uf = txt(out?.estado).toUpperCase();
    if (/^[A-Z]{2}$/.test(uf)) dados.estado = uf;
    const nasc = txt(out?.nascimento);
    if (/^\d{4}-\d{2}-\d{2}$/.test(nasc)) dados.nascimento = nasc;
    const civil = txt(out?.estado_civil);
    if (civil) dados.estado_civil = civil;

    const tipo_documento = ['RG', 'CPF', 'CONTRATO_SOCIAL', 'CARTAO_CNPJ', 'COMPROVANTE_ENDERECO'].includes(out?.tipo_documento)
      ? out.tipo_documento
      : 'OUTRO';

    // PF/PJ só é conclusivo nos documentos que identificam o próprio titular
    // (comprovante de endereço não define se o cadastro é pessoa física ou jurídica).
    const identificaTitular = ['RG', 'CPF', 'CONTRATO_SOCIAL', 'CARTAO_CNPJ'].includes(tipo_documento);
    const tp = out?.tipo_pessoa === 'PJ' ? 'PJ' : out?.tipo_pessoa === 'PF' ? 'PF' : '';
    if (tp && identificaTitular) dados.tipo_pessoa = tp;

    return Response.json({ dados, tipo_documento, tipo_pessoa: tp, resumo: txt(out?.resumo) });
  } catch (error) {
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
}