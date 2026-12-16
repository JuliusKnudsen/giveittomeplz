"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { useAuth } from "@/components/auth-provider";
import { SignIn } from "@/components/sign-in";
import { safeNextPath } from "@/lib/redirect";

const HIGHLIGHTS = [
  { icon: "🙋", text: "Kun du skal have en bruger. Dine gæster er med med det samme." },
  { icon: "🎭", text: "Gæster kan reservere gaver, gerne anonymt." },
  { icon: "🚫", text: "Ingen reklamer og ingen betalte placeringer. Dine data bliver aldrig solgt eller givet videre." },
];

function LoginContent() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const next = safeNextPath(useSearchParams().get("next"));

  useEffect(() => {
    if (user) router.replace(next);
  }, [user, next, router]);

  return (
    <div className="mx-auto grid w-full max-w-4xl overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-xl shadow-rose-100/60 md:grid-cols-[1fr_1.1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-rose-600 via-rose-500 to-orange-400 p-8 text-white md:flex">
        <div aria-hidden className="absolute -top-16 -right-16 h-56 w-56 rounded-full bg-white/10" />
        <div aria-hidden className="absolute -bottom-20 -left-10 h-64 w-64 rounded-full bg-white/10" />
        <div className="relative">
          <div className="text-3xl">🎁</div>
          <h2 className="mt-4 text-3xl leading-tight font-bold tracking-tight">Ønskelisten, der bare virker.</h2>
          <p className="mt-2 text-rose-50">Lav en liste, del et link, og lad andre reservere gaver.</p>
        </div>
        <ul className="relative mt-10 space-y-4">
          {HIGHLIGHTS.map((item) => (
            <li key={item.text} className="flex items-start gap-3 text-sm text-rose-50">
              <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/20 text-base">
                {item.icon}
              </span>
              <span className="pt-1">{item.text}</span>
            </li>
          ))}
        </ul>
      </aside>

      <section className="p-6 sm:p-10">
        {loading || user ? (
          <p className="py-16 text-center text-stone-500">{user ? "Sender dig videre…" : "Indlæser…"}</p>
        ) : (
          <SignIn />
        )}
      </section>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<p className="py-16 text-center text-stone-500">Indlæser…</p>}>
      <LoginContent />
    </Suspense>
  );
}
