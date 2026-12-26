import { createInstance } from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';
import en from './en.json';
import hi from './hi.json';
const i18n = createInstance();
void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, hi: { translation: hi } },
  lng: 'en',
  fallbackLng: 'en',
  keySeparator: false,
  interpolation: { escapeValue: false },
});
export function useT() {
  const { t } = useTranslation();
  return (key: string) => t(key);
}
export default i18n;
