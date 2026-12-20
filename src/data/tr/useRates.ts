import { useEffect, useState } from 'react';
import { loadRates, RATES_2026, resetRates, saveRatesOverride, type TrRates } from './rates';

/** Current Turkish parameters (bundled + user overrides) with setters that persist. */
export function useRates() {
  const [rates, setRates] = useState<TrRates>(RATES_2026);
  useEffect(() => {
    void loadRates().then(setRates);
  }, []);
  return {
    rates,
    update: (patch: Partial<TrRates>) => {
      setRates((r) => ({ ...r, ...patch }));
      void saveRatesOverride(patch);
    },
    reset: () => {
      setRates(RATES_2026);
      void resetRates();
    },
  };
}
