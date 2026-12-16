import type { Metadata } from "next";
import { PeopleSearch } from "@/components/people-search";

export const metadata: Metadata = {
  title: "Find en person",
  description: "Søg efter en person og se de ønskelister, de har valgt at dele offentligt.",
  robots: { index: false },
};

export default function SearchPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Find en person</h1>
        <p className="mt-2 text-stone-600">
          Søg på et navn, se personens ønskelister og reservér en gave, uden at du skal oprette en bruger.
        </p>
      </div>
      <PeopleSearch />
    </div>
  );
}
