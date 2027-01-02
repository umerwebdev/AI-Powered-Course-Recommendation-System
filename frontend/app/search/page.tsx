"use client";

import { Suspense, useCallback, useRef, useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import CourseMatch from "../components/CourseMatch";
import Navbar from "../components/Navbar";
import { ApiError, api } from "@/lib/api";
import { loginUrl, useAuth } from "@/lib/auth";
import { Course, courseraSearchUrl, lengthLabel, platformColors, platformNames, popularity, priceLabel } from "@/lib/courses";
import "./page.css";

const modelDescriptions = {
  both:   'Uses both engines together. Best for most searches.',
  tfidf:  'Keyword-based matching. Fast and precise for specific technical terms.',
  neural: 'Deep semantic understanding. Finds conceptually related courses even with different wording.',
};

/** The server sends at most this many */
const MAX_RESULTS = 200;

const youtubeMessages: Record<string, string> = {
  saved: "Includes YouTube courses saved from an earlier search.",
  failed: "YouTube could not be reached, so only saved videos are shown.",
  limit: "Today's YouTube searches are used up, so only saved videos are shown. New searches work again tomorrow.",
  no_key: "Showing saved YouTube courses. Searching for new ones needs a YouTube key.",
  bad_key: "YouTube refused the site's key, so only saved videos are shown.",
};

interface SearchInfo {
  understood: { topic: string; level: string | null; max_price: number | null; max_hours: number | null };
  close_match: boolean;
  /** Null when YouTube was not part of the search */
  youtube: { status: string; added: number; rounds: number; max_rounds: number } | null;
  personal: boolean;
}

function SearchPage() {
  const [query, setQuery] = useState("");
  const [currentModel, setCurrentModel] = useState("both");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<Course[]>([]);
  const [allFetchedResults, setAllFetchedResults] = useState<Course[]>([]);
  const [info, setInfo] = useState<SearchInfo | null>(null);
  const [error, setError] = useState("");
  const [hidden, setHidden] = useState<Course | null>(null);
  const [findingMore, setFindingMore] = useState(false);
  const latest = useRef(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [platforms, setPlatforms] = useState({ youtube: true, ocw: true, coursera: true, udemy: true });
  const [priceRange, setPriceRange] = useState(200);
  const [difficulty, setDifficulty] = useState("all");
  const [duration, setDuration] = useState("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const router = useRouter();
  const urlQuery = useSearchParams().get("q") || "";
  const { user, ready } = useAuth();
  const userId = user?.id;
  const [bookmarks, setBookmarks] = useState<Set<number>>(new Set());
  const [searchPerformed, setSearchPerformed] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [showFilters, setShowFilters] = useState(false);

  const togglePlatform = (p: string) => {
    setPlatforms(prev => ({ ...prev, [p as keyof typeof prev]: !prev[p as keyof typeof prev] }));
  };

  // The address holds the search, so Back, reload and shared links all work
  const handleSearch = () => {
    const next = query.trim();
    if (!next) return;
    if (next === urlQuery) runSearch(next);
    else router.push(`/search?q=${encodeURIComponent(next)}`);
  };

  // Look deeper on YouTube and add what is found, without losing the current results
  const findMore = async () => {
    if (!info?.youtube) return;
    const request = latest.current;
    const active = Object.entries(platforms).filter(([, on]) => on).map(([name]) => name);
    setFindingMore(true);
    setError("");
    try {
      const data = await api("/api/search", { method: "POST", body: { query: urlQuery, model: currentModel, platforms: active, youtube_rounds: info.youtube.rounds + 1 } });
      if (request !== latest.current) return;
      setAllFetchedResults(data.results);
      setInfo(data);
    } catch {
      if (request === latest.current) setError("More courses could not be loaded. Please try again.");
    } finally {
      setFindingMore(false);
    }
  };

  const runSearch = useCallback(async (query: string) => {
    const request = ++latest.current; // ignore answers to older searches
    const active = Object.entries(platforms).filter(([, on]) => on).map(([name]) => name);
    setSearchPerformed(true);
    setAllFetchedResults([]);
    setResults([]);
    setInfo(null);
    setHidden(null);
    setError("");
    if (active.length === 0) {
      setLoading(false);
      setError("Turn on at least one platform to search.");
      return;
    }
    setLoading(true);
    try {
      const data = await api("/api/search", { method: "POST", body: { query, model: currentModel, platforms: active } });
      if (request !== latest.current) return;
      setAllFetchedResults(data.results);
      setInfo(data);
      setRecentSearches(prev => [query, ...prev.filter(s => s !== query)].slice(0, 5));
    } catch {
      if (request === latest.current) setError("Courses could not be loaded. Check that the server is running and try again.");
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, [currentModel, platforms]);

  useEffect(() => { setQuery(urlQuery); }, [urlQuery]);

  // Search again when the address, platforms, engine or account changes
  useEffect(() => {
    if (!ready) return;
    if (urlQuery) runSearch(urlQuery);
    else { latest.current++; setLoading(false); setSearchPerformed(false); setAllFetchedResults([]); }
  }, [urlQuery, runSearch, ready, userId]);

  useEffect(() => {
    const filtered = allFetchedResults.filter(c => {
      // Price filter. Courses with an unknown price stay in and say so.
      if (priceRange < 200 && c.price !== null && c.price > priceRange) return false;
      
      // Difficulty filter
      if (difficulty !== "all") {
        // Courses for all levels, or with another kind of level such as "Undergraduate", stay in
        const level = (c.difficulty || "").toLowerCase();
        const words = difficulty === "advanced" ? ["advanced", "expert"] : [difficulty];
        const known = ["beginner", "intermediate", "advanced", "expert"].some(w => level.includes(w));
        if (known && !level.includes("all level") && !words.some(w => level.includes(w))) return false;
      }

      // Duration filter
      if (duration !== "all" && c.duration) {
        if (duration === "< 2h" && c.duration >= 2) return false;
        if (duration === "2h - 5h" && (c.duration < 2 || c.duration > 5)) return false;
        if (duration === "> 5h" && c.duration <= 5) return false;
      }

      return true;
    });
    setResults(filtered);
    setCurrentPage(1);
  }, [allFetchedResults, priceRange, difficulty, duration]);

  // Load the learner's saved courses
  useEffect(() => {
    if (!userId) { setBookmarks(new Set()); return; }
    api("/api/bookmarks")
      .then(data => setBookmarks(new Set(data.bookmarks.map((c: any) => c.id))))
      .catch(err => console.error("Error loading saved courses:", err));
  }, [userId]);

  const toggleBookmark = async (id: number) => {
    if (!user) {
      router.push(loginUrl(`/search?q=${encodeURIComponent(urlQuery)}`));
      return;
    }
    const isSaved = bookmarks.has(id);
    try {
      await api(isSaved ? `/api/bookmarks/course/${id}` : "/api/bookmarks",
        isSaved ? { method: "DELETE" } : { method: "POST", body: { course_id: id } });
    } catch (err) {
      // Already in the wanted state, for example changed in another tab
      if (!(err instanceof ApiError && err.status === (isSaved ? 404 : 409))) {
        alert("Could not update the saved course. Please try again.");
        return;
      }
    }
    setBookmarks(prev => {
      const next = new Set(prev);
      if (isSaved) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const dismiss = async (course: Course) => {
    try {
      await api(`/api/dismissed/${course.id}`, { method: "POST" });
      setAllFetchedResults(prev => prev.filter(c => c.id !== course.id));
      setHidden(course);
    } catch {
      setError("That did not save. Please try again.");
    }
  };

  const undoDismiss = async (course: Course) => {
    try {
      await api(`/api/dismissed/${course.id}`, { method: "DELETE" });
      runSearch(urlQuery);
    } catch {
      setError("That did not save. Please try again.");
    }
  };

  const clearSearch = () => {
    setQuery("");
    setSearchPerformed(false);
    setResults([]);
    setAllFetchedResults([]);
    router.replace("/search");
  };

  // Asking again only helps when YouTube was reachable and there is more to look through
  const canFindMore = Boolean(info?.youtube && results.length > 0 && (info.youtube.status === "failed"
    || (["live", "saved"].includes(info.youtube.status) && info.youtube.rounds < info.youtube.max_rounds)));

  const ITEMS_PER_PAGE = 10;
  const totalPages = Math.ceil(results.length / ITEMS_PER_PAGE);
  const paginatedResults = results.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  return (
    <div className="min-h-screen">
      <div className="aurora"></div>

      <Navbar />

      <main className="pt-24 pb-16 relative z-10">
        <div className="max-w-7xl mx-auto px-6">
          <div className="mb-8" style={{ animation: 'fadeUp 0.5s ease forwards' }}>
            <h1 className="font-display text-3xl font-bold text-white mb-2">
              Find Your <span className="gradient-text">Perfect Course</span>
            </h1>
            <p className="text-slate-400 text-sm">Describe what you want to learn. Our AI searches across all platforms in seconds.</p>
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[320px_minmax(0,1fr)] gap-6 items-start">
            <button onClick={() => setShowFilters(open => !open)} aria-expanded={showFilters} aria-controls="search-filters"
              className="btn-ghost justify-center py-3 lg:hidden">{showFilters ? "Hide filters" : "Show filters"}</button>
            <aside id="search-filters" className={`${showFilters ? "" : "hidden"} lg:block glass rounded-2xl border border-blue-500/15 overflow-hidden lg:sticky lg:top-24`} style={{ animation: 'fadeUp 0.5s 0.1s ease both' }}>
              <div className="px-5 py-4 border-b border-blue-900/30 flex items-center justify-between">
                <h2 className="text-white font-semibold text-sm flex items-center gap-2">
                  <svg width="16" height="16" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M3 6h18M6 12h12M10 18h4"/></svg>
                  Search Filters
                </h2>
                <button onClick={() => {
                  setPlatforms({ youtube: true, ocw: true, coursera: true, udemy: true });
                  setPriceRange(200);
                  setDifficulty("all");
                  setDuration("all");
                }} className="text-blue-400 text-xs hover:text-blue-300 transition-colors font-medium">Reset All</button>
              </div>

              <div className="p-5 space-y-7">
                <div>
                  <h3 className="text-slate-300 text-xs font-semibold uppercase tracking-widest mb-3">Platform</h3>
                  <div className="space-y-2">
                    {/* All Platforms */}
                    <label className="flex items-center justify-between cursor-pointer group">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold text-white shadow-sm" style={{background:'linear-gradient(135deg,#1d4ed8,#0ea5e9)'}}>✦</div>
                        <span className="text-sm text-slate-300 group-hover:text-white transition-colors">All Platforms</span>
                      </div>
                      <label className="toggle-switch cursor-pointer">
                        <input
                          type="checkbox"
                          checked={platforms.youtube && platforms.ocw && platforms.coursera && platforms.udemy}
                          onChange={(e) => {
                            const val = e.target.checked;
                            setPlatforms({ youtube: val, ocw: val, coursera: val, udemy: val });
                          }}
                        />
                        <span className="toggle-slider"></span>
                      </label>
                    </label>

                    {/* YouTube */}
                    <label className="flex items-center justify-between cursor-pointer group">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg flex items-center justify-center shadow-sm" style={{background:'rgba(255,0,0,0.18)'}}>
                          <svg width="14" height="14" viewBox="0 0 32 32" fill="none"><path d="M22.7 11.9c-.3-1-1.1-1.8-2.1-2.1C18.8 9.3 14 9.3 14 9.3s-4.8 0-6.6.5c-1 .3-1.8 1.1-2.1 2.1C5 13.7 5 16 5 16s0 2.3.5 4.1c.3 1 1.1 1.8 2.1 2.1 1.8.5 6.6.5 6.6.5s4.8 0 6.6-.5c1-.3 1.8-1.1 2.1-2.1.5-1.8.5-4.1.5-4.1s0-2.3-.7-4.1z" fill="#FF0000"/><path d="M13 19.5V12.5l6 3.5-6 3.5z" fill="white"/></svg>
                        </div>
                        <span className="text-sm text-slate-300 group-hover:text-white transition-colors">YouTube</span>
                        <span className="text-xs text-red-400 font-medium">Free</span>
                      </div>
                      <label className="toggle-switch cursor-pointer">
                        <input type="checkbox" checked={platforms.youtube} onChange={() => togglePlatform('youtube')} />
                        <span className="toggle-slider"></span>
                      </label>
                    </label>

                    {/* MIT OpenCourseWare */}
                    <label className="flex items-center justify-between cursor-pointer group">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg flex items-center justify-center shadow-sm" style={{background:'rgba(20,184,166,0.25)'}}>
                          <svg width="16" height="16" viewBox="0 0 32 32" fill="none"><path d="M4 7c4.5-1 8.5-.5 12 2 3.5-2.5 7.5-3 12-2v17c-4.5-1-8.5-.5-12 2-3.5-2.5-7.5-3-12-2V7zm12 2v17" stroke="#5eead4" strokeWidth="2.5" strokeLinejoin="round"/></svg>
                        </div>
                        <span className="text-sm text-slate-300 group-hover:text-white transition-colors">MIT OpenCourseWare</span>
                        <span className="text-xs text-teal-300 font-medium">Free</span>
                      </div>
                      <label className="toggle-switch cursor-pointer">
                        <input type="checkbox" checked={platforms.ocw} onChange={() => togglePlatform('ocw')} />
                        <span className="toggle-slider"></span>
                      </label>
                    </label>

                    {/* Coursera */}
                    <label className="flex items-center justify-between cursor-pointer group">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold text-white shadow-sm" style={{background:'rgba(0,86,210,0.35)'}}>C</div>
                        <span className="text-sm text-slate-300 group-hover:text-white transition-colors">Coursera</span>
                        <span className="text-xs text-blue-400 font-medium">Price on site</span>
                      </div>
                      <label className="toggle-switch cursor-pointer">
                        <input type="checkbox" checked={platforms.coursera} onChange={() => togglePlatform('coursera')} />
                        <span className="toggle-slider"></span>
                      </label>
                    </label>

                    {/* Udemy */}
                    <label className="flex items-center justify-between cursor-pointer group">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold text-white shadow-sm" style={{background:'rgba(167,51,231,0.35)'}}>U</div>
                        <span className="text-sm text-slate-300 group-hover:text-white transition-colors">Udemy</span>
                        <span className="text-xs text-purple-400 font-medium">Free / Paid</span>
                      </div>
                      <label className="toggle-switch cursor-pointer">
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
                  <h3 className="text-slate-300 text-xs font-semibold uppercase tracking-widest mb-3">Course Length</h3>
                  <div className="flex flex-wrap gap-2">
                    {['all', '< 2h', '2h - 5h', '> 5h'].map(d => (
                      <button key={d} className={`chip ${duration === d ? 'selected' : ''}`} onClick={() => setDuration(d)}>{d === 'all' ? 'Any Length' : d}</button>
                    ))}
                  </div>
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

                <div className="flex flex-wrap items-center gap-3">
                  <button onClick={handleSearch} className="btn-primary basis-full sm:basis-0 flex-1 justify-center py-3 text-base" style={{ animation: 'searchPulse 3s ease-in-out infinite' }}>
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
              {!loading && results.length === 0 && !searchPerformed && allFetchedResults.length === 0 && (
                <div className="glass rounded-2xl p-12 border border-blue-500/15 text-center">
                  <div className="w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-6 glow-blue" style={{background:'linear-gradient(135deg,rgba(29,78,216,0.2),rgba(14,165,233,0.15))', border:'1px solid rgba(37,99,235,0.25)'}}>
                    <svg width="36" height="36" fill="none" viewBox="0 0 24 24"><path stroke="#60a5fa" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636-.707.707M21 12h-1M4 12H3m3.343-5.657-.707-.707m2.828 9.9a5 5 0 1 1 7.072 0l-.548.547A3.374 3.374 0 0 0 14 18.469V19a2 2 0 1 1-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"/></svg>
                  </div>
                  <h3 className="text-white font-bold text-xl mb-2">Ask AI to find a course</h3>
                  <p className="text-slate-400 text-sm max-w-sm mx-auto mb-6">Describe your learning goal in natural language. Be specific for best results.</p>
                  <div className="text-left max-w-sm mx-auto space-y-2">
                    <p className="text-slate-500 text-xs uppercase tracking-widest font-semibold mb-3">Examples</p>
                    <p onClick={() => setQuery("I want to learn Python for machine learning from scratch")} className="text-blue-300 text-sm font-mono hover:text-blue-200 cursor-pointer">"I want to learn Python for machine learning from scratch"</p>
                    <p onClick={() => setQuery("Best course with projects for intermediate developers")} className="text-blue-300 text-sm font-mono hover:text-blue-200 cursor-pointer">"Best course with projects for intermediate developers"</p>
                    <p onClick={() => setQuery("Free course on data analysis")} className="text-blue-300 text-sm font-mono hover:text-blue-200 cursor-pointer">"Free course on data analysis"</p>
                  </div>
                </div>
              )}

              {/* No Results After Filter */}
              {!loading && searchPerformed && allFetchedResults.length > 0 && results.length === 0 && (
                <div className="glass rounded-2xl p-10 border border-blue-500/15 text-center">
                  <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4" style={{background:'rgba(239,68,68,0.1)', border:'1px solid rgba(239,68,68,0.2)'}}>
                    <svg width="28" height="28" fill="none" viewBox="0 0 24 24"><path stroke="#f87171" strokeWidth="1.5" strokeLinecap="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg>
                  </div>
                  <h3 className="text-white font-bold text-lg mb-2">No courses match your filters</h3>
                  <p className="text-slate-400 text-sm mb-4">{allFetchedResults.length} courses were found for your query, but your active filters removed all of them.</p>
                  <button onClick={() => { setDifficulty("all"); setDuration("all"); setPriceRange(200); }} className="btn-ghost text-sm px-5 py-2">Reset Filters</button>
                </div>
              )}

              {/* No API Results */}
              {!loading && !error && searchPerformed && allFetchedResults.length === 0 && (
                <div className="glass rounded-2xl p-10 border border-blue-500/15 text-center">
                  <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4" style={{background:'rgba(37,99,235,0.1)', border:'1px solid rgba(37,99,235,0.2)'}}>
                    <svg width="28" height="28" fill="none" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8" stroke="#60a5fa" strokeWidth="1.5"/><path d="m21 21-4.35-4.35" stroke="#60a5fa" strokeWidth="1.5" strokeLinecap="round"/></svg>
                  </div>
                  <h3 className="text-white font-bold text-lg mb-2">No courses found</h3>
                  <p className="text-slate-400 text-sm">Try a different search term or be more specific about your learning goal.</p>
                </div>
              )}

              {error && <p role="alert" className="glass rounded-2xl p-5 border border-red-500/30 text-red-300 text-sm">{error}</p>}
              {hidden && (
                <p role="status" className="text-slate-400 text-sm">
                  “{hidden.title}” is hidden. <button onClick={() => undoDismiss(hidden)} className="text-blue-400 hover:text-blue-300">Undo</button>
                </p>
              )}
              {!loading && results.length > 0 && info?.close_match === false && (
                <p role="status" className="glass rounded-2xl p-5 border border-amber-500/30 text-amber-200 text-sm">We found no close match for “{info.understood.topic}”. These are the nearest courses we have.</p>
              )}

              {/* Results Header */}
              {searchPerformed && !loading && results.length > 0 && (
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-white font-bold">
                      {results.length === allFetchedResults.length
                        ? `${results.length === MAX_RESULTS ? "Top " : ""}${results.length} Courses${results.length === MAX_RESULTS ? "" : " Found"}`
                        : `${results.length} of ${allFetchedResults.length} Courses`}
                    </h2>
                    {info && (
                      <div className="flex flex-wrap items-center gap-2 my-2 text-xs text-slate-400">
                        Understood:
                        <span className="badge badge-blue">{info.understood.topic}</span>
                        {info.understood.level && <span className="badge badge-blue">{info.understood.level}</span>}
                        {info.understood.max_price !== null && <span className="badge badge-green">{info.understood.max_price === 0 ? "free only" : `up to $${info.understood.max_price}`}</span>}
                        {info.understood.max_hours !== null && <span className="badge badge-blue">up to {info.understood.max_hours} hours</span>}
                      </div>
                    )}
                    <p className="text-slate-400 text-sm">Query: "{urlQuery}" · Model: {currentModel === 'both' ? 'TF-IDF + Neural' : currentModel.toUpperCase()}{results.length < allFetchedResults.length ? ' · Filters applied' : ''}</p>
                    {info?.youtube && (
                      <p className="text-slate-400 text-sm" role="status">
                        {info.youtube.status === "live" ? `Searched YouTube just now and added ${info.youtube.added} new courses.` : youtubeMessages[info.youtube.status]}
                      </p>
                    )}
                    {info?.personal && <p className="text-slate-400 text-sm">Ranked for you, using your <Link href="/goals" className="text-blue-400 hover:text-blue-300">goals</Link> and courses.</p>}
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
                {paginatedResults.map((c, i) => (
                  <div key={c.id} className="course-card result-card" style={{ animationDelay: `${i * 0.06}s` }}>
                    <div className="relative">
                      <img src={c.thumbnail} alt={c.title} className="w-full h-36 object-cover"/>
                      <div className="absolute top-2 left-2 flex gap-1 p-1 rounded-full bg-slate-950/85">
                        <span className={`badge ${platformColors[c.platform] || 'badge-blue'}`}>{platformNames[c.platform] || 'Udemy'}</span>
                        {c.price === 0 && <span className="badge badge-green">Free</span>}
                      </div>
                      <div className="absolute top-2 right-2">
                        <button onClick={() => toggleBookmark(c.id)} aria-label={bookmarks.has(c.id) ? "Remove from saved" : "Save course"} className={`btn-bookmark ${bookmarks.has(c.id) ? 'active' : ''}`}>
                          <svg width="14" height="14" fill={bookmarks.has(c.id) ? 'currentColor' : 'none'} viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" d="M5 5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-3.5L5 21V5z"/></svg>
                        </button>
                      </div>
                    </div>
                    <div className="p-4">
                      <h3 className="text-white font-semibold text-sm leading-snug mb-2"><Link href={`/course/${c.id}`} className="hover:text-blue-300">{c.title}</Link></h3>
                      {c.instructor && <p className="text-slate-400 text-xs mb-3">by {c.instructor}</p>}
                      <div className="flex flex-wrap gap-1 mb-3">
                        {c.difficulty && <span className="badge badge-blue">{c.difficulty}</span>}
                        {c.subject && <span className="badge badge-purple">{c.subject}</span>}
                        <span className="text-slate-400 text-xs flex items-center">{[lengthLabel(c), popularity(c)].filter(Boolean).join(" · ")}</span>
                      </div>
                      <CourseMatch course={c} />
                      <div className="flex items-center justify-between">
                        <span className={`text-white ${c.price === null ? "text-xs" : "font-bold"}`}>{priceLabel(c.price)}</span>
                        <div className="flex items-center gap-3">
                          {user && <button onClick={() => dismiss(c)} className="text-slate-400 hover:text-white text-xs">Not for me</button>}
                          <Link href={`/course/${c.id}`} className="btn-primary text-xs px-3 py-1.5"><span>View course</span></Link>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              
              {!loading && info && (canFindMore || platforms.coursera) && (
                <div className="flex flex-wrap justify-center gap-3 mt-6">
                  {canFindMore && <button onClick={findMore} disabled={findingMore} className="btn-ghost px-6 py-3 disabled:opacity-50">
                    {findingMore ? "Searching YouTube…" : info.youtube?.status === "failed" ? "Try YouTube again" : "Find more on YouTube"}
                  </button>}
                  {platforms.coursera && <a href={courseraSearchUrl(info.understood.topic)} target="_blank" rel="noopener noreferrer" className="btn-ghost px-6 py-3">Search on Coursera ↗</a>}
                </div>
              )}

              {!loading && results.some(c => c.platform === "youtube") && (
                <p className="text-slate-500 text-xs text-center mt-6">
                  YouTube courses are found with YouTube API Services. <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer" className="underline hover:text-slate-300">YouTube Terms</a> · <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="underline hover:text-slate-300">Google Privacy Policy</a>
                </p>
              )}

              {/* Pagination Controls */}
              {totalPages > 1 && (
                <div className="flex flex-wrap justify-center items-center gap-2 mt-8 bg-blue-900/10 p-4 rounded-xl border border-blue-500/10">
                  {/* Previous */}
                  <button 
                    onClick={() => {
                      setCurrentPage(p => Math.max(1, p - 1));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    disabled={currentPage === 1}
                    className="btn-ghost px-3 py-2 text-sm disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1"
                  >
                    <svg width="14" height="14" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7"/></svg>
                    Prev
                  </button>

                  {/* Page Number Buttons */}
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter(p => p === 1 || p === totalPages || (p >= currentPage - 2 && p <= currentPage + 2))
                    .reduce<(number | '...')[]>((acc, p, idx, arr) => {
                      if (idx > 0 && (arr[idx - 1] as number) < p - 1) acc.push('...');
                      acc.push(p);
                      return acc;
                    }, [])
                    .map((p, idx) =>
                      p === '...' ? (
                        <span key={`ellipsis-${idx}`} className="text-slate-500 px-1 text-sm">…</span>
                      ) : (
                        <button
                          key={p}
                          onClick={() => {
                            setCurrentPage(p as number);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className={`w-9 h-9 rounded-lg text-sm font-semibold transition-all ${
                            currentPage === p
                              ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/40'
                              : 'text-slate-400 hover:text-white hover:bg-blue-900/30'
                          }`}
                        >
                          {p}
                        </button>
                      )
                    )
                  }

                  {/* Next */}
                  <button 
                    onClick={() => {
                      setCurrentPage(p => Math.min(totalPages, p + 1));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    disabled={currentPage === totalPages}
                    className="btn-ghost px-3 py-2 text-sm disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1"
                  >
                    Next
                    <svg width="14" height="14" fill="none" viewBox="0 0 24 24"><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7"/></svg>
                  </button>

                  {/* Page info */}
                  <span className="w-full text-center text-xs text-slate-500 mt-1">
                    Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1}–{Math.min(currentPage * ITEMS_PER_PAGE, results.length)} of {results.length} courses
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function SearchRoute() {
  return <Suspense><SearchPage /></Suspense>;
}
