"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Navbar() {
  const [scrolled, setScrolled]         = useState(false);
  const [mobileOpen, setMobileOpen]     = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [user, setUser]                 = useState<{ username: string; display_name?: string; avatar_url?: string } | null>(null);
  const dropdownRef                     = useRef<HTMLDivElement>(null);
  const pathname                        = usePathname();

  /* ── Read user from localStorage (populated by login/register) ── */
  useEffect(() => {
    const stored = localStorage.getItem("cf_user");
    if (stored) {
      try { setUser(JSON.parse(stored)); } catch {}
    }
  }, [pathname]); // re-run on route change so navbar updates after login

  /* ── Scroll shadow ── */
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 30);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /* ── Close dropdown on outside click ── */
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("cf_token");
    localStorage.removeItem("cf_user");
    setUser(null);
    setDropdownOpen(false);
    window.location.href = "/";
  };

  const isActive = (path: string) =>
    pathname === path ? "nav-link active" : "nav-link";

  const initials = user
    ? (user.display_name || user.username).slice(0, 2).toUpperCase()
    : "";

  return (
    <>
      <nav
        className="nav"
        style={{
          background: scrolled ? "rgba(2,8,23,0.97)" : "rgba(2,8,23,0.80)",
          borderBottomColor: scrolled
            ? "rgba(37,99,235,0.25)"
            : "rgba(37,99,235,0.12)",
        }}
      >
        <div className="container flex items-center justify-between w-full max-w-7xl mx-auto">

          {/* ── Logo ── */}
          <Link href="/" className="nav-logo gradient-text flex items-center gap-2">
            <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
              <circle cx="16" cy="16" r="14" fill="url(#nb-lg)"/>
              <path d="M10 16l4 4 8-8" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
              <circle cx="16" cy="8" r="2" fill="rgba(255,255,255,0.4)"/>
              <circle cx="24" cy="16" r="2" fill="rgba(255,255,255,0.3)"/>
              <defs>
                <linearGradient id="nb-lg" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#1d4ed8"/><stop offset="1" stopColor="#0ea5e9"/>
                </linearGradient>
              </defs>
            </svg>
            CourseFusion
          </Link>

          {/* ── Desktop Links ── */}
          <div className="hidden md:flex items-center gap-1">
            <Link href="/"            className={isActive("/")}>Home</Link>
            <Link href="/search"      className={isActive("/search")}>Courses</Link>
            <Link href="/challenges"  className={isActive("/challenges")}>Challenges</Link>
            <Link href="/leaderboard" className={isActive("/leaderboard")}>Leaderboard</Link>
            <Link href="/compare"     className={isActive("/compare")}>Compare</Link>
          </div>

          {/* ── Auth Area ── */}
          <div className="flex items-center gap-3">
            {user ? (
              /* Logged-in: avatar + dropdown */
              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => setDropdownOpen(prev => !prev)}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl border border-blue-500/25 bg-blue-500/08 hover:bg-blue-500/15 transition-all"
                  id="user-menu-btn"
                >
                  {user.avatar_url ? (
                    <img src={user.avatar_url} alt="" className="w-7 h-7 rounded-full object-cover"/>
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center text-xs font-bold text-white">
                      {initials}
                    </div>
                  )}
                  <span className="text-sm font-medium text-slate-200 hidden sm:block">
                    {user.display_name || user.username}
                  </span>
                  <svg width="14" height="14" fill="none" viewBox="0 0 24 24" className={`text-slate-400 transition-transform ${dropdownOpen ? "rotate-180" : ""}`}>
                    <path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M6 9l6 6 6-6"/>
                  </svg>
                </button>

                {/* Dropdown menu */}
                {dropdownOpen && (
                  <div
                    className="absolute right-0 top-[calc(100%+8px)] w-52 glass border border-blue-500/20 rounded-2xl p-2 z-50 shadow-2xl"
                    style={{ background: "rgba(8,18,38,0.97)" }}
                  >
                    <Link href={`/profile/${user.username}`} className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-300 hover:bg-blue-500/12 hover:text-white transition-all" onClick={() => setDropdownOpen(false)}>
                      <svg width="16" height="16" fill="none" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="2"/><path stroke="currentColor" strokeWidth="2" d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>
                      My Profile
                    </Link>
                    <Link href="/dashboard" className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-300 hover:bg-blue-500/12 hover:text-white transition-all" onClick={() => setDropdownOpen(false)}>
                      <svg width="16" height="16" fill="none" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="2"/><rect x="14" y="3" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="2"/><rect x="3" y="14" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="2"/><rect x="14" y="14" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="2"/></svg>
                      Dashboard
                    </Link>
                    <Link href="/bookmarks" className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-300 hover:bg-blue-500/12 hover:text-white transition-all" onClick={() => setDropdownOpen(false)}>
                      <svg width="16" height="16" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"/></svg>
                      Bookmarks
                    </Link>
                    <Link href="/profile/edit" className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-300 hover:bg-blue-500/12 hover:text-white transition-all" onClick={() => setDropdownOpen(false)}>
                      <svg width="16" height="16" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
                      Edit Profile
                    </Link>
                    <div className="h-px bg-blue-900/40 my-2"/>
                    <button onClick={handleLogout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-all">
                      <svg width="16" height="16" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/></svg>
                      Logout
                    </button>
                  </div>
                )}
              </div>
            ) : (
              /* Logged-out: Sign In + Get Started */
              <>
                <Link href="/login"    className="btn-ghost text-sm px-4 py-2">Sign In</Link>
                <Link href="/register" className="btn-primary text-sm px-5 py-2">
                  <span>Get Started</span>
                  <svg width="14" height="14" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M5 12h14M12 5l7 7-7 7"/></svg>
                </Link>
              </>
            )}

            {/* Mobile hamburger */}
            <button
              className="btn-icon md:hidden"
              onClick={() => setMobileOpen(prev => !prev)}
              id="mobile-menu-btn"
            >
              {mobileOpen ? (
                <svg width="18" height="18" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M18 6L6 18M6 6l12 12"/></svg>
              ) : (
                <svg width="18" height="18" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M4 6h16M4 12h16M4 18h16"/></svg>
              )}
            </button>
          </div>
        </div>
      </nav>

      {/* ── Mobile Menu ── */}
      {mobileOpen && (
        <div
          className="fixed top-[68px] left-0 right-0 z-50 border-t border-blue-900/30 p-4 flex flex-col gap-2 md:hidden"
          style={{ background: "rgba(2,8,23,0.98)", backdropFilter: "blur(20px)" }}
        >
          <Link href="/"            className="nav-link block" onClick={() => setMobileOpen(false)}>Home</Link>
          <Link href="/search"      className="nav-link block" onClick={() => setMobileOpen(false)}>Courses</Link>
          <Link href="/challenges"  className="nav-link block" onClick={() => setMobileOpen(false)}>Challenges</Link>
          <Link href="/leaderboard" className="nav-link block" onClick={() => setMobileOpen(false)}>Leaderboard</Link>
          <Link href="/compare"     className="nav-link block" onClick={() => setMobileOpen(false)}>Compare</Link>
          <div className="h-px bg-blue-900/40 my-2"/>
          {user ? (
            <>
              <Link href={`/profile/${user.username}`} className="nav-link block" onClick={() => setMobileOpen(false)}>My Profile</Link>
              <Link href="/dashboard"  className="nav-link block" onClick={() => setMobileOpen(false)}>Dashboard</Link>
              <Link href="/bookmarks"  className="nav-link block" onClick={() => setMobileOpen(false)}>Bookmarks</Link>
              <button onClick={handleLogout} className="text-left px-4 py-2 text-sm text-red-400 rounded-lg hover:bg-red-500/10 transition-all">Logout</button>
            </>
          ) : (
            <>
              <Link href="/login"    className="btn-ghost text-sm w-full justify-center" onClick={() => setMobileOpen(false)}>Sign In</Link>
              <Link href="/register" className="btn-primary text-sm w-full justify-center" onClick={() => setMobileOpen(false)}><span>Get Started</span></Link>
            </>
          )}
        </div>
      )}
    </>
  );
}
