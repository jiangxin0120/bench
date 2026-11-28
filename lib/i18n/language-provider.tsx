"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { Languages } from "lucide-react";
import { getLanguageTitle, lookupTranslation } from "./zh";

type Language = "en" | "zh";
type LanguageContextValue = {
  language: Language;
  setLanguage: (language: Language) => void;
  toggleLanguage: () => void;
  ready: boolean;
};

const STORAGE_KEY = "bench-lang";
const ATTRIBUTES = ["placeholder", "title", "aria-label", "alt"] as const;
const SKIP_SELECTOR =
  "script, style, noscript, pre, code, textarea, [contenteditable='true'], [data-i18n-skip]";

const LanguageContext = createContext<LanguageContextValue | null>(null);

function isSkippedText(node: Text) {
  const parent = node.parentElement;
  return !parent || Boolean(parent.closest(SKIP_SELECTOR));
}

function isSkippedElement(element: Element) {
  return Boolean(
    element.closest(
      "script, style, noscript, pre, code, [contenteditable='true'], [data-i18n-skip]",
    ),
  );
}

/**
 * Translates the rendered DOM rather than every component string. The app has
 * nine large client tools with hundreds of labels, so this keeps the entire
 * experience switchable without duplicating every JSX tree. User-editable
 * regions and code/pre blocks are always skipped.
 */
function startDomTranslation() {
  let active = true;
  const textOriginals = new Map<Text, string>();
  const textTranslations = new Map<Text, string>();
  const attributeOriginals = new Map<Element, Map<string, string>>();
  const attributeTranslations = new Map<Element, Map<string, string>>();
  let observer: MutationObserver | null = null;

  const translateText = (node: Text) => {
    if (!active || !node.isConnected || isSkippedText(node)) return;

    const current = node.nodeValue ?? "";
    if (!current.trim()) return;
    if (textTranslations.get(node) === current) return;

    const translated = lookupTranslation(current);
    if (!translated || translated === current) return;

    if (!textOriginals.has(node) || textTranslations.get(node) !== current) {
      textOriginals.set(node, current);
    }
    node.nodeValue = translated;
    textTranslations.set(node, translated);
  };

  const translateAttributes = (element: Element) => {
    if (!active || !element.isConnected || isSkippedElement(element)) return;

    for (const name of ATTRIBUTES) {
      const current = element.getAttribute(name);
      if (!current) continue;
      if (attributeTranslations.get(element)?.get(name) === current) continue;

      const translated = lookupTranslation(current);
      if (!translated || translated === current) continue;

      let originals = attributeOriginals.get(element);
      if (!originals) {
        originals = new Map<string, string>();
        attributeOriginals.set(element, originals);
      }
      if (
        !originals.has(name) ||
        attributeTranslations.get(element)?.get(name) !== current
      ) {
        originals.set(name, current);
      }

      let translations = attributeTranslations.get(element);
      if (!translations) {
        translations = new Map<string, string>();
        attributeTranslations.set(element, translations);
      }
      translations.set(name, translated);
      element.setAttribute(name, translated);
    }
  };

  const translateSubtree = (root: Node) => {
    if (!active || !root.isConnected) return;

    if (root.nodeType === Node.TEXT_NODE) {
      translateText(root as Text);
      return;
    }

    if (root.nodeType !== Node.ELEMENT_NODE) return;
    const element = root as Element;
    if (element.matches(SKIP_SELECTOR)) return;

    translateAttributes(element);

    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    let current: Node | null = walker.nextNode();
    while (current) {
      if (current.nodeType === Node.TEXT_NODE) nodes.push(current as Text);
      current = walker.nextNode();
    }
    nodes.forEach(translateText);

    if (element.childElementCount > 0) {
      const descendants = element.querySelectorAll("*");
      descendants.forEach(translateAttributes);
    }
  };

  const restore = () => {
    active = false;
    observer?.disconnect();
    observer = null;

    textOriginals.forEach((original, node) => {
      if (node.isConnected) node.nodeValue = original;
    });
    attributeOriginals.forEach((values, element) => {
      if (!element.isConnected) return;
      values.forEach((original, name) => element.setAttribute(name, original));
    });
  };

  translateSubtree(document.body);

  observer = new MutationObserver((mutations) => {
    if (!active) return;

    for (const mutation of mutations) {
      if (mutation.type === "characterData") {
        translateText(mutation.target as Text);
      } else if (mutation.type === "attributes") {
        translateAttributes(mutation.target as Element);
      } else {
        mutation.addedNodes.forEach((node) => translateSubtree(node));
      }
    }
  });

  observer.observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: [...ATTRIBUTES],
  });

  return restore;
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [language, setLanguageState] = useState<Language>("en");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let initial: Language = "zh";
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored === "en" || stored === "zh") initial = stored;
    } catch {
      // Storage can be unavailable in private contexts; Chinese is the default.
    }
    setLanguageState(initial);
    setReady(true);
  }, []);

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Keep the in-memory preference even when storage is unavailable.
    }
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguage(language === "zh" ? "en" : "zh");
  }, [language, setLanguage]);

  useEffect(() => {
    if (!ready) return;
    document.documentElement.lang = language === "zh" ? "zh-CN" : "en";

    const title = getLanguageTitle(pathname, language);
    document.title = title;

    if (language !== "zh") return;

    // Next's metadata can replace the title after this effect during a route
    // transition. Keep the localized title in place while Chinese is active.
    const enforceTitle = () => {
      const next = getLanguageTitle(pathname, "zh");
      if (document.title !== next) document.title = next;
    };
    const observer = new MutationObserver(enforceTitle);
    observer.observe(document.head, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    return () => observer.disconnect();
  }, [language, pathname, ready]);

  useEffect(() => {
    if (!ready) return;
    if (language !== "zh") return;
    return startDomTranslation();
  }, [language, ready]);

  const value = useMemo(
    () => ({ language, setLanguage, toggleLanguage, ready }),
    [language, setLanguage, toggleLanguage, ready],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used within LanguageProvider");
  return context;
}

export function LanguageToggle({ variant = "compact" }: { variant?: "compact" | "full" }) {
  const { language, setLanguage } = useLanguage();

  if (variant === "full") {
    return (
      <div
        data-i18n-skip
        className="mt-4 flex items-center justify-between gap-3 border-t border-line/70 pt-4"
      >
        <span className="flex items-center gap-2 text-[13px] font-medium text-muted">
          <Languages className="size-4" />
          {language === "zh" ? "语言" : "Language"}
        </span>
        <div className="flex shrink-0 rounded-full border border-line bg-paper p-0.5">
          <button
            type="button"
            onClick={() => setLanguage("en")}
            aria-pressed={language === "en"}
            className={
              language === "en"
                ? "whitespace-nowrap rounded-full bg-ink px-3.5 py-1.5 text-[12px] font-medium text-paper"
                : "whitespace-nowrap rounded-full px-3.5 py-1.5 text-[12px] font-medium text-muted"
            }
          >
            English
          </button>
          <button
            type="button"
            onClick={() => setLanguage("zh")}
            aria-pressed={language === "zh"}
            className={
              language === "zh"
                ? "whitespace-nowrap rounded-full bg-ink px-3.5 py-1.5 text-[12px] font-medium text-paper"
                : "whitespace-nowrap rounded-full px-3.5 py-1.5 text-[12px] font-medium text-muted"
            }
          >
            中文
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      data-i18n-skip
      onClick={() => setLanguage(language === "zh" ? "en" : "zh")}
      aria-label={language === "zh" ? "Switch to English" : "切换到中文"}
      className="flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-surface px-2.5 text-[11px] font-semibold text-ink-soft transition-colors hover:border-line-strong hover:bg-paper-deep"
    >
      <Languages className="size-3.5 text-accent" />
      {language === "zh" ? "EN" : "中文"}
    </button>
  );
}
