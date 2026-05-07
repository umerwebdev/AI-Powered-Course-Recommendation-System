"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";

export default function Home() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [typedText, setTypedText] = useState("");
  const typedRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    // ── Particles ──
    const container = document.getElementById('particles');
    if (container) {
      container.innerHTML = '';
      for (let i = 0; i < 25; i++) {
        const p = document.createElement('div');
        p.className = 'particle';
        p.style.left = Math.random() * 100 + 'vw';
        p.style.top = Math.random() * 100 + 'vh';
        p.style.animationDuration = (8 + Math.random() * 15) + 's';
        p.style.animationDelay = (Math.random() * 10) + 's';
        p.style.width = (2 + Math.random() * 3) + 'px';
        p.style.height = p.style.width;
        container.appendChild(p);
      }
    }

    // ── Scroll Animations ──
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          (entry.target as HTMLElement).style.animation = 'fadeUp 0.7s ease forwards';
          entry.target.classList.add('animated');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });
    document.querySelectorAll('[data-animate]').forEach(el => observer.observe(el));

    // ── Counter Animation ──
    function animateCounter(id: string, target: number, suffix = '') {
      const el = document.getElementById(id);
      if (!el) return;
      let current = 0;
      const step = target / 60;
      const timer = setInterval(() => {
        current = Math.min(current + step, target);
        el.textContent = Math.floor(current).toLocaleString() + suffix;
        if (current >= target) clearInterval(timer);
      }, 25);
    }

    const statsObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          animateCounter('stat-courses', 8500, '+');
          animateCounter('stat-platforms', 4, '');
          animateCounter('stat-models', 2, '');
          animateCounter('stat-users', 1240, '+');
          statsObserver.disconnect();
        }
      });
    }, { threshold: 0.5 });
    const statsEl = document.getElementById('stat-courses');
    if (statsEl) statsObserver.observe(statsEl.parentElement?.parentElement as HTMLElement);

    // ── Typing Animation ──
    const examples = [
      'I want to learn Python for data science',
      'Teach me web development from scratch',
      'I need a beginner course on machine learning',
      'Show me courses about React and Node.js',
      'Help me learn Spanish in 3 months',
    ];
    let exIdx = 0, charIdx = 0, typing = true;
    let timer: NodeJS.Timeout;

    function typeWriter() {
      if (typing) {
        if (charIdx < examples[exIdx].length) {
          setTypedText(examples[exIdx].substring(0, charIdx + 1));
          charIdx++;
          timer = setTimeout(typeWriter, 55);
        } else {
          typing = false;
          timer = setTimeout(typeWriter, 2200);
        }
      } else {
        if (charIdx > 0) {
          setTypedText(examples[exIdx].substring(0, charIdx - 1));
          charIdx--;
          timer = setTimeout(typeWriter, 30);
        } else {
          typing = true;
          exIdx = (exIdx + 1) % examples.length;
          timer = setTimeout(typeWriter, 350);
        }
      }
    }
    typeWriter();

    // ── Navbar Scroll Effect ──
    const handleScroll = () => {
      if (window.scrollY > 30) {
        setScrolled(true);
      } else {
        setScrolled(false);
      }
    };
    window.addEventListener('scroll', handleScroll);

    return () => {
      window.removeEventListener('scroll', handleScroll);
      clearTimeout(timer);
      observer.disconnect();
      statsObserver.disconnect();
    };
  }, []);

  return (
    <div className="bg-grid">
      {/* Aurora Background */}
      <div className="aurora"></div>

      {/* Particle Layer */}
      <div id="particles" className="fixed inset-0 z-0 pointer-events-none overflow-hidden"></div>

      {/* ───────── NAVIGATION ───────── */}
      <nav 
        className="nav" 
        id="navbar" 
        style={{
          background: scrolled ? 'rgba(2,8,23,0.95)' : 'rgba(2,8,23,0.75)',
          borderBottomColor: scrolled ? 'rgba(37,99,235,0.2)' : 'rgba(37,99,235,0.12)'
        }}
      >
        <div className="container flex items-center justify-between w-full max-w-7xl mx-auto">
          {/* Logo */}
          <Link href="/" className="nav-logo gradient-text flex items-center gap-2">
            <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
              <circle cx="16" cy="16" r="14" fill="url(#lg1)"/>
              <path d="M10 16l4 4 8-8" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
              <circle cx="16" cy="8" r="2" fill="rgba(255,255,255,0.4)"/>
              <circle cx="24" cy="16" r="2" fill="rgba(255,255,255,0.3)"/>
              <defs><linearGradient id="lg1" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
                <stop stopColor="#1d4ed8"/><stop offset="1" stopColor="#0ea5e9"/>
              </linearGradient></defs>
            </svg>
            SmartCourse
          </Link>

          {/* Desktop Nav Links */}
          <div className="hidden md:flex items-center gap-1">
            <Link href="/" className="nav-link active">Home</Link>
            <Link href="/search" className="nav-link">Search</Link>
            <Link href="/compare" className="nav-link">Compare</Link>
            <Link href="/bookmarks" className="nav-link">Bookmarks</Link>
            <Link href="/dashboard" className="nav-link">Dashboard</Link>
          </div>

          {/* Auth Buttons */}
          <div className="flex items-center gap-3">
            <Link href="/login" className="btn-ghost text-sm px-4 py-2">Sign In</Link>
            <Link href="/register" className="btn-primary text-sm px-5 py-2">
              <span>Get Started</span>
              <svg width="16" height="16" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M12 5l7 7-7 7"/></svg>
            </Link>
            {/* Mobile menu */}
            <button 
              id="mobile-menu-btn" 
              className="btn-icon md:hidden"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              <svg width="20" height="20" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M4 6h16M4 12h16M4 18h16"/></svg>
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile Menu */}
      <div 
        id="mobile-menu" 
        className={`fixed top-[68px] left-0 right-0 z-50 glass border-t border-blue-900/30 p-4 flex-col gap-2 ${mobileMenuOpen ? 'flex' : 'hidden'} md:hidden`}
      >
        <Link href="/" className="nav-link block">Home</Link>
        <Link href="/search" className="nav-link block">Search</Link>
        <Link href="/compare" className="nav-link block">Compare</Link>
        <Link href="/bookmarks" className="nav-link block">Bookmarks</Link>
        <Link href="/dashboard" className="nav-link block">Dashboard</Link>
        <div className="divider my-2"></div>
        <Link href="/login" className="btn-ghost text-sm w-full justify-center">Sign In</Link>
        <Link href="/register" className="btn-primary text-sm w-full justify-center"><span>Get Started</span></Link>
      </div>

      <main>
        {/* ───────── HERO SECTION ───────── */}
        <section className="relative min-h-screen flex items-center justify-center overflow-hidden pt-24 pb-20">
          {/* Orbs */}
          <div className="orb orb-1"></div>
          <div className="orb orb-2"></div>
          <div className="orb orb-3"></div>

          <div className="container relative z-10 text-center">
            {/* AI Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-blue-500/30 bg-blue-500/8 mb-8 animate-fade-in" data-animate="fade-up">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-400"></span>
              </span>
              <span className="text-blue-300 text-sm font-medium">Powered by Neural AI + TF-IDF Engine</span>
            </div>

            {/* Headline */}
            <h1 className="font-display text-5xl md:text-7xl font-black leading-[1.05] mb-6 tracking-tight" data-animate="fade-up">
              <span className="gradient-text-white">Find Your Perfect</span><br/>
              <span className="gradient-text">Course With AI</span>
            </h1>

            {/* Subheadline */}
            <p className="text-slate-400 text-lg md:text-xl max-w-2xl mx-auto mb-4 leading-relaxed" data-animate="fade-up">
              Describe what you want to learn in plain English. SmartCourse's dual AI engines search across
              <span className="text-blue-300 font-semibold"> YouTube</span>,
              <span className="text-blue-300 font-semibold"> Coursera</span>, and
              <span className="text-blue-300 font-semibold"> Udemy</span> —
              then let you compare platforms side by side.
            </p>

            {/* Animated example query */}
            <p className="text-blue-400/70 text-sm mb-10 font-mono" data-animate="fade-up">
              e.g. "<span id="typed-example" className="text-blue-300">{typedText}</span><span className="typed-cursor">|</span>"
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center mb-16" data-animate="fade-up">
              <Link href="/search" className="btn-primary text-base px-8 py-4 pulse-ring">
                <svg width="20" height="20" fill="none" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8" stroke="currentColor" strokeWidth="2"/><path d="m21 21-4.35-4.35" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
                <span>Start Searching</span>
              </Link>
              <Link href="/compare" className="btn-ghost text-base px-8 py-4">
                <svg width="20" height="20" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18"/></svg>
                Compare Platforms
              </Link>
            </div>

            {/* Floating Course Preview Cards */}
            <div className="relative max-w-4xl mx-auto hidden lg:block" data-animate="fade-up">
              {/* Left Card */}
              <div className="absolute -left-8 top-0 w-56 glass p-4 rounded-2xl floating text-left shadow-2xl border border-blue-500/20">
                <div className="flex items-center gap-2 mb-2">
                  <span className="badge badge-blue">YouTube</span>
                  <span className="badge badge-cyan">Free</span>
                </div>
                <p className="text-sm font-semibold text-white leading-tight mb-1">Python Full Course for Beginners</p>
                <p className="text-xs text-slate-400">freeCodeCamp · 4.8★ · 4.5h</p>
                <div className="mt-2 score-bar"><div className="score-bar-fill" style={{width: '94%'}}></div></div>
                <p className="text-xs text-blue-300 mt-1">94% match</p>
              </div>
              {/* Center Preview */}
              <div className="glass rounded-2xl p-6 border border-blue-500/25 mx-12">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center">
                    <svg width="20" height="20" fill="none" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8" stroke="white" strokeWidth="2"/><path d="m21 21-4.35-4.35" stroke="white" strokeWidth="2" strokeLinecap="round"/></svg>
                  </div>
                  <div className="text-left">
                    <p className="text-xs text-slate-400 font-mono">AI is reasoning…</p>
                    <p className="text-sm font-semibold text-white">"I want to learn Python for data science"</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-blue-500/10 rounded-xl p-3 text-left border border-blue-500/15">
                    <p className="text-xs text-blue-400 font-semibold mb-1">TF-IDF Engine</p>
                    <p className="text-xs text-slate-400">Keyword-based matching</p>
                    <p className="text-blue-300 font-bold text-sm mt-1">10 results ✓</p>
                  </div>
                  <div className="bg-cyan-500/10 rounded-xl p-3 text-left border border-cyan-500/15">
                    <p className="text-xs text-cyan-400 font-semibold mb-1">Neural Engine</p>
                    <p className="text-xs text-slate-400">Semantic understanding</p>
                    <p className="text-cyan-300 font-bold text-sm mt-1">10 results ✓</p>
                  </div>
                </div>
              </div>
              {/* Right Card */}
              <div className="absolute -right-8 top-0 w-56 glass p-4 rounded-2xl floating-delayed text-left shadow-2xl border border-blue-500/20">
                <div className="flex items-center gap-2 mb-2">
                  <span className="badge platform-coursera">Coursera</span>
                  <span className="badge badge-yellow">Paid</span>
                </div>
                <p className="text-sm font-semibold text-white leading-tight mb-1">IBM Data Science Professional Certificate</p>
                <p className="text-xs text-slate-400">IBM · 4.6★ · 10 courses</p>
                <div className="mt-2 score-bar"><div className="score-bar-fill" style={{width: '89%'}}></div></div>
                <p className="text-xs text-blue-300 mt-1">89% match</p>
              </div>
            </div>
          </div>
        </section>

        {/* ───────── STATS BAR ───────── */}
        <section className="py-10 border-y border-blue-900/40" style={{background: 'rgba(10,22,40,0.5)'}}>
          <div className="container">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
              <div data-animate="fade-up">
                <div className="stat-number" id="stat-courses">0</div>
                <p className="text-slate-400 text-sm mt-1">Courses Indexed</p>
              </div>
              <div data-animate="fade-up">
                <div className="stat-number" id="stat-platforms">0</div>
                <p className="text-slate-400 text-sm mt-1">Platforms Covered</p>
              </div>
              <div data-animate="fade-up">
                <div className="stat-number" id="stat-models">0</div>
                <p className="text-slate-400 text-sm mt-1">AI Models Running</p>
              </div>
              <div data-animate="fade-up">
                <div className="stat-number" id="stat-users">0</div>
                <p className="text-slate-400 text-sm mt-1">Searches Today</p>
              </div>
            </div>
          </div>
        </section>

        {/* ───────── PLATFORMS SECTION ───────── */}
        <section className="section">
          <div className="container">
            <div className="text-center mb-14" data-animate="fade-up">
              <span className="badge badge-blue mb-4">Multi-Platform</span>
              <h2 className="font-display text-4xl font-bold text-white mb-4">Search Across All Major Platforms</h2>
              <p className="text-slate-400 max-w-xl mx-auto">Choose one platform or search them all. Then use the Comparison Tool to pick the best course for your goals and budget.</p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-5 mb-10">
              {/* YouTube */}
              <div className="platform-card glass glass-hover p-6 text-center rounded-2xl cursor-pointer border border-transparent hover:border-red-500/30 transition-all group" data-animate="fade-up">
                <div className="platform-logo w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4" style={{background: 'rgba(255,0,0,0.12)', border: '1px solid rgba(255,0,0,0.2)'}}>
                  <svg width="36" height="36" viewBox="0 0 32 32" fill="none">
                    <rect width="32" height="32" rx="8" fill="#FF0000" opacity="0.9"/>
                    <path d="M22.7 11.9c-.3-1-1.1-1.8-2.1-2.1C18.8 9.3 14 9.3 14 9.3s-4.8 0-6.6.5c-1 .3-1.8 1.1-2.1 2.1C5 13.7 5 16 5 16s0 2.3.5 4.1c.3 1 1.1 1.8 2.1 2.1 1.8.5 6.6.5 6.6.5s4.8 0 6.6-.5c1-.3 1.8-1.1 2.1-2.1.5-1.8.5-4.1.5-4.1s0-2.3-.7-4.1z" fill="white"/>
                    <path d="M13 19.5V12.5l6 3.5-6 3.5z" fill="#FF0000"/>
                  </svg>
                </div>
                <h3 className="text-white font-bold mb-1">YouTube</h3>
                <p className="text-slate-400 text-sm">Free video courses</p>
                <p className="text-red-400 text-xs mt-2 font-mono">2,400+ courses</p>
              </div>

              {/* Coursera */}
              <div className="platform-card glass glass-hover p-6 text-center rounded-2xl cursor-pointer border border-transparent hover:border-blue-500/30 transition-all group" data-animate="fade-up">
                <div className="platform-logo w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4" style={{background: 'rgba(0,86,210,0.12)', border: '1px solid rgba(0,86,210,0.2)'}}>
                  <svg width="36" height="36" viewBox="0 0 32 32" fill="none">
                    <rect width="32" height="32" rx="8" fill="#0056D2" opacity="0.9"/>
                    <text x="50%" y="55%" dominantBaseline="middle" textAnchor="middle" fill="white" fontSize="18" fontWeight="bold" fontFamily="Arial">C</text>
                  </svg>
                </div>
                <h3 className="text-white font-bold mb-1">Coursera</h3>
                <p className="text-slate-400 text-sm">University certificates</p>
                <p className="text-blue-400 text-xs mt-2 font-mono">3,100+ courses</p>
              </div>

              {/* Udemy */}
              <div className="platform-card glass glass-hover p-6 text-center rounded-2xl cursor-pointer border border-transparent hover:border-purple-500/30 transition-all group" data-animate="fade-up">
                <div className="platform-logo w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4" style={{background: 'rgba(167,51,231,0.12)', border: '1px solid rgba(167,51,231,0.2)'}}>
                  <svg width="36" height="36" viewBox="0 0 32 32" fill="none">
                    <rect width="32" height="32" rx="8" fill="#A435F0" opacity="0.9"/>
                    <text x="50%" y="55%" dominantBaseline="middle" textAnchor="middle" fill="white" fontSize="18" fontWeight="bold" fontFamily="Arial">U</text>
                  </svg>
                </div>
                <h3 className="text-white font-bold mb-1">Udemy</h3>
                <p className="text-slate-400 text-sm">Project-based learning</p>
                <p className="text-purple-400 text-xs mt-2 font-mono">2,200+ courses</p>
              </div>
            </div>

            {/* Platform Comparison Feature CTA */}
            <div className="glass rounded-2xl p-8 border border-blue-500/20 text-center" data-animate="fade-up" style={{background: 'linear-gradient(135deg, rgba(29,78,216,0.08) 0%, rgba(14,165,233,0.05) 100%)'}}>
              <div className="flex items-center justify-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{background: 'rgba(255,0,0,0.15)', border: '1px solid rgba(255,0,0,0.2)'}}>
                  <svg width="22" height="22" viewBox="0 0 32 32" fill="none"><rect width="32" height="32" rx="6" fill="#FF0000" opacity="0.9"/><path d="M22.7 11.9c-.3-1-1.1-1.8-2.1-2.1C18.8 9.3 14 9.3 14 9.3s-4.8 0-6.6.5c-1 .3-1.8 1.1-2.1 2.1C5 13.7 5 16 5 16s0 2.3.5 4.1c.3 1 1.1 1.8 2.1 2.1 1.8.5 6.6.5 6.6.5s4.8 0 6.6-.5c1-.3 1.8-1.1 2.1-2.1.5-1.8.5-4.1.5-4.1s0-2.3-.7-4.1z" fill="white"/><path d="M13 19.5V12.5l6 3.5-6 3.5z" fill="#FF0000"/></svg>
                </div>
                <span className="text-slate-400 text-xl font-bold">vs</span>
                <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{background: 'rgba(0,86,210,0.15)', border: '1px solid rgba(0,86,210,0.2)'}}>
                  <svg width="22" height="22" viewBox="0 0 32 32" fill="none"><rect width="32" height="32" rx="6" fill="#0056D2" opacity="0.9"/><text x="50%" y="55%" dominantBaseline="middle" textAnchor="middle" fill="white" fontSize="18" fontWeight="bold" fontFamily="Arial">C</text></svg>
                </div>
              </div>
              <h3 className="text-xl font-bold text-white mb-2">YouTube vs Coursera — Which is better for YOU?</h3>
              <p className="text-slate-400 text-sm mb-6 max-w-lg mx-auto">Search the same topic across platforms and compare content quality, duration, cost, and reviews side-by-side in one click.</p>
              <Link href="/compare" className="btn-primary px-8 py-3">
                <svg width="18" height="18" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18"/></svg>
                <span>Open Platform Comparator</span>
              </Link>
            </div>
          </div>
        </section>

        {/* ───────── HOW IT WORKS ───────── */}
        <section className="section" style={{background: 'rgba(10,22,40,0.3)'}}>
          <div className="container">
            <div className="text-center mb-14" data-animate="fade-up">
              <span className="badge badge-cyan mb-4">How It Works</span>
              <h2 className="font-display text-4xl font-bold text-white mb-4">Three Steps to the Perfect Course</h2>
            </div>
            <div className="grid md:grid-cols-3 gap-6 relative">
              {/* Connector lines */}
              <div className="hidden md:block absolute top-16 left-1/3 right-1/3 h-0.5" style={{background: 'linear-gradient(90deg, transparent, rgba(37,99,235,0.4), transparent)'}}></div>

              {/* Step 1 */}
              <div className="glass rounded-2xl p-8 text-center border border-blue-500/15 relative" data-animate="fade-up">
                <div className="absolute -top-4 left-1/2 transform -translate-x-1/2 w-8 h-8 rounded-full bg-gradient-to-br from-blue-600 to-blue-400 flex items-center justify-center text-white text-sm font-bold">1</div>
                <div className="feature-icon w-16 h-16 rounded-2xl mx-auto mb-5 flex items-center justify-center" style={{background: 'rgba(37,99,235,0.12)', border: '1px solid rgba(37,99,235,0.2)', color: '#60a5fa'}}>
                  <svg width="28" height="28" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 0 1-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/></svg>
                </div>
                <h3 className="text-white font-bold text-lg mb-3">Describe in Plain English</h3>
                <p className="text-slate-400 text-sm leading-relaxed">No keywords needed. Just say what you want to learn — like you'd tell a friend.</p>
              </div>

              {/* Step 2 */}
              <div className="glass rounded-2xl p-8 text-center border border-blue-500/15 relative" data-animate="fade-up">
                <div className="absolute -top-4 left-1/2 transform -translate-x-1/2 w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center text-white text-sm font-bold">2</div>
                <div className="feature-icon w-16 h-16 rounded-2xl mx-auto mb-5 flex items-center justify-center" style={{background: 'rgba(14,165,233,0.12)', border: '1px solid rgba(14,165,233,0.2)', color: '#22d3ee'}}>
                  <svg width="28" height="28" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v3"/><path stroke="currentColor" strokeWidth="2" d="M16 13l3.5 3.5M19.5 13l-3.5 3.5"/></svg>
                </div>
                <h3 className="text-white font-bold text-lg mb-3">AI Searches All Platforms</h3>
                <p className="text-slate-400 text-sm leading-relaxed">Dual AI engines run in parallel across YouTube, Coursera, and Udemy simultaneously.</p>
              </div>

              {/* Step 3 */}
              <div className="glass rounded-2xl p-8 text-center border border-blue-500/15 relative" data-animate="fade-up">
                <div className="absolute -top-4 left-1/2 transform -translate-x-1/2 w-8 h-8 rounded-full bg-gradient-to-br from-cyan-500 to-teal-400 flex items-center justify-center text-white text-sm font-bold">3</div>
                <div className="feature-icon w-16 h-16 rounded-2xl mx-auto mb-5 flex items-center justify-center" style={{background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.2)', color: '#6ee7b7'}}>
                  <svg width="28" height="28" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 1 1-18 0 9 9 0 0 1 18 0z"/></svg>
                </div>
                <h3 className="text-white font-bold text-lg mb-3">Compare & Choose</h3>
                <p className="text-slate-400 text-sm leading-relaxed">Side-by-side platform comparison helps you pick the best course for your learning style and budget.</p>
              </div>
            </div>
          </div>
        </section>

        {/* ───────── FEATURES SHOWCASE ───────── */}
        <section className="section">
          <div className="container">
            <div className="text-center mb-14" data-animate="fade-up">
              <span className="badge badge-purple mb-4">Features</span>
              <h2 className="font-display text-4xl font-bold text-white mb-4">Everything You Need to Learn Smarter</h2>
              <p className="text-slate-400 max-w-xl mx-auto">SmartCourse is built for students who want to stop scrolling and start learning — with AI doing the heavy lifting.</p>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
              {/* Feature cards */}
              <div className="feature-card glass glass-hover p-6 rounded-2xl" data-animate="fade-up">
                <div className="feature-icon w-12 h-12 rounded-xl flex items-center justify-center mb-4" style={{background: 'rgba(37,99,235,0.15)', color: '#60a5fa', border:'1px solid rgba(37,99,235,0.2)'}}>
                  <svg width="22" height="22" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 1 1-14 0 7 7 0 0 1 14 0z" strokeLinecap="round"/></svg>
                </div>
                <h3 className="text-white font-bold mb-2">Natural Language Search</h3>
                <p className="text-slate-400 text-sm leading-relaxed">Type like you talk. Our NLP engine understands context, not just keywords.</p>
              </div>

              <div className="feature-card glass glass-hover p-6 rounded-2xl" data-animate="fade-up">
                <div className="feature-icon w-12 h-12 rounded-xl flex items-center justify-center mb-4" style={{background: 'rgba(6,182,212,0.15)', color: '#22d3ee', border:'1px solid rgba(6,182,212,0.2)'}}>
                  <svg width="22" height="22" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18"/></svg>
                </div>
                <h3 className="text-white font-bold mb-2">Platform Comparison</h3>
                <p className="text-slate-400 text-sm leading-relaxed">Compare YouTube vs Coursera results for the same query side by side.</p>
              </div>

              <div className="feature-card glass glass-hover p-6 rounded-2xl" data-animate="fade-up">
                <div className="feature-icon w-12 h-12 rounded-xl flex items-center justify-center mb-4" style={{background: 'rgba(139,92,246,0.15)', color: '#c4b5fd', border:'1px solid rgba(139,92,246,0.2)'}}>
                  <svg width="22" height="22" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2zm0 0V9a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v10m-6 0a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2m0 0V5a2 2 0 0 1 2-2h2a2 2 0 0 0 2 2v14a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2z"/></svg>
                </div>
                <h3 className="text-white font-bold mb-2">Dual AI Models</h3>
                <p className="text-slate-400 text-sm leading-relaxed">TF-IDF for keyword precision + Neural for semantic understanding. Run both simultaneously.</p>
              </div>

              <div className="feature-card glass glass-hover p-6 rounded-2xl" data-animate="fade-up">
                <div className="feature-icon w-12 h-12 rounded-xl flex items-center justify-center mb-4" style={{background: 'rgba(245,158,11,0.15)', color: '#fcd34d', border:'1px solid rgba(245,158,11,0.2)'}}>
                  <svg width="22" height="22" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="M5 5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-3.5L5 21V5z"/></svg>
                </div>
                <h3 className="text-white font-bold mb-2">Bookmarks & Learning Paths</h3>
                <p className="text-slate-400 text-sm leading-relaxed">Save courses and arrange them into structured learning journeys.</p>
              </div>

              <div className="feature-card glass glass-hover p-6 rounded-2xl" data-animate="fade-up">
                <div className="feature-icon w-12 h-12 rounded-xl flex items-center justify-center mb-4" style={{background: 'rgba(16,185,129,0.15)', color: '#6ee7b7', border:'1px solid rgba(16,185,129,0.2)'}}>
                  <svg width="22" height="22" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M12 8v4l3 3m6-3a9 9 0 1 1-18 0 9 9 0 0 1 18 0z"/></svg>
                </div>
                <h3 className="text-white font-bold mb-2">Search History</h3>
                <p className="text-slate-400 text-sm leading-relaxed">Every search saved. Re-run past queries or see how results evolve over time.</p>
              </div>

              <div className="feature-card glass glass-hover p-6 rounded-2xl" data-animate="fade-up">
                <div className="feature-icon w-12 h-12 rounded-xl flex items-center justify-center mb-4" style={{background: 'rgba(239,68,68,0.15)', color: '#fca5a5', border:'1px solid rgba(239,68,68,0.2)'}}>
                  <svg width="22" height="22" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5.586a1 1 0 0 1 .707.293l5.414 5.414a1 1 0 0 1 .293.707V19a2 2 0 0 1-2 2z"/></svg>
                </div>
                <h3 className="text-white font-bold mb-2">Analytics Dashboard</h3>
                <p className="text-slate-400 text-sm leading-relaxed">Track your learning interests, model preferences, and search trends over time.</p>
              </div>
            </div>
          </div>
        </section>

        {/* ───────── FINAL CTA ───────── */}
        <section className="section">
          <div className="container">
            <div className="glass rounded-3xl p-12 text-center border border-blue-500/20 relative overflow-hidden" data-animate="fade-up">
              {/* Background glow */}
              <div className="absolute inset-0 rounded-3xl" style={{background: 'radial-gradient(ellipse at center, rgba(37,99,235,0.12) 0%, transparent 70%)', pointerEvents:'none'}}></div>
              <h2 className="font-display text-4xl md:text-5xl font-black text-white mb-4 relative">
                Ready to Find Your Next<br/><span className="gradient-text">Course?</span>
              </h2>
              <p className="text-slate-400 max-w-lg mx-auto mb-8 relative">Join thousands of students using AI to discover courses that actually match their goals.</p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center relative">
                <Link href="/register" className="btn-primary text-base px-10 py-4">
                  <svg width="18" height="18" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM12 14a7 7 0 0 0-7 7h14a7 7 0 0 0-7-7z"/></svg>
                  <span>Create Free Account</span>
                </Link>
                <Link href="/search" className="btn-ghost text-base px-10 py-4">
                  Try Without Signing Up →
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ───────── FOOTER ───────── */}
        <footer className="py-10 border-t border-blue-900/30">
          <div className="container">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
              <Link href="/" className="nav-logo gradient-text text-lg">
                ✦ SmartCourse
              </Link>
              <p className="text-slate-500 text-sm">Final Year Project — AI-Powered Course Recommendation System</p>
              <div className="flex gap-4">
                <Link href="/search" className="text-slate-500 hover:text-blue-400 text-sm transition-colors">Search</Link>
                <Link href="/compare" className="text-slate-500 hover:text-blue-400 text-sm transition-colors">Compare</Link>
                <Link href="/dashboard" className="text-slate-500 hover:text-blue-400 text-sm transition-colors">Dashboard</Link>
              </div>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}
