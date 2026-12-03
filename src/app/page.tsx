export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 py-12 text-center">
      <div className="w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <span className="inline-block rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold tracking-wide text-indigo-700 uppercase">
          NYP SIT Open House 2027
        </span>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
          Discovery Quest
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Phase 0 shared foundation is initialized. Player UI and Admin Dashboard tracks can now develop in parallel.
        </p>
      </div>
    </main>
  );
}
