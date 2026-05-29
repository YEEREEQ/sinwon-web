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
  updateDoc,
  where
} from "https://www.gstatic.com/firebasejs/11.8.0/firebase-firestore.js";
import { auth, db } from "./firebase.js";
import { getInquiryPageLabel } from "./inquiry-constants.js";
import { deleteInquiry } from "./inquiry-delete.js";

const inquiryList = document.getElementById("inquiryList");
const inquiryMessage = document.getElementById("inquiryMessage");
const inquiryNewForm = document.getElementById("inquiryNewForm");
const inquiryCategory = document.getElementById("inquiryCategory");
const inquiryNewContent = document.getElementById("inquiryNewContent");
const inquiryFormMessage = document.getElementById("inquiryFormMessage");
const inquiryNewSubmit = document.getElementById("inquiryNewSubmit");

function escapeHtml(text) {
  const el = document.createElement("span");
  el.textContent = text ?? "";
  return el.innerHTML;
}

function formatDate(ts) {
  if (!ts?.toDate) return "-";
  const d = ts.toDate();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const h = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${day} ${h}:${min}`;
}

function showMessage(text, isError = false) {
  if (!inquiryMessage) return;
  inquiryMessage.textContent = text;
  inquiryMessage.classList.remove("hidden", "error");
  if (isError) inquiryMessage.classList.add("error");
}

function showFormMessage(text, isSuccess = false) {
  if (!inquiryFormMessage) return;
  inquiryFormMessage.textContent = text;
  inquiryFormMessage.classList.remove("hidden", "is-success");
  if (isSuccess) inquiryFormMessage.classList.add("is-success");
}

function statusLabel(status) {
  if (status === "answered") return "답변 완료";
  return "답변 대기";
}

function renderReplies(container, replies) {
  const list = container.querySelector(".inquiry-replies");
  if (!list) return;

  if (replies.length === 0) {
    list.innerHTML = '<p class="inquiry-replies-empty">아직 답변이 없습니다.</p>';
    return;
  }

  list.innerHTML = replies
    .map(
      (reply) => `
    <article class="inquiry-reply ${reply.role === "admin" ? "is-admin" : ""}">
      <header class="inquiry-reply-head">
        <strong>${escapeHtml(reply.userName)}</strong>
        <span>${reply.role === "admin" ? "관리자" : "나"}</span>
        <time>${formatDate(reply.createdAt)}</time>
      </header>
      <p class="inquiry-reply-body">${escapeHtml(reply.content)}</p>
    </article>
  `
    )
    .join("");
}

function bindReplies(inquiryId, card) {
  const repliesRef = collection(db, "inquiries", inquiryId, "replies");
  const q = query(repliesRef, orderBy("createdAt", "asc"));

  onSnapshot(
    q,
    (snap) => {
      const replies = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      renderReplies(card, replies);
    },
    (error) => {
      console.error(error);
      const list = card.querySelector(".inquiry-replies");
      if (list) {
        list.innerHTML =
          '<p class="inquiry-replies-empty">답변을 불러오지 못했습니다.</p>';
      }
    }
  );
}

function renderInquiries(docs) {
  if (!inquiryList) return;

  if (docs.length === 0) {
    inquiryList.innerHTML =
      '<p class="admin-empty">등록한 문의가 없습니다. 위 양식으로 질문을 남겨 주세요.</p>';
    return;
  }

  inquiryList.innerHTML = "";

  docs.forEach((inquiryDoc) => {
    const data = inquiryDoc.data();
    const card = document.createElement("article");
    card.className = "inquiry-card";

    card.innerHTML = `
      <header class="inquiry-card-head">
        <div>
          <span class="inquiry-card-page">${escapeHtml(data.pageLabel || data.page)}</span>
          <span class="inquiry-card-status inquiry-status-${escapeHtml(data.status || "open")}">${statusLabel(data.status)}</span>
        </div>
        <div class="inquiry-card-actions">
          <time>${formatDate(data.createdAt)}</time>
          <button type="button" class="btn-delete inquiry-delete-btn">삭제</button>
        </div>
      </header>
      <p class="inquiry-card-question">${escapeHtml(data.content)}</p>
      <div class="inquiry-replies"></div>
      <form class="inquiry-followup-form">
        <label>추가 질문<textarea rows="3" required placeholder="추가로 궁금한 내용"></textarea></label>
        <button type="submit" class="btn-secondary">추가 등록</button>
      </form>
    `;

    inquiryList.appendChild(card);
    bindReplies(inquiryDoc.id, card);

    card.querySelector(".inquiry-delete-btn")?.addEventListener("click", async () => {
      if (
        !confirm(
          "이 문의를 삭제할까요? 답변도 함께 삭제되며 복구할 수 없습니다."
        )
      ) {
        return;
      }

      const btn = card.querySelector(".inquiry-delete-btn");
      btn.disabled = true;

      try {
        await deleteInquiry(inquiryDoc.id);
      } catch (error) {
        console.error(error);
        alert(
          error.code === "permission-denied"
            ? "삭제 권한이 없습니다."
            : `삭제 실패: ${error.message}`
        );
        btn.disabled = false;
      }
    });

    const followupForm = card.querySelector(".inquiry-followup-form");
    followupForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const textarea = followupForm.querySelector("textarea");
      const text = textarea?.value.trim();
      if (!text) return;

      const user = auth.currentUser;
      const userDoc = await getDoc(doc(db, "users", user.uid));
      const userData = userDoc.data() || {};

      try {
        await addDoc(collection(db, "inquiries", inquiryDoc.id, "replies"), {
          userId: user.uid,
          userName: userData.name || "이름 없음",
          role: "student",
          content: text,
          createdAt: serverTimestamp()
        });
        await updateDoc(doc(db, "inquiries", inquiryDoc.id), {
          status: "open",
          updatedAt: serverTimestamp()
        });
        textarea.value = "";
      } catch (error) {
        console.error(error);
        alert("추가 질문 등록에 실패했습니다.");
      }
    });
  });
}

function sortInquiriesByDateDesc(docs) {
  return [...docs].sort((a, b) => {
    const ta = a.data().createdAt?.toMillis?.() ?? 0;
    const tb = b.data().createdAt?.toMillis?.() ?? 0;
    return tb - ta;
  });
}

function subscribeMyInquiries(uid) {
  const q = query(collection(db, "inquiries"), where("userId", "==", uid));

  return onSnapshot(
    q,
    (snap) => renderInquiries(sortInquiriesByDateDesc(snap.docs)),
    (error) => {
      console.error(error);
      if (error.code === "permission-denied") {
        showMessage(
          "문의 목록을 불러올 수 없습니다. Firestore 규칙(inquiries) 배포를 확인하세요.",
          true
        );
        return;
      }
      showMessage(`목록 불러오기 실패: ${error.message}`, true);
    }
  );
}

inquiryNewForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  inquiryFormMessage?.classList.add("hidden");

  const page = inquiryCategory?.value || "general";
  const pageLabel = getInquiryPageLabel(page);
  const content = inquiryNewContent?.value.trim();

  if (!content) {
    showFormMessage("질문 내용을 입력하세요.");
    return;
  }

  const user = auth.currentUser;
  if (!user) return;

  const userDoc = await getDoc(doc(db, "users", user.uid));
  if (!userDoc.exists()) {
    showFormMessage("회원 정보를 찾을 수 없습니다.");
    return;
  }

  const userData = userDoc.data();
  const params = new URLSearchParams(location.search);
  const extra = {};
  if (params.get("problem")) extra.problemId = params.get("problem");
  if (params.get("book")) extra.bookId = params.get("book");

  inquiryNewSubmit.disabled = true;
  try {
    await addDoc(collection(db, "inquiries"), {
      userId: user.uid,
      userName: userData.name || "이름 없음",
      studentId: userData.studentId || "",
      page,
      pageLabel,
      bookId: extra.bookId || null,
      problemId: extra.problemId || null,
      content,
      status: "open",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    inquiryNewContent.value = "";
    showFormMessage("문의가 등록되었습니다.", true);
  } catch (error) {
    console.error(error);
    showFormMessage(
      error.code === "permission-denied"
        ? "등록 권한이 없습니다. Firestore 규칙을 확인하세요."
        : `등록 실패: ${error.message}`
    );
  } finally {
    inquiryNewSubmit.disabled = false;
  }
});

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    location.href = `./login.html?next=${encodeURIComponent(location.pathname + location.search)}`;
    return;
  }

  const params = new URLSearchParams(location.search);
  if (params.get("category") && inquiryCategory) {
    inquiryCategory.value = params.get("category");
  }

  subscribeMyInquiries(user.uid);
});
