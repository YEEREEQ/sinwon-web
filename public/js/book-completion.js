import { collection, getDocs } from "https://www.gstatic.com/firebasejs/11.8.0/firebase-firestore.js";
import { db } from "./firebase.js";

/** @param {import('firebase/firestore').QueryDocumentSnapshot[]} problemDocs */
export function buildProblemsByBook(problemDocs) {
  const byBook = {};

  problemDocs.forEach((problemDoc) => {
    const bookId = problemDoc.data().bookId;
    if (!bookId) {
      return;
    }
    if (!byBook[bookId]) {
      byBook[bookId] = [];
    }
    byBook[bookId].push(problemDoc.id);
  });

  return byBook;
}

export async function loadCorrectProblemIds(uid) {
  const progressSnap = await getDocs(collection(db, "users", uid, "progress"));
  const correctIds = new Set();

  progressSnap.docs.forEach((progressDoc) => {
    if (progressDoc.data().status === "correct") {
      correctIds.add(progressDoc.id);
    }
  });

  return correctIds;
}

export function isBookCompleted(problemIds, correctIds) {
  if (!problemIds?.length) {
    return false;
  }

  return problemIds.every((problemId) => correctIds.has(problemId));
}

export function getBookCompletionMap(problemsByBook, correctIds) {
  const map = {};

  Object.entries(problemsByBook).forEach(([bookId, problemIds]) => {
    map[bookId] = isBookCompleted(problemIds, correctIds);
  });

  return map;
}
