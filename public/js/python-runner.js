const PYODIDE_VERSION = "0.26.4";
const PYODIDE_BASE = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

let pyodidePromise = null;

function loadPyodideScript() {
  const src = `${PYODIDE_BASE}pyodide.js`;

  if (globalThis.loadPyodide) {
    return Promise.resolve();
  }

  const existing = document.querySelector(`script[src="${src}"]`);
  if (existing) {
    return new Promise((resolve, reject) => {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", reject, { once: true });
    });
  }

  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

export async function ensurePyodide() {
  if (!pyodidePromise) {
    pyodidePromise = (async () => {
      await loadPyodideScript();
      return globalThis.loadPyodide({ indexURL: PYODIDE_BASE });
    })();
  }

  return pyodidePromise;
}

export function normalizeOutput(text) {
  return String(text ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .trimEnd();
}

/**
 * Python 코드를 stdin과 함께 실행하고 stdout을 반환합니다.
 */
export async function runPython(code, stdin = "") {
  const pyodide = await ensurePyodide();

  pyodide.globals.set("_user_code", code);
  pyodide.globals.set("_user_stdin", stdin ?? "");

  const runner = `
import sys
from io import StringIO

_stdout = StringIO()
_stdin = StringIO(_user_stdin)
sys.stdout = _stdout
sys.stdin = _stdin
_error = None

try:
    exec(_user_code, {"__name__": "__main__"})
except Exception as e:
    _error = e

_result_stdout = _stdout.getvalue()
_result_error = str(_error) if _error else ""
`;

  await pyodide.runPythonAsync(runner);

  const stdout = pyodide.globals.get("_result_stdout");
  const error = pyodide.globals.get("_result_error");

  pyodide.globals.delete("_user_code");
  pyodide.globals.delete("_user_stdin");
  pyodide.globals.delete("_result_stdout");
  pyodide.globals.delete("_result_error");

  if (error) {
    return {
      stdout: normalizeOutput(stdout),
      error: error
    };
  }

  return {
    stdout: normalizeOutput(stdout),
    error: null
  };
}
