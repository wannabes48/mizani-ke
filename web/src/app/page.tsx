import { ArrowRight, Scale, Recycle, FileCheck, Smartphone, Truck } from "lucide-react";

export default function LandingPage() {
  return (
    <main>
      <SiteNav />
      <Hero />
      <ProblemStrip />
      <LoopSection />
      <AudienceSection />
      <TrustSection />
      <FinalCta />
      <SiteFooter />
    </main>
  );
}

/* ---------------------------------- Nav ---------------------------------- */

function SiteNav() {
  return (
    <header className="sticky top-0 z-20 bg-kraft/95 backdrop-blur-sm border-b border-ledger-ink/10">
      <nav className="max-w-6xl mx-auto flex items-center justify-between px-6 py-4">
        <span className="font-serif text-lg tracking-[0.2em] text-ledger-ink">
          MIZANI
        </span>
        <div className="hidden md:flex items-center gap-8 font-sans text-sm text-ledger-ink/80">
          <a href="#how-it-works" className="hover:text-ledger-ink transition-colors">
            How it works
          </a>
          <a href="#who-its-for" className="hover:text-ledger-ink transition-colors">
            Who it&apos;s for
          </a>
          <a href="#trust" className="hover:text-ledger-ink transition-colors">
            Data and trust
          </a>
        </div>
        <a
          href="/login"
          className="inline-flex items-center gap-1.5 bg-crate-blue hover:bg-crate-blue-dark text-white text-sm font-medium px-4 py-2 rounded-md transition-colors"
        >
          Get started
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </a>
      </nav>
    </header>
  );
}

/* ---------------------------------- Hero ---------------------------------- */

function Hero() {
  return (
    <section className="max-w-6xl mx-auto px-6 pt-20 pb-24 grid md:grid-cols-[1.1fr_0.9fr] gap-16 items-center">
      <div>
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-scrap-rust mb-6">
          Collection &middot; Scoring &middot; Compliance &middot; Resale
        </p>
        <h1 className="font-serif text-5xl md:text-6xl leading-[1.05] text-ledger-ink mb-6">
          Every kilo has a paper trail.
        </h1>
        <p className="text-lg text-ledger-ink/75 leading-relaxed max-w-xl mb-10">
          Mizani turns every sale a waste picker or aggregator makes into a
          verified record — the same record a lender uses to extend credit, a
          manufacturer uses to prove compliance, and a recycler uses to plan
          the next pickup.
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <a
            href="/login"
            className="inline-flex items-center gap-2 bg-crate-blue hover:bg-crate-blue-dark text-white font-medium px-6 py-3 rounded-md transition-colors"
          >
            Log your first collection
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </a>
          <a
            href="#how-it-works"
            className="text-ledger-ink/70 hover:text-ledger-ink font-medium px-2 py-3 transition-colors"
          >
            See how scoring works
          </a>
        </div>
      </div>

      <HeroTicket />
    </section>
  );
}

/* A single collection-event ticket, rendered as the hero's visual anchor —
   the actual unit of data the whole product is built on, shown before any
   explanation of it. */
function HeroTicket() {
  return (
    <div className="ticket-card px-6 pt-6 pb-10 shadow-[0_1px_2px_rgba(34,32,27,0.08)] rotate-[1.5deg]">
      <div className="flex items-start justify-between mb-5">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-widest text-ledger-ink/50 mb-1">
            Collection event
          </p>
          <p className="font-serif text-lg text-ledger-ink">Kariobangi, Nairobi</p>
        </div>
        <span className="stamp-badge stamp-badge--verified">Verified</span>
      </div>

      <dl className="space-y-3 font-mono text-sm">
        <Row label="Material" value="HDPE, PET" />
        <Row label="Weight" value="184.5 kg" />
        <Row label="Paid" value="KES 9,040" />
        <Row label="Buyer" value="Ridge Recyclers Ltd" />
      </dl>

      <div className="mt-6 pt-5 border-t border-dashed border-ledger-ink/20 flex items-center justify-between">
        <span className="font-mono text-[10px] uppercase tracking-widest text-ledger-ink/50">
          Score impact
        </span>
        <span className="font-mono text-sm text-bale-green">+2 pts</span>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between">
      <dt className="text-ledger-ink/50">{label}</dt>
      <dd className="text-ledger-ink">{value}</dd>
    </div>
  );
}

/* ------------------------------ Problem strip ------------------------------ */

function ProblemStrip() {
  return (
    <section className="bg-ledger-ink text-kraft">
      <div className="max-w-6xl mx-auto px-6 py-14 grid md:grid-cols-3 gap-10">
        <Stat
          value="< 15%"
          copy="of e-waste in Kenya is formally recycled — most of it moves through informal networks no lender or regulator can see."
        />
        <Stat
          value="0"
          copy="transaction history most waste pickers and aggregators have, despite years of consistent, real sales — because it happened in cash."
        />
        <Stat
          value="1 record"
          copy="is all it takes to change that. Every collection event Mizani logs becomes evidence — for financing, for compliance, for planning."
        />
      </div>
    </section>
  );
}

function Stat({ value, copy }: { value: string; copy: string }) {
  return (
    <div>
      <p className="font-serif text-4xl mb-3">{value}</p>
      <p className="text-sm text-kraft/75 leading-relaxed">{copy}</p>
    </div>
  );
}

/* -------------------------------- Loop section -------------------------------- */

const LOOP_STEPS = [
  {
    label: "Collect",
    detail: "A picker or aggregator logs a sale — material, weight, price, buyer.",
    icon: Recycle,
  },
  {
    label: "Score",
    detail: "The event feeds a transparent score built on volume, frequency, and tenure.",
    icon: Scale,
  },
  {
    label: "Comply",
    detail: "Verified events roll up into a manufacturer's EPR compliance report.",
    icon: FileCheck,
  },
  {
    label: "Resell",
    detail: "E-waste devices get a data-wipe certificate and a resale valuation.",
    icon: Smartphone,
  },
];

function LoopSection() {
  return (
    <section id="how-it-works" className="max-w-6xl mx-auto px-6 py-24">
      <div className="max-w-2xl mb-14">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-scrap-rust mb-4">
          How it works
        </p>
        <h2 className="font-serif text-3xl text-ledger-ink mb-4">
          One record, four ways to use it.
        </h2>
        <p className="text-ledger-ink/70 leading-relaxed">
          Mizani isn&apos;t four separate apps bolted together. It&apos;s one
          collection event, structured once, read differently depending on
          who's asking.
        </p>
      </div>

      <ol className="grid md:grid-cols-4 gap-6">
        {LOOP_STEPS.map((step, i) => (
          <li key={step.label} className="relative">
            <div className="ticket-card px-5 pt-5 pb-9 h-full">
              <span className="font-mono text-[10px] text-ledger-ink/40">
                {String(i + 1).padStart(2, "0")}
              </span>
              <step.icon
                className="w-6 h-6 text-crate-blue my-4"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <p className="font-serif text-lg text-ledger-ink mb-2">
                {step.label}
              </p>
              <p className="text-sm text-ledger-ink/65 leading-relaxed">
                {step.detail}
              </p>
            </div>
            {i < LOOP_STEPS.length - 1 && (
              <ArrowRight
                className="hidden md:block absolute top-1/2 -right-4 -translate-y-1/2 w-4 h-4 text-ledger-ink/30"
                aria-hidden="true"
              />
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ------------------------------ Audience section ------------------------------ */

const AUDIENCES = [
  {
    title: "Aggregators and pickers",
    copy: "Every sale you log builds a history. That history is what a lender uses to offer you financing for a truck, a baler, or a better price on your next sack of PET.",
    cta: "Start logging collections",
    icon: Truck,
    href: "/login"
  },
  {
    title: "Recyclers",
    copy: "Close the loop by verifying incoming manifests. Track the materials you receive and optionally assign volume to specific producer obligations.",
    cta: "Verify incoming manifests",
    icon: Recycle,
    href: "/recycler/verify"
  },
  {
    title: "Manufacturers",
    copy: "Your EPR obligations are only as good as your evidence. Mizani rolls up verified collection events into a report you can hand to a regulator without a spreadsheet.",
    cta: "See the compliance module",
    icon: FileCheck,
    href: "/manufacturer/onboarding"
  },
  {
    title: "Lenders",
    copy: "A score built from real, verified transactions — not a guess. Every factor is explainable, so you can underwrite with confidence instead of a black box.",
    cta: "Request lender access",
    icon: Scale,
    href: "/login"
  },
];

function AudienceSection() {
  return (
    <section id="who-its-for" className="bg-surface border-y border-ledger-ink/10">
      <div className="max-w-6xl mx-auto px-6 py-24">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-scrap-rust mb-4">
          Who it&apos;s for
        </p>
        <h2 className="font-serif text-3xl text-ledger-ink mb-14 max-w-xl">
          Built for the three sides of the same transaction.
        </h2>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-px bg-ledger-ink/10">
          {AUDIENCES.map((a) => (
            <div key={a.title} className="bg-surface px-7 py-8">
              <a.icon
                className="w-6 h-6 text-crate-blue mb-5"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <p className="font-serif text-xl text-ledger-ink mb-3">{a.title}</p>
              <p className="text-sm text-ledger-ink/65 leading-relaxed mb-6">
                {a.copy}
              </p>
              <a
                href={a.href}
                className="text-sm font-medium text-crate-blue hover:text-crate-blue-dark inline-flex items-center gap-1.5"
              >
                {a.cta}
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* --------------------------------- Trust section --------------------------------- */

function TrustSection() {
  return (
    <section id="trust" className="max-w-6xl mx-auto px-6 py-24">
      <div className="grid md:grid-cols-2 gap-16 items-start">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-scrap-rust mb-4">
            Data and trust
          </p>
          <h2 className="font-serif text-3xl text-ledger-ink mb-5">
            A record that can&apos;t be quietly edited.
          </h2>
          <p className="text-ledger-ink/70 leading-relaxed">
            Once a collection event is logged, it stays logged. Corrections
            are new entries that reference the original, never silent
            overwrites — so a lender, a regulator, or an aggregator checking
            their own history can trust what they're looking at.
          </p>
        </div>

        <dl className="space-y-6">
          <TrustRow
            term="Append-only ledger"
            def="Every transaction is a new row. Nothing is edited in place, including corrections."
          />
          <TrustRow
            term="Explainable scoring"
            def="Four weighted, disclosed factors — never a black-box number a lender has to take on faith."
          />
          <TrustRow
            term="Role-scoped access"
            def="A lender sees a score and its factors. A lender never sees the raw collection events behind it."
          />
        </dl>
      </div>
    </section>
  );
}

function TrustRow({ term, def }: { term: string; def: string }) {
  return (
    <div className="border-l-2 border-crate-blue pl-5">
      <dt className="font-serif text-lg text-ledger-ink mb-1">{term}</dt>
      <dd className="text-sm text-ledger-ink/65 leading-relaxed">{def}</dd>
    </div>
  );
}

/* ---------------------------------- Final CTA ---------------------------------- */

function FinalCta() {
  return (
    <section id="get-started" className="bg-ledger-ink text-kraft">
      <div className="max-w-6xl mx-auto px-6 py-24 text-center">
        <h2 className="font-serif text-4xl mb-5">
          Start with the next kilo you collect.
        </h2>
        <p className="text-kraft/70 max-w-lg mx-auto mb-10 leading-relaxed">
          No paperwork to fill out first. Sign up with a phone number, log
          your first collection, and see your score the same day.
        </p>
        <a
          href="/login"
          className="inline-flex items-center gap-2 bg-kraft text-ledger-ink hover:bg-white font-medium px-7 py-3.5 rounded-md transition-colors"
        >
          Create your account
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}

/* ---------------------------------- Footer ---------------------------------- */

function SiteFooter() {
  return (
    <footer className="bg-kraft border-t border-ledger-ink/10">
      <div className="max-w-6xl mx-auto px-6 py-10 flex flex-col md:flex-row items-center justify-between gap-4">
        <span className="font-serif text-sm tracking-[0.2em] text-ledger-ink/70">
          MIZANI
        </span>
        <p className="font-mono text-xs text-ledger-ink/50">
          Nairobi, Kenya
        </p>
      </div>
    </footer>
  );
}
