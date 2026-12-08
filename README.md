# 私人书架

一个简约、安静的个人电子书架。以飞书多维表格为数据源，生成静态 JSON，使用 React + TypeScript + Vite 构建，并可部署到 GitHub Pages。

## 功能

- 书籍封面网格，展示书名、作者和豆瓣评分
- 按书名、作者、分类关键词搜索
- 按现有分类筛选，支持与搜索组合使用
- 书籍详情弹层、阅读状态、豆瓣与微信读书链接
- 桌面端与移动端响应式布局
- 使用仓库中的本地封面，缺失或加载失败时自动显示占位封面
- 数据加载失败重试、无结果状态和分批加载

网站只读展示，不提供书籍新增、编辑或删除功能。

## 目录结构

```text
.
├── public/covers/               # 自己维护的本地书籍封面
├── public/data/books.json       # 从飞书同步的公开书籍数据
├── scripts/sync-books.mjs       # 本地飞书同步脚本
├── src/
│   ├── components/             # 封面、卡片和详情弹层
│   ├── lib/books.ts            # 数据标准化、搜索和分类逻辑
│   ├── lib/books.test.ts       # 数据逻辑测试
│   ├── App.tsx
│   ├── main.tsx
│   └── styles.css
├── .github/workflows/deploy.yml # GitHub Pages 部署工作流
├── index.html
└── vite.config.ts
```

## 本地运行

要求 Node.js 22 或更新版本。

```bash
npm install
npm run dev
```

打开终端中 Vite 输出的本地地址，通常为 `http://127.0.0.1:5173`。

## 更新飞书书籍数据

### 前置条件

同步脚本通过本机 `lark-cli` 的**用户身份**读取飞书，不需要飞书 App ID 或 App Secret。请确保：

1. 已安装 `lark-cli`。
2. 已登录有该多维表格读取权限的飞书用户。
3. 当前用户可以访问目标“书单 / 总表”视图。

如需检查或初始化授权：

```bash
lark-cli auth status
lark-cli auth login
```

### 执行同步

```bash
npm run sync:books
```

脚本会分页读取全部记录，扫描 `public/covers/` 中的本地图片，并覆盖生成 `public/data/books.json`。输出包含记录总数、封面匹配结果和空封面数量。脚本只读飞书，不会修改表格，也不会请求第三方封面链接。

数据更新后，在本地检查页面，再将 `public/data/books.json` 和 `public/covers/` 的变更提交并推送到 `main` 分支，即可触发网站重新部署。

### 字段映射

| 数据来源 | JSON 字段 | 说明 |
| --- | --- | --- |
| 系统 `record_id` | `id` | 稳定唯一标识 |
| 书名 | `title` | 空值兜底为“未命名书籍” |
| 作者 | `author` | 空值显示“作者不详” |
| 分类 | `categories` | 字符串数组，支持多分类 |
| 本地封面文件 | `cover` | `covers/` 下的 URL 编码相对路径 |
| 豆瓣评分 | `rating` | 保留原始字符串和一位小数 |
| 豆瓣链接 | `doubanUrl` | 详情页安全外链 |
| 微信读书链接 | `wereadUrl` | 提取 Markdown 中的 HTTPS 链接，在详情页展示 |
| 阅读状态 | `readingStatus` | 详情展示，不影响默认展示范围 |
| 收藏状态 | `collectionStatus` | 非空时在详情展示 |

飞书“封面”附件和“封面链接”字段不再用于网站封面。同步脚本按以下优先级匹配 `public/covers/` 顶层文件：封面覆盖设置、记录 ID、规范化书名完全匹配、唯一书名前缀匹配。匹配时会忽略标点、空格和全半角差异；同名多条记录或一本书对应多张图片时不会自动选择，而会在终端列出待确认项。

## 本地封面策略

网站只展示自己存放在 `public/covers/` 中的图片，不再加载豆瓣、微信读书等第三方封面 URL：

- 支持 JPG、JPEG、PNG 和 WebP，文件名推荐使用完整书名，例如 `观念的水位.webp`。
- 主书名是完整书名前缀时可以自动匹配，例如 `八次危机.webp` 可匹配带副标题的书籍。
- 同名书籍可使用 `<record_id>.webp` 精确指定，避免歧义。
- 图片使用 `loading="lazy"` 和 `decoding="async"`，为空或加载失败时显示带书名的占位封面。
- 新增图片后运行 `npm run sync:books`，检查终端输出的逐项匹配结果。

## 测试与构建

```bash
npm test
npm run build
npm run preview
```

- `npm test`：运行搜索、分类、多分类、空值和数据校验测试。
- `npm run build`：执行 TypeScript 检查并生成 `dist/`。
- `npm run preview`：预览生产构建，地址由 Vite 输出。

## 部署到 GitHub Pages

仓库已包含 `.github/workflows/deploy.yml`，推送到 `main` 分支时自动测试、构建和部署。

1. 将完整项目（包括 `public/data/books.json` 和 `public/covers/`）推送到 GitHub 仓库。
2. 打开仓库 **Settings → Pages**。
3. 在 **Build and deployment → Source** 中选择 **GitHub Actions**。
4. 打开 **Actions**，等待 `Deploy to GitHub Pages` 工作流完成。
5. 在工作流或 Pages 设置中打开生成的网站地址。

也可以在工作流页面点击 **Run workflow** 手动重新部署。

Vite 使用相对资源路径（`base: './'`），适用于 `<用户名>.github.io/<仓库名>/` 形式的项目站点。部署不需要配置任何飞书 Secrets。

## 常见问题

### `npm run sync:books` 提示未授权或钥匙串不可用

在可访问 macOS 钥匙串的本地终端中重新执行 `lark-cli auth login`，并确认授权用户有目标表格读取权限。

### 页面提示“暂时无法打开书架”

确认 `public/data/books.json` 存在且为有效 JSON，再点击“重新加载”。生产环境可在浏览器开发者工具中检查该文件的请求路径和响应状态。

### 部分封面无法显示

确认图片位于 `public/covers/` 顶层目录且扩展名为 JPG、JPEG、PNG 或 WebP，再运行 `npm run sync:books` 查看匹配结果。同名多条记录不会自动选择，可改用 `<record_id>.webp` 精确指定。图片为空或读取失败时，页面会显示占位封面，不影响搜索、分类和详情功能。

## 数据与凭证安全

- 飞书授权仅保存在本机 `lark-cli` 的认证存储中。
- 前端和公开 JSON 不包含飞书访问令牌、App Secret 或用户凭证。
- 不要将本地认证文件、`.env` 或任何访问令牌提交到仓库。
