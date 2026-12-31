"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar from "../components/Navbar";
import { API_BASE_URL } from "../../lib/api";

interface BookmarkedCourse {
  bookmark_id: number;
  id: number;
  title: string;
  instructor?: string;
  platform?: string;
  rating?: number;
  price?: number;
  thumbnail?: string;
  tags?: string[];
  url?: string;
  bookmarked_at: string;
}

const platformClass: Record<string, string> = {
  youtube: "platform-youtube", coursera: "platform-coursera", udemy: "platform-udemy",
};
const platformName: Record<string, string> = {
  youtube: "YouTube", coursera: "Coursera", udemy: "Udemy",
};

export default function BookmarksPage() {
  const router = useRouter();
  const [bookmarks, setBookmarks] = useState<BookmarkedCourse[]>([]);
  const [loading, setLoading]     = useState(true);
  const [removing, setRemoving]   = useState<number | null>(null);
  const [generatingFor, setGeneratingFor] = useState<number | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("cf_token");
    if (!token) { router.push("/login"); return; }

    fetch(`${API_BASE_URL}/api/bookmarks`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.json())
      .then(data => setBookmarks(data.bookmarks || []))
      .catch(() => setBookmarks([]))
      .finally(() => setLoading(false));
  }, [router]);

  const removeBookmark = async (bookmarkId: number) => {
    const token = localStorage.getItem("cf_token");
    setRemoving(bookmarkId);
    try {
      await fetch(`${API_BASE_URL}/api/bookmarks/${bookmarkId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      setTimeout(() => {
        setBookmarks(prev => prev.filter(b => b.bookmark_id !== bookmarkId));
        setRemoving(null);
      }, 300);
    } catch {
      setRemoving(null);
    }
  };

  const handleTakeTest = async (course: BookmarkedCourse) => {
    setGeneratingFor(course.bookmark_id);
    const token = localStorage.getItem("cf_token");
    try {
      const res = await fetch(`${API_BASE_URL}/api/course-challenge/${course.id}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          course_title: course.title,
          tags: course.tags,
          platform: course.platform
        })
      });
      if (res.ok) {
        const data = await res.json();
        router.push(`/course-test/${data.challenge.slug}?courseId=${course.id}`);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setGeneratingFor(null);
    }
  };

  return (
    <div className="min-h-screen" style={{ background: "var(--blue-950)" }}>
      <div className="aurora"/>
      <Navbar/>

      <main className="relative z-10 pt-24 pb-20">
        <div className="container max-w-6xl mx-auto px-4">

          {/* Header */}
          <div className="flex items-center justify-between mb-8">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <span className="badge badge-blue">Saved</span>
              </div>
              <h1 className="text-3xl font-bold text-white">My Bookmarks</h1>
              <p className="text-slate-400 mt-1">
                {loading ? "Loading…" : `${bookmarks.length} course${bookmarks.length !== 1 ? "s" : ""} saved`}
              </p>
            </div>
            <Link href="/search" className="btn-primary text-sm px-5 py-2.5">
              <svg width="16" height="16" fill="none" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8" stroke="currentColor" strokeWidth="2"/><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="m21 21-4.35-4.35"/></svg>
              <span>Find More Courses</span>
            </Link>
          </div>

          {/* Loading skeleton */}
          {loading && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="course-card animate-pulse">
                  <div className="w-full bg-slate-800 rounded-t-2xl" style={{ aspectRatio: "16/9" }}/>
                  <div className="p-4 flex flex-col gap-3">
                    <div className="h-4 bg-slate-700 rounded w-3/4"/>
                    <div className="h-3 bg-slate-800 rounded w-1/2"/>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Empty state */}
          {!loading && bookmarks.length === 0 && (
            <div className="glass rounded-3xl p-16 text-center border border-blue-500/15">
              <div className="text-6xl mb-4">🔖</div>
              <h2 className="text-xl font-bold text-white mb-2">No bookmarks yet</h2>
              <p className="text-slate-400 mb-6">Start exploring courses and save the ones you love.</p>
              <Link href="/search" className="btn-primary px-8 py-3"><span>Explore Courses</span></Link>
            </div>
          )}

          {/* Bookmarks grid */}
          {!loading && bookmarks.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {bookmarks.map(course => {
                const isFree = !course.price || course.price === 0;
                return (
                  <div
                    key={course.bookmark_id}
                    className="course-card flex flex-col"
                    style={{
                      opacity: removing === course.bookmark_id ? 0 : 1,
                      transform: removing === course.bookmark_id ? "scale(0.95)" : "scale(1)",
                      transition: "opacity 0.3s ease, transform 0.3s ease",
                    }}
                  >
                    {/* Thumbnail */}
                    <div className="relative overflow-hidden" style={{ aspectRatio: "16/9" }}>
                      {course.thumbnail ? (
                        <img
                          src={course.thumbnail}
                          alt={course.title}
                          className="w-full h-full object-cover"
                          style={{ transition: "transform 0.4s ease" }}
                          onMouseOver={e => (e.currentTarget.style.transform = "scale(1.05)")}
                          onMouseOut={e => (e.currentTarget.style.transform = "scale(1)")}
                          onError={e => { e.currentTarget.style.display = "none"; }}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-900/40 to-slate-900">
                          <span className="text-4xl">📚</span>
                        </div>
                      )}
                      <div className="absolute inset-0" style={{ background: "linear-gradient(to top, rgba(2,8,23,0.7) 0%, transparent 50%)" }}/>
                      {course.platform && (
                        <span className={`badge ${platformClass[course.platform] || "badge-blue"} absolute top-2 left-2 text-xs`}>
                          {platformName[course.platform] || course.platform}
                        </span>
                      )}
                      <span className={`badge absolute top-2 right-2 text-xs ${isFree ? "badge-green" : "badge-yellow"}`}>
                        {isFree ? "Free" : `$${course.price}`}
                      </span>
                      <button
                        id={`remove-bookmark-${course.bookmark_id}`}
                        onClick={() => removeBookmark(course.bookmark_id)}
                        className="absolute bottom-2 right-2 w-8 h-8 rounded-lg flex items-center justify-center text-red-400 hover:text-red-300 hover:bg-red-500/20 transition-all"
                        title="Remove bookmark"
                      >
                        <svg width="14" height="14" fill="none" viewBox="0 0 24 24">
                          <path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
                        </svg>
                      </button>
                    </div>

                    {/* Content */}
                    <div className="p-4 flex flex-col gap-2 flex-1">
                      <h3 className="text-white font-semibold text-sm leading-snug line-clamp-2">{course.title}</h3>
                      {course.instructor && <p className="text-slate-400 text-xs">{course.instructor}</p>}
                      {course.tags && course.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-auto pt-2">
                          {course.tags.slice(0, 3).map(t => (
                            <span key={t} className="text-xs px-2 py-0.5 rounded-full text-slate-400 border border-blue-900/40">{t}</span>
                          ))}
                        </div>
                      )}
                      {course.rating && (
                        <div className="flex items-center gap-1 mt-1">
                          <span className="text-yellow-400 text-xs">★</span>
                          <span className="text-slate-300 text-xs font-medium">{course.rating}</span>
                        </div>
                      )}
                      <div className="flex flex-col gap-2 mt-2">
                        <button
                          onClick={() => handleTakeTest(course)}
                          disabled={generatingFor === course.bookmark_id}
                          className="btn-primary text-xs px-3 py-2 justify-center"
                        >
                          {generatingFor === course.bookmark_id ? "Generating..." : "🎯 Take Test"}
                        </button>
                        {course.url ? (
                          <a href={course.url} className="btn-ghost text-xs px-3 py-2 justify-center" target="_blank" rel="noopener noreferrer">Enroll Now →</a>
                        ) : (
                          <span className="btn-ghost text-xs px-3 py-2 justify-center opacity-50 cursor-not-allowed">No Link</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

