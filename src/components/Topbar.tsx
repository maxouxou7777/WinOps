import { ChevronDown, Download, FileCode, FileText, ShieldAlert, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { errorMessage } from "../lib/format";
import { pageTitle } from "../lib/navigation";
import type { ExportFormat, PageId } from "../lib/types";
import { useApp } from "../state/app-context";
import { Badge, Button, Spinner, Switch } from "./ui";

export function Topbar({ page }: { page: PageId }) {
  const {
    appInfo,
    dryRun,
    setDryRun,
    exportReport,
    exportingReport,
    confirm,
    showResult,
    pushToast,
    closeConfirm,
  } = useApp();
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
        title: "Dry-Run activé",
        message: "Les actions afficheront les commandes exactes sans modifier le système.",
      });
    }
  };

  const handleRelaunch = async () => {
    if (dryRun) {
      try {
        const preview = await api.relaunchAsAdmin(true);
        showResult(preview);
      } catch (error) {
        pushToast({ tone: "error", title: "Aperçu impossible", message: errorMessage(error) });
      }
      return;
    }
    try {
      const preview = await api.relaunchAsAdmin(true);
      confirm({
        title: "Relancer WinOps en administrateur",
        description:
          "Windows va afficher une invite UAC. Une nouvelle instance élevée de WinOps s'ouvrira ; vous pourrez fermer cette fenêtre ensuite.",
        commands: preview.commands,
        confirmLabel: "Relancer en Admin",
        allowRestorePoint: false,
        onConfirm: async () => {
          try {
            const operation = await api.relaunchAsAdmin(false);
            closeConfirm();
            if (operation.ok) {
              pushToast({ tone: "success", title: operation.title, message: operation.message });
            } else {
              showResult(operation);
            }
          } catch (error) {
            closeConfirm();
            pushToast({ tone: "error", title: "Relance impossible", message: errorMessage(error) });
          }
        },
      });
    } catch (error) {
      pushToast({ tone: "error", title: "Relance impossible", message: errorMessage(error) });
    }
  };

  const isAdmin = Boolean(appInfo?.isAdmin);

  return (
    <header className="flex h-[46px] shrink-0 items-center justify-between gap-4 border-b border-border bg-bg px-5">
      <div className="flex min-w-0 items-center gap-2 text-xs">
        <span className="truncate font-mono text-[11px] uppercase tracking-[0.07em] text-muted">
          {appInfo?.hostname ?? "poste-local"}
        </span>
        <span className="text-faint">/</span>
        <span className="truncate text-[12.5px] text-text">{pageTitle(page)}</span>
      </div>

      <div className="flex shrink-0 items-center gap-2.5">
        {!isAdmin && (
          <Button
            variant="secondary"
            size="sm"
            icon={<ShieldAlert size={13} />}
            onClick={() => void handleRelaunch()}
          >
            Relancer en Admin
          </Button>
        )}

        {isAdmin ? (
          <Badge tone="success" mono>
            <ShieldCheck size={11} strokeWidth={2} />
            Admin
          </Badge>
        ) : (
          <Badge tone="warning" mono>
            <ShieldAlert size={11} strokeWidth={2} />
            Standard
          </Badge>
        )}

        <div className="mx-0.5 h-4 w-px bg-border" aria-hidden="true" />

        <div
          className={
            dryRun
              ? "flex h-7 items-center gap-2 rounded border border-accent/50 bg-accent/10 px-2"
              : "flex h-7 items-center gap-2 rounded border border-border bg-surface px-2"
          }
        >
          <span
            className={
              dryRun
                ? "select-none font-mono text-[11px] font-medium uppercase tracking-[0.05em] text-[#93C5FD]"
                : "select-none font-mono text-[11px] uppercase tracking-[0.05em] text-muted"
            }
          >
            Dry-Run
          </span>
          <Switch checked={dryRun} onChange={handleToggleDryRun} label="Activer ou désactiver le mode Dry-Run" />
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
            Export Report
            <ChevronDown size={12} className="ml-0.5 text-muted" />
          </Button>
          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 top-[calc(100%+5px)] z-40 w-60 rounded border border-border bg-surface p-1"
            >
              <div className="px-2 pb-1 pt-1.5 text-[10px] font-medium uppercase tracking-[0.1em] text-faint">
                Format du rapport d'audit
              </div>
              <button
                type="button"
                role="menuitem"
                onClick={() => handleExport("html")}
                className="flex w-full items-start gap-2.5 rounded-sm px-2 py-2 text-left text-muted transition-colors hover:bg-raised hover:text-text focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
              >
                <FileCode size={14} className="mt-0.5 shrink-0 text-accent" strokeWidth={1.75} />
                <span>
                  <span className="block text-xs font-medium text-text">Rapport HTML</span>
                  <span className="mt-0.5 block text-[11px] text-muted">Document autonome, prêt à imprimer</span>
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
                  <span className="block text-xs font-medium text-text">Rapport Markdown</span>
                  <span className="mt-0.5 block text-[11px] text-muted">Lisible, versionnable, sans mise en forme</span>
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
