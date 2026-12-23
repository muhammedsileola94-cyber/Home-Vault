export default function SetupPage() {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="card max-w-lg p-7">
        <h1 className="text-2xl font-bold text-deep">Connect HOMEVAULT to Supabase</h1>
        <p className="mt-2 text-muted">
          The site is running, but it does not know where your records are kept yet. Add these environment
          variables, then deploy again. The README explains where to find each value.
        </p>
        <ul className="mt-4 space-y-2 font-mono text-sm wrap-anywhere">
          <li>NEXT_PUBLIC_SUPABASE_URL</li>
          <li>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</li>
          <li>SUPABASE_SECRET_KEY</li>
        </ul>
      </div>
    </main>
  );
}
