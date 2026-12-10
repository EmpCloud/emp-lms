import i18n, { type BackendModule } from "i18next";
import { initReactI18next } from "react-i18next";
import { resolveLanguage, SUPPORTED_LANGUAGES } from "./locale";

import en from "@/locales/en.json";

const RTL_LANGUAGES = ["ar"];

const languageLoaders = {
  hi: () => import("@/locales/hi.json"),
  es: () => import("@/locales/es.json"),
  fr: () => import("@/locales/fr.json"),
  de: () => import("@/locales/de.json"),
  ar: () => import("@/locales/ar.json"),
  pt: () => import("@/locales/pt.json"),
  ja: () => import("@/locales/ja.json"),
  zh: () => import("@/locales/zh.json"),
};

const languageBackend: BackendModule = {
  type: "backend",
  init() {},
  read(language, _namespace, callback) {
    const load = Object.hasOwn(languageLoaders, language)
      ? languageLoaders[language as keyof typeof languageLoaders]
      : undefined;
    if (!load) {
      callback(null, language === "en" ? en : {});
      return;
    }
    load().then(
      (resource) => callback(null, resource.default),
      (error: Error) => callback(error, false),
    );
  },
};

const savedLanguage = resolveLanguage(localStorage.getItem("emp-lms-language") || navigator.language);

i18n.use(languageBackend).use(initReactI18next).init({
  resources: { en: { translation: en } },
  partialBundledLanguages: true,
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
