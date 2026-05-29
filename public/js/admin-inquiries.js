import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.8.0/firebase-auth.js";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc
} from "https://www.gstatic.com/firebasejs/11.8.0/firebase-firestore.js";
import { auth, db } from "./firebase.js";
import { deleteInquiry } from "./inquiry-delete.js";

const inquiryAdminList = document.getElementById("inquiryAdminList");
const adminMessage = document.getElementById("adminMessage");
const filterStatus = document.getElementById("filterInquiryStatus");

function escapeHtml(text) {
  const el = document.createElement("span");
  el.textContent = text ?? "";
  return el.innerHTML;
}

function formatDate(ts) {
  if (!ts?.toDate) return "-";
  const d = ts.toDate();
  return d.toLocaleString("ko-KR");
}

function showAdminMessage(text, isError = false) {
  if (!adminMessage) return;
  adminMessage.textContent = text;
  adminMessage.classList.remove("hidden", "error");
  if (isError) adminMessage.classList.add("error");
}

async function ensureAdmin(user) {
  if (!user) {
    alert("로그인이 필요합니다.");
    location.href = "./login.html";
    return null;
  }
  const userDoc = await getDoc(doc(db, "users", user.uid));
  if (!userDoc.exists() || userDoc.data().role !== "admin") {
    alert("관리자만 접근할 수 있습니다.");
    location.href = "./index.html";
    return null;
  }
  return userDoc.data();
}

function statusLabel(status) {
  return status === "answered" ? "답변 완료" : "답변 대기";
}

function bindReplies(inquiryId, card) {
  const repliesRef = collection(db, "inquiries", inquiryId, "replies");
  const q = query(repliesRef, orderBy("createdAt", "asc"));

  onSnapshot(q, (snap) => {
    const list = card.querySelector(".inquiry-replies");
    if (!list) return;

    if (snap.empty) {
      list.innerHTML = '<p class="inquiry-replies-empty">답변 없음</p>';
      return;
    }

    list.innerHTML = snap.docs
      .map((replyDoc) => {
        const r = replyDoc.data();
        return `
        <article class="inquiry-reply ${r.role === "admin" ? "is-admin" : ""}">
          <header class="inquiry-reply-head">
            <strong>${escapeHtml(r.userName)}</strong>
            <span>${r.role === "admin" ? "관리자" : "학생"}</span>
            <time>${formatDate(r.createdAt)}</time>
          </header>
          <p class="inquiry-reply-body">${escapeHtml(r.content)}</p>
        </article>
      `;
      })
      .join("");
  });
}

function renderInquiries(docs) {
  if (!inquiryAdminList) return;

  const statusFilter = filterStatus?.value || "all";
  const filtered = docs.filter((d) => {
    if (statusFilter === "all") return true;
    return (d.data().status || "open") === statusFilter;
  });

  if (filtered.length === 0) {
    inquiryAdminList.innerHTML =
      '<p class="admin-empty">표시할 문의가 없습니다.</p>';
    return;
  }

  inquiryAdminList.innerHTML = "";

  filtered.forEach((inquiryDoc) => {
    const data = inquiryDoc.data();
    const card = document.createElement("article");
    card.className = "inquiry-card inquiry-card-admin";

    card.innerHTML = `
      <header class="inquiry-card-head">
        <div>
          <span class="inquiry-card-page">${escapeHtml(data.pageLabel || data.page)}</span>
          <span class="inquiry-card-status inquiry-status-${escapeHtml(data.status || "open")}">${statusLabel(data.status)}</span>
        </div>
        <div class="inquiry-card-actions">
          <time>${formatDate(data.createdAt)}</time>
          <button type="button" class="btn-delete inquiry-delete-btn" data-inquiry-id="${escapeHtml(inquiryDoc.id)}">삭제</button>
        </div>
      </header>
      <p class="inquiry-card-meta">${escapeHtml(data.userName)} · ${escapeHtml(data.studentId || "-")}</p>
      <p class="inquiry-card-question">${escapeHtml(data.content)}</p>
      <div class="inquiry-replies"></div>
      <form class="inquiry-admin-reply-form">
        <label>관리자 답변<textarea rows="4" required placeholder="답변을 입력하세요"></textarea></label>
        <button type="submit" class="auth-btn">답변 등록</button>
      </form>
    `;

    inquiryAdminList.appendChild(card);
    bindReplies(inquiryDoc.id, card);

    card.querySelector(".inquiry-delete-btn")?.addEventListener("click", async () => {
      if (
        !confirm(
          "이 문의와 모든 답변을 삭제할까요? 삭제 후에는 복구할 수 없습니다."
        )
      ) {
        return;
      }

      const btn = card.querySelector(".inquiry-delete-btn");
      btn.disabled = true;

      try {
        await deleteInquiry(inquiryDoc.id);
        showAdminMessage("문의가 삭제되었습니다.");
      } catch (error) {
        console.error(error);
        showAdminMessage(`삭제 실패: ${error.message}`, true);
        btn.disabled = false;
      }
    });

    const form = card.querySelector(".inquiry-admin-reply-form");
    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const textarea = form.querySelector("textarea");
      const text = textarea?.value.trim();
      if (!text) return;

      const user = auth.currentUser;
      const adminDoc = await getDoc(doc(db, "users", user.uid));
      const adminData = adminDoc.data() || {};

      const submitBtn = form.querySelector('button[type="submit"]');
      submitBtn.disabled = true;

      try {
        await addDoc(collection(db, "inquiries", inquiryDoc.id, "replies"), {
          userId: user.uid,
          userName: adminData.name || "관리자",
          role: "admin",
          content: text,
          createdAt: serverTimestamp()
        });
        await updateDoc(doc(db, "inquiries", inquiryDoc.id), {
          status: "answered",
          updatedAt: serverTimestamp()
        });
        textarea.value = "";
        showAdminMessage("답변이 등록되었습니다.");
      } catch (error) {
        console.error(error);
        showAdminMessage(`답변 등록 실패: ${error.message}`, true);
      } finally {
        submitBtn.disabled = false;
      }
    });
  });
}

let unsubscribe = null;
let lastInquiryDocs = [];

function subscribeAll() {
  if (unsubscribe) unsubscribe();

  const q = query(collection(db, "inquiries"), orderBy("createdAt", "desc"));

  unsubscribe = onSnapshot(
    q,
    (snap) => {
      lastInquiryDocs = snap.docs;
      renderInquiries(lastInquiryDocs);
    },
    (error) => {
      console.error(error);
      showAdminMessage(
        error.code === "permission-denied"
          ? "문의 목록 권한이 없습니다. Firestore 규칙을 배포하세요."
          : error.message,
        true
      );
    }
  );
}

filterStatus?.addEventListener("change", () => {
  renderInquiries(lastInquiryDocs);
});

onAuthStateChanged(auth, async (user) => {
  const admin = await ensureAdmin(user);
  if (!admin) return;
  subscribeAll();
});
