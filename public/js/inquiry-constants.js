export const INQUIRY_PAGE_LABELS = {
  general: "일반",
  home: "홈",
  problems: "문제",
  "problems-practice": "문제집 풀이",
  ranking: "랭킹",
  notice: "공지",
  profile: "마이페이지",
  login: "로그인",
  "problem-solve": "코딩 문제"
};

export function getInquiryPageLabel(page) {
  return INQUIRY_PAGE_LABELS[page] || page || "기타";
}
