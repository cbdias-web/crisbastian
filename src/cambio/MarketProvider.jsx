import { createContext, useContext } from 'react';
import { useMarketRates } from '@/cambio/hooks/useMarketRates';

const MarketContext = createContext(null);

export function useMarket() {
  return useContext(MarketContext);
}

export default function MarketProvider({ children }) {
  const market = useMarketRates();
  return <MarketContext.Provider value={market}>{children}</MarketContext.Provider>;
}