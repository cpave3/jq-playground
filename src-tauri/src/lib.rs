use std::process::Command;
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize)]
pub struct ExecutionResult {
    pub success: bool,
    pub output: String,
    pub error: Option<String>,
    pub execution_time_ms: u128,
}

#[tauri::command]
fn check_binaries() -> ExecutionResult {
    let start = std::time::Instant::now();
    
    let jq_check = Command::new("jq")
        .arg("--version")
        .output();
    
    let yq_check = Command::new("yq")
        .arg("--version")
        .output();
    
    let execution_time = start.elapsed().as_millis();
    
    match (jq_check, yq_check) {
        (Ok(jq_output), Ok(yq_output)) => {
            let jq_version = String::from_utf8_lossy(&jq_output.stdout);
            let yq_version = String::from_utf8_lossy(&yq_output.stdout);
            ExecutionResult {
                success: true,
                output: format!("jq: {}\nyq: {}", jq_version.trim(), yq_version.trim()),
                error: None,
                execution_time_ms: execution_time,
            }
        },
        (Err(_), Ok(yq_output)) => {
            let yq_version = String::from_utf8_lossy(&yq_output.stdout);
            ExecutionResult {
                success: false,
                output: format!("yq: {}", yq_version.trim()),
                error: Some("jq binary not found. Please install jq.".to_string()),
                execution_time_ms: execution_time,
            }
        },
        (Ok(jq_output), Err(_)) => {
            let jq_version = String::from_utf8_lossy(&jq_output.stdout);
            ExecutionResult {
                success: false,
                output: format!("jq: {}", jq_version.trim()),
                error: Some("yq binary not found. Please install yq.".to_string()),
                execution_time_ms: execution_time,
            }
        },
        (Err(_), Err(_)) => {
            ExecutionResult {
                success: false,
                output: String::new(),
                error: Some("Neither jq nor yq binaries found. Please install jq and yq.".to_string()),
                execution_time_ms: execution_time,
            }
        }
    }
}

#[tauri::command]
fn execute_jq(expression: String, payload: String) -> ExecutionResult {
    let start = std::time::Instant::now();
    
    if expression.trim().is_empty() {
        return ExecutionResult {
            success: false,
            output: String::new(),
            error: Some("Expression cannot be empty".to_string()),
            execution_time_ms: 0,
        };
    }
    
    // Handle multi-line expressions by replacing newlines with spaces
    let normalized_expression = expression.replace('\n', " ").replace('\r', " ");
    
    let result = Command::new("jq")
        .arg(&normalized_expression)
        .stdin(std::process::Stdio::piped())
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped())
        .spawn();
    
    let execution_time = start.elapsed().as_millis();
    
    match result {
        Ok(mut child) => {
            if let Some(stdin) = child.stdin.take() {
                use std::io::Write;
                let _ = std::thread::spawn(move || {
                    let mut stdin = stdin;
                    let _ = stdin.write_all(payload.as_bytes());
                });
            }
            
            match child.wait_with_output() {
                Ok(output) => {
                    if output.status.success() {
                        ExecutionResult {
                            success: true,
                            output: String::from_utf8_lossy(&output.stdout).to_string(),
                            error: None,
                            execution_time_ms: execution_time,
                        }
                    } else {
                        ExecutionResult {
                            success: false,
                            output: String::new(),
                            error: Some(String::from_utf8_lossy(&output.stderr).to_string()),
                            execution_time_ms: execution_time,
                        }
                    }
                },
                Err(e) => ExecutionResult {
                    success: false,
                    output: String::new(),
                    error: Some(format!("Failed to execute jq: {}", e)),
                    execution_time_ms: execution_time,
                }
            }
        },
        Err(e) => ExecutionResult {
            success: false,
            output: String::new(),
            error: Some(format!("Failed to start jq process: {}", e)),
            execution_time_ms: execution_time,
        }
    }
}

#[tauri::command]
fn execute_yq(expression: String, payload: String, output_format: Option<String>) -> ExecutionResult {
    let start = std::time::Instant::now();
    
    if expression.trim().is_empty() {
        return ExecutionResult {
            success: false,
            output: String::new(),
            error: Some("Expression cannot be empty".to_string()),
            execution_time_ms: 0,
        };
    }
    
    // Handle multi-line expressions by replacing newlines with spaces
    let normalized_expression = expression.replace('\n', " ").replace('\r', " ");
    
    let mut cmd = Command::new("yq");
    cmd.arg("eval")
        .arg(&normalized_expression);
    
    if let Some(format) = output_format {
        cmd.arg("--output-format").arg(format);
    }
    
    let result = cmd
        .stdin(std::process::Stdio::piped())
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped())
        .spawn();
    
    let execution_time = start.elapsed().as_millis();
    
    match result {
        Ok(mut child) => {
            if let Some(stdin) = child.stdin.take() {
                use std::io::Write;
                let _ = std::thread::spawn(move || {
                    let mut stdin = stdin;
                    let _ = stdin.write_all(payload.as_bytes());
                });
            }
            
            match child.wait_with_output() {
                Ok(output) => {
                    if output.status.success() {
                        ExecutionResult {
                            success: true,
                            output: String::from_utf8_lossy(&output.stdout).to_string(),
                            error: None,
                            execution_time_ms: execution_time,
                        }
                    } else {
                        ExecutionResult {
                            success: false,
                            output: String::new(),
                            error: Some(String::from_utf8_lossy(&output.stderr).to_string()),
                            execution_time_ms: execution_time,
                        }
                    }
                },
                Err(e) => ExecutionResult {
                    success: false,
                    output: String::new(),
                    error: Some(format!("Failed to execute yq: {}", e)),
                    execution_time_ms: execution_time,
                }
            }
        },
        Err(e) => ExecutionResult {
            success: false,
            output: String::new(),
            error: Some(format!("Failed to start yq process: {}", e)),
            execution_time_ms: execution_time,
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![check_binaries, execute_jq, execute_yq])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
