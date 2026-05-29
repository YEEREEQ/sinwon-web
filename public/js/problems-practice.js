import {
  collection,
  getDocs,
  doc,
  getDoc
} from "https://www.gstatic.com/firebasejs/11.8.0/firebase-firestore.js";

import { auth, db } from "./firebase.js";
import { isBookCompleted } from "./book-completion.js";
import { buildSolveUrl, handleSolveLinkClick } from "./solve-open.js";

const PAGE_SIZE = 10;
const TYPE_LABELS = { mcq: "객관식", short: "단답형", work: "작업형" };

const params = new URLSearchParams(location.search);
const bookId = params.get("book");

const practiceTitle = document.getElementById("practiceTitle");
const practiceDesc = document.getElementById("practiceDesc");
const filterLevel = document.getElementById("filterLevel");
const filterKeyword = document.getElementById("filterKeyword");
const practiceListView = document.getElementById("practiceListView");
const practiceGridView = document.getElementById("practiceGridView");
const practiceGrid = document.getElementById("practiceGrid");
const practicePagination = document.getElementById("practicePagination");
const viewTabs = document.querySelectorAll(".view-tab");

let book = null;
let allProblems = [];
let currentPage = 1;
let currentView = "list";
let filteredProblems = [];
let progressMap = {};

function escapeHtml(text) {
  const el = document.createElement("span");
  el.textContent = text ?? "";
  return el.innerHTML;
}

function showLoadError(message) {
  practiceTitle.textContent = "불러오기 실패";
  practiceDesc.textContent = message;
  practiceDesc.classList.add("error");
  practiceListView.innerHTML = `
    <p class="admin-empty">${message}</p>
    <p class="admin-empty"><a href="./problems.html" style="color:#2563eb;font-weight:bold;">← 문제집 목록</a></p>
  `;
}

function applyFilters() {
  const level = filterLevel.value;
  const keyword = filterKeyword.value.trim().toLowerCase();

  filteredProblems = allProblems.filter((problem) => {
    if (level !== "all" && String(problem.level) !== level) {
      return false;
    }

    if (keyword && !problem.title?.toLowerCase().includes(keyword)) {
      return false;
    }

    return true;
  });

  currentPage = 1;
  render();
}

function getPageItems() {
  const start = (currentPage - 1) * PAGE_SIZE;
  return filteredProblems.slice(start, start + PAGE_SIZE);
}

function getProgressStatus(problemId) {
  return progressMap[problemId] || null;
}

function progressCardClass(status) {
  if (status === "correct") return "is-solved";
  if (status === "wrong") return "is-wrong";
  return "";
}

function applyProgressClass(element, status) {
  const cls = progressCardClass(status);
  if (cls) {
    element.classList.add(cls);
  }
}

function progressBadge(status) {
  if (status === "correct") {
    return '<span class="practice-card-result is-correct">맞음</span>';
  }
  if (status === "wrong") {
    return '<span class="practice-card-result is-wrong">오답</span>';
  }
  return "";
}

function progressCellLabel(status, typeLabel) {
  if (status === "correct") return "맞음";
  if (status === "wrong") return "오답";
  return typeLabel;
}

function renderListView(items) {
  if (items.length === 0) {
    practiceListView.innerHTML =
      '<p class="admin-empty">이 문제집에 등록된 문제가 없습니다.</p>';
    return;
  }

  practiceListView.innerHTML = items
    .map((problem) => {
      const typeLabel = TYPE_LABELS[problem.type] || problem.type;
      const status = getProgressStatus(problem.id);
      const href = buildSolveUrl(problem.id, bookId);
      return `
      <a href="${href}" class="practice-card ${progressCardClass(status)}" data-id="${problem.id}" data-problem-id="${problem.id}">
        <div class="practice-card-top">
          <span class="practice-card-no">#${problem.no ?? "-"}</span>
          <span class="practice-card-level">Lv.${problem.level ?? 1}</span>
          <span class="practice-card-tag-inline">${escapeHtml(typeLabel)}</span>
          ${progressBadge(status)}
        </div>
        <h3 class="practice-card-title">${escapeHtml(problem.title)}</h3>
        <span class="practice-card-tag">${escapeHtml(problem.tag || "")}</span>
      </a>
    `;
    })
    .join("");
}

function renderGridView(allFiltered) {
  practiceGrid.innerHTML = "";

  const cells = [...allFiltered];
  while (cells.length < 15) {
    cells.push(null);
  }
  cells.length = 15;

  cells.forEach((problem) => {
    const cell = document.createElement(problem ? "a" : "div");
    cell.className = "problem-cell";

    if (!problem) {
      cell.classList.add("is-empty");
      cell.innerHTML = '<span class="problem-cell-num">-</span>';
      practiceGrid.appendChild(cell);
      return;
    }

    const status = getProgressStatus(problem.id);
    const typeLabel = TYPE_LABELS[problem.type] || "";
    applyProgressClass(cell, status);
    cell.href = buildSolveUrl(problem.id, bookId);
    cell.dataset.problemId = problem.id;
    cell.innerHTML = `
      <span class="problem-cell-num">${problem.no ?? "-"}</span>
      <span class="problem-cell-status">${escapeHtml(progressCellLabel(status, typeLabel))}</span>
    `;
    practiceGrid.appendChild(cell);
  });
}

function renderPagination() {
  const totalPages = Math.max(1, Math.ceil(filteredProblems.length / PAGE_SIZE));

  if (currentView === "grid" || totalPages <= 1) {
    practicePagination.innerHTML = "";
    practicePagination.classList.add("hidden");
    return;
  }

  practicePagination.classList.remove("hidden");

  let html = "";

  if (currentPage > 1) {
    html += `<button type="button" class="page-btn" data-page="${currentPage - 1}">이전</button>`;
  }

  for (let page = 1; page <= totalPages; page++) {
    html += `<button type="button" class="page-btn ${page === currentPage ? "active" : ""}" data-page="${page}">${page}</button>`;
  }

  if (currentPage < totalPages) {
    html += `<button type="button" class="page-btn" data-page="${currentPage + 1}">다음</button>`;
  }

  practicePagination.innerHTML = html;

  practicePagination.querySelectorAll(".page-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentPage = Number(btn.dataset.page);
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });
}

function render() {
  const pageItems = getPageItems();

  if (currentView === "list") {
    practiceListView.classList.remove("hidden");
    practiceGridView.classList.add("hidden");
    renderListView(pageItems);
    renderPagination();
  } else {
    practiceListView.classList.add("hidden");
    practiceGridView.classList.remove("hidden");
    renderGridView(filteredProblems);
    practicePagination.classList.add("hidden");
  }
}

function updatePracticeHeader(isCompleted) {
  const badge = isCompleted
    ? ' <span class="book-complete-badge">완료</span>'
    : "";

  practiceTitle.innerHTML = `${escapeHtml(book.title)}${badge}`;
  practiceDesc.textContent =
    book.description || "문제를 선택해 풀이를 시작하세요.";
  document.title = isCompleted
    ? `${book.title} (완료) | 연습하기`
    : `${book.title} | 연습하기`;
}

function bindSolveLinkClicks(container) {
  if (!container || container.dataset.solveBound) return;
  container.dataset.solveBound = "1";
  container.addEventListener("click", (event) => {
    const link = event.target.closest("a[data-problem-id]");
    if (!link) return;
    handleSolveLinkClick(event, link.dataset.problemId, bookId);
  });
}

function bindEvents() {
  filterLevel.addEventListener("change", applyFilters);
  filterKeyword.addEventListener("input", applyFilters);

  bindSolveLinkClicks(practiceListView);
  bindSolveLinkClicks(practiceGrid);

  viewTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      viewTabs.forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      currentView = tab.dataset.view;
      render();
    });
  });
}

async function loadBookAndProblems() {
  if (!bookId) {
    showLoadError("문제집 ID가 없습니다. 목록에서 다시 선택해 주세요.");
    return;
  }

  try {
    const bookDoc = await getDoc(doc(db, "problemBooks", bookId));

    if (!bookDoc.exists()) {
      showLoadError("문제집을 찾을 수 없습니다. 목록에서 다시 선택해 주세요.");
      return;
    }

    book = { id: bookDoc.id, ...bookDoc.data() };

    updatePracticeHeader(false);

    try {
      const problemsSnap = await getDocs(collection(db, "problems"));
      allProblems = problemsSnap.docs
        .map((problemDoc) => ({ id: problemDoc.id, ...problemDoc.data() }))
        .filter((p) => p.bookId === bookId)
        .sort((a, b) => (a.no ?? 0) - (b.no ?? 0));
    } catch (error) {
      console.error(error);
      if (error.code === "permission-denied") {
        allProblems = [];
        practiceDesc.textContent =
          "문제 목록을 볼 권한이 없습니다. (user 또는 admin 승인 필요)";
      } else {
        throw error;
      }
    }

    try {
      const uid = auth.currentUser.uid;
      const problemIdSet = new Set(allProblems.map((p) => p.id));
      const progressSnap = await getDocs(
        collection(db, "users", uid, "progress")
      );
      progressMap = {};
      progressSnap.docs.forEach((progressDoc) => {
        if (!problemIdSet.has(progressDoc.id)) {
          return;
        }
        const status = progressDoc.data().status;
        if (status === "correct" || status === "wrong") {
          progressMap[progressDoc.id] = status;
        }
      });
    } catch (error) {
      console.error(error);
      progressMap = {};
      if (error.code === "permission-denied") {
        practiceDesc.textContent +=
          " (풀이 기록을 불러오지 못했습니다. Firestore progress 규칙 배포를 확인하세요.)";
      }
    }

    const correctIds = new Set(
      Object.entries(progressMap)
        .filter(([, status]) => status === "correct")
        .map(([problemId]) => problemId)
    );
    const bookCompleted = isBookCompleted(
      allProblems.map((p) => p.id),
      correctIds
    );
    updatePracticeHeader(bookCompleted);

    applyFilters();
    bindEvents();
  } catch (error) {
    console.error(error);

    if (error.code === "permission-denied") {
      showLoadError(
        "문제집을 읽을 권한이 없습니다. 로그인 상태와 Firestore problemBooks 규칙을 확인하세요."
      );
      return;
    }

    showLoadError(`오류: ${error.message || error.code}`);
  }
}

async function initPracticePage() {
  await auth.authStateReady();

  if (!auth.currentUser) {
    const returnUrl = `${location.pathname}${location.search}`;
    location.href = `./login.html?next=${encodeURIComponent(returnUrl)}`;
    return;
  }

  await loadBookAndProblems();
}

initPracticePage();
