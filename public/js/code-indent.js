const DEFAULT_INDENT = "    ";

/**
 * Tab / Shift+Tab / Enter 들여쓰기 (Python 스타일)
 * - Enter: 현재 줄 선행 공백 유지
 * - 줄 끝이 `:` 이면 한 단계 추가 들여쓰기
 * @param {HTMLTextAreaElement | HTMLTextAreaElement[] | NodeList} target
 * @param {{ indent?: string }} [options]
 */
export function bindCodeEditor(target, options = {}) {
  const elements = normalizeTargets(target);

  elements.forEach((textarea) => {
    if (!textarea || textarea.dataset.codeEditorBound === "1") {
      return;
    }

    textarea.dataset.codeEditorBound = "1";
    bindSingleEditor(textarea, options);
  });
}

/** @deprecated bindCodeEditor 사용 */
export const bindCodeIndent = bindCodeEditor;

function normalizeTargets(target) {
  if (!target) {
    return [];
  }

  if (target instanceof HTMLTextAreaElement) {
    return [target];
  }

  return [...target].filter((el) => el instanceof HTMLTextAreaElement);
}

function bindSingleEditor(textarea, options) {
  const indent = options.indent ?? DEFAULT_INDENT;

  textarea.addEventListener("keydown", (event) => {
    if (event.key === "Tab") {
      handleTabKey(event, textarea, indent);
      return;
    }

    if (event.key === "Enter") {
      handleEnterKey(event, textarea, indent);
    }
  });
}

function handleTabKey(event, textarea, indent) {
  event.preventDefault();

  const value = textarea.value;
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;

  if (event.shiftKey) {
    unindentSelection(textarea, value, start, end, indent);
    return;
  }

  if (start !== end) {
    indentSelection(textarea, value, start, end, indent);
    return;
  }

  textarea.value = value.slice(0, start) + indent + value.slice(end);
  const cursor = start + indent.length;
  textarea.selectionStart = cursor;
  textarea.selectionEnd = cursor;
}

function handleEnterKey(event, textarea, indent) {
  event.preventDefault();

  const value = textarea.value;
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;

  const lineStart = value.lastIndexOf("\n", start - 1) + 1;
  const lineEnd = value.indexOf("\n", start);
  const lineEndPos = lineEnd === -1 ? value.length : lineEnd;
  const currentLine = value.slice(lineStart, lineEndPos);
  const lineLeading = getLeadingWhitespace(currentLine);
  const afterCursor = value.slice(start, lineEndPos);
  const atLineEnd = afterCursor.length === 0 || /^\s*$/.test(afterCursor);

  let newIndent = lineLeading;
  if (atLineEnd && lineEndsWithColon(currentLine)) {
    newIndent = lineLeading + indent;
  }

  const insert = `\n${newIndent}`;
  textarea.value = value.slice(0, start) + insert + value.slice(end);
  const cursor = start + insert.length;
  textarea.selectionStart = cursor;
  textarea.selectionEnd = cursor;
}

function getLeadingWhitespace(line) {
  const match = line.match(/^[ \t]*/);
  return match ? match[0] : "";
}

function lineEndsWithColon(line) {
  const withoutComment = line.split("#")[0].trimEnd();
  return withoutComment.endsWith(":");
}

function indentSelection(textarea, value, start, end, indent) {
  const lineStart = value.lastIndexOf("\n", start - 1) + 1;
  const before = value.slice(0, lineStart);
  const selected = value.slice(lineStart, end);
  const after = value.slice(end);

  const indented = selected.replace(/^/gm, indent);
  textarea.value = before + indented + after;

  const added = indent.length * (countLines(selected) || 1);
  textarea.selectionStart = start + indent.length;
  textarea.selectionEnd = end + added;
}

function unindentSelection(textarea, value, start, end, indent) {
  const lineStart = value.lastIndexOf("\n", start - 1) + 1;
  const before = value.slice(0, lineStart);
  const selected = value.slice(lineStart, end);
  const after = value.slice(end);

  let removedTotal = 0;
  let cursorAdjust = 0;
  const lines = selected.split("\n");

  const unindented = lines
    .map((line, index) => {
      if (line.startsWith(indent)) {
        removedTotal += indent.length;
        if (index === 0 && start - lineStart < indent.length) {
          cursorAdjust = Math.min(start - lineStart, indent.length);
        }
        return line.slice(indent.length);
      }
      if (line.startsWith("\t")) {
        removedTotal += 1;
        if (index === 0 && start - lineStart < 1) {
          cursorAdjust = 1;
        }
        return line.slice(1);
      }
      if (/^ /.test(line)) {
        const spaces = line.match(/^ +/)[0].length;
        const remove = Math.min(spaces, indent.length);
        removedTotal += remove;
        if (index === 0) {
          cursorAdjust = Math.min(start - lineStart, remove);
        }
        return line.slice(remove);
      }
      return line;
    })
    .join("\n");

  textarea.value = before + unindented + after;
  textarea.selectionStart = Math.max(lineStart, start - cursorAdjust);
  textarea.selectionEnd = Math.max(lineStart, end - removedTotal);
}

function countLines(text) {
  if (!text) {
    return 0;
  }
  return text.split("\n").length;
}
