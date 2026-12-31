import Link from "next/link";
import { Course, Enrollment } from "@/lib/courses";

/** A course in progress, with a link back into it. */
export default function ContinueCard({ enrollment }: { enrollment: Enrollment & { course: Course } }) {
  const { course, progress } = enrollment;
  return (
    <Link href={`/course/${course.id}`} className="glass glass-hover rounded-2xl p-4 flex gap-4 items-center border border-blue-500/15">
      <img src={course.thumbnail} alt="" className="w-24 aspect-video object-cover rounded-lg flex-none" />
      <div className="min-w-0 flex-1">
        <h3 className="text-white text-sm font-semibold line-clamp-2 mb-2">{course.title}</h3>
        <div className="score-bar mb-1"><div className="score-bar-fill" style={{ width: `${progress}%` }} /></div>
        <p className="text-slate-400 text-xs">{progress}% complete</p>
      </div>
    </Link>
  );
}
