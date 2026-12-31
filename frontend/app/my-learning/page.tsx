"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Navbar from "../components/Navbar";
import { api } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { Course, CourseTest, Enrollment, durationLabel, platformColors, platformNames, priceLabel } from "@/lib/courses";

type Item = Enrollment & { course: Course; test: CourseTest | null };

const tabs = [
  { key: "learning", label: "Learning", empty: "You are not taking any courses yet.", hint: "Enroll in a course and it will appear here with your progress." },
  { key: "finished", label: "Finished", empty: "No finished courses yet.", hint: "Courses move here when you reach 100%." },
  { key: "saved", label: "Saved", empty: "No saved courses yet.", hint: "Save a course to come back to it later." },
];

function MyLearning() {
  const user = useRequireAuth();
  const router = useRouter();
  const requested = useSearchParams().get("tab");
  const tab = tabs.find(t => t.key === requested) || tabs[0];
  const [enrollments, setEnrollments] = useState<Item[] | null>(null);
  const [saved, setSaved] = useState<Course[] | null>(null);
  const [error, setError] = useState("");
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    Promise.all([api("/api/enrollments"), api("/api/bookmarks")])
      .then(([e, b]) => { setEnrollments(e.enrollments); setSaved(b.bookmarks); })
      .catch(() => setError("Could not load your courses. Make sure the backend is running, then reload."));
  }, [userId]);

  const removeSaved = async (id: number) => {
    setError("");
    try {
      await api(`/api/bookmarks/course/${id}`, { method: "DELETE" });
      setSaved(prev => prev && prev.filter(c => c.id !== id));
    } catch {
      setError("Could not remove the course. Please try again.");
    }
  };

  if (!user) return null;

  const loaded = enrollments && saved;
  const lists: Record<string, { course: Course; enrollment?: Item }[]> = {
    learning: (enrollments || []).filter(e => e.status === "learning").map(e => ({ course: e.course, enrollment: e })),
    finished: (enrollments || []).filter(e => e.status === "finished").map(e => ({ course: e.course, enrollment: e })),
    saved: (saved || []).map(course => ({ course })),
  };
  const items = lists[tab.key];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-3xl font-bold text-white">My Learning</h1>
        <Link href="/search" className="btn-primary text-sm px-5 py-2.5"><span>Find courses</span></Link>
      </div>

      <div className="flex gap-2 mb-8 border-b border-blue-900/40" role="tablist">
        {tabs.map(t => (
          <button key={t.key} role="tab" aria-selected={t.key === tab.key}
            onClick={() => router.replace(`/my-learning?tab=${t.key}`, { scroll: false })}
            className={`px-3 sm:px-4 py-3 text-sm font-medium border-b-2 -mb-px ${t.key === tab.key ? "border-blue-500 text-white" : "border-transparent text-slate-400 hover:text-white"}`}>
            {t.label}{loaded ? ` (${lists[t.key].length})` : ""}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="text-red-400 mb-6">{error}</p>}
      {!loaded && !error && <p className="text-slate-400">Loading your courses…</p>}

      {loaded && items.length === 0 && (
        <div className="glass rounded-2xl p-10 text-center border border-blue-500/15">
          <h2 className="text-lg font-semibold text-white mb-2">{tab.empty}</h2>
          <p className="text-slate-400">{tab.hint}</p>
        </div>
      )}

      {loaded && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map(({ course, enrollment }) => (
            <article key={course.id} className="course-card flex flex-col">
              <Link href={`/course/${course.id}`} className="block flex-1">
                <img src={course.thumbnail} alt="" className="w-full aspect-video object-cover" />
                <div className="p-4 pb-0">
                  <span className={`badge ${platformColors[course.platform] || "badge-blue"} mb-2`}>
                    {platformNames[course.platform] || course.platform}
                  </span>
                  <h2 className="text-white font-semibold leading-snug line-clamp-2">{course.title}</h2>
                  <p className="text-slate-400 text-xs mt-2">
                    {[priceLabel(course.price), durationLabel(course.duration)].filter(Boolean).join(" · ")}
                  </p>
                </div>
              </Link>
              <div className="p-4">
                {enrollment ? (
                  <>
                    <div className="score-bar mb-2"><div className="score-bar-fill" style={{ width: `${enrollment.progress}%` }} /></div>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-400">{enrollment.progress}% complete</span>
                      <Link href={`/course/${course.id}`} className="text-blue-400 hover:text-blue-300 font-medium">
                        {enrollment.status === "finished" ? "View course" : "Continue"}
                      </Link>
                    </div>
                    {enrollment.test && (
                      <Link href={`/course/${course.id}/test`}
                        className={`block text-sm mt-3 pt-3 border-t border-blue-900/40 ${enrollment.test.passed ? "text-green-400" : "text-blue-400 hover:text-blue-300"}`}>
                        {enrollment.test.skill.name} test: {enrollment.test.passed ? "passed ✓" : "take it"}
                      </Link>
                    )}
                  </>
                ) : (
                  <div className="flex justify-between text-sm">
                    <Link href={`/course/${course.id}`} className="text-blue-400 hover:text-blue-300 font-medium">View course</Link>
                    <button onClick={() => removeSaved(course.id)} className="text-slate-500 hover:text-red-400">Remove</button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}

export default function MyLearningPage() {
  return (
    <div className="min-h-screen">
      <div className="aurora" />
      <Navbar />
      <main className="relative z-10 pt-24 pb-20 max-w-6xl mx-auto px-4">
        <Suspense><MyLearning /></Suspense>
      </main>
    </div>
  );
}
