import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';

// Períodos intradiários (candles curtos) x períodos diários.
// 1D usa o intradiário: a fonte diária só tem o fechamento de hoje (1 ponto).
const INTRADAY = { '1m': '1m', '5m': '5m', '15m': '15m', '30m': '30m', '1h': '1h', '1D': '15m' };
const PERIOD_DAYS = { '30D': 30, '6M': 180, '1A': 365 };

// Mesmo ciclo do ticker: mantém o gráfico alinhado à cotação ao vivo.
const REFRESH_MS = 20000;

export const isIntraday = (period) => Boolean(INTRADAY[period]);

export function useMarketHistory(code, period = '1D') {
  const [series, setSeries] = useState([]);
  const [ptaxSeries, setPtaxSeries] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let firstLoad = true;
    setLoading(true);

    const history = INTRADAY[period]
      ? { currency: code, interval: INTRADAY[period] }
      : { currency: code, days: PERIOD_DAYS[period] || 1 };

    const load = () => {
      base44.functions
        .invoke('cambioMercado', { history })
        .then((response) => {
          const payload = response?.data ?? response;
          if (!active) return;
          setSeries(Array.isArray(payload?.history) ? payload.history : []);
          setPtaxSeries(Array.isArray(payload?.ptaxHistory) ? payload.ptaxHistory : []);
        })
        .catch(() => {
          if (!active) return;
          setSeries([]);
          setPtaxSeries([]);
        })
        .finally(() => {
          if (!active) return;
          if (firstLoad) {
            firstLoad = false;
            setLoading(false);
          }
        });
    };

    load();
    const id = setInterval(load, REFRESH_MS);

    return () => {
      active = false;
      clearInterval(id);
    };
  }, [code, period]);

  return { series, ptaxSeries, loading };
}

export const PERIODS = ['1m', '5m', '15m', '30m', '1h', '1D', ...Object.keys(PERIOD_DAYS)];