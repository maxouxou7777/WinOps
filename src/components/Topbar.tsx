import { ChevronDown, Download, FileCode, FileText, Globe, ShieldAlert, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { cn, errorMessage } from "../lib/format";
import type { Language } from "../lib/i18n";
import { pageTitle } from "../lib/navigation";
import type { ExportFormat, PageId } from "../lib/types";
import { useApp } from "../state/app-context";
import { Badge, Button, Spinner, Switch } from "./ui";

const COPY = {
  en: {
    admin: "Admin",
    standard: "Standard",
    relaunch: "Relaunch as Admin",
    dryRun: "Dry-Run",
    dryRunLabel: "Enable or disable Dry-Run mode",
    dryRunOnTitle: "Dry-Run enabled",
    dryRunOnMessage: "Actions will show the exact commands without changing the system.",
    exportReport: "Export Report",
    reportFormat: "Audit report format",
    htmlTitle: "HTML report",
    htmlHint: "Self-contained document, print-ready",
    markdownTitle: "Markdown report",
    markdownHint: "Readable, versionable, plain text",
    languageLabel: "Interface language",
    relaunchTitle: "Relaunch WinOps as administrator",
    relaunchDescription:
      "Windows will show a UAC prompt. A new elevated WinOps instance will open; you can close this window afterwards.",
    relaunchConfirm: "Relaunch as Admin",
    relaunchPreviewFailed: "Preview failed",
    relaunchFailed: "Relaunch failed",
  },
  fr: {
    admin: "Admin",
    standard: "Standard",
    relaunch: "Relancer en Admin",
    dryRun: "Dry-Run",
    dryRunLabel: "Activer ou désactiver le mode Dry-Run",
    dryRunOnTitle: "Dry-Run activé",
    dryRunOnMessage: "Les actions afficheront les commandes exactes sans modifier le système.",
    exportReport: "Export Report",
    reportFormat: "Format du rapport d'audit",
    htmlTitle: "Rapport HTML",
    htmlHint: "Document autonome, prêt à imprimer",
    markdownTitle: "Rapport Markdown",
    markdownHint: "Lisible, versionnable, sans mise en forme",
    languageLabel: "Langue de l'interface",
    relaunchTitle: "Relancer WinOps en administrateur",
    relaunchDescription:
      "Windows va afficher une invite UAC. Une nouvelle instance élevée de WinOps s'ouvrira ; vous pourrez fermer cette fenêtre ensuite.",
    relaunchConfirm: "Relancer en Admin",
    relaunchPreviewFailed: "Aperçu impossible",
    relaunchFailed: "Relance impossible",
  },
};

const LANGUAGES: Array<{ id: Language; label: string }> = [
  { id: "en", label: "EN" },
  { id: "fr", label: "FR" },
];

export function Topbar({ page }: { page: PageId }) {
  const {
    language,
    setLanguage,
    appInfo,
    dryRun,
    setDryRun,
    exportReport,
    exportingReport,
    confirm,
    showResult,
    pushToast,
  } = useApp();
  const c = COPY[language];
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const handleExport = (format: ExportFormat) => {
    setMenuOpen(false);
    void exportReport(format);
  };

  const handleToggleDryRun = (next: boolean) => {
    setDryRun(next);
    if (next) {
      pushToast({
        tone: "info",
        title: c.dryRunOnTitle,
        message: c.dryRunOnMessage,
      });
    }
  };

  const handleRelaunch = async () => {
    if (dryRun) {
      try {
        const preview = await api.relaunchAsAdmin(true);
        showResult(preview);
      } catch (error) {
        pushToast({ tone: "error", title: c.relaunchPreviewFailed, message: errorMessage(error) });
      }
      return;
    }
    try {
      const preview = await api.relaunchAsAdmin(true);
      confirm({
        title: c.relaunchTitle,
        description: c.relaunchDescription,
        commands: preview.commands,
        confirmLabel: c.relaunchConfirm,
        allowRestorePoint: false,
        onConfirm: async () => {
          try {
            const operation = await api.relaunchAsAdmin(false);
            if (operation.ok) {
              pushToast({ tone: "success", title: operation.title, message: operation.message });
            } else {
              showResult(operation);
            }
          } catch (error) {
            pushToast({ tone: "error", title: c.relaunchFailed, message: errorMessage(error) });
          }
        },
      });
    } catch (error) {
      pushToast({ tone: "error", title: c.relaunchFailed, message: errorMessage(error) });
    }
  };

  const isAdmin = Boolean(appInfo?.isAdmin);

  return (
    <header className="flex h-[46px] shrink-0 items-center justify-between gap-4 border-b border-border bg-bg px-5">
      <div className="flex min-w-0 items-center gap-2 text-xs">
        <span className="truncate font-mono text-[11px] uppercase tracking-[0.07em] text-muted">
          {appInfo?.hostname ?? "local-host"}
        </span>
        <span className="text-faint">/</span>
        <span className="truncate text-[12.5px] text-text">{pageTitle(page, language)}</span>
      </div>

      <div className="flex shrink-0 items-center gap-2.5">
        {!isAdmin && (
          <Button variant="secondary" size="sm" icon={<ShieldAlert size={13} />} onClick={() => void handleRelaunch()}>
            {c.relaunch}
          </Button>
        )}

        {isAdmin ? (
          <Badge tone="success" mono>
            <ShieldCheck size={11} strokeWidth={2} />
            {c.admin}
          </Badge>
        ) : (
          <Badge tone="warning" mono>
            <ShieldAlert size={11} strokeWidth={2} />
            {c.standard}
          </Badge>
        )}

        <div className="mx-0.5 h-4 w-px bg-border" aria-hidden="true" />

        <div
          className={cn(
            "flex h-7 items-center gap-2 rounded border px-2",
            dryRun ? "border-accent/50 bg-accent/10" : "border-border bg-surface",
          )}
        >
          <span
            className={cn(
              "select-none font-mono text-[11px] uppercase tracking-[0.05em]",
              dryRun ? "font-medium text-[#93C5FD]" : "text-muted",
            )}
          >
            {c.dryRun}
          </span>
          <Switch checked={dryRun} onChange={handleToggleDryRun} label={c.dryRunLabel} />
        </div>

        <div
          className="flex h-7 items-center gap-0.5 rounded border border-border bg-surface p-0.5"
          role="group"
          aria-label={c.languageLabel}
        >
          <span className="flex h-6 w-6 items-center justify-center text-faint" aria-hidden="true">
            <Globe size={12} strokeWidth={1.75} />
          </span>
          {LANGUAGES.map((item) => {
            const active = language === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setLanguage(item.id)}
                aria-pressed={active}
                title={item.id === "en" ? "English" : "Français"}
                className={cn(
                  "h-6 rounded-sm px-1.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.04em] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent",
                  active ? "bg-raised text-text" : "text-muted hover:text-text",
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="relative" ref={menuRef}>
          <Button
            variant="secondary"
            size="sm"
            icon={exportingReport ? <Spinner size={13} /> : <Download size={13} />}
            onClick={() => setMenuOpen((open) => !open)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            disabled={exportingReport}
          >
            {c.exportReport}
            <ChevronDown size={12} className="ml-0.5 text-muted" />
          </Button>
          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 top-[calc(100%+5px)] z-40 w-60 rounded border border-border bg-surface p-1"
            >
              <div className="px-2 pb-1 pt-1.5 text-[10px] font-medium uppercase tracking-[0.1em] text-faint">
                {c.reportFormat}
              </div>
              <button
                type="button"
                role="menuitem"
                onClick={() => handleExport("html")}
                className="flex w-full items-start gap-2.5 rounded-sm px-2 py-2 text-left text-muted transition-colors hover:bg-raised hover:text-text focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
              >
                <FileCode size={14} className="mt-0.5 shrink-0 text-accent" strokeWidth={1.75} />
                <span>
                  <span className="block text-xs font-medium text-text">{c.htmlTitle}</span>
                  <span className="mt-0.5 block text-[11px] text-muted">{c.htmlHint}</span>
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => handleExport("markdown")}
                className="flex w-full items-start gap-2.5 rounded-sm px-2 py-2 text-left text-muted transition-colors hover:bg-raised hover:text-text focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
              >
                <FileText size={14} className="mt-0.5 shrink-0 text-accent" strokeWidth={1.75} />
                <span>
                  <span className="block text-xs font-medium text-text">{c.markdownTitle}</span>
                  <span className="mt-0.5 block text-[11px] text-muted">{c.markdownHint}</span>
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
