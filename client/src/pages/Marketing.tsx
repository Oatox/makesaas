import { Link, useRoute } from "wouter";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { MarketingToolList } from "@/components/marketing/MarketingToolList";
import { MarketingToolPage } from "@/components/marketing/MarketingToolPage";
import { getMarketingTool } from "@/config/marketing-tools";

/**
 * /marketing and /marketing/:toolId: the marketing tools, public (no account needed), to film them
 * or have them filmed from a link. The same pages as the admin's (/admin/marketing), under a small
 * header of their own. Kept out of search engines: served with the app's noindex shell, and
 * robots.txt keeps crawlers out.
 */
export default function Marketing() {
  const [isTool, params] = useRoute<{ toolId: string }>("/marketing/:toolId");
  const toolId = isTool ? params?.toolId : undefined;
  const tool = toolId ? getMarketingTool(toolId) : undefined;

  return (
    <div className="flex min-h-[100svh] flex-col bg-background">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border px-4 sm:px-6">
        {toolId && (
          <Link
            href="/marketing"
            aria-label="Retour aux outils"
            className="-ml-1.5 flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
          </Link>
        )}
        <Link href="/" className="shrink-0">
          <Logo className="h-4" />
        </Link>
        <span className="text-muted-foreground/50" aria-hidden>
          /
        </span>
        <h1 className="min-w-0 truncate text-sm font-medium">{tool?.title ?? "Marketing"}</h1>
      </header>

      {toolId ? (
        <MarketingToolPage
          toolId={toolId}
          basePath="/marketing"
          className="h-[calc(100svh-3.5rem)] p-3 sm:p-4"
          frameClassName="h-auto min-h-0 flex-1"
        />
      ) : (
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
          <MarketingToolList basePath="/marketing" />
        </main>
      )}
    </div>
  );
}
