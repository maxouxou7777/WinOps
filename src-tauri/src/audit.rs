use crate::models::{AuditReport, LicensesInfo};
use crate::platform;
use crate::AppState;
use tauri::State;

pub fn collect_audit(state: &AppState) -> Result<AuditReport, String> {
    if !platform::is_windows() {
        return Err("L'audit système WinOps nécessite Windows 10 ou 11.".to_string());
    }
    let script = state.scripts_dir.join("audit.ps1");
    let raw = platform::run_powershell_script(&script, &["-Mode".to_string(), "audit".to_string()])?;
    platform::parse_json_output::<AuditReport>(&raw)
}

pub fn collect_licenses(state: &AppState) -> Result<LicensesInfo, String> {
    if !platform::is_windows() {
        return Err("La détection des licences WinOps nécessite Windows 10 ou 11.".to_string());
    }
    let script = state.scripts_dir.join("audit.ps1");
    let raw = platform::run_powershell_script(&script, &["-Mode".to_string(), "licenses".to_string()])?;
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
