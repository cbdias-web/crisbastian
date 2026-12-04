import { listAll } from './listAll.ts';

// Cálculo da retrospectiva "Sua Jornada" de um gerente/vendedor (usado por retrospectivaJornada).
const TZ_OFFSET_H = -3; // America/Sao_Paulo
const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const PAGINAS: Record<string, string> = {
  Dashboard: 'Dashboard', Inicio: 'Início', Vendas: 'Gestão de Vendas', Leads: 'Leads', CentralLeads: 'Central de Leads',
  FilaContato: 'Fila de Contatos', PainelProspeccao: 'Painel de Prospecção', Clientes: 'Clientes', MeusClientes: 'Meus Clientes',
  Pipeline: 'Pipeline', Contratos: 'Contratos', Comissoes: 'Comissões', Metas: 'Metas', Desempenho: 'Desempenho',
  Treinamento: 'Treinamentos', EstudoViabilidade: 'Estudos de Viabilidade', AnaliseTecnica: 'Análise Técnica',
  Precificacao: 'Precificação', MarketNews: 'Market News', ChatPage: 'Chat', Produtos: 'Produtos', Implantacoes: 'Implantações',
  Espelhamentos: 'Espelhamentos', Comunicados: 'Comunicados', Suporte: 'Suporte', Manual: 'Manual',
};

const titulo = (s: any) => String(s || '').toLowerCase().replace(/(^|\s)(\S)/g, (_m, a, b) => a + b.toUpperCase()).replace(/\b(Da|De|Do|Das|Dos|E)\b/g, (m) => m.toLowerCase()).replace(/\b(Ltda|Sa|S\/a|Me|Epp|Eireli|Mei|Slu)\b/g, (m) => m.toUpperCase());
const num = (v: any) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const noAno = (d: any, ano: number) => typeof d === 'string' && d.slice(0, 4) === String(ano);
const localDate = (iso: string) => new Date(new Date(iso).getTime() + TZ_OFFSET_H * 3600_000);
function moda<T>(xs: T[]): [T | null, number] {
  const m = new Map<T, number>();
  for (const x of xs) if (x !== null && x !== undefined && x !== '') m.set(x, (m.get(x) || 0) + 1);
  let best: T | null = null, n = 0;
  for (const [k, c] of m) if (c > n) { best = k; n = c; }
  return [best, n];
}
function somaPor<T>(xs: T[], chave: (x: T) => any, valor: (x: T) => number) {
  const m = new Map<any, number>();
  for (const x of xs) { const k = chave(x); if (k) m.set(k, (m.get(k) || 0) + valor(x)); }
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}
const ehDoVendedor = (venda: any, vid: string) =>
  venda.vendedor_id === vid || (Array.isArray(venda.vendedores_ids) && venda.vendedores_ids.some((x: any) => (x?.id || x) === vid));

// Muda quando o formato dos dados muda: invalida o que estiver guardado em JornadaAnual
export const VERSAO_JORNADA = 2;

// Dados compartilhados por todos os gerentes (carregados uma vez por execução)
export async function carregarComuns(sr: any, ano: number) {
  const ini = `${ano}-01-01`, fim = `${ano}-12-31T23:59:59`;
  const [vendedores, vendasAno, vendasAnterior, estudos, propostas, cotacoes, usuarios] = await Promise.all([
    sr.Vendedor.list('nome', 1000),
    listAll(sr.Venda, { data: { $gte: ini, $lte: fim } }, 'data').catch(() => []),
    listAll(sr.Venda, { data: { $gte: `${ano - 1}-01-01`, $lte: `${ano - 1}-12-31T23:59:59` } }, 'data').catch(() => []),
    listAll(sr.EstudoViabilidade, { created_date: { $gte: ini, $lte: fim } }, 'created_date').catch(() => []),
    listAll(sr.PropostaTecnica, { created_date: { $gte: ini, $lte: fim } }, 'created_date').catch(() => []),
    listAll(sr.CotacaoCambio, { created_date: { $gte: ini, $lte: fim } }, 'created_date').catch(() => []),
    sr.User.list('-created_date', 2000).catch(() => []),
  ]);
  return { vendedores, vendasAno, vendasAnterior, estudos, propostas, cotacoes, usuarios };
}

export function usuarioDoVendedor(comuns: any, v: any) {
  const emails = [v.email, ...(v.emails_alternativos || [])].filter(Boolean).map((e: string) => e.toLowerCase());
  return comuns.usuarios.find((u: any) => emails.includes(String(u.email || '').toLowerCase())) || null;
}

export async function calcularJornada(sr: any, comuns: any, v: any, user: any, ano: number) {
  const ini = `${ano}-01-01`, fim = `${ano}-12-31T23:59:59`;
  const { vendedores, vendasAno, vendasAnterior = [], estudos, propostas, cotacoes } = comuns;
    const emailsUser = [user?.email, v.email, ...(v.emails_alternativos || [])].filter(Boolean).map((e: string) => e.toLowerCase());
    const idsPessoa = [v.id, user?.id, ...emailsUser].filter(Boolean);

    const [sessoes, navs, contatos, interacoes, leadsConv, comissoes, comissoesEsp, metas, aulas, contatosAnterior] = await Promise.all([
      user ? listAll(sr.SessaoUsuario, { user_id: user.id, inicio: { $gte: ini, $lte: fim } }, 'inicio').catch(() => []) : [],
      user ? listAll(sr.NavegacaoUsuario, { user_id: user.id, acessado_em: { $gte: ini, $lte: fim } }, 'acessado_em').catch(() => []) : [],
      listAll(sr.RegistroContato, { vendedor_id: v.id, data_dia: { $gte: ini, $lte: fim } }, 'data_dia').catch(() => []),
      listAll(sr.InteracaoCliente, { vendedor_id: v.id, data_interacao: { $gte: ini, $lte: fim } }, 'data_interacao').catch(() => []),
      listAll(sr.Lead, { vendedor_id: v.id, convertido: true }, '-created_date').catch(() => []),
      listAll(sr.Comissao, { vendedor_id: v.id }, '-created_date').catch(() => []),
      listAll(sr.ComissaoEspelhamento, { vendedor_id: v.id }, '-created_date').catch(() => []),
      listAll(sr.Meta, { vendedor_id: v.id }, 'mes').catch(() => []),
      user ? listAll(sr.TreinamentoProgresso, { user_id: user.id }, 'concluido_em').catch(() => []) : [],
      listAll(sr.RegistroContato, { vendedor_id: v.id, data_dia: { $gte: `${ano - 1}-01-01`, $lte: `${ano - 1}-12-31` } }, 'data_dia', 500, 20000).catch(() => []),
    ]);

    // ── Presença no portal
    const horas = sessoes.reduce((s: number, x: any) => s + num(x.duracao_min), 0) / 60;
    const diasAtivos = new Set<string>([
      ...sessoes.map((x: any) => x.inicio && localDate(x.inicio).toISOString().slice(0, 10)),
      ...navs.map((x: any) => x.acessado_em && localDate(x.acessado_em).toISOString().slice(0, 10)),
    ].filter(Boolean));
    const horasDoDia = navs.filter((x: any) => x.acessado_em).map((x: any) => localDate(x.acessado_em).getUTCHours());
    const diasSemana = navs.filter((x: any) => x.acessado_em).map((x: any) => localDate(x.acessado_em).getUTCDay());
    const [horaPico] = moda(horasDoDia);
    const [diaPico] = moda(diasSemana);
    const paginasValidas = navs.map((x: any) => x.pagina).filter((p: string) => p && !['Inicio', 'Notificacoes'].includes(p));
    const topPaginas = somaPor(paginasValidas, (p: string) => p, () => 1).slice(0, 3).map(([p, n]) => ({ pagina: PAGINAS[p] || p, acessos: n }));
    const primeiroAcesso = [...diasAtivos].sort()[0] || null;

    // ── Prospecção
    const ligacoes = contatos.filter((c: any) => String(c.canal || '').match(/liga|telefone|call|voz/i)).length;
    const whats = contatos.filter((c: any) => String(c.canal || '').match(/whats/i)).length;
    const temposToque = contatos.map((c: any) => num(c.segundos_ate_primeiro_toque)).filter((s: number) => s > 0);
    const tempoMedioToqueMin = temposToque.length ? Math.round(temposToque.reduce((a, b) => a + b, 0) / temposToque.length / 60) : null;
    const [diaMaisContatos, qtdDiaMaisContatos] = moda(contatos.map((c: any) => c.data_dia));
    const leadsConvertidos = leadsConv.filter((l: any) => noAno(l.convertido_em || l.updated_date, ano)).length;

    // ── Relacionamento
    const [clienteTop, qtdClienteTop] = moda(interacoes.map((i: any) => i.cliente_nome));
    const topClientes = somaPor(interacoes, (i: any) => i.cliente_nome, () => 1).slice(0, 5).map(([nome, qtd]) => ({ nome: titulo(nome), qtd }));
    const clientesUnicos = new Set(interacoes.map((i: any) => i.cliente_nome).filter(Boolean)).size;

    // ── Vendas
    const minhas = vendasAno.filter((x: any) => ehDoVendedor(x, v.id));
    const recebido = minhas.reduce((s: number, x: any) => s + num(x.valor), 0);
    const novas = minhas.filter((x: any) => x.tipo_venda !== 'recorrencia' && !(num(x.numero_parcela) > 1));
    const clientesConquistados = new Set(novas.map((x: any) => String(x.cliente || '').trim().toLowerCase()).filter(Boolean)).size;
    const porMes = somaPor(minhas, (x: any) => String(x.data).slice(0, 7), (x: any) => num(x.valor));
    const melhorMes = porMes[0] ? { mes: MESES[Number(porMes[0][0].slice(5, 7)) - 1], indice: Number(porMes[0][0].slice(5, 7)) - 1, valor: porMes[0][1] } : null;
    const porProduto = somaPor(novas.length ? novas : minhas, (x: any) => x.produto, () => 1);
    const topProdutos = porProduto.slice(0, 5).map(([produto, vendas]) => ({ produto, vendas }));
    const produtosPortal = somaPor(vendasAno, (x: any) => x.produto, () => 1).slice(0, 8).map(([p]) => p);
    const produtoTop = porProduto[0] ? { produto: porProduto[0][0], vendas: porProduto[0][1] } : null;
    const produtosDiferentes = new Set(minhas.map((x: any) => x.produto).filter(Boolean)).size;
    const primeiraVenda = novas[0] ? { data: novas[0].data, cliente: novas[0].cliente, produto: novas[0].produto } : null;
    const serieMensal = Array.from({ length: 12 }, (_, i) => {
      const k = `${ano}-${String(i + 1).padStart(2, '0')}`;
      return minhas.filter((x: any) => String(x.data).startsWith(k)).reduce((s: number, x: any) => s + num(x.valor), 0);
    });

    // Percentil (sem expor colegas): posição entre vendedores ativos com vendas no ano
    const totais = new Map<string, number>();
    for (const x of vendasAno) {
      const ids = new Set<string>([x.vendedor_id, ...((x.vendedores_ids || []).map((y: any) => y?.id || y))].filter(Boolean));
      for (const id of ids) totais.set(id, (totais.get(id) || 0) + num(x.valor));
    }
    const ativos = new Set(vendedores.filter((x: any) => x.ativo !== false).map((x: any) => x.id));
    const ranking = [...totais.entries()].filter(([id, t]) => ativos.has(id) && t > 0).sort((a, b) => b[1] - a[1]);
    const pos = ranking.findIndex(([id]) => id === v.id);
    const topPercent = pos >= 0 && ranking.length >= 3 ? Math.max(1, Math.ceil(((pos + 1) / ranking.length) * 100)) : null;

    // ── Comissões
    const comAno = [...comissoes, ...comissoesEsp].filter((c: any) => noAno(c.data_venda || c.created_date, ano));
    const comissaoTotal = comAno.reduce((s: number, c: any) => s + num(c.valor_comissao), 0);

    // ── Metas
    const metasAno = metas.filter((m: any) => String(m.mes || '').startsWith(String(ano)) && num(m.valor_meta) > 0);
    const mesesBatidos = metasAno.filter((m: any) => {
      const i = Number(String(m.mes).slice(5, 7)) - 1;
      return serieMensal[i] >= num(m.valor_meta);
    }).length;

    // ── Estudos, propostas, câmbio, treinamento
    const meu = (x: any) => emailsUser.includes(String(x.responsavel_email || x.created_by || '').toLowerCase());
    const meusEstudos = estudos.filter(meu);
    const minhasPropostas = propostas.filter(meu);
    const propostasAceitas = minhasPropostas.filter((p: any) => ['aprovada', 'enviada_cliente', 'aceita'].includes(p.status)).length;
    const minhasCot = cotacoes.filter((c: any) => idsPessoa.map(String).map((s) => s.toLowerCase()).includes(String(c.gerente || '').toLowerCase()) || emailsUser.includes(String(c.created_by || '').toLowerCase()));
    const cotLiquidadas = minhasCot.filter((c: any) => c.status === 'liquidada');
    const volumeCambio = cotLiquidadas.reduce((s: number, c: any) => s + num(c.valor_reais), 0);
    const aulasAno = aulas.filter((a: any) => noAno(a.concluido_em || a.created_date, ano)).length;

    // ── Selo do ano: o destaque relativo de cada frente
    const pontos: [string, number][] = [
      ['prospeccao', contatos.length / 1500],
      ['vendas', clientesConquistados / 12],
      ['relacionamento', interacoes.length / 400],
      ['cambio', minhasCot.length / 20],
      ['estrategista', (meusEstudos.length + minhasPropostas.length) / 15],
      ['aprendiz', aulasAno / 20],
      ['presenca', diasAtivos.size / 180],
    ];
    pontos.sort((a, b) => b[1] - a[1]);
    const coruja = horaPico !== null && (horaPico >= 20 || horaPico < 5);
    const madrugador = horaPico !== null && horaPico >= 5 && horaPico < 9;

    // ── Tempo de casa e comparação com o ano anterior
    const datasEntrada = [user?.created_date, v.created_date].filter(Boolean).map((x: string) => String(x).slice(0, 10)).sort();
    const desde = datasEntrada[0] || null;
    const novato = !!desde && Number(desde.slice(0, 4)) >= ano;
    const minhasAnt = vendasAnterior.filter((x: any) => ehDoVendedor(x, v.id));
    const novasAnt = minhasAnt.filter((x: any) => x.tipo_venda !== 'recorrencia' && !(num(x.numero_parcela) > 1));
    const anterior = {
      clientes_conquistados: new Set(novasAnt.map((x: any) => String(x.cliente || '').trim().toLowerCase()).filter(Boolean)).size,
      recebido: minhasAnt.reduce((s: number, x: any) => s + num(x.valor), 0),
      contatos: contatosAnterior.length,
    };
    const temAnterior = !novato && (anterior.clientes_conquistados > 0 || anterior.contatos > 0 || anterior.recebido > 0);
    const diasAtePrimeiraVenda = desde && primeiraVenda ? Math.max(0, Math.round((new Date(primeiraVenda.data + 'T12:00:00').getTime() - new Date(desde + 'T12:00:00').getTime()) / 86400000)) : null;

    return {
      success: true, disponivel: true, ano, versao: VERSAO_JORNADA,
      pessoa: { nome: titulo((user?.nome_tratamento || v.nome || '').split(' ')[0]), nome_completo: titulo(v.nome), time: v.time || '', avatar_url: v.avatar_url || '', desde, novato, dias_ate_primeira_venda: diasAtePrimeiraVenda },
      anterior: temAnterior ? anterior : null,
      presenca: { horas: Math.round(horas), dias_ativos: diasAtivos.size, hora_pico: horaPico, dia_pico: diaPico !== null ? DIAS[diaPico as number] : null, top_paginas: topPaginas, primeiro_acesso: primeiroAcesso, coruja, madrugador },
      prospeccao: { contatos: contatos.length, ligacoes, whatsapp: whats, tempo_medio_primeiro_toque_min: tempoMedioToqueMin, dia_recorde: diaMaisContatos, dia_recorde_qtd: qtdDiaMaisContatos, leads_convertidos: leadsConvertidos },
      relacionamento: { interacoes: interacoes.length, clientes_unicos: clientesUnicos, top_clientes: topClientes, cliente_top: titulo(clienteTop), cliente_top_qtd: qtdClienteTop },
      vendas: { lancamentos: minhas.length, clientes_conquistados: clientesConquistados, recebido, melhor_mes: melhorMes, produto_top: produtoTop, top_produtos: topProdutos, produtos_portal: produtosPortal, produtos_diferentes: produtosDiferentes, primeira_venda: primeiraVenda ? { ...primeiraVenda, cliente: titulo(primeiraVenda.cliente) } : null, serie_mensal: serieMensal, top_percent: topPercent },
      comissoes: { total: comissaoTotal },
      metas: { meses_com_meta: metasAno.length, meses_batidos: mesesBatidos },
      estudos: { estudos: meusEstudos.length, propostas: minhasPropostas.length, propostas_aceitas: propostasAceitas },
      cambio: { cotacoes: minhasCot.length, liquidadas: cotLiquidadas.length, volume: volumeCambio },
      treinamento: { aulas: aulasAno },
      selo: pontos[0][1] > 0 ? pontos[0][0] : 'presenca',
    };
}
