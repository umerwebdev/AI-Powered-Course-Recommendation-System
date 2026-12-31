"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function CourseDetailContent() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id");

  return (
    <div className="bg-grid min-h-screen">
      <div className="aurora" />
      <nav className="nav">
        <div className="container flex items-center justify-between w-full max-w-7xl mx-auto">
          <Link href="/" className="nav-logo gradient-text flex items-center gap-2">
            ✦ CourseFusion
          </Link>
          <div className="hidden md:flex items-center gap-1">
            <Link href="/" className="nav-link">
              Home
            </Link>
            <Link href="/search" className="nav-link">
              Search
            </Link>
          </div>
        </div>
      </nav>

      <main className="pt-24 pb-16 relative z-10 max-w-4xl mx-auto px-6">
        <div id="course-details" className="glass rounded-3xl overflow-hidden border border-blue-500/15">
          <div className="p-8 md:p-12">
            <span className="badge badge-blue mb-4">Course ID: {id ?? "N/A"}</span>
            <h1 className="text-3xl md:text-5xl font-display font-bold text-white mb-6">Course Advanced View</h1>
            <p className="text-slate-400 text-lg leading-relaxed mb-8">
              This view will provide deep insights using NLP summarization from multiple reviews and detailed
              comparisons of curriculum across platforms. (Feature coming soon to backend)
            </p>
            <div className="flex gap-4">
              <Link href="/search" className="btn-primary px-8 py-3">
                <span>Back to Search</span>
              </Link>
              <button className="btn-ghost px-8 py-3">Bookmark Course</button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function CourseDetailPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-white">Loading...</div>}>
      <CourseDetailContent />
    </Suspense>
  );
}
