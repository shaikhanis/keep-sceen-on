#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use rand::{rngs::OsRng, RngCore};
use serde::{Deserialize, Serialize};
use std::{
    fs,
    io::{Read, Write},
    net::{TcpListener, TcpStream},
    path::PathBuf,
    sync::{Arc, Mutex},
    thread,
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use tauri::{Manager, State};
use windows::Win32::System::Power::{
    SetThreadExecutionState, ES_CONTINUOUS, ES_DISPLAY_REQUIRED, ES_SYSTEM_REQUIRED,
};
use winreg::{enums::HKEY_CURRENT_USER, RegKey};

const PORT: u16 = 47621;
const MAX_BODY_BYTES: usize = 8192;
const DEFAULT_EXPIRY_SECONDS: u64 = 2 * 60 * 60;
const MAX_EXPIRY_SECONDS: u64 = 8 * 60 * 60;
const RUN_KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
const RUN_VALUE: &str = "FocusFlowPro";

#[derive(Default)]
struct PowerState {
    active: bool,
    system_sleep_prevented: bool,
    expires_at: Option<u64>,
    auto_start: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Status {
    active: bool,
    expires_at: Option<u64>,
    system_sleep_prevented: bool,
    auto_start_enabled: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct KeepAwakeRequest {
    enabled: bool,
    #[serde(default)]
    prevent_system_sleep: bool,
    duration_seconds: Option<u64>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct PreferencesRequest {
    auto_start: bool,
}

#[derive(Serialize)]
struct ErrorResponse {
    error: String,
}

#[tauri::command]
fn get_companion_token(token: State<'_, Arc<String>>) -> String {
    token.inner().as_str().to_owned()
}

#[tauri::command]
fn get_companion_startup_error(error: State<'_, Arc<Option<String>>>) -> Option<String> {
    error.inner().as_ref().clone()
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![get_companion_token, get_companion_startup_error])
        .setup(|app| {
            let token = Arc::new(load_or_create_token(app.path().app_config_dir()?)?);
            let state = Arc::new(Mutex::new(PowerState {
                auto_start: is_auto_start_enabled(),
                ..PowerState::default()
            }));
            app.manage(token.clone());
            let startup_error = start_local_server(token, state)
                .err()
                .map(|error| format!("The local companion service could not start: {error}"));
            app.manage(Arc::new(startup_error));
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("FocusFlow companion failed to start");
}

fn load_or_create_token(config_dir: PathBuf) -> Result<String, Box<dyn std::error::Error>> {
    fs::create_dir_all(&config_dir)?;
    let path = config_dir.join("companion-token");
    if path.exists() {
        let token = fs::read_to_string(path)?.trim().to_owned();
        if token.len() == 64 && token.bytes().all(|byte| byte.is_ascii_hexdigit()) {
            return Ok(token);
        }
        return Err("The companion token file is invalid. Remove it and restart FocusFlow.".into());
    }
    let mut bytes = [0_u8; 32];
    OsRng.fill_bytes(&mut bytes);
    let token = bytes.iter().map(|byte| format!("{byte:02x}")).collect::<String>();
    fs::write(&path, &token)?;
    Ok(token)
}

fn start_local_server(
    token: Arc<String>,
    state: Arc<Mutex<PowerState>>,
) -> Result<(), Box<dyn std::error::Error>> {
    let listener = TcpListener::bind(("127.0.0.1", PORT))?;
    listener.set_nonblocking(true)?;
    thread::Builder::new()
        .name("focusflow-local-api".into())
        .spawn(move || {
            loop {
                expire_request(&state);
                match listener.accept() {
                    Ok((mut stream, _)) => {
                        let _ = stream.set_read_timeout(Some(Duration::from_secs(2)));
                        let _ = stream.set_write_timeout(Some(Duration::from_secs(2)));
                        handle_request(&mut stream, &token, &state);
                    }
                    Err(error) if error.kind() == std::io::ErrorKind::WouldBlock => {
                        thread::sleep(Duration::from_millis(200));
                    }
                    Err(_) => {
                        release_power(&state);
                        break;
                    }
                }
            }
        })?;
    Ok(())
}

fn handle_request(stream: &mut TcpStream, token: &str, state: &Arc<Mutex<PowerState>>) {
    let request = match read_request(stream) {
        Ok(request) => request,
        Err(_) => {
            respond(stream, 400, "Bad Request", None, None);
            return;
        }
    };
    let origin = request.headers.get("origin").map(String::as_str).unwrap_or("");
    if !origin_is_allowed(origin) || !host_is_local(request.headers.get("host").map(String::as_str).unwrap_or("")) {
        respond(stream, 403, "Forbidden", Some(origin), Some(r#"{"error":"Origin or host is not allowed."}"#));
        return;
    }
    if request.method == "OPTIONS" {
        let requested_method = request.headers.get("access-control-request-method").map(String::as_str).unwrap_or("");
        let requested_headers_allowed = request.headers
            .get("access-control-request-headers")
            .map(|headers| headers.split(',').all(|header| matches!(header.trim().to_ascii_lowercase().as_str(), "authorization" | "content-type")))
            .unwrap_or(true);
        if !matches!(requested_method, "GET" | "POST") || !requested_headers_allowed {
            respond(stream, 403, "Forbidden", Some(origin), Some(r#"{"error":"Preflight request is not allowed."}"#));
            return;
        }
        respond(stream, 204, "No Content", Some(origin), None);
        return;
    }
    let expected_token = format!("Bearer {token}");
    let supplied_token = request.headers.get("authorization").map(String::as_str).unwrap_or("");
    if !constant_time_equal(supplied_token.as_bytes(), expected_token.as_bytes()) {
        if request.path != "/api/status" || request.method != "GET" {
            respond(stream, 401, "Unauthorized", Some(origin), Some(r#"{"error":"A valid companion token is required."}"#));
            return;
        }
    }

    fn constant_time_equal(left: &[u8], right: &[u8]) -> bool {
        if left.len() != right.len() {
            return false;
        }
        left.iter().zip(right).fold(0_u8, |difference, (a, b)| difference | (*a ^ *b)) == 0
    }

    match (request.method.as_str(), request.path.as_str()) {
        ("GET", "/api/status") => {
            let response = status_json(state);
            respond(stream, 200, "OK", Some(origin), Some(&response));
        }
        ("POST", "/api/keep-awake") => {
            let result = serde_json::from_slice::<KeepAwakeRequest>(&request.body)
                .map_err(|_| "The request body is invalid.".to_owned())
                .and_then(|body| update_keep_awake(state, body).map_err(|error| error.to_string()));
            match result {
                Ok(()) => respond(stream, 200, "OK", Some(origin), Some(r#"{"ok":true}"#)),
                Err(error) => {
                    let body = serde_json::to_string(&ErrorResponse { error }).unwrap_or_else(|_| r#"{"error":"Request failed."}"#.into());
                    respond(stream, 400, "Bad Request", Some(origin), Some(&body));
                }
            }
        }
        ("POST", "/api/preferences") => {
            let result = serde_json::from_slice::<PreferencesRequest>(&request.body)
                .map_err(|_| "The request body is invalid.".to_owned())
                .and_then(|body| update_auto_start(state, body.auto_start).map_err(|error| error.to_string()));
            match result {
                Ok(()) => respond(stream, 200, "OK", Some(origin), Some(r#"{"ok":true}"#)),
                Err(error) => {
                    let body = serde_json::to_string(&ErrorResponse { error }).unwrap_or_else(|_| r#"{"error":"Request failed."}"#.into());
                    respond(stream, 400, "Bad Request", Some(origin), Some(&body));
                }
            }
        }
        _ => respond(stream, 404, "Not Found", Some(origin), Some(r#"{"error":"Endpoint not found."}"#)),
    }
}

struct HttpRequest {
    method: String,
    path: String,
    headers: std::collections::HashMap<String, String>,
    body: Vec<u8>,
}

fn read_request(stream: &mut TcpStream) -> Result<HttpRequest, Box<dyn std::error::Error>> {
    let mut buffer = Vec::new();
    let mut chunk = [0_u8; 1024];
    let header_end;
    loop {
        let count = stream.read(&mut chunk)?;
        if count == 0 || buffer.len() + count > MAX_BODY_BYTES + 16_384 {
            return Err("Request headers or body are too large.".into());
        }
        buffer.extend_from_slice(&chunk[..count]);
        if let Some(position) = buffer.windows(4).position(|window| window == b"\r\n\r\n") {
            header_end = position + 4;
            break;
        }
    }
    let header_text = std::str::from_utf8(&buffer[..header_end - 4])?;
    let mut lines = header_text.split("\r\n");
    let mut request_line = lines.next().unwrap_or_default().split_whitespace();
    let method = request_line.next().unwrap_or_default().to_owned();
    let path = request_line.next().unwrap_or_default().to_owned();
    if request_line.next().is_none() || !path.starts_with('/') || path.contains("..") {
        return Err("Invalid request line.".into());
    }
    let mut headers = std::collections::HashMap::new();
    for line in lines {
        if let Some((name, value)) = line.split_once(':') {
            headers.insert(name.trim().to_ascii_lowercase(), value.trim().to_owned());
        }
    }
    let content_length = headers
        .get("content-length")
        .map(|value| value.parse::<usize>())
        .transpose()?
        .unwrap_or(0);
    if content_length > MAX_BODY_BYTES {
        return Err("Request body is too large.".into());
    }
    let mut body = buffer[header_end..].to_vec();
    while body.len() < content_length {
        let count = stream.read(&mut chunk)?;
        if count == 0 {
            return Err("Request body was incomplete.".into());
        }
        body.extend_from_slice(&chunk[..count]);
    }
    body.truncate(content_length);
    Ok(HttpRequest { method, path, headers, body })
}

fn origin_is_allowed(origin: &str) -> bool {
    if origin == "tauri://localhost"
        || origin == "http://tauri.localhost"
        || origin == "http://localhost:5173"
        || origin == "http://127.0.0.1:5173"
        || origin == "https://focusflow-pro.vercel.app"
    {
        return true;
    }
    option_env!("FOCUSFLOW_ALLOWED_ORIGIN")
        .map(|allowed| !allowed.is_empty() && origin == allowed)
        .unwrap_or(false)
}

fn host_is_local(host: &str) -> bool {
    host == "127.0.0.1:47621" || host == "localhost:47621"
}

fn respond(stream: &mut TcpStream, status: u16, label: &str, origin: Option<&str>, body: Option<&str>) {
    let payload = body.unwrap_or_default();
    let body_bytes = if status == 204 { 0 } else { payload.len() };
    let mut response = format!(
        "HTTP/1.1 {status} {label}\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {body_bytes}\r\nConnection: close\r\nCache-Control: no-store\r\nVary: Origin\r\n"
    );
    if let Some(origin) = origin {
        if origin_is_allowed(origin) {
            response.push_str(&format!(
                "Access-Control-Allow-Origin: {origin}\r\nAccess-Control-Allow-Methods: GET, POST, OPTIONS\r\nAccess-Control-Allow-Headers: Authorization, Content-Type\r\nAccess-Control-Allow-Private-Network: true\r\n"
            ));
        }
    }
    response.push_str("\r\n");
    if status != 204 {
        response.push_str(payload);
    }
    let _ = stream.write_all(response.as_bytes());
    let _ = stream.flush();
}

fn update_keep_awake(state: &Arc<Mutex<PowerState>>, request: KeepAwakeRequest) -> Result<(), Box<dyn std::error::Error>> {
    if request.enabled {
        let duration = request.duration_seconds.unwrap_or(DEFAULT_EXPIRY_SECONDS).clamp(60, MAX_EXPIRY_SECONDS);
        let mut flags = ES_CONTINUOUS | ES_DISPLAY_REQUIRED;
        if request.prevent_system_sleep {
            flags |= ES_SYSTEM_REQUIRED;
        }
        let result = unsafe { SetThreadExecutionState(flags) };
        if result.0 == 0 {
            return Err("Windows could not apply the requested power state.".into());
        }
        let mut current = state.lock().map_err(|_| "Power state became unavailable.")?;
        current.active = true;
        current.system_sleep_prevented = request.prevent_system_sleep;
        current.expires_at = Some(unix_now() + duration);
    } else {
        let result = unsafe { SetThreadExecutionState(ES_CONTINUOUS) };
        if result.0 == 0 {
            return Err("Windows could not restore the normal power state.".into());
        }
        let mut current = state.lock().map_err(|_| "Power state became unavailable.")?;
        current.active = false;
        current.system_sleep_prevented = false;
        current.expires_at = None;
    }
    Ok(())
}

fn expire_request(state: &Arc<Mutex<PowerState>>) {
    let expired = state.lock().map(|current| {
        current.active && current.expires_at.is_some_and(|expires_at| expires_at <= unix_now())
    }).unwrap_or(false);
    if expired {
        release_power(state);
    }
}

fn release_power(state: &Arc<Mutex<PowerState>>) {
    let _ = unsafe { SetThreadExecutionState(ES_CONTINUOUS) };
    if let Ok(mut current) = state.lock() {
        current.active = false;
        current.system_sleep_prevented = false;
        current.expires_at = None;
    }
}

fn status_json(state: &Arc<Mutex<PowerState>>) -> String {
    let current = state.lock().map(|state| Status {
        active: state.active,
        expires_at: state.expires_at,
        system_sleep_prevented: state.system_sleep_prevented,
        auto_start_enabled: state.auto_start,
    }).unwrap_or(Status {
        active: false,
        expires_at: None,
        system_sleep_prevented: false,
        auto_start_enabled: false,
    });
    serde_json::to_string(&current).unwrap_or_else(|_| r#"{"active":false,"expiresAt":null,"systemSleepPrevented":false,"autoStartEnabled":false}"#.into())
}

fn update_auto_start(state: &Arc<Mutex<PowerState>>, enabled: bool) -> Result<(), Box<dyn std::error::Error>> {
    let run_key = RegKey::predef(HKEY_CURRENT_USER).open_subkey_with_flags(RUN_KEY, winreg::enums::KEY_WRITE)
        .or_else(|_| RegKey::predef(HKEY_CURRENT_USER).create_subkey(RUN_KEY).map(|pair| pair.0))?;
    if enabled {
        let executable = std::env::current_exe()?;
        let command = format!("\"{}\"", executable.display());
        run_key.set_value(RUN_VALUE, &command)?;
    } else {
        match run_key.delete_value(RUN_VALUE) {
            Ok(()) => {}
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
            Err(error) => return Err(Box::new(error)),
        }
    }
    state.lock().map_err(|_| "Power state became unavailable.")?.auto_start = enabled;
    Ok(())
}

fn is_auto_start_enabled() -> bool {
    RegKey::predef(HKEY_CURRENT_USER)
        .open_subkey(RUN_KEY)
        .and_then(|key| key.get_value::<String, _>(RUN_VALUE))
        .map(|value| value.to_ascii_lowercase().contains("focusflow"))
        .unwrap_or(false)
}

fn unix_now() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn loopback_api_rejects_untrusted_origins_and_hosts() {
        assert!(origin_is_allowed("http://localhost:5173"));
        assert!(origin_is_allowed("https://focusflow-pro.vercel.app"));
        assert!(!origin_is_allowed("https://untrusted.example"));
        assert!(host_is_local("127.0.0.1:47621"));
        assert!(!host_is_local("192.168.1.15:47621"));
    }

    #[test]
    fn authentication_comparison_checks_the_complete_token() {
        assert!(constant_time_equal(b"expected-token", b"expected-token"));
        assert!(!constant_time_equal(b"expected-token", b"expected-tokem"));
        assert!(!constant_time_equal(b"short", b"longer"));
    }

    #[test]
    fn control_requests_reject_unrecognized_fields() {
        assert!(serde_json::from_str::<KeepAwakeRequest>(
            r#"{"enabled":true,"preventSystemSleep":false,"durationSeconds":60}"#
        ).is_ok());
        assert!(serde_json::from_str::<KeepAwakeRequest>(
            r#"{"enabled":true,"surprise":true}"#
        ).is_err());
    }
}
