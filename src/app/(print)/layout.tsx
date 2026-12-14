import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";

/**
 * Minimal, chrome-free layout for printable documents (e.g. the transport
 * document at /belge/[id]). No dashboard sidebar or nav, so the browser's
 * "Print → PDF" produces a clean page. Auth is enforced here directly —
 * defense-in-depth alongside proxy.ts — since these routes live outside the
 * (dashboard) group.
 */
export default async function PrintLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user || session.user.accountType !== "COMPANY_USER") {
    redirect("/login");
  }
  return <div className="bg-muted/30 min-h-screen">{children}</div>;
}
