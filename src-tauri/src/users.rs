use crate::models::{CreateUserRequest, LocalUser, OperationResult};
use crate::platform;
use tauri::State;
use crate::AppState;

fn validate_request(request: &CreateUserRequest) -> Result<(String, String, String), String> {
    let username = request.username.trim().to_string();
    if username.is_empty() || username.len() > 20 {
        return Err(platform::tr(
            "Username must be between 1 and 20 characters long.",
            "Le nom d'utilisateur doit contenir entre 1 et 20 caractères.",
        ));
    }
    if !username
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '_' || c == '-')
    {
        return Err(platform::tr(
            "Invalid username: letters, digits, dot, hyphen and underscore only.",
            "Nom d'utilisateur invalide : lettres, chiffres, point, tiret et underscore uniquement.",
        ));
    }
    if username.starts_with('.') || username.ends_with('.') || username.chars().all(|c| c == '.') {
        return Err(platform::tr(
            "Username cannot start or end with a dot.",
            "Le nom d'utilisateur ne peut pas commencer ou finir par un point.",
        ));
    }
    let full_name = request.full_name.trim().to_string();
    if full_name.chars().count() > 100 {
        return Err(platform::tr(
            "Full name must not exceed 100 characters.",
            "Le nom complet ne doit pas dépasser 100 caractères.",
        ));
    }
    if full_name.chars().any(|c| c.is_control()) {
        return Err(platform::tr(
            "Full name contains control characters.",
            "Le nom complet contient des caractères de contrôle.",
        ));
    }
    let role = request.role.trim().to_ascii_lowercase();
    if role != "standard" && role != "admin" {
        return Err(platform::tr(
            "Invalid role: \"standard\" or \"admin\" expected.",
            "Rôle invalide : « standard » ou « admin » attendu.",
        ));
    }
    let password = request.password.clone();
    let length = password.chars().count();
    if length < 8 {
        return Err(platform::tr(
            "Password must be at least 8 characters long.",
            "Le mot de passe doit contenir au moins 8 caractères.",
        ));
    }
    if length > 128 {
        return Err(platform::tr(
            "Password must not exceed 128 characters.",
            "Le mot de passe ne doit pas dépasser 128 caractères.",
        ));
    }
    if password.trim().is_empty() {
        return Err(platform::tr(
            "Password cannot consist only of spaces.",
            "Le mot de passe ne peut pas être composé uniquement d'espaces.",
        ));
    }
    if password.contains('\0') || password.contains('\r') || password.contains('\n') {
        return Err(platform::tr(
            "Password contains forbidden characters.",
            "Le mot de passe contient des caractères interdits.",
        ));
    }
    Ok((username, full_name, role))
}

fn preview_commands(username: &str, full_name: &str, role: &str) -> Vec<String> {
    let description = platform::tr(
        "Local account created by WinOps",
        "Compte local créé par WinOps",
    );
    let mut create = format!(
        "New-LocalUser -Name {} -Password (ConvertTo-SecureString $env:WINOPS_NEW_USER_PASSWORD -AsPlainText -Force) -Description {} -AccountNeverExpires",
        platform::ps_quote(username),
        platform::ps_quote(&description)
    );
    if !full_name.is_empty() {
        create.push_str(&format!(" -FullName {}", platform::ps_quote(full_name)));
    }
    let mut commands = vec![create];
    if role == "admin" {
        commands.push(format!(
            "$group = Get-LocalGroup -SID 'S-1-5-32-544'; Add-LocalGroupMember -Group $group -Member {}",
            platform::ps_quote(username)
        ));
    }
    commands
}

#[tauri::command]
pub fn list_users() -> Result<Vec<LocalUser>, String> {
    if !platform::is_windows() {
        return Err(platform::tr(
            "Local account management requires Windows 10/11.",
            "La gestion des comptes locaux nécessite Windows 10/11.",
        ));
    }
    let script = r#"
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch { }
$adminSids = @()
try {
    $adminGroup = Get-LocalGroup -SID 'S-1-5-32-544' -ErrorAction Stop
    $adminSids = @(Get-LocalGroupMember -Group $adminGroup -ErrorAction Stop | ForEach-Object { $_.SID.Value })
} catch {
    try { $adminSids = @(Get-LocalGroupMember -SID 'S-1-5-32-544' -ErrorAction Stop | ForEach-Object { $_.SID.Value }) } catch { $adminSids = @() }
}
$out = @()
foreach ($u in @(Get-LocalUser)) {
    $fullName = ''
    if ($u.FullName) { $fullName = [string]$u.FullName }
    $desc = ''
    if ($u.Description) { $desc = [string]$u.Description }
    $last = $null
    if ($u.LastLogon) { try { $last = ([datetime]$u.LastLogon).ToString('yyyy-MM-ddTHH:mm:ss') } catch { $last = $null } }
    $sid = ''
    if ($u.SID) { $sid = $u.SID.Value }
    $out += [pscustomobject]@{
        username    = [string]$u.Name
        fullName    = $fullName
        enabled     = [bool]$u.Enabled
        isAdmin     = [bool]($adminSids -contains $sid)
        description = $desc
        lastLogon   = $last
    }
}
$sorted = @($out | Sort-Object -Property @{ Expression = { if ($_.isAdmin) { 0 } else { 1 } } }, @{ Expression = { if ($_.enabled) { 0 } else { 1 } } }, username)
[Console]::Out.WriteLine((ConvertTo-Json -InputObject @($sorted) -Depth 4 -Compress))
"#;
    let raw = platform::run_powershell(script)?;
    platform::parse_json_output::<Vec<LocalUser>>(&raw)
}

#[tauri::command]
pub fn create_local_user(
    _state: State<'_, AppState>,
    request: CreateUserRequest,
    dry_run: bool,
) -> Result<OperationResult, String> {
    let (username, full_name, role) = match validate_request(&request) {
        Ok(values) => values,
        Err(err) => {
            return Ok(OperationResult::failure(
                &platform::tr("Invalid fields", "Champs invalides"),
                err,
            ))
        }
    };
    let commands = preview_commands(&username, &full_name, &role);

    if dry_run {
        let role_label = if role == "admin" {
            platform::tr("administrator", "administrateur")
        } else {
            platform::tr("standard", "standard")
        };
        let mut result = OperationResult::dry_run(
            &platform::tr(
                "Preview — local account creation",
                "Aperçu — création du compte local",
            ),
            platform::choose(
                format!(
                    "The local account \"{username}\" ({role_label}) would be created. The password would be passed through the WINOPS_NEW_USER_PASSWORD environment variable, never as a command argument."
                ),
                format!(
                    "Le compte local « {username} » ({role_label}) serait créé. Le mot de passe serait transmis par la variable d'environnement WINOPS_NEW_USER_PASSWORD, jamais en argument de commande."
                ),
            ),
            commands,
        );
        result.details.push(platform::tr(
            "No account is created in Dry-Run mode.",
            "Aucun compte n'est créé en mode Dry-Run.",
        ));
        return Ok(result);
    }

    if !platform::is_windows() {
        return Ok(OperationResult::failure(
            &platform::tr("Windows required", "Windows requis"),
            platform::tr(
                "Creating local accounts requires Windows 10/11.",
                "La création de comptes locaux nécessite Windows 10/11.",
            ),
        ));
    }
    if !platform::is_admin() {
        let mut result = OperationResult::failure(
            &platform::tr("Administrator rights required", "Droits administrateur requis"),
            platform::tr(
                "Creating a local account requires administrator rights. Restart WinOps as administrator.",
                "La création d'un compte local nécessite les droits administrateur. Relancez WinOps en administrateur.",
            ),
        );
        result.commands = commands;
        return Ok(result);
    }

    let description = platform::tr(
        "Local account created by WinOps",
        "Compte local créé par WinOps",
    );
    let mut script = String::from(
        "$ErrorActionPreference = 'Stop'; try { [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch { }; ",
    );
    script.push_str("$pw = ConvertTo-SecureString $env:WINOPS_NEW_USER_PASSWORD -AsPlainText -Force; ");
    script.push_str(&format!(
        "$params = @{{ Name = {}; Password = $pw; Description = {}; AccountNeverExpires = $true }}; ",
        platform::ps_quote(&username),
        platform::ps_quote(&description)
    ));
    if !full_name.is_empty() {
        script.push_str(&format!("$params['FullName'] = {}; ", platform::ps_quote(&full_name)));
    }
    script.push_str("$user = New-LocalUser @params -ErrorAction Stop; ");
    if role == "admin" {
        let admin_error = platform::tr(
            "Could not add to the Administrators group: ",
            "Ajout au groupe Administrateurs impossible : ",
        );
        script.push_str(&format!(
            "try {{ $group = Get-LocalGroup -SID 'S-1-5-32-544' -ErrorAction Stop; Add-LocalGroupMember -Group $group -Member $user.Name -ErrorAction Stop }} catch {{ Remove-LocalUser -Name $user.Name -ErrorAction SilentlyContinue; throw \"{admin_error}$($_.Exception.Message)\" }}; "
        ));
    }
    script.push_str("Write-Output 'WINOPS_USER_CREATED'");

    let mut cmd = platform::powershell_base();
    cmd.args(["-Command", &script]);
    cmd.env("WINOPS_NEW_USER_PASSWORD", &request.password);
    let (code, stdout, stderr) = platform::run_command(cmd)?;

    if code != 0 || !stdout.contains("WINOPS_USER_CREATED") {
        let detail = if !stderr.trim().is_empty() { stderr.trim() } else { stdout.trim() };
        let cleaned: String = detail.chars().take(600).collect();
        let mut result = OperationResult::failure(
            &platform::tr("Could not create account", "Création du compte impossible"),
            platform::choose(
                format!(
                    "Windows refused to create \"{username}\": {}",
                    if cleaned.is_empty() {
                        platform::tr("unknown error", "erreur inconnue")
                    } else {
                        cleaned.clone()
                    }
                ),
                format!(
                    "Windows a refusé la création de « {username} » : {}",
                    if cleaned.is_empty() {
                        platform::tr("unknown error", "erreur inconnue")
                    } else {
                        cleaned.clone()
                    }
                ),
            ),
        );
        result.commands = commands;
        return Ok(result);
    }

    let role_label = if role == "admin" {
        platform::tr("Administrator", "Administrateur")
    } else {
        platform::tr("Standard", "Standard")
    };
    let mut result = OperationResult::success(
        &platform::tr("Local account created", "Compte local créé"),
        platform::choose(
            format!("The account \"{username}\" was created with the {role_label} role."),
            format!("Le compte « {username} » a été créé avec le rôle {role_label}."),
        ),
    );
    result.commands = commands;
    result.details.push(if role == "admin" {
        platform::tr(
            "The account is a member of the Administrators group (S-1-5-32-544).",
            "Le compte est membre du groupe Administrateurs (S-1-5-32-544).",
        )
    } else {
        platform::tr(
            "The account is a standard user account without administrative privileges.",
            "Le compte est un compte utilisateur standard, sans privilèges d'administration.",
        )
    });
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn request(username: &str, password: &str, role: &str) -> CreateUserRequest {
        CreateUserRequest {
            username: username.to_string(),
            full_name: String::new(),
            password: password.to_string(),
            role: role.to_string(),
        }
    }

    #[test]
    fn accepts_valid_usernames() {
        assert!(validate_request(&request("atelier.01", "motdepasse", "standard")).is_ok());
        assert!(validate_request(&request("Test_User-2", "motdepasse", "admin")).is_ok());
    }

    #[test]
    fn rejects_invalid_usernames() {
        assert!(validate_request(&request("", "motdepasse", "standard")).is_err());
        assert!(validate_request(&request("a b", "motdepasse", "standard")).is_err());
        assert!(validate_request(&request("..", "motdepasse", "standard")).is_err());
        assert!(validate_request(&request("utilisateur_trop_long_1", "motdepasse", "standard")).is_err());
    }

    #[test]
    fn rejects_weak_passwords_and_bad_roles() {
        assert!(validate_request(&request("atelier", "court", "standard")).is_err());
        assert!(validate_request(&request("atelier", "        ", "standard")).is_err());
        assert!(validate_request(&request("atelier", "motdepasse", "root")).is_err());
    }
}
