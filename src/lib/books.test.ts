import { describe, expect, it } from 'vitest';
import {
  ALL_CATEGORIES,
  ALL_RATINGS,
  filterBooks,
  getCategoryOptions,
  getRatingTier,
  getRatingTierOptions,
  normalizeBook,
  normalizeLibrary,
  parseRating,
  UNCATEGORIZED,
  UNRATED,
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

describe('parseRating', () => {
  it('接受 0 到 10 之间的数字', () => {
    expect(parseRating('9.2')).toBe(9.2);
    expect(parseRating(' 7 ')).toBe(7);
    expect(parseRating('10')).toBe(10);
  });

  it('拒绝空值与非法值', () => {
    expect(parseRating(null)).toBeNull();
    expect(parseRating('')).toBeNull();
    expect(parseRating('暂无')).toBeNull();
    expect(parseRating('11')).toBeNull();
    expect(parseRating('0')).toBeNull();
  });
});

describe('getRatingTier', () => {
  it('按半开区间划分档位', () => {
    expect(getRatingTier('9.0')).toBe('top');
    expect(getRatingTier('8.9')).toBe('great');
    expect(getRatingTier('8.5')).toBe('great');
    expect(getRatingTier('8.4')).toBe('good');
    expect(getRatingTier('8.0')).toBe('good');
    expect(getRatingTier('7.9')).toBe('fair');
    expect(getRatingTier('7.0')).toBe('fair');
    expect(getRatingTier('6.9')).toBe('low');
    expect(getRatingTier(null)).toBeNull();
  });
});

describe('getRatingTierOptions', () => {
  it('统计各档数量并按档位顺序返回', () => {
    const options = getRatingTierOptions([
      makeBook({ id: 'a', rating: '9.2' }),
      makeBook({ id: 'b', rating: '9.0' }),
      makeBook({ id: 'c', rating: '8.5' }),
      makeBook({ id: 'd', rating: '7.5' }),
      makeBook({ id: 'e', rating: null }),
    ]);

    expect(options.map((option) => [option.value, option.count])).toEqual([
      ['top', 2],
      ['great', 1],
      ['good', 0],
      ['fair', 1],
      ['low', 0],
    ]);
  });
});

describe('filterBooks 评分档位', () => {
  const tieredBooks = [
    makeBook({ id: 'top', title: '高分书', rating: '9.4' }),
    makeBook({ id: 'great', title: '次高分书', rating: '8.6' }),
    makeBook({ id: 'low', title: '低分书', rating: '6.2' }),
    makeBook({ id: 'none', title: '无评分书', rating: null }),
  ];

  it('按评分档筛选并排除无评分书籍', () => {
    expect(filterBooks(tieredBooks, '', ALL_CATEGORIES, 'great').map((book) => book.id)).toEqual(['great']);
    expect(filterBooks(tieredBooks, '', ALL_CATEGORIES, 'low').map((book) => book.id)).toEqual(['low']);
    expect(filterBooks(tieredBooks, '', ALL_CATEGORIES, 'good')).toEqual([]);
  });

  it('支持筛选暂无评分的书籍', () => {
    expect(filterBooks(tieredBooks, '', ALL_CATEGORIES, UNRATED).map((book) => book.id)).toEqual(['none']);
    expect(filterBooks(tieredBooks, '高分', ALL_CATEGORIES, UNRATED)).toEqual([]);
  });

  it('与关键词条件叠加', () => {
    expect(filterBooks(tieredBooks, '次高分', ALL_CATEGORIES, 'great').map((book) => book.id)).toEqual(['great']);
    expect(filterBooks(tieredBooks, '次高分', ALL_CATEGORIES, 'top')).toEqual([]);
  });

  it('默认不限制评分档位', () => {
    expect(filterBooks(tieredBooks, '', ALL_CATEGORIES, ALL_RATINGS)).toHaveLength(4);
    expect(filterBooks(tieredBooks, '', ALL_CATEGORIES)).toHaveLength(4);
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
