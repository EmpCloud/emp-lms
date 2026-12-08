import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { resolveLanguage, SUPPORTED_LANGUAGES } from "./locale";

import en from "@/locales/en.json";
import hi from "@/locales/hi.json";
import es from "@/locales/es.json";
import fr from "@/locales/fr.json";
import de from "@/locales/de.json";
import ar from "@/locales/ar.json";
import pt from "@/locales/pt.json";
import ja from "@/locales/ja.json";
import zh from "@/locales/zh.json";

const RTL_LANGUAGES = ["ar"];

const resources = {
  en: { translation: en },
  hi: { translation: hi },
  es: { translation: es },
  fr: { translation: fr },
  de: { translation: de },
  ar: { translation: ar },
  pt: { translation: pt },
  ja: { translation: ja },
  zh: { translation: zh },
};

const savedLanguage = resolveLanguage(localStorage.getItem("emp-lms-language") || navigator.language);

i18n.use(initReactI18next).init({
  resources,
  lng: savedLanguage,
  fallbackLng: "en",
  supportedLngs: [...SUPPORTED_LANGUAGES],
  nonExplicitSupportedLngs: true,
  load: "languageOnly",
  interpolation: {
    escapeValue: false, // React already escapes
    alwaysFormat: true,
    format: (value, _format, language) => typeof value === "number" ? new Intl.NumberFormat(resolveLanguage(language)).format(value) : String(value ?? ""),
  },
});

// Apply text direction (RTL for Arabic) on init and on every language change.
function applyDirection(lng: string) {
  const language = resolveLanguage(lng);
  const dir = RTL_LANGUAGES.includes(language) ? "rtl" : "ltr";
  document.documentElement.setAttribute("dir", dir);
  document.documentElement.setAttribute("lang", language);
}

applyDirection(savedLanguage);

i18n.on("languageChanged", (lng: string) => {
  localStorage.setItem("emp-lms-language", resolveLanguage(lng));
  applyDirection(lng);
});

export default i18n;
