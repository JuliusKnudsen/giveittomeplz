"use client";

import { useRouter } from "next/navigation";
import { saveLocaleChoice, type Locale } from "@/lib/i18n/config";
import { useT } from "@/lib/i18n/client";

const FLAG_BOX = "h-4 w-6 rounded-[2px]";

function DanishFlag() {
  return (
    <svg viewBox="0 0 37 28" preserveAspectRatio="xMidYMid slice" className={FLAG_BOX} aria-hidden="true">
      <rect width="37" height="28" fill="#C8102E" />
      <rect x="12" width="4" height="28" fill="#fff" />
      <rect y="12" width="37" height="4" fill="#fff" />
    </svg>
  );
}

function BritishFlag() {
  return (
    <svg viewBox="0 0 60 30" preserveAspectRatio="xMidYMid slice" className={FLAG_BOX} aria-hidden="true">
      <clipPath id="flag-gb-frame">
        <path d="M0,0 v30 h60 v-30 z" />
      </clipPath>
      <clipPath id="flag-gb-diagonals">
        <path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" />
      </clipPath>
      <g clipPath="url(#flag-gb-frame)">
        <path d="M0,0 v30 h60 v-30 z" fill="#012169" />
        <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
        <path d="M0,0 L60,30 M60,0 L0,30" clipPath="url(#flag-gb-diagonals)" stroke="#C8102E" strokeWidth="4" />
        <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10" />
        <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6" />
      </g>
    </svg>
  );
}

const OPTIONS: { locale: Locale; flag: () => React.JSX.Element }[] = [
  { locale: "da", flag: DanishFlag },
  { locale: "en", flag: BritishFlag },
];

/** Flag buttons that switch the whole site between Danish and English. */
export function LanguageSwitch() {
  const { locale, t } = useT();
  const router = useRouter();

  const choose = (next: Locale) => {
    if (next === locale) return;
    saveLocaleChoice(next);
    router.refresh();
  };

  return (
    <div role="group" aria-label={t("common.lang.label")} className="flex items-center gap-1">
      {OPTIONS.map(({ locale: option, flag: Flag }) => (
        <button
          key={option}
          type="button"
          lang={option}
          title={t(`common.lang.${option}`)}
          aria-label={t(`common.lang.${option}`)}
          aria-pressed={locale === option}
          onClick={() => choose(option)}
          className={`rounded-md p-1.5 transition ${
            locale === option ? "bg-stone-200 ring-1 ring-stone-400" : "opacity-60 hover:bg-stone-100 hover:opacity-100"
          }`}
        >
          <Flag />
        </button>
      ))}
    </div>
  );
}
