import { notFound, redirect } from "next/navigation";
import { getShelfBooks } from "@/lib/data/catalog";
import { routes } from "@/lib/routes";
import { defaultStudioChapter } from "@/features/studio/studio-model";

/** Abre el Estudio en el primer libro propio y su capítulo en curso. */
export default async function StudioIndexPage() {
  const [firstBook] = await getShelfBooks("mine");
  if (!firstBook) notFound();
  const chapter = defaultStudioChapter(firstBook);
  if (!chapter) notFound();
  redirect(routes.studioChapter(firstBook.slug, chapter.number));
}
