import { Course } from "@/lib/courses";

/** A course's score, why it was chosen, and how the score adds up. */
export default function CourseMatch({ course }: { course: Course }) {
  if (course.match === undefined) return null;
  return (
    <div className="mb-3">
      <div className="flex justify-between text-xs mb-1">
        <span className="text-slate-400">Match</span>
        <span className="text-blue-300 font-semibold">{course.match} / 100</span>
      </div>
      <div className="score-bar"><div className="score-bar-fill" style={{ width: `${course.match}%` }} /></div>
      {!!course.reasons?.length && (
        <ul className="mt-2 space-y-0.5 text-xs text-green-400">
          {course.reasons.map(r => <li key={r}>✓ {r}</li>)}
        </ul>
      )}
      {!!course.breakdown?.length && (
        <details className="mt-2 text-xs text-slate-400">
          <summary className="cursor-pointer hover:text-white">How this score adds up</summary>
          <dl className="mt-1 space-y-0.5">
            {course.breakdown.map(part => (
              <div key={part.label} className="flex justify-between">
                <dt>{part.label}</dt><dd className="font-mono">{part.points} / {part.max}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </div>
  );
}
