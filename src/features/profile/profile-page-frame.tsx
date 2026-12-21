import Link from "next/link";
import type { ReactNode } from "react";

import { ChevronLeftIcon } from "@/components/ui/icons";
import { SITE_NAME } from "@/lib/site";
import { HeaderAccount } from "@/features/auth/header-account";

interface ProfilePageFrameProps {
  back: { href: string; label: string };
  children: ReactNode;
}

/** Marco de los perfiles y sus listas: volver, nombre del sitio y la cuenta. */
export function ProfilePageFrame({ back, children }: ProfilePageFrameProps) {
  return (
    <div className="min-h-screen bg-night text-snow">
      <header className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-8">
        <Link
          href={back.href}
          className="flex min-h-11 items-center gap-1.5 text-sm text-zinc-300 no-underline hover:text-white"
        >
          <ChevronLeftIcon />
          {back.label}
        </Link>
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
