"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api-client";
import { formatPrice } from "@/lib/format";
import { useCapabilities } from "@/lib/use-capabilities";
import { useAuth } from "./auth-provider";

interface LinkInfo {
  title: string | null;
  imageUrl: string | null;
  price: number | null;
  currency: string | null;
  store: string;
}

/** "Hent oplysninger fra link": fills title, image and price from the product page. */
export function LinkLookupButton({
  url,
  onFound,
}: {
  url: string;
  onFound: (info: LinkInfo) => void;
}) {
  const { getToken } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  async function run() {
    setBusy(true);
    setMessage(null);
    try {
      const { info } = await api<{ info: LinkInfo }>("/api/lookup/link", { method: "POST", body: { url }, token: await getToken() });
      onFound(info);
      if (info.price !== null) setMessage({ kind: "ok", text: `Fandt ${formatPrice(info.price)} hos ${info.store}.` });
      else if (info.currency) setMessage({ kind: "ok", text: `Prisen står i ${info.currency}, så den er ikke indsat. Skriv den selv.` });
      else setMessage({ kind: "ok", text: "Hentede titel og billede, men fandt ingen pris på siden." });
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof ApiError ? e.message : "Kunne ikke hente fra linket." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1">
      <button type="button" className="btn-secondary" disabled={busy || !url.trim()} onClick={() => void run()}>
        {busy ? "Henter…" : "Hent oplysninger fra link"}
      </button>
      {message && (
        <p role={message.kind === "error" ? "alert" : "status"} className={`text-sm ${message.kind === "error" ? "text-red-700" : "text-stone-600"}`}>
          {message.text}
        </p>
      )}
    </div>
  );
}

interface Offer {
  store: string;
  price: number;
  url: string | null;
}

interface CheapestResponse {
  offers: Offer[];
  searchSuggestionsHtml: string | null;
  sources: { title: string; url: string }[];
}

/**
 * AI price search (Gemini with Google Search). Results live only in this component: Google's terms forbid
 * storing them, so they are never saved. The owner chooses whether to copy a price into the form.
 */
export function CheapestPanel({
  title,
  url,
  onUsePrice,
}: {
  title: string;
  url: string;
  onUsePrice: (price: number) => void;
}) {
  const capabilities = useCapabilities();
  const { getToken } = useAuth();
  const [open, setOpen] = useState(false);
  const [adult, setAdult] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<CheapestResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!capabilities?.cheapest) return null;

  async function search() {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      setResult(
        await api<CheapestResponse>("/api/lookup/cheapest", {
          method: "POST",
          body: { title, url: url || null, confirmAdult: adult },
          token: await getToken(),
        }),
      );
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Prissøgningen mislykkedes.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-stone-200 bg-stone-50 p-3">
      <button type="button" className="btn-secondary" aria-expanded={open} onClick={() => setOpen(!open)}>
        ✨ Find billigste pris med AI
      </button>

      {open && (
        <div className="space-y-3 text-sm">
          <p className="text-stone-600">
            Søger efter laveste pris i danske webshops med Gemini og Google Søgning. Svaret er et <strong>forslag</strong> og kan
            være forkert, så tjek altid prisen i butikken. Resultatet gemmes ikke.
          </p>
          <label className="flex items-start gap-2 text-stone-700">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-rose-600" checked={adult} onChange={(e) => setAdult(e.target.checked)} />
            <span>Jeg er mindst 18 år (Googles vilkår for AI-søgning kræver det)</span>
          </label>
          <button type="button" className="btn-primary" disabled={busy || !adult || !title.trim()} onClick={() => void search()}>
            {busy ? "Søger…" : "Søg efter laveste pris"}
          </button>
          {!title.trim() && <p className="text-stone-500">Skriv først, hvad du ønsker dig.</p>}
          {error && (
            <p role="alert" className="text-red-700">
              {error}
            </p>
          )}

          {result && (
            <div className="space-y-3">
              {result.offers.length === 0 ? (
                <p className="text-stone-600">Fandt ingen pålidelige priser. Prøv at gøre navnet mere præcist.</p>
              ) : (
                <ul className="space-y-2">
                  {result.offers.map((offer) => (
                    <li key={`${offer.store}-${offer.price}`} className="flex items-center justify-between gap-3 rounded-lg border border-stone-200 bg-white px-3 py-2">
                      <div className="min-w-0">
                        <div className="font-medium text-stone-900">{formatPrice(offer.price)}</div>
                        <div className="truncate text-stone-500">
                          {offer.url ? (
                            <a href={offer.url} target="_blank" rel="noreferrer noopener nofollow" className="underline">
                              {offer.store}
                            </a>
                          ) : (
                            offer.store
                          )}
                        </div>
                      </div>
                      <button type="button" className="btn-secondary shrink-0" onClick={() => onUsePrice(offer.price)}>
                        Brug prisen
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {result.sources.length > 0 && (
                <p className="text-xs text-stone-500">
                  Kilder:{" "}
                  {result.sources.map((source, index) => (
                    <span key={source.url}>
                      {index > 0 && ", "}
                      <a href={source.url} target="_blank" rel="noreferrer noopener nofollow" className="underline">
                        {source.title}
                      </a>
                    </span>
                  ))}
                </p>
              )}
              {result.searchSuggestionsHtml && (
                // Google requires its search suggestions to be shown with the results. The sandbox stops the snippet running scripts.
                <iframe
                  title="Google-søgeforslag"
                  sandbox="allow-popups allow-popups-to-escape-sandbox"
                  srcDoc={result.searchSuggestionsHtml}
                  className="h-20 w-full rounded-lg border border-stone-200 bg-white"
                />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
