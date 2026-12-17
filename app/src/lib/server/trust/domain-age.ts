import net from "node:net";
import type { SiteFact } from "@/lib/domain";

const RDAP_BASE = "https://rdap.org/domain/";
const USER_AGENT = "GiveItToMePlz/1.0 (+https://giveittomeplz.dk)";
const RDAP_TIMEOUT_MS = 5000;
const DAY_MS = 86_400_000;
const DOMAIN_PATTERN = /^(?:[a-z0-9-]{1,63}\.)+[a-z0-9-]{2,63}$/;

/** Turns a registration date into one fact. Pure, for testing. */
export function domainAgeFact(registeredAt: Date | null, now: number): SiteFact {
  if (!registeredAt || Number.isNaN(registeredAt.getTime()) || registeredAt.getTime() > now) {
    return { key: "domainAgeUnknown", tone: "neutral" };
  }
  const days = Math.floor((now - registeredAt.getTime()) / DAY_MS);
  if (days < 90) return { key: "domainVeryNew", tone: "bad", params: { days } };
  if (days < 365) return { key: "domainNew", tone: "bad", params: { months: Math.max(3, Math.floor(days / 30.4)) } };
  const years = Math.floor(days / 365.25);
  if (years >= 3) return { key: "domainEstablished", tone: "good", params: { years } };
  return { key: "domainAge", tone: "neutral", params: { years } };
}

/** Pulls the registration date out of an RDAP domain response. */
export function registrationDate(rdap: unknown): Date | null {
  const events = (rdap as { events?: { eventAction?: unknown; eventDate?: unknown }[] } | null)?.events;
  if (!Array.isArray(events)) return null;
  const event = events.find((entry) => entry?.eventAction === "registration" && typeof entry.eventDate === "string");
  return event ? new Date(event.eventDate as string) : null;
}

/**
 * Looks up when a domain was registered. Only the registrable domain name is sent, to fixed hosts, so there is no way
 * to steer these requests elsewhere. .dk has no public RDAP service, so it uses Punktum dk's public whois instead.
 * Never throws: failures give an "unknown" fact.
 */
export async function domainAgeFor(
  registrable: string | null,
  now: number,
  fetchImpl: typeof fetch = fetch,
  whoisImpl: typeof dkWhois = dkWhois,
): Promise<SiteFact> {
  const unknown: SiteFact = { key: "domainAgeUnknown", tone: "neutral" };
  if (!registrable || !DOMAIN_PATTERN.test(registrable)) return unknown;
  try {
    if (registrable.endsWith(".dk")) return domainAgeFact(dkRegistrationDate(await whoisImpl(registrable)), now);

    const response = await fetchImpl(`${RDAP_BASE}${encodeURIComponent(registrable)}`, {
      // rdap.org refuses clients that do not identify themselves.
      headers: { accept: "application/rdap+json, application/json", "user-agent": USER_AGENT },
      redirect: "follow",
      signal: AbortSignal.timeout(RDAP_TIMEOUT_MS),
    });
    if (!response.ok) return unknown;
    return domainAgeFact(registrationDate(await response.json()), now);
  } catch {
    return unknown;
  }
}

/** Pulls "Registered: 1996-05-20" out of a Punktum dk whois answer. */
export function dkRegistrationDate(whois: string): Date | null {
  const match = /^Registered:\s+(\d{4}-\d{2}-\d{2})\s*$/m.exec(whois);
  return match ? new Date(`${match[1]}T00:00:00Z`) : null;
}

/** Asks Punktum dk's public whois (port 43) about one .dk domain. */
export function dkWhois(domain: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = net.connect({ host: "whois.punktum.dk", port: 43 });
    const chunks: Buffer[] = [];
    socket.setTimeout(RDAP_TIMEOUT_MS, () => socket.destroy(new Error("whois timeout")));
    socket.on("connect", () => socket.write(`${domain}\r\n`));
    socket.on("data", (chunk: Buffer) => {
      chunks.push(chunk);
      // The answer is small; a runaway server must not make us buffer without limit.
      if (Buffer.concat(chunks).length > 20_000) socket.destroy(new Error("whois answer too large"));
    });
    socket.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    socket.on("error", reject);
  });
}
