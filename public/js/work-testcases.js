import { runPython, normalizeOutput } from "./python-runner.js";

export const TEST_CASE_MIN = 5;
export const TEST_CASE_MAX = 20;

export const EMPTY_INPUT_KEY = "";

export function normalizeTestInput(input) {
  return String(input ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .trimEnd();
}

export function isEmptyTestInput(input) {
  return normalizeTestInput(input) === EMPTY_INPUT_KEY;
}

/** UI·오류 메시지용 (한 줄 요약) */
export function formatTestInputLabel(input) {
  if (isEmptyTestInput(input)) {
    return "(입력 없음)";
  }
  const text = normalizeTestInput(input);
  return text.includes("\n") ? text.replace(/\n/g, "\\n") : text;
}

/** 입출력 예시 패널용 — 줄바꿈 그대로 표시 */
export function formatSampleInputDisplay(input) {
  if (isEmptyTestInput(input)) {
    return "(입력 없음)";
  }
  return normalizeTestInput(input);
}

export function formatSampleOutputDisplay(output) {
  const text = String(output ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");

  if (text === "") {
    return "(없음)";
  }

  return text;
}

export function formatDuplicateInputMessage(key) {
  return key === EMPTY_INPUT_KEY
    ? "입력 없음 (stdin 없음)"
    : `「${key.replace(/\n/g, "\\n")}」`;
}

/** @param {{ input: string }[]} testCases */
export function dedupeTestCasesByInput(testCases) {
  const seen = new Set();
  const result = [];

  for (const tc of testCases) {
    const key = normalizeTestInput(tc.input);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(tc);
  }

  return result;
}

/** @param {{ input: string }[]} testCases */
export function findDuplicateInput(testCases) {
  const seen = new Set();

  for (const tc of testCases) {
    const key = normalizeTestInput(tc.input);
    if (!key && !tc.expectedOutput?.trim()) {
      continue;
    }
    if (seen.has(key)) {
      return key; // "" = 입력 없음
    }
    seen.add(key);
  }

  return null;
}

function randomInt(min, max) {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  return Math.floor(Math.random() * (hi - lo + 1)) + lo;
}

/**
 * 패턴 예: "{a} {b}", "{n}" — a~z 플레이스홀더마다 min~max 정수
 */
export function buildInputFromPattern(pattern, min, max) {
  const cache = {};
  return pattern.replace(/\{([a-z])\}/g, (_, name) => {
    if (!(name in cache)) {
      cache[name] = randomInt(min, max);
    }
    return String(cache[name]);
  });
}

function buildOneRandomInput(options) {
  if (options.emptyOnly) {
    return EMPTY_INPUT_KEY;
  }

  const { pattern, min, max, multiline = false, lineCount = 1 } = options;

  if (multiline) {
    const lines = [];
    const linesN = Math.max(1, Math.min(20, lineCount));
    for (let line = 0; line < linesN; line++) {
      lines.push(buildInputFromPattern(pattern, min, max));
    }
    return normalizeTestInput(lines.join("\n"));
  }

  return normalizeTestInput(buildInputFromPattern(pattern, min, max));
}

/**
 * @param {object} options
 * @param {Set<string>} [excludeInputs] 이미 사용 중인 stdin (정규화된 값)
 * @returns {string[]}
 */
export function generateUniqueRandomInputs(options, excludeInputs = new Set()) {
  const targetCount = Math.max(
    0,
    Math.min(TEST_CASE_MAX, Math.floor(options.count))
  );
  const seen = new Set(excludeInputs);
  const inputs = [];
  const maxAttempts = Math.max(targetCount * 500, 500);
  let attempts = 0;

  if (options.includeEmpty && !seen.has(EMPTY_INPUT_KEY) && inputs.length < targetCount) {
    inputs.push(EMPTY_INPUT_KEY);
    seen.add(EMPTY_INPUT_KEY);
  }

  while (inputs.length < targetCount && attempts < maxAttempts) {
    attempts += 1;
    const input = buildOneRandomInput(options);
    if (options.emptyOnly) {
      break;
    }
    if (seen.has(input)) {
      continue;
    }
    seen.add(input);
    inputs.push(input);
  }

  return inputs;
}

/**
 * @param {string} solutionCode
 * @param {object} options
 * @param {(done: number, total: number) => void} [onProgress]
 */
export async function generateRandomTestCases(solutionCode, options, onProgress) {
  const exclude =
    options.excludeInputs instanceof Set
      ? options.excludeInputs
      : new Set(options.excludeInputs ?? []);

  const targetCount = Math.floor(options.count);
  const inputs = generateUniqueRandomInputs(options, exclude);

  if (inputs.length < targetCount) {
    throw new Error(
      `중복 없이 ${targetCount}개를 만들지 못했습니다 (${inputs.length}개 생성). 숫자 범위를 넓히거나 패턴을 바꿔 보세요.`
    );
  }

  const testCases = [];
  const total = inputs.length;

  for (let i = 0; i < inputs.length; i++) {
    const input = inputs[i];
    const expectedOutput = await generateExpectedOutput(solutionCode, input);
    testCases.push({
      input,
      expectedOutput,
      isSample: Boolean(options.sampleFirst && i === 0)
    });
    onProgress?.(i + 1, total);
  }

  return dedupeTestCasesByInput(testCases);
}

/**
 * @param {string} solutionCode
 * @param {string} input
 */
export async function generateExpectedOutput(solutionCode, input) {
  const result = await runPython(solutionCode, input);

  if (result.error) {
    throw new Error(result.error);
  }

  return result.stdout;
}

/**
 * @param {string} code
 * @param {{ input: string, expectedOutput: string }[]} testCases
 */
export async function runAgainstTestCases(code, testCases) {
  const results = [];

  for (let i = 0; i < testCases.length; i++) {
    const tc = testCases[i];
    const result = await runPython(code, tc.input ?? "");
    const expected = normalizeOutput(tc.expectedOutput);
    const actual = normalizeOutput(result.stdout);
    const passed = !result.error && actual === expected;

    results.push({
      index: i + 1,
      input: tc.input ?? "",
      inputLabel: formatTestInputLabel(tc.input),
      expected,
      actual,
      error: result.error,
      passed,
      isSample: Boolean(tc.isSample)
    });
  }

  const passedCount = results.filter((r) => r.passed).length;

  return {
    results,
    passedCount,
    total: results.length,
    allPassed: passedCount === results.length && results.length > 0
  };
}
