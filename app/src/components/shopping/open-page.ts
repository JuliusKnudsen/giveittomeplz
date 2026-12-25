/**
 * Goes to or from a shared list with a full page load instead of a client-side navigation. On purpose: Google Analytics records
 * addresses, and a list's address is its key, so statistics and lists must never live in the same page load (see analytics.tsx).
 */
export function openPage(path: string) {
  window.location.assign(path);
}
