import type { RegistryChange } from "./types";

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  try {
    return JSON.stringify(error);
  } catch {
    return "Erreur inconnue";
  }
}

const BYTE_UNITS = ["o", "Ko", "Mo", "Go", "To", "Po"];

export function formatBytes(bytes: number | null | undefined, forceDecimals?: number): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes <= 0) {
    return bytes === 0 ? "0 o" : "—";
  }
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < BYTE_UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  let decimals = forceDecimals;
  if (decimals === undefined) {
    if (unit === 0) decimals = 0;
    else if (value >= 100) decimals = 0;
    else if (value >= 10) decimals = 1;
    else decimals = 2;
  }
  const formatted = new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(value);
  return `${formatted} ${BYTE_UNITS[unit]}`;
}

export function formatPercent(value: number, decimals = 0): string {
  return `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: decimals }).format(value)} %`;
}

export function formatUptime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 60) return "< 1 min";
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const parts: string[] = [];
  if (days > 0) parts.push(`${days} j`);
  if (hours > 0) parts.push(`${hours} h`);
  if (minutes > 0 && days === 0) parts.push(`${minutes} min`);
  else if (minutes > 0 && days > 0 && hours === 0) parts.push(`${minutes} min`);
  return parts.join(" ") || "< 1 min";
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatShortDate(value: string | null | undefined): string {
  if (!value) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  const date = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

export function formatLogTime(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function formatGhz(mhz: number, digits = 2): string {
  if (!Number.isFinite(mhz) || mhz <= 0) return "—";
  return `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: digits }).format(mhz / 1000)} GHz`;
}

export function formatMhz(mhz: number): string {
  if (!Number.isFinite(mhz) || mhz <= 0) return "—";
  return `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(mhz)} MT/s`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("fr-FR").format(value);
}

export function phoneKey(partialKey: string): string {
  return partialKey ? `•••••-${partialKey}` : "Indisponible";
}

export function maskProfileName(name: string): string {
  const safe = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return safe || "selection";
}

export function registryCommand(change: RegistryChange): string {
  return `reg.exe add "${change.hive}\\${change.key}" /v "${change.name}" /t ${change.type} /d "${change.value.replace(/"/g, '\\"')}" /f`;
}

export function wingetInstallCommand(id: string): string {
  return `winget install --id ${id} --exact --silent --accept-package-agreements --accept-source-agreements --disable-interactivity`;
}

export function debloatCommands(families: string[]): string[] {
  const commands: string[] = [];
  for (const family of families) {
    const name = family.split("_")[0] ?? family;
    commands.push(
      `Get-AppxPackage -AllUsers -PackageFamilyName '${family}' | Remove-AppxPackage -AllUsers -ErrorAction Stop`,
    );
    commands.push(
      `Get-AppxProvisionedPackage -Online | Where-Object { $_.PackageName -like '${name}_*' } | Remove-AppxProvisionedPackage -Online -ErrorAction Stop`,
    );
  }
  return commands;
}

export function riskLabel(risk: string): string {
  switch (risk) {
    case "safe":
      return "Safe";
    case "moderate":
      return "Modéré";
    case "destructive":
      return "Destructif";
    default:
      return risk;
  }
}

export function initials(name: string): string {
  const clean = name.trim();
  if (!clean) return "?";
  const parts = clean.split(/[\s._-]+/).filter(Boolean);
  if (parts.length === 0) return clean.slice(0, 2).toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function truncateMiddle(value: string, max = 28): string {
  if (value.length <= max) return value;
  const side = Math.floor((max - 1) / 2);
  return `${value.slice(0, side)}…${value.slice(-side)}`;
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count > 1 ? plural : singular}`;
}
