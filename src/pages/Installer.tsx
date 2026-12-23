import { Download, Layers, Package, Play, Search, Terminal, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { PageHeader } from "../components/PageHeader";
import {
  Badge,
  Button,
  CheckboxIndicator,
  EmptyState,
  Panel,
  PanelHeader,
  Spinner,
} from "../components/ui";
import { api } from "../lib/api";
import { cn, errorMessage, formatLogTime, wingetInstallCommand } from "../lib/format";
import { loc } from "../lib/i18n";
import type { CatalogApp, Profile, WingetLogEvent } from "../lib/types";
import { useApp } from "../state/app-context";

type RunStatus = "idle" | "running" | "success" | "error";
type LogStream = "stdout" | "stderr" | "status" | "preview" | "header" | string;

interface LogLine {
  id: number;
  time: string;
  stream: LogStream;
  text: string;
}

const SELECTION_KEY = "winops.installer.selection.v1";
const PROFILE_KEY = "winops.installer.profile.v1";

const COPY = {
  en: {
    exportFailedTitle: "Export failed",
    defaultExportName: "custom-selection",
    dryRunLogHeader: "Dry-Run preview — nothing is actually installed",
    dryRunFailedTitle: "Preview failed",
    installConfirmTitle: (count: number) => `Install ${count} application${count > 1 ? "s" : ""} with winget`,
    installConfirmDescription:
      "winget will run the installations silently, one at a time. The console shows output in real time; a failure does not stop the following packages.",
    installConfirmLabel: "Start installation",
    installLogHeader: (count: number) => `Installing ${count} application${count > 1 ? "s" : ""} via winget`,
    installInterruptedTitle: "Installation interrupted",
    statusRunning: "Running",
    statusDone: "Done",
    statusFailed: "Failed",
    statusReady: "Ready",
    pageTitle: "Install applications",
    pageSubtitle: "Declarative winget catalog, ready-to-use JSON profiles, and real-time installation output.",
    exportButton: "Export JSON",
    searchPlaceholder: "Search for an application, publisher, winget ID…",
    searchAria: "Search the catalog",
    clearSearchAria: "Clear search",
    categoryAll: "All",
    toggleAllAria: (allSelected: boolean) =>
      allSelected ? "Deselect displayed applications" : "Select displayed applications",
    toggleAllTitle: (allSelected: boolean) =>
      allSelected ? "Deselect all (displayed results)" : "Select all (displayed results)",
    colApplication: "Application",
    colPublisher: "Publisher",
    colWingetId: "Winget ID",
    colCategory: "Category",
    emptyTitle: "No applications match",
    emptyDescription: "Change the search or choose another category.",
    resetFilters: "Reset filters",
    toggleAppAria: (selected: boolean, name: string) => `${selected ? "Deselect" : "Select"} ${name}`,
    recommendedTitle: "Recommended by WinOps",
    recommendedAria: "Recommended",
    consoleTitle: "winget console",
    clearConsole: "Clear",
    consoleHint:
      "The actual output will appear here, package by package. Enable Dry-Run to preview without executing.",
    profilesTitle: "Profiles",
    profilesMeta: (count: number) => `${count} preset${count === 1 ? "" : "s"}`,
    appCount: (count: number) => `${count} app${count === 1 ? "" : "s"}`,
    reloadProfile: "Reload",
    loadProfile: "Load",
    selectionTitle: "Selection",
    clearSelection: "Clear",
    emptySelectionLine1: "No application selected.",
    emptySelectionLine2: "Check rows or load a profile.",
    removeAppAria: (name: string) => `Remove ${name}`,
    installing: "Installation in progress…",
    previewDryRun: "Dry-Run preview",
    installSelected: "Install selected",
    dryRunNote: "Dry-Run mode: the exact winget commands will be displayed; nothing will be installed.",
    installNote:
      "Silent installation, one application at a time. Package and source agreements are accepted automatically.",
  },
  fr: {
    exportFailedTitle: "Export impossible",
    defaultExportName: "selection-personnalisee",
    dryRunLogHeader: "Aperçu Dry-Run — aucune installation réelle",
    dryRunFailedTitle: "Aperçu impossible",
    installConfirmTitle: (count: number) => `Installer ${count} application${count > 1 ? "s" : ""} avec winget`,
    installConfirmDescription:
      "winget exécutera les installations silencieusement, une par une. La console affiche la sortie en temps réel ; un échec n'interrompt pas les packages suivants.",
    installConfirmLabel: "Lancer l'installation",
    installLogHeader: (count: number) => `Installation de ${count} application(s) via winget`,
    installInterruptedTitle: "Installation interrompue",
    statusRunning: "En cours",
    statusDone: "Terminé",
    statusFailed: "Échec",
    statusReady: "Prêt",
    pageTitle: "Installer des applications",
    pageSubtitle: "Catalogue winget déclaratif, profils JSON prêts à l'emploi et sortie d'installation en temps réel.",
    exportButton: "Exporter JSON",
    searchPlaceholder: "Rechercher une application, un éditeur, un ID winget…",
    searchAria: "Rechercher dans le catalogue",
    clearSearchAria: "Effacer la recherche",
    categoryAll: "Tous",
    toggleAllAria: (allSelected: boolean) =>
      allSelected ? "Désélectionner les applications affichées" : "Sélectionner les applications affichées",
    toggleAllTitle: (allSelected: boolean) =>
      allSelected ? "Tout désélectionner (résultats affichés)" : "Tout sélectionner (résultats affichés)",
    colApplication: "Application",
    colPublisher: "Éditeur",
    colWingetId: "ID winget",
    colCategory: "Catégorie",
    emptyTitle: "Aucune application ne correspond",
    emptyDescription: "Modifiez la recherche ou choisissez une autre catégorie.",
    resetFilters: "Réinitialiser les filtres",
    toggleAppAria: (selected: boolean, name: string) => `${selected ? "Désélectionner" : "Sélectionner"} ${name}`,
    recommendedTitle: "Recommandé par WinOps",
    recommendedAria: "Recommandé",
    consoleTitle: "Console winget",
    clearConsole: "Effacer",
    consoleHint:
      "La sortie réelle s'affichera ici, package par package. Activez Dry-Run pour prévisualiser sans exécuter.",
    profilesTitle: "Profils",
    profilesMeta: (count: number) => `${count} préréglages`,
    appCount: (count: number) => `${count} apps`,
    reloadProfile: "Recharger",
    loadProfile: "Charger",
    selectionTitle: "Sélection",
    clearSelection: "Vider",
    emptySelectionLine1: "Aucune application sélectionnée.",
    emptySelectionLine2: "Cochez des lignes ou chargez un profil.",
    removeAppAria: (name: string) => `Retirer ${name}`,
    installing: "Installation en cours…",
    previewDryRun: "Aperçu Dry-Run",
    installSelected: "Installer la sélection",
    dryRunNote: "Mode Dry-Run : les commandes winget exactes seront affichées, rien ne sera installé.",
    installNote:
      "Installation silencieuse, une application à la fois. Accords de paquets et de sources acceptés automatiquement.",
  },
} as const;

function loadSessionSelection(): Set<string> {
  try {
    const raw = window.sessionStorage.getItem(SELECTION_KEY);
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) return new Set(parsed.filter((item): item is string => typeof item === "string"));
  } catch {
    // sessionStorage unavailable: empty selection.
  }
  return new Set();
}

function loadSessionProfile(): string | null {
  try {
    return window.sessionStorage.getItem(PROFILE_KEY);
  } catch {
    return null;
  }
}

function StreamPrefix({ stream }: { stream: LogStream }) {
  const prefix = stream === "stderr" ? "!" : stream === "status" ? "›" : stream === "preview" ? "$" : stream === "header" ? "#" : " ";
  return <span className="select-none text-faint">{prefix} </span>;
}

export function InstallerPage() {
  const { config, dryRun, confirm, showResult, pushToast, language } = useApp();
  const c = COPY[language];
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [selected, setSelected] = useState<Set<string>>(() => loadSessionSelection());
  const [activeProfile, setActiveProfile] = useState<string | null>(() => loadSessionProfile());
  const [logs, setLogs] = useState<LogLine[]>([]);
  const [running, setRunning] = useState(false);
  const [runStatus, setRunStatus] = useState<RunStatus>("idle");
  const logId = useRef(1);
  const consoleEndRef = useRef<HTMLDivElement>(null);

  const apps = config?.apps.apps ?? [];
  const categories = config?.apps.categories ?? [];
  const profiles = config?.profiles ?? [];

  const appById = useMemo(() => new Map(apps.map((app) => [app.id, app])), [apps]);
  const localizedCategories = useMemo(
    () => categories.map((item) => ({ id: item.id, label: loc(item.label, item.labelFr, language) })),
    [categories, language],
  );
  const categoryLabel = useMemo(
    () => new Map(localizedCategories.map((item) => [item.id, item.label])),
    [localizedCategories],
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return apps.filter((app) => {
      if (category !== "all" && app.category !== category) return false;
      if (!query) return true;
      const haystack = [app.name, app.publisher, app.id, app.description, app.descriptionFr ?? "", ...app.tags]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [apps, category, search]);

  const orderedSelected = useMemo(() => apps.filter((app) => selected.has(app.id)).map((app) => app.id), [apps, selected]);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(SELECTION_KEY, JSON.stringify([...selected]));
      if (activeProfile) window.sessionStorage.setItem(PROFILE_KEY, activeProfile);
      else window.sessionStorage.removeItem(PROFILE_KEY);
    } catch {
      // sessionStorage unavailable: selection stays in memory.
    }
  }, [selected, activeProfile]);

  useEffect(() => {
    consoleEndRef.current?.scrollIntoView({ block: "end" });
  }, [logs]);

  if (!config) return null;

  const appendLog = (stream: LogStream, text: string) => {
    setLogs((previous) => [
      ...previous,
      { id: logId.current++, time: formatLogTime(new Date()), stream, text },
    ]);
  };

  const categoryCounts = (categoryId: string) =>
    categoryId === "all" ? apps.length : apps.filter((app) => app.category === categoryId).length;

  const toggleApp = (app: CatalogApp) => {
    if (running) return;
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(app.id)) next.delete(app.id);
      else next.add(app.id);
      return next;
    });
    setActiveProfile(null);
  };

  const allFilteredSelected = filtered.length > 0 && filtered.every((app) => selected.has(app.id));
  const someFilteredSelected = filtered.some((app) => selected.has(app.id)) && !allFilteredSelected;

  const toggleAllFiltered = () => {
    if (running) return;
    setSelected((previous) => {
      const next = new Set(previous);
      if (allFilteredSelected) {
        for (const app of filtered) next.delete(app.id);
      } else {
        for (const app of filtered) next.add(app.id);
      }
      return next;
    });
    setActiveProfile(null);
  };

  const removeApp = (id: string) => {
    if (running) return;
    setSelected((previous) => {
      const next = new Set(previous);
      next.delete(id);
      return next;
    });
    setActiveProfile(null);
  };

  const clearSelection = () => {
    if (running) return;
    setSelected(new Set());
    setActiveProfile(null);
  };

  const loadProfile = (profile: Profile) => {
    if (running) return;
    const valid = profile.apps.filter((id) => appById.has(id));
    setSelected(new Set(valid));
    setActiveProfile(profile.id);
    setCategory("all");
    setSearch("");
  };

  const handleExport = async () => {
    if (orderedSelected.length === 0) return;
    try {
      const operation = await api.exportSelection(activeProfile ?? c.defaultExportName, orderedSelected);
      if (operation.ok) {
        pushToast({ tone: "success", title: operation.title, message: operation.message, path: operation.path ?? undefined });
      } else {
        showResult(operation);
      }
    } catch (error) {
      pushToast({ tone: "error", title: c.exportFailedTitle, message: errorMessage(error) });
    }
  };

  const handleRun = () => {
    if (orderedSelected.length === 0 || running) return;
    const packages = [...orderedSelected];
    const commands = packages.map(wingetInstallCommand);

    if (dryRun) {
      void (async () => {
        try {
          const preview = await api.runWinget(packages, true, false, () => undefined);
          if (preview.ok) {
            appendLog("preview", c.dryRunLogHeader);
            commands.forEach((command) => appendLog("preview", `$ ${command}`));
          }
          showResult(preview);
        } catch (error) {
          pushToast({ tone: "error", title: c.dryRunFailedTitle, message: errorMessage(error) });
        }
      })();
      return;
    }

    confirm({
      title: c.installConfirmTitle(packages.length),
      description: c.installConfirmDescription,
      commands,
      confirmLabel: c.installConfirmLabel,
      allowRestorePoint: true,
      onConfirm: async ({ createRestorePoint }) => {
        setLogs([]);
        setRunStatus("running");
        setRunning(true);
        appendLog("header", c.installLogHeader(packages.length));
        try {
          const onLog = (event: WingetLogEvent) => appendLog(event.stream, event.line);
          const operation = await api.runWinget(packages, false, createRestorePoint, onLog);
          if (operation.ok) {
            setRunStatus("success");
            appendLog("status", operation.message);
            const restoreNote = operation.restorePoint?.created ? ` · ${operation.restorePoint.message}` : "";
            pushToast({ tone: "success", title: operation.title, message: `${operation.message}${restoreNote}` });
          } else {
            setRunStatus("error");
            appendLog("stderr", operation.message);
            showResult(operation);
          }
        } catch (error) {
          const message = errorMessage(error);
          setRunStatus("error");
          appendLog("stderr", message);
          pushToast({ tone: "error", title: c.installInterruptedTitle, message });
        } finally {
          setRunning(false);
        }
      },
    });
  };

  const statusBadge = (() => {
    if (running || runStatus === "running") {
      return (
        <span className="inline-flex items-center gap-1.5 text-[10.5px] font-medium uppercase tracking-[0.04em] text-[#93C5FD]">
          <Spinner size={11} /> {c.statusRunning}
        </span>
      );
    }
    if (runStatus === "success") return <Badge tone="success" dot>{c.statusDone}</Badge>;
    if (runStatus === "error") return <Badge tone="danger" dot>{c.statusFailed}</Badge>;
    return <Badge tone="neutral" dot>{c.statusReady}</Badge>;
  })();

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden px-6 py-5">
      <PageHeader
        title={c.pageTitle}
        subtitle={c.pageSubtitle}
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<Download size={13} />}
            onClick={() => void handleExport()}
            disabled={orderedSelected.length === 0 || running}
          >
            {c.exportButton}
          </Button>
        }
      />

      <div className="grid min-h-0 flex-1 grid-cols-12 gap-4">
        {/* Catalog + console */}
        <div className="col-span-8 flex min-h-0 min-w-0 flex-col gap-3">
          <Panel className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <div className="shrink-0 space-y-2.5 border-b border-border px-3 py-2.5">
              <div className="flex items-center gap-3">
                <div className="relative min-w-0 flex-1">
                  <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" strokeWidth={1.75} />
                  <input
                    type="text"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={c.searchPlaceholder}
                    aria-label={c.searchAria}
                    className="h-8 w-full rounded border border-border bg-inset pl-8 pr-8 text-[13px] text-text placeholder:text-faint transition-colors hover:border-border-strong focus:border-accent/70 focus:outline-none focus:ring-1 focus:ring-accent/25"
                  />
                  {search && (
                    <button
                      type="button"
                      aria-label={c.clearSearchAria}
                      onClick={() => setSearch("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-0.5 text-faint hover:text-text focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
                <span className="shrink-0 font-mono text-[11px] text-faint">
                  {filtered.length} / {apps.length}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {[{ id: "all", label: c.categoryAll }, ...localizedCategories].map((item) => {
                  const active = category === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCategory(item.id)}
                      className={cn(
                        "inline-flex h-6 items-center gap-1.5 rounded-sm border px-2 text-[11.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent",
                        active
                          ? "border-border-strong bg-raised text-text"
                          : "border-transparent text-muted hover:bg-raised hover:text-text",
                      )}
                    >
                      {item.label}
                      <span className={cn("font-mono text-[10.5px]", active ? "text-muted" : "text-faint")}>
                        {categoryCounts(item.id)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid h-8 shrink-0 grid-cols-[28px_minmax(0,1.55fr)_minmax(0,0.85fr)_minmax(0,1.2fr)_88px] items-center gap-2.5 border-b border-border bg-inset px-3 text-[10px] font-medium uppercase tracking-[0.08em] text-faint">
              <button
                type="button"
                onClick={toggleAllFiltered}
                disabled={filtered.length === 0 || running}
                aria-label={c.toggleAllAria(allFilteredSelected)}
                title={c.toggleAllTitle(allFilteredSelected)}
                className="inline-flex h-4 w-4 items-center justify-center rounded-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-inset disabled:cursor-not-allowed disabled:opacity-40"
              >
                <CheckboxIndicator checked={allFilteredSelected} indeterminate={someFilteredSelected} />
              </button>
              <span>{c.colApplication}</span>
              <span>{c.colPublisher}</span>
              <span>{c.colWingetId}</span>
              <span>{c.colCategory}</span>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
              {filtered.length === 0 ? (
                <EmptyState
                  icon={Search}
                  title={c.emptyTitle}
                  description={c.emptyDescription}
                  action={
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setSearch("");
                        setCategory("all");
                      }}
                    >
                      {c.resetFilters}
                    </Button>
                  }
                />
              ) : (
                filtered.map((app) => {
                  const isSelected = selected.has(app.id);
                  return (
                    <div
                      key={app.id}
                      role="checkbox"
                      aria-checked={isSelected}
                      aria-label={c.toggleAppAria(isSelected, app.name)}
                      tabIndex={running ? -1 : 0}
                      onClick={() => toggleApp(app)}
                      onKeyDown={(event) => {
                        if (event.key === " " || event.key === "Enter") {
                          event.preventDefault();
                          toggleApp(app);
                        }
                      }}
                      className={cn(
                        "grid cursor-pointer grid-cols-[28px_minmax(0,1.55fr)_minmax(0,0.85fr)_minmax(0,1.2fr)_88px] items-center gap-2.5 border-b border-border/60 px-3 py-[7px] transition-colors last:border-b-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-accent",
                        isSelected ? "bg-accent/[0.07]" : "hover:bg-raised",
                        running && "cursor-default opacity-70",
                      )}
                    >
                      <span className="inline-flex items-center justify-center">
                        <CheckboxIndicator checked={isSelected} />
                      </span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5">
                          {app.recommended && (
                            <span
                              className="h-1.5 w-1.5 shrink-0 rounded-full bg-success"
                              title={c.recommendedTitle}
                              aria-label={c.recommendedAria}
                            />
                          )}
                          <span className="truncate text-[13px] font-medium leading-5 text-text">{app.name}</span>
                        </span>
                        <span className="mt-0.5 block truncate text-[11px] leading-4 text-muted">
                          {loc(app.description, app.descriptionFr, language)}
                        </span>
                      </span>
                      <span className="truncate text-xs text-muted">{app.publisher}</span>
                      <span className="selectable truncate font-mono text-[11px] text-[#A7B0BE]" title={app.id}>
                        {app.id}
                      </span>
                      <span className="truncate text-[11.5px] text-muted">{categoryLabel.get(app.category) ?? app.category}</span>
                    </div>
                  );
                })
              )}
            </div>
          </Panel>

          <Panel className="flex h-[192px] shrink-0 flex-col overflow-hidden">
            <div className="flex h-8 shrink-0 items-center justify-between gap-3 border-b border-border bg-inset px-3">
              <div className="flex items-center gap-2">
                <Terminal size={13} className="text-muted" strokeWidth={1.75} />
                <span className="text-[10.5px] font-medium uppercase tracking-[0.1em] text-muted">{c.consoleTitle}</span>
                {statusBadge}
              </div>
              <button
                type="button"
                onClick={() => {
                  setLogs([]);
                  if (!running) setRunStatus("idle");
                }}
                disabled={logs.length === 0 || running}
                className="inline-flex items-center gap-1 rounded-sm px-1.5 py-1 text-[11px] text-muted transition-colors hover:bg-raised hover:text-text focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Trash2 size={12} strokeWidth={1.75} />
                {c.clearConsole}
              </button>
            </div>
            <div className="selectable min-h-0 flex-1 overflow-y-auto bg-console px-3 py-2.5 font-mono text-[11.5px] leading-[18px]">
              {logs.length === 0 ? (
                <div className="text-faint">
                  <div className="break-all">
                    <span className="text-muted">$</span> winget install --id &lt;Package.Id&gt; --exact --silent
                    --accept-package-agreements --accept-source-agreements
                  </div>
                  <div className="mt-1.5 text-faint">{c.consoleHint}</div>
                </div>
              ) : (
                logs.map((line) => (
                  <div key={line.id} className="flex gap-2">
                    <span className="shrink-0 select-none text-faint">{line.time}</span>
                    <span
                      className={cn(
                        "min-w-0 whitespace-pre-wrap break-words",
                        line.stream === "stderr"
                          ? "text-[#FCA5A5]"
                          : line.stream === "status"
                            ? "text-[#93C5FD]"
                            : line.stream === "preview"
                              ? "text-[#93C5FD]"
                              : line.stream === "header"
                                ? "text-muted"
                                : "text-[#C7CDD6]",
                      )}
                    >
                      <StreamPrefix stream={line.stream} />
                      {line.text}
                    </span>
                  </div>
                ))
              )}
              <div ref={consoleEndRef} />
            </div>
          </Panel>
        </div>

        {/* Profiles + selection */}
        <div className="col-span-4 flex min-h-0 min-w-0 flex-col gap-3">
          <Panel className="shrink-0">
            <PanelHeader icon={Layers} title={c.profilesTitle} meta={c.profilesMeta(profiles.length)} />
            <div className="space-y-2 p-3">
              {profiles.map((profile) => {
                const active = activeProfile === profile.id;
                return (
                  <div
                    key={profile.id}
                    className={cn(
                      "rounded border p-2.5 transition-colors",
                      active ? "border-accent/50 bg-accent/[0.05]" : "border-border bg-inset/40",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[13px] font-medium text-text">
                        {loc(profile.name, profile.nameFr, language)}
                      </span>
                      <Badge tone={active ? "accent" : "neutral"} mono>
                        {c.appCount(profile.apps.length)}
                      </Badge>
                    </div>
                    <p className="mt-1 text-[11.5px] leading-[17px] text-muted">
                      {loc(profile.description, profile.descriptionFr, language)}
                    </p>
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <span className="truncate font-mono text-[10.5px] text-faint">config/profiles/{profile.id}.json</span>
                      <Button
                        size="sm"
                        variant={active ? "subtle" : "secondary"}
                        onClick={() => loadProfile(profile)}
                        disabled={running}
                      >
                        {active ? c.reloadProfile : c.loadProfile}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Panel>

          <Panel className="flex min-h-[210px] flex-1 flex-col overflow-hidden">
            <PanelHeader
              icon={Package}
              title={c.selectionTitle}
              meta={<span className="font-mono">{orderedSelected.length}</span>}
              actions={
                <button
                  type="button"
                  onClick={clearSelection}
                  disabled={orderedSelected.length === 0 || running}
                  className="rounded-sm px-1.5 py-1 text-[11px] text-muted transition-colors hover:bg-raised hover:text-text focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {c.clearSelection}
                </button>
              }
            />
            <div className="min-h-0 flex-1 overflow-y-auto p-2.5">
              {orderedSelected.length === 0 ? (
                <div className="rounded border border-dashed border-border px-3 py-5 text-center text-xs leading-relaxed text-muted">
                  {c.emptySelectionLine1}
                  <br />
                  {c.emptySelectionLine2}
                </div>
              ) : (
                <div className="space-y-0.5">
                  {orderedSelected.map((id) => {
                    const app = appById.get(id);
                    return (
                      <div
                        key={id}
                        className="group flex items-center gap-2 rounded-sm px-1.5 py-1 transition-colors hover:bg-raised"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs text-text">{app?.name ?? id}</span>
                          <span className="block truncate font-mono text-[10.5px] leading-4 text-faint">{id}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => removeApp(id)}
                          disabled={running}
                          aria-label={c.removeAppAria(app?.name ?? id)}
                          className="rounded-sm p-1 text-faint opacity-0 transition-opacity hover:bg-inset hover:text-text focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent group-hover:opacity-100 disabled:hidden"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="shrink-0 space-y-2 border-t border-border p-3">
              <Button
                variant="primary"
                className="w-full"
                icon={dryRun ? <Search size={14} /> : <Play size={13} />}
                onClick={handleRun}
                disabled={orderedSelected.length === 0 || running}
                loading={running}
              >
                {running ? c.installing : dryRun ? c.previewDryRun : c.installSelected}
              </Button>
              <p className="text-[11px] leading-relaxed text-muted">{dryRun ? c.dryRunNote : c.installNote}</p>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
