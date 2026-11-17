// 生成 PWA 图标（public/game/icons/）
// 用法：node scripts/build-pwa-icons.mjs [源图]
//   默认源图 public/gameImage.jpg（512x512）
//
// 产出：
//   icon-192.png          普通图标（安卓桌面 / iOS 主屏）
//   icon-512.png          普通图标（安装提示，必须 >=512）
//   icon-maskable-512.png 安卓自适应图标：四周留 20% 安全边距，避免被裁成圆角时切到主体
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Jimp from 'jimp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const sourcePath = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(projectRoot, 'public', 'gameImage.jpg');
const outDir = path.join(projectRoot, 'public', 'game', 'icons');

if (!fs.existsSync(sourcePath)) {
  console.error(`源图不存在：${sourcePath}`);
  process.exit(1);
}
fs.mkdirSync(outDir, { recursive: true });

const BG = 0x0b1220ff; // 与 manifest 的 background_color 一致

const source = await Jimp.read(sourcePath);

// 普通图标：居中裁成正方形后缩放
async function writeSquare(size, file) {
  const side = Math.min(source.bitmap.width, source.bitmap.height);
  const img = source.clone().crop(
    Math.floor((source.bitmap.width - side) / 2),
    Math.floor((source.bitmap.height - side) / 2),
    side,
    side,
  );
  img.resize(size, size, Jimp.RESIZE_BICUBIC);
  await img.writeAsync(path.join(outDir, file));
  console.log(`✓ ${file} (${size}x${size})`);
}

// 自适应图标：主体缩到 60% 居中，四周填底色
async function writeMaskable(size, file) {
  const inner = Math.round(size * 0.6);
  const img = source.clone().resize(inner, inner, Jimp.RESIZE_BICUBIC);
  const canvas = new Jimp(size, size, BG);
  canvas.composite(img, Math.round((size - inner) / 2), Math.round((size - inner) / 2));
  await canvas.writeAsync(path.join(outDir, file));
  console.log(`✓ ${file} (${size}x${size}, maskable)`);
}

await writeSquare(192, 'icon-192.png');
await writeSquare(512, 'icon-512.png');
await writeMaskable(512, 'icon-maskable-512.png');
console.log('图标已输出到', path.relative(projectRoot, outDir));
