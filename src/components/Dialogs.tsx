import {
  AlertTriangle,
  CheckCircle2,
  Info,
  RotateCcw,
  ShieldAlert,
  Terminal,
  X,
  XCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import { cn, errorMessage } from "../lib/format";
import { useApp, type ToastTone } from "../state/app-context";
import { Badge, Button, IconButton } from "./ui";

const COPY = {
  en: {
    close: "Close",
    plannedCommands: "Planned commands",
    restorePointTitle: "Create a System Restore point before running",
    restorePointAdmin:
      "Optional · Checkpoint-Computer (may fail if System Protection is disabled; the operation would then be cancelled).",
    restorePointStandard:
      "Unavailable: administrator rights are required to create a System Restore point.",
    confirmPrefix: "Type",
    confirmSuffix: "to confirm this risky action.",
    dryRunOff:
      "Dry-Run is disabled: this action will actually run. To review commands only, cancel and enable Dry-Run in the top bar.",
    cancel: "Cancel",
    confirmDefault: "Confirm",
    actionInterrupted: "Action interrupted",
    dryRunBadge: "Dry-Run · no changes made",
    doneBadge: "Operation completed",
    failedBadge: "Operation failed",
    details: "Details",
    commandsDry: "Exact commands that would have run",
    commandsReal: "Commands run",
    generatedFile: "Generated file",
    resultNoChanges: "No changes were made to the system.",
    resultDetailsHint: "The full result remains available in the logs.",
    dismiss: "Dismiss notification",
  },
  fr: {
    close: "Fermer",
    plannedCommands: "Commandes prévues",
    restorePointTitle: "Créer un point de restauration système avant l'exécution",
    restorePointAdmin:
      "Optionnel · Checkpoint-Computer (peut échouer si la Protection du système est désactivée ; l'opération serait alors annulée).",
    restorePointStandard:
      "Option indisponible : les droits administrateur sont requis pour créer un point de restauration.",
    confirmPrefix: "Saisissez",
    confirmSuffix: "pour confirmer cette action à risque.",
    dryRunOff:
      "Mode Dry-Run désactivé : l'action sera exécutée réellement. Pour revoir uniquement les commandes, annulez et activez Dry-Run dans la barre supérieure.",
    cancel: "Annuler",
    confirmDefault: "Confirmer",
    actionInterrupted: "Action interrompue",
    dryRunBadge: "Dry-Run · aucune modification",
    doneBadge: "Opération terminée",
    failedBadge: "Échec de l'opération",
    details: "Détails",
    commandsDry: "Commandes exactes qui auraient été exécutées",
    commandsReal: "Commandes exécutées",
    generatedFile: "Fichier généré",
    resultNoChanges: "Aucune modification n'a été apportée au système.",
    resultDetailsHint: "Le résultat complet reste disponible dans les journaux.",
    dismiss: "Fermer la notification",
  },
};

/* -------------------------------------------------------------------------- */
/* Confirmation before a real action                                          */
/* -------------------------------------------------------------------------- */

export function ConfirmDialog() {
  const { language, confirmRequest, closeConfirm, appInfo, pushToast } = useApp();
  const c = COPY[language];
  const [createRestorePoint, setCreateRestorePoint] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!confirmRequest) return;
    setCreateRestorePoint(Boolean(confirmRequest.allowRestorePoint && appInfo?.isAdmin));
    setConfirmText("");
    setBusy(false);
  }, [confirmRequest, appInfo?.isAdmin]);

  useEffect(() => {
    if (!confirmRequest) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) closeConfirm();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmRequest, busy, closeConfirm]);

  if (!confirmRequest) return null;

  const request = confirmRequest;
  const isDanger = request.tone === "danger" || Boolean(request.destructive);
  const requiresText = Boolean(request.requireText);
  const textMatches = !requiresText || confirmText.trim() === request.requireText;
  const canRestorePoint = Boolean(request.allowRestorePoint);
  const restorePointDisabled = !appInfo?.isAdmin;
  const commands = request.commands ?? [];

  const handleConfirm = () => {
    if (!textMatches || busy) return;
    setBusy(true);
    const options = {
      createRestorePoint: Boolean(createRestorePoint && canRestorePoint && !restorePointDisabled),
    };
    // Close the confirmation immediately: long operations (winget, restore points)
    // keep running and report their result through toasts / the result dialog.
    closeConfirm();
    Promise.resolve()
      .then(() => request.onConfirm(options))
      .catch((error) => {
        pushToast({ tone: "error", title: c.actionInterrupted, message: errorMessage(error) });
      })
      .finally(() => setBusy(false));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) closeConfirm();
      }}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        className="flex max-h-[88vh] w-full max-w-[660px] flex-col rounded-md border border-border bg-surface"
      >
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            {isDanger ? (
              <AlertTriangle size={16} className="shrink-0 text-danger" strokeWidth={1.9} />
            ) : (
              <ShieldAlert size={16} className="shrink-0 text-accent" strokeWidth={1.9} />
            )}
            <h2 id="confirm-dialog-title" className="truncate text-[14px] font-semibold text-text">
              {request.title}
            </h2>
          </div>
          <IconButton label={c.close} onClick={closeConfirm} disabled={busy}>
            <X size={15} />
          </IconButton>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <p className="text-[13px] leading-relaxed text-muted">{request.description}</p>

          {request.details && request.details.length > 0 && (
            <ul className="space-y-1.5">
              {request.details.map((detail, index) => (
                <li key={index} className="flex gap-2 text-xs leading-relaxed text-muted">
                  <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-faint" aria-hidden="true" />
                  <span className="min-w-0 break-words">{detail}</span>
                </li>
              ))}
            </ul>
          )}

          {commands.length > 0 && (
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-[10.5px] font-medium uppercase tracking-[0.1em] text-faint">
                <Terminal size={12} strokeWidth={1.75} />
                {c.plannedCommands}
              </div>
              <pre className="selectable max-h-56 overflow-auto whitespace-pre-wrap break-words rounded border border-border bg-console p-3 font-mono text-[11.5px] leading-[18px] text-[#C7CDD6]">
                {commands.join("\n")}
              </pre>
            </div>
          )}

          {canRestorePoint && (
            <label
              className={cn(
                "flex items-start gap-2.5 rounded border border-border bg-inset px-3 py-2.5",
                restorePointDisabled ? "opacity-60" : "cursor-pointer",
              )}
            >
              <input
                type="checkbox"
                className="mt-[3px] h-3.5 w-3.5 accent-[#3B82F6]"
                checked={Boolean(createRestorePoint && !restorePointDisabled)}
                disabled={restorePointDisabled || busy}
                onChange={(event) => setCreateRestorePoint(event.target.checked)}
              />
              <span className="min-w-0">
                <span className="block text-xs font-medium text-text">{c.restorePointTitle}</span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-muted">
                  {appInfo?.isAdmin ? c.restorePointAdmin : c.restorePointStandard}
                </span>
              </span>
            </label>
          )}

          {requiresText && (
            <div>
              <label htmlFor="confirm-text" className="mb-1.5 block text-xs text-muted">
                {c.confirmPrefix}{" "}
                <code className="rounded-sm border border-border bg-inset px-1 py-0.5 font-mono text-[11px] text-[#F87171]">
                  {request.requireText}
                </code>{" "}
                {c.confirmSuffix}
              </label>
              <input
                id="confirm-text"
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={confirmText}
                disabled={busy}
                onChange={(event) => setConfirmText(event.target.value)}
                placeholder={request.requireText}
                className="h-8 w-full rounded border border-border bg-inset px-2.5 font-mono text-xs text-text placeholder:text-faint focus:border-danger/70 focus:outline-none focus:ring-1 focus:ring-danger/25"
              />
            </div>
          )}

          <div className="flex items-start gap-2 rounded border border-border bg-inset px-3 py-2 text-[11px] leading-relaxed text-muted">
            <Info size={13} className="mt-[1px] shrink-0 text-faint" strokeWidth={1.75} />
            <span>{c.dryRunOff}</span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border px-5 py-3">
          <Button variant="secondary" onClick={closeConfirm} disabled={busy}>
            {c.cancel}
          </Button>
          <Button
            variant={isDanger ? "danger" : "primary"}
            icon={isDanger ? <AlertTriangle size={13} /> : undefined}
            loading={busy}
            disabled={!textMatches}
            onClick={handleConfirm}
          >
            {request.confirmLabel ?? c.confirmDefault}
          </Button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Result / Dry-Run preview                                                   */
/* -------------------------------------------------------------------------- */

export function ResultDialog() {
  const { language, result, closeResult } = useApp();
  const c = COPY[language];

  useEffect(() => {
    if (!result) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeResult();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [result, closeResult]);

  if (!result) return null;

  const dry = result.dryRun;
  const success = result.ok;
  const tone = dry ? "info" : success ? "success" : "danger";
  const Icon = dry ? Info : success ? CheckCircle2 : XCircle;
  const iconColor = dry ? "text-accent" : success ? "text-success" : "text-danger";
  const badgeTone = tone === "info" ? "accent" : tone === "success" ? "success" : "danger";
  const badgeText = dry ? c.dryRunBadge : success ? c.doneBadge : c.failedBadge;
  const restorePoint = result.restorePoint;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeResult();
      }}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="result-dialog-title"
        className="flex max-h-[88vh] w-full max-w-[740px] flex-col rounded-md border border-border bg-surface"
      >
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Icon size={16} className={cn("shrink-0", iconColor)} strokeWidth={1.9} />
            <h2 id="result-dialog-title" className="truncate text-[14px] font-semibold text-text">
              {result.title}
            </h2>
            <Badge tone={badgeTone} mono className="hidden sm:inline-flex">
              {badgeText}
            </Badge>
          </div>
          <IconButton label={c.close} onClick={closeResult}>
            <X size={15} />
          </IconButton>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <p className="text-[13px] leading-relaxed text-muted">{result.message}</p>

          {restorePoint && (
            <div
              className={cn(
                "flex items-start gap-2.5 rounded border px-3 py-2.5 text-xs leading-relaxed",
                restorePoint.created
                  ? "border-success/25 bg-success/[0.06] text-[#86EFAC]"
                  : "border-warning/25 bg-warning/[0.06] text-[#FCD34D]",
              )}
            >
              {restorePoint.created ? (
                <RotateCcw size={14} className="mt-[2px] shrink-0" strokeWidth={1.75} />
              ) : (
                <AlertTriangle size={14} className="mt-[2px] shrink-0" strokeWidth={1.75} />
              )}
              <span className="min-w-0 break-words">{restorePoint.message}</span>
            </div>
          )}

          {result.details && result.details.length > 0 && (
            <div>
              <div className="mb-1.5 text-[10.5px] font-medium uppercase tracking-[0.1em] text-faint">{c.details}</div>
              <ul className="space-y-1.5">
                {result.details.map((detail, index) => (
                  <li key={index} className="flex gap-2 text-xs leading-relaxed text-muted">
                    <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-faint" aria-hidden="true" />
                    <span className="min-w-0 break-words">{detail}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result.commands.length > 0 && (
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-[10.5px] font-medium uppercase tracking-[0.1em] text-faint">
                <Terminal size={12} strokeWidth={1.75} />
                {dry ? c.commandsDry : c.commandsReal}
              </div>
              <pre className="selectable max-h-[42vh] overflow-auto whitespace-pre-wrap break-words rounded border border-border bg-console p-3 font-mono text-[11.5px] leading-[18px] text-[#C7CDD6]">
                {result.commands.join("\n")}
              </pre>
            </div>
          )}

          {result.path && (
            <div>
              <div className="mb-1.5 text-[10.5px] font-medium uppercase tracking-[0.1em] text-faint">
                {c.generatedFile}
              </div>
              <div className="selectable break-all rounded border border-border bg-inset px-3 py-2 font-mono text-[11.5px] leading-[18px] text-[#C7CDD6]">
                {result.path}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-3">
          <span className="text-[11px] text-faint">{dry ? c.resultNoChanges : c.resultDetailsHint}</span>
          <Button variant={dry ? "primary" : success ? "primary" : "secondary"} onClick={closeResult}>
            {c.close}
          </Button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Toasts                                                                     */
/* -------------------------------------------------------------------------- */

const TOAST_STYLE: Record<ToastTone, { border: string; icon: typeof Info; iconColor: string }> = {
  success: { border: "border-l-success", icon: CheckCircle2, iconColor: "text-success" },
  error: { border: "border-l-danger", icon: XCircle, iconColor: "text-danger" },
  warning: { border: "border-l-warning", icon: AlertTriangle, iconColor: "text-warning" },
  info: { border: "border-l-accent", icon: Info, iconColor: "text-accent" },
};

export function Toasts() {
  const { language, toasts, dismissToast } = useApp();
  const c = COPY[language];
  if (toasts.length === 0) return null;
  return (
    <div
      className="pointer-events-none fixed bottom-4 right-4 z-[70] flex w-[370px] max-w-[calc(100vw-32px)] flex-col gap-2"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const style = TOAST_STYLE[toast.tone];
        const Icon = style.icon;
        return (
          <div
            key={toast.id}
            role="status"
            className={cn(
              "pointer-events-auto flex items-start gap-2.5 rounded border border-border border-l-2 bg-surface px-3 py-2.5",
              style.border,
            )}
          >
            <Icon size={15} className={cn("mt-[2px] shrink-0", style.iconColor)} strokeWidth={1.9} />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-medium text-text">{toast.title}</div>
              {toast.message && (
                <div className="mt-0.5 break-words text-[11.5px] leading-relaxed text-muted">{toast.message}</div>
              )}
              {toast.path && (
                <div className="selectable mt-1 break-all font-mono text-[10.5px] leading-[15px] text-faint">
                  {toast.path}
                </div>
              )}
            </div>
            <button
              type="button"
              aria-label={c.dismiss}
              onClick={() => dismissToast(toast.id)}
              className="-mr-1 -mt-0.5 rounded-sm p-1 text-faint transition-colors hover:bg-raised hover:text-text focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
            >
              <X size={13} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
