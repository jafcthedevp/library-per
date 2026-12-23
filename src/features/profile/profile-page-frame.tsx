import { Link } from "@/components/ui/link";
import type { ReactNode } from "react";

import { ChevronLeftIcon } from "@/components/ui/icons";
import { SITE_NAME } from "@/lib/site";
import { HeaderAccount } from "@/features/auth/header-account";

interface ProfilePageFrameProps {
  /** El enlace para volver (`ProfileBackLink`). */
  back: ReactNode;
  children: ReactNode;
}

/** Marco de los perfiles y sus listas: volver, nombre del sitio y la cuenta. */
export function ProfilePageFrame({ back, children }: ProfilePageFrameProps) {
  return (
    <div className="min-h-screen bg-night text-snow">
      <header className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-8">
        {back}
        <span className="font-serif text-[26px] font-semibold">
          {SITE_NAME}
        </span>
        <HeaderAccount />
      </header>
      <main className="mx-auto w-full max-w-[760px] px-4 pt-6 pb-16 sm:px-8">
        {children}
      </main>
    </div>
  );
}

export function ProfileBackLink({
  href,
  label,
}: {
  href: string;
  label: string;
}) {
  return (
    <Link
      href={href}
      className="flex min-h-11 items-center gap-1.5 text-sm text-zinc-300 no-underline hover:text-white"
    >
      <ChevronLeftIcon />
      {label}
    </Link>
  );
}
