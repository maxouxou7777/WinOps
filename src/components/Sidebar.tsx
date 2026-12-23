import { SquareTerminal } from "lucide-react";
import { api } from "../lib/api";
import { cn } from "../lib/format";
import { NAV_GROUPS, NAV_ITEMS } from "../lib/navigation";
import type { PageId } from "../lib/types";
import { useApp } from "../state/app-context";

const COPY = {
  en: {
    elevated: "Elevated process",
    standard: "Standard process",
    fallbackOs: "Windows 10 / 11",
    demo: "Demo mode · simulated data",
    nav: "Main navigation",
  },
  fr: {
    elevated: "Processus élevé",
    standard: "Processus standard",
    fallbackOs: "Windows 10 / 11",
    demo: "Mode démo · données simulées",
    nav: "Navigation principale",
  },
};

export function Sidebar({
  active,
  onNavigate,
}: {
  active: PageId;
  onNavigate: (page: PageId) => void;
}) {
  const { appInfo, audit, language } = useApp();
  const c = COPY[language];
  const isDemo = api.mode === "demo";
  const osLabel = audit
    ? `${audit.system.windowsProductName} · ${audit.system.windowsVersion}`
    : c.fallbackOs;

  return (
    <aside className="flex h-full w-[224px] shrink-0 select-none flex-col border-r border-border bg-bg">
      <div className="flex h-[46px] shrink-0 items-center gap-2.5 border-b border-border px-4">
        <div className="flex h-[26px] w-[26px] items-center justify-center rounded-[5px] border border-border bg-surface">
          <SquareTerminal size={14} strokeWidth={2} className="text-accent" />
        </div>
        <div className="flex min-w-0 flex-1 items-baseline gap-2">
          <span className="text-[14px] font-semibold tracking-[-0.01em] text-text">WinOps</span>
          <span className="font-mono text-[10px] text-faint">v{appInfo?.version ?? "0.1.0"}</span>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-3.5" aria-label={c.nav}>
        {NAV_GROUPS.map((group) => (
          <div key={group.id} className="mb-5 last:mb-0">
            <div className="mb-1.5 px-2.5 text-[10px] font-medium uppercase tracking-[0.13em] text-faint">
              {group.label[language]}
            </div>
            <div className="flex flex-col gap-0.5">
              {NAV_ITEMS.filter((item) => item.group === group.id).map((item) => {
                const Icon = item.icon;
                const isActive = active === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "group relative flex h-8 w-full items-center gap-2.5 rounded-sm px-2.5 text-left text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent",
                      isActive
                        ? "bg-[#171B22] font-medium text-text"
                        : "text-muted hover:bg-[#121418] hover:text-text",
                    )}
                  >
                    {isActive && (
                      <span className="absolute bottom-1.5 left-0 top-1.5 w-[2px] rounded-r bg-accent" aria-hidden="true" />
                    )}
                    <Icon
                      size={15}
                      strokeWidth={1.75}
                      className={cn("shrink-0", isActive ? "text-accent" : "text-faint group-hover:text-muted")}
                    />
                    <span className="truncate">{item.label[language]}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="shrink-0 space-y-2.5 border-t border-border px-3 py-3">
        <div className="flex items-start gap-2">
          <span
            className={cn("mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full", appInfo?.isAdmin ? "bg-success" : "bg-warning")}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <div className="truncate font-mono text-[11px] text-text">{appInfo?.hostname ?? "local-host"}</div>
            <div className="mt-0.5 truncate text-[10.5px] text-muted">
              {appInfo?.isAdmin ? c.elevated : c.standard}
            </div>
            <div className="truncate text-[10.5px] text-faint">{osLabel}</div>
          </div>
        </div>
        {isDemo && (
          <div className="rounded-sm border border-warning/25 bg-warning/[0.06] px-2 py-1.5 text-[10.5px] leading-relaxed text-[#FBBF24]">
            {c.demo}
          </div>
        )}
      </div>
    </aside>
  );
}
