const LOGIN_PAGE_HREF = "./login.html?tab=login";

export function isLoginPage() {
  return /login\.html$/i.test(location.pathname);
}

export function readTabFromUrl() {
  const tab = new URLSearchParams(location.search).get("tab");
  return tab === "signup" ? "signup" : "login";
}

export function syncTabToUrl(tabName) {
  const url = new URL(location.href);
  url.searchParams.set("tab", tabName);
  history.replaceState(null, "", url);
}

export function setAuthTab(tabName, options = {}) {
  const { clearMessages = true } = options;
  const isLogin = tabName === "login";

  const loginTabBtn = document.querySelector('[data-auth-tab="login"]');
  const signupTabBtn = document.querySelector('[data-auth-tab="signup"]');
  const loginForm = document.getElementById("loginForm");
  const signupForm = document.getElementById("signupForm");
  const loginMessage = document.getElementById("loginMessage");
  const signupMessage = document.getElementById("signupMessage");

  if (loginTabBtn) {
    loginTabBtn.classList.toggle("active", isLogin);
    loginTabBtn.setAttribute("aria-selected", String(isLogin));
  }

  if (signupTabBtn) {
    signupTabBtn.classList.toggle("active", !isLogin);
    signupTabBtn.setAttribute("aria-selected", String(!isLogin));
  }

  if (loginForm) {
    loginForm.classList.toggle("active", isLogin);
    loginForm.removeAttribute("hidden");
  }

  if (signupForm) {
    signupForm.classList.toggle("active", !isLogin);
    signupForm.removeAttribute("hidden");
  }

  if (clearMessages) {
    if (loginMessage) {
      loginMessage.textContent = "";
    }
    if (signupMessage) {
      signupMessage.textContent = "";
    }
  }
}

export function initLoginPageTabs() {
  if (!isLoginPage()) {
    return;
  }

  const loginTabs = document.querySelector(".login-tabs");

  if (loginTabs && !loginTabs.dataset.bound) {
    loginTabs.dataset.bound = "1";
    loginTabs.addEventListener("click", (event) => {
      const tabButton = event.target.closest("[data-auth-tab]");

      if (!tabButton) {
        return;
      }

      event.preventDefault();
      const tabName = tabButton.dataset.authTab;
      setAuthTab(tabName);
      syncTabToUrl(tabName);
    });
  }

  setAuthTab(readTabFromUrl(), { clearMessages: false });
}

/** 모든 페이지 상단 「로그인」 — 로그인 페이지에서는 탭만 전환 */
export function bindHeaderLoginLink() {
  const headerLoginLink = document.getElementById("loginLink");

  if (!headerLoginLink || headerLoginLink.dataset.headerBound === "1") {
    return;
  }

  headerLoginLink.dataset.headerBound = "1";

  headerLoginLink.addEventListener("click", (event) => {
    if (!isLoginPage()) {
      return;
    }

    event.preventDefault();
    setAuthTab("login");
    syncTabToUrl("login");
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

export function getLoginPageHref() {
  return LOGIN_PAGE_HREF;
}
