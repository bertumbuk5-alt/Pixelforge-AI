import { createContext, useContext } from 'react';
import type { AppLanguage } from '../types/app';
import { TRANSLATIONS, type Translations } from './translations';

interface LanguageContextValue {
  language: AppLanguage;
  t: Translations;
  setLanguage: (lang: AppLanguage) => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  language: 'en',
  t: TRANSLATIONS.en,
  setLanguage: () => undefined,
});

export function LanguageProvider({
  language,
  onChangeLanguage,
  children,
}: {
  language: AppLanguage;
  onChangeLanguage: (lang: AppLanguage) => void;
  children: React.ReactNode;
}) {
  return (
    <LanguageContext.Provider
      value={{
        language,
        t: TRANSLATIONS[language] ?? TRANSLATIONS.en,
        setLanguage: onChangeLanguage,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
