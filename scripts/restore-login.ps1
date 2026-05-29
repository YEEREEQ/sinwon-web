# login.html 한글이 깨졌을 때 복구 (UTF-8, BOM 없음)
$utf8 = New-Object System.Text.UTF8Encoding $false
$path = Join-Path $PSScriptRoot "..\public\login.html"
$html = @'
<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <title>로그인</title>
  <link rel="stylesheet" href="./index.css">
</head>
<body>
  <header class="header">
    <div class="logo">Sinwon SoftWare Club</div>
    <nav class="nav">
      <a href="./index.html">홈</a>
      <a href="./problems.html">문제</a>
      <a href="./ranking.html">랭킹</a>
      <a href="./login.html?tab=login" id="loginLink">로그인</a>
      <a href="./notice.html">공지</a>
      <a href="./admin.html" id="adminLink" class="hidden">어드민</a>
    </nav>
  </header>

  <main class="main">
    <section class="login-page">
      <div class="login-box">
        <div class="login-tabs" role="tablist">
          <button type="button" class="tab-btn active" id="loginTab" data-auth-tab="login" role="tab" aria-selected="true" aria-controls="loginForm">로그인</button>
          <button type="button" class="tab-btn" id="signupTab" data-auth-tab="signup" role="tab" aria-selected="false" aria-controls="signupForm">회원가입</button>
        </div>

        <form class="auth-form active" id="loginForm">
          <h1>로그인</h1>
          <label>학번</label>
          <input type="text" id="loginStudentId" placeholder="학번 입력" />
          <label>비밀번호</label>
          <input type="password" id="loginPassword" placeholder="비밀번호 입력" />
          <button type="submit" class="auth-btn">로그인</button>
          <p class="auth-message" id="loginMessage"></p>
        </form>

        <form class="auth-form" id="signupForm">
          <h1>회원가입</h1>
          <label>학번</label>
          <input type="text" id="signupStudentId" placeholder="학번 입력" />
          <label>이름</label>
          <input type="text" id="signupName" placeholder="이름 입력" />
          <label>비밀번호</label>
          <input type="password" id="signupPassword" placeholder="비밀번호 입력" />
          <label>비밀번호 확인</label>
          <input type="password" id="signupPasswordCheck" placeholder="비밀번호 다시 입력" />
          <button type="submit" class="auth-btn">회원가입</button>
          <p class="auth-message" id="signupMessage"></p>
        </form>
      </div>
    </section>
  </main>

  <footer class="footer">
    <p>Copyright 2026 Sinwon SoftWare Club. All rights reserved.</p>
  </footer>

  <script type="module" src="./js/auth-ui.js"></script>
  <script type="module" src="./js/login.js"></script>
</body>
</html>
'@
[System.IO.File]::WriteAllText((Resolve-Path $path), $html, $utf8)
Write-Host "Restored login.html (UTF-8)"
