import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { DEFAULT_SETTINGS } from '@/cambio/lib/defaultSettings';
import { toArray } from '@/cambio/lib/data';

export function useSettings() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [recordId, setRecordId] = useState(null);

  useEffect(() => {
    base44.entities.ConfigCambio.list({ limit: 1 })
      .then((result) => {
        const record = toArray(result)[0];
        if (record) {
          setSettings({ ...DEFAULT_SETTINGS, ...record });
          setRecordId(record.id);
        }
      })
      .catch(() => {});
  }, []);

  return { settings, recordId, setSettings };
}