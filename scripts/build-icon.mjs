// 把一张图片（jpg / png）转成多尺寸 Windows 图标 build/icon.ico
// 用法：
//   node scripts/build-icon.mjs                       # 默认读 public/gameImage.jpg
//   node scripts/build-icon.mjs path/to/other.png     # 指定其他图片
//
// 说明：
// - Windows exe 图标必须是 .ico，electron-builder 不接受 jpg
// - electron-builder 默认从 build/icon.ico 读取（package.json build.directories.buildResources=build）
// - 输入图会被居中裁成正方形，再生成 16/24/32/48/64/128/256 七种尺寸打包为多分辨率 ico
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Jimp from 'jimp';
import pngToIco from 'png-to-ico';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');

const inputArg = process.argv[2];
const inputPath = inputArg
  ? path.resolve(process.cwd(), inputArg)
  : path.join(projectRoot, 'public', 'gameImage.jpg');

const outputDir = path.join(projectRoot, 'build');
const outputPath = path.join(outputDir, 'icon.ico');

const SIZES = [16, 24, 32, 48, 64, 128, 256];

async function main() {
  if (!fs.existsSync(inputPath)) {
    console.error(`[icon] 输入图片不存在: ${inputPath}`);
    console.error(
      `[icon] 请把图片放到该路径，或作为参数传入： node scripts/build-icon.mjs <图片路径>`,
    );
    process.exit(1);
  }

  const ext = path.extname(inputPath).toLowerCase();
  if (!['.jpg', '.jpeg', '.png', '.bmp', '.tiff'].includes(ext)) {
    console.warn(`[icon] 警告：${ext} 可能不被支持，建议使用 jpg 或 png`);
  }

  console.log(`[icon] 读取: ${inputPath}`);
  const src = await Jimp.read(inputPath);
  const { width, height } = src.bitmap;
  console.log(`[icon]   原始尺寸: ${width}x${height}`);

  if (width < 256 || height < 256) {
    console.warn(
      `[icon] 警告：源图小于 256x256，生成的大尺寸图标会模糊。建议使用 ≥512x512 的图。`,
    );
  }

  // 居中裁成正方形（Windows 图标要求正方形）
  const side = Math.min(width, height);
  const cx = Math.floor((width - side) / 2);
  const cy = Math.floor((height - side) / 2);
  const square = src.crop(cx, cy, side, side);

  const pngBuffers = [];
  for (const s of SIZES) {
    // 小于目标尺寸时不放大超过原图 4 倍，避免过度模糊
    const buf = await square
      .clone()
      .resize(s, s)
      .getBufferAsync(Jimp.MIME_PNG);
    pngBuffers.push(buf);
    console.log(`[icon]   生成 ${s}x${s}`);
  }

  const ico = await pngToIco(pngBuffers);
  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(outputPath, ico);
  console.log(
    `[icon] 输出: ${outputPath} (${(ico.length / 1024).toFixed(1)} KB)`,
  );
  console.log(`[icon] 完成。下一步执行 pnpm run electron:build 打包 exe。`);
}

main().catch((err) => {
  console.error('[icon] 失败:', err?.stack || err?.message || err);
  process.exit(1);
});
