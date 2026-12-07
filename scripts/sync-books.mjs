import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE = {
  baseToken: 'OfnHbtCC0aQaCwsqgw2c9dqKnvc',
  tableId: 'tblvOZ865xa4X17G',
  viewId: 'vewW3bUOVg',
};
const PAGE_SIZE = 200;
const FIELDS = ['书名', '作者', '豆瓣链接', '豆瓣评分', '封面链接', '分类', '阅读状态', '收藏状态'];
const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outputPath = resolve(projectRoot, 'public/data/books.json');

function readPage(offset) {
  const args = [
    'base',
    '+record-list',
    '--base-token',
    SOURCE.baseToken,
    '--table-id',
    SOURCE.tableId,
    '--view-id',
    SOURCE.viewId,
    '--offset',
    String(offset),
    '--limit',
    String(PAGE_SIZE),
    '--format',
    'json',
    '--as',
    'user',
  ];

  for (const field of FIELDS) args.push('--field-id', field);

  let stdout;
  try {
    stdout = execFileSync('lark-cli', args, {
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    const stderr = error?.stderr?.toString().trim();
    throw new Error(
      `lark-cli 读取失败${stderr ? `：${stderr}` : ''}。请确认已安装 lark-cli，并完成用户身份登录。`,
    );
  }

  const payload = JSON.parse(stdout);
  if (!payload.ok || !payload.data || !Array.isArray(payload.data.data)) {
    throw new Error('lark-cli 返回了无法识别的数据结构。');
  }
  return payload.data;
}

function readAllRows() {
  const rows = [];
  let offset = 0;

  while (true) {
    const page = readPage(offset);
    const matrix = page.data;
    const fields = page.fields;
    const recordIds = page.record_id_list;

    if (!Array.isArray(fields) || !Array.isArray(recordIds)) {
      throw new Error(`第 ${offset / PAGE_SIZE + 1} 页缺少字段或记录 ID。`);
    }

    matrix.forEach((values, index) => {
      if (!Array.isArray(values)) return;
      const record = Object.fromEntries(fields.map((field, fieldIndex) => [field, values[fieldIndex]]));
      rows.push({ id: recordIds[index], record });
    });

    if (!page.has_more) break;
    if (matrix.length === 0) throw new Error('分页返回空记录，但仍标记有更多数据。');
    offset += matrix.length;
  }

  return rows;
}

function text(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const normalized = String(value).trim();
  return normalized || null;
}

function httpUrl(value) {
  const raw = text(value);
  if (!raw) return null;

  const markdownMatch = raw.match(/\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/i);
  const urlMatch = raw.match(/https?:\/\/[^)\s]+/i);
  const candidate = markdownMatch?.[1] ?? urlMatch?.[0] ?? raw;

  try {
    const url = new URL(candidate);
    return url.protocol === 'http:' || url.protocol === 'https:' ? candidate : null;
  } catch {
    return null;
  }
}

function selectValues(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map(text).filter(Boolean))];
}

function normalizeBook({ id, record }) {
  const recordId = text(id);
  if (!recordId) return null;

  const coverCandidate = httpUrl(record['封面链接']);
  const cover = coverCandidate?.includes('book-default-lpic.gif') ? null : coverCandidate;
  const readingStatus = selectValues(record['阅读状态']);
  const collectionStatus = selectValues(record['收藏状态']);

  return {
    id: recordId,
    title: text(record['书名']) ?? '未命名书籍',
    author: text(record['作者']),
    categories: selectValues(record['分类']),
    cover,
    rating: text(record['豆瓣评分']),
    doubanUrl: httpUrl(record['豆瓣链接']),
    readingStatus: readingStatus[0] ?? null,
    collectionStatus: collectionStatus[0] ?? null,
  };
}

try {
  const rows = readAllRows();
  const seen = new Set();
  const books = [];
  let skipped = 0;

  for (const row of rows) {
    const book = normalizeBook(row);
    if (!book || seen.has(book.id)) {
      skipped += 1;
      continue;
    }
    seen.add(book.id);
    books.push(book);
  }

  const output = {
    generatedAt: new Date().toISOString(),
    total: books.length,
    books,
  };

  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(output, null, 2)}\n`, 'utf8');

  const remoteCovers = books.filter((book) => book.cover !== null).length;
  console.log(`已读取飞书记录：${rows.length} 条`);
  console.log(`已生成书籍数据：${books.length} 条，跳过无效或重复记录：${skipped} 条`);
  console.log(`远程封面：${remoteCovers} 条；无有效封面：${books.length - remoteCovers} 条`);
  console.log(`输出文件：${outputPath}`);
} catch (error) {
  console.error(`同步失败：${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
