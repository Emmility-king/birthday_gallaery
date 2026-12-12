import Navbar from "@/components/Navbar";
import { frames } from "@/lib/frames";

export default function TimelinePage() {
  return (
    <main className="min-h-screen px-6 pb-20 pt-28">
      <Navbar />
      <section className="mx-auto max-w-5xl">
        <p className="text-[10px] tracking-[0.35em] text-gold">THE COLLECTION</p>
        <h1 className="mt-3 font-display text-5xl text-white">Timeline</h1>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {frames.map((frame) => (
            <article key={frame.title} className="overflow-hidden rounded-2xl border border-white/10 bg-panel">
              <img src={frame.picture} alt={frame.title} className="h-52 w-full object-cover object-top" />
              <div className="p-5">
                <p className="text-[10px] tracking-widest text-gold">{frame.date}</p>
                <h2 className="mt-2 font-display text-xl text-white">{frame.title}</h2>
                <p className="mt-2 text-sm leading-6 text-white/60">{frame.note}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
