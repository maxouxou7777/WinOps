use crate::models::{AuditReport, LicensesInfo};
use crate::platform;
use crate::AppState;
use tauri::State;

fn audit_args(mode: &str) -> Vec<String> {
    vec![
        "-Mode".to_string(),
        mode.to_string(),
        "-Language".to_string(),
        platform::language(),
    ]
}

pub fn collect_audit(state: &AppState) -> Result<AuditReport, String> {
    if !platform::is_windows() {
        return Err(platform::tr(
            "The WinOps system audit requires Windows 10 or 11.",
            "L'audit système WinOps nécessite Windows 10 ou 11.",
        ));
    }
    let script = state.scripts_dir.join("audit.ps1");
    let raw = platform::run_powershell_script(&script, &audit_args("audit"))?;
    platform::parse_json_output::<AuditReport>(&raw)
}

pub fn collect_licenses(state: &AppState) -> Result<LicensesInfo, String> {
    if !platform::is_windows() {
        return Err(platform::tr(
            "WinOps license detection requires Windows 10 or 11.",
            "La détection des licences WinOps nécessite Windows 10 ou 11.",
        ));
    }
    let script = state.scripts_dir.join("audit.ps1");
    let raw = platform::run_powershell_script(&script, &audit_args("licenses"))?;
    platform::parse_json_output::<LicensesInfo>(&raw)
}

#[tauri::command]
pub fn run_audit(state: State<'_, AppState>) -> Result<AuditReport, String> {
    collect_audit(&state)
}

#[tauri::command]
pub fn get_license_report(state: State<'_, AppState>) -> Result<LicensesInfo, String> {
    collect_licenses(&state)
}
