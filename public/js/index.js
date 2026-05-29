import {
  collection,
  query,
  orderBy,
  limit,
  onSnapshot,
  getCountFromServer,
} from "https://www.gstatic.com/firebasejs/11.8.0/firebase-firestore.js";

import { db } from "./firebase.js";
import { getNoticeNumber } from "./notice-utils.js";

const recentNoticeList = document.getElementById("recentNoticeList");

const recentNoticeQuery = query(
  collection(db, "notices"),
  orderBy("createdAt", "desc"),
  limit(3)
);

onSnapshot(recentNoticeQuery, async (snapshot) => {
  recentNoticeList.innerHTML = "";

  if (snapshot.empty) {
    recentNoticeList.innerHTML = `
      <div class="empty-notice">
        아직 공지가 없습니다.
      </div>
    `;
    return;
  }

  const countSnap = await getCountFromServer(collection(db, "notices"));
  const total = countSnap.data().count;

  const docs = snapshot.docs;

  for (let index = 0; index < docs.length; index++) {
    const docSnap = docs[index];
    const notice = docSnap.data();
    const number = getNoticeNumber(index, total);

    const card = document.createElement("article");
    card.className = "notice-card";

    card.innerHTML = `
      <span class="notice-card-number">#${number}</span>
      <h3>${notice.title}</h3>
      <p>${notice.content}</p>
      <span>${notice.date}</span>
    `;

    recentNoticeList.appendChild(card);
  }
});