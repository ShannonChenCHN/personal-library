import { describe, expect, it } from 'vitest';
import {
  ALL_CATEGORIES,
  filterBooks,
  getCategoryOptions,
  normalizeBook,
  normalizeLibrary,
  UNCATEGORIZED,
} from './books';
import type { Book } from '../types';

function makeBook(overrides: Partial<Book> = {}): Book {
  return {
    id: 'book-1',
    title: 'How Finance Works',
    author: 'Mihir A. Desai',
    categories: ['政治·经济·金融'],
    cover: 'covers/how-finance-works.webp',
    rating: '9.8',
    doubanUrl: 'https://book.douban.com/subject/32391694/',
    wereadUrl: 'https://weread.qq.com/book-detail?type=1&v=example',
    readingStatus: '想读(P2)',
    collectionStatus: null,
    ...overrides,
  };
}

const books = [
  makeBook(),
  makeBook({ id: 'book-2', title: '观念的水位', author: '刘瑜', categories: ['历史·哲学·社会学'] }),
  makeBook({ id: 'book-3', title: '双分类书籍', author: '测试作者', categories: ['教育', '英语·雅思'] }),
  makeBook({ id: 'book-4', title: '未分类书籍', author: null, categories: [] }),
];

describe('filterBooks', () => {
  it('按英文书名搜索并忽略大小写与全角字符', () => {
    expect(filterBooks(books, 'ＦＩＮＡＮＣＥ', ALL_CATEGORIES).map((book) => book.id)).toEqual(['book-1']);
  });

  it('按作者搜索', () => {
    expect(filterBooks(books, '刘瑜', ALL_CATEGORIES).map((book) => book.id)).toEqual(['book-2']);
  });

  it('按分类关键词搜索', () => {
    expect(filterBooks(books, '雅思', ALL_CATEGORIES).map((book) => book.id)).toEqual(['book-3']);
  });

  it('支持多分类精确筛选', () => {
    expect(filterBooks(books, '', '教育').map((book) => book.id)).toEqual(['book-3']);
    expect(filterBooks(books, '', '英语·雅思').map((book) => book.id)).toEqual(['book-3']);
  });

  it('组合使用关键词和分类条件', () => {
    expect(filterBooks(books, '刘瑜', '历史·哲学·社会学').map((book) => book.id)).toEqual(['book-2']);
    expect(filterBooks(books, '刘瑜', '教育')).toEqual([]);
  });

  it('筛选未分类书籍并处理空作者', () => {
    expect(filterBooks(books, '', UNCATEGORIZED).map((book) => book.id)).toEqual(['book-4']);
    expect(filterBooks(books, '未分类书籍', ALL_CATEGORIES)).toHaveLength(1);
  });

  it('无匹配时返回空数组', () => {
    expect(filterBooks(books, '不存在的书', ALL_CATEGORIES)).toEqual([]);
  });
});

describe('getCategoryOptions', () => {
  it('统计多分类书籍且不产生重复选项', () => {
    const options = getCategoryOptions(books);
    expect(options.find((option) => option.value === '教育')?.count).toBe(1);
    expect(options.find((option) => option.value === '英语·雅思')?.count).toBe(1);
    expect(new Set(options.map((option) => option.value)).size).toBe(options.length);
  });
});

describe('normalizeBook', () => {
  it('标准化空字段并保留评分字符串', () => {
    expect(
      normalizeBook({
        id: 'empty-book',
        title: '',
        author: '',
        categories: ['教育', '教育', null],
        rating: 9.1,
        cover: 'not-a-url',
        doubanUrl: 'javascript:alert(1)',
        wereadUrl: 'javascript:alert(1)',
      }),
    ).toEqual({
      id: 'empty-book',
      title: '未命名书籍',
      author: null,
      categories: ['教育'],
      cover: null,
      rating: '9.1',
      doubanUrl: null,
      wereadUrl: null,
      readingStatus: null,
      collectionStatus: null,
    });
  });

  it('仅接受 covers 目录中的本地封面路径', () => {
    const localPath = 'covers/%E8%A7%82%E5%BF%B5%E7%9A%84%E6%B0%B4%E4%BD%8D.webp';
    expect(normalizeBook({ id: 'local', cover: localPath })?.cover).toBe(localPath);
    expect(normalizeBook({ id: 'remote', cover: 'https://img3.doubanio.com/cover.webp' })?.cover).toBeNull();
    expect(normalizeBook({ id: 'traversal', cover: 'covers/../secret.webp' })?.cover).toBeNull();
  });

  it('保留安全的微信读书链接', () => {
    const url = 'https://weread.qq.com/book-detail?type=1&v=example';
    expect(normalizeBook({ id: 'weread', wereadUrl: url })?.wereadUrl).toBe(url);
  });

  it('拒绝缺少 ID 的记录', () => {
    expect(normalizeBook({ title: '无 ID' })).toBeNull();
  });
});

describe('normalizeLibrary', () => {
  it('跳过无效和重复记录', () => {
    const valid = { id: 'unique', title: '有效书籍' };
    expect(normalizeLibrary({ books: [valid, valid, { title: '无 ID' }, null] })).toHaveLength(1);
  });

  it('拒绝无效响应结构', () => {
    expect(() => normalizeLibrary({ books: null })).toThrow('书籍数据格式无效');
    expect(() => normalizeLibrary(null)).toThrow('书籍数据格式无效');
  });
});
