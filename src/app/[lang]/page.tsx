import { SiteHeader } from "@/components/layout/site-header";
import { Gallery } from "@/features/gallery/gallery";
import { toGalleryCard } from "@/features/gallery/gallery-model";
import { getShelfBooks } from "@/lib/data/catalog";
import { getDictionary } from "@/lib/i18n/dictionary";
import { getPageLanguage } from "@/lib/i18n/page-language";
import { SITE_NAME } from "@/lib/site";

export default async function GalleryPage() {
  const [texts, mine, classics] = await Promise.all([
    getPageLanguage().then(getDictionary),
    getShelfBooks("mine"),
    getShelfBooks("classics"),
  ]);

  return (
    <div className="min-h-screen bg-canvas text-fg">
      <SiteHeader current="books" />
      <main>
        <Gallery
          shelves={{
            mine: mine.map((book) => toGalleryCard(book, texts)),
            classics: classics.map((book) => toGalleryCard(book, texts)),
          }}
          texts={texts.gallery}
          categories={texts.categories}
        />
      </main>
      <footer className="mx-auto w-full max-w-[1320px] px-4 pb-10 text-[13px] text-fg-muted sm:px-8">
        © {SITE_NAME}
      </footer>
    </div>
  );
}
