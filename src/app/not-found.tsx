import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <h1 className="text-2xl font-bold text-deep">We could not find that</h1>
        <p className="mt-2 text-muted">The page does not exist, or the record belongs to someone else.</p>
        <Link href="/" className="btn btn-primary mt-6">Go to the dashboard</Link>
      </div>
    </main>
  );
}
