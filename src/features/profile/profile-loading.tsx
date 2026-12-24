import { LoadingShapes, Skeleton } from "@/components/ui/skeleton";

const PEOPLE = [1, 2, 3, 4, 5, 6] as const;

/** Personas en dos columnas si caben. */
export const followGrid = "grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2";

/** El perfil mientras llega: la cabecera y sus primeros Quotes. */
export function ProfileLoading() {
  return (
    <LoadingShapes className="@container">
      <div className="flex flex-col gap-6 rounded-[40px] border border-line bg-surface p-6 sm:flex-row sm:gap-8 sm:p-10">
        <Skeleton className="size-28 flex-none rounded-full" />
        <div className="flex flex-1 flex-col gap-4">
          <Skeleton className="h-12 w-3/5" />
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-5 w-4/5" />
          <Skeleton className="h-5 w-52" />
        </div>
      </div>
      <Skeleton className="mt-14 mb-6 h-9 w-32" />
      <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-2">
        <Skeleton className="h-80 rounded-[28px]" />
        <Skeleton className="h-80 rounded-[28px]" />
      </div>
    </LoadingShapes>
  );
}

/** Seguidores o seguidos mientras llegan. */
export function FollowListLoading() {
  return (
    <LoadingShapes>
      <Skeleton className="mb-8 h-10 w-3/5" />
      <div className={followGrid}>
        {PEOPLE.map((person) => (
          <Skeleton key={person} className="h-[70px] rounded-[20px]" />
        ))}
      </div>
    </LoadingShapes>
  );
}
