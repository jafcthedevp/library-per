import { SiteHeader } from "@/components/layout/site-header";
import { Gallery } from "@/features/gallery/gallery";
import { toGalleryCard } from "@/features/gallery/gallery-model";
import { getShelfBooks } from "@/lib/data/catalog";
import { SITE_NAME } from "@/lib/site";

export default async function GalleryPage() {
  const [mine, classics] = await Promise.all([
    getShelfBooks("mine"),
    getShelfBooks("classics"),
  ]);

  return (
    <div className="min-h-screen bg-canvas text-fg">
      <SiteHeader current="books" />
      <main>
        <Gallery
          shelves={{
            mine: mine.map(toGalleryCard),
            classics: classics.map(toGalleryCard),
          }}
        />
      </main>
      <footer className="mx-auto w-full max-w-[1320px] px-4 pb-10 text-[13px] text-fg-muted sm:px-8">
        © {SITE_NAME}
      </footer>
    </div>
  );
}
