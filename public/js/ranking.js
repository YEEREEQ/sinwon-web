import {
  collection,
  getDocs
} from "https://www.gstatic.com/firebasejs/11.8.0/firebase-firestore.js";

import { auth, db } from "./firebase.js";

const rankingList = document.getElementById("rankingList");
const rankingMessage = document.getElementById("rankingMessage");
const rankingMyRank = document.getElementById("rankingMyRank");

function escapeHtml(text) {
  const el = document.createElement("span");
  el.textContent = text ?? "";
  return el.innerHTML;
}

function showMessage(message, isError = false) {
  rankingMessage.textContent = message;
  rankingMessage.classList.remove("hidden");
  rankingMessage.classList.toggle("error", isError);
}

async function loadProblemsMap() {
  const problemsSnap = await getDocs(collection(db, "problems"));
  const map = new Map();

  problemsSnap.docs.forEach((problemDoc) => {
    map.set(problemDoc.id, true);
  });

  return map;
}

async function getSolvedCount(uid, problemsMap) {
  const progressSnap = await getDocs(
    collection(db, "users", uid, "progress")
  );

  let solvedCount = 0;

  progressSnap.docs.forEach((progressDoc) => {
    const data = progressDoc.data();
    if (data.status === "correct" && problemsMap.has(progressDoc.id)) {
      solvedCount += 1;
    }
  });

  return solvedCount;
}

function renderMyRank(entry, rank) {
  if (!entry) {
    rankingMyRank.classList.add("hidden");
    return;
  }

  rankingMyRank.classList.remove("hidden");
  rankingMyRank.innerHTML = `
    <strong>내 순위</strong>
    <span>${rank}위</span>
    <span>${escapeHtml(entry.name)}</span>
    <span class="ranking-my-detail">${entry.solvedCount}문제</span>
  `;
}

function renderRankingList(entries, currentUid) {
  if (entries.length === 0) {
    rankingList.innerHTML =
      '<p class="admin-empty">랭킹에 표시할 회원이 없습니다.</p>';
    return;
  }

  let rank = 0;
  let prevCount = null;
  let myEntry = null;
  let myRank = 0;

  const rows = entries
    .map((entry, index) => {
      if (entry.solvedCount !== prevCount) {
        rank = index + 1;
        prevCount = entry.solvedCount;
      }

      if (entry.id === currentUid) {
        myEntry = entry;
        myRank = rank;
      }

      const isMe = entry.id === currentUid;
      const medalClass =
        rank === 1
          ? "rank-gold"
          : rank === 2
            ? "rank-silver"
            : rank === 3
              ? "rank-bronze"
              : "";

      return `
        <div class="notice-row ranking-row ${isMe ? "is-me" : ""}">
          <div class="ranking-rank ${medalClass}">${rank}</div>
          <div class="ranking-name">${escapeHtml(entry.name)}</div>
          <div class="ranking-student-id">${escapeHtml(entry.studentId)}</div>
          <div class="ranking-count">${entry.solvedCount}</div>
        </div>
      `;
    })
    .join("");

  rankingList.innerHTML = rows;
  renderMyRank(myEntry, myRank);
}

async function loadRanking() {
  rankingList.innerHTML = '<p class="profile-loading">불러오는 중…</p>';
  rankingMyRank.classList.add("hidden");

  try {
    const problemsMap = await loadProblemsMap();
    const usersSnap = await getDocs(collection(db, "users"));
    const currentUid = auth.currentUser?.uid;

    const entries = await Promise.all(
      usersSnap.docs.map(async (userDoc) => {
        const data = userDoc.data();
        const solvedCount = await getSolvedCount(userDoc.id, problemsMap);

        return {
          id: userDoc.id,
          name: data.name || "이름 없음",
          studentId: data.studentId || "-",
          role: data.role || "guest",
          solvedCount
        };
      })
    );

    const ranked = entries
      .filter((entry) => entry.role === "user")
      .sort((a, b) => {
        if (b.solvedCount !== a.solvedCount) {
          return b.solvedCount - a.solvedCount;
        }
        return a.name.localeCompare(b.name, "ko");
      });

    renderRankingList(ranked, currentUid);
  } catch (error) {
    console.error(error);
    rankingList.innerHTML = "";

    if (error.code === "permission-denied") {
      showMessage(
        "랭킹을 불러올 권한이 없습니다. 로그인 후 다시 시도하세요.",
        true
      );
      return;
    }

    showMessage(`랭킹 불러오기 실패: ${error.message}`, true);
  }
}

async function initRanking() {
  await auth.authStateReady();

  if (!auth.currentUser) {
    location.href = `./login.html?next=${encodeURIComponent(location.pathname)}`;
    return;
  }

  await loadRanking();
}

initRanking();
