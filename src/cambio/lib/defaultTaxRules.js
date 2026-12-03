// Alíquotas iniciais — todas marcadas como "validar com o time tributário".
const IOF_BASIS = 'Decreto 6.306/2007, art. 15-B (redação do Decreto 12.499/2025)';
const IRRF_BASIS = 'Lei 9.430/1996, art. 23 e IN RFB 1.455/2014';
const CIDE_BASIS = 'Lei 10.168/2000, art. 2º';
const PIS_COFINS_BASIS = 'Lei 10.865/2004, arts. 6º e 8º';
const ISS_BASIS = 'LC 116/2003';
const DIVIDENDOS_BASIS = 'Lei 15.270/2025';

const rule = (operation_id, tax, rate, base, legal_basis, extra = {}) => ({
  operation_id,
  tax,
  rate,
  base,
  condition: 'sempre',
  valid_from: '2025-01-01',
  valid_to: '',
  legal_basis,
  notes: '',
  active: true,
  review_status: 'validar',
  ...extra,
});

export const DEFAULT_TAX_RULES = [
  // IOF-câmbio — Decreto 6.306/2007 (RIOF), art. 15-B e art. 16, na redação do Decreto 12.499/2025 (vigente, dez/2026)
  rule('import_bens', 'IOF', 0, 'valor_reais', 'Decreto 6.306/2007, art. 16, I (isenção)', { review_status: 'validado', notes: 'Pagamento de bens importados é isento de IOF-câmbio.' }),
  rule('export_bens', 'IOF', 0, 'valor_reais', 'Decreto 6.306/2007, art. 15-B, I', { review_status: 'validado', notes: 'Ingresso de receitas de exportação — alíquota zero.' }),
  rule('import_servicos', 'IOF', 3.5, 'valor_reais', 'Decreto 6.306/2007, art. 15-B, XXIV', { review_status: 'validado', notes: 'Pagamento de serviços ao exterior entra em "demais operações de saída" — 3,5%.' }),
  rule('export_servicos', 'IOF', 0, 'valor_reais', 'Decreto 6.306/2007, art. 15-B, I', { review_status: 'validado', notes: 'Ingresso de receitas de exportação de serviços — alíquota zero.' }),
  rule('royalties', 'IOF', 3.5, 'valor_reais', 'Decreto 6.306/2007, art. 15-B, XXIV', { review_status: 'validado', notes: 'Remessa de royalties/licença — demais operações de saída, 3,5%.' }),
  rule('juros', 'IOF', 0, 'valor_reais', 'Decreto 6.306/2007, art. 15-B, XI', { review_status: 'validado', notes: 'Saída de recursos de empréstimos e financiamentos externos (inclui juros) — alíquota zero.' }),
  rule('dividendos', 'IOF', 0, 'valor_reais', 'Decreto 6.306/2007, art. 15-B, XIII', { review_status: 'validado', notes: 'Remessa de dividendos e JCP a investidor estrangeiro — alíquota zero.' }),
  rule('remessa_pf_propria', 'IOF', 3.5, 'valor_reais', 'Decreto 6.306/2007, art. 15-B, XXI', { review_status: 'validado', notes: 'Disponibilidade própria no exterior — 3,5%. Se a finalidade for investimento, a alíquota é 1,1% (inciso XXI-A): use "Investimento brasileiro no exterior".' }),
  rule('remessa_pf_terceiros', 'IOF', 3.5, 'valor_reais', 'Decreto 6.306/2007, art. 15-B, XXI e XXIV', { review_status: 'validado', notes: 'Manutenção, ajuda familiar (cônjuge/parente) e remessas a terceiros — 3,5%.' }),
  rule('ibe_ide', 'IOF', 1.1, 'valor_reais', 'Decreto 6.306/2007, art. 15-B, XXI-A', { review_status: 'validado', notes: 'Transferência de residente ao exterior com finalidade de investimento — 1,1%.' }),
  rule('ingresso_investimento', 'IOF', 0.38, 'valor_reais', 'Decreto 6.306/2007, art. 15-B, XXV', { review_status: 'validado', notes: 'Ingresso de investimento estrangeiro direto — 0,38% (demais entradas). Empréstimo externo: 0% acima de 364 dias (XI) e 3,5% até 364 dias (XII); mercado financeiro e de capitais: 0%. Ajuste a alíquota na cotação conforme o caso.' }),
  rule('retorno_investimento', 'IOF', 0, 'valor_reais', 'Decreto 6.306/2007, art. 15-B, XVII-A', { review_status: 'validado', notes: 'Retorno de investimento estrangeiro em participações societárias — alíquota zero.' }),

  // IRRF
  rule('import_servicos', 'IRRF', 15, 'valor_reais', IRRF_BASIS, { notes: 'Serviços técnicos e assistência técnica sem tratado.' }),
  rule('royalties', 'IRRF', 15, 'valor_reais', IRRF_BASIS),
  rule('juros', 'IRRF', 15, 'valor_reais', IRRF_BASIS),
  rule('dividendos', 'IRRF', 10, 'valor_reais', DIVIDENDOS_BASIS, { notes: 'IRRF sobre dividendos remetidos a não residente.' }),
  rule('retorno_investimento', 'IRRF', 15, 'ganho', IRRF_BASIS, { notes: 'Informativo — incidência sobre ganho de capital.' }),

  // IRRF majorado — país de tributação favorecida
  rule('import_servicos', 'IRRF', 25, 'valor_reais', IRRF_BASIS, {
    condition: 'tributacao_favorecida',
    notes: 'Beneficiário em país de tributação favorecida (Lei 9.430/1996, art. 24-A).',
  }),
  rule('royalties', 'IRRF', 25, 'valor_reais', IRRF_BASIS, { condition: 'tributacao_favorecida' }),
  rule('juros', 'IRRF', 25, 'valor_reais', IRRF_BASIS, { condition: 'tributacao_favorecida' }),

  // CIDE-Remessas
  rule('import_servicos', 'CIDE', 10, 'valor_reais', CIDE_BASIS, { notes: 'Serviços técnicos, assistência técnica e royalties.' }),
  rule('royalties', 'CIDE', 10, 'valor_reais', CIDE_BASIS),

  // PIS/COFINS-Importação
  rule('import_servicos', 'PIS-Imp', 1.65, 'valor_reais', PIS_COFINS_BASIS),
  rule('import_servicos', 'COFINS-Imp', 7.6, 'valor_reais', PIS_COFINS_BASIS),

  // ISS (opcional, depende do município)
  rule('import_servicos', 'ISS', 5, 'valor_reais', ISS_BASIS, {
    active: false,
    notes: 'Opcional — alíquota municipal de 2% a 5%. Habilite quando aplicável.',
  }),

  // CBS/IBS — Reforma Tributária (fase de teste 2026)
  rule('import_servicos', 'CBS/IBS', 0.9, 'valor_reais', 'LC 214/2025 (fase de teste 2026)', {
    active: false,
    notes: 'Desligado por padrão. Habilite apenas na fase de teste da reforma.',
  }),
];