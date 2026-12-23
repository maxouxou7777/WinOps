import {
  AlertTriangle,
  Check,
  ChevronDown,
  History,
  Info,
  Lock,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader } from "../components/PageHeader";
import {
  Badge,
  Button,
  CheckboxIndicator,
  EmptyState,
  Panel,
  PanelHeader,
  RiskBadge,
} from "../components/ui";
import { api } from "../lib/api";
import {
  cn,
  debloatCommands,
  errorMessage,
  formatDateTime,
  registryCommand,
  riskLabel,
} from "../lib/format";
import { loc } from "../lib/i18n";
import type { AppxEntry, Risk, RollbackEntry, Tweak } from "../lib/types";
import { useApp } from "../state/app-context";

const COPY = {
  en: {
    title: "Tweaks & debloat",
    subtitle:
      "Registry tweaks sorted by risk, explicit Appx allowlist and automatic rollback log. Every write saves the original state before it is applied.",
    refresh: "Refresh",
    registryTweaks: "Registry tweaks",
    hintTweaks: "apply + revert · config/tweaks.json",
    hintSafe: "HKCU · full rollback",
    hintModerate: "Policies, security, system",
    hintDestructive: "Reinforced confirmation required",
    riskFilters: {
      all: "All",
      safe: "Safe",
      moderate: "Moderate",
      destructive: "Destructive",
    },
    tabTweaks: "Registry tweaks",
    tabDebloat: "Debloat Appx",
    emptyFilterTitle: "No tweaks for this filter",
    emptyFilterDescription: "Choose another risk level.",
    admin: "Admin",
    tweakDetails: (expanded: boolean, count: number) =>
      `${expanded ? "Hide" : "Details"} apply / revert · ${count} value${count === 1 ? "" : "s"}`,
    applied: "Applied",
    adminRequiredTooltip: "Administrator rights required — enable Dry-Run to preview",
    adminRequired: "Admin required",
    preview: "Preview",
    apply: "Apply",
    applyLabel: "Apply",
    revertLabel: "Revert (default values)",
    allowlistBannerBefore: "Explicit allowlist: only packages listed in",
    allowlistBannerAfter:
      "can be removed. No automatic removal, no wildcard. Removals are not automatically reversible.",
    allowlistHint: "Only check applications you are willing to reinstall manually.",
    recommendedCount: (count: number) => `Recommended (${count})`,
    clear: "Clear",
    recommendedBadge: "Recommended",
    packagesSelected: (count: number) => `package${count === 1 ? "" : "s"} selected`,
    adminPreviewHint: "Admin required — enable Dry-Run to preview.",
    dryRunButton: "Dry-Run preview",
    removeSelection: (count: number) => `Remove selection (${count})`,
    restoreAll: (count: number) => `Restore all (${count})`,
    previewFailed: "Preview failed",
    applyFailed: "Apply failed",
    rollbackPreviewFailed: "Rollback preview failed",
    rollbackFailed: "Rollback failed",
    debloatFailed: "Debloat failed",
    adminRequiredTitle: "Administrator rights required",
    adminRequiredMessage:
      "This restore touches HKLM keys. Restart WinOps as administrator or enable Dry-Run.",
    confirmApplyTitle: (label: string) => `Apply "${label}"`,
    confirmApplyDescription: (description: string) =>
      `${description} The original state of each value is saved to rollback-log.json before any write.`,
    confirmApplyDestructive: "Apply despite the risk",
    confirmApply: "Apply tweak",
    confirmRestoreTitle: (label: string) => `Restore "${label}"`,
    confirmRestoreAllTitle: (count: number) => `Restore ${count} change${count === 1 ? "" : "s"}`,
    confirmRestoreDescription:
      "Registry values are restored to their original state recorded in rollback-log.json. Appx removals are not automatically reversible and are skipped.",
    restoreOrderDetail: "Restoring from most recent to oldest.",
    skippedAppxDetail: (count: number) =>
      `${count} Appx entr${count === 1 ? "y" : "ies"} skipped — manual reinstall required.`,
    restore: "Restore",
    confirmRemoveTitle: (count: number) => `Remove ${count} Appx package${count === 1 ? "" : "s"}`,
    confirmRemoveDescription:
      "The selected packages will be uninstalled for all accounts and removed from provisioning. This operation is not automatically reversible: it is logged without a restore button.",
    confirmRemove: "Remove packages",
    journalTitle: "Rollback log",
    loading: "Loading…",
    journalMeta: (active: number, reversible: number) => `${active} active · ${reversible} restorable`,
    journalEmptyTitle: "No changes recorded",
    journalEmptyDescription:
      "Every applied tweak or DragFullWindows change saves its original state here before writing.",
    kindTweak: "Tweak",
    kindShortcut: "Shortcut",
    kindAppx: "Appx",
    restored: "Restored",
    notReversible: "Not reversible",
    restoredAt: (date: string) => ` · restored ${date}`,
    adminRequiredHklm: "Administrator rights required (HKLM)",
    absentValue: "(absent)",
    backupFile: "Backup file",
    footnoteBefore: "The “revert” values in",
    footnoteAfter:
      "document the default settings. The actual rollback restores the exact state captured before writing (including the absence of a key). Highest risk level present:",
  },
  fr: {
    title: "Tweaks & debloat",
    subtitle:
      "Tweaks registre classés par risque, allowlist Appx explicite et journal de rollback automatique. Chaque écriture sauvegarde l'état d'origine avant de s'appliquer.",
    refresh: "Actualiser",
    registryTweaks: "Tweaks registre",
    hintTweaks: "apply + revert · config/tweaks.json",
    hintSafe: "HKCU · rollback complet",
    hintModerate: "Policies, sécurité, système",
    hintDestructive: "Confirmation renforcée requise",
    riskFilters: {
      all: "Tous",
      safe: "Safe",
      moderate: "Modérés",
      destructive: "Destructif",
    },
    tabTweaks: "Tweaks registre",
    tabDebloat: "Debloat Appx",
    emptyFilterTitle: "Aucun tweak pour ce filtre",
    emptyFilterDescription: "Choisissez un autre niveau de risque.",
    admin: "Admin",
    tweakDetails: (expanded: boolean, count: number) =>
      `${expanded ? "Masquer" : "Détails"} apply / revert · ${count} valeur${count > 1 ? "s" : ""}`,
    applied: "Appliqué",
    adminRequiredTooltip: "Droits administrateur requis — activez Dry-Run pour prévisualiser",
    adminRequired: "Admin requis",
    preview: "Aperçu",
    apply: "Appliquer",
    applyLabel: "Apply",
    revertLabel: "Revert (valeurs par défaut)",
    allowlistBannerBefore: "Allowlist explicite : seuls les packages listés dans",
    allowlistBannerAfter:
      "peuvent être retirés. Aucune suppression automatique, aucun wildcard. Les suppressions ne sont pas réversibles automatiquement.",
    allowlistHint: "Cochez uniquement les applications que vous acceptez de réinstaller manuellement.",
    recommendedCount: (count: number) => `Recommandés (${count})`,
    clear: "Vider",
    recommendedBadge: "Recommandé",
    packagesSelected: (count: number) =>
      `package${count > 1 ? "s" : ""} sélectionné${count > 1 ? "s" : ""}`,
    adminPreviewHint: "Admin requis — activez Dry-Run pour prévisualiser.",
    dryRunButton: "Aperçu Dry-Run",
    removeSelection: (count: number) => `Retirer la sélection (${count})`,
    restoreAll: (count: number) => `Tout restaurer (${count})`,
    previewFailed: "Aperçu impossible",
    applyFailed: "Application impossible",
    rollbackPreviewFailed: "Aperçu du rollback impossible",
    rollbackFailed: "Rollback impossible",
    debloatFailed: "Debloat impossible",
    adminRequiredTitle: "Droits administrateur requis",
    adminRequiredMessage:
      "Cette restauration touche des clés HKLM. Relancez WinOps en administrateur ou activez Dry-Run.",
    confirmApplyTitle: (label: string) => `Appliquer « ${label} »`,
    confirmApplyDescription: (description: string) =>
      `${description} L'état d'origine de chaque valeur est sauvegardé dans rollback-log.json avant toute écriture.`,
    confirmApplyDestructive: "Appliquer malgré le risque",
    confirmApply: "Appliquer le tweak",
    confirmRestoreTitle: (label: string) => `Restaurer « ${label} »`,
    confirmRestoreAllTitle: (count: number) => `Restaurer ${count} modification${count > 1 ? "s" : ""}`,
    confirmRestoreDescription:
      "Les valeurs de registre sont remises à leur état d'origine enregistré dans rollback-log.json. Les suppressions Appx ne sont pas réversibles automatiquement et sont ignorées.",
    restoreOrderDetail: "Restauration de la plus récente à la plus ancienne.",
    skippedAppxDetail: (count: number) =>
      `${count} entrée${count > 1 ? "s" : ""} Appx ignorée${count > 1 ? "s" : ""} — réinstallation manuelle requise.`,
    restore: "Restaurer",
    confirmRemoveTitle: (count: number) => `Retirer ${count} package${count > 1 ? "s" : ""} Appx`,
    confirmRemoveDescription:
      "Les packages sélectionnés seront désinstallés pour tous les comptes et retirés du provisioning. Cette opération n'est pas réversible automatiquement : elle est journalisée sans bouton de restauration.",
    confirmRemove: "Retirer les packages",
    journalTitle: "Journal de rollback",
    loading: "Chargement…",
    journalMeta: (active: number, reversible: number) =>
      `${active} actif${active > 1 ? "s" : ""} · ${reversible} restaurable${reversible > 1 ? "s" : ""}`,
    journalEmptyTitle: "Aucune modification enregistrée",
    journalEmptyDescription:
      "Chaque tweak ou changement DragFullWindows appliqué sauvegarde son état d'origine ici avant écriture.",
    kindTweak: "Tweak",
    kindShortcut: "Raccourci",
    kindAppx: "Appx",
    restored: "Restauré",
    notReversible: "Non réversible",
    restoredAt: (date: string) => ` · restauré ${date}`,
    adminRequiredHklm: "Droits administrateur requis (HKLM)",
    absentValue: "(absent)",
    backupFile: "Fichier de sauvegarde",
    footnoteBefore: "Les valeurs « revert » de",
    footnoteAfter:
      "documentent les réglages par défaut. Le rollback réel restaure l'état exact capturé avant écriture (y compris l'absence de clé). Niveau de risque le plus élevé présent :",
  },
};

type RiskFilter = "all" | Risk;
type TabId = "tweaks" | "debloat";

const RISK_FILTERS: RiskFilter[] = ["all", "safe", "moderate", "destructive"];

function SummaryCell({ label, value, hint, valueClass }: { label: string; value: string; hint: string; valueClass?: string }) {
  return (
    <div className="min-w-0 px-3.5 py-3">
      <div className="text-[10px] font-medium uppercase tracking-[0.1em] text-faint">{label}</div>
      <div className={cn("mt-1.5 text-[14px] font-semibold leading-5 text-text", valueClass)}>{value}</div>
      <div className="mt-0.5 truncate text-[11px] leading-4 text-muted">{hint}</div>
    </div>
  );
}

function entryNeedsAdmin(entry: RollbackEntry): boolean {
  return entry.changes.some((change) => change.hive !== "HKCU");
}

export function TweaksPage() {
  const {
    config,
    appInfo,
    dryRun,
    rollbackLog,
    rollbackLoading,
    refreshRollback,
    confirm,
    showResult,
    pushToast,
    language,
  } = useApp();
  const c = COPY[language];
  const tweaks = config?.tweaks.tweaks ?? [];
  const allowlist = config?.tweaks.appxAllowlist ?? [];

  const [tab, setTab] = useState<TabId>("tweaks");
  const [riskFilter, setRiskFilter] = useState<RiskFilter>("all");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [states, setStates] = useState<Record<string, boolean>>({});
  const [selectedAppx, setSelectedAppx] = useState<Set<string>>(new Set());
  const [busyTarget, setBusyTarget] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const refreshStates = useCallback(async () => {
    try {
      const result = await api.getTweakStates();
      const next: Record<string, boolean> = {};
      for (const item of result) next[item.id] = item.applied;
      setStates(next);
    } catch {
      // Tweak state remains unknown: Apply buttons stay available.
    }
  }, []);

  useEffect(() => {
    void refreshStates();
  }, [refreshStates]);

  const refreshAll = async () => {
    setRefreshing(true);
    await Promise.all([refreshStates(), refreshRollback()]);
    setRefreshing(false);
  };

  const counts = useMemo(() => {
    const safe = tweaks.filter((tweak) => tweak.risk === "safe").length;
    const moderate = tweaks.filter((tweak) => tweak.risk === "moderate").length;
    const destructive = tweaks.filter((tweak) => tweak.risk === "destructive").length;
    return { safe, moderate, destructive };
  }, [tweaks]);

  const filteredTweaks = useMemo(
    () => tweaks.filter((tweak) => riskFilter === "all" || tweak.risk === riskFilter),
    [tweaks, riskFilter],
  );

  const entriesNewestFirst = useMemo(() => [...rollbackLog.entries].reverse(), [rollbackLog.entries]);
  const activeReversible = useMemo(
    () => entriesNewestFirst.filter((entry) => !entry.reverted && entry.reversible && entry.changes.length > 0),
    [entriesNewestFirst],
  );
  const activeEntries = useMemo(() => entriesNewestFirst.filter((entry) => !entry.reverted), [entriesNewestFirst]);
  const bulkNeedsAdmin = activeReversible.some(entryNeedsAdmin);
  const recommended = useMemo(() => allowlist.filter((entry) => entry.recommended), [allowlist]);
  const adminLocked = !appInfo?.isAdmin && !dryRun;

  const applyTweak = async (tweak: Tweak) => {
    const commands = tweak.apply.map(registryCommand);
    const label = loc(tweak.label, tweak.labelFr, language);
    const description = loc(tweak.description, tweak.descriptionFr, language);
    const note = loc(tweak.note, tweak.noteFr, language);

    if (dryRun) {
      setBusyTarget(tweak.id);
      try {
        const preview = await api.applyTweak(tweak.id, true, false);
        showResult(preview);
      } catch (error) {
        pushToast({ tone: "error", title: c.previewFailed, message: errorMessage(error) });
      } finally {
        setBusyTarget(null);
      }
      return;
    }

    confirm({
      title: c.confirmApplyTitle(label),
      description: c.confirmApplyDescription(description),
      commands,
      details: note ? [note] : [],
      allowRestorePoint: true,
      destructive: tweak.risk === "destructive",
      tone: tweak.risk === "destructive" ? "danger" : "primary",
      requireText: tweak.risk === "destructive" ? "CONFIRMER" : undefined,
      confirmLabel: tweak.risk === "destructive" ? c.confirmApplyDestructive : c.confirmApply,
      onConfirm: async ({ createRestorePoint }) => {
        setBusyTarget(tweak.id);
        try {
          const operation = await api.applyTweak(tweak.id, false, createRestorePoint);
          if (operation.ok) {
            pushToast({ tone: "success", title: operation.title, message: operation.message });
          } else {
            showResult(operation);
          }
          await refreshStates();
          await refreshRollback();
        } catch (error) {
          pushToast({ tone: "error", title: c.applyFailed, message: errorMessage(error) });
        } finally {
          setBusyTarget(null);
        }
      },
    });
  };

  const handleRollback = async (entry: RollbackEntry | null) => {
    const entryId = entry?.id ?? null;
    const selectedReversible = entry ? [entry] : activeReversible;
    if (selectedReversible.length === 0) return;
    const needsAdmin = selectedReversible.some(entryNeedsAdmin);
    const lockedForAdmin = needsAdmin && adminLocked;

    if (dryRun) {
      setBusyTarget(entryId ?? "__all__");
      try {
        const preview = await api.rollback(entryId, true, false);
        showResult(preview);
      } catch (error) {
        pushToast({ tone: "error", title: c.previewFailed, message: errorMessage(error) });
      } finally {
        setBusyTarget(null);
      }
      return;
    }

    if (lockedForAdmin) {
      pushToast({
        tone: "warning",
        title: c.adminRequiredTitle,
        message: c.adminRequiredMessage,
      });
      return;
    }

    let previewCommands: string[] = [];
    try {
      const preview = await api.rollback(entryId, true, false);
      if (!preview.ok) {
        showResult(preview);
        return;
      }
      previewCommands = preview.commands;
    } catch (error) {
      pushToast({ tone: "error", title: c.rollbackPreviewFailed, message: errorMessage(error) });
      return;
    }

    confirm({
      title: entry ? c.confirmRestoreTitle(entry.label) : c.confirmRestoreAllTitle(activeReversible.length),
      description: c.confirmRestoreDescription,
      commands: previewCommands,
      details: entry
        ? []
        : [
            c.restoreOrderDetail,
            activeEntries.length > activeReversible.length
              ? c.skippedAppxDetail(activeEntries.length - activeReversible.length)
              : "",
          ].filter(Boolean),
      allowRestorePoint: needsAdmin,
      confirmLabel: c.restore,
      onConfirm: async ({ createRestorePoint }) => {
        setBusyTarget(entryId ?? "__all__");
        try {
          const operation = await api.rollback(entryId, false, createRestorePoint);
          if (operation.ok) {
            pushToast({ tone: "success", title: operation.title, message: operation.message });
          } else {
            showResult(operation);
          }
          await refreshStates();
          await refreshRollback();
        } catch (error) {
          pushToast({ tone: "error", title: c.rollbackFailed, message: errorMessage(error) });
        } finally {
          setBusyTarget(null);
        }
      },
    });
  };

  const toggleAppx = (family: string) => {
    setSelectedAppx((previous) => {
      const next = new Set(previous);
      if (next.has(family)) next.delete(family);
      else next.add(family);
      return next;
    });
  };

  const applyDebloat = async () => {
    const families = allowlist.filter((entry) => selectedAppx.has(entry.packageFamily)).map((entry) => entry.packageFamily);
    if (families.length === 0) return;
    const commands = debloatCommands(families);
    const labels = allowlist
      .filter((entry) => selectedAppx.has(entry.packageFamily))
      .map((entry) => loc(entry.label, entry.labelFr, language));

    if (dryRun) {
      setBusyTarget("debloat");
      try {
        const preview = await api.removeAppx(families, true, false);
        showResult(preview);
      } catch (error) {
        pushToast({ tone: "error", title: c.previewFailed, message: errorMessage(error) });
      } finally {
        setBusyTarget(null);
      }
      return;
    }

    confirm({
      title: c.confirmRemoveTitle(families.length),
      description: c.confirmRemoveDescription,
      commands,
      details: labels,
      allowRestorePoint: true,
      destructive: true,
      tone: "danger",
      requireText: "CONFIRMER",
      confirmLabel: c.confirmRemove,
      onConfirm: async ({ createRestorePoint }) => {
        setBusyTarget("debloat");
        try {
          const operation = await api.removeAppx(families, false, createRestorePoint);
          if (operation.ok) {
            pushToast({ tone: "success", title: operation.title, message: operation.message });
            setSelectedAppx(new Set());
          } else {
            showResult(operation);
          }
          await refreshRollback();
        } catch (error) {
          pushToast({ tone: "error", title: c.debloatFailed, message: errorMessage(error) });
        } finally {
          setBusyTarget(null);
        }
      },
    });
  };

  const filterCount = (filter: RiskFilter) =>
    filter === "all" ? tweaks.length : tweaks.filter((tweak) => tweak.risk === filter).length;

  const rollbackAllButton = (
    <Button
      size="sm"
      variant="secondary"
      icon={<RotateCcw size={12} />}
      loading={busyTarget === "__all__"}
      disabled={busyTarget !== null || (bulkNeedsAdmin && adminLocked)}
      onClick={() => void handleRollback(null)}
    >
      {c.restoreAll(activeReversible.length)}
    </Button>
  );

  return (
    <div className="h-full overflow-y-auto px-6 py-5">
      <PageHeader
        title={c.title}
        subtitle={c.subtitle}
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw size={13} className={refreshing ? "animate-spin" : undefined} />}
            onClick={() => void refreshAll()}
            disabled={refreshing}
          >
            {c.refresh}
          </Button>
        }
      />

      <div className="grid grid-cols-4 divide-x divide-border rounded-md border border-border bg-surface">
        <SummaryCell label={c.registryTweaks} value={String(tweaks.length)} hint={c.hintTweaks} />
        <SummaryCell
          label={c.riskFilters.safe}
          value={String(counts.safe)}
          valueClass="text-[#4ADE80]"
          hint={c.hintSafe}
        />
        <SummaryCell
          label={c.riskFilters.moderate}
          value={String(counts.moderate)}
          valueClass="text-[#FBBF24]"
          hint={c.hintModerate}
        />
        <SummaryCell
          label={c.riskFilters.destructive}
          value={String(counts.destructive)}
          valueClass="text-[#F87171]"
          hint={c.hintDestructive}
        />
      </div>

      <div className="mt-4 grid grid-cols-12 items-start gap-4">
        <div className="col-span-7 min-w-0">
          <Panel className="overflow-hidden">
            <div className="flex h-10 items-center gap-1 border-b border-border px-2">
              <button
                type="button"
                role="tab"
                aria-selected={tab === "tweaks"}
                onClick={() => setTab("tweaks")}
                className={cn(
                  "relative flex h-10 items-center gap-2 px-3 text-[12.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-accent",
                  tab === "tweaks" ? "text-text" : "text-muted hover:text-text",
                )}
              >
                <SlidersHorizontal size={13} strokeWidth={1.75} />
                {c.tabTweaks}
                <span className="font-mono text-[10.5px] text-faint">{tweaks.length}</span>
                {tab === "tweaks" && <span className="absolute bottom-0 left-2 right-2 h-[2px] rounded-t bg-accent" />}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "debloat"}
                onClick={() => setTab("debloat")}
                className={cn(
                  "relative flex h-10 items-center gap-2 px-3 text-[12.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-accent",
                  tab === "debloat" ? "text-text" : "text-muted hover:text-text",
                )}
              >
                <Trash2 size={13} strokeWidth={1.75} />
                {c.tabDebloat}
                <span className="font-mono text-[10.5px] text-faint">{allowlist.length}</span>
                {tab === "debloat" && <span className="absolute bottom-0 left-2 right-2 h-[2px] rounded-t bg-accent" />}
              </button>
            </div>

            {tab === "tweaks" ? (
              <>
                <div className="flex flex-wrap items-center gap-1 border-b border-border bg-inset/50 px-3 py-2">
                  {RISK_FILTERS.map((filter) => {
                    const active = riskFilter === filter;
                    return (
                      <button
                        key={filter}
                        type="button"
                        onClick={() => setRiskFilter(filter)}
                        className={cn(
                          "inline-flex h-6 items-center gap-1.5 rounded-sm border px-2 text-[11.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent",
                          active
                            ? "border-border-strong bg-raised text-text"
                            : "border-transparent text-muted hover:bg-raised hover:text-text",
                        )}
                      >
                        {c.riskFilters[filter]}
                        <span className={cn("font-mono text-[10.5px]", active ? "text-muted" : "text-faint")}>
                          {filterCount(filter)}
                        </span>
                      </button>
                    );
                  })}
                  <span className="ml-auto font-mono text-[10.5px] text-faint">
                    {filteredTweaks.length} / {tweaks.length}
                  </span>
                </div>

                {filteredTweaks.length === 0 ? (
                  <EmptyState
                    icon={SlidersHorizontal}
                    title={c.emptyFilterTitle}
                    description={c.emptyFilterDescription}
                  />
                ) : (
                  <div>
                    {filteredTweaks.map((tweak) => {
                      const applied = Boolean(states[tweak.id]);
                      const isExpanded = expanded === tweak.id;
                      const locked = tweak.requiresAdmin && adminLocked;
                      const label = loc(tweak.label, tweak.labelFr, language);
                      const description = loc(tweak.description, tweak.descriptionFr, language);
                      const category = loc(tweak.category, tweak.categoryFr, language);
                      const note = loc(tweak.note, tweak.noteFr, language);
                      return (
                        <div key={tweak.id} className="border-b border-border last:border-0">
                          <div className="flex items-start gap-3 px-3.5 py-3">
                            <button
                              type="button"
                              onClick={() => setExpanded(isExpanded ? null : tweak.id)}
                              aria-expanded={isExpanded}
                              className="min-w-0 flex-1 text-left focus-visible:outline-none"
                            >
                              <span className="flex flex-wrap items-center gap-2">
                                <RiskBadge risk={tweak.risk} />
                                <span className="text-[10.5px] uppercase tracking-[0.06em] text-faint">{category}</span>
                                {tweak.requiresAdmin && (
                                  <span className="inline-flex items-center gap-1 text-[10.5px] text-faint">
                                    <Lock size={10} strokeWidth={1.75} /> {c.admin}
                                  </span>
                                )}
                              </span>
                              <span className="mt-1.5 block text-[13px] font-medium leading-5 text-text">{label}</span>
                              <span className="mt-0.5 block text-xs leading-[18px] text-muted">{description}</span>
                              {tweak.risk === "destructive" && note && (
                                <span className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-[17px] text-[#FCA5A5]">
                                  <AlertTriangle size={12} className="mt-[2px] shrink-0" strokeWidth={1.75} />
                                  <span>{note}</span>
                                </span>
                              )}
                              <span className="mt-1.5 flex items-center gap-1 text-[10.5px] text-faint">
                                <ChevronDown
                                  size={12}
                                  className={cn("transition-transform", isExpanded && "rotate-180")}
                                  strokeWidth={1.75}
                                />
                                {c.tweakDetails(isExpanded, tweak.apply.length)}
                              </span>
                            </button>

                            <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
                              {applied ? (
                                <span className="inline-flex h-7 items-center gap-1.5 rounded border border-success/25 bg-success/[0.07] px-2.5 text-xs font-medium text-[#86EFAC]">
                                  <Check size={12} strokeWidth={2.4} /> {c.applied}
                                </span>
                              ) : locked ? (
                                <span
                                  className="inline-flex h-7 items-center gap-1.5 rounded border border-border bg-inset px-2.5 text-[11px] text-muted"
                                  title={c.adminRequiredTooltip}
                                >
                                  <Lock size={12} strokeWidth={1.75} /> {c.adminRequired}
                                </span>
                              ) : (
                                <Button
                                  size="sm"
                                  variant={tweak.risk === "destructive" ? "danger-outline" : "secondary"}
                                  icon={dryRun ? <Search size={12} /> : <Play size={12} />}
                                  loading={busyTarget === tweak.id}
                                  disabled={busyTarget !== null}
                                  onClick={() => void applyTweak(tweak)}
                                >
                                  {dryRun ? c.preview : c.apply}
                                </Button>
                              )}
                            </div>
                          </div>

                          {isExpanded && (
                            <div className="space-y-2.5 border-t border-border bg-inset/60 px-3.5 py-3">
                              {note && (
                                <div className="flex items-start gap-2 text-[11.5px] leading-relaxed text-muted">
                                  <Info size={13} className="mt-[2px] shrink-0 text-faint" strokeWidth={1.75} />
                                  <span>{note}</span>
                                </div>
                              )}
                              <div>
                                <div className="mb-1 flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.1em] text-[#4ADE80]">
                                  <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
                                  {c.applyLabel}
                                </div>
                                <div className="selectable space-y-1 font-mono text-[11px] leading-[17px] text-[#C7CDD6]">
                                  {tweak.apply.map((change, index) => (
                                    <div key={index} className="break-all">
                                      {registryCommand(change)}
                                    </div>
                                  ))}
                                </div>
                              </div>
                              <div>
                                <div className="mb-1 flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.1em] text-muted">
                                  <span className="h-1.5 w-1.5 rounded-full bg-faint" aria-hidden="true" />
                                  {c.revertLabel}
                                </div>
                                <div className="selectable space-y-1 font-mono text-[11px] leading-[17px] text-muted">
                                  {tweak.revert.map((change, index) => (
                                    <div key={index} className="break-all">
                                      {registryCommand(change)}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="flex items-start gap-2 border-b border-border bg-warning/[0.05] px-3.5 py-2.5 text-[11.5px] leading-relaxed text-[#FCD34D]">
                  <ShieldAlert size={14} className="mt-[2px] shrink-0" strokeWidth={1.75} />
                  <span>
                    {c.allowlistBannerBefore} <span className="font-mono text-[11px]">config/tweaks.json</span>{" "}
                    {c.allowlistBannerAfter}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3.5 py-2">
                  <span className="text-[11px] text-muted">
                    {c.allowlistHint}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setSelectedAppx(new Set(recommended.map((entry) => entry.packageFamily)))}
                      disabled={recommended.length === 0}
                      className="rounded-sm px-1.5 py-1 text-[11px] text-[#93C5FD] transition-colors hover:bg-raised focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent disabled:opacity-40"
                    >
                      {c.recommendedCount(recommended.length)}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedAppx(new Set())}
                      disabled={selectedAppx.size === 0}
                      className="rounded-sm px-1.5 py-1 text-[11px] text-muted transition-colors hover:bg-raised hover:text-text focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent disabled:opacity-40"
                    >
                      {c.clear}
                    </button>
                  </div>
                </div>

                {allowlist.map((entry: AppxEntry) => {
                  const checked = selectedAppx.has(entry.packageFamily);
                  const entryLabel = loc(entry.label, entry.labelFr, language);
                  const entryDescription = loc(entry.description, entry.descriptionFr, language);
                  return (
                    <div
                      key={entry.packageFamily}
                      role="checkbox"
                      aria-checked={checked}
                      tabIndex={0}
                      onClick={() => toggleAppx(entry.packageFamily)}
                      onKeyDown={(event) => {
                        if (event.key === " " || event.key === "Enter") {
                          event.preventDefault();
                          toggleAppx(entry.packageFamily);
                        }
                      }}
                      className={cn(
                        "flex cursor-pointer items-start gap-3 border-b border-border/70 px-3.5 py-2.5 transition-colors last:border-b-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-accent",
                        checked ? "bg-accent/[0.06]" : "hover:bg-raised",
                      )}
                    >
                      <span className="mt-[2px]">
                        <CheckboxIndicator checked={checked} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[13px] font-medium leading-5 text-text">{entryLabel}</span>
                          <RiskBadge risk={entry.risk} />
                          {entry.recommended && <Badge tone="success">{c.recommendedBadge}</Badge>}
                        </div>
                        <p className="mt-0.5 text-xs leading-[18px] text-muted">{entryDescription}</p>
                        <div className="mt-1 break-all font-mono text-[10.5px] leading-4 text-faint">
                          {entry.packageFamily}
                        </div>
                      </div>
                    </div>
                  );
                })}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-inset/50 px-3.5 py-3">
                  <div className="min-w-0 text-xs text-muted">
                    <span className="font-mono text-text">{selectedAppx.size}</span> {c.packagesSelected(selectedAppx.size)}
                    {adminLocked && (
                      <span className="mt-0.5 block text-[11px] text-[#FCD34D]">
                        {c.adminPreviewHint}
                      </span>
                    )}
                  </div>
                  <Button
                    variant={dryRun ? "primary" : "danger"}
                    icon={dryRun ? <Search size={13} /> : <Trash2 size={13} />}
                    loading={busyTarget === "debloat"}
                    disabled={selectedAppx.size === 0 || busyTarget !== null || adminLocked}
                    onClick={() => void applyDebloat()}
                  >
                    {dryRun ? c.dryRunButton : c.removeSelection(selectedAppx.size)}
                  </Button>
                </div>
              </>
            )}
          </Panel>
        </div>

        {/* Rollback journal */}
        <div className="col-span-5 min-w-0 self-start lg:sticky lg:top-0">
          <Panel className="flex max-h-[calc(100vh-110px)] min-h-[260px] flex-col overflow-hidden">
            <PanelHeader
              icon={History}
              title={c.journalTitle}
              meta={
                rollbackLoading
                  ? c.loading
                  : c.journalMeta(activeEntries.length, activeReversible.length)
              }
            />

            {entriesNewestFirst.length === 0 ? (
              <EmptyState
                icon={History}
                title={c.journalEmptyTitle}
                description={c.journalEmptyDescription}
                className="flex-1"
              />
            ) : (
              <div className="min-h-0 flex-1 overflow-y-auto">
                {entriesNewestFirst.map((entry) => {
                  const active = !entry.reverted;
                  const reversible = entry.reversible && entry.changes.length > 0;
                  const lockedForAdmin = entryNeedsAdmin(entry) && adminLocked;
                  const kindLabel =
                    entry.kind === "tweak" ? c.kindTweak : entry.kind === "shortcut" ? c.kindShortcut : c.kindAppx;
                  return (
                    <div key={entry.id} className="border-b border-border p-3.5 last:border-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <RiskBadge risk={entry.risk} />
                            <span className="text-[10.5px] uppercase tracking-[0.06em] text-faint">{kindLabel}</span>
                            {entry.reverted ? (
                              <Badge tone="success" dot>
                                {c.restored}
                              </Badge>
                            ) : reversible ? (
                              <Badge tone="accent" dot>
                                {c.applied}
                              </Badge>
                            ) : (
                              <span className="text-[10.5px] text-faint">{c.notReversible}</span>
                            )}
                          </div>
                          <div className="mt-1.5 text-[12.5px] font-medium leading-[18px] text-text">{entry.label}</div>
                          <div className="mt-0.5 font-mono text-[10.5px] leading-4 text-faint">
                            {formatDateTime(entry.timestamp)}
                            {entry.reverted && entry.revertedAt
                              ? c.restoredAt(formatDateTime(entry.revertedAt))
                              : ""}
                          </div>
                        </div>
                        {active && reversible && (
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={<RotateCcw size={12} />}
                            loading={busyTarget === entry.id}
                            disabled={busyTarget !== null || lockedForAdmin}
                            title={lockedForAdmin ? c.adminRequiredHklm : undefined}
                            onClick={() => void handleRollback(entry)}
                          >
                            {c.restore}
                          </Button>
                        )}
                      </div>

                      {entry.changes.length > 0 && (
                        <div className="mt-2 space-y-1 rounded border border-border bg-inset/60 px-2.5 py-2 font-mono text-[10.5px] leading-[16px]">
                          {entry.changes.map((change, index) => (
                            <div key={index} className="break-all text-muted">
                              <span className="text-[#A7B0BE]">{change.name}</span>{" "}
                              <span className="text-faint">
                                {change.originalValue !== null && change.originalValue !== undefined
                                  ? change.originalValue
                                  : c.absentValue}
                              </span>
                              {" → "}
                              <span className="text-text">
                                {change.appliedValue !== null && change.appliedValue !== undefined
                                  ? change.appliedValue
                                  : "?"}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {entry.note && active && (
                        <p className="mt-2 text-[11px] leading-[17px] text-faint">{entry.note}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border bg-inset/50 px-3.5 py-2.5">
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-medium uppercase tracking-[0.1em] text-faint">{c.backupFile}</div>
                <div
                  className="truncate font-mono text-[10.5px] leading-4 text-muted"
                  title={appInfo?.rollbackLogPath ?? "rollback-log.json"}
                >
                  {appInfo?.rollbackLogPath ?? "rollback-log.json"}
                </div>
              </div>
              {activeReversible.length > 0 && rollbackAllButton}
            </div>
          </Panel>
        </div>
      </div>

      <p className="mt-4 text-[11px] leading-relaxed text-faint">
        {c.footnoteBefore} <span className="font-mono">config/tweaks.json</span> {c.footnoteAfter}{" "}
        <span className="text-[#FCA5A5]">{riskLabel(counts.destructive > 0 ? "destructive" : counts.moderate > 0 ? "moderate" : "safe")}</span>.
      </p>
    </div>
  );
}
