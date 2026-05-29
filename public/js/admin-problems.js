import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.8.0/firebase-auth.js";

import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.8.0/firebase-firestore.js";

import { auth, db } from "./firebase.js";
import { ensureAdmin } from "./admin-guard.js";
import { bindCodeEditor } from "./code-indent.js";
import {
  generateExpectedOutput,
  generateRandomTestCases,
  normalizeTestInput,
  findDuplicateInput,
  formatDuplicateInputMessage,
  EMPTY_INPUT_KEY,
  TEST_CASE_MIN,
  TEST_CASE_MAX
} from "./work-testcases.js";

const adminMessage = document.getElementById("adminMessage");
const adminTabs = document.querySelectorAll(".admin-tab");
const tabBooks = document.getElementById("tabBooks");
const tabProblems = document.getElementById("tabProblems");

const bookForm = document.getElementById("bookForm");
const bookFormTitle = document.getElementById("bookFormTitle");
const bookTitle = document.getElementById("bookTitle");
const bookLevelLabel = document.getElementById("bookLevelLabel");
const bookOrder = document.getElementById("bookOrder");
const bookDescription = document.getElementById("bookDescription");
const bookSubmitBtn = document.getElementById("bookSubmitBtn");
const bookCancelEdit = document.getElementById("bookCancelEdit");
const bookList = document.getElementById("bookList");

const problemForm = document.getElementById("problemForm");
const problemFormTitle = document.getElementById("problemFormTitle");
const problemBookId = document.getElementById("problemBookId");
const problemType = document.getElementById("problemType");
const problemNo = document.getElementById("problemNo");
const problemLevel = document.getElementById("problemLevel");
const problemTitle = document.getElementById("problemTitle");
const problemTag = document.getElementById("problemTag");
const problemStatement = document.getElementById("problemStatement");
const codeFields = document.getElementById("codeFields");
const problemCode = document.getElementById("problemCode");
const mcqFields = document.getElementById("mcqFields");
const shortFields = document.getElementById("shortFields");
const choicesList = document.getElementById("choicesList");
const addChoiceBtn = document.getElementById("addChoiceBtn");
const correctChoiceId = document.getElementById("correctChoiceId");
const acceptableAnswers = document.getElementById("acceptableAnswers");
const workFields = document.getElementById("workFields");
const solutionCode = document.getElementById("solutionCode");
const starterCode = document.getElementById("starterCode");
const testCasesList = document.getElementById("testCasesList");
const addTestCaseBtn = document.getElementById("addTestCaseBtn");
const randomTcCount = document.getElementById("randomTcCount");
const randomTcPattern = document.getElementById("randomTcPattern");
const randomTcMin = document.getElementById("randomTcMin");
const randomTcMax = document.getElementById("randomTcMax");
const randomTcCustomWrap = document.getElementById("randomTcCustomWrap");
const randomTcCustom = document.getElementById("randomTcCustom");
const randomTcLinesWrap = document.getElementById("randomTcLinesWrap");
const randomTcLineCount = document.getElementById("randomTcLineCount");
const randomTcSampleFirst = document.getElementById("randomTcSampleFirst");
const randomTcReplace = document.getElementById("randomTcReplace");
const randomTcIncludeEmpty = document.getElementById("randomTcIncludeEmpty");
const generateRandomTcBtn = document.getElementById("generateRandomTcBtn");
const addEmptyTestCaseBtn = document.getElementById("addEmptyTestCaseBtn");
const workRunnerStatus = document.getElementById("workRunnerStatus");
const problemSubmitBtn = document.getElementById("problemSubmitBtn");
const problemCancelEdit = document.getElementById("problemCancelEdit");
const problemListBookFilter = document.getElementById("problemListBookFilter");
const problemList = document.getElementById("problemList");

const TYPE_LABELS = {
  mcq: "객관식",
  short: "단답형",
  work: "작업형"
};

let editingBookId = null;
let editingProblemId = null;
let booksCache = [];

function showAdminMessage(message, isError = false) {
  adminMessage.textContent = message;
  adminMessage.classList.remove("hidden");
  adminMessage.classList.toggle("error", isError);
}

function hideAdminMessage() {
  adminMessage.classList.add("hidden");
  adminMessage.classList.remove("error");
}

function escapeHtml(text) {
  const el = document.createElement("span");
  el.textContent = text ?? "";
  return el.innerHTML;
}

function switchTab(tabName) {
  adminTabs.forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.tab === tabName);
  });
  tabBooks.classList.toggle("active", tabName === "books");
  tabProblems.classList.toggle("active", tabName === "problems");
}

adminTabs.forEach((tab) => {
  tab.addEventListener("click", () => switchTab(tab.dataset.tab));
});

function resetBookForm() {
  editingBookId = null;
  bookForm.reset();
  bookOrder.value = "1";
  bookFormTitle.textContent = "문제집 추가";
  bookSubmitBtn.textContent = "문제집 저장";
  bookCancelEdit.classList.add("hidden");
}

function resetProblemForm() {
  editingProblemId = null;
  problemForm.reset();
  problemNo.value = "1";
  problemType.value = "mcq";
  toggleTypeFields();
  initDefaultChoices();
  initDefaultTestCases();
  solutionCode.value = "";
  starterCode.value = "";
  hideWorkRunnerStatus();
  problemFormTitle.textContent = "문제 추가";
  problemSubmitBtn.textContent = "문제 저장";
  problemCancelEdit.classList.add("hidden");
}

function toggleTypeFields() {
  const type = problemType.value;
  const showCode = type === "mcq" || type === "short";
  codeFields.classList.toggle("hidden", !showCode);
  mcqFields.classList.toggle("hidden", type !== "mcq");
  shortFields.classList.toggle("hidden", type !== "short");
  workFields.classList.toggle("hidden", type !== "work");
}

function showWorkRunnerStatus(message, isError = false) {
  workRunnerStatus.textContent = message;
  workRunnerStatus.classList.remove("hidden");
  workRunnerStatus.classList.toggle("error", isError);
}

function hideWorkRunnerStatus() {
  workRunnerStatus.classList.add("hidden");
  workRunnerStatus.classList.remove("error");
}

function createTestCaseRow(data = {}) {
  const row = document.createElement("div");
  row.className = "testcase-row";

  row.innerHTML = `
    <div class="testcase-row-top">
      <strong class="testcase-row-label">케이스</strong>
      <label class="testcase-sample-label">
        <input type="checkbox" class="tc-sample" ${data.isSample ? "checked" : ""} />
        예제 공개
      </label>
      <button type="button" class="btn-secondary btn-generate-tc">출력 생성</button>
      <button type="button" class="btn-delete btn-remove-tc">삭제</button>
    </div>
    <div class="testcase-row-grid">
      <label>
        입력 (stdin)
        <textarea class="tc-input" rows="3" spellcheck="false" placeholder="비우면 입력 없음 (stdin 없음)">${escapeHtml(data.input ?? "")}</textarea>
      </label>
      <label>
        예상 출력 (stdout)
        <textarea class="tc-output" rows="3" spellcheck="false" placeholder="모범 코드 실행 결과">${escapeHtml(data.expectedOutput ?? "")}</textarea>
      </label>
    </div>
  `;

  row.querySelector(".btn-generate-tc").addEventListener("click", async () => {
    const code = solutionCode.value.trim();
    if (!code) {
      showWorkRunnerStatus("먼저 모범 코드를 입력하세요.", true);
      return;
    }

    const input = row.querySelector(".tc-input").value;
    const outputEl = row.querySelector(".tc-output");
    const btn = row.querySelector(".btn-generate-tc");

    btn.disabled = true;
    showWorkRunnerStatus("Python 실행 중… (최초 실행 시 수십 초 걸릴 수 있습니다)");

    try {
      outputEl.value = await generateExpectedOutput(code, input);
      showWorkRunnerStatus("예상 출력을 생성했습니다.");
    } catch (error) {
      console.error(error);
      showWorkRunnerStatus(`실행 오류: ${error.message}`, true);
    } finally {
      btn.disabled = false;
    }
  });

  row.querySelector(".btn-remove-tc").addEventListener("click", () => {
    if (getTestCaseRowCount() <= TEST_CASE_MIN) {
      showWorkRunnerStatus(
        `테스트케이스는 최소 ${TEST_CASE_MIN}개까지 유지해야 합니다.`,
        true
      );
      return;
    }
    row.remove();
  });

  testCasesList.appendChild(row);
  bindCodeEditor(row.querySelectorAll(".tc-input, .tc-output"));
}

function getTestCaseRowCount() {
  return testCasesList.querySelectorAll(".testcase-row").length;
}

function initDefaultTestCases() {
  testCasesList.innerHTML = "";
  for (let i = 0; i < TEST_CASE_MIN; i++) {
    createTestCaseRow({ isSample: i === 0 });
  }
}

function validateTestCaseCount(count) {
  if (count < TEST_CASE_MIN) {
    return `테스트케이스는 최소 ${TEST_CASE_MIN}개 필요합니다. (현재 ${count}개)`;
  }
  if (count > TEST_CASE_MAX) {
    return `테스트케이스는 최대 ${TEST_CASE_MAX}개까지입니다. (현재 ${count}개)`;
  }
  return null;
}

function clampRandomTcCountInput() {
  let value = Number(randomTcCount.value);
  if (!Number.isFinite(value)) {
    value = TEST_CASE_MIN;
  }
  randomTcCount.value = String(
    Math.min(TEST_CASE_MAX, Math.max(TEST_CASE_MIN, value))
  );
}

function getExistingInputsFromForm() {
  const seen = new Set();
  testCasesList.querySelectorAll(".testcase-row").forEach((row) => {
    const input = normalizeTestInput(row.querySelector(".tc-input").value);
    seen.add(input);
  });
  return seen;
}

function hasEmptyInputInForm() {
  return getExistingInputsFromForm().has(EMPTY_INPUT_KEY);
}

function enforceTestCaseRowLimit() {
  const rows = [...testCasesList.querySelectorAll(".testcase-row")];
  while (rows.length > TEST_CASE_MAX) {
    rows.pop().remove();
  }
}

const RANDOM_PATTERN_PRESETS = {
  ints1: "{a}",
  ints2: "{a} {b}",
  ints3: "{a} {b} {c}"
};

function toggleRandomPatternFields() {
  const mode = randomTcPattern.value;
  const isEmpty = mode === "empty";
  randomTcCustomWrap.classList.toggle("hidden", mode !== "custom");
  randomTcLinesWrap.classList.toggle("hidden", mode !== "multiline");
  randomTcIncludeEmpty.disabled = isEmpty;
  if (isEmpty) {
    randomTcIncludeEmpty.checked = false;
    randomTcCount.value = "1";
    randomTcCount.min = "1";
    randomTcCount.max = "1";
  } else {
    randomTcCount.min = String(TEST_CASE_MIN);
    randomTcCount.max = String(TEST_CASE_MAX);
    clampRandomTcCountInput();
  }
}

function getRandomGeneratorOptions(isAppend = false) {
  const mode = randomTcPattern.value;
  const min = Number(randomTcMin.value);
  const max = Number(randomTcMax.value);
  const count = Number(randomTcCount.value);

  let pattern = RANDOM_PATTERN_PRESETS.ints2;
  let multiline = false;
  let lineCount = 1;

  if (mode === "custom") {
    pattern = randomTcCustom.value.trim() || "{a} {b}";
    if (!/\{[a-z]\}/.test(pattern)) {
      throw new Error("패턴에 {a}, {b} 같은 플레이스홀더가 필요합니다.");
    }
  } else if (mode === "multiline") {
    pattern = "{a}";
    multiline = true;
    lineCount = Number(randomTcLineCount.value);
  } else if (mode === "empty") {
    return {
      count: 1,
      pattern: "",
      min: 0,
      max: 0,
      multiline: false,
      lineCount: 1,
      sampleFirst: randomTcSampleFirst.checked,
      includeEmpty: true,
      emptyOnly: true
    };
  } else {
    pattern = RANDOM_PATTERN_PRESETS[mode] || RANDOM_PATTERN_PRESETS.ints2;
  }

  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    throw new Error("최솟값·최댓값을 올바르게 입력하세요.");
  }

  if (!Number.isFinite(count)) {
    throw new Error("생성 개수를 올바르게 입력하세요.");
  }

  const clampedCount = isAppend
    ? Math.max(1, Math.min(TEST_CASE_MAX, Math.floor(count)))
    : Math.min(
        TEST_CASE_MAX,
        Math.max(TEST_CASE_MIN, Math.floor(count))
      );

  return {
    count: clampedCount,
    pattern,
    min,
    max,
    multiline,
    lineCount,
    sampleFirst: randomTcSampleFirst.checked,
    includeEmpty:
      randomTcIncludeEmpty.checked && !hasEmptyInputInForm(),
    emptyOnly: false
  };
}

async function handleGenerateRandomTestCases() {
  const code = solutionCode.value.trim();
  if (!code) {
    showWorkRunnerStatus("먼저 모범 코드를 입력하세요.", true);
    return;
  }

  clampRandomTcCountInput();

  const isAppend = !randomTcReplace.checked;

  let options;
  try {
    options = getRandomGeneratorOptions(isAppend);
  } catch (error) {
    showWorkRunnerStatus(error.message, true);
    return;
  }

  const existingCount = getTestCaseRowCount();
  const excludeInputs = randomTcReplace.checked
    ? new Set()
    : getExistingInputsFromForm();

  if (options.emptyOnly && excludeInputs.has(EMPTY_INPUT_KEY)) {
    showWorkRunnerStatus("입력 없음 케이스가 이미 있습니다.", true);
    return;
  }
  let generateCount = options.count;

  if (randomTcReplace.checked) {
    if (generateCount < TEST_CASE_MIN || generateCount > TEST_CASE_MAX) {
      showWorkRunnerStatus(
        `대체 생성 시 개수는 ${TEST_CASE_MIN}~${TEST_CASE_MAX}개여야 합니다.`,
        true
      );
      return;
    }
  } else {
    if (existingCount >= TEST_CASE_MAX) {
      showWorkRunnerStatus(
        `이미 ${TEST_CASE_MAX}개입니다. 「기존 테스트케이스 대체」를 사용하세요.`,
        true
      );
      return;
    }
    generateCount = Math.min(generateCount, TEST_CASE_MAX - existingCount);
    if (generateCount < 1) {
      showWorkRunnerStatus("추가할 수 있는 슬롯이 없습니다.", true);
      return;
    }
  }

  options = {
    ...options,
    count: generateCount,
    excludeInputs
  };

  generateRandomTcBtn.disabled = true;
  showWorkRunnerStatus("랜덤 입력 생성 및 Python 실행 중…");

  try {
    const testCases = await generateRandomTestCases(
      code,
      options,
      (done, total) => {
        showWorkRunnerStatus(`랜덤 테스트케이스 생성 중… (${done}/${total})`);
      }
    );

    if (randomTcReplace.checked) {
      testCasesList.innerHTML = "";
    }

    testCases.forEach((tc) => createTestCaseRow(tc));
    enforceTestCaseRowLimit();

    const total = getTestCaseRowCount();
    const countError = validateTestCaseCount(total);
    if (countError) {
      showWorkRunnerStatus(
        `${testCases.length}개 추가됨. ${countError}`,
        true
      );
      return;
    }

    showWorkRunnerStatus(
      `${testCases.length}개의 랜덤 테스트케이스를 추가했습니다. (총 ${total}개, 중복 없음)`
    );
  } catch (error) {
    console.error(error);
    showWorkRunnerStatus(`랜덤 생성 실패: ${error.message}`, true);
  } finally {
    generateRandomTcBtn.disabled = false;
  }
}

function collectRawTestCasesFromForm() {
  const cases = [];

  testCasesList.querySelectorAll(".testcase-row").forEach((row) => {
    const input = row.querySelector(".tc-input").value;
    const expectedOutput = row.querySelector(".tc-output").value;
    const isSample = row.querySelector(".tc-sample").checked;

    if (!input.trim() && !expectedOutput.trim()) {
      return;
    }

    cases.push({
      input,
      expectedOutput,
      isSample
    });
  });

  return cases;
}

function getTestCasesFromForm() {
  return collectRawTestCasesFromForm();
}

function validateNoDuplicateInputs(testCases) {
  const duplicate = findDuplicateInput(testCases);
  if (duplicate !== null) {
    return `입력(stdin)이 중복되었습니다: ${formatDuplicateInputMessage(duplicate)}`;
  }
  return null;
}

function syncCorrectChoiceOptions() {
  const rows = choicesList.querySelectorAll(".choice-row");
  const prev = correctChoiceId.value;
  correctChoiceId.innerHTML = "";

  rows.forEach((row) => {
    const id = row.querySelector(".choice-id").value.trim();
    const label = row.querySelector(".choice-label").value.trim();
    if (!id || !label) return;

    const option = document.createElement("option");
    option.value = id;
    option.textContent = `${id}. ${label}`;
    correctChoiceId.appendChild(option);
  });

  if (prev && [...correctChoiceId.options].some((o) => o.value === prev)) {
    correctChoiceId.value = prev;
  }
}

function createChoiceRow(id = "", label = "") {
  const row = document.createElement("div");
  row.className = "choice-row";

  row.innerHTML = `
    <input type="text" class="choice-id" placeholder="a" maxlength="4" value="${escapeHtml(id)}" />
    <input type="text" class="choice-label" placeholder="보기 내용" value="${escapeHtml(label)}" />
    <button type="button" class="btn-delete btn-remove-choice">삭제</button>
  `;

  row.querySelector(".choice-id").addEventListener("input", syncCorrectChoiceOptions);
  row.querySelector(".choice-label").addEventListener("input", syncCorrectChoiceOptions);
  row.querySelector(".btn-remove-choice").addEventListener("click", () => {
    row.remove();
    syncCorrectChoiceOptions();
  });

  choicesList.appendChild(row);
  syncCorrectChoiceOptions();
}

function initDefaultChoices() {
  choicesList.innerHTML = "";
  createChoiceRow("a", "");
  createChoiceRow("b", "");
  createChoiceRow("c", "");
  createChoiceRow("d", "");
}

function getChoicesFromForm() {
  const rows = choicesList.querySelectorAll(".choice-row");
  const choices = [];

  rows.forEach((row) => {
    const id = row.querySelector(".choice-id").value.trim();
    const label = row.querySelector(".choice-label").value.trim();
    if (id && label) {
      choices.push({ id, label });
    }
  });

  return choices;
}

function getShortAnswersFromForm() {
  return acceptableAnswers.value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function fillBookSelects() {
  const sorted = [...booksCache].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  problemBookId.innerHTML = '<option value="">문제집을 선택하세요</option>';
  problemListBookFilter.innerHTML = '<option value="all">전체</option>';

  sorted.forEach((book) => {
    const opt1 = document.createElement("option");
    opt1.value = book.id;
    opt1.textContent = book.title;
    problemBookId.appendChild(opt1);

    const opt2 = document.createElement("option");
    opt2.value = book.id;
    opt2.textContent = book.title;
    problemListBookFilter.appendChild(opt2);
  });
}

async function loadBooks() {
  const snapshot = await getDocs(collection(db, "problemBooks"));
  booksCache = snapshot.docs.map((bookDoc) => ({
    id: bookDoc.id,
    ...bookDoc.data()
  }));

  fillBookSelects();
  renderBookList();
}

function renderBookList() {
  bookList.innerHTML = "";

  if (booksCache.length === 0) {
    bookList.innerHTML = '<p class="admin-empty">등록된 문제집이 없습니다.</p>';
    return;
  }

  const sorted = [...booksCache].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  sorted.forEach((book) => {
    const row = document.createElement("div");
    row.className = "notice-admin-row book-admin-row";

    row.innerHTML = `
      <div>${book.order ?? "-"}</div>
      <div class="notice-admin-title">${escapeHtml(book.title)}</div>
      <div>${escapeHtml(book.levelLabel || "-")}</div>
      <div class="user-actions"></div>
    `;

    const actions = row.querySelector(".user-actions");

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "btn-demote";
    editBtn.textContent = "수정";
    editBtn.addEventListener("click", () => startEditBook(book));

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "btn-delete";
    deleteBtn.textContent = "삭제";
    deleteBtn.addEventListener("click", () => removeBook(book));

    actions.append(editBtn, deleteBtn);
    bookList.appendChild(row);
  });
}

function startEditBook(book) {
  editingBookId = book.id;
  bookTitle.value = book.title || "";
  bookLevelLabel.value = book.levelLabel || "";
  bookOrder.value = book.order ?? 1;
  bookDescription.value = book.description || "";
  bookFormTitle.textContent = "문제집 수정";
  bookSubmitBtn.textContent = "수정 저장";
  bookCancelEdit.classList.remove("hidden");
  switchTab("books");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function removeBook(book) {
  if (!confirm(`「${book.title}」 문제집을 삭제할까요?\n포함된 문제는 자동 삭제되지 않습니다.`)) {
    return;
  }

  hideAdminMessage();

  try {
    await deleteDoc(doc(db, "problemBooks", book.id));
    if (editingBookId === book.id) {
      resetBookForm();
    }
    showAdminMessage("문제집을 삭제했습니다.");
    await loadBooks();
    await loadProblems();
  } catch (error) {
    console.error(error);
    showAdminMessage("문제집 삭제에 실패했습니다.", true);
  }
}

bookForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  hideAdminMessage();

  const payload = {
    title: bookTitle.value.trim(),
    levelLabel: bookLevelLabel.value.trim(),
    order: Number(bookOrder.value),
    description: bookDescription.value.trim(),
    updatedAt: serverTimestamp()
  };

  if (!payload.title) {
    showAdminMessage("문제집 제목을 입력하세요.", true);
    return;
  }

  bookSubmitBtn.disabled = true;

  try {
    if (editingBookId) {
      await updateDoc(doc(db, "problemBooks", editingBookId), payload);
      showAdminMessage("문제집을 수정했습니다.");
    } else {
      await addDoc(collection(db, "problemBooks"), {
        ...payload,
        createdAt: serverTimestamp()
      });
      showAdminMessage("문제집을 추가했습니다.");
    }

    resetBookForm();
    await loadBooks();
  } catch (error) {
    console.error(error);
    showAdminMessage("문제집 저장에 실패했습니다. Firestore 규칙을 확인하세요.", true);
  } finally {
    bookSubmitBtn.disabled = false;
  }
});

bookCancelEdit.addEventListener("click", resetBookForm);

async function loadProblems() {
  const snapshot = await getDocs(collection(db, "problems"));
  const problems = snapshot.docs.map((problemDoc) => ({
    id: problemDoc.id,
    ...problemDoc.data()
  }));

  renderProblemList(problems);
}

function renderProblemList(problems) {
  problemList.innerHTML = "";
  const filterBookId = problemListBookFilter.value;

  let filtered = problems;

  if (filterBookId !== "all") {
    filtered = problems.filter((p) => p.bookId === filterBookId);
  }

  filtered.sort((a, b) => {
    if (a.bookId !== b.bookId) {
      const orderA =
        booksCache.find((book) => book.id === a.bookId)?.order ?? 0;
      const orderB =
        booksCache.find((book) => book.id === b.bookId)?.order ?? 0;
      return orderA - orderB;
    }
    return (a.no ?? 0) - (b.no ?? 0);
  });

  if (filtered.length === 0) {
    problemList.innerHTML = '<p class="admin-empty">등록된 문제가 없습니다.</p>';
    return;
  }

  filtered.forEach((problem) => {
    const book = booksCache.find((b) => b.id === problem.bookId);
    const row = document.createElement("div");
    row.className = "notice-admin-row problem-admin-row";

    row.innerHTML = `
      <div>${problem.no ?? "-"}</div>
      <div>
        <div class="notice-admin-title">${escapeHtml(problem.title)}</div>
        <div class="problem-list-meta">${escapeHtml(book?.title || "문제집 없음")}</div>
      </div>
      <div>${TYPE_LABELS[problem.type] || problem.type}</div>
      <div class="user-actions"></div>
    `;

    const actions = row.querySelector(".user-actions");

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "btn-demote";
    editBtn.textContent = "수정";
    editBtn.addEventListener("click", () => startEditProblem(problem));

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "btn-delete";
    deleteBtn.textContent = "삭제";
    deleteBtn.addEventListener("click", () => removeProblem(problem));

    actions.append(editBtn, deleteBtn);
    problemList.appendChild(row);
  });
}

function startEditProblem(problem) {
  editingProblemId = problem.id;
  problemBookId.value = problem.bookId || "";
  problemType.value = problem.type || "mcq";
  problemNo.value = problem.no ?? 1;
  problemLevel.value = String(problem.level ?? 1);
  problemTitle.value = problem.title || "";
  problemTag.value = problem.tag || "";
  problemStatement.value = problem.statement || "";
  problemCode.value = problem.problemCode || "";
  solutionCode.value = problem.solutionCode || "";
  starterCode.value = problem.starterCode || "";

  toggleTypeFields();

  if (problem.type === "work") {
    testCasesList.innerHTML = "";
    const savedCases = problem.testCases || [];
    if (savedCases.length > 0) {
      savedCases.forEach((tc) => createTestCaseRow(tc));
      while (getTestCaseRowCount() < TEST_CASE_MIN) {
        createTestCaseRow();
      }
    } else {
      initDefaultTestCases();
    }
  } else if (problem.type === "mcq") {
    choicesList.innerHTML = "";
    (problem.choices || []).forEach((choice) => {
      createChoiceRow(choice.id, choice.label);
    });
    if (!problem.choices?.length) {
      initDefaultChoices();
    }
    correctChoiceId.value = problem.correctChoiceId || "";
    syncCorrectChoiceOptions();
  } else {
    acceptableAnswers.value = (problem.acceptableAnswers || []).join("\n");
  }

  problemFormTitle.textContent = "문제 수정";
  problemSubmitBtn.textContent = "수정 저장";
  problemCancelEdit.classList.remove("hidden");
  switchTab("problems");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function removeProblem(problem) {
  if (!confirm(`「${problem.title}」 문제를 삭제할까요?`)) {
    return;
  }

  hideAdminMessage();

  try {
    await deleteDoc(doc(db, "problems", problem.id));
    if (editingProblemId === problem.id) {
      resetProblemForm();
    }
    showAdminMessage("문제를 삭제했습니다.");
    await loadProblems();
  } catch (error) {
    console.error(error);
    showAdminMessage("문제 삭제에 실패했습니다.", true);
  }
}

problemForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  hideAdminMessage();

  const bookId = problemBookId.value;
  const type = problemType.value;

  if (!bookId) {
    showAdminMessage("문제집을 선택하세요.", true);
    return;
  }

  const payload = {
    bookId,
    type,
    no: Number(problemNo.value),
    level: Number(problemLevel.value),
    title: problemTitle.value.trim(),
    tag: problemTag.value.trim(),
    statement: problemStatement.value.trim(),
    updatedAt: serverTimestamp()
  };

  if (!payload.title) {
    showAdminMessage("문제 제목을 입력하세요.", true);
    return;
  }

  if (type === "mcq") {
    const choices = getChoicesFromForm();
    if (choices.length < 2) {
      showAdminMessage("객관식 보기는 2개 이상 필요합니다.", true);
      return;
    }
    if (!correctChoiceId.value) {
      showAdminMessage("정답 보기를 선택하세요.", true);
      return;
    }
    payload.choices = choices;
    payload.correctChoiceId = correctChoiceId.value;
    payload.acceptableAnswers = null;
    payload.solutionCode = null;
    payload.starterCode = null;
    payload.testCases = null;
  } else if (type === "short") {
    const answers = getShortAnswersFromForm();
    if (answers.length === 0) {
      showAdminMessage("단답형 정답을 한 개 이상 입력하세요.", true);
      return;
    }
    payload.acceptableAnswers = answers;
    payload.choices = null;
    payload.correctChoiceId = null;
    payload.solutionCode = null;
    payload.starterCode = null;
    payload.testCases = null;
  } else if (type === "work") {
    const code = solutionCode.value.trim();
    if (!code) {
      showAdminMessage("작업형 모범 코드를 입력하세요.", true);
      return;
    }

    const rawCases = collectRawTestCasesFromForm();
    const duplicateError = validateNoDuplicateInputs(rawCases);
    if (duplicateError) {
      showAdminMessage(duplicateError, true);
      return;
    }

    const testCases = rawCases;

    const countError = validateTestCaseCount(testCases.length);
    if (countError) {
      showAdminMessage(countError, true);
      return;
    }

    const incomplete = testCases.find(
      (tc) => !tc.expectedOutput.trim()
    );
    if (incomplete) {
      showAdminMessage(
        "모든 테스트케이스에 예상 출력이 있어야 합니다. 「출력 생성」을 사용하세요.",
        true
      );
      return;
    }

    payload.solutionCode = code;
    payload.starterCode = starterCode.value.trim() || null;
    payload.workLanguage = "python";
    payload.testCases = testCases;
    payload.problemCode = null;
    payload.choices = null;
    payload.correctChoiceId = null;
    payload.acceptableAnswers = null;
  }

  if (type !== "work") {
    payload.problemCode = problemCode.value.trim() || null;
  }

  problemSubmitBtn.disabled = true;

  try {
    if (editingProblemId) {
      await updateDoc(doc(db, "problems", editingProblemId), payload);
      showAdminMessage("문제를 수정했습니다.");
    } else {
      await addDoc(collection(db, "problems"), {
        ...payload,
        createdAt: serverTimestamp()
      });
      showAdminMessage("문제를 추가했습니다.");
    }

    resetProblemForm();
    problemBookId.value = bookId;
    await loadProblems();
  } catch (error) {
    console.error(error);
    showAdminMessage("문제 저장에 실패했습니다. Firestore 규칙을 확인하세요.", true);
  } finally {
    problemSubmitBtn.disabled = false;
  }
});

problemCancelEdit.addEventListener("click", resetProblemForm);
problemType.addEventListener("change", toggleTypeFields);
addChoiceBtn.addEventListener("click", () => createChoiceRow("", ""));
addTestCaseBtn.addEventListener("click", () => {
  if (getTestCaseRowCount() >= TEST_CASE_MAX) {
    showWorkRunnerStatus(
      `테스트케이스는 최대 ${TEST_CASE_MAX}개까지입니다.`,
      true
    );
    return;
  }
  createTestCaseRow();
});

addEmptyTestCaseBtn.addEventListener("click", () => {
  if (hasEmptyInputInForm()) {
    showWorkRunnerStatus("입력 없음 케이스는 문제당 1개만 추가할 수 있습니다.", true);
    return;
  }
  if (getTestCaseRowCount() >= TEST_CASE_MAX) {
    showWorkRunnerStatus(
      `테스트케이스는 최대 ${TEST_CASE_MAX}개까지입니다.`,
      true
    );
    return;
  }
  createTestCaseRow({ input: "", isSample: false });
  showWorkRunnerStatus(
    "입력 없음 케이스를 추가했습니다. 「출력 생성」으로 예상 출력을 채우세요."
  );
});
generateRandomTcBtn.addEventListener("click", handleGenerateRandomTestCases);
randomTcCount.addEventListener("change", clampRandomTcCountInput);
randomTcCount.addEventListener("blur", clampRandomTcCountInput);
randomTcPattern.addEventListener("change", toggleRandomPatternFields);
problemListBookFilter.addEventListener("change", loadProblems);

bindCodeEditor([problemCode, solutionCode, starterCode]);

onAuthStateChanged(auth, async (user) => {
  if (!(await ensureAdmin(user))) {
    return;
  }

  initDefaultChoices();
  initDefaultTestCases();
  toggleRandomPatternFields();
  toggleTypeFields();
  await loadBooks();
  await loadProblems();
});
