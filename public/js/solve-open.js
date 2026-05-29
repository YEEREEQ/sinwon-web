/** 문제 풀이 페이지 URL */
export function buildSolveUrl(problemId, bookId) {
  const q = new URLSearchParams({ id: problemId });
  if (bookId) q.set("book", bookId);
  return `/problem.html?${q.toString()}`;
}

/** 독립 창(팝업)으로 문제 풀이 열기. 팝업이 막히면 새 탭 */
export function openSolveWindow(problemId, bookId) {
  const url = buildSolveUrl(problemId, bookId);
  const name = `sinwon_solve_${problemId}`;
  const features = [
    "width=1280",
    "height=860",
    "menubar=no",
    "toolbar=no",
    "location=yes",
    "status=no",
    "resizable=yes",
    "scrollbars=yes"
  ].join(",");

  const win = window.open(url, name, features);
  if (win) {
    win.opener = null;
    win.focus();
    return win;
  }

  window.open(url, "_blank");
  return null;
}

/** 링크 클릭 시 독립 창으로 열기 (Ctrl/Shift 클릭은 기본 동작 유지) */
export function handleSolveLinkClick(event, problemId, bookId) {
  if (event.defaultPrevented) return;
  if (event.button !== 0) return;
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

  event.preventDefault();
  openSolveWindow(problemId, bookId);
}
