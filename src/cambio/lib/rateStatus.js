const LIVE_MAX_AGE_MIN = 5;

// Diz se a taxa da moeda é a cotação de mercado ao vivo do momento.
// Taxa de referência (média do dia) ou defasada não serve para cotar.
export function rateStatus(market, code) {
  const rate = market?.rates?.[code];
  if (!market || market.stale) return { live: false, motivo: 'sem cotação de mercado disponível' };
  if (!rate?.bid) return { live: false, motivo: 'moeda sem taxa disponível' };
  if ((market.referenceCodes || []).includes(code)) {
    return { live: false, motivo: 'taxa de referência (média do dia, não é a cotação do momento)' };
  }
  const ts = new Date(rate.timestamp).getTime();
  if (market.marketOpen !== false && Number.isFinite(ts)) {
    const minutos = (Date.now() - ts) / 60000;
    if (minutos > LIVE_MAX_AGE_MIN) {
      return { live: false, motivo: `última atualização há ${Math.round(minutos)} min` };
    }
  }
  return { live: true, motivo: null };
}