import React, { createContext, useContext, useMemo } from 'react';
import type { SupportedLocale } from '../../../src/types/messages';
import { TRANSLATIONS, type TranslationKey } from './translations';

interface I18nContextValue {
  locale: SupportedLocale;
  toggleLocale: () => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

interface I18nProviderProps {
  locale: SupportedLocale;
  onToggleLocale: () => void;
  children: React.ReactNode;
}

export const I18nProvider: React.FC<I18nProviderProps> = ({
  locale,
  onToggleLocale,
  children,
}) => {
  const value = useMemo<I18nContextValue>(() => {
    const dict = TRANSLATIONS[locale];
    return {
      locale,
      toggleLocale: onToggleLocale,
      t: (key, params) => {
        let template = dict[key] ?? TRANSLATIONS.en[key] ?? key;
        if (params) {
          for (const [k, v] of Object.entries(params)) {
            template = template.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
          }
        }
        return template;
      },
    };
  }, [locale, onToggleLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return ctx;
}
