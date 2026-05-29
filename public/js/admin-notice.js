import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.8.0/firebase-auth.js";

import {
  collection,
  doc,
  getDoc,
  addDoc,
  deleteDoc,
  serverTimestamp,
  query,
  orderBy,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/11.8.0/firebase-firestore.js";

import { auth, db } from "./firebase.js";
import { getNoticeNumber } from "./notice-utils.js";

const noticeForm = document.getElementById("noticeForm");
const noticeDate = document.getElementById("noticeDate");
const noticeTitle = document.getElementById("noticeTitle");
const noticeWriter = document.getElementById("noticeWriter");
const noticeContent = document.getElementById("noticeContent");
const noticeList = document.getElementById("noticeList");
const adminMessage = document.getElementById("adminMessage");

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

function todayString() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

async function ensureAdmin(user) {
  if (!user) {
    alert("로그인이 필요합니다.");
    location.href = "./login.html";
    return null;
  }

  const userDoc = await getDoc(doc(db, "users", user.uid));

  if (!userDoc.exists()) {
    alert("유저 정보가 없습니다.");
    location.href = "./index.html";
    return null;
  }

  const userData = userDoc.data();

  if (userData.role !== "admin") {
    alert("관리자만 접근할 수 있습니다.");
    location.href = "./index.html";
    return null;
  }

  return userData;
}

function renderNotices(snapshot) {
  noticeList.innerHTML = "";

  if (snapshot.empty) {
    noticeList.innerHTML = '<p class="admin-empty">등록된 공지가 없습니다.</p>';
    return;
  }

  const docs = snapshot.docs;
  const total = docs.length;

  for (let index = 0; index < docs.length; index++) {
    const noticeDoc = docs[index];
    const notice = noticeDoc.data();
    const number = getNoticeNumber(index, total);
    const row = document.createElement("div");
    row.className = "notice-admin-row";

    row.innerHTML = `
      <div class="notice-number">${number}</div>
      <div>${escapeHtml(notice.date)}</div>
      <div class="notice-admin-title">${escapeHtml(notice.title)}</div>
      <div>${escapeHtml(notice.writer)}</div>
      <div class="user-actions"></div>
    `;

    const actions = row.querySelector(".user-actions");
    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "btn-delete";
    deleteBtn.textContent = "삭제";
    deleteBtn.addEventListener("click", () =>
      removeNotice(noticeDoc.id, notice.title)
    );
    actions.appendChild(deleteBtn);

    noticeList.appendChild(row);
  }
}

let unsubscribeNotices = null;

function subscribeNotices() {
  if (unsubscribeNotices) {
    unsubscribeNotices();
    unsubscribeNotices = null;
  }

  const noticeQuery = query(
    collection(db, "notices"),
    orderBy("createdAt", "desc")
  );

  unsubscribeNotices = onSnapshot(
    noticeQuery,
    (snapshot) => renderNotices(snapshot),
    (error) => {
      console.error(error);
      noticeList.innerHTML = "";
      showAdminMessage("공지 목록을 불러오지 못했습니다.", true);
    }
  );
}

async function removeNotice(noticeId, title) {
  if (!confirm(`「${title || "공지"}」를 삭제할까요?`)) {
    return;
  }

  hideAdminMessage();

  try {
    await deleteDoc(doc(db, "notices", noticeId));
    showAdminMessage("공지를 삭제했습니다.");
  } catch (error) {
    console.error(error);
    showAdminMessage("삭제에 실패했습니다.", true);
  }
}

noticeForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  hideAdminMessage();

  const date = noticeDate.value.trim();
  const title = noticeTitle.value.trim();
  const writer = noticeWriter.value.trim();
  const content = noticeContent.value.trim();

  if (!date || !title || !writer || !content) {
    showAdminMessage("날짜, 제목, 글쓴이, 내용을 모두 입력하세요.", true);
    return;
  }

  const submitBtn = noticeForm.querySelector('button[type="submit"]');
  submitBtn.disabled = true;

  try {
    await addDoc(collection(db, "notices"), {
      date,
      title,
      writer,
      content,
      createdAt: serverTimestamp()
    });

    noticeForm.reset();
    noticeDate.value = todayString();
    showAdminMessage("공지를 등록했습니다.");

    if (noticeWriter.dataset.prefill) {
      noticeWriter.value = noticeWriter.dataset.prefill;
    }
  } catch (error) {
    console.error(error);
    showAdminMessage("등록에 실패했습니다. Firestore 권한을 확인하세요.", true);
  } finally {
    submitBtn.disabled = false;
  }
});

onAuthStateChanged(auth, async (user) => {
  const adminData = await ensureAdmin(user);

  if (!adminData) {
    return;
  }

  noticeDate.value = todayString();

  if (adminData.name) {
    noticeWriter.value = adminData.name;
    noticeWriter.dataset.prefill = adminData.name;
  }

  subscribeNotices();
});
