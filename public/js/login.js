import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/11.8.0/firebase-auth.js";

import {
  doc,
  setDoc,
  getDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.8.0/firebase-firestore.js";

import { auth, db } from "./firebase.js";
import {
  initLoginPageTabs,
  setAuthTab,
  syncTabToUrl
} from "./auth-tabs.js";

const loginForm = document.getElementById("loginForm");
const signupForm = document.getElementById("signupForm");
const loginMessage = document.getElementById("loginMessage");
const signupMessage = document.getElementById("signupMessage");

function studentIdToEmail(studentId) {
  return `${studentId}@club.local`;
}

function showMessage(element, message, color = "#dc2626") {
  if (!element) {
    return;
  }
  element.textContent = message;
  element.style.color = color;
}

async function redirectIfLoggedInWithNext() {
  await auth.authStateReady();

  if (!auth.currentUser) {
    return;
  }

  const next = new URLSearchParams(location.search).get("next");

  if (next) {
    location.replace(decodeURIComponent(next));
  }
}

initLoginPageTabs();
redirectIfLoggedInWithNext();

signupForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const studentId = document.getElementById("signupStudentId").value.trim();
  const name = document.getElementById("signupName").value.trim();
  const password = document.getElementById("signupPassword").value;
  const passwordCheck = document.getElementById("signupPasswordCheck").value;

  if (!studentId || !name || !password || !passwordCheck) {
    showMessage(signupMessage, "모든 값을 입력하세요.");
    return;
  }

  if (password !== passwordCheck) {
    showMessage(signupMessage, "비밀번호가 서로 다릅니다.");
    return;
  }

  if (password.length < 6) {
    showMessage(signupMessage, "비밀번호는 6자리 이상이어야 합니다.");
    return;
  }

  const email = studentIdToEmail(studentId);

  try {
    const userCredential = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    const user = userCredential.user;

    await setDoc(doc(db, "users", user.uid), {
      studentId,
      name,
      role: "guest",
      email,
      createdAt: serverTimestamp()
    });

    await signOut(auth);

    signupForm.reset();
    setAuthTab("login", { clearMessages: false });
    syncTabToUrl("login");
    document.getElementById("loginStudentId").value = studentId;
    showMessage(
      loginMessage,
      "회원가입이 완료되었습니다. 비밀번호를 입력하고 로그인하세요.",
      "#2563eb"
    );
  } catch (error) {
    console.error(error);

    if (auth.currentUser) {
      try {
        await signOut(auth);
      } catch (signOutError) {
        console.error(signOutError);
      }
    }

    if (error.code === "auth/email-already-in-use") {
      showMessage(signupMessage, "이미 가입된 학번입니다.");
    } else if (error.code === "auth/invalid-email") {
      showMessage(signupMessage, "학번 형식이 올바르지 않습니다.");
    } else if (error.code === "auth/weak-password") {
      showMessage(signupMessage, "비밀번호가 너무 약합니다.");
    } else {
      showMessage(signupMessage, "회원가입 중 오류가 발생했습니다.");
    }
  }
});

loginForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const studentId = document.getElementById("loginStudentId").value.trim();
  const password = document.getElementById("loginPassword").value;

  if (!studentId || !password) {
    showMessage(loginMessage, "학번과 비밀번호를 입력하세요.");
    return;
  }

  const email = studentIdToEmail(studentId);

  try {
    const userCredential = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    const user = userCredential.user;
    const userDoc = await getDoc(doc(db, "users", user.uid));

    if (!userDoc.exists()) {
      showMessage(loginMessage, "유저 정보가 없습니다. 관리자에게 문의하세요.");
      return;
    }

    showMessage(loginMessage, "로그인 성공!", "#2563eb");

    const next = new URLSearchParams(location.search).get("next");

    setTimeout(() => {
      location.href = next ? decodeURIComponent(next) : "./index.html";
    }, 500);
  } catch (error) {
    console.error(error);

    if (
      error.code === "auth/user-not-found" ||
      error.code === "auth/wrong-password" ||
      error.code === "auth/invalid-credential"
    ) {
      showMessage(loginMessage, "학번 또는 비밀번호가 틀렸습니다.");
    } else {
      showMessage(loginMessage, "로그인 중 오류가 발생했습니다.");
    }
  }
});
