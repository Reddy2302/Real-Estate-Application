import Link from "next/link";

export function Footer() {
  return (
    <footer className="bg-[#151712] text-white pt-16 pb-8">
      <div className="mx-auto w-[min(1240px,calc(100%-40px))]">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Link href="/" className="inline-flex items-center gap-3 text-white no-underline">
              <span className="grid h-10 w-10 rotate-45 place-items-center border border-[#b8a16a]">
                <span className="-rotate-45 font-serif text-xs text-[#d6c79d]">EH</span>
              </span>
              <span className="flex flex-col leading-none">
                <strong className="text-[15px] tracking-[0.16em]">ESTATEHUB</strong>
                <small className="mt-1.5 text-[9px] tracking-[0.5em] text-[#d6c79d]">ELITE</small>
              </span>
            </Link>
            <p className="mt-5 max-w-sm text-sm leading-7 text-white/60">
              India&apos;s curated real estate marketplace for verified residential homes, luxury developments, Grade-A commercial spaces, and leading listed developers.
            </p>
            <p className="mt-4 text-xs text-white/45">
              Financial metrics displayed on developer profiles reflect company-reported operational disclosures with cited sources and reporting dates.
            </p>
          </div>

          <div className="flex flex-col gap-2.5">
            <strong className="mb-1 text-[10px] uppercase tracking-[0.16em] text-[#d6c79d]">Leading Developers</strong>
            <Link href="/developers/dlf-limited" className="text-xs text-white/70 hover:text-white">DLF Limited</Link>
            <Link href="/developers/lodha-developers" className="text-xs text-white/70 hover:text-white">Lodha Developers</Link>
            <Link href="/developers/godrej-properties" className="text-xs text-white/70 hover:text-white">Godrej Properties</Link>
            <Link href="/developers/prestige-estates" className="text-xs text-white/70 hover:text-white">Prestige Estates Projects</Link>
            <Link href="/developers/oberoi-realty" className="text-xs text-white/70 hover:text-white">Oberoi Realty</Link>
            <Link href="/developers" className="text-xs font-semibold text-[#d6c79d] hover:underline">All Developers →</Link>
          </div>

          <div className="flex flex-col gap-2.5">
            <strong className="mb-1 text-[10px] uppercase tracking-[0.16em] text-[#d6c79d]">Discover</strong>
            <Link href="/search?transactionType=SALE" className="text-xs text-white/70 hover:text-white">Buy Properties</Link>
            <Link href="/search?transactionType=RENT" className="text-xs text-white/70 hover:text-white">Rent Homes</Link>
            <Link href="/projects" className="text-xs text-white/70 hover:text-white">New Projects</Link>
            <Link href="/search?transactionType=COMMERCIAL" className="text-xs text-white/70 hover:text-white">Commercial Spaces</Link>
            <Link href="/search?category=PG" className="text-xs text-white/70 hover:text-white">PG &amp; Co-living</Link>
            <Link href="/agents" className="text-xs text-white/70 hover:text-white">Verified Agents</Link>
          </div>

          <div className="flex flex-col gap-2.5">
            <strong className="mb-1 text-[10px] uppercase tracking-[0.16em] text-[#d6c79d]">Platform</strong>
            <Link href="/dashboard" className="text-xs text-white/70 hover:text-white">My Dashboard</Link>
            <Link href="/post-property" className="text-xs text-white/70 hover:text-white">Post a Property</Link>
            <Link href="/insights" className="text-xs text-white/70 hover:text-white">Market Insights</Link>
            <Link href="/contact" className="text-xs text-white/70 hover:text-white">Contact Support</Link>
            <Link href="/login" className="text-xs text-white/70 hover:text-white">Sign In</Link>
            <Link href="/register" className="text-xs text-white/70 hover:text-white">Create Account</Link>
          </div>
        </div>

        <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-white/45">
          <span>© 2026 EstateHub Elite. All rights reserved.</span>
          <div className="flex gap-6">
            <Link href="/privacy" className="hover:text-white">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-white">Terms of Service</Link>
            <Link href="/sitemap.xml" className="hover:text-white">Sitemap</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
