/* eslint-disable @next/next/no-img-element -- images are arbitrary user-supplied URLs, so next/image optimisation does not apply */
export function WishImage({ src, alt }: { src: string | null; alt: string }) {
  if (!src) {
    return (
      <div aria-hidden className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-2xl">
        🎁
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      className="h-20 w-20 shrink-0 rounded-xl border border-stone-200 bg-white object-contain"
    />
  );
}
