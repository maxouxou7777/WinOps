use crate::models::*;
use crate::platform;
use crate::registry::{self, RawReg};
use crate::AppState;
use serde::Deserialize;
use std::path::PathBuf;
use std::process::Command;
use tauri::State;

const DRAG_KEY: &str = "Control Panel\\Desktop";
const DRAG_NAME: &str = "DragFullWindows";

// ---------------------------------------------------------------------------
// Journal de rollback
// ---------------------------------------------------------------------------

pub fn rollback_log_path(state: &AppState) -> PathBuf {
    state.data_dir.join("rollback-log.json")
}

pub fn load_rollback_log(state: &AppState) -> RollbackLog {
    let path = rollback_log_path(state);
    match std::fs::read_to_string(&path) {
        Ok(raw) => serde_json::from_str::<RollbackLog>(&raw).unwrap_or_default(),
        Err(_) => RollbackLog::default(),
    }
}

pub fn save_rollback_log(state: &AppState, log: &RollbackLog) -> Result<(), String> {
    std::fs::create_dir_all(&state.data_dir)
        .map_err(|e| format!("Impossible de créer {} : {e}", state.data_dir.display()))?;
    let mut content = serde_json::to_string_pretty(log).map_err(|e| e.to_string())?;
    content.push('\n');
    std::fs::write(rollback_log_path(state), content.as_bytes())
        .map_err(|e| format!("Écriture de rollback-log.json impossible : {e}"))
}

#[tauri::command]
pub fn get_rollback_log(state: State<'_, AppState>) -> RollbackLog {
    load_rollback_log(&state)
}

#[tauri::command]
pub fn get_tweak_states(state: State<'_, AppState>) -> Vec<TweakState> {
    state
        .config
        .tweaks
        .tweaks
        .iter()
        .map(|tweak| {
            let applied = tweak
                .apply
                .iter()
                .all(|change| registry::matches_change(change).unwrap_or(false));
            TweakState {
                id: tweak.id.clone(),
                applied,
            }
        })
        .collect()
}

fn check_restore_point(
    create_restore_point: bool,
    description: &str,
) -> Result<Option<RestorePointOutcome>, RestorePointOutcome> {
    if !create_restore_point {
        return Ok(None);
    }
    let outcome = platform::create_restore_point(description);
    if outcome.created {
        Ok(Some(outcome))
    } else {
        Err(outcome)
    }
}

fn restore_point_failure(
    outcome: RestorePointOutcome,
    commands: Vec<String>,
    context: &str,
) -> OperationResult {
    let message = format!(
        "{context} a été annulé : le point de restauration demandé n'a pas pu être créé. {}",
        outcome.message
    );
    let mut result = OperationResult::failure("Point de restauration impossible", message);
    result.commands = commands;
    result.restore_point = Some(outcome);
    result
}

// ---------------------------------------------------------------------------
// DragFullWindows (raccourci direct)
// ---------------------------------------------------------------------------

fn drag_change(value: &str) -> RegistryChange {
    RegistryChange {
        hive: "HKCU".to_string(),
        key: DRAG_KEY.to_string(),
        name: DRAG_NAME.to_string(),
        reg_type: "REG_SZ".to_string(),
        value: value.to_string(),
    }
}

fn read_drag_raw() -> Result<Option<RawReg>, String> {
    registry::read_raw("HKCU", DRAG_KEY, DRAG_NAME)
}

pub fn current_drag_state() -> Result<DragState, String> {
    let raw = read_drag_raw()?;
    let value = match raw {
        Some(raw) => registry::decode_raw(raw.vtype, &raw.bytes),
        None => "1".to_string(),
    };
    let enabled = value != "0";
    Ok(DragState {
        enabled,
        value,
        key_path: format!("HKCU\\{DRAG_KEY}\\{DRAG_NAME}"),
    })
}

#[tauri::command]
pub fn get_drag_full_windows() -> Result<DragState, String> {
    current_drag_state()
}

#[tauri::command]
pub fn set_drag_full_windows(
    state: State<'_, AppState>,
    enabled: bool,
    dry_run: bool,
    create_restore_point: bool,
) -> Result<OperationResult, String> {
    let target = if enabled { "1" } else { "0" };
    let change = drag_change(target);
    let commands = vec![
        registry::format_change_command(&change),
        "rundll32.exe user32.dll,UpdatePerUserSystemParameters".to_string(),
    ];

    if dry_run {
        return Ok(OperationResult::dry_run(
            "Aperçu — DragFullWindows",
            format!(
                "DragFullWindows serait défini à « {target} » ({}). Aucune modification réelle en mode Dry-Run.",
                if enabled { "contenu affiché pendant le déplacement" } else { "déplacement en contour simple" }
            ),
            commands,
        ));
    }

    let original = read_drag_raw()?;
    let current_value = original
        .as_ref()
        .map(|raw| registry::decode_raw(raw.vtype, &raw.bytes))
        .unwrap_or_else(|| "1".to_string());
    if current_value == target {
        let mut result = OperationResult::success(
            "DragFullWindows inchangé",
            format!("DragFullWindows vaut déjà « {target} »."),
        );
        result.commands = commands;
        return Ok(result);
    }

    let rp = match check_restore_point(create_restore_point, "DragFullWindows") {
        Ok(rp) => rp,
        Err(outcome) => return Ok(restore_point_failure(outcome, commands, "Le changement DragFullWindows")),
    };

    let backup = registry::backup_from_original(&change, original.as_ref(), target);
    let entry = RollbackEntry {
        id: uuid::Uuid::new_v4().to_string(),
        timestamp: platform::now_iso(),
        kind: "shortcut".to_string(),
        target: "drag-full-windows".to_string(),
        label: "Contenu des fenêtres pendant le déplacement (DragFullWindows)".to_string(),
        risk: "safe".to_string(),
        reverted: false,
        reverted_at: None,
        reversible: true,
        changes: vec![backup],
        note: None,
    };

    let mut log = load_rollback_log(&state);
    let entry_id = entry.id.clone();
    log.entries.push(entry);
    save_rollback_log(&state, &log)?;

    let new_raw = registry::encode_change(&change)?;
    if let Err(err) = registry::write_raw("HKCU", DRAG_KEY, DRAG_NAME, Some(&new_raw)) {
        if let Some(entry) = log.entries.iter_mut().find(|e| e.id == entry_id) {
            entry.reverted = true;
            entry.reverted_at = Some(platform::now_iso());
            entry.note = Some(format!("Échec d'écriture : {err}"));
        }
        let _ = save_rollback_log(&state, &log);
        let mut result = OperationResult::failure("Échec DragFullWindows", err);
        result.commands = commands;
        result.restore_point = rp;
        return Ok(result);
    }

    let _ = platform::run_command({
        let mut cmd = Command::new("rundll32.exe");
        cmd.args(["user32.dll,UpdatePerUserSystemParameters"]);
        cmd
    });

    let mut result = OperationResult::success(
        "DragFullWindows mis à jour",
        format!(
            "Contenu des fenêtres pendant le déplacement : {} ({target}). L'état d'origine est sauvegardé.",
            if enabled { "activé" } else { "désactivé" }
        ),
    );
    result.commands = commands;
    result.restore_point = rp;
    result.data = Some(serde_json::json!({ "entryId": entry_id, "enabled": enabled }));
    Ok(result)
}

// ---------------------------------------------------------------------------
// Tweaks registre
// ---------------------------------------------------------------------------

fn tweak_needs_admin(tweak: &Tweak) -> bool {
    tweak.requires_admin
        || tweak.apply.iter().any(|change| registry::hive_requires_admin(&change.hive))
        || tweak.revert.iter().any(|change| registry::hive_requires_admin(&change.hive))
}

#[tauri::command]
pub fn apply_tweak(
    state: State<'_, AppState>,
    id: String,
    dry_run: bool,
    create_restore_point: bool,
) -> Result<OperationResult, String> {
    let tweak = match state.config.tweaks.tweaks.iter().find(|t| t.id == id) {
        Some(tweak) => tweak.clone(),
        None => return Ok(OperationResult::failure("Tweak inconnu", format!("Aucun tweak déclaré avec l'identifiant « {id} »."))),
    };

    let commands: Vec<String> = tweak.apply.iter().map(registry::format_change_command).collect();

    if dry_run {
        return Ok(OperationResult::dry_run(
            &format!("Aperçu — {}", tweak.label),
            format!(
                "{} valeur(s) de registre seraient écrites (risque {}). L'état d'origine serait sauvegardé dans rollback-log.json avant écriture.",
                tweak.apply.len(),
                tweak.risk
            ),
            commands,
        ));
    }

    if tweak_needs_admin(&tweak) && !platform::is_admin() {
        let mut result = OperationResult::failure(
            "Droits administrateur requis",
            format!("« {} » écrit dans HKLM. Relancez WinOps en administrateur.", tweak.label),
        );
        result.commands = commands;
        return Ok(result);
    }

    let already_applied = tweak
        .apply
        .iter()
        .all(|change| registry::matches_change(change).unwrap_or(false));
    if already_applied {
        let mut result = OperationResult::success(
            "Tweak déjà appliqué",
            format!("Les valeurs de « {} » sont déjà présentes dans le registre. Aucune écriture effectuée.", tweak.label),
        );
        result.commands = commands;
        return Ok(result);
    }

    let rp = match check_restore_point(create_restore_point, &tweak.label) {
        Ok(rp) => rp,
        Err(outcome) => return Ok(restore_point_failure(outcome, commands, "Le tweak")),
    };

    // 1) Capture de l'état d'origine AVANT toute écriture.
    let mut originals: Vec<Option<RawReg>> = Vec::with_capacity(tweak.apply.len());
    let mut applied_raw: Vec<RawReg> = Vec::with_capacity(tweak.apply.len());
    for change in &tweak.apply {
        originals.push(registry::read_raw(&change.hive, &change.key, &change.name)?);
        applied_raw.push(registry::encode_change(change)?);
    }
    let backups: Vec<RegistryBackup> = tweak
        .apply
        .iter()
        .enumerate()
        .map(|(index, change)| registry::backup_from_original(change, originals[index].as_ref(), &change.value))
        .collect();

    let entry = RollbackEntry {
        id: uuid::Uuid::new_v4().to_string(),
        timestamp: platform::now_iso(),
        kind: "tweak".to_string(),
        target: tweak.id.clone(),
        label: tweak.label.clone(),
        risk: tweak.risk.clone(),
        reverted: false,
        reverted_at: None,
        reversible: true,
        changes: backups,
        note: tweak.note.clone(),
    };
    let entry_id = entry.id.clone();

    // 2) Journal sauvegardé sur disque avant l'écriture des clés.
    let mut log = load_rollback_log(&state);
    log.entries.push(entry);
    save_rollback_log(&state, &log)?;

    // 3) Écriture séquentielle, avec restauration immédiate en cas d'échec.
    let mut failure: Option<(usize, String)> = None;
    for (index, change) in tweak.apply.iter().enumerate() {
        if let Err(err) = registry::write_raw(&change.hive, &change.key, &change.name, Some(&applied_raw[index])) {
            failure = Some((index, err));
            break;
        }
    }

    if let Some((failed_index, err)) = failure {
        for index in (0..failed_index).rev() {
            let change = &tweak.apply[index];
            let _ = registry::write_raw(&change.hive, &change.key, &change.name, originals[index].as_ref());
        }
        if let Some(entry) = log.entries.iter_mut().find(|e| e.id == entry_id) {
            entry.reverted = true;
            entry.reverted_at = Some(platform::now_iso());
            entry.note = Some(format!("Échec d'application : {err}. Valeurs précédentes restaurées."));
        }
        let _ = save_rollback_log(&state, &log);
        let mut result = OperationResult::failure(
            "Échec d'application du tweak",
            format!("« {} » n'a pas pu être appliqué : {err}. Les valeurs déjà modifiées ont été restaurées.", tweak.label),
        );
        result.commands = commands;
        result.restore_point = rp;
        return Ok(result);
    }

    let mut result = OperationResult::success(
        "Tweak appliqué",
        format!(
            "« {} » appliqué ({} valeur(s)). L'état d'origine est enregistré dans rollback-log.json.",
            tweak.label,
            tweak.apply.len()
        ),
    );
    result.commands = commands;
    result.restore_point = rp;
    result.data = Some(serde_json::json!({ "entryId": entry_id, "tweakId": tweak.id }));
    if let Some(note) = &tweak.note {
        result.details.push(note.clone());
    }
    Ok(result)
}

// ---------------------------------------------------------------------------
// Rollback
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn rollback(
    state: State<'_, AppState>,
    entry_id: Option<String>,
    dry_run: bool,
    create_restore_point: bool,
) -> Result<OperationResult, String> {
    let mut log = load_rollback_log(&state);

    let selected_indices: Vec<usize> = match &entry_id {
        Some(id) => match log.entries.iter().position(|entry| entry.id == *id) {
            Some(index) => vec![index],
            None => {
                return Ok(OperationResult::failure(
                    "Entrée introuvable",
                    "Cette entrée du journal de rollback n'existe plus.",
                ))
            }
        },
        None => (0..log.entries.len())
            .filter(|index| !log.entries[*index].reverted)
            .rev()
            .collect(),
    };

    let pending: Vec<usize> = selected_indices
        .iter()
        .copied()
        .filter(|index| !log.entries[*index].reverted)
        .collect();

    if pending.is_empty() {
        return Ok(OperationResult::success(
            "Rien à restaurer",
            "Toutes les modifications sélectionnées sont déjà restaurées.",
        ));
    }

    let mut commands: Vec<String> = Vec::new();
    let mut skipped: Vec<String> = Vec::new();
    let mut reversible_count = 0usize;
    let mut requires_admin = false;

    for index in &pending {
        let entry = &log.entries[*index];
        if !entry.reversible || entry.changes.is_empty() {
            skipped.push(format!("{} : non réversible automatiquement", entry.label));
            continue;
        }
        reversible_count += 1;
        for backup in &entry.changes {
            commands.push(registry::format_backup_restore_command(backup));
            if registry::hive_requires_admin(&backup.hive) {
                requires_admin = true;
            }
        }
    }

    if entry_id.is_some() && reversible_count == 0 {
        return Ok(OperationResult::failure(
            "Rollback impossible",
            "Cette modification (suppression Appx) n'est pas réversible automatiquement. Réinstallez l'application depuis le Microsoft Store, winget ou un package offline.",
        ));
    }

    if reversible_count == 0 {
        let mut result = OperationResult::success(
            "Rien à restaurer automatiquement",
            "Les modifications en attente (Appx) ne sont pas réversibles automatiquement.",
        );
        result.details = skipped;
        return Ok(result);
    }

    if dry_run {
        let mut result = OperationResult::dry_run(
            "Aperçu — rollback",
            format!(
                "{reversible_count} modification(s) seraient restaurées vers leur état d'origine ({} valeur(s) de registre). Aucune écriture réelle en Dry-Run.",
                commands.len()
            ),
            commands,
        );
        result.details = skipped;
        return Ok(result);
    }

    if requires_admin && !platform::is_admin() {
        let mut result = OperationResult::failure(
            "Droits administrateur requis",
            "La restauration touche des clés HKLM. Relancez WinOps en administrateur.",
        );
        result.commands = commands;
        return Ok(result);
    }

    let rp = match check_restore_point(create_restore_point, "Rollback de tweaks") {
        Ok(rp) => rp,
        Err(outcome) => return Ok(restore_point_failure(outcome, commands, "Le rollback")),
    };

    let mut restored_entries: Vec<String> = Vec::new();
    let mut failures: Vec<String> = Vec::new();
    let mut details: Vec<String> = skipped;

    for index in &pending {
        let entry = &log.entries[*index];
        if !entry.reversible || entry.changes.is_empty() {
            continue;
        }
        let mut entry_failed = false;
        for backup in &entry.changes {
            if let Err(err) = registry::restore_backup(backup) {
                entry_failed = true;
                failures.push(format!("{} — {} : {err}", entry.label, backup.name));
                details.push(format!("Échec {} : {err}", backup.name));
            }
        }
        if !entry_failed {
            let label = entry.label.clone();
            let id = entry.id.clone();
            if let Some(target) = log.entries.iter_mut().find(|e| e.id == id) {
                target.reverted = true;
                target.reverted_at = Some(platform::now_iso());
            }
            restored_entries.push(label);
        }
    }

    save_rollback_log(&state, &log)?;

    let ok = failures.is_empty();
    let mut result = if ok {
        OperationResult::success(
            "Rollback terminé",
            format!("{} modification(s) restaurée(s) vers leur état d'origine.", restored_entries.len()),
        )
    } else {
        let mut res = OperationResult::failure(
            "Rollback partiel",
            format!(
                "{} modification(s) restaurée(s), {} erreur(s). Consultez les détails.",
                restored_entries.len(),
                failures.len()
            ),
        );
        res.details = details;
        res
    };
    result.commands = commands;
    result.restore_point = rp;
    let mut data = serde_json::json!({ "restoredEntries": restored_entries, "failures": failures });
    if let Some(id) = &entry_id {
        data["entryId"] = serde_json::json!(id);
    }
    result.data = Some(data);
    Ok(result)
}

// ---------------------------------------------------------------------------
// Debloat Appx (allowlist)
// ---------------------------------------------------------------------------

#[derive(Deserialize, Debug, Default)]
#[serde(rename_all = "camelCase")]
struct DebloatRemoved {
    package_family: String,
    #[serde(default)]
    dry_run: bool,
}

#[derive(Deserialize, Debug, Default)]
#[serde(rename_all = "camelCase")]
struct DebloatOutput {
    #[serde(default)]
    ok: bool,
    #[serde(default)]
    dry_run: bool,
    #[serde(default)]
    removed: Vec<DebloatRemoved>,
    #[serde(default)]
    errors: Vec<String>,
}

fn debloat_commands(families: &[String]) -> Vec<String> {
    let mut commands = Vec::new();
    for family in families {
        let name = family.split('_').next().unwrap_or(family);
        commands.push(format!(
            "Get-AppxPackage -AllUsers -PackageFamilyName '{family}' | Remove-AppxPackage -AllUsers -ErrorAction Stop"
        ));
        commands.push(format!(
            "Get-AppxProvisionedPackage -Online | Where-Object {{ $_.PackageName -like '{name}_*' }} | Remove-AppxProvisionedPackage -Online -ErrorAction Stop"
        ));
    }
    commands
}

#[tauri::command]
pub fn remove_appx(
    state: State<'_, AppState>,
    package_family_names: Vec<String>,
    dry_run: bool,
    create_restore_point: bool,
) -> Result<OperationResult, String> {
    let mut families: Vec<String> = Vec::new();
    for family in package_family_names {
        let trimmed = family.trim().to_string();
        if !trimmed.is_empty() && !families.contains(&trimmed) {
            families.push(trimmed);
        }
    }
    if families.is_empty() {
        return Ok(OperationResult::failure("Aucun package", "Sélectionnez au moins un package de l'allowlist."));
    }

    let allowlist = &state.config.tweaks.appx_allowlist;
    let refused: Vec<String> = families
        .iter()
        .filter(|family| !allowlist.iter().any(|entry| entry.package_family == **family))
        .cloned()
        .collect();
    if !refused.is_empty() {
        return Ok(OperationResult::failure(
            "Suppression refusée",
            format!(
                "Package(s) hors allowlist : {}. Aucune suppression n'a été effectuée.",
                refused.join(", ")
            ),
        ));
    }

    let commands = debloat_commands(&families);
    if dry_run {
        return Ok(OperationResult::dry_run(
            "Aperçu — suppression Appx",
            format!(
                "{} package(s) de l'allowlist seraient retirés pour tous les comptes, ainsi que leur provisioning. Suppression non réversible automatiquement.",
                families.len()
            ),
            commands,
        ));
    }

    if !platform::is_admin() {
        let mut result = OperationResult::failure(
            "Droits administrateur requis",
            "La suppression Appx pour tous les comptes nécessite les droits administrateur.",
        );
        result.commands = commands;
        return Ok(result);
    }

    let rp = match check_restore_point(create_restore_point, "Debloat Appx") {
        Ok(rp) => rp,
        Err(outcome) => return Ok(restore_point_failure(outcome, commands, "Le debloat Appx")),
    };

    let script = state.scripts_dir.join("debloat.ps1");
    let allowed_all = allowlist
        .iter()
        .map(|entry| entry.package_family.clone())
        .collect::<Vec<_>>()
        .join(",");
    let args = vec![
        "-PackageFamilies".to_string(),
        families.join(","),
        "-AllowedList".to_string(),
        allowed_all,
    ];
    let raw = match platform::run_powershell_script(&script, &args) {
        Ok(raw) => raw,
        Err(err) => {
            let mut result = OperationResult::failure("Échec du debloat Appx", err);
            result.commands = commands;
            result.restore_point = rp;
            return Ok(result);
        }
    };
    let output: DebloatOutput = match platform::parse_json_output(&raw) {
        Ok(output) => output,
        Err(err) => {
            let mut result = OperationResult::failure(
                "Réponse du debloat illisible",
                format!("Le script debloat.ps1 a renvoyé une sortie invalide : {err}"),
            );
            result.commands = commands;
            result.restore_point = rp;
            return Ok(result);
        }
    };

    let mut skipped_absent: Vec<String> = Vec::new();
    let mut unique_removed: Vec<String> = Vec::new();
    for item in &output.removed {
        if item.dry_run {
            continue;
        }
        if !unique_removed.contains(&item.package_family) {
            unique_removed.push(item.package_family.clone());
        }
    }
    for family in &families {
        if !unique_removed.contains(family) {
            skipped_absent.push(format!("{family} : aucun package installé/provisionné correspondant"));
        }
    }

    if !unique_removed.is_empty() {
        let mut log = load_rollback_log(&state);
        for family in &unique_removed {
            let meta = allowlist.iter().find(|entry| entry.package_family == *family);
            let (label, risk) = match meta {
                Some(entry) => (entry.label.clone(), entry.risk.clone()),
                None => (family.clone(), "moderate".to_string()),
            };
            log.entries.push(RollbackEntry {
                id: uuid::Uuid::new_v4().to_string(),
                timestamp: platform::now_iso(),
                kind: "appx".to_string(),
                target: family.clone(),
                label: format!("Appx · {label}"),
                risk,
                reverted: false,
                reverted_at: None,
                reversible: false,
                changes: Vec::new(),
                note: Some("Suppression Appx non réversible automatiquement. Réinstallation via Microsoft Store, winget ou package offline.".to_string()),
            });
        }
        save_rollback_log(&state, &log)?;
    }

    let ok = output.ok && output.errors.is_empty();
    let mut result = if ok {
        let mut res = OperationResult::success(
            "Debloat terminé",
            if unique_removed.is_empty() {
                format!(
                    "Aucun package correspondant n'était installé ou provisionné ({} famille(s) vérifiée(s)).",
                    families.len()
                )
            } else {
                format!(
                    "{} package(s) retiré(s) pour tous les comptes ({} famille(s) demandée(s)).",
                    unique_removed.len(),
                    families.len()
                )
            },
        );
        if !skipped_absent.is_empty() {
            res.details.extend(skipped_absent.clone());
        }
        res
    } else {
        let mut res = OperationResult::failure(
            "Debloat partiel",
            if output.errors.is_empty() {
                "Le script debloat.ps1 a signalé un échec.".to_string()
            } else {
                output.errors.join(" · ")
            },
        );
        res.details.extend(output.errors.clone());
        res.details.extend(skipped_absent.clone());
        res
    };
    if output.dry_run {
        result.message = "Le script a répondu en Dry-Run alors qu'une exécution réelle était demandée.".to_string();
        result.ok = false;
    }
    result.commands = commands;
    result.restore_point = rp;
    result.data = Some(serde_json::json!({ "removed": unique_removed, "families": families }));
    Ok(result)
}

// ---------------------------------------------------------------------------
// Raccourcis Windows
// ---------------------------------------------------------------------------

struct ShortcutDef {
    id: &'static str,
    label: &'static str,
    target: &'static str,
}

const SHORTCUTS: &[ShortcutDef] = &[
    ShortcutDef { id: "performance", label: "Performances visuelles", target: "SystemPropertiesPerformance.exe" },
    ShortcutDef { id: "power", label: "Options d'alimentation", target: "powercfg.cpl" },
    ShortcutDef { id: "network", label: "Connexions réseau", target: "ncpa.cpl" },
    ShortcutDef { id: "sound", label: "Son", target: "mmsys.cpl" },
    ShortcutDef { id: "diskmgmt", label: "Gestion des disques", target: "diskmgmt.msc" },
    ShortcutDef { id: "appwiz", label: "Programmes et fonctionnalités", target: "appwiz.cpl" },
    ShortcutDef { id: "services", label: "Services", target: "services.msc" },
    ShortcutDef { id: "taskmgr", label: "Gestionnaire des tâches", target: "taskmgr.exe" },
    ShortcutDef { id: "lusrmgr", label: "Utilisateurs et groupes locaux", target: "lusrmgr.msc" },
    ShortcutDef { id: "netplwiz", label: "Comptes d'utilisateurs (netplwiz)", target: "netplwiz.exe" },
    ShortcutDef { id: "regedit", label: "Éditeur de registre", target: "regedit.exe" },
    ShortcutDef { id: "taskschd", label: "Planificateur de tâches", target: "taskschd.msc" },
];

#[tauri::command]
pub fn launch_shortcut(id: String) -> Result<OperationResult, String> {
    let shortcut = match SHORTCUTS.iter().find(|item| item.id == id) {
        Some(shortcut) => shortcut,
        None => return Ok(OperationResult::failure("Raccourci inconnu", format!("Identifiant de raccourci non reconnu : {id}"))),
    };
    if !platform::is_windows() {
        return Ok(OperationResult::failure(
            "Windows requis",
            "Les applets Windows ne sont disponibles que sous Windows 10/11.",
        ));
    }

    let mut cmd = Command::new("cmd.exe");
    cmd.args(["/C", "start", "", shortcut.target]);
    platform::hide_window(&mut cmd);
    match cmd.spawn() {
        Ok(_) => {
            let mut result = OperationResult::success(
                "Raccourci lancé",
                format!("Ouverture de {} ({})…", shortcut.label, shortcut.target),
            );
            result.commands = vec![format!("cmd.exe /C start \"\" \"{}\"", shortcut.target)];
            Ok(result)
        }
        Err(err) => Ok(OperationResult::failure(
            "Lancement impossible",
            format!("Impossible d'ouvrir {} : {err}", shortcut.target),
        )),
    }
}
