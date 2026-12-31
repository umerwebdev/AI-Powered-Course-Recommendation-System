import { redirect } from "next/navigation";

/** Old address, kept so saved links still work. */
export default async function CourseDetailRedirect({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  redirect(id && /^\d+$/.test(id) ? `/course/${id}` : "/search");
}
