const now = new Date().toISOString();

const rate = (name, bid, ask, pct, high, low) => ({
  code: undefined,
  name,
  bid,
  ask,
  high,
  low,
  pctChange: pct,
  varBid: 0,
  timestamp: now,
});

// Último recurso caso o backend não responda (exibido como "dados de exemplo").
export const FALLBACK_RATES = {
  USD: { name: 'Dólar americano', bid: 5.412, ask: 5.418, high: 5.439, low: 5.398, pctChange: 0.27, varBid: 0.0145, timestamp: now },
  EUR: { name: 'Euro', bid: 5.884, ask: 5.892, high: 5.912, low: 5.861, pctChange: -0.18, varBid: -0.0106, timestamp: now },
  GBP: { name: 'Libra esterlina', bid: 6.852, ask: 6.864, high: 6.889, low: 6.831, pctChange: 0.42, varBid: 0.0287, timestamp: now },
  CHF: { name: 'Franco suíço', bid: 6.118, ask: 6.132, high: 6.148, low: 6.094, pctChange: 0.11, varBid: 0.0067, timestamp: now },
  CAD: { name: 'Dólar canadense', bid: 3.902, ask: 3.914, high: 3.928, low: 3.881, pctChange: -0.09, varBid: -0.0035, timestamp: now },
  AUD: { name: 'Dólar australiano', bid: 3.548, ask: 3.562, high: 3.579, low: 3.531, pctChange: 0.24, varBid: 0.0085, timestamp: now },
  JPY: { name: 'Iene japonês', bid: 0.03548, ask: 0.03562, high: 0.03575, low: 0.03532, pctChange: 0.15, varBid: 0.00005, timestamp: now },
  CNY: { name: 'Yuan chinês', bid: 0.7452, ask: 0.7468, high: 0.7491, low: 0.7432, pctChange: -0.31, varBid: -0.0023, timestamp: now },
  ARS: { name: 'Peso argentino', bid: 0.00458, ask: 0.00462, high: 0.00464, low: 0.00455, pctChange: 0.62, varBid: 0.00003, timestamp: now },
  CLP: { name: 'Peso chileno', bid: 0.00562, ask: 0.00569, high: 0.00572, low: 0.00558, pctChange: -0.22, varBid: -0.00001, timestamp: now },
  MXN: { name: 'Peso mexicano', bid: 0.2894, ask: 0.2908, high: 0.2915, low: 0.2879, pctChange: 0.19, varBid: 0.0005, timestamp: now },
  UYU: { name: 'Peso uruguaio', bid: 0.1352, ask: 0.1361, high: 0.1365, low: 0.1348, pctChange: 0.08, varBid: 0.0001, timestamp: now },
  AED: { name: 'Dirham dos Emirados', bid: 1.4735, ask: 1.4788, high: 1.4815, low: 1.4692, pctChange: 0.26, varBid: 0.0038, timestamp: now },
  SGD: { name: 'Dólar de Singapura', bid: 4.018, ask: 4.032, high: 4.045, low: 4.002, pctChange: 0.14, varBid: 0.0056, timestamp: now },
  HKD: { name: 'Dólar de Hong Kong', bid: 0.6948, ask: 0.6966, high: 0.6981, low: 0.6929, pctChange: 0.22, varBid: 0.0015, timestamp: now },
  NZD: { name: 'Dólar neozelandês', bid: 3.221, ask: 3.236, high: 3.248, low: 3.207, pctChange: -0.12, varBid: -0.0039, timestamp: now },
  SEK: { name: 'Coroa sueca', bid: 0.5102, ask: 0.5131, high: 0.5148, low: 0.5081, pctChange: 0.34, varBid: 0.0017, timestamp: now },
  NOK: { name: 'Coroa norueguesa', bid: 0.5031, ask: 0.5062, high: 0.5079, low: 0.5012, pctChange: -0.27, varBid: -0.0014, timestamp: now },
  DKK: { name: 'Coroa dinamarquesa', bid: 0.7884, ask: 0.7912, high: 0.7928, low: 0.7863, pctChange: 0.17, varBid: 0.0013, timestamp: now },
  ZAR: { name: 'Rand sul-africano', bid: 0.2984, ask: 0.3012, high: 0.3026, low: 0.2961, pctChange: -0.48, varBid: -0.0014, timestamp: now },
};

export const FALLBACK_PTAX = {};