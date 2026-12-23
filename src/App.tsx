import { AlertTriangle, RefreshCw, SquareTerminal } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog, ResultDialog, Toasts } from "./components/Dialogs";
import { Sidebar } from "./components/Sidebar";
import { Topbar } from "./components/Topbar";
import { Button, Spinner } from "./components/ui";
import type { PageId } from "./lib/types";
import { AuditPage } from "./pages/Audit";
import { BrowsersPage } from "./pages/Browsers";
import { InstallerPage } from "./pages/Installer";
import { ShortcutsPage } from "./pages/Shortcuts";
import { TweaksPage } from "./pages/Tweaks";
import { UsersLicensesPage } from "./pages/UsersLicenses";
import { AppProvider, useApp } from "./state/app-context";

const COPY = {
  en: {
    preparing: "Preparing environment and reading privileges…",
    bootTitle: "WinOps could not start",
    bootBody:
      "Backend initialization or loading config/ failed. Fix the embedded configuration and restart the application.",
    retry: "Retry",
    noConfig: "Configuration unavailable.",
  },
  fr: {
    preparing: "Préparation de l'environnement et lecture des droits…",
    bootTitle: "WinOps n'a pas pu démarrer",
    bootBody:
      "L'initialisation du backend ou le chargement de config/ a échoué. Corrigez la configuration embarquée puis relancez l'application.",
    retry: "Réessayer",
    noConfig: "Configuration indisponible.",
  },
};

function BootScreen() {
  const { language } = useApp();
  const c = COPY[language];
  return (
    <div className="flex h-screen w-screen flex-col items-center justify-center bg-bg text-text">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-md border border-border bg-surface">
          <SquareTerminal size={18} strokeWidth={2} className="text-accent" />
        </div>
        <div>
          <div className="text-[17px] font-semibold tracking-[-0.01em]">WinOps</div>
          <div className="font-mono text-[10.5px] text-faint">v0.1.1</div>
        </div>
      </div>
      <div className="mt-6 flex items-center gap-2 text-xs text-muted">
        <Spinner size={13} />
        {c.preparing}
      </div>
    </div>
  );
}

function BootError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { language } = useApp();
  const c = COPY[language];
  return (
    <div className="flex h-screen w-screen items-center justify-center bg-bg p-6">
      <div className="w-full max-w-[560px] rounded-md border border-border bg-surface">
        <div className="flex items-center gap-2.5 border-b border-border px-4 py-3">
          <AlertTriangle size={16} className="text-danger" strokeWidth={1.9} />
          <h1 className="text-[14px] font-semibold text-text">{c.bootTitle}</h1>
        </div>
        <div className="space-y-3 px-4 py-4">
          <p className="text-[13px] leading-relaxed text-muted">{c.bootBody}</p>
          <pre className="selectable max-h-48 overflow-auto whitespace-pre-wrap break-words rounded border border-border bg-console p-3 font-mono text-[11.5px] leading-[18px] text-[#FCA5A5]">
            {message}
          </pre>
          <div className="flex justify-end">
            <Button variant="primary" icon={<RefreshCw size={13} />} onClick={onRetry}>
              {c.retry}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function AppContent() {
  const { language, booting, bootError, retryBoot, appInfo, config } = useApp();
  const [page, setPage] = useState<PageId>("audit");

  if (booting) return <BootScreen />;
  if (bootError || !appInfo || !config) {
    return <BootError message={bootError ?? COPY[language].noConfig} onRetry={retryBoot} />;
  }

  let content;
  switch (page) {
    case "audit":
      content = <AuditPage />;
      break;
    case "shortcuts":
      content = <ShortcutsPage />;
      break;
    case "installer":
      content = <InstallerPage />;
      break;
    case "browsers":
      content = <BrowsersPage />;
      break;
    case "users":
      content = <UsersLicensesPage />;
      break;
    case "tweaks":
      content = <TweaksPage />;
      break;
    default:
      content = <AuditPage />;
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-bg text-text">
      <Sidebar active={page} onNavigate={setPage} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar page={page} />
        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">{content}</main>
      </div>
      <ConfirmDialog />
      <ResultDialog />
      <Toasts />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
