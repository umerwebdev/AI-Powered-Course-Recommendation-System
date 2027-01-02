export interface Course {
  id: number;
  title: string;
  instructor?: string | null;
  platform: string;
  /** Udemy reviews. Unknown values are null and are never guessed. */
  reviews?: number | null;
  /** YouTube views */
  views?: number | null;
  /** Number of videos in a YouTube playlist */
  videos?: number | null;
  price: number | null;
  difficulty?: string;
  duration?: number | null;
  thumbnail?: string;
  tags: string[];
  description?: string;
  url?: string;
  subject?: string;
  /** Only on ranked courses */
  match?: number;
  reasons?: string[];
  breakdown?: { label: string; points: number; max: number }[];
}

export interface Enrollment {
  course_id: number;
  progress: number;
  status: "learning" | "finished";
  started_at: string;
  updated_at: string;
  finished_at: string | null;
}

export interface CourseTest {
  kind: "quiz" | "code";
  skill: { slug: string; name: string };
  passed: boolean;
}

export interface ChallengeLink {
  slug: string;
  title: string;
  difficulty: string;
  solved: boolean;
}

export const difficultyColors: Record<string, string> = {
  easy: "text-green-400", medium: "text-amber-400", hard: "text-red-400",
};

export const platformNames: Record<string, string> = { youtube: "YouTube", ocw: "MIT OpenCourseWare", coursera: "Coursera", udemy: "Udemy" };

export const platformColors: Record<string, string> = {
  youtube: "platform-youtube", ocw: "platform-ocw", coursera: "platform-coursera", udemy: "platform-udemy",
};

/** Coursera is the only platform whose prices are unknown. */
export const priceLabel = (price?: number | null) =>
  price === 0 ? "Free" : price ? `$${price}` : "Price on Coursera";

/** Coursera's own results, for its full catalogue */
export const courseraSearchUrl = (topic: string) => `https://www.coursera.org/courses?query=${encodeURIComponent(topic)}`;

export function popularity(course: Course): string {
  const short = (n: number) => n.toLocaleString("en", { notation: "compact" });
  if (course.reviews) return `${short(course.reviews)} reviews`;
  return course.views ? `${short(course.views)} views` : "";
}

export function durationLabel(hours?: number | null): string {
  if (!hours) return "";
  return hours < 1 ? `${Math.round(hours * 60)} min` : `${Number(hours.toFixed(1))} ${hours.toFixed(1) === "1.0" ? "hour" : "hours"}`;
}

/** How long a course is: hours, or the number of videos in a playlist. */
export const lengthLabel = (course?: Course) =>
  course?.videos ? `${course.videos} videos` : durationLabel(course?.duration);

export function youtubePlaylistId(url?: string): string | null {
  return url?.match(/^https?:\/\/(?:www\.)?youtube\.com\/playlist\?(?:.*&)?list=([\w-]+)/)?.[1] ?? null;
}

export function youtubeId(url?: string): string | null {
  return url?.match(/^https?:\/\/(?:www\.)?youtube\.com\/watch\?(?:.*&)?v=([\w-]{11})/)?.[1] ?? null;
}
