import { signOut } from "https://www.gstatic.com/firebasejs/11.8.0/firebase-auth.js";
import {
  collection,
  doc,
  deleteDoc,
  getDoc,
  getDocs
} from "https://www.gstatic.com/firebasejs/11.8.0/firebase-firestore.js";

import { auth, db } from "./firebase.js";
import { buildSolveUrl } from "./solve-open.js";

const TYPE_LABELS = { mcq: "객관식", short: "단답형", work: "작업형" };

const profileUser = document.getElementById("profileUser");
const solvedList = document.getElementById("solvedList");
const solvedCount = document.getElementById("solvedCount");
const logoutBtn = document.getElementById("logoutBtn");
const profileMessage = document.getElementById("profileMessage");

function escapeHtml(text) {
  const el = document.createElement("span");
  el.textContent = text ?? "";
  return el.innerHTML;
}

function showMessage(message, isError = false) {
  profileMessage.textContent = message;
  profileMessage.classList.remove("hidden", "error");
  profileMessage.classList.toggle("error", isError);
}

function renderUserCard(userData) {
  const roleLabel =
    userData.role === "admin"
      ? "관리자"
      : userData.role === "user"
        ? "회원"
        : "승인 대기";

  profileUser.innerHTML = `
    <p class="profile-user-name">${escapeHtml(userData.name)}</p>
    <p class="profile-user-meta">학번 ${escapeHtml(userData.studentId || "-")}</p>
    <span class="profile-role-badge">${escapeHtml(roleLabel)}</span>
  `;
}

async function loadSolvedProblems(uid) {
  solvedList.innerHTML = '<p class="profile-loading">불러오는 중…</p>';

  try {
    const progressSnap = await getDocs(
      collection(db, "users", uid, "progress")
    );

    const solved = progressSnap.docs
      .map((progressDoc) => ({
        problemId: progressDoc.id,
        ...progressDoc.data()
      }))
      .filter((item) => item.status === "correct");

    if (solved.length === 0) {
      solvedCount.textContent = "0";
      solvedList.innerHTML =
        '<p class="admin-empty">아직 맞힌 문제가 없습니다. 문제 탭에서 풀어 보세요.</p>';
      return;
    }

    const rows = (
      await Promise.all(
        solved.map(async (item) => {
          let problemDoc;

          try {
            problemDoc = await getDoc(doc(db, "problems", item.problemId));
          } catch (error) {
            console.error(error);
            return null;
          }

          if (!problemDoc.exists()) {
            try {
              await deleteDoc(doc(db, "users", uid, "progress", item.problemId));
            } catch (error) {
              console.error(error);
            }
            return null;
          }

          const data = problemDoc.data();
          const title = data.title || "문제";
          const level = data.level ?? 1;
          const type = TYPE_LABELS[data.type] || data.type || "";
          const bookId = item.bookId || data.bookId || "";
          let bookTitle = "";

          if (bookId) {
            try {
              const bookDoc = await getDoc(doc(db, "problemBooks", bookId));
              if (bookDoc.exists()) {
                bookTitle = bookDoc.data().title || "";
              }
            } catch (error) {
              console.error(error);
            }
          }

          const href = buildSolveUrl(item.problemId, bookId || undefined);

          return {
            title,
            level,
            type,
            bookTitle,
            href,
            problemId: item.problemId
          };
        })
      )
    ).filter(Boolean);

    solvedCount.textContent = String(rows.length);

    if (rows.length === 0) {
      solvedList.innerHTML =
        '<p class="admin-empty">아직 맞힌 문제가 없습니다. 문제 탭에서 풀어 보세요.</p>';
      return;
    }

    rows.sort((a, b) => a.title.localeCompare(b.title, "ko"));

    solvedList.innerHTML = rows
      .map(
        (row) => `
      <a href="${row.href}" class="profile-solved-card">
        <div class="profile-solved-top">
          <span class="profile-solved-level">Lv.${row.level}</span>
          ${row.type ? `<span class="profile-solved-type">${escapeHtml(row.type)}</span>` : ""}
        </div>
        <h3 class="profile-solved-title">${escapeHtml(row.title)}</h3>
        ${row.bookTitle ? `<p class="profile-solved-book">${escapeHtml(row.bookTitle)}</p>` : ""}
      </a>
    `
      )
      .join("");
  } catch (error) {
    console.error(error);
    solvedList.innerHTML = "";
    if (error.code === "permission-denied") {
      showMessage(
        "맞힌 문제 목록을 불러올 수 없습니다. 로그인 상태를 확인하세요.",
        true
      );
      return;
    }
    showMessage(`목록 불러오기 실패: ${error.message}`, true);
  }
}

logoutBtn.addEventListener("click", async () => {
  logoutBtn.disabled = true;

  try {
    await signOut(auth);
    location.href = "./login.html";
  } catch (error) {
    console.error(error);
    showMessage("로그아웃에 실패했습니다.", true);
    logoutBtn.disabled = false;
  }
});

async function initProfile() {
  await auth.authStateReady();

  if (!auth.currentUser) {
    location.href = `./login.html?next=${encodeURIComponent(location.pathname)}`;
    return;
  }

  const uid = auth.currentUser.uid;
  const userDoc = await getDoc(doc(db, "users", uid));

  if (!userDoc.exists()) {
    showMessage("유저 정보가 없습니다. 관리자에게 문의하세요.", true);
    return;
  }

  renderUserCard(userDoc.data());
  await loadSolvedProblems(uid);
}

initProfile();
