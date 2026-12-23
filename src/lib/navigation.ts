import {
  Activity,
  Command,
  Globe,
  Package,
  SlidersHorizontal,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Language } from "./i18n";
import type { PageId } from "./types";

export interface LocalizedText {
  en: string;
  fr: string;
}

export interface NavItem {
  id: PageId;
  label: LocalizedText;
  title: LocalizedText;
  group: "workstation" | "deployment" | "system";
  icon: LucideIcon;
}

export const NAV_GROUPS: Array<{ id: NavItem["group"]; label: LocalizedText }> = [
  { id: "workstation", label: { en: "WORKSTATION", fr: "POSTE" } },
  { id: "deployment", label: { en: "DEPLOYMENT", fr: "DÉPLOIEMENT" } },
  { id: "system", label: { en: "SYSTEM", fr: "SYSTÈME" } },
];

export const NAV_ITEMS: NavItem[] = [
  {
    id: "audit",
    label: { en: "Audit", fr: "Audit" },
    title: { en: "System audit", fr: "Audit du poste" },
    group: "workstation",
    icon: Activity,
  },
  {
    id: "shortcuts",
    label: { en: "Shortcuts", fr: "Raccourcis" },
    title: { en: "System shortcuts", fr: "Raccourcis système" },
    group: "workstation",
    icon: Command,
  },
  {
    id: "installer",
    label: { en: "Installer", fr: "Installer" },
    title: { en: "Install applications", fr: "Installer des applications" },
    group: "deployment",
    icon: Package,
  },
  {
    id: "browsers",
    label: { en: "Browsers", fr: "Navigateurs" },
    title: { en: "Browsers & policies", fr: "Navigateurs & policies" },
    group: "deployment",
    icon: Globe,
  },
  {
    id: "users",
    label: { en: "Users & licenses", fr: "Comptes & licences" },
    title: { en: "Users & licenses", fr: "Comptes & licences" },
    group: "system",
    icon: Users,
  },
  {
    id: "tweaks",
    label: { en: "Tweaks & debloat", fr: "Tweaks & debloat" },
    title: { en: "Tweaks & debloat", fr: "Tweaks & debloat" },
    group: "system",
    icon: SlidersHorizontal,
  },
];

export function pageTitle(id: PageId, language: Language): string {
  const item = NAV_ITEMS.find((entry) => entry.id === id);
  return item ? item.title[language] : "WinOps";
}
