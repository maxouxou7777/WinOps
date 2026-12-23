import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  HardDrive,
  KeyRound,
  MemoryStick,
  Monitor,
  RefreshCw,
  Server,
  ShieldCheck,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { PageHeader } from "../components/PageHeader";
import { Badge, Button, EmptyState, Panel, PanelHeader, ProgressBar, Skeleton } from "../components/ui";
import {
  formatBytes,
  formatGhz,
  formatMhz,
  formatPercent,
  formatShortDate,
  formatUptime,
  phoneKey,
} from "../lib/format";
import type { DiskInfo } from "../lib/types";
import { useApp } from "../state/app-context";

function SummaryCell({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="min-w-0 px-3.5 py-3">
      <div className="text-[10px] font-medium uppercase tracking-[0.1em] text-faint">{label}</div>
      <div className="mt-1.5 truncate text-[14px] font-semibold leading-5 text-text">{value}</div>
      {hint && <div className="mt-0.5 truncate text-[11px] leading-4 text-muted">{hint}</div>}
    </div>
  );
}

function HardwareRow({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 px-3.5 py-3">
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm border border-border bg-inset text-muted">
        <Icon size={14} strokeWidth={1.75} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[10px] font-medium uppercase tracking-[0.1em] text-faint">{label}</div>
        <div className="mt-0.5 text-[13px] leading-5 text-text">{children}</div>
      </div>
    </div>
  );
}

function KeyValueRow({ label, children, mono = false }: { label: string; children: ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 px-3.5 py-[7px]">
      <span className="shrink-0 text-xs text-muted">{label}</span>
      <span
        className={
          mono
            ? "min-w-0 break-words text-right font-mono text-[11.5px] leading-[18px] text-text"
            : "min-w-0 break-words text-right text-xs leading-[18px] text-text"
        }
      >
        {children}
      </span>
    </div>
  );
}

function diskTone(freePercent: number): "accent" | "warning" | "danger" {
  if (freePercent < 10) return "danger";
  if (freePercent < 22) return "warning";
  return "accent";
}

function DiskRow({ disk }: { disk: DiskInfo }) {
  const freePercent = disk.sizeBytes > 0 ? (disk.freeBytes / disk.sizeBytes) * 100 : 0;
  const usedPercent = Math.max(0, Math.min(100, 100 - freePercent));
  return (
    <div className="grid grid-cols-[40px_minmax(0,1fr)_82px_82px_128px] items-center gap-2.5 border-t border-border/70 px-3.5 py-2 text-xs">
      <span className="font-mono text-[12px] text-text">{disk.deviceId}</span>
      <span className="truncate text-muted" title={disk.volumeName || "Sans nom"}>
        {disk.volumeName || "Sans nom"}
      </span>
      <span className="text-right font-mono text-[11.5px] text-text">{formatBytes(disk.freeBytes)}</span>
      <span className="text-right font-mono text-[11.5px] text-muted">{formatBytes(disk.sizeBytes)}</span>
      <div className="min-w-0">
        <ProgressBar value={usedPercent} tone={diskTone(freePercent)} />
        <div className="mt-1 flex justify-between font-mono text-[10px] leading-none text-faint">
          <span>{formatPercent(usedPercent)} utilisé</span>
          <span className="text-muted">{disk.fileSystem}</span>
        </div>
      </div>
    </div>
  );
}

function AuditSkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-5 divide-x divide-border rounded-md border border-border bg-surface">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="space-y-2 px-3.5 py-3.5">
            <Skeleton className="h-2.5 w-16" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-2.5 w-32" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-12 gap-4">
        <Panel className="col-span-7 p-4">
          <Skeleton className="mb-4 h-3 w-24" />
          <div className="space-y-5">
            <div className="flex gap-3">
              <Skeleton className="h-7 w-7" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-2.5 w-16" />
                <Skeleton className="h-3.5 w-2/3" />
                <Skeleton className="h-2.5 w-1/2" />
              </div>
            </div>
            <div className="flex gap-3">
              <Skeleton className="h-7 w-7" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-2.5 w-16" />
                <Skeleton className="h-3.5 w-1/2" />
              </div>
            </div>
            <div className="flex gap-3">
              <Skeleton className="h-7 w-7" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-2.5 w-20" />
                <Skeleton className="h-3.5 w-3/5" />
              </div>
            </div>
            <Skeleton className="h-24 w-full" />
          </div>
        </Panel>
        <Panel className="col-span-5 p-4">
          <Skeleton className="mb-4 h-3 w-32" />
          <div className="space-y-3">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className="flex justify-between gap-6">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-3 w-28" />
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}

function UpdateToneIcon({ tone }: { tone: string }) {
  if (tone === "ok") return <CheckCircle2 size={16} className="text-success" strokeWidth={1.9} />;
  if (tone === "warning") return <AlertTriangle size={16} className="text-warning" strokeWidth={1.9} />;
  return <XCircle size={16} className="text-danger" strokeWidth={1.9} />;
}

export function AuditPage() {
  const { audit, auditLoading, auditError, refreshAudit } = useApp();

  const refreshButton = (
    <Button
      variant="secondary"
      size="sm"
      icon={<RefreshCw size={13} className={auditLoading && audit ? "animate-spin" : undefined} />}
      onClick={() => void refreshAudit()}
      disabled={auditLoading}
    >
      Actualiser
    </Button>
  );

  const header = (
    <PageHeader
      title="Audit du poste"
      subtitle="Inventaire matériel, système et licences — lecture seule, aucune modification n'est appliquée."
      actions={refreshButton}
    />
  );

  if (!audit && auditLoading) {
    return (
      <div className="h-full overflow-y-auto px-6 py-5">
        {header}
        <AuditSkeleton />
      </div>
    );
  }

  if (!audit) {
    return (
      <div className="h-full overflow-y-auto px-6 py-5">
        {header}
        <Panel>
          <EmptyState
            icon={AlertTriangle}
            title="Audit indisponible"
            description={auditError ?? "Le backend n'a pas renvoyé de rapport."}
            action={
              <Button variant="primary" size="sm" icon={<RefreshCw size={13} />} onClick={() => void refreshAudit()}>
                Relancer l'audit
              </Button>
            }
          />
        </Panel>
      </div>
    );
  }

  const { hardware, system, licenses, disks } = audit;
  const totalDisk = disks.reduce((sum, disk) => sum + disk.sizeBytes, 0);
  const freeDisk = disks.reduce((sum, disk) => sum + disk.freeBytes, 0);
  const freeDiskPercent = totalDisk > 0 ? (freeDisk / totalDisk) * 100 : 0;
  const update = system.update;
  const win = licenses.windows;
  const office = licenses.office;

  const officeTone =
    office.status === "licensed" ? "success" : office.status === "unlicensed" ? "danger" : "neutral";
  const officeIconTone =
    office.status === "licensed"
      ? "border-success/25 bg-success/[0.06] text-[#86EFAC]"
      : office.status === "unlicensed"
        ? "border-danger/25 bg-danger/[0.06] text-[#FCA5A5]"
        : "border-border bg-inset text-muted";

  return (
    <div className="h-full overflow-y-auto px-6 py-5">
      {header}

      {auditError && (
        <div className="mb-4 flex items-start gap-2 rounded border border-warning/25 bg-warning/[0.06] px-3 py-2 text-xs text-[#FCD34D]">
          <AlertTriangle size={14} className="mt-[2px] shrink-0" strokeWidth={1.75} />
          <span>Dernier rafraîchissement en échec : {auditError}. Les données affichées sont celles de l'audit précédent.</span>
        </div>
      )}

      <div className="grid grid-cols-5 divide-x divide-border rounded-md border border-border bg-surface">
        <SummaryCell
          label="Poste"
          value={system.hostname}
          hint={`${system.windowsProductName} · build ${system.buildNumber}`}
        />
        <SummaryCell
          label="Processeur"
          value={`${hardware.cpu.cores} cœurs · ${hardware.cpu.threads} threads`}
          hint={hardware.cpu.name}
        />
        <SummaryCell
          label="Mémoire"
          value={formatBytes(hardware.ram.totalBytes)}
          hint={`${formatMhz(hardware.ram.speedMhz)}${hardware.ram.memoryType ? ` ${hardware.ram.memoryType}` : ""} · ${hardware.ram.moduleCount} module(s)`}
        />
        <SummaryCell
          label="Stockage"
          value={`${formatBytes(freeDisk)} libres`}
          hint={`sur ${formatBytes(totalDisk)} · ${formatPercent(freeDiskPercent)} libre`}
        />
        <SummaryCell
          label="Licence Windows"
          value={<span className={win.isActive ? "text-[#4ADE80]" : "text-[#F87171]"}>{win.status}</span>}
          hint={`${win.channel} · clé ${phoneKey(win.partialKey)}`}
        />
      </div>

      <div className="mt-4 grid grid-cols-12 gap-4">
        <Panel className="col-span-7 min-w-0">
          <PanelHeader
            icon={Cpu}
            title="Matériel"
            meta={[system.manufacturer, system.model].filter(Boolean).join(" ")}
          />
          <div className="divide-y divide-border">
            <HardwareRow icon={Cpu} label="Processeur">
              <div className="font-medium">{hardware.cpu.name || "Processeur non détecté"}</div>
              <div className="mt-0.5 text-xs text-muted">
                {hardware.cpu.cores} cœurs · {hardware.cpu.threads} threads · {formatGhz(hardware.cpu.maxClockMhz)} max
                {hardware.cpu.manufacturer ? ` · ${hardware.cpu.manufacturer}` : ""}
              </div>
            </HardwareRow>

            <HardwareRow icon={MemoryStick} label="Mémoire">
              <div className="font-medium">
                {formatBytes(hardware.ram.totalBytes)}
                <span className="font-normal text-muted">
                  {" "}
                  · {formatMhz(hardware.ram.speedMhz)}
                  {hardware.ram.memoryType ? ` · ${hardware.ram.memoryType}` : ""} · {hardware.ram.moduleCount} module(s)
                </span>
              </div>
              {hardware.ram.modules.length > 0 && (
                <div className="mt-1 space-y-0.5">
                  {hardware.ram.modules.map((module, index) => (
                    <div key={index} className="selectable truncate font-mono text-[11px] leading-[17px] text-faint">
                      {formatBytes(module.capacityBytes)} · {module.manufacturer || "fabricant inconnu"} ·{" "}
                      {module.partNumber || "référence inconnue"}
                      {module.speedMhz ? ` · ${module.speedMhz} MT/s` : ""}
                    </div>
                  ))}
                </div>
              )}
            </HardwareRow>

            <HardwareRow icon={Monitor} label={`Carte${hardware.gpus.length > 1 ? "s" : ""} graphique${hardware.gpus.length > 1 ? "s" : ""}`}>
              {hardware.gpus.length === 0 ? (
                <div className="text-muted">Aucune carte graphique détectée.</div>
              ) : (
                <div className="space-y-2">
                  {hardware.gpus.map((gpu, index) => (
                    <div key={`${gpu.name}-${index}`}>
                      <div className="font-medium">{gpu.name}</div>
                      <div className="mt-0.5 text-xs text-muted">
                        Driver <span className="font-mono text-[11px] text-text">{gpu.driverVersion || "—"}</span>
                        {gpu.driverDate ? ` · ${formatShortDate(gpu.driverDate)}` : ""}
                        {gpu.vramBytes > 0 ? ` · ${formatBytes(gpu.vramBytes)} VRAM` : ""}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </HardwareRow>
          </div>

          <div className="border-t border-border">
            <div className="flex items-center gap-2 px-3.5 pb-2 pt-3">
              <HardDrive size={13} className="text-muted" strokeWidth={1.75} />
              <span className="text-[10px] font-medium uppercase tracking-[0.1em] text-faint">
                Disques · {disks.length}
              </span>
            </div>
            <div className="grid grid-cols-[40px_minmax(0,1fr)_82px_82px_128px] gap-2.5 px-3.5 pb-2 text-[10px] font-medium uppercase tracking-[0.08em] text-faint">
              <span>Lect.</span>
              <span>Volume</span>
              <span className="text-right">Libre</span>
              <span className="text-right">Total</span>
              <span>Occupation</span>
            </div>
            {disks.length === 0 ? (
              <div className="border-t border-border/70 px-3.5 py-3 text-xs text-muted">Aucun disque logique détecté.</div>
            ) : (
              disks.map((disk) => <DiskRow key={disk.deviceId} disk={disk} />)
            )}
          </div>
        </Panel>

        <Panel className="col-span-5 min-w-0">
          <PanelHeader icon={Server} title="Système & mise à jour" />
          <div className="divide-y divide-border/70 py-1">
            <KeyValueRow label="Édition">{system.windowsProductName}</KeyValueRow>
            <KeyValueRow label="Version">{system.windowsVersion}</KeyValueRow>
            <KeyValueRow label="Build" mono>
              {system.buildNumber}
            </KeyValueRow>
            <KeyValueRow label="Architecture">{system.architecture}</KeyValueRow>
            <KeyValueRow label="Hôte" mono>
              {system.hostname}
            </KeyValueRow>
            <KeyValueRow label="Démarré depuis">
              <span className="font-mono text-[11.5px]">{formatUptime(system.uptimeSeconds)}</span>
            </KeyValueRow>
            <KeyValueRow label="Installé le">{formatShortDate(system.installDate)}</KeyValueRow>
            <KeyValueRow label="Modèle">
              {[system.manufacturer, system.model].filter(Boolean).join(" ") || "—"}
            </KeyValueRow>
          </div>

          <div className="border-t border-border px-3.5 py-3">
            <div className="flex items-start gap-2.5">
              <div className="mt-[1px] shrink-0">
                <UpdateToneIcon tone={update.tone} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-medium uppercase tracking-[0.1em] text-faint">Windows Update</span>
                  {update.pendingReboot && (
                    <Badge tone="warning" dot>
                      Redémarrage requis
                    </Badge>
                  )}
                </div>
                <div className="mt-1 text-[13px] font-medium leading-5 text-text">{update.status}</div>
                <div className="mt-1 text-xs leading-relaxed text-muted">
                  Service <span className="font-mono text-[11px] text-text">{update.serviceState}</span> · démarrage{" "}
                  <span className="font-mono text-[11px] text-text">{update.startType}</span>
                </div>
                <div className="mt-1 text-xs leading-relaxed text-muted">
                  Dernier correctif :{" "}
                  {update.lastHotfixId ? (
                    <>
                      <span className="font-mono text-[11px] text-text">{update.lastHotfixId}</span>
                      {update.lastHotfixDate ? ` · ${formatShortDate(update.lastHotfixDate)}` : ""}
                    </>
                  ) : (
                    "aucun correctif détecté"
                  )}
                </div>
              </div>
            </div>
          </div>
        </Panel>
      </div>

      <Panel className="mt-4">
        <PanelHeader icon={ShieldCheck} title="Licences" meta="SoftwareLicensingProduct · Office Click-to-Run" />
        <div className="grid grid-cols-2 divide-x divide-border">
          <div className="min-w-0 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-sm border border-border bg-inset text-muted">
                  <KeyRound size={14} strokeWidth={1.75} />
                </div>
                <div>
                  <div className="text-[13px] font-medium text-text">Windows</div>
                  <div className="text-[11px] text-muted">{system.windowsProductName}</div>
                </div>
              </div>
              <Badge tone={win.isActive ? "success" : "danger"} dot>
                {win.status}
              </Badge>
            </div>

            <div className="mt-3 divide-y divide-border/70 rounded border border-border bg-inset/50">
              <KeyValueRow label="Canal">{win.channel}</KeyValueRow>
              <KeyValueRow label="Clé partielle" mono>
                {phoneKey(win.partialKey)}
              </KeyValueRow>
              <KeyValueRow label="Statut SPP" mono>
                LicenseStatus = {win.statusCode}
              </KeyValueRow>
            </div>
            <div className="mt-2.5 break-words font-mono text-[11px] leading-[17px] text-faint">
              {win.productName || "Aucun produit Windows localisé dans SoftwareLicensingProduct."}
            </div>
          </div>

          <div className="min-w-0 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-sm border ${officeIconTone}`}>
                  <ShieldCheck size={14} strokeWidth={1.75} />
                </div>
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-text">Microsoft Office</div>
                  <div className="truncate text-[11px] text-muted">{office.summary}</div>
                </div>
              </div>
              <Badge tone={officeTone}>{office.status === "licensed" ? "Actif" : office.installed ? "À vérifier" : "Absent"}</Badge>
            </div>

            {office.installed || office.licenses.length > 0 ? (
              <>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {office.productNames.length > 0 ? (
                    office.productNames.map((name) => (
                      <span
                        key={name}
                        className="rounded-sm border border-border bg-inset px-1.5 py-0.5 font-mono text-[11px] leading-4 text-text"
                      >
                        {name}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-muted">Produit Click-to-Run non renseigné</span>
                  )}
                  {office.version && (
                    <span className="rounded-sm border border-border bg-inset px-1.5 py-0.5 font-mono text-[11px] leading-4 text-muted">
                      {office.version}
                      {office.platform ? ` · ${office.platform}` : ""}
                    </span>
                  )}
                </div>

                {office.licenses.length > 0 ? (
                  <div className="mt-3 space-y-2">
                    {office.licenses.map((entry, index) => (
                      <div key={index} className="rounded border border-border bg-inset/50 px-2.5 py-2">
                        <div className="flex items-start justify-between gap-2">
                          <span className="min-w-0 break-words text-xs leading-[18px] text-text">{entry.name}</span>
                          <Badge tone={entry.status === "Activé" ? "success" : "neutral"}>{entry.status}</Badge>
                        </div>
                        <div className="mt-1 font-mono text-[10.5px] leading-[16px] text-muted">
                          {entry.channel} · clé {phoneKey(entry.partialKey)}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 text-xs leading-relaxed text-muted">
                    Aucune entrée Office avec clé partielle dans SPP. Une licence Microsoft 365 est généralement liée à un
                    compte et n'apparaît pas dans cette requête.
                  </p>
                )}
              </>
            ) : (
              <p className="mt-3 text-xs leading-relaxed text-muted">
                Aucune installation Office Click-to-Run ou licence Office locale détectée sur ce poste.
              </p>
            )}
          </div>
        </div>
      </Panel>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-faint">
        <span>Dernier audit : {new Date(audit.generatedAt).toLocaleString("fr-FR")}</span>
        <span className="font-mono">Lecture seule · aucune donnée envoyée</span>
      </div>
    </div>
  );
}
