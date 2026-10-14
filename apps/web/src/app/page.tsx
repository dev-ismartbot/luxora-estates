import { ServiceStatus } from '@/components/service-status';

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-7xl flex-col px-6 py-10 sm:px-12">
      <header className="border-b border-white/10 pb-8">
        <span className="text-sm font-semibold tracking-[0.3em]">LUXORA ESTATES</span>
      </header>
      <section className="flex flex-1 flex-col justify-center py-24">
        <p className="mb-6 text-xs tracking-[0.25em] text-amber uppercase">A new perspective</p>
        <h1 className="max-w-4xl text-5xl leading-tight tracking-tight sm:text-7xl">
          A considered place to live.
        </h1>
        <p className="mt-8 max-w-xl text-lg leading-relaxed text-muted">
          Exceptional homes. Thoughtful choices. The marketplace experience is taking shape.
        </p>
      </section>
      <footer className="flex flex-col justify-between gap-4 border-t border-white/10 pt-6 sm:flex-row">
        <span className="text-sm text-muted">Luxora Estates</span>
        <ServiceStatus />
      </footer>
    </main>
  );
}
