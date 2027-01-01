"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import Navbar from "../../components/Navbar";
import YouTubePlayer from "../../components/YouTubePlayer";
import { api, ApiError } from "@/lib/api";
import { loginUrl, useAuth } from "@/lib/auth";
import {
  ChallengeLink, Course, CourseTest, Enrollment, difficultyColors, lengthLabel, platformColors, platformNames, priceLabel, youtubeId, youtubePlaylistId,
} from "@/lib/courses";

interface CourseData {
  course: Course;
  similar: Course[];
  enrollment: Enrollment | null;
  bookmarked: boolean;
  skills: { slug: string; name: string }[];
  test: CourseTest | null;
  practice: ChallengeLink[];
}

export default function CoursePage() {
  const { id } = useParams<{ id: string }>();
  const { user, ready } = useAuth();
  const router = useRouter();
  const [data, setData] = useState<CourseData | null>(null);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<number | null>(null);
  const saved = useRef(0);
  const userId = user?.id;

  useEffect(() => {
    if (!ready) return;
    let current = true;
    setData(null);
    setLoadError("");
    api<CourseData>(`/api/courses/${encodeURIComponent(id)}`)
      .then(result => {
        if (!current) return;
        saved.current = result.enrollment?.progress ?? 0;
        setData(result);
      })
      .catch(err => {
        if (!current) return;
        setLoadError(err instanceof ApiError && err.status === 404
          ? "This course does not exist or has been removed."
          : "Could not load the course. Make sure the backend is running.");
      });
    return () => { current = false; };
  }, [id, ready, userId]);

  const setEnrollment = (enrollment: Enrollment | null) => {
    saved.current = enrollment?.progress ?? 0;
    setData(prev => prev && { ...prev, enrollment });
  };

  const run = async (action: () => Promise<void>) => {
    if (!user) { router.push(loginUrl(`/course/${id}`)); return; }
    setBusy(true);
    setActionError("");
    try {
      await action();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const enroll = () => run(async () => {
    const res = await api("/api/enrollments", { method: "POST", body: { course_id: Number(id) } });
    setEnrollment(res.enrollment);
  });

  const saveProgress = (progress: number) => run(async () => {
    const res = await api(`/api/enrollments/${id}`, { method: "PATCH", body: { progress } });
    setEnrollment(res.enrollment);
    setDraft(null);
  });

  const leave = () => {
    if (!confirm("Remove this course from My Learning? Your progress will be deleted.")) return;
    run(async () => {
      await api(`/api/enrollments/${id}`, { method: "DELETE" });
      setEnrollment(null);
    });
  };

  const toggleBookmark = () => run(async () => {
    const isSaved = data!.bookmarked;
    try {
      await api(isSaved ? `/api/bookmarks/course/${id}` : "/api/bookmarks",
        isSaved ? { method: "DELETE" } : { method: "POST", body: { course_id: Number(id) } });
    } catch (err) {
      // Already in the wanted state, for example changed in another tab
      if (!(err instanceof ApiError && err.status === (isSaved ? 404 : 409))) throw err;
    }
    setData(prev => prev && { ...prev, bookmarked: !isSaved });
  });

  // Watching only moves progress forward, so rewinding never loses it
  const enrolled = Boolean(data?.enrollment);
  const onWatched = useCallback((percent: number) => {
    if (!enrolled || percent <= saved.current) return;
    const before = saved.current;
    saved.current = percent;
    api(`/api/enrollments/${id}`, { method: "PATCH", body: { progress: percent } })
      .then(res => setData(prev => prev && { ...prev, enrollment: res.enrollment }))
      .catch(() => { saved.current = before; });
  }, [enrolled, id]);

  if (loadError || !data) {
    return (
      <div className="min-h-screen">
        <div className="aurora" />
        <Navbar />
        <main className="relative z-10 pt-32 px-4 text-center">
          {loadError ? (
            <>
              <h1 className="text-2xl font-bold text-white mb-3">Course not available</h1>
              <p className="text-slate-400 mb-6">{loadError}</p>
              <Link href="/search" className="btn-primary px-6 py-3"><span>Search courses</span></Link>
            </>
          ) : <p className="text-slate-400">Loading course…</p>}
        </main>
      </div>
    );
  }

  const { course, similar, enrollment, bookmarked, skills, test, practice } = data;
  const platform = platformNames[course.platform] || course.platform;
  const playlist = youtubePlaylistId(course.url);
  const video = youtubeId(course.url) || playlist;
  const progress = draft ?? enrollment?.progress ?? 0;
  const facts = [
    ["Price", priceLabel(course.price)],
    ["Level", course.difficulty],
    ["Length", lengthLabel(course)],
    ["Subject", course.subject],
  ].filter(([, value]) => value);

  return (
    <div className="min-h-screen">
      <div className="aurora" />
      <Navbar />
      <main className="relative z-10 pt-24 pb-20 max-w-6xl mx-auto px-4">
        <button onClick={() => (window.history.length > 1 ? router.back() : router.push("/search"))}
          className="text-slate-400 hover:text-white text-sm mb-5">← Back</button>

        <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] gap-8 items-start">
          <div className="min-w-0">
            <div className="rounded-2xl overflow-hidden border border-blue-500/20 mb-6">
              {video && enrollment ? (
                <YouTubePlayer videoId={video} isPlaylist={Boolean(playlist)} title={course.title}
                  startPercent={enrollment.progress} onProgress={onWatched} />
              ) : (
                <img src={course.thumbnail} alt="" className="w-full aspect-video object-cover" />
              )}
            </div>
            <span className={`badge ${platformColors[course.platform] || "badge-blue"} mb-3`}>{platform}</span>
            <h1 className="text-2xl md:text-3xl font-bold text-white mb-2 break-words">{course.title}</h1>
            {course.instructor && <p className="text-slate-400 mb-6">by {course.instructor}</p>}
            <h2 className="text-lg font-semibold text-white mb-2">About this course</h2>
            <p className="text-slate-300 leading-relaxed whitespace-pre-line break-words mb-5">{course.description}</p>
            {course.platform === "ocw" && (
              <p className="text-slate-500 text-xs mb-5">
                Course details and picture from <a href={course.url} target="_blank" rel="noopener noreferrer" className="underline hover:text-slate-300">MIT OpenCourseWare</a>, licensed under <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener noreferrer" className="underline hover:text-slate-300">CC BY-NC-SA 4.0</a>. The description may be shortened.
              </p>
            )}
            {skills.length > 0 && (
              <>
                <h2 className="text-lg font-semibold text-white mb-2">Skills</h2>
                <div className="flex flex-wrap gap-2">
                  {skills.map(s => <span key={s.slug} className="badge badge-blue">{s.name}</span>)}
                </div>
              </>
            )}

            {test && (
              <section className="glass rounded-2xl p-6 border border-blue-500/20 mt-8 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-white">{test.skill.name} test</h2>
                  <p className="text-slate-400 text-sm mt-1">
                    {test.passed ? "You passed this test."
                      : test.kind === "code" ? "Solve two coding challenges to check what you learned."
                      : "Answer 8 questions to check what you learned."}
                  </p>
                </div>
                <Link href={`/course/${course.id}/test`} className={`${test.passed ? "btn-ghost" : "btn-primary"} px-6 py-3`}>
                  <span>{test.passed ? "Passed ✓" : "Take the test"}</span>
                </Link>
              </section>
            )}

            {practice.length > 0 && (
              <section className="mt-8">
                <h2 className="text-lg font-semibold text-white mb-3">Practise with challenges</h2>
                <ul className="space-y-2">
                  {practice.map(c => (
                    <li key={c.slug}>
                      <Link href={`/challenges/${c.slug}?course=${course.id}`}
                        className="glass glass-hover rounded-xl px-4 py-3 flex items-center justify-between gap-4 border border-blue-500/15">
                        <span className="text-white text-sm font-medium">{c.title}{c.solved && <span className="text-green-400"> ✓</span>}</span>
                        <span className={`text-xs capitalize ${difficultyColors[c.difficulty] || "text-slate-400"}`}>{c.difficulty}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <aside className="glass rounded-2xl p-6 border border-blue-500/20 lg:sticky lg:top-24">
            <dl className="space-y-3 mb-6">
              {facts.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 text-sm">
                  <dt className="text-slate-400">{label}</dt>
                  <dd className="text-white font-medium text-right">{value}</dd>
                </div>
              ))}
            </dl>

            {enrollment ? (
              <div className="mb-3">
                <div className="flex justify-between text-sm mb-2">
                  <label htmlFor="course-progress" className="text-slate-300">
                    {enrollment.status === "finished" ? "Finished" : "How far did you get?"}
                  </label>
                  <span className="text-white font-semibold">{progress}%</span>
                </div>
                <input id="course-progress" type="range" min={0} max={100} step={5} value={progress}
                  onChange={e => setDraft(Number(e.target.value))} className="w-full accent-blue-500 mb-3" />
                {draft !== null && draft !== enrollment.progress ? (
                  <button onClick={() => saveProgress(draft)} disabled={busy} className="btn-primary w-full justify-center py-3">
                    <span>Save progress</span>
                  </button>
                ) : enrollment.status !== "finished" && (
                  <button onClick={() => saveProgress(100)} disabled={busy} className="btn-primary w-full justify-center py-3">
                    <span>Mark as finished</span>
                  </button>
                )}
                {video && <p className="text-slate-500 text-xs mt-3">{playlist ? "Watching the videos" : "Watching the video"} here updates your progress.</p>}
              </div>
            ) : (
              <button onClick={enroll} disabled={busy} className="btn-primary w-full justify-center py-3 mb-3">
                <span>{user || !ready ? "Enroll" : "Sign in to enroll"}</span>
              </button>
            )}

            {course.url && (enrollment || !video) && (
              <a href={course.url} target="_blank" rel="noopener noreferrer"
                className="btn-ghost w-full justify-center py-3 mb-3">Open on {platform} ↗</a>
            )}
            <button onClick={toggleBookmark} disabled={busy} aria-pressed={bookmarked}
              className="btn-ghost w-full justify-center py-3">{bookmarked ? "Saved ✓" : "Save for later"}</button>
            {enrollment && (
              <button onClick={leave} disabled={busy} className="w-full text-center text-slate-500 hover:text-red-400 text-sm mt-4">
                Remove from My Learning
              </button>
            )}
            {actionError && <p role="alert" className="text-red-400 text-sm mt-3">{actionError}</p>}
          </aside>
        </div>

        {similar.length > 0 && (
          <section className="mt-14">
            <h2 className="text-xl font-bold text-white mb-5">Similar courses</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {similar.map(c => (
                <Link key={c.id} href={`/course/${c.id}`} className="course-card block">
                  <img src={c.thumbnail} alt="" className="w-full aspect-video object-cover" />
                  <div className="p-4">
                    <span className={`badge ${platformColors[c.platform] || "badge-blue"} mb-2`}>
                      {platformNames[c.platform] || c.platform}
                    </span>
                    <h3 className="text-white text-sm font-semibold leading-snug line-clamp-2">{c.title}</h3>
                    <p className="text-slate-400 text-xs mt-2">
                      {[priceLabel(c.price), lengthLabel(c)].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
