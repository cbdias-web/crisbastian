import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { CURRENCIES } from '@/cambio/lib/currencies';
import { toArray } from '@/cambio/lib/data';

export function useCurrencies() {
  const [currencies, setCurrencies] = useState(CURRENCIES);

  useEffect(() => {
    base44.entities.MoedaCambio.list({ limit: 100 })
      .then((result) => {
        const list = toArray(result);
        if (!list.length) return;
        const mapped = list
          .filter((item) => item.active !== false)
          .map((item) => ({
            code: item.code,
            name: item.name,
            symbol: item.symbol || item.code,
            flag: item.flag || '🌐',
            decimals: 4,
            spread_default: Number(item.spread_default ?? 1),
            active: true,
            sort: Number(item.sort ?? 99),
          }))
          .sort((a, b) => a.sort - b.sort);
        if (mapped.length) setCurrencies(mapped);
      })
      .catch(() => {});
  }, []);

  return currencies;
}