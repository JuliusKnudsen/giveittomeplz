const plain = (text: string) => text.toLowerCase().replace(/^www\./, "").replace(/[^\p{L}\p{N}]/gu, "");

/**
 * Shops often end the page title with their own name ("GTA VI (PS5) - POWER.dk"). That is not part of the product, and
 * it steers a price search towards that one shop. Only an ending that is exactly the shop's name or address is removed.
 */
export function withoutShopName(title: string, pageUrl: string | null, siteName: string | null = null): string {
  const names = new Set<string>();
  if (siteName) names.add(plain(siteName));
  try {
    const host = new URL(pageUrl ?? "").hostname.replace(/^www\./, "");
    names.add(plain(host));
    names.add(plain(host.split(".").at(-2) ?? ""));
  } catch {
    // Without a usable address only the site name can be recognised.
  }
  names.delete("");

  const match = /^(.*\S)\s+[-–—|·•]\s+(.+?)\s*$/.exec(title);
  return match && names.has(plain(match[2])) ? match[1] : title;
}
