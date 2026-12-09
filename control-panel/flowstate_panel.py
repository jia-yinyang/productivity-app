import atexit
from collections import deque
import ctypes
import ctypes.wintypes as wt
import json
import os
import shutil
import socket
import subprocess
import sys
import threading
import time
import tkinter as tk
from tkinter import scrolledtext
import urllib.error
import urllib.request
import webbrowser

# ─── Paths & Constants ───────────────────────────────────────────────────────
PANEL_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_DIR = os.path.abspath(os.path.join(PANEL_DIR, ".."))
ICON_PATH = os.path.join(PANEL_DIR, "flowstate.ico")
LOG_FILE = os.path.join(PANEL_DIR, "panel.log")
SETTINGS_PATH = os.path.join(PANEL_DIR, "settings.json")
DIST_INDEX_PATH = os.path.join(PROJECT_DIR, "dist", "index.html")
SERVER_ENTRY = os.path.join("src", "server", "server.js")

APP_PORT = 3001
APP_URL = f"http://127.0.0.1:{APP_PORT}"
STATUS_URL = f"{APP_URL}/__status"
SHUTDOWN_URL = f"{APP_URL}/__shutdown"

CREATE_NO_WINDOW = 0x08000000
BELOW_NORMAL_PRIORITY_CLASS = 0x00004000
WIN_SPAWN_FLAGS = (CREATE_NO_WINDOW | BELOW_NORMAL_PRIORITY_CLASS) if sys.platform == "win32" else 0

STATUS_POLL_MS = 5000
LOG_POLL_MS = 250
MAX_LOG_LINES = 250

MEMORY_OPTIONS = [100, 128, 256, 384, 512, 768, 1024]
IDLE_OPTIONS = [
    ("Off", 0),
    ("5 min", 5),
    ("15 min", 15),
    ("30 min", 30),
]

DEFAULT_SETTINGS = {
    "memory_limit_mb": 256,
    "idle_timeout_min": 15,
    "stop_on_exit": True,
    "bg_checks_enabled": True,
}

# ─── Theme Tokens (Matching FlowState Copper Charcoal UI) ────────────────────
BG = "#111318"
SURFACE = "#161920"
SURFACE_HOVER = "#232834"
BORDER = "#343B4A"
TEXT = "#F3F4F6"
MUTED = "#9CA3AF"
ACCENT = "#E08A3C"
ACCENT_HOVER = "#EB9B52"
ACCENT_INK = "#0C0D10"
ACCENT_BORDER = "#F0A868"
EMERALD = "#34D399"
EMERALD_BG = "#11261E"
ROSE = "#F87171"
ROSE_BG = "#2A1619"
ROSE_BORDER = "#6E2B31"
AMBER = "#FBBF24"

WINDOW_TITLE = "FlowState Control Panel"
APP_USER_MODEL_ID = "FlowState.ControlPanel.1"
MUTEX_NAME = "Local\\FlowStateControlPanelSingleInstance"
COLLAPSED_W = 470
COLLAPSED_H = 440
EXPANDED_H = 610

_MUTEX_HANDLE = None


class WinJobLimiter:
    """Enforces OS-level process-tree memory limits and kill-on-close on Windows."""

    JOB_OBJECT_LIMIT_JOB_MEMORY = 0x00000800
    JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE = 0x00002000

    def __init__(self, limit_mb: int = 256, kill_on_close: bool = True):
        self.limit_mb = limit_mb
        self.kill_on_close = kill_on_close
        self.h_job = None
        self._kernel32 = None
        self._psapi = None

        if sys.platform != "win32":
            return

        try:
            k32 = ctypes.WinDLL("kernel32", use_last_error=True)
            ps = ctypes.WinDLL("psapi", use_last_error=True)

            k32.CreateJobObjectW.argtypes = [wt.LPVOID, wt.LPCWSTR]
            k32.CreateJobObjectW.restype = wt.HANDLE
            k32.SetInformationJobObject.argtypes = [wt.HANDLE, wt.INT, wt.LPVOID, wt.DWORD]
            k32.SetInformationJobObject.restype = wt.BOOL
            k32.QueryInformationJobObject.argtypes = [
                wt.HANDLE, wt.INT, wt.LPVOID, wt.DWORD, ctypes.POINTER(wt.DWORD)
            ]
            k32.QueryInformationJobObject.restype = wt.BOOL
            k32.AssignProcessToJobObject.argtypes = [wt.HANDLE, wt.HANDLE]
            k32.AssignProcessToJobObject.restype = wt.BOOL
            k32.OpenProcess.argtypes = [wt.DWORD, wt.BOOL, wt.DWORD]
            k32.OpenProcess.restype = wt.HANDLE
            k32.CloseHandle.argtypes = [wt.HANDLE]
            k32.CloseHandle.restype = wt.BOOL

            class PROCESS_MEMORY_COUNTERS(ctypes.Structure):
                _fields_ = [
                    ("cb", wt.DWORD),
                    ("PageFaultCount", wt.DWORD),
                    ("PeakWorkingSetSize", ctypes.c_size_t),
                    ("WorkingSetSize", ctypes.c_size_t),
                    ("QuotaPeakPagedPoolUsage", ctypes.c_size_t),
                    ("QuotaPagedPoolUsage", ctypes.c_size_t),
                    ("QuotaPeakNonPagedPoolUsage", ctypes.c_size_t),
                    ("QuotaNonPagedPoolUsage", ctypes.c_size_t),
                    ("PagefileUsage", ctypes.c_size_t),
                    ("PeakPagefileUsage", ctypes.c_size_t),
                ]

            ps.GetProcessMemoryInfo.argtypes = [
                wt.HANDLE, ctypes.POINTER(PROCESS_MEMORY_COUNTERS), wt.DWORD
            ]
            ps.GetProcessMemoryInfo.restype = wt.BOOL

            self._kernel32 = k32
            self._psapi = ps
            self._pmc_cls = PROCESS_MEMORY_COUNTERS
            self.h_job = k32.CreateJobObjectW(None, None)
            if self.h_job:
                self.update_limits(limit_mb, kill_on_close)
        except Exception:
            self.h_job = None

    def update_limits(self, limit_mb: int, kill_on_close: bool):
        self.limit_mb = max(100, min(1024, int(limit_mb)))
        self.kill_on_close = bool(kill_on_close)
        if not self.h_job or not self._kernel32:
            return

        class JOBOBJECT_BASIC_LIMIT_INFORMATION(ctypes.Structure):
            _fields_ = [
                ("PerProcessUserTimeLimit", ctypes.c_int64),
                ("PerJobUserTimeLimit", ctypes.c_int64),
                ("LimitFlags", wt.DWORD),
                ("MinimumWorkingSetSize", ctypes.c_size_t),
                ("MaximumWorkingSetSize", ctypes.c_size_t),
                ("ActiveProcessLimit", wt.DWORD),
                ("Affinity", ctypes.c_size_t),
                ("PriorityClass", wt.DWORD),
                ("SchedulingClass", wt.DWORD),
            ]

        class IO_COUNTERS(ctypes.Structure):
            _fields_ = [
                (n, ctypes.c_uint64)
                for n in (
                    "ReadOperationCount",
                    "WriteOperationCount",
                    "OtherOperationCount",
                    "ReadTransferCount",
                    "WriteTransferCount",
                    "OtherTransferCount",
                )
            ]

        class JOBOBJECT_EXTENDED_LIMIT_INFORMATION(ctypes.Structure):
            _fields_ = [
                ("BasicLimitInformation", JOBOBJECT_BASIC_LIMIT_INFORMATION),
                ("IoInfo", IO_COUNTERS),
                ("ProcessMemoryLimit", ctypes.c_size_t),
                ("JobMemoryLimit", ctypes.c_size_t),
                ("PeakProcessMemoryUsed", ctypes.c_size_t),
                ("PeakJobMemoryUsed", ctypes.c_size_t),
            ]

        flags = self.JOB_OBJECT_LIMIT_JOB_MEMORY
        if self.kill_on_close:
            flags |= self.JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE

        info = JOBOBJECT_EXTENDED_LIMIT_INFORMATION()
        info.BasicLimitInformation.LimitFlags = flags
        info.JobMemoryLimit = int(self.limit_mb) * 1024 * 1024
        self._kernel32.SetInformationJobObject(
            self.h_job, 9, ctypes.byref(info), ctypes.sizeof(info)
        )

    def assign(self, proc: subprocess.Popen) -> bool:
        if not self.h_job or not self._kernel32 or proc is None:
            return False
        try:
            return bool(self._kernel32.AssignProcessToJobObject(self.h_job, int(proc._handle)))
        except Exception:
            return False

    def get_total_rss_mb(self) -> float:
        if not self.h_job or not self._kernel32 or not self._psapi:
            return 0.0

        class PID_LIST(ctypes.Structure):
            _fields_ = [
                ("NumberOfAssignedProcesses", wt.DWORD),
                ("NumberOfProcessIdsInList", wt.DWORD),
                ("ProcessIdList", ctypes.c_size_t * 64),
            ]

        try:
            pids = PID_LIST()
            if not self._kernel32.QueryInformationJobObject(
                self.h_job, 3, ctypes.byref(pids), ctypes.sizeof(pids), None
            ):
                return 0.0
            total_bytes = 0
            count = min(int(pids.NumberOfProcessIdsInList), 64)
            for i in range(count):
                h_proc = self._kernel32.OpenProcess(
                    0x0400 | 0x0010, False, int(pids.ProcessIdList[i])
                )
                if h_proc:
                    try:
                        pmc = self._pmc_cls()
                        pmc.cb = ctypes.sizeof(pmc)
                        if self._psapi.GetProcessMemoryInfo(h_proc, ctypes.byref(pmc), pmc.cb):
                            total_bytes += (pmc.PagefileUsage or pmc.WorkingSetSize)
                    finally:
                        self._kernel32.CloseHandle(h_proc)
            return total_bytes / (1024 * 1024)
        except Exception:
            return 0.0

    def close(self):
        if self.h_job and self._kernel32:
            try:
                self._kernel32.CloseHandle(self.h_job)
            except Exception:
                pass
            self.h_job = None


def acquire_single_instance_or_focus():
    global _MUTEX_HANDLE
    if sys.platform != "win32":
        return True
    try:
        kernel32 = ctypes.windll.kernel32
        user32 = ctypes.windll.user32
        _MUTEX_HANDLE = kernel32.CreateMutexW(None, False, MUTEX_NAME)
        if kernel32.GetLastError() == 183:
            hwnd = user32.FindWindowW(None, WINDOW_TITLE)
            if hwnd:
                user32.ShowWindow(hwnd, 9)
                user32.SetForegroundWindow(hwnd)
            return False
    except Exception:
        pass
    return True


def setup_windows_shell():
    if sys.platform != "win32":
        return
    try:
        ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID(APP_USER_MODEL_ID)
    except Exception:
        pass
    try:
        ctypes.windll.shcore.SetProcessDpiAwareness(1)
    except Exception:
        try:
            ctypes.windll.user32.SetProcessDPIAware()
        except Exception:
            pass


def load_settings():
    data = dict(DEFAULT_SETTINGS)
    try:
        if os.path.isfile(SETTINGS_PATH):
            with open(SETTINGS_PATH, "r", encoding="utf-8") as f:
                loaded = json.load(f)
            if isinstance(loaded, dict):
                mem = loaded.get("memory_limit_mb")
                if isinstance(mem, int) and 100 <= mem <= 1024:
                    data["memory_limit_mb"] = mem
                idle = loaded.get("idle_timeout_min")
                if isinstance(idle, int) and idle >= 0:
                    data["idle_timeout_min"] = idle
                for key in ("stop_on_exit", "bg_checks_enabled"):
                    if isinstance(loaded.get(key), bool):
                        data[key] = loaded[key]
    except Exception:
        pass
    return data


def save_settings(settings):
    try:
        os.makedirs(PANEL_DIR, exist_ok=True)
        with open(SETTINGS_PATH, "w", encoding="utf-8") as f:
            json.dump(settings, f, indent=2)
    except Exception:
        pass


def is_port_open(port, host="127.0.0.1", timeout=0.25):
    try:
        with socket.create_connection((host, port), timeout=timeout):
            return True
    except OSError:
        return False


def fetch_app_status(timeout=0.45):
    try:
        req = urllib.request.Request(STATUS_URL, method="GET")
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            if resp.status == 200:
                payload = json.loads(resp.read().decode("utf-8"))
                return True, payload if isinstance(payload, dict) else None
    except (urllib.error.URLError, TimeoutError, ValueError, OSError):
        pass
    if is_port_open(APP_PORT, timeout=0.2):
        return True, None
    return False, None


def find_node_exe():
    return shutil.which("node") or shutil.which("node.exe")


def find_npm_cmd():
    return shutil.which("npm.cmd") or shutil.which("npm")


def find_app_browser():
    candidates = [
        shutil.which("msedge"),
        shutil.which("chrome"),
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        os.path.expandvars(r"%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"),
        os.path.expandvars(r"%LOCALAPPDATA%\Microsoft\Edge\Application\msedge.exe"),
    ]
    for path in candidates:
        if path and os.path.isfile(path):
            return path
    return None


def kill_port_listeners(ports):
    if sys.platform != "win32":
        return
    try:
        out = subprocess.check_output(
            ["netstat", "-aon"],
            creationflags=CREATE_NO_WINDOW,
            text=True,
            stderr=subprocess.DEVNULL,
        )
        pids = set()
        for line in out.splitlines():
            parts = line.split()
            if len(parts) >= 5 and parts[3] == "LISTENING":
                local_addr = parts[1]
                for p in ports:
                    if local_addr.endswith(f":{p}"):
                        try:
                            pid = int(parts[4])
                            if pid > 0:
                                pids.add(pid)
                        except ValueError:
                            pass
        for pid in pids:
            subprocess.run(
                ["taskkill", "/PID", str(pid), "/T", "/F"],
                creationflags=CREATE_NO_WINDOW,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
    except Exception:
        pass


class FlatButton(tk.Label):
    def __init__(
        self,
        parent,
        text,
        command,
        bg=SURFACE_HOVER,
        hover_bg="#2C3240",
        fg=TEXT,
        border=BORDER,
        font=("Segoe UI", 9, "bold"),
        padx=12,
        pady=7,
        **kwargs,
    ):
        super().__init__(
            parent,
            text=text,
            bg=bg,
            fg=fg,
            font=font,
            padx=padx,
            pady=pady,
            cursor="hand2",
            highlightthickness=1,
            highlightbackground=border,
            highlightcolor=border,
            **kwargs,
        )
        self._bg = bg
        self._hover_bg = hover_bg
        self._fg = fg
        self._border = border
        self._command = command
        self._enabled = True

        self.bind("<Enter>", self._on_enter)
        self.bind("<Leave>", self._on_leave)
        self.bind("<Button-1>", self._on_click)

    def _on_enter(self, _):
        if self._enabled:
            self.configure(bg=self._hover_bg)

    def _on_leave(self, _):
        self.configure(bg=self._bg)

    def _on_click(self, _):
        if self._enabled and self._command:
            self._command()

    def set_enabled(self, enabled):
        self._enabled = enabled
        self.configure(
            cursor="hand2" if enabled else "arrow",
            fg=self._fg if enabled else MUTED,
        )

    def set_style(self, text=None, bg=None, hover_bg=None, fg=None, border=None):
        if text is not None:
            self.configure(text=text)
        if bg is not None:
            self._bg = bg
            self.configure(bg=bg)
        if hover_bg is not None:
            self._hover_bg = hover_bg
        if fg is not None:
            self._fg = fg
            self.configure(fg=fg)
        if border is not None:
            self._border = border
            self.configure(highlightbackground=border, highlightcolor=border)


class FlowStateControlPanel:
    def __init__(self, root):
        self.root = root
        self.root.title(WINDOW_TITLE)
        self.root.configure(bg=BG)
        self.root.resizable(False, False)

        if os.path.isfile(ICON_PATH):
            try:
                self.root.iconbitmap(ICON_PATH)
            except Exception:
                pass

        self.settings = load_settings()
        self.server_proc = None
        self.job_limiter = WinJobLimiter(
            limit_mb=self.settings["memory_limit_mb"],
            kill_on_close=self.settings["stop_on_exit"],
        )

        self._log_buffer = deque(maxlen=MAX_LOG_LINES)
        self._log_lock = threading.Lock()
        self._log_dirty = False
        self._log_timer = None
        self._status_timer = None
        self._status_inflight = False

        self.logs_visible = False
        self.is_starting = False
        self.is_building = False
        self._is_mapped = True
        self._closing = False

        self.mem_var = tk.StringVar(value=f"{self.settings['memory_limit_mb']} MB")
        idle_label = next(
            (lbl for lbl, val in IDLE_OPTIONS if val == self.settings["idle_timeout_min"]),
            "15 min",
        )
        self.idle_var = tk.StringVar(value=idle_label)
        self.stop_on_exit_var = tk.BooleanVar(value=self.settings["stop_on_exit"])
        self.bg_checks_enabled = self.settings["bg_checks_enabled"]

        self._build_ui()
        self._center_window(COLLAPSED_W, COLLAPSED_H)
        self._update_checks_ui()
        self.refresh_status_once()

        if self.bg_checks_enabled:
            self._schedule_status_poll()

        self.root.bind("<Unmap>", self._on_unmap)
        self.root.bind("<Map>", self._on_map)
        self.root.protocol("WM_DELETE_WINDOW", self._on_close)
        atexit.register(self._atexit_cleanup)

    def _center_window(self, width, height):
        self.root.update_idletasks()
        sw = self.root.winfo_screenwidth()
        sh = self.root.winfo_screenheight()
        x = (sw - width) // 2
        y = (sh - height) // 2
        self.root.geometry(f"{width}x{height}+{x}+{y}")

    def _style_option_menu(self, menu_widget):
        menu_widget.configure(
            bg=SURFACE_HOVER,
            fg=TEXT,
            activebackground="#2E3443",
            activeforeground=TEXT,
            highlightthickness=1,
            highlightbackground=BORDER,
            bd=0,
            relief="flat",
            font=("Segoe UI", 8, "bold"),
            cursor="hand2",
        )
        menu_widget["menu"].configure(
            bg=SURFACE,
            fg=TEXT,
            activebackground=ACCENT,
            activeforeground=ACCENT_INK,
            bd=0,
            font=("Segoe UI", 8),
        )

    def _build_ui(self):
        container = tk.Frame(self.root, bg=BG, padx=16, pady=14)
        container.pack(fill="both", expand=True)

        # Header
        header = tk.Frame(container, bg=BG)
        header.pack(fill="x", pady=(0, 12))

        title_col = tk.Frame(header, bg=BG)
        title_col.pack(side="left")

        tk.Label(
            title_col,
            text="FlowState Control Panel",
            bg=BG,
            fg=TEXT,
            font=("Segoe UI", 13, "bold"),
        ).pack(anchor="w")

        tk.Label(
            title_col,
            text=f"Production Server | {APP_URL}",
            bg=BG,
            fg=MUTED,
            font=("Segoe UI", 8),
        ).pack(anchor="w", pady=(2, 0))

        self.overall_badge = tk.Label(
            header,
            text="CHECKING",
            bg=SURFACE,
            fg=MUTED,
            font=("Segoe UI", 8, "bold"),
            padx=10,
            pady=4,
            highlightthickness=1,
            highlightbackground=BORDER,
        )
        self.overall_badge.pack(side="right", anchor="center")

        # Telemetry Card
        status_card = tk.Frame(
            container,
            bg=SURFACE,
            padx=12,
            pady=10,
            highlightthickness=1,
            highlightbackground=BORDER,
        )
        status_card.pack(fill="x", pady=(0, 10))

        row = tk.Frame(status_card, bg=SURFACE)
        row.pack(fill="x")

        self.app_dot = tk.Canvas(row, width=10, height=10, bg=SURFACE, highlightthickness=0)
        self.app_dot.pack(side="left", padx=(0, 8))
        self.app_dot.create_oval(1, 1, 9, 9, fill=MUTED, outline="", tags="dot")

        tk.Label(
            row, text="FlowState Server", bg=SURFACE, fg=TEXT, font=("Segoe UI", 9, "bold")
        ).pack(side="left")

        tk.Label(
            row, text=f"  127.0.0.1:{APP_PORT}", bg=SURFACE, fg=MUTED, font=("Consolas", 8)
        ).pack(side="left")

        self.ram_label = tk.Label(
            row,
            text=f"RAM: 0 / {self.settings['memory_limit_mb']} MB",
            bg=SURFACE,
            fg=MUTED,
            font=("Consolas", 8, "bold"),
        )
        self.ram_label.pack(side="right")

        # Resource Limits & Background Checks Card
        limits_card = tk.Frame(
            container,
            bg=SURFACE,
            padx=12,
            pady=10,
            highlightthickness=1,
            highlightbackground=BORDER,
        )
        limits_card.pack(fill="x", pady=(0, 10))

        row1 = tk.Frame(limits_card, bg=SURFACE)
        row1.pack(fill="x", pady=(0, 8))

        mem_col = tk.Frame(row1, bg=SURFACE)
        mem_col.pack(side="left", fill="x", expand=True)
        tk.Label(
            mem_col, text="Memory Limit", bg=SURFACE, fg=MUTED, font=("Segoe UI", 8)
        ).pack(anchor="w", pady=(0, 2))
        mem_menu = tk.OptionMenu(
            mem_col,
            self.mem_var,
            *[f"{m} MB" for m in MEMORY_OPTIONS],
            command=self._on_memory_change,
        )
        self._style_option_menu(mem_menu)
        mem_menu.pack(fill="x", padx=(0, 6))

        idle_col = tk.Frame(row1, bg=SURFACE)
        idle_col.pack(side="left", fill="x", expand=True)
        tk.Label(
            idle_col, text="Idle Auto-Stop", bg=SURFACE, fg=MUTED, font=("Segoe UI", 8)
        ).pack(anchor="w", pady=(0, 2))
        idle_menu = tk.OptionMenu(
            idle_col,
            self.idle_var,
            *[lbl for lbl, _ in IDLE_OPTIONS],
            command=self._on_idle_change,
        )
        self._style_option_menu(idle_menu)
        idle_menu.pack(fill="x", padx=(6, 0))

        row2 = tk.Frame(limits_card, bg=SURFACE)
        row2.pack(fill="x", pady=(0, 6))

        self.checks_btn = FlatButton(
            row2,
            text="Stop Checks",
            command=self.toggle_bg_checks,
            bg=SURFACE_HOVER,
            hover_bg="#2C3240",
            fg=EMERALD,
            border=BORDER,
            font=("Segoe UI", 8, "bold"),
            padx=10,
            pady=4,
        )
        self.checks_btn.pack(side="left")

        self.refresh_btn = FlatButton(
            row2,
            text="Refresh",
            command=self.manual_refresh,
            bg=SURFACE_HOVER,
            hover_bg="#2C3240",
            fg=TEXT,
            border=BORDER,
            font=("Segoe UI", 8, "bold"),
            padx=10,
            pady=4,
        )
        self.refresh_btn.pack(side="left", padx=(6, 0))

        self.checks_hint_lbl = tk.Label(
            row2, text="Checks: 5s", bg=SURFACE, fg=MUTED, font=("Segoe UI", 8)
        )
        self.checks_hint_lbl.pack(side="right")

        row3 = tk.Frame(limits_card, bg=SURFACE)
        row3.pack(fill="x")

        tk.Checkbutton(
            row3,
            text="Stop server on close",
            variable=self.stop_on_exit_var,
            command=self._on_toggle_setting,
            bg=SURFACE,
            fg=MUTED,
            activebackground=SURFACE,
            activeforeground=TEXT,
            selectcolor=BG,
            font=("Segoe UI", 8),
            bd=0,
            highlightthickness=0,
            cursor="hand2",
        ).pack(side="left")

        # Server Controls
        server_row = tk.Frame(container, bg=BG)
        server_row.pack(fill="x", pady=(0, 8))

        self.server_btn = FlatButton(
            server_row,
            text="Start Server",
            command=self.toggle_server,
            bg=ACCENT,
            hover_bg=ACCENT_HOVER,
            fg=ACCENT_INK,
            border=ACCENT_BORDER,
            font=("Segoe UI", 10, "bold"),
            pady=8,
        )
        self.server_btn.pack(side="left", fill="x", expand=True)

        self.restart_btn = FlatButton(
            server_row,
            text="Restart",
            command=self.restart_server,
            bg=SURFACE,
            hover_bg=SURFACE_HOVER,
            fg=TEXT,
            border=BORDER,
            font=("Segoe UI", 9, "bold"),
            padx=14,
            pady=8,
        )
        self.restart_btn.pack(side="left", padx=(8, 0))

        # Interface Launchers
        launch_row = tk.Frame(container, bg=BG)
        launch_row.pack(fill="x", pady=(0, 10))

        self.browser_btn = FlatButton(
            launch_row,
            text="Open in Browser",
            command=lambda: self.open_ui(app_mode=False),
            bg=SURFACE,
            hover_bg=SURFACE_HOVER,
            fg=TEXT,
            border=BORDER,
            font=("Segoe UI", 9, "bold"),
            pady=8,
        )
        self.browser_btn.pack(side="left", fill="x", expand=True)

        self.app_btn = FlatButton(
            launch_row,
            text="Open as App",
            command=lambda: self.open_ui(app_mode=True),
            bg=SURFACE,
            hover_bg=SURFACE_HOVER,
            fg=TEXT,
            border=BORDER,
            font=("Segoe UI", 9, "bold"),
            pady=8,
        )
        self.app_btn.pack(side="left", fill="x", expand=True, padx=(8, 0))

        # Footer Row
        footer = tk.Frame(container, bg=BG)
        footer.pack(fill="x")

        self.message_lbl = tk.Label(
            footer, text="Ready.", bg=BG, fg=MUTED, font=("Segoe UI", 8), anchor="w"
        )
        self.message_lbl.pack(side="left", fill="x", expand=True)

        self.logs_toggle = tk.Label(
            footer, text="Show Logs v", bg=BG, fg=MUTED, font=("Segoe UI", 8, "bold"), cursor="hand2"
        )
        self.logs_toggle.pack(side="right")
        self.logs_toggle.bind("<Button-1>", lambda _: self.toggle_logs())
        self.logs_toggle.bind("<Enter>", lambda _: self.logs_toggle.configure(fg=TEXT))
        self.logs_toggle.bind("<Leave>", lambda _: self.logs_toggle.configure(fg=MUTED))

        self.rebuild_lbl = tk.Label(
            footer, text="Rebuild", bg=BG, fg=MUTED, font=("Segoe UI", 8, "bold"), cursor="hand2", padx=8
        )
        self.rebuild_lbl.pack(side="right")
        self.rebuild_lbl.bind("<Button-1>", lambda _: self.rebuild_app())
        self.rebuild_lbl.bind("<Enter>", lambda _: self.rebuild_lbl.configure(fg=TEXT))
        self.rebuild_lbl.bind("<Leave>", lambda _: self.rebuild_lbl.configure(fg=MUTED))

        self.electron_lbl = tk.Label(
            footer, text="Open Electron", bg=BG, fg=MUTED, font=("Segoe UI", 8, "bold"), cursor="hand2", padx=6
        )
        self.electron_lbl.pack(side="right")
        self.electron_lbl.bind("<Button-1>", lambda _: self.open_electron())
        self.electron_lbl.bind("<Enter>", lambda _: self.electron_lbl.configure(fg=TEXT))
        self.electron_lbl.bind("<Leave>", lambda _: self.electron_lbl.configure(fg=MUTED))

        # Collapsible Logs Frame
        self.log_frame = tk.Frame(
            container,
            bg=SURFACE,
            highlightthickness=1,
            highlightbackground=BORDER,
        )
        self.log_text = scrolledtext.ScrolledText(
            self.log_frame,
            height=9,
            bg=SURFACE,
            fg=MUTED,
            font=("Consolas", 8),
            relief="flat",
            borderwidth=0,
            state="disabled",
            wrap="word",
        )
        self.log_text.pack(fill="both", expand=True, padx=6, pady=6)

    def _set_dot(self, canvas, color):
        canvas.itemconfig("dot", fill=color)

    def _persist_settings(self):
        self.settings["memory_limit_mb"] = int(self.mem_var.get().split()[0])
        self.settings["idle_timeout_min"] = next(
            (val for lbl, val in IDLE_OPTIONS if lbl == self.idle_var.get()), 15
        )
        self.settings["stop_on_exit"] = bool(self.stop_on_exit_var.get())
        self.settings["bg_checks_enabled"] = bool(self.bg_checks_enabled)
        save_settings(self.settings)

    def _on_memory_change(self, _value):
        self._persist_settings()
        limit_mb = self.settings["memory_limit_mb"]
        self.job_limiter.update_limits(limit_mb, self.settings["stop_on_exit"])
        self.message_lbl.configure(
            text=f"Memory limit updated to {limit_mb} MB.", fg=MUTED
        )
        self.refresh_status_once()

    def _on_idle_change(self, _value):
        self._persist_settings()
        idle = self.settings["idle_timeout_min"]
        msg = "Idle auto-stop disabled." if idle == 0 else f"Idle auto-stop set to {idle}m."
        self.message_lbl.configure(text=msg, fg=MUTED)

    def _on_toggle_setting(self):
        self._persist_settings()
        self.job_limiter.update_limits(
            self.settings["memory_limit_mb"], self.settings["stop_on_exit"]
        )

    def _update_checks_ui(self):
        if self.bg_checks_enabled:
            self.checks_btn.set_style(
                text="Stop Checks", bg=SURFACE_HOVER, hover_bg="#2C3240", fg=EMERALD, border=BORDER
            )
            self.checks_hint_lbl.configure(text="Checks: 5s", fg=MUTED)
        else:
            self.checks_btn.set_style(
                text="Start Checks", bg=ROSE_BG, hover_bg="#3A1D22", fg=ROSE, border=ROSE_BORDER
            )
            self.checks_hint_lbl.configure(text="Checks: Paused", fg=AMBER)

    def toggle_bg_checks(self):
        self.bg_checks_enabled = not self.bg_checks_enabled
        self._persist_settings()
        self._update_checks_ui()

        if self.bg_checks_enabled:
            self.message_lbl.configure(text="Background checks resumed (every 5s).", fg=MUTED)
            self.refresh_status_once()
            self._schedule_status_poll()
        else:
            if self._status_timer is not None:
                try:
                    self.root.after_cancel(self._status_timer)
                except Exception:
                    pass
                self._status_timer = None
            self.message_lbl.configure(text="Background checks paused.", fg=AMBER)

    def manual_refresh(self):
        self.message_lbl.configure(text="Checking server status...", fg=MUTED)
        self.refresh_status_once()

    def _on_unmap(self, event):
        if event.widget is self.root:
            self._is_mapped = False
            if self._status_timer is not None:
                try:
                    self.root.after_cancel(self._status_timer)
                except Exception:
                    pass
                self._status_timer = None

    def _on_map(self, event):
        if event.widget is self.root and not self._is_mapped:
            self._is_mapped = True
            if self.bg_checks_enabled:
                self.refresh_status_once()
                self._schedule_status_poll()

    def _schedule_status_poll(self):
        if self._closing or not self.bg_checks_enabled or not self._is_mapped:
            return
        if self._status_timer is not None:
            try:
                self.root.after_cancel(self._status_timer)
            except Exception:
                pass
        self._status_timer = self.root.after(STATUS_POLL_MS, self._poll_status_tick)

    def _poll_status_tick(self):
        self._status_timer = None
        if self._closing or not self.bg_checks_enabled or not self._is_mapped:
            return
        self.refresh_status_once()
        self._schedule_status_poll()

    def refresh_status_once(self):
        if self._status_inflight or self._closing:
            return
        self._status_inflight = True

        def worker():
            app_up, status_data = fetch_app_status()
            rss_mb = 0.0
            if app_up:
                rss_mb = self.job_limiter.get_total_rss_mb()
                if rss_mb <= 0 and status_data:
                    rss_mb = float(status_data.get("memoryMB") or status_data.get("rssMB") or 0.0)
            if not self._closing:
                self.root.after(0, lambda: self._apply_status(app_up, status_data, rss_mb))

        threading.Thread(target=worker, daemon=True).start()

    def _apply_status(self, app_up, status_data, rss_mb):
        self._status_inflight = False
        if self._closing:
            return

        limit_mb = self.settings["memory_limit_mb"]
        max_mb = (
            int(status_data.get("maxMemoryMB", limit_mb))
            if status_data and "maxMemoryMB" in status_data
            else limit_mb
        )

        if self.is_building:
            self._set_dot(self.app_dot, AMBER)
            self.ram_label.configure(text=f"Building... | Cap {limit_mb} MB", fg=AMBER)
            self.overall_badge.configure(text="BUILDING", bg=SURFACE, fg=AMBER, highlightbackground=BORDER)
            self.server_btn.set_style(text="Building...", bg=SURFACE_HOVER, hover_bg=SURFACE_HOVER, fg=AMBER, border=BORDER)
            self.restart_btn.set_enabled(False)
        elif self.is_starting:
            self._set_dot(self.app_dot, AMBER)
            self.ram_label.configure(text=f"Starting... | Cap {limit_mb} MB", fg=AMBER)
            self.overall_badge.configure(text="STARTING", bg=SURFACE, fg=AMBER, highlightbackground=BORDER)
            self.server_btn.set_style(text="Starting...", bg=SURFACE_HOVER, hover_bg=SURFACE_HOVER, fg=AMBER, border=BORDER)
            self.restart_btn.set_enabled(False)
        elif app_up:
            self._set_dot(self.app_dot, EMERALD)
            if rss_mb > 0:
                ratio = rss_mb / max(1, max_mb)
                color = ROSE if ratio >= 0.9 else (AMBER if ratio >= 0.75 else EMERALD)
                self.ram_label.configure(text=f"RAM: {rss_mb:.1f} / {max_mb} MB", fg=color)
            else:
                self.ram_label.configure(text=f"RAM: -- / {max_mb} MB", fg=EMERALD)
            self.overall_badge.configure(text="ONLINE", bg=EMERALD_BG, fg=EMERALD, highlightbackground="#1E4D3B")
            self.server_btn.set_style(text="Stop Server", bg=ROSE_BG, hover_bg="#3A1D22", fg=ROSE, border=ROSE_BORDER)
            self.restart_btn.set_enabled(True)
        else:
            self._set_dot(self.app_dot, MUTED)
            self.ram_label.configure(text=f"RAM: 0 / {limit_mb} MB", fg=MUTED)
            self.overall_badge.configure(text="OFFLINE", bg=SURFACE, fg=MUTED, highlightbackground=BORDER)
            self.server_btn.set_style(text="Start Server", bg=ACCENT, hover_bg=ACCENT_HOVER, fg=ACCENT_INK, border=ACCENT_BORDER)
            self.restart_btn.set_enabled(False)

    def _append_log(self, line):
        with self._log_lock:
            self._log_buffer.append(line)
            self._log_dirty = True

    def _poll_logs(self):
        if self._closing or not self.logs_visible:
            self._log_timer = None
            return
        lines_snapshot = None
        with self._log_lock:
            if self._log_dirty:
                lines_snapshot = list(self._log_buffer)
                self._log_dirty = False
        if lines_snapshot is not None:
            self.log_text.configure(state="normal")
            self.log_text.delete("1.0", "end")
            self.log_text.insert("end", "\n".join(lines_snapshot) + "\n")
            self.log_text.see("end")
            self.log_text.configure(state="disabled")
        self._log_timer = self.root.after(LOG_POLL_MS, self._poll_logs)

    def _stream_output(self, proc, prefix):
        try:
            if proc.stdout:
                for line in iter(proc.stdout.readline, ""):
                    if not line:
                        break
                    self._append_log(f"[{prefix}] {line.rstrip()}")
        except Exception:
            pass

    def _run_build_sync(self):
        npm_cmd = find_npm_cmd()
        if not npm_cmd:
            raise RuntimeError("npm was not found on PATH.")
        self.is_building = True
        self.root.after(0, lambda: self.message_lbl.configure(text="Building production bundle...", fg=AMBER))
        self.root.after(0, self.refresh_status_once)
        self._append_log("[build] Running npm.cmd run build...")

        proc = subprocess.Popen(
            [npm_cmd, "run", "build"],
            cwd=PROJECT_DIR,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            creationflags=WIN_SPAWN_FLAGS,
        )
        self._stream_output(proc, "build")
        rc = proc.wait()
        self.is_building = False
        if rc != 0:
            raise RuntimeError(f"Production build failed (exit {rc}). Check Logs.")
        self._append_log("[build] Production build complete.")

    def _start_servers_async(self, on_ready=None):
        if self.is_starting or self.is_building:
            return
        self._persist_settings()
        self.is_starting = True
        limit_mb = self.settings["memory_limit_mb"]
        idle_min = self.settings["idle_timeout_min"]
        self.job_limiter.update_limits(limit_mb, self.settings["stop_on_exit"])
        self.message_lbl.configure(text=f"Starting server (cap {limit_mb} MB)...", fg=AMBER)
        self.refresh_status_once()

        def worker():
            try:
                node_exe = find_node_exe()
                if not node_exe:
                    raise RuntimeError("Node.js was not found on PATH.")

                if not os.path.isfile(DIST_INDEX_PATH):
                    self._run_build_sync()

                env = os.environ.copy()
                env["NODE_ENV"] = "production"
                env["HOST"] = "127.0.0.1"
                env["PORT"] = str(APP_PORT)
                env["MAX_MEMORY_MB"] = str(limit_mb)
                env["IDLE_TIMEOUT_MIN"] = str(idle_min)

                heap_mb = max(80, int(limit_mb * 0.7))

                if not is_port_open(APP_PORT):
                    self._append_log(
                        f"[panel] Starting {SERVER_ENTRY} (heap={heap_mb}MB, maxRSS={limit_mb}MB, idle={idle_min}m)..."
                    )
                    self.server_proc = subprocess.Popen(
                        [node_exe, f"--max-old-space-size={heap_mb}", SERVER_ENTRY],
                        cwd=PROJECT_DIR,
                        env=env,
                        stdout=subprocess.PIPE,
                        stderr=subprocess.STDOUT,
                        text=True,
                        creationflags=WIN_SPAWN_FLAGS,
                    )
                    self.job_limiter.assign(self.server_proc)
                    threading.Thread(
                        target=self._stream_output, args=(self.server_proc, "app"), daemon=True
                    ).start()

                deadline = time.time() + 15
                while time.time() < deadline:
                    if is_port_open(APP_PORT):
                        break
                    if self.server_proc and self.server_proc.poll() is not None:
                        break
                    time.sleep(0.2)

                self.is_starting = False
                if is_port_open(APP_PORT):
                    self.root.after(0, self.refresh_status_once)
                    self.root.after(
                        0, lambda: self.message_lbl.configure(text=f"Ready at {APP_URL}", fg=EMERALD)
                    )
                    if on_ready:
                        self.root.after(0, on_ready)
                else:
                    self.root.after(0, self.refresh_status_once)
                    self.root.after(
                        0, lambda: self.message_lbl.configure(text="Server failed to start. Check Logs.", fg=ROSE)
                    )
            except Exception as exc:
                self.is_starting = False
                self.is_building = False
                self._append_log(f"[error] {exc}")
                self.root.after(0, self.refresh_status_once)
                self.root.after(0, lambda err=str(exc): self.message_lbl.configure(text=err, fg=ROSE))

        threading.Thread(target=worker, daemon=True).start()

    def _stop_servers_sync(self):
        self.is_starting = False
        try:
            req = urllib.request.Request(SHUTDOWN_URL, data=b"", method="POST")
            urllib.request.urlopen(req, timeout=0.6).read()
            time.sleep(0.25)
        except Exception:
            pass

        if self.server_proc and self.server_proc.poll() is None:
            try:
                self.server_proc.terminate()
                self.server_proc.wait(timeout=1.5)
            except Exception:
                if sys.platform == "win32":
                    subprocess.run(
                        ["taskkill", "/PID", str(self.server_proc.pid), "/T", "/F"],
                        creationflags=CREATE_NO_WINDOW,
                        stdout=subprocess.DEVNULL,
                        stderr=subprocess.DEVNULL,
                    )
        self.server_proc = None

        if is_port_open(APP_PORT, timeout=0.15):
            kill_port_listeners([APP_PORT])

    def toggle_server(self):
        if self.is_starting or self.is_building:
            return
        if is_port_open(APP_PORT):
            self.message_lbl.configure(text="Stopping server...", fg=MUTED)
            threading.Thread(target=self._stop_and_notify, daemon=True).start()
        else:
            self._start_servers_async()

    def _stop_and_notify(self):
        self._stop_servers_sync()
        self._append_log("[panel] Server stopped.")
        if not self._closing:
            self.root.after(0, self.refresh_status_once)
            self.root.after(0, lambda: self.message_lbl.configure(text="Server stopped.", fg=MUTED))

    def restart_server(self):
        if self.is_starting or self.is_building:
            return
        self.message_lbl.configure(text="Restarting server...", fg=AMBER)

        def worker():
            self._stop_servers_sync()
            time.sleep(0.3)
            self.root.after(0, self._start_servers_async)

        threading.Thread(target=worker, daemon=True).start()

    def rebuild_app(self):
        if self.is_starting or self.is_building:
            return
        was_running = is_port_open(APP_PORT)

        def worker():
            try:
                if was_running:
                    self._stop_servers_sync()
                self._run_build_sync()
                if was_running:
                    self.root.after(0, self._start_servers_async)
                else:
                    self.root.after(0, self.refresh_status_once)
                    self.root.after(0, lambda: self.message_lbl.configure(text="Rebuild complete.", fg=EMERALD))
            except Exception as exc:
                self.is_building = False
                self._append_log(f"[error] {exc}")
                self.root.after(0, self.refresh_status_once)
                self.root.after(0, lambda err=str(exc): self.message_lbl.configure(text=err, fg=ROSE))

        threading.Thread(target=worker, daemon=True).start()

    def open_ui(self, app_mode=False):
        def launch():
            if app_mode:
                browser = find_app_browser()
                if browser:
                    try:
                        subprocess.Popen([browser, f"--app={APP_URL}"], creationflags=CREATE_NO_WINDOW)
                        self.message_lbl.configure(text="Opened in app window.", fg=EMERALD)
                        return
                    except Exception as exc:
                        self._append_log(f"[panel] App mode fallback: {exc}")
            webbrowser.open(APP_URL)
            self.message_lbl.configure(text="Opened in default browser.", fg=EMERALD)

        if is_port_open(APP_PORT):
            launch()
        else:
            self._start_servers_async(on_ready=launch)

    def open_electron(self):
        electron_cmd = os.path.join(PROJECT_DIR, "node_modules", ".bin", "electron.cmd")
        if not os.path.isfile(electron_cmd):
            electron_cmd = shutil.which("npx.cmd")
            args = [electron_cmd, "electron", "."] if electron_cmd else None
        else:
            args = [electron_cmd, "."]
        if not args:
            self.message_lbl.configure(text="Electron executable not found.", fg=ROSE)
            return
        try:
            subprocess.Popen(args, cwd=PROJECT_DIR, creationflags=CREATE_NO_WINDOW)
            self.message_lbl.configure(text="Launched Electron desktop client.", fg=EMERALD)
        except Exception as exc:
            self._append_log(f"[error] Electron launch failed: {exc}")
            self.message_lbl.configure(text="Failed to launch Electron.", fg=ROSE)

    def toggle_logs(self):
        self.logs_visible = not self.logs_visible
        if self.logs_visible:
            self.log_frame.pack(fill="both", expand=True, pady=(8, 0))
            self.logs_toggle.configure(text="Hide Logs ^")
            self.root.geometry(f"{COLLAPSED_W}x{EXPANDED_H}")
            with self._log_lock:
                self._log_dirty = True
            self._poll_logs()
        else:
            if self._log_timer is not None:
                try:
                    self.root.after_cancel(self._log_timer)
                except Exception:
                    pass
                self._log_timer = None
            self.log_frame.pack_forget()
            self.logs_toggle.configure(text="Show Logs v")
            self.root.geometry(f"{COLLAPSED_W}x{COLLAPSED_H}")

    def _atexit_cleanup(self):
        if self.stop_on_exit_var.get():
            self._stop_servers_sync()

    def _on_close(self):
        self._closing = True
        for timer in (self._status_timer, self._log_timer):
            if timer is not None:
                try:
                    self.root.after_cancel(timer)
                except Exception:
                    pass
        self._persist_settings()
        if self.stop_on_exit_var.get():
            self._stop_servers_sync()
        self.job_limiter.close()
        self.root.destroy()


def main():
    if not acquire_single_instance_or_focus():
        return
    setup_windows_shell()
    root = tk.Tk()
    FlowStateControlPanel(root)
    root.mainloop()


if __name__ == "__main__":
    try:
        main()
    except Exception:
        with open(LOG_FILE, "w", encoding="utf-8") as f:
            import traceback
            f.write(traceback.format_exc())
        raise
