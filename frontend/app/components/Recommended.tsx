"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import CourseMatch from "./CourseMatch";
import { api } from "@/lib/api";
import { Course, durationLabel, platformColors, platformNames, priceLabel } from "@/lib/courses";

/** Courses picked for the signed-in learner. */
export default function Recommended({ limit = 3 }: { limit?: number }) {
  const [data, setData] = useState<{ recommendations: Course[]; has_goals: boolean } | null>(null);
  const [hidden, setHidden] = useState<Course | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() =>
    api(`/api/recommendations?limit=${limit}`)
      .then(d => { setData(d); setError(""); })
      .catch(() => setError("Recommendations could not be loaded.")), [limit]);

  useEffect(() => { load(); }, [load]);

  const dismiss = async (course: Course, undo = false) => {
    try {
      await api(`/api/dismissed/${course.id}`, { method: undo ? "DELETE" : "POST" });
      setHidden(undo ? null : course);
      await load();
    } catch {
      setError("That did not save. Please try again.");
    }
  };

  const courses = data?.recommendations || [];
  return (
    <section className="mb-8" aria-label="Recommended courses">
      <div className="flex justify-between items-baseline mb-3">
        <h2 className="text-lg font-semibold text-white">Recommended for you</h2>
        {data?.has_goals && <Link href="/goals" className="text-blue-400 hover:text-blue-300 text-sm">Edit goals</Link>}
      </div>
      {error && <p role="alert" className="text-red-400 text-sm mb-3">{error}</p>}
      {hidden && (
        <p role="status" className="text-slate-400 text-sm mb-3">
          “{hidden.title}” is hidden. <button onClick={() => dismiss(hidden, true)} className="text-blue-400 hover:text-blue-300">Undo</button>
        </p>
      )}
      {!data && !error && <p className="text-slate-400 text-sm">Finding courses for you…</p>}
      {data && !data.has_goals && (
        <div className="glass rounded-2xl p-5 border border-blue-500/20 mb-4 flex flex-wrap items-center justify-between gap-4">
          <p className="text-slate-300 text-sm">
            {courses.length ? "These are based on courses you saved or joined. Set goals for better picks." : "Tell us what you want to learn and we will pick courses for you."}
          </p>
          <Link href="/goals" className="btn-primary text-sm px-5 py-2"><span>Set my goals</span></Link>
        </div>
      )}
      {data?.has_goals && courses.length === 0 && (
        <p className="text-slate-400 text-sm">
          No courses fit your goals and budget. <Link href="/goals" className="text-blue-400 hover:text-blue-300">Change your goals</Link>.
        </p>
      )}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {courses.map(c => (
          <article key={c.id} className="course-card flex flex-col">
            <img src={c.thumbnail} alt="" className="w-full h-32 object-cover" />
            <div className="p-4 flex flex-col flex-1">
              <div><span className={`badge ${platformColors[c.platform] || "badge-blue"} mb-2`}>{platformNames[c.platform] || c.platform}</span></div>
              <h3 className="text-white text-sm font-semibold leading-snug mb-1">
                <Link href={`/course/${c.id}`} className="hover:text-blue-300">{c.title}</Link>
              </h3>
              <p className="text-slate-400 text-xs mb-3">{[priceLabel(c.price), c.difficulty, durationLabel(c.duration)].filter(Boolean).join(" · ")}</p>
              <CourseMatch course={c} />
              <div className="mt-auto flex items-center justify-between">
                <button onClick={() => dismiss(c)} className="text-slate-400 hover:text-white text-xs">Not for me</button>
                <Link href={`/course/${c.id}`} className="btn-primary text-xs px-3 py-1.5"><span>View course</span></Link>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
