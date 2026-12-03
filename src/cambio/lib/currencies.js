export const CURRENCIES = [
  { code: 'USD', name: 'Dólar americano', symbol: 'US$', flag: '🇺🇸', decimals: 4, spread_default: 0.6, active: true },
  { code: 'EUR', name: 'Euro', symbol: '€', flag: '🇪🇺', decimals: 4, spread_default: 0.7, active: true },
  { code: 'GBP', name: 'Libra esterlina', symbol: '£', flag: '🇬🇧', decimals: 4, spread_default: 0.9, active: true },
  { code: 'CHF', name: 'Franco suíço', symbol: 'CHF', flag: '🇨🇭', decimals: 4, spread_default: 1.1, active: true },
  { code: 'CAD', name: 'Dólar canadense', symbol: 'C$', flag: '🇨🇦', decimals: 4, spread_default: 1.2, active: true },
  { code: 'AUD', name: 'Dólar australiano', symbol: 'A$', flag: '🇦🇺', decimals: 4, spread_default: 1.3, active: true },
  { code: 'JPY', name: 'Iene japonês', symbol: '¥', flag: '🇯🇵', decimals: 4, spread_default: 1.5, active: true },
  { code: 'CNY', name: 'Yuan chinês', symbol: 'CN¥', flag: '🇨🇳', decimals: 4, spread_default: 1.6, active: true },
  { code: 'ARS', name: 'Peso argentino', symbol: 'AR$', flag: '🇦🇷', decimals: 4, spread_default: 3.0, active: true },
  { code: 'CLP', name: 'Peso chileno', symbol: 'CLP$', flag: '🇨🇱', decimals: 4, spread_default: 2.5, active: true },
  { code: 'MXN', name: 'Peso mexicano', symbol: 'MX$', flag: '🇲🇽', decimals: 4, spread_default: 2.2, active: true },
  { code: 'UYU', name: 'Peso uruguaio', symbol: '$U', flag: '🇺🇾', decimals: 4, spread_default: 2.8, active: true },
  { code: 'AED', name: 'Dirham dos Emirados', symbol: 'AED', flag: '🇦🇪', decimals: 4, spread_default: 1.8, active: true },
  { code: 'SGD', name: 'Dólar de Singapura', symbol: 'S$', flag: '🇸🇬', decimals: 4, spread_default: 1.8, active: true },
  { code: 'HKD', name: 'Dólar de Hong Kong', symbol: 'HK$', flag: '🇭🇰', decimals: 4, spread_default: 1.8, active: true },
  { code: 'NZD', name: 'Dólar neozelandês', symbol: 'NZ$', flag: '🇳🇿', decimals: 4, spread_default: 1.6, active: true },
  { code: 'SEK', name: 'Coroa sueca', symbol: 'kr', flag: '🇸🇪', decimals: 4, spread_default: 2.0, active: true },
  { code: 'NOK', name: 'Coroa norueguesa', symbol: 'kr', flag: '🇳🇴', decimals: 4, spread_default: 2.0, active: true },
  { code: 'DKK', name: 'Coroa dinamarquesa', symbol: 'kr', flag: '🇩🇰', decimals: 4, spread_default: 2.0, active: true },
  { code: 'ZAR', name: 'Rand sul-africano', symbol: 'R', flag: '🇿🇦', decimals: 4, spread_default: 2.6, active: true },
];

export const currencyByCode = (code) =>
  CURRENCIES.find((c) => c.code === code) || CURRENCIES[0];

export const TICKER_ORDER = ['USD', 'EUR', 'GBP', 'CHF', 'CNY'];

export const FAVORED_COUNTRIES = [
  'Ilhas Cayman',
  'Ilhas Virgens Britânicas',
  'Bermudas',
  'Panamá',
  'Bahamas',
  'Liechtenstein',
  'Mônaco',
  'Suíça',
  'Cingapura',
  'Hong Kong',
  'Andorra',
  'Jersey',
  'Guernsey',
  'Ilha de Man',
  'Maurício',
  'Curaçao',
  'Aruba',
  'Chipre',
  'Irlanda',
  'Luxemburgo',
  'Emirados Árabes Unidos',
];