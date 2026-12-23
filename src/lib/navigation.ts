import {
  Activity,
  Command,
  Globe,
  Package,
  SlidersHorizontal,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { PageId } from "./types";

export interface NavItem {
  id: PageId;
  label: string;
  title: string;
  group: "POSTE" | "DÉPLOIEMENT" | "SYSTÈME";
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { id: "audit", label: "Audit", title: "Audit du poste", group: "POSTE", icon: Activity },
  { id: "shortcuts", label: "Raccourcis", title: "Raccourcis système", group: "POSTE", icon: Command },
  { id: "installer", label: "Installer", title: "Installer des applications", group: "DÉPLOIEMENT", icon: Package },
  { id: "browsers", label: "Navigateurs", title: "Navigateurs & policies", group: "DÉPLOIEMENT", icon: Globe },
  { id: "users", label: "Comptes & licences", title: "Comptes & licences", group: "SYSTÈME", icon: Users },
  { id: "tweaks", label: "Tweaks & debloat", title: "Tweaks & debloat", group: "SYSTÈME", icon: SlidersHorizontal },
];

export const NAV_GROUPS: Array<NavItem["group"]> = ["POSTE", "DÉPLOIEMENT", "SYSTÈME"];

export function pageTitle(id: PageId): string {
  return NAV_ITEMS.find((item) => item.id === id)?.title ?? "WinOps";
}
