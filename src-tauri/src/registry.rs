use crate::models::{RegistryBackup, RegistryChange};

#[derive(Clone, Debug)]
pub struct RawReg {
    pub vtype: u32,
    pub bytes: Vec<u8>,
}

#[cfg(windows)]
mod imp {
    use super::RawReg;
    use std::borrow::Cow;
    use std::io::ErrorKind;
    use winreg::enums::*;
    use winreg::{RegKey, RegValue};

    fn regtype_from_u32(value: u32) -> Result<RegType, String> {
        match value {
            0 => Ok(REG_NONE),
            1 => Ok(REG_SZ),
            2 => Ok(REG_EXPAND_SZ),
            3 => Ok(REG_BINARY),
            4 => Ok(REG_DWORD),
            5 => Ok(REG_DWORD_BIG_ENDIAN),
            6 => Ok(REG_LINK),
            7 => Ok(REG_MULTI_SZ),
            8 => Ok(REG_RESOURCE_LIST),
            9 => Ok(REG_FULL_RESOURCE_DESCRIPTOR),
            10 => Ok(REG_RESOURCE_REQUIREMENTS_LIST),
            11 => Ok(REG_QWORD),
            other => Err(format!("Type de registre Windows non supporté : {other}")),
        }
    }

    fn root_for(hive: &str) -> Result<RegKey, String> {
        let h = hive.trim().to_ascii_uppercase();
        let root = match h.as_str() {
            "HKCU" | "HKEY_CURRENT_USER" => HKEY_CURRENT_USER,
            "HKLM" | "HKEY_LOCAL_MACHINE" => HKEY_LOCAL_MACHINE,
            "HKCR" | "HKEY_CLASSES_ROOT" => HKEY_CLASSES_ROOT,
            "HKU" | "HKEY_USERS" => HKEY_USERS,
            _ => return Err(format!("Ruche de registre inconnue : {hive}")),
        };
        Ok(RegKey::predef(root))
    }

    pub fn read_raw(hive: &str, key_path: &str, name: &str) -> Result<Option<RawReg>, String> {
        let root = root_for(hive)?;
        let key = match root.open_subkey_with_flags(key_path, KEY_READ) {
            Ok(k) => k,
            Err(e) if e.kind() == ErrorKind::NotFound => return Ok(None),
            Err(e) => return Err(format!("Lecture de {hive}\\{key_path} impossible : {e}")),
        };
        match key.get_raw_value(name) {
            Ok(value) => Ok(Some(RawReg {
                vtype: value.vtype as u32,
                bytes: value.bytes.into_owned(),
            })),
            Err(e) if e.kind() == ErrorKind::NotFound => Ok(None),
            Err(e) => Err(format!(
                "Lecture de {hive}\\{key_path}\\{name} impossible : {e}"
            )),
        }
    }

    pub fn write_raw(
        hive: &str,
        key_path: &str,
        name: &str,
        raw: Option<&RawReg>,
    ) -> Result<(), String> {
        let root = root_for(hive)?;
        match raw {
            Some(raw) => {
                let (key, _) = root
                    .create_subkey(key_path)
                    .map_err(|e| format!("Création de {hive}\\{key_path} impossible : {e}"))?;
                let value = RegValue {
                    bytes: Cow::Owned(raw.bytes.clone()),
                    vtype: regtype_from_u32(raw.vtype)?,
                };
                key.set_raw_value(name, &value).map_err(|e| {
                    format!("Écriture de {hive}\\{key_path}\\{name} impossible : {e}")
                })
            }
            None => {
                let key = match root.open_subkey_with_flags(key_path, KEY_SET_VALUE) {
                    Ok(k) => k,
                    Err(e) if e.kind() == ErrorKind::NotFound => return Ok(()),
                    Err(e) => return Err(format!("Ouverture de {hive}\\{key_path} impossible : {e}")),
                };
                match key.delete_value(name) {
                    Ok(()) => Ok(()),
                    Err(e) if e.kind() == ErrorKind::NotFound => Ok(()),
                    Err(e) => Err(format!(
                        "Suppression de {hive}\\{key_path}\\{name} impossible : {e}"
                    )),
                }
            }
        }
    }
}

#[cfg(not(windows))]
mod imp {
    use super::RawReg;

    pub fn read_raw(_hive: &str, _key_path: &str, _name: &str) -> Result<Option<RawReg>, String> {
        Ok(None)
    }

    pub fn write_raw(
        _hive: &str,
        _key_path: &str,
        _name: &str,
        _raw: Option<&RawReg>,
    ) -> Result<(), String> {
        Err("Le registre Windows n'est disponible que sous Windows.".to_string())
    }
}

pub use imp::{read_raw, write_raw};

pub fn hive_label(hive: &str) -> &str {
    match hive.trim().to_ascii_uppercase().as_str() {
        "HKCU" | "HKEY_CURRENT_USER" => "HKCU",
        "HKLM" | "HKEY_LOCAL_MACHINE" => "HKLM",
        "HKCR" | "HKEY_CLASSES_ROOT" => "HKCR",
        "HKU" | "HKEY_USERS" => "HKU",
        _ => "HKCU",
    }
}

pub fn hive_requires_admin(hive: &str) -> bool {
    hive_label(hive) != "HKCU"
}

fn utf16_bytes(value: &str) -> Vec<u8> {
    value
        .encode_utf16()
        .chain(std::iter::once(0))
        .flat_map(|unit| unit.to_le_bytes())
        .collect()
}

fn multi_sz_bytes(parts: &[&str]) -> Vec<u8> {
    let mut bytes = Vec::new();
    if parts.is_empty() {
        bytes.extend_from_slice(&[0, 0, 0, 0]);
        return bytes;
    }
    for part in parts {
        bytes.extend(part.encode_utf16().flat_map(|u| u.to_le_bytes()));
        bytes.extend_from_slice(&[0, 0]);
    }
    bytes.extend_from_slice(&[0, 0]);
    bytes
}

fn decode_utf16(bytes: &[u8]) -> String {
    let units: Vec<u16> = bytes
        .chunks_exact(2)
        .map(|chunk| u16::from_le_bytes([chunk[0], chunk[1]]))
        .collect();
    String::from_utf16_lossy(&units)
}

pub fn type_name_from_u32(vtype: u32) -> &'static str {
    match vtype {
        0 => "REG_NONE",
        1 => "REG_SZ",
        2 => "REG_EXPAND_SZ",
        3 => "REG_BINARY",
        4 => "REG_DWORD",
        5 => "REG_DWORD_BIG_ENDIAN",
        6 => "REG_LINK",
        7 => "REG_MULTI_SZ",
        _ => "REG_UNKNOWN",
    }
}

/// Retourne (type numérique, nom lisible) pour un type déclaré dans la config.
pub fn type_code(reg_type: &str) -> Result<u32, String> {
    match reg_type.trim().to_ascii_uppercase().as_str() {
        "REG_SZ" => Ok(1),
        "REG_EXPAND_SZ" => Ok(2),
        "REG_BINARY" => Ok(3),
        "REG_DWORD" => Ok(4),
        "REG_MULTI_SZ" => Ok(7),
        other => Err(format!("Type de registre non supporté : {other}")),
    }
}

pub fn encode_value(reg_type: &str, value: &str) -> Result<RawReg, String> {
    let vtype = type_code(reg_type)?;
    let bytes = match vtype {
        1 | 2 => utf16_bytes(value),
        4 => {
            let number: u32 = value
                .trim()
                .parse()
                .map_err(|_| format!("Valeur DWORD invalide : « {value} »"))?;
            number.to_le_bytes().to_vec()
        }
        3 => hex_decode(value.trim_start_matches("0x"))?,
        7 => {
            let parts: Vec<&str> = if value.is_empty() {
                Vec::new()
            } else {
                value.split('\0').collect()
            };
            multi_sz_bytes(&parts)
        }
        _ => return Err(format!("Type non supporté : {reg_type}")),
    };
    Ok(RawReg { vtype, bytes })
}

pub fn encode_change(change: &RegistryChange) -> Result<RawReg, String> {
    encode_value(&change.reg_type, &change.value)
}

pub fn decode_raw(vtype: u32, bytes: &[u8]) -> String {
    match vtype {
        4 => {
            if bytes.len() >= 4 {
                u32::from_le_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]).to_string()
            } else {
                String::new()
            }
        }
        1 | 2 => decode_utf16(bytes).trim_end_matches('\0').to_string(),
        7 => decode_utf16(bytes)
            .trim_end_matches('\0')
            .split('\0')
            .filter(|part| !part.is_empty())
            .collect::<Vec<_>>()
            .join(" | "),
        _ => hex_encode(bytes),
    }
}

pub fn backup_from_original(
    change: &RegistryChange,
    original: Option<&RawReg>,
    applied_value: &str,
) -> RegistryBackup {
    match original {
        Some(raw) => RegistryBackup {
            hive: hive_label(&change.hive).to_string(),
            key: change.key.clone(),
            name: change.name.clone(),
            existed: true,
            value_type: Some(type_name_from_u32(raw.vtype).to_string()),
            original_value: Some(decode_raw(raw.vtype, &raw.bytes)),
            applied_value: Some(applied_value.to_string()),
            raw_type: Some(raw.vtype),
            raw_bytes: Some(hex_encode(&raw.bytes)),
        },
        None => RegistryBackup {
            hive: hive_label(&change.hive).to_string(),
            key: change.key.clone(),
            name: change.name.clone(),
            existed: false,
            value_type: None,
            original_value: None,
            applied_value: Some(applied_value.to_string()),
            raw_type: None,
            raw_bytes: None,
        },
    }
}

/// Restaure une valeur sauvegardée dans rollback-log.json. `None` supprime la valeur.
pub fn restore_backup(backup: &RegistryBackup) -> Result<(), String> {
    if !backup.existed {
        return write_raw(&backup.hive, &backup.key, &backup.name, None);
    }

    let raw = if let (Some(raw_type), Some(raw_bytes)) = (backup.raw_type, &backup.raw_bytes) {
        RawReg {
            vtype: raw_type,
            bytes: hex_decode(raw_bytes)?,
        }
    } else {
        encode_value(
            backup.value_type.as_deref().unwrap_or("REG_SZ"),
            backup.original_value.as_deref().unwrap_or(""),
        )?
    };
    write_raw(&backup.hive, &backup.key, &backup.name, Some(&raw))
}

pub fn matches_change(change: &RegistryChange) -> Result<bool, String> {
    let expected = encode_change(change)?;
    match read_raw(&change.hive, &change.key, &change.name)? {
        Some(current) => Ok(current.vtype == expected.vtype && current.bytes == expected.bytes),
        None => Ok(false),
    }
}

pub fn format_reg_add(hive: &str, key: &str, name: &str, reg_type: &str, value: &str) -> String {
    format!(
        "reg.exe add \"{}\\{}\" /v \"{}\" /t {} /d \"{}\" /f",
        hive_label(hive),
        key,
        name,
        reg_type,
        value.replace('"', "\\\"")
    )
}

pub fn format_reg_delete(hive: &str, key: &str, name: &str) -> String {
    format!(
        "reg.exe delete \"{}\\{}\" /v \"{}\" /f",
        hive_label(hive),
        key,
        name
    )
}

pub fn format_change_command(change: &RegistryChange) -> String {
    format_reg_add(
        &change.hive,
        &change.key,
        &change.name,
        &change.reg_type,
        &change.value,
    )
}

pub fn format_backup_restore_command(backup: &RegistryBackup) -> String {
    if backup.existed {
        format_reg_add(
            &backup.hive,
            &backup.key,
            &backup.name,
            backup.value_type.as_deref().unwrap_or("REG_SZ"),
            backup.original_value.as_deref().unwrap_or(""),
        )
    } else {
        format_reg_delete(&backup.hive, &backup.key, &backup.name)
    }
}

pub fn hex_encode(bytes: &[u8]) -> String {
    let mut out = String::with_capacity(bytes.len() * 2);
    for byte in bytes {
        out.push_str(&format!("{byte:02x}"));
    }
    out
}

pub fn hex_decode(value: &str) -> Result<Vec<u8>, String> {
    let trimmed = value.trim();
    if trimmed.len() % 2 != 0 {
        return Err("Données hexadécimales invalides (longueur impaire).".to_string());
    }
    let mut bytes = Vec::with_capacity(trimmed.len() / 2);
    let chars: Vec<char> = trimmed.chars().collect();
    for pair in chars.chunks(2) {
        let high = pair[0].to_digit(16).ok_or_else(|| "Hexadécimal invalide.".to_string())?;
        let low = pair[1].to_digit(16).ok_or_else(|| "Hexadécimal invalide.".to_string())?;
        bytes.push(((high << 4) | low) as u8);
    }
    Ok(bytes)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn encodes_and_decodes_dword() {
        let raw = encode_value("REG_DWORD", "0").unwrap();
        assert_eq!(raw.vtype, 4);
        assert_eq!(raw.bytes, vec![0, 0, 0, 0]);
        assert_eq!(decode_raw(raw.vtype, &raw.bytes), "0");

        let raw = encode_value("REG_DWORD", "4").unwrap();
        assert_eq!(raw.bytes, vec![4, 0, 0, 0]);
        assert_eq!(decode_raw(raw.vtype, &raw.bytes), "4");
        assert!(encode_value("REG_DWORD", "abc").is_err());
    }

    #[test]
    fn encodes_and_decodes_strings() {
        let raw = encode_value("REG_SZ", "0").unwrap();
        assert_eq!(raw.vtype, 1);
        assert_eq!(decode_raw(raw.vtype, &raw.bytes), "0");
        assert_eq!(hex_decode(&hex_encode(&raw.bytes)).unwrap(), raw.bytes);

        let multi = encode_value("REG_MULTI_SZ", "a;b\0c;d").unwrap();
        assert_eq!(multi.vtype, 7);
        assert_eq!(decode_raw(multi.vtype, &multi.bytes), "a;b | c;d");
    }

    #[test]
    fn formats_preview_commands() {
        let change = RegistryChange {
            hive: "HKCU".into(),
            key: "Control Panel\\Desktop".into(),
            name: "DragFullWindows".into(),
            reg_type: "REG_SZ".into(),
            value: "0".into(),
        };
        assert_eq!(
            format_change_command(&change),
            "reg.exe add \"HKCU\\Control Panel\\Desktop\" /v \"DragFullWindows\" /t REG_SZ /d \"0\" /f"
        );
        assert_eq!(hive_label("hklm"), "HKLM");
        assert!(!hive_requires_admin("HKCU"));
        assert!(hive_requires_admin("HKLM"));
    }
}
