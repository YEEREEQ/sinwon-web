import {
  collection,
  doc,
  getDocs,
  writeBatch
} from "https://www.gstatic.com/firebasejs/11.8.0/firebase-firestore.js";
import { db } from "./firebase.js";

/** 문의와 하위 답변(replies)을 함께 삭제 */
export async function deleteInquiry(inquiryId) {
  const inquiryRef = doc(db, "inquiries", inquiryId);
  const repliesSnap = await getDocs(
    collection(db, "inquiries", inquiryId, "replies")
  );

  const batch = writeBatch(db);
  repliesSnap.docs.forEach((replyDoc) => {
    batch.delete(replyDoc.ref);
  });
  batch.delete(inquiryRef);
  await batch.commit();
}
