import { useCallback, useEffect, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { FALLBACK_RATES } from '@/cambio/lib/fallbackRates';

const REFRESH_MS = 20000;

export function useMarketRates() {
  const [state, setState] = useState({
    rates: FALLBACK_RATES,
    ptax: {},
    fetchedAt: null,
    source: 'exemplo',
    stale: true,
    oldData: false,
    referenceCodes: [],
    marketOpen: false,
    closedSince: null,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const mounted = useRef(true);

  const refresh = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    try {
      const response = await base44.functions.invoke('cambioMercado', {});
      const payload = response?.data ?? response;
      if (payload && payload.rates && Object.keys(payload.rates).length && mounted.current) {
        setState({
          rates: payload.rates,
          ptax: payload.ptax || {},
          fetchedAt: payload.fetchedAt || new Date().toISOString(),
          source: payload.source || 'AwesomeAPI',
          stale: !!payload.stale,
          oldData: !!payload.oldData,
          referenceCodes: payload.referenceCodes || [],
          marketOpen: payload.marketOpen !== false,
          closedSince: payload.closedSince || null,
        });
      }
    } catch (error) {
      // mantém a última cotação disponível
    } finally {
      if (mounted.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    refresh();
    const id = setInterval(() => refresh(), REFRESH_MS);
    return () => {
      mounted.current = false;
      clearInterval(id);
    };
  }, [refresh]);

  return { ...state, loading, refreshing, refresh: () => refresh(true) };
}