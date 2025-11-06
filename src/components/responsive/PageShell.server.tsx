// Optional: use as outer container in Server Components, if you have any.
import React from "react";
import { cn } from "@/lib/utils";

export default function PageShell({
  className,
  children,
}: React.PropsWithChildren<{ className?: string }>) {
  return (
    <div className={cn("page-shell mx-auto w-full max-w-screen-2xl pb-[env(safe-area-inset-bottom)]", className)}>
      {children}
    </div>
  );
}
