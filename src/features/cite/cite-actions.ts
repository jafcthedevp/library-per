"use server";

/** Publicar un Quote desde Citar (spec 0006). */
import { publishQuote as writeQuote } from "@/lib/data/quote-writes";
import { isBookSlug } from "@/lib/domain/identifiers";
import { isQuoteColor, normalizeQuoteNote } from "@/lib/domain/quotes";
import { formText } from "@/lib/form-data";
import { citeRuleMessage } from "@/features/cite/cite-errors";
import {
  CITE_FIELDS,
  CITE_MESSAGES,
  type PublishQuoteState,
} from "@/features/cite/cite-model";
import {
  failureMessage,
  readSession,
  sessionMessage,
} from "@/features/comments/action-session";
import { refreshQuote } from "@/features/quotes/quote-cache";
import {
  normalizeSelection,
  parseChapterParam,
} from "@/features/reader/reader-model";

/**
 * Publica la frase a nombre de quien tiene la sesión. Si está en el capítulo publicado, si
 * ya la publicó y los límites los comprueba la base (`publish_quote`).
 */
export async function publishQuote(
  _previous: PublishQuoteState,
  formData: FormData,
): Promise<PublishQuoteState> {
  const bookSlug = formText(formData, CITE_FIELDS.bookSlug);
  const chapterNumber = parseChapterParam(
    formText(formData, CITE_FIELDS.chapterNumber),
  );
  const text = normalizeSelection(formText(formData, CITE_FIELDS.text));
  const color = formText(formData, CITE_FIELDS.color);
  if (
    !isBookSlug(bookSlug) ||
    chapterNumber === null ||
    text === null ||
    !isQuoteColor(color)
  ) {
    return { status: "error", message: CITE_MESSAGES.invalidQuote };
  }
  const note = normalizeQuoteNote(formText(formData, CITE_FIELDS.note));
  if (!note.ok) return { status: "error", message: CITE_MESSAGES.noteTooLong };

  const session = await readSession("publishQuote");
  if (session.status !== "member") {
    return { status: "error", message: sessionMessage(session) };
  }
  const result = await writeQuote(session.client, {
    bookSlug,
    chapterNumber,
    text,
    color,
    note: note.note,
  });
  if (!result.ok) {
    return {
      status: "error",
      message:
        citeRuleMessage(result.error) ??
        failureMessage("publishQuote", result.error, "write"),
    };
  }
  refreshQuote({
    kind: "changed",
    quoteId: result.value,
    ownerId: session.userId,
    inFeed: false,
  });
  return { status: "published" };
}
