import { AuthProvider } from "@/components/auth-provider";
import { SiteHeader } from "@/components/site-header";
import { Grimoire } from "@/components/grimoire";
import { EFFECTS, PLANTS } from "@/lib/plants";

export default function Home() {
  return (
    <AuthProvider>
      <div id="top" className="flex min-h-screen flex-col">
        <SiteHeader />

        <main className="flex-1">
          {/* Hero */}
          <section className="relative overflow-hidden">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/40 to-transparent" />
            <div className="mx-auto max-w-7xl px-4 pb-10 pt-14 text-center sm:px-6 sm:pt-20">
              <p className="text-[11px] font-semibold uppercase tracking-[0.42em] text-gold/80">
                The Elder Scrolls IV · Oblivion
              </p>
              <h1 className="mx-auto mt-4 max-w-4xl font-display text-4xl font-semibold leading-[1.08] tracking-tight text-parchment sm:text-5xl lg:text-6xl">
                Every flora ingredient in Oblivion,{" "}
                <span className="bg-gradient-to-b from-[#f7dfa6] via-[#e3b65c] to-[#a9782a] bg-clip-text text-transparent">
                  matched to its real-world twin.
                </span>
              </h1>
              <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-parchment/65 sm:text-lg">
                From Alkanet to Wormwood — flip each card to leave Cyrodiil behind and meet the
                actual plant (or fungus) that shares its look and its lore. Sign in to keep a
                grimoire of your favorites.
              </p>

              <dl className="mx-auto mt-9 grid max-w-xl grid-cols-3 gap-3 sm:gap-6">
                {[
                  { label: "Flora specimens", short: "Flora", value: PLANTS.length },
                  { label: "Real-world twins", short: "Real twins", value: PLANTS.length },
                  { label: "Alchemy effects", short: "Effects", value: EFFECTS.length },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-2xl border border-white/8 bg-white/[0.03] px-2 py-4 backdrop-blur-sm sm:px-3"
                  >
                    <dd className="font-display text-2xl font-semibold text-gold-light sm:text-3xl">
                      {stat.value}
                    </dd>
                    <dt className="mt-1 text-[9px] font-medium uppercase tracking-[0.16em] text-parchment/45 sm:text-[11px] sm:tracking-[0.2em]">
                      <span className="sm:hidden">{stat.short}</span>
                      <span className="hidden sm:inline">{stat.label}</span>
                    </dt>
                  </div>
                ))}
              </dl>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] text-parchment/40">
                <span className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-ember" /> Oblivion side: in-game
                  ingredient &amp; effects
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-moss-light" /> Real side: photo,
                  science &amp; why it matches
                </span>
              </div>
            </div>
          </section>

          <Grimoire />
        </main>

        <footer className="border-t border-white/5 bg-black/25">
          <div className="mx-auto max-w-7xl px-4 py-8 text-center text-xs leading-relaxed text-parchment/40 sm:px-6">
            <p>
              Ingredient data, in-game icons &amp; location notes from{" "}
              <a
                href="https://en.uesp.net/wiki/Oblivion:Ingredients"
                target="_blank"
                rel="noopener noreferrer"
                className="text-parchment/60 underline decoration-gold/30 underline-offset-2 transition hover:text-gold-light"
              >
                the Unofficial Elder Scrolls Pages
              </a>
              . Real-world photographs from Wikimedia Commons via Wikipedia, under their respective
              licences (credited on each card).
            </p>
            <p className="mt-2">
              An unofficial, non-commercial fan project. The Elder Scrolls IV: Oblivion © Bethesda
              Softworks. Built with Next.js, Supabase &amp; Vercel.
            </p>
          </div>
        </footer>
      </div>
    </AuthProvider>
  );
}
