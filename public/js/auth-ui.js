import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.8.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/11.8.0/firebase-firestore.js";
import { auth, db } from "./firebase.js";
import { bindHeaderLoginLink, getLoginPageHref } from "./auth-tabs.js";

const loginLink = document.getElementById("loginLink");
const adminLink = document.getElementById("adminLink");

/** 상단 네비에 문의 탭이 없으면 자동 추가 */
export function ensureInquiryNavLink() {
  document.querySelectorAll(".header .nav").forEach((nav) => {
    if (nav.querySelector('a[href*="inquiries.html"]')) {
      return;
    }

    const after =
      nav.querySelector('a[href*="ranking"]') ||
      nav.querySelector('a[href*="problems"]') ||
      nav.querySelector('a[href*="notice"]');

    if (!after) {
      return;
    }

    const link = document.createElement("a");
    link.href = "./inquiries.html";
    link.textContent = "문의";
    after.insertAdjacentElement("afterend", link);
  });
}

ensureInquiryNavLink();
bindHeaderLoginLink();

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    if (loginLink) {
      loginLink.textContent = "로그인";
      loginLink.href = getLoginPageHref();
    }

    if (adminLink) {
      adminLink.classList.add("hidden");
    }

    return;
  }

  const userDoc = await getDoc(doc(db, "users", user.uid));

  if (!userDoc.exists()) {
    return;
  }

  const userData = userDoc.data();

  if (loginLink) {
    loginLink.textContent = userData.name;
    loginLink.href = "./profile.html";
  }

  if (adminLink && userData.role === "admin") {
    adminLink.classList.remove("hidden");
  }
});
