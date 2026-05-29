import {
  collection,
  getDocs
} from "https://www.gstatic.com/firebasejs/11.8.0/firebase-firestore.js";

import { auth, db } from "./firebase.js";
import {
  buildProblemsByBook,
  getBookCompletionMap,
  loadCorrectProblemIds
} from "./book-completion.js";
import { getNoticeNumber } from "./notice-utils.js";

const bookList = document.getElementById("bookList");

function escapeHtml(text) {
  const el = document.createElement("span");
  el.textContent = text ?? "";
  return el.innerHTML;
}

function renderBookList(books, completionByBook) {
  bookList.innerHTML = "";

  if (books.length === 0) {
    bookList.innerHTML =
      '<p class="admin-empty">등록된 문제집이 없습니다. 어드민에서 문제집을 추가하세요.</p>';
    return;
  }

  const total = books.length;

  books.forEach((book, index) => {
    const number = getNoticeNumber(index, total);
    const isCompleted = Boolean(completionByBook[book.id]);
    const row = document.createElement("a");
    row.className = `notice-row book-list-row${isCompleted ? " is-completed" : ""}`;
    row.href = `/problems-practice.html?book=${encodeURIComponent(book.id)}`;

    const countLabel =
      typeof book.problemCount === "number"
        ? `${book.problemCount}문제`
        : "-";

    const statusLabel = isCompleted
      ? '<span class="book-complete-badge">완료</span>'
      : "";

    row.innerHTML = `
      <div class="notice-number">${number}</div>
      <div class="book-list-title">${escapeHtml(book.title)}</div>
      <div>${countLabel}</div>
      <div>${escapeHtml(book.levelLabel || "-")}</div>
      <div class="book-list-status">${statusLabel}</div>
    `;

    bookList.appendChild(row);
  });
}

async function loadBooks() {
  bookList.innerHTML = '<p class="admin-loading">불러오는 중...</p>';

  try {
    const uid = auth.currentUser.uid;

    const [booksSnap, problemsSnap, correctIds] = await Promise.all([
      getDocs(collection(db, "problemBooks")),
      getDocs(collection(db, "problems")).catch(() => ({ docs: [] })),
      loadCorrectProblemIds(uid)
    ]);

    const problemsByBook = buildProblemsByBook(problemsSnap.docs);
    const completionByBook = getBookCompletionMap(problemsByBook, correctIds);

    const countByBook = {};
    Object.entries(problemsByBook).forEach(([bookId, ids]) => {
      countByBook[bookId] = ids.length;
    });

    const books = booksSnap.docs
      .map((bookDoc) => ({
        id: bookDoc.id,
        ...bookDoc.data(),
        problemCount: countByBook[bookDoc.id] || 0
      }))
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    renderBookList(books, completionByBook);
  } catch (error) {
    console.error(error);
    const hint =
      error.code === "permission-denied"
        ? "Firestore에 problemBooks 읽기 규칙이 필요합니다."
        : "네트워크 또는 규칙 오류";
    bookList.innerHTML = `<p class="admin-empty">문제집을 불러오지 못했습니다. (${hint})</p>`;
  }
}

async function initProblemsPage() {
  await auth.authStateReady();

  if (!auth.currentUser) {
    bookList.innerHTML = `
      <p class="admin-empty">
        문제집을 보려면 <a href="./login.html" style="color:#2563eb;font-weight:bold;">로그인</a>이 필요합니다.
      </p>
    `;
    return;
  }

  loadBooks();
}

initProblemsPage();
