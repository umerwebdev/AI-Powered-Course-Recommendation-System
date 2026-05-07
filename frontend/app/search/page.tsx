"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import "./page.css";

const MOCK_COURSES = [
  { id:1, title:'Python for Data Science and Machine Learning Bootcamp', instructor:'Jose Portilla', platform:'udemy', rating:4.7, reviews:135000, price:14.99, difficulty:'Beginner', duration:25, match:96, thumbnail:'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=400&h=225&fit=crop', tags:['Python','Data Science','ML'], free:false },
  { id:2, title:'Python for Everybody Specialization', instructor:'Charles Severance', platform:'coursera', rating:4.8, reviews:230000, price:0, difficulty:'Beginner', duration:32, match:93, thumbnail:'https://images.unsplash.com/photo-1515879218367-8466d910aaa4?w=400&h=225&fit=crop', tags:['Python','Programming'], free:true },
  { id:3, title:'Python Programming Full Course 2024', instructor:'freeCodeCamp', platform:'youtube', rating:4.9, reviews:89000, price:0, difficulty:'Beginner', duration:12, match:91, thumbnail:'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=400&h=225&fit=crop', tags:['Python','Free'], free:true },
  { id:4, title:'Machine Learning A-Z: Hands-On Python & R', instructor:'Kirill Eremenko', platform:'udemy', rating:4.5, reviews:175000, price:12.99, difficulty:'Intermediate', duration:44, match:88, thumbnail:'https://images.unsplash.com/photo-1504868584819-f8e8b4b6d7e3?w=400&h=225&fit=crop', tags:['ML','Python','AI'], free:false },
  { id:5, title:'IBM Data Science Professional Certificate', instructor:'IBM', platform:'coursera', rating:4.6, reviews:97000, price:0, difficulty:'Beginner', duration:180, match:85, thumbnail:'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=400&h=225&fit=crop', tags:['Data Science','IBM'], free:true },
];

const platformColors: Record<string, string> = { youtube:'platform-youtube', coursera:'platform-coursera', udemy:'platform-udemy' };
const platformNames: Record<string, string>  = { youtube:'YouTube', coursera:'Coursera', udemy:'Udemy' };

const modelDescriptions = {
  both:   'Run both AI engines simultaneously and compare results.',
  tfidf:  'Keyword-based matching. Fast and precise for specific technical terms.',
  neural: 'Deep semantic understanding. Finds conceptually related courses even with different wording.',
};

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [currentModel, setCurrentModel] = useState("both");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<any[]>([]);
  const [platforms, setPlatforms] = useState({ youtube: true, coursera: true, udemy: true });
  const [priceRange, setPriceRange] = useState(200);
  const [difficulty, setDifficulty] = useState("all");
  const [rating, setRating] = useState("4");
  const [language, setLanguage] = useState("en");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [bookmarks, setBookmarks] = useState<Set<number>>(new Set());
  const [searchPerformed, setSearchPerformed] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([
    "I want to learn Python for data science",
    "Complete React course for beginners",
    "Cybersecurity fundamentals"
  ]);

  const togglePlatform = (p: string) => {
    setPlatforms(prev => ({ ...prev, [p as keyof typeof prev]: !prev[p as keyof typeof prev] }));
  };

  const handleSearch = async () => {
    if (!query.trim()) return;
    setLoading(true);
    setSearchPerformed(true);
    setResults([]);

    // Simulate API delay
    setTimeout(() => {
      const filtered = MOCK_COURSES.filter(c => {
        if (!platforms[c.platform as keyof typeof platforms]) return false;
        if (c.price > priceRange) return false;
        if (difficulty !== "all" && c.difficulty.toLowerCase() !== difficulty) return false;
        if (rating !== "any" && c.rating < parseFloat(rating)) return false;
        return true;
      });
      
      setResults(filtered);
      setLoading(false);
      
      if (!recentSearches.includes(query)) {
        setRecentSearches(prev => [query, ...prev.slice(0, 4)]);
      }
    }, 1500);
  };

  const toggleBookmark = (id: number) => {
    setBookmarks(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const clearSearch = () => {
    setQuery("");
    setSearchPerformed(false);
    setResults([]);
  };

  return (
    <div className="bg-grid min-h-screen">
      <div className="aurora"></div>

      <nav className="nav">
        <div className="container flex items-center justify-between w-full max-w-7xl mx-auto">
          <Link href="/" className="nav-logo gradient-text flex items-center gap-2">
            <svg width="24" height="24" viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="14" fill="url(#ln1)"/><path d="M10 16l4 4 8-8" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/><defs><linearGradient id="ln1" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse"><stop stopColor="#1d4ed8"/><stop offset="1" stopColor="#0ea5e9"/></linearGradient></defs></svg>
            SmartCourse
          </Link>
          <div className="hidden md:flex items-center gap-1">
            <Link href="/" className="nav-link">Home</Link>
            <Link href="/search" className="nav-link active">Search</Link>
            <Link href="/compare" className="nav-link">Compare</Link>
            <Link href="/bookmarks" className="nav-link">Bookmarks</Link>
            <Link href="/dashboard" className="nav-link">Dashboard</Link>
          </div>
          <div className="flex items-center gap-3">
            <button className="btn-icon" title="Toggle theme">
              <svg width="18" height="18" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364-.707.707M6.343 17.657l-.707.707M17.657 17.657l-.707-.707M6.343 6.343l-.707-.707M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z" strokeLinecap="round"/></svg>
            </button>
            <Link href="/login" className="btn-ghost text-sm px-4 py-2">Sign In</Link>
          </div>
        </div>
      </nav>

      <main className="pt-24 pb-16 relative z-10">
        <div className="max-w-7xl mx-auto px-6">
          <div className="mb-8" style={{ animation: 'fadeUp 0.5s ease forwards' }}>
            <h1 className="font-display text-3xl font-bold text-white mb-2">
              Find Your <span className="gradient-text">Perfect Course</span>
            </h1>
            <p className="text-slate-400 text-sm">Describe what you want to learn. Our AI searches across all platforms in seconds.</p>
          </div>

          <div className="grid lg:grid-cols-[320px_1fr] gap-6 items-start">
            <aside className="glass rounded-2xl border border-blue-500/15 overflow-hidden sticky top-24" style={{ animation: 'fadeUp 0.5s 0.1s ease both' }}>
              <div className="px-5 py-4 border-b border-blue-900/30 flex items-center justify-between">
                <h2 className="text-white font-semibold text-sm flex items-center gap-2">
                  <svg width="16" height="16" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M3 6h18M6 12h12M10 18h4"/></svg>
                  Search Filters
                </h2>
                <button onClick={() => {
                  setPlatforms({ youtube: true, coursera: true, udemy: true });
                  setPriceRange(200);
                  setDifficulty("all");
                  setRating("4");
                  setLanguage("en");
                }} className="text-blue-400 text-xs hover:text-blue-300 transition-colors font-medium">Reset All</button>
              </div>

              <div className="p-5 space-y-7">
                <div>
                  <h3 className="text-slate-300 text-xs font-semibold uppercase tracking-widest mb-3">Platform</h3>
                  <div className="space-y-2">
                    <label className="flex items-center justify-between cursor-pointer group">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold" style={{background:'linear-gradient(135deg,#1d4ed8,#0ea5e9)'}}>✦</div>
                        <span className="text-sm text-slate-300 group-hover:text-white transition-colors">All Platforms</span>
                      </div>
                      <label className="toggle-switch">
                        <input type="checkbox" checked={platforms.youtube && platforms.coursera && platforms.udemy} onChange={() => {
                          const allOn = platforms.youtube && platforms.coursera && platforms.udemy;
                          setPlatforms({ youtube: !allOn, coursera: !allOn, udemy: !allOn });
                        }} />
                        <span className="toggle-slider"></span>
                      </label>
                    </label>

                    {/* YouTube */}
                    <label className="flex items-center justify-between cursor-pointer group">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{background:'rgba(255,0,0,0.15)'}}>
                          <svg width="14" height="14" viewBox="0 0 32 32" fill="none"><path d="M22.7 11.9c-.3-1-1.1-1.8-2.1-2.1C18.8 9.3 14 9.3 14 9.3s-4.8 0-6.6.5c-1 .3-1.8 1.1-2.1 2.1C5 13.7 5 16 5 16s0 2.3.5 4.1c.3 1 1.1 1.8 2.1 2.1 1.8.5 6.6.5 6.6.5s4.8 0 6.6-.5c1-.3 1.8-1.1 2.1-2.1.5-1.8.5-4.1.5-4.1s0-2.3-.7-4.1z" fill="#FF0000"/><path d="M13 19.5V12.5l6 3.5-6 3.5z" fill="white"/></svg>
                        </div>
                        <span className="text-sm text-slate-300 group-hover:text-white transition-colors">YouTube</span>
                        <span className="text-xs text-slate-500">Free</span>
                      </div>
                      <label className="toggle-switch">
                        <input type="checkbox" checked={platforms.youtube} onChange={() => togglePlatform('youtube')} />
                        <span className="toggle-slider"></span>
                      </label>
                    </label>

                    {/* Coursera */}
                    <label className="flex items-center justify-between cursor-pointer group">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold text-white" style={{background:'rgba(0,86,210,0.25)'}}>C</div>
                        <span className="text-sm text-slate-300 group-hover:text-white transition-colors">Coursera</span>
                        <span className="text-xs text-slate-500">Paid</span>
                      </div>
                      <label className="toggle-switch">
                        <input type="checkbox" checked={platforms.coursera} onChange={() => togglePlatform('coursera')} />
                        <span className="toggle-slider"></span>
                      </label>
                    </label>

                    {/* Udemy */}
                    <label className="flex items-center justify-between cursor-pointer group">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold text-white" style={{background:'rgba(167,51,231,0.25)'}}>U</div>
                        <span className="text-sm text-slate-300 group-hover:text-white transition-colors">Udemy</span>
                        <span className="text-xs text-slate-500">Paid</span>
                      </div>
                      <label className="toggle-switch">
                        <input type="checkbox" checked={platforms.udemy} onChange={() => togglePlatform('udemy')} />
                        <span className="toggle-slider"></span>
                      </label>
                    </label>
                  </div>
                </div>

                <div className="divider"></div>

                <div>
                  <h3 className="text-slate-300 text-xs font-semibold uppercase tracking-widest mb-3">AI Model</h3>
                  <div className="glass rounded-xl p-1 flex gap-1" style={{background:'rgba(10,22,40,0.8)'}}>
                    {['both', 'tfidf', 'neural'].map(m => (
                      <button key={m} className={`model-tab ${currentModel === m ? 'active' : ''}`} onClick={() => setCurrentModel(m)}>
                        {m === 'both' ? '⚡ Both' : m.toUpperCase()}
                      </button>
                    ))}
                  </div>
                  <p className="text-slate-500 text-xs mt-2 leading-relaxed">
                    {modelDescriptions[currentModel as keyof typeof modelDescriptions]}
                  </p>
                </div>

                <div className="divider"></div>

                <div>
                  <h3 className="text-slate-300 text-xs font-semibold uppercase tracking-widest mb-3">Difficulty</h3>
                  <div className="flex flex-wrap gap-2">
                    {['all', 'beginner', 'intermediate', 'advanced'].map(d => (
                      <button key={d} className={`chip ${difficulty === d ? 'selected' : ''}`} onClick={() => setDifficulty(d)}>{d === 'all' ? 'All Levels' : d.charAt(0).toUpperCase() + d.slice(1)}</button>
                    ))}
                  </div>
                </div>

                <div className="divider"></div>

                <div>
                  <h3 className="text-slate-300 text-xs font-semibold uppercase tracking-widest mb-3 flex justify-between">
                    Price Range <span className="text-blue-300 font-mono tracking-normal">$0 – ${priceRange}{priceRange === 200 ? '+' : ''}</span>
                  </h3>
                  <input type="range" min="0" max="200" value={priceRange} onChange={(e) => setPriceRange(parseInt(e.target.value))} className="price-slider w-full" />
                  <div className="flex justify-between text-xs text-slate-500 mt-1">
                    <span>Free</span><span>$200+</span>
                  </div>
                </div>

                <div className="divider"></div>

                <div>
                  <h3 className="text-slate-300 text-xs font-semibold uppercase tracking-widest mb-3">Minimum Rating</h3>
                  <div className="flex gap-2">
                    <button className={`chip ${rating === "any" ? 'selected' : ''}`} onClick={() => setRating("any")}>Any</button>
                    <button className={`chip ${rating === "4" ? 'selected' : ''}`} onClick={() => setRating("4")}>4+★</button>
                    <button className={`chip ${rating === "4.5" ? 'selected' : ''}`} onClick={() => setRating("4.5")}>4.5+★</button>
                  </div>
                </div>

                <div className="divider"></div>

                <div>
                  <h3 className="text-slate-300 text-xs font-semibold uppercase tracking-widest mb-3">Language</h3>
                  <select value={language} onChange={(e) => setLanguage(e.target.value)} className="input-dark text-sm py-2">
                    <option value="all">All Languages</option>
                    <option value="en">English</option>
                    <option value="es">Spanish</option>
                    <option value="fr">French</option>
                    <option value="de">German</option>
                  </select>
                </div>
              </div>
            </aside>

            <div className="space-y-5" style={{ animation: 'fadeUp 0.5s 0.15s ease both' }}>
              {/* Search Box */}
              <div className="glass rounded-2xl p-5 border border-blue-500/15">
                <div className="relative mb-4">
                  <textarea
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className="search-input pr-14"
                    rows={3}
                    placeholder="Describe what you want to learn… e.g. 'I want to learn React and build real projects'"
                  ></textarea>
                  <span className="absolute bottom-3 right-4 text-slate-500 text-xs font-mono">{query.length}/500</span>
                </div>

                <div className="mb-4">
                  <p className="text-slate-500 text-xs mb-2">Try these:</p>
                  <div className="flex flex-wrap gap-2">
                    {['Python for Data Science', 'Web Development Bootcamp', 'Machine Learning with TensorFlow', 'Ethical Hacking'].map(s => (
                      <button key={s} onClick={() => setQuery(s)} className="chip">{s}</button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button onClick={handleSearch} className="btn-primary flex-1 justify-center py-3 text-base" style={{ animation: 'searchPulse 3s ease-in-out infinite' }}>
                    <svg width="20" height="20" fill="none" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8" stroke="currentColor" strokeWidth="2"/><path d="m21 21-4.35-4.35" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
                    <span>Search with AI</span>
                  </button>
                  <Link href="/compare" className="btn-ghost py-3 px-4" title="Compare platforms">
                    <svg width="18" height="18" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18"/></svg>
                    Compare
                  </Link>
                  <button onClick={clearSearch} className="btn-icon" title="Clear search">
                    <svg width="18" height="18" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M18 6L6 18M6 6l12 12"/></svg>
                  </button>
                </div>
              </div>

              {/* Recent Searches Section */}
              {recentSearches.length > 0 && (
                <div className="glass rounded-2xl p-5 border border-blue-500/15">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-white text-sm font-semibold flex items-center gap-2">
                      <svg width="14" height="14" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M12 8v4l3 3m6-3a9 9 0 1 1-18 0 9 9 0 0 1 18 0z"/></svg>
                      Recent Searches
                    </h3>
                    <button onClick={() => setRecentSearches([])} className="text-slate-500 text-xs hover:text-red-400 transition-colors">Clear</button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {recentSearches.map((s, i) => (
                      <button key={i} onClick={() => setQuery(s)} className="chip">{s}</button>
                    ))}
                  </div>
                </div>
              )}

              {/* Initial State / Empty State */}
              {!loading && results.length === 0 && !searchPerformed && (
                <div className="glass rounded-2xl p-12 border border-blue-500/15 text-center">
                  <div className="w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-6 glow-blue" style={{background:'linear-gradient(135deg,rgba(29,78,216,0.2),rgba(14,165,233,0.15))', border:'1px solid rgba(37,99,235,0.25)'}}>
                    <svg width="36" height="36" fill="none" viewBox="0 0 24 24"><path stroke="#60a5fa" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636-.707.707M21 12h-1M4 12H3m3.343-5.657-.707-.707m2.828 9.9a5 5 0 1 1 7.072 0l-.548.547A3.374 3.374 0 0 0 14 18.469V19a2 2 0 1 1-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"/></svg>
                  </div>
                  <h3 className="text-white font-bold text-xl mb-2">Ask AI to find a course</h3>
                  <p className="text-slate-400 text-sm max-w-sm mx-auto mb-6">Describe your learning goal in natural language. Be specific for best results.</p>
                  <div className="text-left max-w-sm mx-auto space-y-2">
                    <p className="text-slate-500 text-xs uppercase tracking-widest font-semibold mb-3">Examples</p>
                    <p onClick={() => setQuery("I want to learn Python for machine learning from scratch")} className="text-blue-300 text-sm font-mono hover:text-blue-200 cursor-pointer">"I want to learn Python for machine learning from scratch"</p>
                    <p onClick={() => setQuery("Best React course with projects for intermediate developers")} className="text-blue-300 text-sm font-mono hover:text-blue-200 cursor-pointer">"Best React course with projects for intermediate developers"</p>
                    <p onClick={() => setQuery("Free Coursera course on data analysis")} className="text-blue-300 text-sm font-mono hover:text-blue-200 cursor-pointer">"Free Coursera course on data analysis"</p>
                  </div>
                </div>
              )}

              {/* Results Header */}
              {searchPerformed && !loading && results.length > 0 && (
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-white font-bold">{results.length} Courses Found</h2>
                    <p className="text-slate-400 text-sm">Query: "{query}" · Model: {currentModel === 'both' ? 'TF-IDF + Neural' : currentModel.toUpperCase()}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => setViewMode("grid")} className={`btn-icon ${viewMode === 'grid' ? 'active' : ''}`} style={{ background: viewMode === 'grid' ? 'rgba(37,99,235,0.2)' : '' }}>
                      <svg width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path d="M1 2.5A1.5 1.5 0 0 1 2.5 1h3A1.5 1.5 0 0 1 7 2.5v3A1.5 1.5 0 0 1 5.5 7h-3A1.5 1.5 0 0 1 1 5.5v-3zm8 0A1.5 1.5 0 0 1 10.5 1h3A1.5 1.5 0 0 1 15 2.5v3A1.5 1.5 0 0 1 13.5 7h-3A1.5 1.5 0 0 1 9 5.5v-3zm-8 8A1.5 1.5 0 0 1 2.5 9h3A1.5 1.5 0 0 1 7 10.5v3A1.5 1.5 0 0 1 5.5 15h-3A1.5 1.5 0 0 1 1 13.5v-3zm8 0A1.5 1.5 0 0 1 10.5 9h3A1.5 1.5 0 0 1 15 10.5v3A1.5 1.5 0 0 1 13.5 15h-3A1.5 1.5 0 0 1 9 13.5v-3z"/></svg>
                    </button>
                    <button onClick={() => setViewMode("list")} className={`btn-icon ${viewMode === 'list' ? 'active' : ''}`} style={{ background: viewMode === 'list' ? 'rgba(37,99,235,0.2)' : '' }}>
                      <svg width="16" height="16" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M8 6h13M8 12h13M8 18h7M3 6h.01M3 12h.01M3 18h.01"/></svg>
                    </button>
                  </div>
                </div>
              )}

              {loading && (
                <div className="glass rounded-2xl p-10 border border-blue-500/15 text-center">
                  <div className="searching-ring mx-auto mb-5"></div>
                  <p className="text-white font-semibold mb-2">AI is searching…</p>
                  <div className="flex items-center justify-center gap-4 text-xs text-slate-400">
                    <span className="flex items-center gap-1">
                      <span className="relative flex h-1.5 w-1.5"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span><span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-blue-400"></span></span>
                      TF-IDF engine
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="relative flex h-1.5 w-1.5"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" style={{animationDelay:'0.3s'}}></span><span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-cyan-400"></span></span>
                      Neural engine
                    </span>
                  </div>
                </div>
              )}

              <div className={viewMode === "grid" ? "grid md:grid-cols-2 gap-4" : "space-y-4"}>
                {results.map((c, i) => (
                  <div key={c.id} className="course-card result-card" style={{ animationDelay: `${i * 0.06}s` }}>
                    <div className="relative">
                      <img src={c.thumbnail} alt={c.title} className="w-full h-36 object-cover"/>
                      <div className="absolute top-2 left-2 flex gap-1">
                        <span className={`badge ${platformColors[c.platform]}`}>{platformNames[c.platform]}</span>
                        {c.free && <span className="badge badge-green">Free</span>}
                      </div>
                      <div className="absolute top-2 right-2">
                        <button onClick={() => toggleBookmark(c.id)} className={`btn-bookmark ${bookmarks.has(c.id) ? 'active' : ''}`}>
                          <svg width="14" height="14" fill={bookmarks.has(c.id) ? 'currentColor' : 'none'} viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" d="M5 5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-3.5L5 21V5z"/></svg>
                        </button>
                      </div>
                      <div className="absolute bottom-2 right-2 badge-blue badge font-mono text-xs">{c.match}% match</div>
                    </div>
                    <div className="p-4">
                      <h3 className="text-white font-semibold text-sm leading-snug mb-2">{c.title}</h3>
                      <p className="text-slate-400 text-xs mb-3">by {c.instructor}</p>
                      <div className="flex items-center gap-2 mb-3">
                        <span className="stars text-sm">{'★'.repeat(Math.round(c.rating))}</span>
                        <span className="text-slate-400 text-xs">{c.rating} ({(c.reviews/1000).toFixed(0)}K reviews)</span>
                      </div>
                      <div className="flex flex-wrap gap-1 mb-3">
                        <span className="badge badge-blue">{c.difficulty}</span>
                        <span className="text-slate-500 text-xs flex items-center gap-1">⏱ {c.duration}h</span>
                      </div>
                      <div className="score-bar mb-3"><div className="score-bar-fill" style={{ width: `${c.match}%` }}></div></div>
                      <div className="flex items-center justify-between">
                        <span className="text-white font-bold">{c.free ? 'Free' : '$' + c.price}</span>
                        <div className="flex gap-2">
                          <Link href={`/course-detail?id=${c.id}`} className="btn-ghost text-xs px-3 py-1.5">Details</Link>
                          <button className="btn-primary text-xs px-3 py-1.5"><span>Enroll</span></button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
