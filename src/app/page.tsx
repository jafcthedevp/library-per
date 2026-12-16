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
    <div className="min-h-screen bg-night text-snow">
      <SiteHeader />
      <main>
        <Gallery
          shelves={{
            mine: mine.map(toGalleryCard),
            classics: classics.map(toGalleryCard),
          }}
        />
      </main>
      <footer
        id="sobre"
        className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-6 border-t border-zinc-800 px-8 pb-16"
      >
        <div className="max-w-[640px] pt-8">
          <h2 className="mb-2 font-serif text-[28px] font-normal">Sobre mí</h2>
          <p className="text-base leading-[1.55] text-zinc-400">
            [Breve presentación del autor: quién eres, qué escribes y por qué]
          </p>
        </div>
        <p className="mt-8 text-[13px] text-zinc-400">© {SITE_NAME}</p>
      </footer>
    </div>
  );
}
