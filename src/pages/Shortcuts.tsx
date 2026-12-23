import {
  Activity,
  CalendarClock,
  ExternalLink,
  FileJson,
  Gauge,
  HardDrive,
  ListChecks,
  Move,
  Network,
  Power,
  RefreshCw,
  Settings2,
  UserCog,
  Users,
  Volume2,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "../components/PageHeader";
import { Badge, Button, Panel, Skeleton, Spinner } from "../components/ui";
import { api } from "../lib/api";
import { errorMessage, registryCommand } from "../lib/format";
import type { Language } from "../lib/i18n";
import type { DragState, RegistryChange } from "../lib/types";
import { useApp } from "../state/app-context";

interface ShortcutDef {
  id: string;
  label: Record<Language, string>;
  description: Record<Language, string>;
  target: string;
  icon: LucideIcon;
  note?: Record<Language, string>;
}

const SHORTCUT_GROUPS: Array<{ title: Record<Language, string>; items: ShortcutDef[] }> = [
  {
    title: { en: "Display & power", fr: "Affichage & alimentation" },
    items: [
      {
        id: "performance",
        label: { en: "Visual performance", fr: "Performances visuelles" },
        description: {
          en: "Visual effects, animations, shadows and window content display.",
          fr: "Effets visuels, animations, ombres et affichage du contenu des fenêtres.",
        },
        target: "SystemPropertiesPerformance.exe",
        icon: Gauge,
        note: {
          en: "Uncheck “Show window contents while dragging” or use the DragFullWindows toggle above.",
          fr: "Décochez « Afficher le contenu des fenêtres pendant le déplacement » ou utilisez le toggle DragFullWindows ci-dessus.",
        },
      },
      {
        id: "power",
        label: { en: "Power options", fr: "Options d'alimentation" },
        description: {
          en: "Power modes, sleep timeouts and screen turn-off.",
          fr: "Modes d'alimentation, délais de veille et extinction de l'écran.",
        },
        target: "powercfg.cpl",
        icon: Power,
      },
    ],
  },
  {
    title: { en: "Hardware & network", fr: "Matériel & réseau" },
    items: [
      {
        id: "network",
        label: { en: "Network connections", fr: "Connexions réseau" },
        description: {
          en: "Adapters, IP addresses, DNS, gateway and link status.",
          fr: "Adaptateurs, adresses IP, DNS, passerelle et état des liaisons.",
        },
        target: "ncpa.cpl",
        icon: Network,
      },
      {
        id: "sound",
        label: { en: "Sound", fr: "Son" },
        description: {
          en: "Playback and recording devices, levels and system sounds.",
          fr: "Périphériques de lecture et d'enregistrement, niveaux et sons système.",
        },
        target: "mmsys.cpl",
        icon: Volume2,
      },
      {
        id: "diskmgmt",
        label: { en: "Disk Management", fr: "Gestion des disques" },
        description: {
          en: "Partitioning, drive letters, volumes and unallocated space.",
          fr: "Partitionnement, lettres de lecteur, volumes et espaces non alloués.",
        },
        target: "diskmgmt.msc",
        icon: HardDrive,
      },
    ],
  },
  {
    title: { en: "System & accounts", fr: "Système & comptes" },
    items: [
      {
        id: "appwiz",
        label: { en: "Programs and Features", fr: "Programmes et fonctionnalités" },
        description: {
          en: "Uninstall, modify or repair installed programs.",
          fr: "Désinstaller, modifier ou réparer les programmes installés.",
        },
        target: "appwiz.cpl",
        icon: ListChecks,
      },
      {
        id: "services",
        label: { en: "Services", fr: "Services" },
        description: {
          en: "Status, startup type and dependencies of Windows services.",
          fr: "État, mode de démarrage et dépendances des services Windows.",
        },
        target: "services.msc",
        icon: Settings2,
      },
      {
        id: "taskmgr",
        label: { en: "Task Manager", fr: "Gestionnaire des tâches" },
        description: {
          en: "Processes, performance, startup apps and sessions.",
          fr: "Processus, performances, applications au démarrage et sessions.",
        },
        target: "taskmgr.exe",
        icon: Activity,
      },
      {
        id: "lusrmgr",
        label: { en: "Local Users and Groups", fr: "Utilisateurs et groupes locaux" },
        description: {
          en: "Local accounts, groups and Administrators group membership.",
          fr: "Comptes locaux, groupes et appartenance au groupe Administrateurs.",
        },
        target: "lusrmgr.msc",
        icon: Users,
      },
      {
        id: "netplwiz",
        label: { en: "User Accounts (netplwiz)", fr: "Comptes d'utilisateurs (netplwiz)" },
        description: {
          en: "Passwords, sign-in options and automatic logon.",
          fr: "Mots de passe, options de connexion et ouverture de session automatique.",
        },
        target: "netplwiz.exe",
        icon: UserCog,
      },
      {
        id: "taskschd",
        label: { en: "Task Scheduler", fr: "Planificateur de tâches" },
        description: {
          en: "Scheduled tasks, triggers, actions and run history.",
          fr: "Tâches planifiées, déclencheurs, actions et historique d'exécution.",
        },
        target: "taskschd.msc",
        icon: CalendarClock,
      },
      {
        id: "regedit",
        label: { en: "Registry Editor", fr: "Éditeur de registre" },
        description: {
          en: "HKCU / HKLM keys and values — handle with care.",
          fr: "Clés et valeurs HKCU / HKLM — à manipuler avec précaution.",
        },
        target: "regedit.exe",
        icon: FileJson,
      },
    ],
  },
];

const COPY = {
  en: {
    title: "System shortcuts",
    subtitle:
      "Opens advanced Windows applets directly. Only the DragFullWindows setting modifies the system, via dry-run, confirmation and rollback.",
    retry: "Retry",
    dragReadError: (error: string) => `Unable to read DragFullWindows: ${error}`,
    dragTitle: "Window contents while dragging",
    enabled: "Enabled",
    disabled: "Disabled",
    dragIntro: "Controls",
    dragDescription:
      ": displays full window contents while dragging instead of a simple outline. Disabling reduces visual artifacts on modest machines or in remote sessions.",
    reload: "Reload",
    applyHint: "Apply = 1",
    revertHint: "Revert = 0",
    applyButton: "Apply (1)",
    revertButton: "Revert (0)",
    previewErrorTitle: "Preview failed",
    actionErrorTitle: "Action failed",
    launchErrorTitle: "Launch failed",
    confirmEnableTitle: "Enable window contents while dragging",
    confirmDisableTitle: "Disable window contents while dragging",
    applyWord: "Apply",
    revertWord: "Revert",
    confirmDescription: (targetValue: string, mode: string) =>
      `DragFullWindows will be set to "${targetValue}" (${mode}). The original state is saved to rollback-log.json before writing.`,
    footerIntro: "Applets are launched via",
    footerRest:
      "in the current user's context. Actions performed in these Windows tools are not tracked by WinOps.",
  },
  fr: {
    title: "Raccourcis système",
    subtitle:
      "Ouvre directement les applets Windows avancées. Seul le réglage DragFullWindows modifie le système, via Dry-Run, confirmation et rollback.",
    retry: "Réessayer",
    dragReadError: (error: string) => `Impossible de lire DragFullWindows : ${error}`,
    dragTitle: "Contenu des fenêtres pendant le déplacement",
    enabled: "Activé",
    disabled: "Désactivé",
    dragIntro: "Contrôle",
    dragDescription:
      " : affiche le contenu complet des fenêtres lorsqu'elles sont déplacées, au lieu d'un simple contour. Désactiver réduit les artefacts visuels sur les machines modestes ou en session distante.",
    reload: "Recharger",
    applyHint: "Apply = 1",
    revertHint: "Revert = 0",
    applyButton: "Appliquer (1)",
    revertButton: "Revenir (0)",
    previewErrorTitle: "Aperçu impossible",
    actionErrorTitle: "Action impossible",
    launchErrorTitle: "Lancement impossible",
    confirmEnableTitle: "Activer le contenu des fenêtres pendant le déplacement",
    confirmDisableTitle: "Désactiver le contenu des fenêtres pendant le déplacement",
    applyWord: "Apply",
    revertWord: "Revert",
    confirmDescription: (targetValue: string, mode: string) =>
      `DragFullWindows sera défini à « ${targetValue} » (${mode}). L'état d'origine est sauvegardé dans rollback-log.json avant l'écriture.`,
    footerIntro: "Les applets sont lancées via",
    footerRest:
      "dans le contexte de l'utilisateur courant. Les actions réalisées dans ces outils Windows ne sont pas suivies par WinOps.",
  },
};

const DRAG_KEY = "Control Panel\\Desktop";

export function ShortcutsPage() {
  const { language, dryRun, confirm, showResult, pushToast, refreshRollback } = useApp();
  const c = COPY[language];
  const [drag, setDrag] = useState<DragState | null>(null);
  const [dragLoading, setDragLoading] = useState(true);
  const [dragError, setDragError] = useState<string | null>(null);
  const [launching, setLaunching] = useState<string | null>(null);

  const loadDrag = useCallback(async () => {
    setDragLoading(true);
    setDragError(null);
    try {
      const state = await api.getDragFullWindows();
      setDrag(state);
    } catch (error) {
      setDragError(errorMessage(error));
    } finally {
      setDragLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDrag();
  }, [loadDrag]);

  const handleDrag = async (enabled: boolean) => {
    const targetValue = enabled ? "1" : "0";
    const change: RegistryChange = {
      hive: "HKCU",
      key: DRAG_KEY,
      name: "DragFullWindows",
      type: "REG_SZ",
      value: targetValue,
    };

    if (dryRun) {
      try {
        const preview = await api.setDragFullWindows(enabled, true, false);
        showResult(preview);
      } catch (error) {
        pushToast({ tone: "error", title: c.previewErrorTitle, message: errorMessage(error) });
      }
      return;
    }

    const mode = enabled ? c.applyWord : c.revertWord;
    confirm({
      title: enabled ? c.confirmEnableTitle : c.confirmDisableTitle,
      description: c.confirmDescription(targetValue, mode),
      commands: [registryCommand(change), "rundll32.exe user32.dll,UpdatePerUserSystemParameters"],
      confirmLabel: enabled ? c.applyButton : c.revertButton,
      allowRestorePoint: false,
      onConfirm: async ({ createRestorePoint }) => {
        try {
          const operation = await api.setDragFullWindows(enabled, false, createRestorePoint);
          if (operation.ok) {
            pushToast({ tone: "success", title: operation.title, message: operation.message });
            await loadDrag();
            await refreshRollback();
          } else {
            showResult(operation);
          }
        } catch (error) {
          pushToast({ tone: "error", title: c.actionErrorTitle, message: errorMessage(error) });
        }
      },
    });
  };

  const handleLaunch = async (shortcut: ShortcutDef) => {
    setLaunching(shortcut.id);
    try {
      const operation = await api.launchShortcut(shortcut.id);
      if (!operation.ok) {
        pushToast({ tone: "error", title: operation.title, message: operation.message });
      } else if (api.mode === "demo") {
        pushToast({ tone: "info", title: operation.title, message: operation.message });
      }
    } catch (error) {
      pushToast({ tone: "error", title: c.launchErrorTitle, message: errorMessage(error) });
    } finally {
      setLaunching(null);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-6 py-5">
      <PageHeader title={c.title} subtitle={c.subtitle} />

      <Panel className="mb-5">
        {dragLoading && !drag ? (
          <div className="flex items-center justify-between gap-4 p-4">
            <div className="flex flex-1 items-start gap-3">
              <Skeleton className="h-9 w-9" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-80" />
                <Skeleton className="h-3 w-2/3" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
            <Skeleton className="h-8 w-32" />
          </div>
        ) : dragError && !drag ? (
          <div className="flex items-center justify-between gap-4 p-4">
            <div className="text-xs text-[#FCA5A5]">{c.dragReadError(dragError)}</div>
            <Button size="sm" variant="secondary" icon={<RefreshCw size={13} />} onClick={() => void loadDrag()}>
              {c.retry}
            </Button>
          </div>
        ) : drag ? (
          <div className="flex flex-col gap-4 p-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-border bg-inset text-muted">
                <Move size={16} strokeWidth={1.75} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[13.5px] font-medium text-text">{c.dragTitle}</h2>
                  <Badge tone={drag.enabled ? "success" : "neutral"} dot>
                    {drag.enabled ? c.enabled : c.disabled}
                  </Badge>
                </div>
                <p className="mt-1 max-w-[720px] text-xs leading-relaxed text-muted">
                  {c.dragIntro} <span className="font-mono text-[11px] text-text">DragFullWindows</span>
                  {c.dragDescription}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="rounded-sm border border-border bg-inset px-1.5 py-0.5 font-mono text-[11px] leading-4 text-muted">
                    HKCU\Control Panel\Desktop
                  </span>
                  <span className="font-mono text-[11px] text-faint">
                    DragFullWindows ={" "}
                    <span className={drag.enabled ? "text-[#4ADE80]" : "text-muted"}>"{drag.value}"</span>
                  </span>
                  {dragError && (
                    <button
                      type="button"
                      onClick={() => void loadDrag()}
                      className="inline-flex items-center gap-1 text-[11px] text-warning hover:underline"
                    >
                      <RefreshCw size={11} /> {c.reload}
                    </button>
                  )}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-3 xl:pl-5">
              <div className="hidden text-right lg:block">
                <div className="text-[10px] uppercase tracking-[0.08em] text-faint">{c.applyHint}</div>
                <div className="mt-0.5 text-[10px] uppercase tracking-[0.08em] text-faint">{c.revertHint}</div>
              </div>
              <Button
                variant={drag.enabled ? "secondary" : "primary"}
                size="md"
                icon={<Move size={13} />}
                onClick={() => void handleDrag(!drag.enabled)}
              >
                {drag.enabled ? c.revertButton : c.applyButton}
              </Button>
            </div>
          </div>
        ) : null}
      </Panel>

      <div className="space-y-5">
        {SHORTCUT_GROUPS.map((group) => (
          <div key={group.title.en}>
            <h2 className="mb-2 text-[10.5px] font-medium uppercase tracking-[0.12em] text-faint">
              {group.title[language]}
            </h2>
            <div className="grid grid-cols-2 gap-2">
              {group.items.map((shortcut) => {
                const Icon = shortcut.icon;
                const busy = launching === shortcut.id;
                return (
                  <button
                    key={shortcut.id}
                    type="button"
                    onClick={() => void handleLaunch(shortcut)}
                    disabled={busy}
                    className="group flex w-full items-start gap-3 rounded-md border border-border bg-surface px-3 py-2.5 text-left transition-colors hover:border-border-strong hover:bg-raised focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent disabled:opacity-60"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm border border-border bg-inset text-muted transition-colors group-hover:text-text">
                      {busy ? <Spinner size={14} /> : <Icon size={14} strokeWidth={1.75} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-medium leading-5 text-text">
                        {shortcut.label[language]}
                      </span>
                      <span className="mt-0.5 block text-xs leading-[17px] text-muted">
                        {shortcut.description[language]}
                      </span>
                      {shortcut.note && (
                        <span className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-[16px] text-[#A5B4C8]">
                          <span className="mt-[6px] h-1 w-1 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                          <span>{shortcut.note[language]}</span>
                        </span>
                      )}
                      <span className="mt-1.5 block truncate font-mono text-[11px] leading-4 text-faint">
                        {shortcut.target}
                      </span>
                    </span>
                    <ExternalLink
                      size={13}
                      strokeWidth={1.75}
                      className="mt-0.5 shrink-0 text-faint transition-colors group-hover:text-accent"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <p className="mt-5 text-[11px] leading-relaxed text-faint">
        {c.footerIntro} <span className="font-mono">cmd.exe /C start</span> {c.footerRest}
      </p>
    </div>
  );
}
