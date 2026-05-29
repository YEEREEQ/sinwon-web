const STORAGE_DESC = "sinwon_solve_desc_size";
const STORAGE_CONSOLE = "sinwon_solve_console_height";
const MOBILE_MQ = "(max-width: 900px)";

function loadNumber(key, fallback) {
  try {
    const v = Number(localStorage.getItem(key));
    return Number.isFinite(v) && v > 0 ? v : fallback;
  } catch {
    return fallback;
  }
}

function saveNumber(key, value) {
  try {
    localStorage.setItem(key, String(Math.round(value)));
  } catch {
    /* ignore */
  }
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function bindDrag(resizer, { onStart, onMove, onEnd }) {
  if (!resizer) return;

  const begin = (clientX, clientY) => {
    const startX = clientX;
    const startY = clientY;
    const ctx = onStart(clientX, clientY) ?? {};

    const move = (x, y) => {
      onMove(startX, startY, x, y, ctx);
    };

    const stop = () => {
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", stop);
      document.removeEventListener("touchmove", onTouchMove);
      document.removeEventListener("touchend", stop);
      document.body.classList.remove(
        "solve-is-resizing",
        "solve-is-resizing-h"
      );
      onEnd?.(ctx);
    };

    const onMouseMove = (event) => move(event.clientX, event.clientY);

    const onTouchMove = (event) => {
      if (event.touches.length !== 1) return;
      event.preventDefault();
      const t = event.touches[0];
      move(t.clientX, t.clientY);
    };

    const cursorClass =
      resizer.classList.contains("solve-resizer-console")
        ? "solve-is-resizing-h"
        : "solve-is-resizing";
    document.body.classList.add(cursorClass);
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", stop);
    document.addEventListener("touchmove", onTouchMove, { passive: false });
    document.addEventListener("touchend", stop);
  };

  resizer.addEventListener("mousedown", (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    begin(event.clientX, event.clientY);
  });

  resizer.addEventListener(
    "touchstart",
    (event) => {
      if (event.touches.length !== 1) return;
      const t = event.touches[0];
      begin(t.clientX, t.clientY);
    },
    { passive: true }
  );
}

function bindDescWorkspaceResizer() {
  const split = document.getElementById("solveSplit");
  const desc = document.getElementById("solvePaneDesc");
  const resizer = document.getElementById("splitResizer");
  if (!split || !desc || !resizer) return;

  const mq = window.matchMedia(MOBILE_MQ);

  function isStacked() {
    return mq.matches;
  }

  function defaultSize() {
    const rect = split.getBoundingClientRect();
    return isStacked() ? rect.height * 0.38 : rect.width * 0.42;
  }

  function minSize() {
    return isStacked() ? 120 : 240;
  }

  function maxSize() {
    const rect = split.getBoundingClientRect();
    const total = isStacked() ? rect.height : rect.width;
    return total * 0.72;
  }

  function applySize(px) {
    const size = clamp(px, minSize(), maxSize());
    if (isStacked()) {
      desc.style.height = `${size}px`;
      desc.style.width = "";
    } else {
      desc.style.width = `${size}px`;
      desc.style.height = "";
    }
    desc.style.flex = "0 0 auto";
    return size;
  }

  function initSize() {
    const saved = loadNumber(STORAGE_DESC, 0);
    applySize(saved > 0 ? saved : defaultSize());
  }

  bindDrag(resizer, {
    onStart: () => {
      const rect = desc.getBoundingClientRect();
      return { start: isStacked() ? rect.height : rect.width };
    },
    onMove: (x0, y0, x1, y1, ctx) => {
      const delta = isStacked() ? y1 - y0 : x1 - x0;
      applySize(ctx.start + delta);
    },
    onEnd: () => {
      const rect = desc.getBoundingClientRect();
      saveNumber(STORAGE_DESC, isStacked() ? rect.height : rect.width);
    }
  });

  mq.addEventListener("change", initSize);
  window.addEventListener("resize", () => {
    const rect = desc.getBoundingClientRect();
    applySize(isStacked() ? rect.height : rect.width);
  });

  initSize();
}

function bindConsoleResizer() {
  const form = document.getElementById("workForm");
  const consoleEl = document.getElementById("solveConsole");
  const resizer = document.getElementById("consoleResizer");
  if (!form || !consoleEl || !resizer) return;

  function defaultHeight() {
    return Math.min(220, form.getBoundingClientRect().height * 0.35);
  }

  function applyHeight(px) {
    const rect = form.getBoundingClientRect();
    const h = clamp(px, 72, rect.height * 0.75);
    consoleEl.style.height = `${h}px`;
    consoleEl.style.flex = "0 0 auto";
    return h;
  }

  function initHeight() {
    const saved = loadNumber(STORAGE_CONSOLE, 0);
    applyHeight(saved > 0 ? saved : defaultHeight());
  }

  bindDrag(resizer, {
    onStart: (_x, y) => {
      return {
        startY: y,
        startHeight: consoleEl.getBoundingClientRect().height
      };
    },
    onMove: (_x0, y0, _x1, y1, ctx) => {
      const delta = y1 - ctx.startY;
      applyHeight(ctx.startHeight - delta);
    },
    onEnd: () => {
      saveNumber(STORAGE_CONSOLE, consoleEl.getBoundingClientRect().height);
    }
  });

  window.addEventListener("resize", () => {
    applyHeight(consoleEl.getBoundingClientRect().height);
  });

  initHeight();
}

export function initSolveResizers() {
  bindDescWorkspaceResizer();
  bindConsoleResizer();
}
