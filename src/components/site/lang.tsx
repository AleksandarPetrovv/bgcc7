"use client";

import { createContext, useContext, useTransition } from "react";
import { dictFor, LANGS, type Lang } from "@/lib/i18n/dict";
import type { Edition } from "@/lib/format";
import { setLang } from "@/lib/i18n/actions";
import { cn } from "@/lib/utils";
import { HIT_36, SlantBg } from "./slant";

const LangContext = createContext<{ lang: Lang; edition: Edition }>({ lang: "en", edition: "bgcc7" });

export function LangProvider({ lang, edition, children }: { lang: Lang; edition: Edition; children: React.ReactNode }) {
  return <LangContext.Provider value={{ lang, edition }}>{children}</LangContext.Provider>;
}

export const useLang = () => useContext(LangContext).lang;
export const useEdition = () => useContext(LangContext).edition;
export const useIsBGCC6 = () => useContext(LangContext).edition === "bgcc6";
export const useDict = () => {
  const { lang, edition } = useContext(LangContext);
  return dictFor(lang, edition);
};

export function LangSwitch() {
  const lang = useLang();
  const t = useDict();
  const [pending, start] = useTransition();
  return (
    <div className={cn("relative isolate flex h-9 border border-transparent text-[0.8rem] font-display font-black", pending && "opacity-60")} role="group" aria-label={t.footer.language}>
      <SlantBg className="-inset-px border border-line-strong" />
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={l === lang}
          disabled={pending}
          onClick={() => l !== lang && start(() => setLang(l))}
          className={cn("relative isolate px-3.5 uppercase transition-colors", HIT_36, l === lang ? "text-ink" : "text-ash hover:text-paper")}
        >
          <SlantBg className={cn("transition-colors", l === lang && "bg-paper")} />
          {l}
        </button>
      ))}
    </div>
  );
}
