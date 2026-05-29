import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.8.0/firebase-firestore.js";

import { auth, db } from "./firebase.js";
import { runPython } from "./python-runner.js";
import { bindCodeEditor } from "./code-indent.js";
import {
  runAgainstTestCases,
  formatSampleInputDisplay,
  formatSampleOutputDisplay,
  TEST_CASE_MIN
} from "./work-testcases.js";
import { initSolveResizers } from "./solve-resize.js";

const TYPE_LABELS = { mcq: "객관식", short: "단답형", work: "작업형" };

const params = new URLSearchParams(location.search);
const problemId = params.get("id");
const bookId = params.get("book");

const backToBook = document.getElementById("backToBook");
const solveBreadcrumb = document.getElementById("solveBreadcrumb");
const problemLevel = document.getElementById("problemLevel");
const problemType = document.getElementById("problemType");
const problemNo = document.getElementById("problemNo");
const problemTitle = document.getElementById("problemTitle");
const problemStatement = document.getElementById("problemStatement");
const problemRefCodeWrap = document.getElementById("problemRefCodeWrap");
const problemRefCodeTitle = document.getElementById("problemRefCodeTitle");
const problemCodeBlock = document.getElementById("problemCodeBlock");
const problemCodeEl = problemCodeBlock?.querySelector("code");
const solveWorkspace = document.getElementById("solveWorkspace");
const quizWorkspace = document.getElementById("quizWorkspace");
const workspaceTabLabel = document.getElementById("workspaceTabLabel");
const workForm = document.getElementById("workForm");
const workCode = document.getElementById("workCode");
const workSubmitBtn = document.getElementById("workSubmitBtn");
const workTestBtn = document.getElementById("workTestBtn");
const workTestInput = document.getElementById("workTestInput");
const workTestOutput = document.getElementById("workTestOutput");
const workTestError = document.getElementById("workTestError");
const workRunnerHint = document.getElementById("workRunnerHint");
const workSampleTests = document.getElementById("workSampleTests");
const mcqForm = document.getElementById("mcqForm");
const shortForm = document.getElementById("shortForm");
const mcqChoices = document.getElementById("mcqChoices");
const shortAnswer = document.getElementById("shortAnswer");
const problemResult = document.getElementById("problemResult");

let problemData = null;

function escapeHtml(text) {
  const el = document.createElement("span");
  el.textContent = text ?? "";
  return el.innerHTML;
}

function showResult(message, isCorrect) {
  problemResult.textContent = message;
  problemResult.classList.remove("hidden", "is-correct", "is-wrong");
  problemResult.classList.add(isCorrect ? "is-correct" : "is-wrong");
}

function hideResult() {
  problemResult.classList.add("hidden");
}

function renderMcqForm(problem) {
  mcqChoices.innerHTML = "";

  (problem.choices || []).forEach((choice) => {
    const label = document.createElement("label");
    label.className = "mcq-choice-label";

    label.innerHTML = `
      <input type="radio" name="mcq" value="${escapeHtml(choice.id)}" required />
      <span><strong>${escapeHtml(choice.id)}.</strong> ${escapeHtml(choice.label)}</span>
    `;

    mcqChoices.appendChild(label);
  });
}

function renderProblem(problem) {
  problemData = problem;

  if (bookId) {
    backToBook.href = `/problems-practice.html?book=${encodeURIComponent(bookId)}`;
  } else if (problem.bookId) {
    backToBook.href = `/problems-practice.html?book=${encodeURIComponent(problem.bookId)}`;
  } else {
    backToBook.href = "./problems.html";
  }

  problemLevel.textContent = `Lv.${problem.level ?? 1}`;
  problemType.textContent = TYPE_LABELS[problem.type] || problem.type;
  problemNo.textContent = `#${problem.no ?? "-"}`;
  problemTitle.textContent = problem.title || "문제";
  problemStatement.textContent =
    problem.statement || "문제 설명이 없습니다.";

  const refCodeText =
    problem.type === "work" ? null : problem.problemCode?.trim();
  const hasRefCode = Boolean(refCodeText && problemCodeEl && problemRefCodeWrap);

  if (problemRefCodeTitle) {
    problemRefCodeTitle.textContent = "참고 코드";
  }

  if (hasRefCode) {
    problemCodeEl.textContent = refCodeText;
    problemRefCodeWrap.classList.remove("hidden");
  } else {
    if (problemCodeEl) problemCodeEl.textContent = "";
    problemRefCodeWrap?.classList.add("hidden");
  }

  if (solveBreadcrumb) {
    solveBreadcrumb.innerHTML = `문제 풀이 · <strong>${escapeHtml(problem.title || "문제")}</strong>`;
  }

  document.title = `${problem.title || "문제"} | 풀이`;

  mcqForm.classList.add("hidden");
  shortForm.classList.add("hidden");
  workForm.classList.add("hidden");
  quizWorkspace?.classList.add("hidden");
  solveWorkspace?.classList.remove("solve-pane-quiz");
  hideWorkTestOutput();

  if (problem.type === "mcq") {
    renderMcqForm(problem);
    mcqForm.classList.remove("hidden");
    quizWorkspace?.classList.remove("hidden");
    solveWorkspace?.classList.add("solve-pane-quiz");
    if (workspaceTabLabel) workspaceTabLabel.textContent = "정답 선택";
  } else if (problem.type === "short") {
    shortForm.classList.remove("hidden");
    shortAnswer.value = "";
    quizWorkspace?.classList.remove("hidden");
    solveWorkspace?.classList.add("solve-pane-quiz");
    if (workspaceTabLabel) workspaceTabLabel.textContent = "답안 입력";
  } else if (problem.type === "work") {
    renderWorkForm(problem);
    workForm.classList.remove("hidden");
    if (workspaceTabLabel) workspaceTabLabel.textContent = "코드";
    if (workRunnerHint) {
      workRunnerHint.textContent = "Tab·Shift+Tab·Enter(: 뒤) 들여쓰기";
    }
  }
}

function renderWorkForm(problem) {
  const starter = problem.starterCode?.trim() || "";
  const saved = problem.savedCode?.trim();
  workCode.value = saved || starter;

  const samples = (problem.testCases || []).filter((tc) => tc.isSample);

  if (samples.length === 0) {
    workSampleTests.classList.add("hidden");
    workSampleTests.innerHTML = "";
    if (workTestInput) {
      workTestInput.value = "";
    }
    return;
  }

  if (workTestInput) {
    workTestInput.value = samples[0].input ?? "";
  }

  workSampleTests.classList.remove("hidden");
  workSampleTests.innerHTML = `
    <h3 class="work-sample-title">입출력 예시</h3>
    ${samples
      .map(
        (tc, index) => `
      <div class="work-sample-card">
        <strong>예제 ${index + 1}</strong>
        <div class="work-sample-io">
          <div>
            <span class="work-io-label">입력</span>
            <pre class="work-io-pre">${escapeHtml(formatSampleInputDisplay(tc.input))}</pre>
          </div>
          <div>
            <span class="work-io-label">출력</span>
            <pre class="work-io-pre">${escapeHtml(formatSampleOutputDisplay(tc.expectedOutput))}</pre>
          </div>
        </div>
      </div>
    `
      )
      .join("")}
  `;
}

function formatWorkJudgeMessage(judge) {
  return `${judge.passedCount} / ${judge.total}개 맞음`;
}

function hideWorkTestOutput() {
  if (workTestOutput) workTestOutput.textContent = "";
  workTestError.classList.add("hidden");
  workTestError.textContent = "";
}

function setWorkButtonsBusy(busy) {
  workTestBtn.disabled = busy;
  workSubmitBtn.disabled = busy;
}

function checkMcqAnswer(selectedId) {
  return selectedId === problemData.correctChoiceId;
}

function checkShortAnswer(value) {
  const normalized = value.trim().toLowerCase();
  const answers = problemData.acceptableAnswers || [];

  return answers.some((answer) => answer.trim().toLowerCase() === normalized);
}

function getReturnUrl() {
  const bid = bookId || problemData?.bookId;
  if (bid) {
    return `/problems-practice.html?book=${encodeURIComponent(bid)}`;
  }
  return "./problems.html";
}

async function saveProgress(status, { submittedCode } = {}) {
  const uid = auth.currentUser?.uid;
  if (!uid || !problemId) {
    return;
  }

  const progressRef = doc(db, "users", uid, "progress", problemId);
  const base = {
    problemId,
    bookId: bookId || problemData?.bookId || null,
    updatedAt: serverTimestamp()
  };

  if (typeof submittedCode === "string") {
    base.submittedCode = submittedCode;
  }

  if (status === "wrong") {
    const existing = await getDoc(progressRef);
    if (existing.exists() && existing.data().status === "correct") {
      if (typeof submittedCode === "string") {
        await setDoc(
          progressRef,
          {
            submittedCode,
            updatedAt: serverTimestamp()
          },
          { merge: true }
        );
      }
      return;
    }
  }

  await setDoc(progressRef, { ...base, status }, { merge: true });
}

async function handleAnswer(isCorrect, resultMessage, submittedCode) {
  try {
    const opts =
      problemData?.type === "work" && typeof submittedCode === "string"
        ? { submittedCode }
        : {};
    await saveProgress(isCorrect ? "correct" : "wrong", opts);
  } catch (error) {
    console.error(error);
    showResult("진도 저장에 실패했습니다. 다시 시도해 주세요.", false);
    return;
  }

  const defaultMessage = isCorrect
    ? "정답입니다!"
    : "오답입니다. 다시 시도해 보세요.";

  showResult(resultMessage ?? defaultMessage, isCorrect);

  if (isCorrect) {
    setTimeout(() => {
      if (window.opener && !window.opener.closed) {
        try {
          window.opener.location.reload();
        } catch {
          /* cross-origin */
        }
        window.close();
      } else {
        location.href = getReturnUrl();
      }
    }, 800);
  }
}

mcqForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  hideResult();

  const selected = mcqForm.querySelector('input[name="mcq"]:checked');

  if (!selected) {
    showResult("보기를 선택하세요.", false);
    return;
  }

  await handleAnswer(checkMcqAnswer(selected.value));
});

shortForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  hideResult();

  const value = shortAnswer.value;

  if (!value.trim()) {
    showResult("답을 입력하세요.", false);
    return;
  }

  await handleAnswer(checkShortAnswer(value));
});

workTestBtn.addEventListener("click", async () => {
  hideResult();
  hideWorkTestOutput();

  const code = workCode.value.trim();
  if (!code) {
    workTestError.textContent = "제출 코드를 먼저 작성하세요.";
    workTestError.classList.remove("hidden");
    return;
  }

  setWorkButtonsBusy(true);
  if (workRunnerHint) {
    workRunnerHint.textContent =
      "실행 중… (최초 실행 시 Python 로딩으로 시간이 걸릴 수 있습니다)";
  }

  try {
    const stdin = workTestInput.value;
    const result = await runPython(code, stdin);

    if (result.error) {
      workTestError.textContent = result.error;
      workTestError.classList.remove("hidden");
      return;
    }

    workTestOutput.textContent = result.stdout || "(출력 없음)";
  } catch (error) {
    console.error(error);
    workTestError.textContent = `실행 오류: ${error.message}`;
    workTestError.classList.remove("hidden");
  } finally {
    setWorkButtonsBusy(false);
    if (workRunnerHint) {
      workRunnerHint.textContent = "Tab·Shift+Tab·Enter(: 뒤) 들여쓰기";
    }
  }
});

workForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  hideResult();
  hideWorkTestOutput();

  const code = workCode.value.trim();
  if (!code) {
    showResult("코드를 입력하세요.", false);
    return;
  }

  const testCases = problemData?.testCases || [];
  if (testCases.length < TEST_CASE_MIN) {
    showResult(
      `이 문제의 테스트케이스가 부족합니다. (최소 ${TEST_CASE_MIN}개 필요)`,
      false
    );
    return;
  }

  setWorkButtonsBusy(true);
  if (workRunnerHint) {
    workRunnerHint.textContent =
      "채점 중… (최초 실행 시 Python 환경 로딩으로 시간이 걸릴 수 있습니다)";
  }

  try {
    const judge = await runAgainstTestCases(code, testCases);
    await handleAnswer(
      judge.allPassed,
      formatWorkJudgeMessage(judge),
      workCode.value
    );
  } catch (error) {
    console.error(error);
    showResult(`채점 오류: ${error.message}`, false);
  } finally {
    setWorkButtonsBusy(false);
    if (workRunnerHint) {
      workRunnerHint.textContent = "Tab·Shift+Tab·Enter(: 뒤) 들여쓰기";
    }
  }
});

async function loadProblem() {
  if (!problemId) {
    problemTitle.textContent = "문제를 찾을 수 없습니다";
    problemStatement.textContent = "잘못된 주소입니다.";
    return;
  }

  try {
    const uid = auth.currentUser?.uid;
    const problemRef = doc(db, "problems", problemId);
    const progressRef =
      uid ? doc(db, "users", uid, "progress", problemId) : null;

    const [problemDoc, progressDoc] = await Promise.all([
      getDoc(problemRef),
      progressRef ? getDoc(progressRef) : Promise.resolve(null)
    ]);

    if (!problemDoc.exists()) {
      problemTitle.textContent = "문제를 찾을 수 없습니다";
      problemStatement.textContent =
        "삭제되었거나 존재하지 않는 문제입니다.";
      return;
    }

    const problem = { id: problemDoc.id, ...problemDoc.data() };
    if (problem.type === "work" && progressDoc?.exists()) {
      const saved = progressDoc.data().submittedCode;
      if (typeof saved === "string" && saved.length > 0) {
        problem.savedCode = saved;
      }
    }

    renderProblem(problem);
  } catch (error) {
    console.error(error);
    problemTitle.textContent = "불러오기 실패";
    problemStatement.textContent =
      error.code === "permission-denied"
        ? "문제를 읽을 권한이 없습니다. 로그인 및 Firestore 규칙을 확인하세요."
        : error.message;
  }
}

function updateSolveInquiryLink() {
  if (!problemId) return;
  const q = new URLSearchParams({ category: "problem-solve", problem: problemId });
  if (bookId) q.set("book", bookId);
  const href = `./inquiries.html?${q.toString()}`;
  const navLink = document.getElementById("inquiryNavLink");
  if (navLink) navLink.href = href;
}

async function init() {
  updateSolveInquiryLink();
  await auth.authStateReady();

  if (!auth.currentUser) {
    const returnUrl = `${location.pathname}${location.search}`;
    location.href = `./login.html?next=${encodeURIComponent(returnUrl)}`;
    return;
  }

  await loadProblem();
}

bindCodeEditor(workCode);

initSolveResizers();
init();
