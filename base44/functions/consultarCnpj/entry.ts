// Consulta pública de CNPJ (Receita Federal via BrasilAPI) usada pelos
// formulários enviados aos clientes para preencher os dados da empresa.
export default async function (req: Request): Promise<Response> {
  try {
    const body = await req.json().catch(() => ({}));
    const cnpj = String((body as any)?.cnpj || '').replace(/\D/g, '');
    if (cnpj.length !== 14) return Response.json({ error: 'Informe um CNPJ com 14 dígitos.' }, { status: 400 });

    const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(12000),
    });

    if (!res.ok) {
      const mensagem = res.status === 404
        ? 'CNPJ não encontrado na base da Receita Federal.'
        : 'Não foi possível consultar o CNPJ agora. Preencha os dados manualmente.';
      return Response.json({ error: mensagem }, { status: res.status === 404 ? 404 : 502 });
    }

    const d: any = await res.json();
    const endereco = [
      d.descricao_tipo_de_logradouro, d.logradouro, d.numero, d.complemento,
    ].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();

    return Response.json({
      cnpj,
      razao_social: d.razao_social || '',
      nome_fantasia: d.nome_fantasia || '',
      natureza_juridica: d.natureza_juridica || '',
      cnae: d.cnae_fiscal_descricao || '',
      data_abertura: d.data_inicio_atividade || '',
      situacao: d.descricao_situacao_cadastral || '',
      email: d.email || '',
      telefone: [d.ddd_telefone_1, d.ddd_telefone_2].filter(Boolean).join(' / '),
      cep: String(d.cep || '').replace(/\D/g, ''),
      endereco,
      bairro: d.bairro || '',
      cidade: d.municipio || '',
      uf: d.uf || '',
      socios: (d.qsa || []).map((s: any) => ({
        nome: s.nome_socio || '',
        qualificacao: s.qualificacao_socio || '',
      })),
    });
  } catch (error) {
    return Response.json({ error: 'Não foi possível consultar o CNPJ agora. Preencha os dados manualmente.' }, { status: 500 });
  }
}