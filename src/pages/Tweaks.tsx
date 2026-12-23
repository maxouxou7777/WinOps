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
import type { AppxEntry, Risk, RollbackEntry, Tweak } from "../lib/types";
import { useApp } from "../state/app-context";

type RiskFilter = "all" | Risk;
type TabId = "tweaks" | "debloat";

const RISK_FILTERS: Array<{ id: RiskFilter; label: string }> = [
  { id: "all", label: "Tous" },
  { id: "safe", label: "Safe" },
  { id: "moderate", label: "Modérés" },
  { id: "destructive", label: "Destructif" },
];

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
  } = useApp();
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
      // L'état des tweaks reste inconnu : les boutons Appliquer restent disponibles.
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

    if (dryRun) {
      setBusyTarget(tweak.id);
      try {
        const preview = await api.applyTweak(tweak.id, true, false);
        showResult(preview);
      } catch (error) {
        pushToast({ tone: "error", title: "Aperçu impossible", message: errorMessage(error) });
      } finally {
        setBusyTarget(null);
      }
      return;
    }

    confirm({
      title: `Appliquer « ${tweak.label} »`,
      description: `${tweak.description} L'état d'origine de chaque valeur est sauvegardé dans rollback-log.json avant toute écriture.`,
      commands,
      details: tweak.note ? [tweak.note] : [],
      allowRestorePoint: true,
      destructive: tweak.risk === "destructive",
      tone: tweak.risk === "destructive" ? "danger" : "primary",
      requireText: tweak.risk === "destructive" ? "CONFIRMER" : undefined,
      confirmLabel: tweak.risk === "destructive" ? "Appliquer malgré le risque" : "Appliquer le tweak",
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
          pushToast({ tone: "error", title: "Application impossible", message: errorMessage(error) });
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
        pushToast({ tone: "error", title: "Aperçu impossible", message: errorMessage(error) });
      } finally {
        setBusyTarget(null);
      }
      return;
    }

    if (lockedForAdmin) {
      pushToast({
        tone: "warning",
        title: "Droits administrateur requis",
        message: "Cette restauration touche des clés HKLM. Relancez WinOps en administrateur ou activez Dry-Run.",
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
      pushToast({ tone: "error", title: "Aperçu du rollback impossible", message: errorMessage(error) });
      return;
    }

    confirm({
      title: entry ? `Restaurer « ${entry.label} »` : `Restaurer ${activeReversible.length} modification(s)`,
      description:
        "Les valeurs de registre sont remises à leur état d'origine enregistré dans rollback-log.json. Les suppressions Appx ne sont pas réversibles automatiquement et sont ignorées.",
      commands: previewCommands,
      details: entry
        ? []
        : [
            "Restauration de la plus récente à la plus ancienne.",
            activeEntries.length > activeReversible.length
              ? `${activeEntries.length - activeReversible.length} entrée(s) Appx ignorée(s) — réinstallation manuelle requise.`
              : "",
          ].filter(Boolean),
      allowRestorePoint: needsAdmin,
      confirmLabel: "Restaurer",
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
          pushToast({ tone: "error", title: "Rollback impossible", message: errorMessage(error) });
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
    const labels = allowlist.filter((entry) => selectedAppx.has(entry.packageFamily)).map((entry) => entry.label);

    if (dryRun) {
      setBusyTarget("debloat");
      try {
        const preview = await api.removeAppx(families, true, false);
        showResult(preview);
      } catch (error) {
        pushToast({ tone: "error", title: "Aperçu impossible", message: errorMessage(error) });
      } finally {
        setBusyTarget(null);
      }
      return;
    }

    confirm({
      title: `Retirer ${families.length} package${families.length > 1 ? "s" : ""} Appx`,
      description:
        "Les packages sélectionnés seront désinstallés pour tous les comptes et retirés du provisioning. Cette opération n'est pas réversible automatiquement : elle est journalisée sans bouton de restauration.",
      commands,
      details: labels,
      allowRestorePoint: true,
      destructive: true,
      tone: "danger",
      requireText: "CONFIRMER",
      confirmLabel: "Retirer les packages",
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
          pushToast({ tone: "error", title: "Debloat impossible", message: errorMessage(error) });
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
      Tout restaurer ({activeReversible.length})
    </Button>
  );

  return (
    <div className="h-full overflow-y-auto px-6 py-5">
      <PageHeader
        title="Tweaks & debloat"
        subtitle="Tweaks registre classés par risque, allowlist Appx explicite et journal de rollback automatique. Chaque écriture sauvegarde l'état d'origine avant de s'appliquer."
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw size={13} className={refreshing ? "animate-spin" : undefined} />}
            onClick={() => void refreshAll()}
            disabled={refreshing}
          >
            Actualiser
          </Button>
        }
      />

      <div className="grid grid-cols-4 divide-x divide-border rounded-md border border-border bg-surface">
        <SummaryCell label="Tweaks registre" value={String(tweaks.length)} hint="apply + revert · config/tweaks.json" />
        <SummaryCell
          label="Safe"
          value={String(counts.safe)}
          valueClass="text-[#4ADE80]"
          hint="HKCU · rollback complet"
        />
        <SummaryCell
          label="Modérés"
          value={String(counts.moderate)}
          valueClass="text-[#FBBF24]"
          hint="Policies, sécurité, système"
        />
        <SummaryCell
          label="Destructif"
          value={String(counts.destructive)}
          valueClass="text-[#F87171]"
          hint="Confirmation renforcée requise"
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
                Tweaks registre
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
                Debloat Appx
                <span className="font-mono text-[10.5px] text-faint">{allowlist.length}</span>
                {tab === "debloat" && <span className="absolute bottom-0 left-2 right-2 h-[2px] rounded-t bg-accent" />}
              </button>
            </div>

            {tab === "tweaks" ? (
              <>
                <div className="flex flex-wrap items-center gap-1 border-b border-border bg-inset/50 px-3 py-2">
                  {RISK_FILTERS.map((filter) => {
                    const active = riskFilter === filter.id;
                    return (
                      <button
                        key={filter.id}
                        type="button"
                        onClick={() => setRiskFilter(filter.id)}
                        className={cn(
                          "inline-flex h-6 items-center gap-1.5 rounded-sm border px-2 text-[11.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent",
                          active
                            ? "border-border-strong bg-raised text-text"
                            : "border-transparent text-muted hover:bg-raised hover:text-text",
                        )}
                      >
                        {filter.label}
                        <span className={cn("font-mono text-[10.5px]", active ? "text-muted" : "text-faint")}>
                          {filterCount(filter.id)}
                        </span>
                      </button>
                    );
                  })}
                  <span className="ml-auto font-mono text-[10.5px] text-faint">
                    {filteredTweaks.length} / {tweaks.length}
                  </span>
                </div>

                {filteredTweaks.length === 0 ? (
                  <EmptyState icon={SlidersHorizontal} title="Aucun tweak pour ce filtre" description="Choisissez un autre niveau de risque." />
                ) : (
                  <div>
                    {filteredTweaks.map((tweak) => {
                      const applied = Boolean(states[tweak.id]);
                      const isExpanded = expanded === tweak.id;
                      const locked = tweak.requiresAdmin && adminLocked;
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
                                <span className="text-[10.5px] uppercase tracking-[0.06em] text-faint">{tweak.category}</span>
                                {tweak.requiresAdmin && (
                                  <span className="inline-flex items-center gap-1 text-[10.5px] text-faint">
                                    <Lock size={10} strokeWidth={1.75} /> Admin
                                  </span>
                                )}
                              </span>
                              <span className="mt-1.5 block text-[13px] font-medium leading-5 text-text">{tweak.label}</span>
                              <span className="mt-0.5 block text-xs leading-[18px] text-muted">{tweak.description}</span>
                              {tweak.risk === "destructive" && tweak.note && (
                                <span className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-[17px] text-[#FCA5A5]">
                                  <AlertTriangle size={12} className="mt-[2px] shrink-0" strokeWidth={1.75} />
                                  <span>{tweak.note}</span>
                                </span>
                              )}
                              <span className="mt-1.5 flex items-center gap-1 text-[10.5px] text-faint">
                                <ChevronDown
                                  size={12}
                                  className={cn("transition-transform", isExpanded && "rotate-180")}
                                  strokeWidth={1.75}
                                />
                                {isExpanded ? "Masquer" : "Détails"} apply / revert · {tweak.apply.length} valeur(s)
                              </span>
                            </button>

                            <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
                              {applied ? (
                                <span className="inline-flex h-7 items-center gap-1.5 rounded border border-success/25 bg-success/[0.07] px-2.5 text-xs font-medium text-[#86EFAC]">
                                  <Check size={12} strokeWidth={2.4} /> Appliqué
                                </span>
                              ) : locked ? (
                                <span
                                  className="inline-flex h-7 items-center gap-1.5 rounded border border-border bg-inset px-2.5 text-[11px] text-muted"
                                  title="Droits administrateur requis — activez Dry-Run pour prévisualiser"
                                >
                                  <Lock size={12} strokeWidth={1.75} /> Admin requis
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
                                  {dryRun ? "Aperçu" : "Appliquer"}
                                </Button>
                              )}
                            </div>
                          </div>

                          {isExpanded && (
                            <div className="space-y-2.5 border-t border-border bg-inset/60 px-3.5 py-3">
                              {tweak.note && (
                                <div className="flex items-start gap-2 text-[11.5px] leading-relaxed text-muted">
                                  <Info size={13} className="mt-[2px] shrink-0 text-faint" strokeWidth={1.75} />
                                  <span>{tweak.note}</span>
                                </div>
                              )}
                              <div>
                                <div className="mb-1 flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.1em] text-[#4ADE80]">
                                  <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
                                  Apply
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
                                  Revert (valeurs par défaut)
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
                    Allowlist explicite : seuls les packages listés dans <span className="font-mono text-[11px]">config/tweaks.json</span>{" "}
                    peuvent être retirés. Aucune suppression automatique, aucun wildcard. Les suppressions ne sont pas
                    réversibles automatiquement.
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3.5 py-2">
                  <span className="text-[11px] text-muted">
                    Cochez uniquement les applications que vous acceptez de réinstaller manuellement.
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setSelectedAppx(new Set(recommended.map((entry) => entry.packageFamily)))}
                      disabled={recommended.length === 0}
                      className="rounded-sm px-1.5 py-1 text-[11px] text-[#93C5FD] transition-colors hover:bg-raised focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent disabled:opacity-40"
                    >
                      Recommandés ({recommended.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedAppx(new Set())}
                      disabled={selectedAppx.size === 0}
                      className="rounded-sm px-1.5 py-1 text-[11px] text-muted transition-colors hover:bg-raised hover:text-text focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent disabled:opacity-40"
                    >
                      Vider
                    </button>
                  </div>
                </div>

                {allowlist.map((entry: AppxEntry) => {
                  const checked = selectedAppx.has(entry.packageFamily);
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
                          <span className="text-[13px] font-medium leading-5 text-text">{entry.label}</span>
                          <RiskBadge risk={entry.risk} />
                          {entry.recommended && <Badge tone="success">Recommandé</Badge>}
                        </div>
                        <p className="mt-0.5 text-xs leading-[18px] text-muted">{entry.description}</p>
                        <div className="mt-1 break-all font-mono text-[10.5px] leading-4 text-faint">
                          {entry.packageFamily}
                        </div>
                      </div>
                    </div>
                  );
                })}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-inset/50 px-3.5 py-3">
                  <div className="min-w-0 text-xs text-muted">
                    <span className="font-mono text-text">{selectedAppx.size}</span> package(s) sélectionné(s)
                    {adminLocked && (
                      <span className="mt-0.5 block text-[11px] text-[#FCD34D]">
                        Admin requis — activez Dry-Run pour prévisualiser.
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
                    {dryRun ? "Aperçu Dry-Run" : `Retirer la sélection (${selectedAppx.size})`}
                  </Button>
                </div>
              </>
            )}
          </Panel>
        </div>

        {/* Journal de rollback */}
        <div className="col-span-5 min-w-0 self-start lg:sticky lg:top-0">
          <Panel className="flex max-h-[calc(100vh-110px)] min-h-[260px] flex-col overflow-hidden">
            <PanelHeader
              icon={History}
              title="Journal de rollback"
              meta={
                rollbackLoading
                  ? "Chargement…"
                  : `${activeEntries.length} actif${activeEntries.length > 1 ? "s" : ""} · ${activeReversible.length} restaurable${activeReversible.length > 1 ? "s" : ""}`
              }
            />

            {entriesNewestFirst.length === 0 ? (
              <EmptyState
                icon={History}
                title="Aucune modification enregistrée"
                description="Chaque tweak ou changement DragFullWindows appliqué sauvegarde son état d'origine ici avant écriture."
                className="flex-1"
              />
            ) : (
              <div className="min-h-0 flex-1 overflow-y-auto">
                {entriesNewestFirst.map((entry) => {
                  const active = !entry.reverted;
                  const reversible = entry.reversible && entry.changes.length > 0;
                  const lockedForAdmin = entryNeedsAdmin(entry) && adminLocked;
                  const kindLabel = entry.kind === "tweak" ? "Tweak" : entry.kind === "shortcut" ? "Raccourci" : "Appx";
                  return (
                    <div key={entry.id} className="border-b border-border p-3.5 last:border-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <RiskBadge risk={entry.risk} />
                            <span className="text-[10.5px] uppercase tracking-[0.06em] text-faint">{kindLabel}</span>
                            {entry.reverted ? (
                              <Badge tone="success" dot>
                                Restauré
                              </Badge>
                            ) : reversible ? (
                              <Badge tone="accent" dot>
                                Appliqué
                              </Badge>
                            ) : (
                              <span className="text-[10.5px] text-faint">Non réversible</span>
                            )}
                          </div>
                          <div className="mt-1.5 text-[12.5px] font-medium leading-[18px] text-text">{entry.label}</div>
                          <div className="mt-0.5 font-mono text-[10.5px] leading-4 text-faint">
                            {formatDateTime(entry.timestamp)}
                            {entry.reverted && entry.revertedAt ? ` · restauré ${formatDateTime(entry.revertedAt)}` : ""}
                          </div>
                        </div>
                        {active && reversible && (
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={<RotateCcw size={12} />}
                            loading={busyTarget === entry.id}
                            disabled={busyTarget !== null || lockedForAdmin}
                            title={lockedForAdmin ? "Droits administrateur requis (HKLM)" : undefined}
                            onClick={() => void handleRollback(entry)}
                          >
                            Restaurer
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
                                  : "(absent)"}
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
                <div className="text-[10px] font-medium uppercase tracking-[0.1em] text-faint">Fichier de sauvegarde</div>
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
        Les valeurs « revert » de <span className="font-mono">config/tweaks.json</span> documentent les réglages par défaut.
        Le rollback réel restaure l'état exact capturé avant écriture (y compris l'absence de clé). Niveau de risque le
        plus élevé présent :{" "}
        <span className="text-[#FCA5A5]">{riskLabel(counts.destructive > 0 ? "destructive" : counts.moderate > 0 ? "moderate" : "safe")}</span>.
      </p>
    </div>
  );
}
