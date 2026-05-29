import { doc, getDoc } from "https://www.gstatic.com/firebasejs/11.8.0/firebase-firestore.js";
import { db } from "./firebase.js";

export async function ensureAdmin(user) {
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
