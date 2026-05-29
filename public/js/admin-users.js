import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.8.0/firebase-auth.js";

import {
  collection,
  doc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc
} from "https://www.gstatic.com/firebasejs/11.8.0/firebase-firestore.js";

import { auth, db } from "./firebase.js";

const userList = document.getElementById("userList");
const adminMessage = document.getElementById("adminMessage");

const roleLabels = {
  guest: "guest",
  user: "user"
};

function showAdminMessage(message, isError = false) {
  adminMessage.textContent = message;
  adminMessage.classList.remove("hidden");
  adminMessage.classList.toggle("error", isError);
}

function hideAdminMessage() {
  adminMessage.classList.add("hidden");
  adminMessage.classList.remove("error");
}

function userLabel(user) {
  const name = user.name || "이름 없음";
  const studentId = user.studentId || "학번 없음";
  return `${name} (${studentId})`;
}

async function ensureAdmin(user) {
  if (!user) {
    alert("로그인이 필요합니다.");
    location.href = "./login.html";
    return false;
  }

  const userDoc = await getDoc(doc(db, "users", user.uid));

  if (!userDoc.exists()) {
    alert("유저 정보가 없습니다.");
    location.href = "./index.html";
    return false;
  }

  if (userDoc.data().role !== "admin") {
    alert("관리자만 접근할 수 있습니다.");
    location.href = "./index.html";
    return false;
  }

  return true;
}

function createActionButton(className, text, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = text;
  button.addEventListener("click", onClick);
  return button;
}

function renderUsers(users) {
  userList.innerHTML = "";

  if (users.length === 0) {
    userList.innerHTML = '<p class="admin-empty">표시할 회원이 없습니다.</p>';
    return;
  }

  users.forEach((user) => {
    const row = document.createElement("div");
    row.className = "user-row";

    const role = user.role === "user" ? "user" : "guest";

    row.innerHTML = `
      <div>${user.studentId || "-"}</div>
      <div>${user.name || "-"}</div>
      <div><span class="role-badge role-${role}">${roleLabels[role]}</span></div>
      <div class="user-actions"></div>
    `;

    const actions = row.querySelector(".user-actions");

    if (role === "guest") {
      actions.appendChild(
        createActionButton("btn-approve", "user로 승인", () =>
          promoteToUser(user)
        )
      );
    } else {
      actions.appendChild(
        createActionButton("btn-demote", "guest로 변경", () =>
          demoteToGuest(user)
        )
      );
    }

    actions.appendChild(
      createActionButton("btn-delete", "삭제", () => removeUser(user))
    );

    userList.appendChild(row);
  });
}

async function loadUsers() {
  hideAdminMessage();
  userList.innerHTML = '<p class="admin-loading">불러오는 중...</p>';

  try {
    const snapshot = await getDocs(collection(db, "users"));

    const users = [];

    snapshot.forEach((userDoc) => {
      const data = userDoc.data();

      if (data.role === "admin") {
        return;
      }

      users.push({
        id: userDoc.id,
        studentId: data.studentId,
        name: data.name,
        role: data.role
      });
    });

    users.sort((a, b) =>
      String(a.studentId || "").localeCompare(String(b.studentId || ""), "ko")
    );

    renderUsers(users);
  } catch (error) {
    console.error(error);
    userList.innerHTML = "";
    showAdminMessage("회원 목록을 불러오지 못했습니다.", true);
  }
}

async function promoteToUser(user) {
  if (!confirm(`${userLabel(user)} 회원을 user로 승인할까요?`)) {
    return;
  }

  hideAdminMessage();

  try {
    await updateDoc(doc(db, "users", user.id), { role: "user" });
    showAdminMessage(`${user.name || "회원"}을 user로 승인했습니다.`);
    await loadUsers();
  } catch (error) {
    console.error(error);
    showAdminMessage("승인에 실패했습니다. Firestore 권한을 확인하세요.", true);
  }
}

async function demoteToGuest(user) {
  if (!confirm(`${userLabel(user)} 회원을 guest로 변경할까요?`)) {
    return;
  }

  hideAdminMessage();

  try {
    await updateDoc(doc(db, "users", user.id), { role: "guest" });
    showAdminMessage(`${user.name || "회원"}을 guest로 변경했습니다.`);
    await loadUsers();
  } catch (error) {
    console.error(error);
    showAdminMessage("권한 변경에 실패했습니다.", true);
  }
}

async function removeUser(user) {
  if (
    !confirm(
      `${userLabel(user)} 회원을 삭제할까요?\n\nFirestore 프로필만 삭제됩니다. Firebase 로그인 계정은 콘솔에서 별도 삭제해야 할 수 있습니다.`
    )
  ) {
    return;
  }

  hideAdminMessage();

  try {
    await deleteDoc(doc(db, "users", user.id));
    showAdminMessage(`${user.name || "회원"}을 삭제했습니다.`);
    await loadUsers();
  } catch (error) {
    console.error(error);
    showAdminMessage("삭제에 실패했습니다.", true);
  }
}

onAuthStateChanged(auth, async (user) => {
  if (!(await ensureAdmin(user))) {
    return;
  }

  await loadUsers();
});
