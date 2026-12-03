import Link from "next/link";

export default function ListNotFound() {
  return (
    <div className="card mx-auto max-w-md text-center">
      <h1 className="text-xl font-semibold">Vi kunne ikke finde den liste</h1>
      <p className="mt-2 text-stone-600">Linket er måske forkert, eller listen er blevet slettet eller gjort privat.</p>
      <Link href="/" className="btn-secondary mt-4">
        Til forsiden
      </Link>
    </div>
  );
}
