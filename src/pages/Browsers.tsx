import {
  FileJson,
  Globe,
  History,
  Info,
  Lock,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { JsonPreview } from "../components/JsonPreview";
import { PageHeader } from "../components/PageHeader";
import {
  Badge,
  Button,
  CheckboxIndicator,
  EmptyState,
  Panel,
  PanelHeader,
  Spinner,
  Switch,
} from "../components/ui";
import { api } from "../lib/api";
import { cn, errorMessage, formatDateTime } from "../lib/format";
import { loc } from "../lib/i18n";
import type {
  BrowserPolicyPreview,
  BrowserPolicyRequest,
  BrowserPolicyState,
  BrowserTarget,
} from "../lib/types";
import { useApp } from "../state/app-context";

const TARGETS: Array<{ id: BrowserTarget; name: string; path: string }> = [
  { id: "firefox", name: "Mozilla Firefox", path: "distribution\\policies.json" },
  { id: "chrome", name: "Google Chrome", path: "HKLM\\SOFTWARE\\Policies\\Google\\Chrome" },
  { id: "brave", name: "Brave", path: "HKLM\\SOFTWARE\\Policies\\BraveSoftware\\Brave" },
  { id: "edge", name: "Microsoft Edge", path: "HKLM\\SOFTWARE\\Policies\\Microsoft\\Edge" },
];

const TARGET_ORDER: BrowserTarget[] = ["firefox", "chrome", "brave", "edge"];

const COPY = {
  en: {
    previewFailedTitle: "Preview failed",
    applyConfirmTitle: "Apply browser policies",
    applyConfirmDescription:
      "The listed files and registry keys will be written. A backup of the existing state is created before any write; the Revert button restores that state.",
    applyConfirmLabel: "Apply policies",
    applyFailedTitle: "Apply failed",
    revertPreviewFailedTitle: "Revert preview failed",
    revertConfirmTitle: "Restore browser policies",
    revertConfirmDescription:
      "Firefox's policies.json file and the saved registry values will be restored to their original state. The backup is deleted if the restore succeeds.",
    revertConfirmLabel: "Run Revert",
    revertFailedTitle: "Revert failed",
    pageTitle: "Browsers & policies",
    pageSubtitle:
      "Official Firefox (policies.json) and Chromium (Chrome, Brave, Edge via HKLM) policies. No user profile is copied.",
    stateLoading: "Reading backup…",
    backupAvailable: "Backup available for Revert",
    noBackup: "No active backup",
    backupUnreadable: (error: string) => `Unreadable backup: ${error}`,
    backupCreated: (date: string, registryEntries: number, hasFirefox: boolean) =>
      `Created on ${date} · ${registryEntries} registry value${registryEntries === 1 ? "" : "s"}${hasFirefox ? " · Firefox policies.json" : ""}.`,
    noBackupDescription: "A backup of the existing state is created automatically before any write.",
    dryRunSuffix: " Dry-Run mode: the preview and exact commands are displayed without any write.",
    officialOnlySuffix: " Official policies only, no user profile copied.",
    adminLocked:
      "Admin required to write to Program Files and HKLM. Enable Dry-Run to preview, or restart WinOps as administrator.",
    revertButton: "Revert",
    selectAtLeastOneTarget: "Select at least one target",
    previewDryRun: "Dry-Run preview",
    applyPolicies: "Apply policies",
    targetsTitle: "Targets",
    privacyTitle: "Privacy & suggestions",
    telemetryTitle: "Telemetry & studies",
    telemetryDescription:
      "Firefox: DisableTelemetry, DisableFirefoxStudies, DisablePocket. Chromium: MetricsReportingEnabled=0 and UrlKeyedAnonymizedDataCollectionEnabled=0.",
    telemetrySwitchLabel: "Disable telemetry and studies",
    suggestionsTitle: "Suggestions & sponsored content",
    suggestionsDescription:
      "SearchSuggestEnabled=false. Firefox: extension recommendations, Pocket and sponsored content hidden. Safe browsing remains active.",
    suggestionsSwitchLabel: "Disable search suggestions and sponsored content",
    extensionsTitle: "Forced extensions",
    forceInstall: "Force install",
    inactive: "Inactive",
    forceInstallLabel: (name: string) => `Force installation of ${name}`,
    policyPreviewTitle: "Policy preview",
    previewTablistAria: "Preview by browser",
    previewUnavailableTitle: "Preview unavailable",
    generatingPreview: "Generating preview…",
    noTargetSelected: "No target selected",
    readingPolicies: "Reading policies and registry paths.",
    noTargetDescription:
      "Check at least one browser in the Targets column to generate policies.json and registry keys.",
    jsonLines: (count: number) => `JSON · ${count} line${count === 1 ? "" : "s"}`,
    previewFooterHint: "The preview updates with every change to targets, options, and extensions.",
  },
  fr: {
    previewFailedTitle: "Aperçu impossible",
    applyConfirmTitle: "Appliquer les policies navigateurs",
    applyConfirmDescription:
      "Les fichiers et clés de registre listés vont être écrits. Une sauvegarde de l'état existant est créée avant toute écriture ; le bouton Revert permet de restaurer cet état.",
    applyConfirmLabel: "Appliquer les policies",
    applyFailedTitle: "Application impossible",
    revertPreviewFailedTitle: "Aperçu du revert impossible",
    revertConfirmTitle: "Restaurer les policies navigateurs",
    revertConfirmDescription:
      "Le fichier policies.json de Firefox et les valeurs de registre sauvegardées vont être remis dans leur état d'origine. La sauvegarde est supprimée si la restauration réussit.",
    revertConfirmLabel: "Lancer le Revert",
    revertFailedTitle: "Revert impossible",
    pageTitle: "Navigateurs & policies",
    pageSubtitle:
      "Policies officielles Firefox (policies.json) et Chromium (Chrome, Brave, Edge via HKLM). Aucun profil utilisateur n'est copié.",
    stateLoading: "Lecture de la sauvegarde…",
    backupAvailable: "Sauvegarde disponible pour Revert",
    noBackup: "Aucune sauvegarde active",
    backupUnreadable: (error: string) => `Sauvegarde illisible : ${error}`,
    backupCreated: (date: string, registryEntries: number, hasFirefox: boolean) =>
      `Créée le ${date} · ${registryEntries} valeur(s) de registre${hasFirefox ? " · policies.json Firefox" : ""}.`,
    noBackupDescription: "Une sauvegarde de l'état existant est créée automatiquement avant toute écriture.",
    dryRunSuffix: " Mode Dry-Run : l'aperçu et les commandes exactes sont affichés sans aucune écriture.",
    officialOnlySuffix: " Policies officielles uniquement, aucun profil utilisateur copié.",
    adminLocked:
      "Admin requis pour écrire dans Program Files et HKLM. Activez Dry-Run pour prévisualiser, ou relancez WinOps en administrateur.",
    revertButton: "Revert",
    selectAtLeastOneTarget: "Sélectionnez au moins une cible",
    previewDryRun: "Aperçu Dry-Run",
    applyPolicies: "Appliquer les policies",
    targetsTitle: "Cibles",
    privacyTitle: "Confidentialité & suggestions",
    telemetryTitle: "Télémétrie & études",
    telemetryDescription:
      "Firefox : DisableTelemetry, DisableFirefoxStudies, DisablePocket. Chromium : MetricsReportingEnabled=0 et UrlKeyedAnonymizedDataCollectionEnabled=0.",
    telemetrySwitchLabel: "Désactiver la télémétrie et les études",
    suggestionsTitle: "Suggestions & contenus sponsorisés",
    suggestionsDescription:
      "SearchSuggestEnabled=false. Firefox : recommandations d'extensions, Pocket et contenus sponsorisés masqués. La navigation sécurisée reste active.",
    suggestionsSwitchLabel: "Désactiver les suggestions de recherche et contenus sponsorisés",
    extensionsTitle: "Extensions forcées",
    forceInstall: "Force install",
    inactive: "Inactive",
    forceInstallLabel: (name: string) => `Forcer l'installation de ${name}`,
    policyPreviewTitle: "Aperçu des policies",
    previewTablistAria: "Aperçu par navigateur",
    previewUnavailableTitle: "Aperçu indisponible",
    generatingPreview: "Génération de l'aperçu…",
    noTargetSelected: "Aucune cible sélectionnée",
    readingPolicies: "Lecture des policies et des chemins de registre.",
    noTargetDescription:
      "Cochez au moins un navigateur dans la colonne Cibles pour générer policies.json et les clés de registre.",
    jsonLines: (count: number) => `JSON · ${count} lignes`,
    previewFooterHint: "L'aperçu se met à jour à chaque modification des cibles, options et extensions.",
  },
} as const;

export function BrowsersPage() {
  const { config, dryRun, appInfo, confirm, showResult, pushToast, language } = useApp();
  const c = COPY[language];
  const extensionDefs = config?.browsers.extensions ?? [];

  const [request, setRequest] = useState<BrowserPolicyRequest>(() => ({
    targets: [...TARGET_ORDER],
    extensions: (config?.browsers.extensions ?? []).map((extension) => extension.id),
    disableTelemetry: true,
    disableSuggestions: true,
  }));
  const [preview, setPreview] = useState<BrowserPolicyPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(true);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [activePaneId, setActivePaneId] = useState<string>("");
  const [policyState, setPolicyState] = useState<BrowserPolicyState | null>(null);
  const [stateLoading, setStateLoading] = useState(true);
  const [stateError, setStateError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"apply" | "revert" | null>(null);
  const requestId = useRef(0);

  const refreshPolicyState = useCallback(async () => {
    setStateLoading(true);
    setStateError(null);
    try {
      setPolicyState(await api.getBrowserPolicyState());
    } catch (error) {
      setStateError(errorMessage(error));
    } finally {
      setStateLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshPolicyState();
  }, [refreshPolicyState]);

  useEffect(() => {
    const current = ++requestId.current;
    setPreviewLoading(true);
    setPreviewError(null);
    api
      .previewBrowserPolicies(request)
      .then((result) => {
        if (current !== requestId.current) return;
        setPreview(result);
        setActivePaneId((previous) => {
          if (result.panes.some((pane) => pane.id === previous)) return previous;
          return result.panes[0]?.id ?? "";
        });
      })
      .catch((error) => {
        if (current !== requestId.current) return;
        setPreview(null);
        setPreviewError(errorMessage(error));
      })
      .finally(() => {
        if (current === requestId.current) setPreviewLoading(false);
      });
    // Refetch when the language changes: the backend/mock generates the preview in the active language.
  }, [request, language]);

  const activePane = useMemo(
    () => preview?.panes.find((pane) => pane.id === activePaneId) ?? preview?.panes[0],
    [preview, activePaneId],
  );

  const toggleTarget = (target: BrowserTarget) => {
    setRequest((previous) => {
      const has = previous.targets.includes(target);
      const next = TARGET_ORDER.filter((item) => (item === target ? !has : previous.targets.includes(item)));
      return { ...previous, targets: next };
    });
  };

  const toggleExtension = (id: string) => {
    setRequest((previous) => {
      const has = previous.extensions.includes(id);
      const next = extensionDefs
        .map((extension) => extension.id)
        .filter((extensionId) => (extensionId === id ? !has : previous.extensions.includes(extensionId)));
      return { ...previous, extensions: next };
    });
  };

  const handleApply = async () => {
    if (!preview || busy) return;
    if (dryRun) {
      setBusy("apply");
      try {
        const previewResult = await api.applyBrowserPolicies(request, true, false);
        showResult(previewResult);
      } catch (error) {
        pushToast({ tone: "error", title: c.previewFailedTitle, message: errorMessage(error) });
      } finally {
        setBusy(null);
      }
      return;
    }

    const snapshot = request;
    const previewCommands = preview.commands;
    const previewSummary = preview.summary;
    confirm({
      title: c.applyConfirmTitle,
      description: c.applyConfirmDescription,
      commands: previewCommands,
      details: previewSummary,
      allowRestorePoint: true,
      confirmLabel: c.applyConfirmLabel,
      onConfirm: async ({ createRestorePoint }) => {
        setBusy("apply");
        try {
          const operation = await api.applyBrowserPolicies(snapshot, false, createRestorePoint);
          if (operation.ok) {
            pushToast({ tone: "success", title: operation.title, message: operation.message });
          } else {
            showResult(operation);
          }
          await refreshPolicyState();
        } catch (error) {
          pushToast({ tone: "error", title: c.applyFailedTitle, message: errorMessage(error) });
        } finally {
          setBusy(null);
        }
      },
    });
  };

  const handleRevert = async () => {
    if (busy) return;
    if (dryRun) {
      setBusy("revert");
      try {
        const previewResult = await api.revertBrowserPolicies(true, false);
        showResult(previewResult);
      } catch (error) {
        pushToast({ tone: "error", title: c.previewFailedTitle, message: errorMessage(error) });
      } finally {
        setBusy(null);
      }
      return;
    }

    let previewCommands: string[] = [];
    try {
      const previewResult = await api.revertBrowserPolicies(true, false);
      previewCommands = previewResult.commands;
    } catch (error) {
      pushToast({ tone: "error", title: c.revertPreviewFailedTitle, message: errorMessage(error) });
      return;
    }

    confirm({
      title: c.revertConfirmTitle,
      description: c.revertConfirmDescription,
      commands: previewCommands,
      allowRestorePoint: false,
      confirmLabel: c.revertConfirmLabel,
      tone: "danger",
      onConfirm: async () => {
        setBusy("revert");
        try {
          const operation = await api.revertBrowserPolicies(false, false);
          if (operation.ok) {
            pushToast({ tone: "success", title: operation.title, message: operation.message });
          } else {
            showResult(operation);
          }
          await refreshPolicyState();
        } catch (error) {
          pushToast({ tone: "error", title: c.revertFailedTitle, message: errorMessage(error) });
        } finally {
          setBusy(null);
        }
      },
    });
  };

  const adminLocked = !appInfo?.isAdmin && !dryRun;
  const applyDisabled =
    busy !== null ||
    previewLoading ||
    !preview ||
    request.targets.length === 0 ||
    preview.commands.length === 0 ||
    adminLocked;
  const revertDisabled = busy !== null || stateLoading || !policyState?.hasBackup || adminLocked;

  return (
    <div className="h-full overflow-y-auto px-6 py-5">
      <PageHeader title={c.pageTitle} subtitle={c.pageSubtitle} />

      <Panel className="mb-4">
        <div className="flex flex-col gap-3 px-3.5 py-2.5 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex min-w-0 items-start gap-2.5">
            <div
              className={cn(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-sm border",
                policyState?.hasBackup
                  ? "border-success/25 bg-success/[0.06] text-[#86EFAC]"
                  : "border-border bg-inset text-muted",
              )}
            >
              {stateLoading ? <Spinner size={13} /> : <History size={14} strokeWidth={1.75} />}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-medium text-text">
                {stateLoading ? c.stateLoading : policyState?.hasBackup ? c.backupAvailable : c.noBackup}
              </div>
              <div className="mt-0.5 break-words text-[11.5px] leading-relaxed text-muted">
                {stateError
                  ? c.backupUnreadable(stateError)
                  : policyState?.hasBackup
                    ? c.backupCreated(
                        formatDateTime(policyState.createdAt),
                        policyState.registryEntries,
                        Boolean(policyState.firefoxPath),
                      )
                    : c.noBackupDescription}
                {dryRun ? c.dryRunSuffix : c.officialOnlySuffix}
              </div>
              {adminLocked && (
                <div className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-[#FCD34D]">
                  <Lock size={12} className="mt-[2px] shrink-0" strokeWidth={1.75} />
                  <span>{c.adminLocked}</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 xl:pl-4">
            <Button
              variant="danger-outline"
              icon={<RotateCcw size={13} />}
              loading={busy === "revert"}
              disabled={revertDisabled}
              onClick={() => void handleRevert()}
            >
              {c.revertButton}
            </Button>
            <Button
              variant="primary"
              icon={dryRun ? <Search size={13} /> : <ShieldCheck size={13} />}
              loading={busy === "apply"}
              disabled={applyDisabled}
              onClick={() => void handleApply()}
              title={applyDisabled && request.targets.length === 0 ? c.selectAtLeastOneTarget : undefined}
            >
              {dryRun ? c.previewDryRun : c.applyPolicies}
            </Button>
          </div>
        </div>
      </Panel>

      <div className="grid grid-cols-12 items-start gap-4">
        {/* Settings column */}
        <div className="col-span-5 min-w-0 space-y-4">
          <Panel>
            <PanelHeader icon={Globe} title={c.targetsTitle} meta={`${request.targets.length} / ${TARGETS.length}`} />
            <div className="space-y-0.5 p-2">
              {TARGETS.map((target) => {
                const checked = request.targets.includes(target.id);
                return (
                  <button
                    key={target.id}
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => toggleTarget(target.id)}
                    className="flex w-full items-start gap-2.5 rounded-sm px-2 py-2 text-left transition-colors hover:bg-raised focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
                  >
                    <span className="mt-[1px]">
                      <CheckboxIndicator checked={checked} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-medium leading-[18px] text-text">{target.name}</span>
                      <span className="mt-0.5 block break-all font-mono text-[10.5px] leading-4 text-faint">
                        {target.path}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </Panel>

          <Panel>
            <PanelHeader icon={SlidersHorizontal} title={c.privacyTitle} />
            <div className="divide-y divide-border/70">
              <div className="flex items-start justify-between gap-4 px-3.5 py-3">
                <div className="min-w-0">
                  <div className="text-[12.5px] font-medium text-text">{c.telemetryTitle}</div>
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">{c.telemetryDescription}</p>
                </div>
                <Switch
                  checked={request.disableTelemetry}
                  onChange={(next) => setRequest((previous) => ({ ...previous, disableTelemetry: next }))}
                  label={c.telemetrySwitchLabel}
                />
              </div>
              <div className="flex items-start justify-between gap-4 px-3.5 py-3">
                <div className="min-w-0">
                  <div className="text-[12.5px] font-medium text-text">{c.suggestionsTitle}</div>
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">{c.suggestionsDescription}</p>
                </div>
                <Switch
                  checked={request.disableSuggestions}
                  onChange={(next) => setRequest((previous) => ({ ...previous, disableSuggestions: next }))}
                  label={c.suggestionsSwitchLabel}
                />
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              icon={ShieldCheck}
              title={c.extensionsTitle}
              meta={`${request.extensions.length} / ${extensionDefs.length}`}
            />
            <div className="divide-y divide-border/70">
              {extensionDefs.map((extension) => {
                const enabled = request.extensions.includes(extension.id);
                return (
                  <div key={extension.id} className="flex items-start justify-between gap-3 px-3.5 py-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[12.5px] font-medium text-text">{extension.name}</span>
                        <Badge tone={enabled ? "accent" : "neutral"}>{enabled ? c.forceInstall : c.inactive}</Badge>
                      </div>
                      <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">
                        {loc(extension.description, extension.descriptionFr, language)}
                      </p>
                      <div className="mt-1.5 space-y-0.5 font-mono text-[10.5px] leading-4 text-faint">
                        <div className="truncate" title={extension.firefox.id}>
                          firefox · {extension.firefox.id}
                        </div>
                        <div className="truncate" title={extension.chromium.id}>
                          chromium · {extension.chromium.id}
                        </div>
                      </div>
                    </div>
                    <Switch
                      checked={enabled}
                      onChange={() => toggleExtension(extension.id)}
                      label={c.forceInstallLabel(extension.name)}
                    />
                  </div>
                );
              })}
            </div>
          </Panel>

        </div>

        {/* Preview column */}
        <Panel className="col-span-7 flex h-[620px] max-h-[calc(100vh-205px)] min-h-[460px] min-w-0 flex-col overflow-hidden">
          <div className="flex h-10 shrink-0 items-center justify-between gap-3 border-b border-border px-3.5">
            <div className="flex min-w-0 items-center gap-2">
              <FileJson size={14} strokeWidth={1.75} className="shrink-0 text-muted" />
              <h2 className="truncate text-[12.5px] font-medium text-text">{c.policyPreviewTitle}</h2>
              {previewLoading && <Spinner size={12} className="text-faint" />}
            </div>
            {preview && preview.panes.length > 0 && (
              <div className="flex shrink-0 items-center gap-1" role="tablist" aria-label={c.previewTablistAria}>
                {preview.panes.map((pane) => {
                  const active = pane.id === (activePane?.id ?? "");
                  return (
                    <button
                      key={pane.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActivePaneId(pane.id)}
                      className={cn(
                        "h-6 whitespace-nowrap rounded-sm border px-2 text-[11.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent",
                        active
                          ? "border-border-strong bg-raised text-text"
                          : "border-transparent text-muted hover:bg-raised hover:text-text",
                      )}
                    >
                      {pane.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {previewError ? (
            <EmptyState
              icon={Info}
              title={c.previewUnavailableTitle}
              description={previewError}
              className="flex-1"
            />
          ) : !preview || preview.panes.length === 0 ? (
            <EmptyState
              icon={Globe}
              title={previewLoading ? c.generatingPreview : c.noTargetSelected}
              description={previewLoading ? c.readingPolicies : c.noTargetDescription}
              className="flex-1"
            />
          ) : (
            <>
              <div className="flex h-8 shrink-0 items-center justify-between gap-3 border-b border-border bg-inset px-3.5">
                <span className="truncate font-mono text-[11px] text-muted" title={activePane?.pathHint}>
                  {activePane?.pathHint}
                </span>
                <span className="shrink-0 font-mono text-[10.5px] uppercase tracking-[0.05em] text-faint">
                  {c.jsonLines(activePane?.content.split("\n").length ?? 0)}
                </span>
              </div>
              <JsonPreview content={activePane?.content ?? "{}"} className="min-h-0 flex-1" />
            </>
          )}

          <div className="flex shrink-0 items-start gap-2 border-t border-border px-3.5 py-2.5 text-[11px] leading-relaxed text-muted">
            <Info size={13} strokeWidth={1.75} className="mt-[2px] shrink-0 text-faint" />
            <span className="min-w-0 break-words">
              {preview && preview.panes.length > 0 ? preview.summary.join(" · ") : c.previewFooterHint}
            </span>
          </div>
        </Panel>
      </div>
    </div>
  );
}
