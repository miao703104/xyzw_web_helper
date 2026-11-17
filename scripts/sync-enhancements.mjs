// 增强脚本清单同步器：扫描 public/game/enhancements/*.js，与 manifest.json 对齐
// 用法：
//   npm run sync:enhancements            # 补齐新增脚本、移除已删除脚本的条目
//   npm run sync:enhancements -- --check # 只检查不写盘（CI / 提交前用）
//
// 规则：
// - 新增的 .js（registry.js 除外）自动追加一条：name 默认取文件名（去掉 .js），description 留空待填
// - 已存在的条目原样保留：不动 id / name / description，只更新 file 字段
// - 目录里已不存在的文件，其条目会被移除（--check 时只提示）
// - 顺序 = manifest 原顺序 + 新脚本追加到末尾
//
// 为什么不自动把文件名转英文：中文文件名直接可用（脚本 URL 由 registry.js 做
// UTF-8 百分号编码），保留中文才能一眼看出脚本作用，也省掉起名成本。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const scriptDir = path.join(projectRoot, 'public', 'game', 'enhancements');
const manifestPath = path.join(scriptDir, 'manifest.json');

const checkOnly = process.argv.includes('--check');

if (!fs.existsSync(scriptDir)) {
  console.error(`目录不存在：${scriptDir}`);
  process.exit(1);
}

// 1. 扫描目录里的脚本文件（跳过 registry.js 与隐藏文件）
const files = fs
  .readdirSync(scriptDir)
  .filter((f) => f.toLowerCase().endsWith('.js') && f !== 'registry.js' && !f.startsWith('.'))
  .sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'));

// 2. 读旧清单
let manifest = { version: 2, scripts: [] };
if (fs.existsSync(manifestPath)) {
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  } catch (e) {
    console.error(`manifest.json 解析失败，请先修好它：${e.message}`);
    process.exit(1);
  }
}
manifest.scripts = Array.isArray(manifest.scripts) ? manifest.scripts : [];

const byFile = new Map(manifest.scripts.filter((s) => s && s.file).map((s) => [s.file, s]));
const fileSet = new Set(files);

// 3. 对齐：保留还在的，追加新增的
const next = [];
const added = [];
const removed = [];

for (const f of files) {
  const hit = byFile.get(f);
  if (hit) {
    next.push(hit);
  } else {
    const name = f.replace(/\.js$/i, '');
    const entry = {
      id: `xyzw-${name}`,
      file: f,
      name,
      description: '',
    };
    next.push(entry);
    added.push(entry);
  }
}

for (const s of manifest.scripts) {
  if (s && s.file && !fileSet.has(s.file)) removed.push(s);
}

// 4. 报告
if (added.length) {
  console.log(`+ 新增 ${added.length} 条：`);
  added.forEach((e) => console.log(`    ${e.file}  →  name: ${e.name}（description 待补）`));
}
if (removed.length) {
  console.log(`- 移除 ${removed.length} 条（文件已不存在）：`);
  removed.forEach((e) => console.log(`    ${e.file}`));
}
const missingDesc = next.filter((e) => !e.description || !String(e.description).trim());
if (missingDesc.length) {
  console.log(`! ${missingDesc.length} 条没有 description，雪花面板里会没有说明：`);
  missingDesc.forEach((e) => console.log(`    ${e.file}`));
}
if (!added.length && !removed.length) {
  console.log(`✓ 清单已是最新，共 ${next.length} 个脚本`);
}

if (checkOnly) {
  if (added.length || removed.length) process.exit(2);
  process.exit(0);
}

// 5. 写回（保持 $comment 在头部）
const output = {
  ...(manifest.$comment ? { $comment: manifest.$comment } : {}),
  version: typeof manifest.version === 'number' ? manifest.version : 2,
  scripts: next,
};
fs.writeFileSync(manifestPath, JSON.stringify(output, null, 2) + '\n', 'utf8');
console.log(`已写入 ${path.relative(projectRoot, manifestPath)}（共 ${next.length} 条）`);
