/** 최신 공지가 가장 큰 번호 (목록 상단 = 내림차순 번호) */
export function getNoticeNumber(index, total) {
  return total - index;
}
