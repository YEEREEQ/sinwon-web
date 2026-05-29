import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const envPath = path.join(root, ".env");
const outPath = path.join(root, "public", "js", "firebase-config.js");

const REQUIRED = [
  "FIREBASE_API_KEY",
  "FIREBASE_AUTH_DOMAIN",
  "FIREBASE_PROJECT_ID",
  "FIREBASE_STORAGE_BUCKET",
  "FIREBASE_MESSAGING_SENDER_ID",
  "FIREBASE_APP_ID"
];

function parseEnv(content) {
  const env = {};
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    env[key] = value;
  }
  return env;
}

if (!fs.existsSync(envPath)) {
  console.error(
    "오류: .env 파일이 없습니다.\n" +
      "  copy .env.example .env\n" +
      "  후 Firebase 값을 채운 뒤 다시 실행하세요."
  );
  process.exit(1);
}

const env = parseEnv(fs.readFileSync(envPath, "utf8"));
const missing = REQUIRED.filter((key) => !env[key]);

if (missing.length > 0) {
  console.error("오류: .env에 다음 항목이 비어 있습니다:");
  missing.forEach((key) => console.error(`  - ${key}`));
  process.exit(1);
}

const config = {
  apiKey: env.FIREBASE_API_KEY,
  authDomain: env.FIREBASE_AUTH_DOMAIN,
  projectId: env.FIREBASE_PROJECT_ID,
  storageBucket: env.FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.FIREBASE_MESSAGING_SENDER_ID,
  appId: env.FIREBASE_APP_ID,
  measurementId: env.FIREBASE_MEASUREMENT_ID || undefined
};

const fileContent = `// 자동 생성됨 — scripts/generate-firebase-config.mjs (.env 기반)
// 직접 수정하지 마세요.

export const firebaseConfig = ${JSON.stringify(config, null, 2)};
`;

fs.writeFileSync(outPath, fileContent, "utf8");
console.log(`생성 완료: ${path.relative(root, outPath)}`);
