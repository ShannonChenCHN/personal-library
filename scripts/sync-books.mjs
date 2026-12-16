import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE = {
  baseToken: 'OfnHbtCC0aQaCwsqgw2c9dqKnvc',
  tableId: 'tblvOZ865xa4X17G',
  viewId: 'vewW3bUOVg',
};
const PAGE_SIZE = 200;
const FIELDS = ['书名', '作者', '豆瓣链接', '微信读书链接', '豆瓣评分', '分类', '阅读状态', '收藏状态'];
const COVER_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const COVER_OVERRIDES = new Map([
  ['你的误区.webp', 'reczz28dMtj1kZcH'],
  ['经济学通识课.webp', 'reczz28dMtbVptRw'],
  // 封面为林毅夫《解读中国经济》2025 版（副标题「百年变局加速演进下的民族复兴之路」）
  ['解读中国经济_2.webp', 'reczz28dMtbVpJv1'],
  // 以下书籍在飞书表格中存在同名重复记录，封面绑定到信息更完整的一条
  ['不如去闯.webp', 'reczz28dMtdyXvw6'],
  ['红星照耀中国.webp', 'reczz28dMtdyXbJl'],
  ['金钱心理学：财富、人性和幸福的永恒真相.webp', 'reczz28dMtbVqrov'],
  ['洛克菲勒自传.webp', 'reczz28dMtdyYIWE'],
  // 同名但作者不同：封面为罗大伦版《道德经说什么》
  ['道德经说什么.webp', 'reczz28dMtj1jzfe'],
  ['人生的智慧.webp', 'reczz28dMtj1l3qk'],
  ['幸福的方法.webp', 'reczz28dMtj1j4Ql'],
  ['The Elements of Style.webp', 'reczz28dMtoof5j0'],
  ['活出最乐观的自己.webp', 'reczz28dMtlyBH8K'],
  ['我们内心的冲突.webp', 'reczz28dMtlyCI6D'],
  ['自卑与超越.webp', 'reczz28dMtlyBKKQ'],
  ['写作是门手艺.webp', 'reczz28dMtooiYfW'],
  // 同名但作者不同：封面为 [美]卡丽·莱恩《一人公司》
  ['一人公司.webp', 'reczz28hUXWpfk7G'],
]);
const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const coversDirectory = resolve(projectRoot, 'public/covers');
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

function normalizeTitle(value) {
  return (text(value) ?? '')
    .normalize('NFKC')
    .toLocaleLowerCase('zh-CN')
    .replace(/[^\p{L}\p{N}]/gu, '');
}

function normalizeBook({ id, record }) {
  const recordId = text(id);
  if (!recordId) return null;

  const readingStatus = selectValues(record['阅读状态']);
  const collectionStatus = selectValues(record['收藏状态']);

  return {
    id: recordId,
    title: text(record['书名']) ?? '未命名书籍',
    author: text(record['作者']),
    categories: selectValues(record['分类']),
    cover: null,
    rating: text(record['豆瓣评分']),
    doubanUrl: httpUrl(record['豆瓣链接']),
    wereadUrl: httpUrl(record['微信读书链接']),
    readingStatus: readingStatus[0] ?? null,
    collectionStatus: collectionStatus[0] ?? null,
  };
}

function listCoverFiles() {
  if (!existsSync(coversDirectory)) return [];
  return readdirSync(coversDirectory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && COVER_EXTENSIONS.has(extname(entry.name).toLocaleLowerCase()))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, 'zh-CN'));
}

function findCoverCandidates(fileName, books) {
  const overrideId = COVER_OVERRIDES.get(fileName);
  if (overrideId) return books.filter((book) => book.id === overrideId);

  const extension = extname(fileName);
  const baseName = fileName.slice(0, -extension.length);
  const idMatch = books.filter((book) => book.id === baseName);
  if (idMatch.length > 0) return idMatch;

  const fileKey = normalizeTitle(baseName);
  if (!fileKey) return [];

  const exactMatches = books.filter((book) => normalizeTitle(book.title) === fileKey);
  if (exactMatches.length > 0) return exactMatches;
  return books.filter((book) => normalizeTitle(book.title).startsWith(fileKey));
}

function assignLocalCovers(books) {
  const files = listCoverFiles();
  const proposed = [];
  const issues = [];

  for (const fileName of files) {
    const candidates = findCoverCandidates(fileName, books);
    if (candidates.length === 0) {
      issues.push({ fileName, reason: '没有找到对应书名' });
    } else if (candidates.length > 1) {
      issues.push({
        fileName,
        reason: `匹配到多条同名记录：${candidates.map((book) => `${book.title} (${book.id})`).join('、')}`,
      });
    } else {
      proposed.push({ fileName, book: candidates[0] });
    }
  }

  const filesByBook = new Map();
  for (const item of proposed) {
    const items = filesByBook.get(item.book.id) ?? [];
    items.push(item);
    filesByBook.set(item.book.id, items);
  }

  const matched = [];
  for (const items of filesByBook.values()) {
    if (items.length > 1) {
      for (const item of items) {
        issues.push({ fileName: item.fileName, reason: `《${item.book.title}》对应了多张封面，请只保留一张` });
      }
      continue;
    }

    const { book, fileName } = items[0];
    book.cover = `covers/${encodeURIComponent(fileName)}`;
    matched.push({ fileName, title: book.title });
  }

  return { matched, issues, fileCount: files.length };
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

  const coverReport = assignLocalCovers(books);
  const output = {
    generatedAt: new Date().toISOString(),
    total: books.length,
    books,
  };

  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(output, null, 2)}\n`, 'utf8');

  console.log(`已读取飞书记录：${rows.length} 条`);
  console.log(`已生成书籍数据：${books.length} 条，跳过无效或重复记录：${skipped} 条`);
  console.log(
    `本地封面：${coverReport.matched.length}/${coverReport.fileCount} 张；无封面书籍：${books.filter((book) => book.cover === null).length} 条`,
  );
  for (const match of coverReport.matched) {
    console.log(`  ✓ ${match.fileName} -> ${match.title}`);
  }
  for (const issue of coverReport.issues) {
    console.warn(`  ! ${issue.fileName}：${issue.reason}`);
  }
  console.log(`输出文件：${outputPath}`);
} catch (error) {
  console.error(`同步失败：${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
