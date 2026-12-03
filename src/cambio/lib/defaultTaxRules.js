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
  // IOF-câmbio
  rule('import_bens', 'IOF', 0.38, 'valor_reais', IOF_BASIS, { notes: 'Confirmar alíquota vigente para importação de bens.' }),
  rule('export_bens', 'IOF', 0, 'valor_reais', IOF_BASIS, { notes: 'Exportação de bens — alíquota zero.' }),
  rule('import_servicos', 'IOF', 0.38, 'valor_reais', IOF_BASIS, { notes: 'Confirmar alíquota vigente para importação de serviços.' }),
  rule('export_servicos', 'IOF', 0, 'valor_reais', IOF_BASIS, { notes: 'Exportação de serviços — alíquota zero.' }),
  rule('royalties', 'IOF', 0.38, 'valor_reais', IOF_BASIS),
  rule('juros', 'IOF', 0.38, 'valor_reais', IOF_BASIS),
  rule('dividendos', 'IOF', 0.38, 'valor_reais', IOF_BASIS),
  rule('remessa_pf_propria', 'IOF', 3.5, 'valor_reais', IOF_BASIS, { notes: 'Envio de disponibilidade própria para conta de mesma titularidade no exterior.' }),
  rule('remessa_pf_terceiros', 'IOF', 3.5, 'valor_reais', IOF_BASIS, { notes: 'Manutenção, ajuda familiar e remessas a terceiros.' }),
  rule('ibe_ide', 'IOF', 1.1, 'valor_reais', IOF_BASIS),
  rule('ingresso_investimento', 'IOF', 0, 'valor_reais', IOF_BASIS, { notes: 'Ingresso de investimento estrangeiro — normalmente 0%.' }),
  rule('retorno_investimento', 'IOF', 0.38, 'valor_reais', IOF_BASIS),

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