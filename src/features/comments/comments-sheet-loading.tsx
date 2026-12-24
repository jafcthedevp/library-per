import { LoadingShapes, Skeleton } from "@/components/ui/skeleton";
import { commentsSheetClassNames } from "@/features/comments/comments-sheet";

const ROWS = [1, 2, 3] as const;

function CommentShapes() {
  return ROWS.map((row) => (
    <div key={row} className="flex gap-3">
      <Skeleton className="size-9 shrink-0 rounded-full" />
      <div className="flex flex-1 flex-col gap-2 pt-1">
        <Skeleton className="h-3.5 w-28" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    </div>
  ));
}

/** La página de comentarios mientras llega: el mismo hueco que `CommentsSheet`. */
export function CommentsSheetLoading() {
  return (
    <LoadingShapes className={commentsSheetClassNames.frame}>
      <div className="px-6 pt-[90px] pb-6 lg:rounded-[40px] lg:bg-surface lg:p-14">
        <Skeleton className="h-14 w-full" />
      </div>
      <div className={commentsSheetClassNames.section}>
        <div className="flex flex-col gap-6 px-4 pt-6 lg:px-6">
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-10 w-52 rounded-full" />
          <CommentShapes />
        </div>
      </div>
    </LoadingShapes>
  );
}

/** Lo que falta del panel: su título y el botón de cerrar ya están a la vista. */
export function CommentsPanelLoading() {
  return (
    <>
      <div
        aria-hidden="true"
        className="order-first h-[180px] shrink-0 bg-surface-strong lg:hidden"
      />
      <LoadingShapes className="flex flex-col gap-6 px-4 pt-2 lg:px-6">
        <Skeleton className="h-10 w-52 rounded-full" />
        <CommentShapes />
      </LoadingShapes>
    </>
  );
}
