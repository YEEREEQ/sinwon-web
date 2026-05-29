import {
  collection,
  query,
  orderBy,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/11.8.0/firebase-firestore.js";

import { db } from "./firebase.js";
import { getNoticeNumber } from "./notice-utils.js";

const noticeList = document.getElementById("noticeList");

const noticeQuery = query(
  collection(db, "notices"),
  orderBy("createdAt", "desc")
);

onSnapshot(noticeQuery, (snapshot) => {
  noticeList.innerHTML = "";

  if (snapshot.empty) {
    noticeList.innerHTML = `
      <div class="empty-notice">
        아직 등록된 공지가 없습니다.
      </div>
    `;
    return;
  }

  const docs = snapshot.docs;
  const total = docs.length;

  for (let index = 0; index < docs.length; index++) {
    const docSnap = docs[index];
    const notice = docSnap.data();
    const number = getNoticeNumber(index, total);

    const item = document.createElement("div");
    item.className = "notice-item";

    item.innerHTML = `
      <div class="notice-row">
        <div class="notice-number">${number}</div>
        <div>${notice.date ?? ""}</div>
        <div>${notice.title ?? ""}</div>
        <div>${notice.writer ?? ""}</div>
      </div>

      <div class="notice-box">
        <h2>${notice.title}</h2>
        <p class="notice-writer">작성자: ${notice.writer}</p>
        <p>${notice.content}</p>
        <span>${notice.date}</span>
      </div>
    `;

    const row = item.querySelector(".notice-row");
    const box = item.querySelector(".notice-box");

    row.addEventListener("click", () => {
      box.classList.toggle("active");
    });

    noticeList.appendChild(item);
  }
});