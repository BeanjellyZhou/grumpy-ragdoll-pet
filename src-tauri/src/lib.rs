use rdev::{listen, EventType};
use serde::Serialize;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, Instant};
use tauri::{
    menu::{CheckMenuItem, Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Emitter, Manager,
};

static IGNORE_CURSOR: AtomicBool = AtomicBool::new(false);

#[derive(Clone, Serialize)]
struct MousePos {
    x: f64,
    y: f64,
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            // 1. 后台线程：同时监听全局鼠标（全屏眼神追踪）+ 全局键盘（暴躁陪你打字）
            let app_handle = app.handle().clone();
            std::thread::spawn(move || {
                let mut last_mouse = Instant::now() - Duration::from_secs(1);
                let mut last_key = Instant::now() - Duration::from_secs(1);

                let _ = listen(move |event| match event.event_type {
                    EventType::MouseMove { x, y } => {
                        if last_mouse.elapsed() >= Duration::from_millis(33) {
                            last_mouse = Instant::now();
                            let _ = app_handle.emit("global-mouse", MousePos { x, y });
                        }
                    }
                    EventType::KeyPress(_) => {
                        if last_key.elapsed() >= Duration::from_millis(80) {
                            last_key = Instant::now();
                            let _ = app_handle.emit("pet-typing", ());
                        }
                    }
                    _ => {}
                });
            });

            // 2. 构建系统托盘菜单
            let feed_i = MenuItem::with_id(app, "feed", "Feed Treats", true, None::<&str>)?;
            let nap_i = MenuItem::with_id(app, "nap", "Nap Time", true, None::<&str>)?;
            let pass_through_i = CheckMenuItem::with_id(
                app,
                "pass_through",
                "Click-through Mode",
                true,
                false,
                None::<&str>,
            )?;
            let toggle_i = MenuItem::with_id(app, "toggle", "Show / Hide", true, None::<&str>)?;
            let quit_i = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;

            let menu = Menu::with_items(
                app,
                &[&feed_i, &nap_i, &pass_through_i, &toggle_i, &quit_i],
            )?;

            TrayIconBuilder::new()
                .icon(app.default_window_icon().unwrap().clone())
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| {
                    let Some(window) = app.get_webview_window("pet") else {
                        return;
                    };
                    match event.id.as_ref() {
                        "feed" => {
                            let _ = window.show();
                            let _ = app.emit("pet-action", "treats");
                        }
                        "nap" => {
                            let _ = app.emit("pet-action", "nap");
                        }
                        "pass_through" => {
                            let next = !IGNORE_CURSOR.load(Ordering::Relaxed);
                            IGNORE_CURSOR.store(next, Ordering::Relaxed);
                            let _ = window.set_ignore_cursor_events(next);
                        }
                        "toggle" => {
                            if window.is_visible().unwrap_or(false) {
                                let _ = window.hide();
                            } else {
                                let _ = window.show();
                                let _ = window.set_focus();
                            }
                        }
                        "quit" => app.exit(0),
                        _ => {}
                    }
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app = tray.app_handle();
                        if let Some(window) = app.get_webview_window("pet") {
                            if window.is_visible().unwrap_or(false) {
                                let _ = window.hide();
                            } else {
                                let _ = window.show();
                                let _ = window.set_focus();
                            }
                        }
                    }
                })
                .build(app)?;

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
