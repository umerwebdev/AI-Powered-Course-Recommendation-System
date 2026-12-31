export interface Course {
  id: number;
  title: string;
  instructor?: string;
  platform: string;
  rating?: number;
  reviews?: number;
  price: number;
  difficulty?: string;
  duration?: number;
  thumbnail?: string;
  tags: string[];
  description?: string;
  url?: string;
  subject?: string;
}

export interface Enrollment {
  course_id: number;
  progress: number;
  status: "learning" | "finished";
  started_at: string;
  updated_at: string;
  finished_at: string | null;
}

export const platformNames: Record<string, string> = { youtube: "YouTube", coursera: "Coursera", udemy: "Udemy" };

export const platformColors: Record<string, string> = {
  youtube: "platform-youtube", coursera: "platform-coursera", udemy: "platform-udemy",
};

export const priceLabel = (price?: number) => (price ? `$${price}` : "Free");

export function durationLabel(hours?: number): string {
  if (!hours) return "";
  return hours < 1 ? `${Math.round(hours * 60)} min` : `${Number(hours.toFixed(1))} hours`;
}

export function youtubeId(url?: string): string | null {
  return url?.match(/^https?:\/\/(?:www\.)?youtube\.com\/watch\?(?:.*&)?v=([\w-]{11})/)?.[1] ?? null;
}
