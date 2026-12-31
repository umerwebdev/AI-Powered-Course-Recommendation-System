import { redirect } from "next/navigation";

/** Bookmarks are the Saved tab of My Learning. */
export default function BookmarksRedirect() {
  redirect("/my-learning?tab=saved");
}
