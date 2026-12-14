"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, LayoutDashboard, Menu, User, X } from "lucide-react";
import { getStoredUser, type StoredUser } from "@/lib/api";

type NavbarProps = {
  transparentOnTop?: boolean;
};

export function Navbar({ transparentOnTop = false }: NavbarProps) {
  const [scrolled, setScrolled] = useState(!transparentOnTop);
  const [menuOpen, setMenuOpen] = useState(false);
  const [user, setUser] = useState<StoredUser | null>(null);

  useEffect(() => {
    const syncTimer = window.setTimeout(() => setUser(getStoredUser()), 0);
    if (!transparentOnTop) {
      return () => window.clearTimeout(syncTimer);
    }
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.clearTimeout(syncTimer);
      window.removeEventListener("scroll", onScroll);
    };
  }, [transparentOnTop]);

  const navClass = transparentOnTop
    ? `fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
        scrolled
          ? "h-[76px] bg-[#171815]/95 backdrop-blur-md border-b border-[#d6c79d]/20 shadow-lg"
          : "h-[88px] bg-gradient-to-b from-black/65 to-transparent border-b border-white/10"
      } text-white`
    : "sticky top-0 z-50 h-[76px] bg-[#171815] text-white border-b border-[#d6c79d]/20 shadow-md";

  return (
    <header className={navClass}>
      <div className="mx-auto flex h-full w-[min(1360px,calc(100%-36px))] items-center gap-5">
        <Link href="/" className="flex shrink-0 items-center gap-3 text-white no-underline" aria-label="EstateHub Elite home">
          <span className="grid h-10 w-10 rotate-45 place-items-center border border-[#b8a16a]">
            <span className="-rotate-45 font-serif text-xs tracking-tight text-[#d6c79d]">EH</span>
          </span>
          <span className="flex flex-col leading-none">
            <strong className="text-[15px] tracking-[0.16em]">ESTATEHUB</strong>
            <small className="mt-1.5 text-[9px] tracking-[0.5em] text-[#d6c79d]">ELITE</small>
          </span>
        </Link>

        <nav className="ml-auto hidden items-center gap-5 xl:flex" aria-label="Primary navigation">
          <Link href="/search?transactionType=SALE" className="text-[11px] font-bold uppercase tracking-[0.09em] text-white/90 hover:text-[#d6c79d]">
            Buy
          </Link>
          <Link href="/search?transactionType=RENT" className="text-[11px] font-bold uppercase tracking-[0.09em] text-white/90 hover:text-[#d6c79d]">
            Rent
          </Link>
          <Link href="/developers" className="text-[11px] font-bold uppercase tracking-[0.09em] text-white/90 hover:text-[#d6c79d]">
            Developers
          </Link>
          <Link href="/projects" className="text-[11px] font-bold uppercase tracking-[0.09em] text-white/90 hover:text-[#d6c79d]">
            Projects
          </Link>
          <Link href="/search?transactionType=COMMERCIAL" className="text-[11px] font-bold uppercase tracking-[0.09em] text-white/90 hover:text-[#d6c79d]">
            Commercial
          </Link>
          <Link href="/search?category=PG" className="text-[11px] font-bold uppercase tracking-[0.09em] text-white/90 hover:text-[#d6c79d]">
            PG / Co-living
          </Link>
          <Link href="/agents" className="text-[11px] font-bold uppercase tracking-[0.09em] text-white/90 hover:text-[#d6c79d]">
            Agents
          </Link>
          <Link href="/insights" className="text-[11px] font-bold uppercase tracking-[0.09em] text-white/90 hover:text-[#d6c79d]">
            Insights
          </Link>
        </nav>

        <div className="ml-auto hidden items-center gap-3 md:flex xl:ml-3">
          {user ? (
            <Link
              href="/dashboard"
              className="inline-flex h-10 items-center gap-2 rounded-sm border border-white/20 bg-white/10 px-3.5 text-xs font-bold tracking-wide text-white hover:border-[#d6c79d]"
            >
              <LayoutDashboard size={14} className="text-[#d6c79d]" />
              <span>{user.name.split(" ")[0]}</span>
            </Link>
          ) : (
            <Link
              href="/login"
              className="inline-flex h-10 items-center gap-1.5 px-3 text-xs font-bold uppercase tracking-wider text-white/90 hover:text-[#d6c79d]"
            >
              <User size={14} /> Login
            </Link>
          )}
          <Link
            href="/post-property"
            className="inline-flex h-10 items-center gap-2 border border-[#d6c79d]/75 bg-[#b8a16a]/15 px-4 text-[11px] font-bold uppercase tracking-[0.08em] text-white transition hover:bg-[#b8a16a] hover:text-[#171815]"
          >
            Post Property <ArrowRight size={14} />
          </Link>
        </div>

        <button
          type="button"
          className="ml-auto grid h-10 w-10 place-items-center text-white xl:hidden md:ml-2"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          aria-expanded={menuOpen}
        >
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {menuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="flex flex-col gap-3 border-b border-[#d6c79d]/20 bg-[#171815] px-6 py-5 text-white shadow-2xl xl:hidden"
        >
          <Link href="/" onClick={() => setMenuOpen(false)} className="text-xs font-bold uppercase tracking-widest">
            Home
          </Link>
          <Link href="/search?transactionType=SALE" onClick={() => setMenuOpen(false)} className="text-xs font-bold uppercase tracking-widest">
            Buy Properties
          </Link>
          <Link href="/search?transactionType=RENT" onClick={() => setMenuOpen(false)} className="text-xs font-bold uppercase tracking-widest">
            Rent Properties
          </Link>
          <Link href="/developers" onClick={() => setMenuOpen(false)} className="text-xs font-bold uppercase tracking-widest text-[#d6c79d]">
            India&apos;s Leading Developers
          </Link>
          <Link href="/projects" onClick={() => setMenuOpen(false)} className="text-xs font-bold uppercase tracking-widest">
            New Projects
          </Link>
          <Link href="/search?transactionType=COMMERCIAL" onClick={() => setMenuOpen(false)} className="text-xs font-bold uppercase tracking-widest">
            Commercial
          </Link>
          <Link href="/search?category=PG" onClick={() => setMenuOpen(false)} className="text-xs font-bold uppercase tracking-widest">
            PG &amp; Co-living
          </Link>
          <Link href="/agents" onClick={() => setMenuOpen(false)} className="text-xs font-bold uppercase tracking-widest">
            Verified Agents
          </Link>
          <Link href="/insights" onClick={() => setMenuOpen(false)} className="text-xs font-bold uppercase tracking-widest">
            Market Insights
          </Link>
          <div className="mt-2 flex flex-wrap gap-3 border-t border-white/10 pt-4">
            {user ? (
              <Link
                href="/dashboard"
                onClick={() => setMenuOpen(false)}
                className="rounded-sm bg-white/10 px-4 py-2.5 text-xs font-bold uppercase tracking-wider"
              >
                Dashboard ({user.name.split(" ")[0]})
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-sm border border-white/25 px-4 py-2.5 text-xs font-bold uppercase tracking-wider"
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-sm border border-white/25 px-4 py-2.5 text-xs font-bold uppercase tracking-wider"
                >
                  Register
                </Link>
              </>
            )}
            <Link
              href="/post-property"
              onClick={() => setMenuOpen(false)}
              className="rounded-sm bg-[#b8a16a] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#171815]"
            >
              Post Property
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
