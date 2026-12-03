import { toNumber } from '@/cambio/lib/format';

const FAVORED = 'tributacao_favorecida';

export const TAX_ORDER = ['IOF', 'IRRF', 'CIDE', 'PIS-Imp', 'COFINS-Imp', 'ISS', 'CBS/IBS', 'IR Ganho'];

export const TAX_LABELS = {
  IOF: 'IOF-câmbio',
  IRRF: 'IRRF',
  CIDE: 'CIDE-Remessas',
  'PIS-Imp': 'PIS-Importação',
  'COFINS-Imp': 'COFINS-Importação',
  ISS: 'ISS',
  'CBS/IBS': 'CBS/IBS',
  'IR Ganho': 'IR sobre ganho',
};

const inForce = (rule, ts) => {
  if (rule.active === false) return false;
  const from = rule.valid_from ? new Date(rule.valid_from).getTime() : -Infinity;
  const to = rule.valid_to ? new Date(rule.valid_to).getTime() + 86399999 : Infinity;
  return ts >= from && ts <= to;
};

/**
 * Regras vigentes para a operação. Quando o beneficiário está em país de
 * tributação favorecida, a regra específica substitui a regra geral do tributo.
 */
export function applicableRules(rules, operationId, referenceDate = new Date(), favored = false) {
  const ts = (referenceDate instanceof Date ? referenceDate : new Date(referenceDate)).getTime();
  const scoped = (rules || []).filter((r) => r.operation_id === operationId && inForce(r, ts));

  const grouped = scoped.reduce((acc, r) => {
    acc[r.tax] = acc[r.tax] || [];
    acc[r.tax].push(r);
    return acc;
  }, {});

  return Object.keys(grouped)
    .flatMap((tax) => {
      const list = grouped[tax];
      const favoredRules = list.filter((r) => r.condition === FAVORED);
      const generalRules = list.filter((r) => r.condition !== FAVORED);
      if (favored && favoredRules.length) return favoredRules;
      return generalRules;
    })
    .sort((a, b) => TAX_ORDER.indexOf(a.tax) - TAX_ORDER.indexOf(b.tax));
}

export function computeQuote({
  operation,
  rate,
  ptax,
  rules,
  amount,
  amountSide = 'me',
  spreadType = 'percent',
  spreadValue = 0,
  fee = 0,
  feeCurrency = 'BRL',
  currencyCode = '',
  grossUp = false,
  lockedClientRate = 0,
}) {
  const direction = operation?.direction || 'buy';
  const baseRate = direction === 'buy' ? toNumber(rate?.ask) : toNumber(rate?.bid);
  const spreadNum = toNumber(spreadValue);
  const percent = spreadType === 'percent' ? spreadNum / 100 : 0;
  const nominal = spreadType === 'nominal' ? spreadNum : 0;

  let clientRate;
  if (lockedClientRate > 0) {
    clientRate = lockedClientRate;
  } else if (direction === 'buy') {
    clientRate = baseRate * (1 + percent) + nominal;
  } else {
    clientRate = baseRate * (1 - percent) - nominal;
  }
  clientRate = Math.max(0, clientRate);

  const input = toNumber(amount);
  let valorMe = 0;
  let valorReais = 0;
  if (amountSide === 'brl') {
    valorReais = input;
    valorMe = clientRate > 0 ? input / clientRate : 0;
  } else {
    valorMe = input;
    valorReais = input * clientRate;
  }

  const irrfRule = (rules || []).find((r) => r.tax === 'IRRF');
  const grossFactor = grossUp && irrfRule ? 1 / Math.max(0.0001, 1 - toNumber(irrfRule.rate) / 100) : 1;

  const taxes = (rules || []).map((r) => {
    const aliquota = toNumber(r.rate);
    const fraction = aliquota / 100;
    const base = r.tax === 'IRRF' ? valorReais * grossFactor : valorReais;
    return {
      tipo: r.tax,
      label: TAX_LABELS[r.tax] || r.tax,
      aliquota,
      base,
      valor: base * fraction,
      base_legal: r.legal_basis || '',
      condicao: r.condition || 'sempre',
      observacao: r.notes || '',
    };
  });

  const taxSum = taxes.reduce((sum, t) => sum + t.valor, 0);
  // Tarifa pode ser informada na moeda da operação: convertida pela taxa do cliente.
  const feeInput = toNumber(fee);
  const feeInForeign = !!feeCurrency && feeCurrency !== 'BRL' && feeCurrency === currencyCode;
  const feeValue = feeInForeign ? feeInput * clientRate : feeInput;
  const totalCliente = direction === 'buy' ? valorReais + taxSum + feeValue : valorReais - taxSum - feeValue;
  const vet = valorMe > 0 ? totalCliente / valorMe : 0;
  const receitaVe = Math.abs(clientRate - baseRate) * valorMe + feeValue;

  return {
    direction,
    baseRate,
    clientRate,
    spreadPct: baseRate > 0 ? ((clientRate - baseRate) / baseRate) * 100 * (direction === 'buy' ? 1 : -1) : 0,
    valorMe,
    valorReais,
    taxes,
    taxSum,
    fee: feeValue,
    feeInput,
    feeCurrency: feeInForeign ? feeCurrency : 'BRL',
    totalCliente,
    vet,
    receitaVe,
    ptax: toNumber(ptax?.venda ?? ptax),
    grossFactor,
  };
}