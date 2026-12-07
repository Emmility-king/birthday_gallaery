import Navbar from "@/components/Navbar";

export default function LetterPage() {
  return (
    <main className="min-h-screen px-6 pb-20 pt-28">
      <Navbar />
      <section className="mx-auto max-w-2xl rounded-2xl border border-white/10 bg-panel/70 p-8 sm:p-12">
        <p className="text-[10px] tracking-[0.35em] text-gold">BIRTHDAY LETTER</p>
        <h1 className="mt-4 font-display text-4xl text-white sm:text-5xl">For Micheal</h1>
        <div className="mt-8 space-y-5 text-sm leading-8 text-white/70">
          <p>Some moments do not need grand entrances. They become precious quietly, through light, laughter, and the people beside us.</p>
          <p>This little museum holds a few of those moments: places we went, ordinary afternoons we kept, and memories that continue to glow.</p>
          <p>May this next year bring you more reasons to pause, look closer, and remember how loved and celebrated you are.</p>
          <p className="pt-4 font-display text-xl text-gold">With love</p>
        </div>
      </section>
    </main>
  );
}
