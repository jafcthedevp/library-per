import { NotFoundMessage } from "@/components/layout/not-found-message";
import { getDictionary } from "@/lib/i18n/dictionary";
import { getPageLanguage } from "@/lib/i18n/page-language";

export default async function NotFound() {
  const { notFound } = await getDictionary(await getPageLanguage());
  return <NotFoundMessage texts={notFound} />;
}
