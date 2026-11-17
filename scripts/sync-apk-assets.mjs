// 把 public/game 同步进 APK 的 assets（构建 APK 前跑一次）
import fs from "node:fs";
import path from "node:path";

const src = path.resolve("public/game");
const dst = path.resolve("android-apk/app/src/main/assets");

if (!fs.existsSync(src)) {
  console.error("找不到 public/game，请在项目根目录运行");
  process.exit(1);
}

fs.rmSync(dst, { recursive: true, force: true });
fs.cpSync(src, dst, { recursive: true });

// 统计
let files = 0;
let bytes = 0;
(function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p);
    else {
      files++;
      bytes += st.size;
    }
  }
})(dst);

console.log(`已同步 public/game -> android-apk/app/src/main/assets（${files} 个文件，${(bytes / 1024 / 1024).toFixed(2)} MB）`);
