import type { PublicProfile } from "@/lib/domain/types";
import { getProfileQuotes } from "@/lib/data/profiles";
import { getHiddenQuotes } from "@/lib/data/viewer-state";
import { COMMUNITY_LIST_LIMIT } from "@/lib/domain/limited-list";
import { loadProfileQuotes } from "@/features/quotes/quote-actions";
import { readerQuotesFor } from "@/features/quotes/quote-likes-props";
import { ReaderQuoteList } from "@/features/quotes/reader-quote-list";
import { EmptyProfileQuotes } from "@/features/profile/empty-profile-quotes";

const QUOTES_TITLE_ID = "perfil-quotes";
const HIDDEN_TITLE_ID = "perfil-quotes-ocultos";

/** Los Quotes visibles de un perfil, en caché: iguales para todos. */
export async function ProfileQuotes({
  profile,
}: {
  profile: Pick<PublicProfile, "id">;
}) {
  const firstPage = await getProfileQuotes(profile.id, null);
  const value = readerQuotesFor(firstPage.items);
  return (
    <section aria-labelledby={QUOTES_TITLE_ID} className="mt-12">
      <h2
        id={QUOTES_TITLE_ID}
        tabIndex={-1}
        className="mb-5 font-serif text-[24px] font-normal"
      >
        Quotes
      </h2>
      <ReaderQuoteList
        firstPage={firstPage}
        value={value}
        loadPage={loadProfileQuotes.bind(null, profile.id)}
        labelledBy={QUOTES_TITLE_ID}
        focusFallbackId={QUOTES_TITLE_ID}
        showOwner={false}
        empty={
          <EmptyProfileQuotes
            profileId={profile.id}
            viewerState={value.viewerState}
          />
        }
      />
    </section>
  );
}

/**
 * Los ocultos por reportes, aparte: solo los ven su dueño y el autor, y se leen con la
 * sesión. Si no hay ninguno, la sección no aparece.
 */
export async function HiddenProfileQuotes({
  profile,
}: {
  profile: Pick<PublicProfile, "id">;
}) {
  const { items, hasMore } = await getHiddenQuotes(profile.id);
  if (items.length === 0) return null;
  return (
    <section aria-labelledby={HIDDEN_TITLE_ID} className="mt-12">
      <h2
        id={HIDDEN_TITLE_ID}
        className="mb-5 font-serif text-[24px] font-normal"
      >
        Ocultos por reportes
      </h2>
      <ReaderQuoteList
        firstPage={{ items, next: null }}
        value={readerQuotesFor(items)}
        loadPage={loadProfileQuotes.bind(null, profile.id)}
        labelledBy={HIDDEN_TITLE_ID}
        // Al borrar el último desaparece también este título.
        focusFallbackId={QUOTES_TITLE_ID}
        showOwner={false}
        empty={null}
      />
      {hasMore && (
        <p className="mt-4 text-sm text-zinc-400">
          Se muestran los {COMMUNITY_LIST_LIMIT} más recientes.
        </p>
      )}
    </section>
  );
}
