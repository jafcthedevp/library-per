import { deepCoverColor } from "@/lib/color";
import {
  CommentsView,
  type CommentsViewProps,
} from "@/features/comments/comments-view";

/**
 * Lo que llega al panel. La frase solo se repite en móvil, donde el panel tapa el Quote;
 * va arriba, sobre el color de su libro.
 */
export function CommentsPanelContent({
  contextText,
  contextNotice,
  art,
  ...view
}: CommentsViewProps) {
  return (
    <>
      <div
        className="order-first px-6 pt-16 pb-12 text-snow lg:hidden"
        style={{ backgroundColor: deepCoverColor(art.coverColor) }}
      >
        <p lang="es" className="font-serif text-[22px] leading-[1.3]">
          {contextText}
        </p>
        {contextNotice !== null && (
          <p className="mt-3 text-sm">{contextNotice}</p>
        )}
      </div>
      {contextNotice !== null && (
        <p className="px-6 pb-3 text-sm text-fg-muted max-lg:hidden">
          {contextNotice}
        </p>
      )}
      <CommentsView {...view} />
    </>
  );
}
