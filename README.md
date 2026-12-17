# 我们的小屋 · Our Little Home

只属于两个人的异地小网页。第一版包含 **首页、共同任务、留言板、小约定** 四个模块；两个人用各自的账号登录，在不同手机上读写同一份 Supabase 云端数据。

> 第一版按要求**没有做照片墙**，也没有公开注册、实时推送或付费依赖。

![首页桌面端预览](docs/screenshots/home-desktop.png)

## 第一版功能

| 模块 | 能做什么 | 数据在哪 |
|---|---|---|
| 首页 | 按北京时间自动计算“在一起的第 N 天”，显示带自己昵称的问候和一句寄语 | 开始日期、寄语在构建配置里，昵称在云端 `couple_members` |
| 共同任务 | 新增、删除（带二次确认）、勾选完成并划掉、拖动手柄排序 | 云端 `tasks`，`position` 决定顺序 |
| 留言板 | 写下留言；显示昵称、北京时间、相对日期；自己的留言有标记；每次加载 12 条，可继续加载更早的 | 云端 `messages`，只允许新增和读取，不允许改删 |
| 小约定 | 新增、修改文字、启用/关闭；关闭的约定保留在列表中并弱化显示 | 云端 `promises` |
| 我的小屋名片 | 修改自己的显示昵称、退出登录 | 云端 `couple_members`，每人只能改自己那一行 |

其他细节：

- **手机优先**：390px 宽度下底部导航 + 单手操作；桌面端显示为居中的小屋卡片。
- **各自的账号**：关闭公开注册，只有管理员在 Supabase 后台创建的两个账号；同时有 RLS 成员白名单。即使有人自行注册或拿到一个不在白名单里的账号密码，也读不到任何内容。
- **云端为准**：页面打开、切回页面、点击顶部刷新时会重新拉取云端数据。新增/勾选/删除/排序/修改先在界面即时反馈，后台按顺序写入；**只有云端确认成功才算保存**。失败会回滚到云端确认的状态并提示重试，不会把失败内容伪装成已保存。
- **不做实时推送**：对方已经开着页面时不会自动弹出来；打开页面、切回页面或点刷新即可看到最新内容。极端情况下两人同时修改同一条内容，以后提交到云端的结果为准。
- **无照片、无私有文件存储**：第一版不申请 Storage，不生成任何公开照片链接。

## 先看效果（演示模式）

演示模式是**纯浏览器本地预览**，数据只保存在当前浏览器的 `localStorage`，不会上传、不会同步到其他设备。它永远有醒目提示，生产构建不会启用它。

```powershell
pnpm install
pnpm dev:demo
```

打开终端给出的本地地址。演示账号：

- 阿慕：`me@demo.love` / `ourhome2026`
- 小满：`ta@demo.love` / `ourhome2026`

| 登录 | 首页 | 共同任务 | 留言板 | 小约定 |
|---|---|---|---|---|
| ![登录](docs/screenshots/login-mobile.png) | ![首页](docs/screenshots/home-mobile.png) | ![任务](docs/screenshots/tasks-mobile.png) | ![留言](docs/screenshots/messages-mobile.png) | ![约定](docs/screenshots/promises-mobile.png) |

不想一直开着开发服务器，也可以 `pnpm build:demo` 后执行 `pnpm preview:demo`。`dist-demo/` 是演示产物，**不要部署它**；正式上线使用的是不含演示数据的 `pnpm build` 产物 `dist/`。

## 技术栈

- **前端**：React 19 + TypeScript + Vite 8
- **拖拽**：dnd-kit（鼠标、触摸、键盘排序，支持拖动浮层）
- **后端**：Supabase（Auth 邮箱密码登录 + PostgreSQL + PostgREST API）
- **动效/图标/字体**：CSS 动画、lucide-react、随构建打包的 Fraunces 字体（不依赖 Google Fonts，不请求运行时第三方字体）
- **测试**：Vitest + Testing Library；Playwright 驱动本机 Edge 跑演示版端到端；`tests/visual-check.mjs` 生成截图
- **部署**：GitHub Actions 测试、构建并发布到 GitHub Pages（免费、无自定义域名、无需备案）

## 目录结构

```text
.
├─ .github/workflows/deploy-pages.yml   # push main 自动测试、构建、部署
├─ docs/
│  ├─ deployment.md                     # 从注册到两部手机验收的完整教程
│  └─ screenshots/                      # 演示模式截图
├─ public/favicon.svg
├─ supabase/schema.sql                  # 表、权限、RLS、排序函数（一次粘贴执行）
├─ src/
│  ├─ app/tabs.ts                       # 四个标签页与 hash 路由名
│  ├─ config/appConfig.ts               # 读取/校验构建时公开配置
│  ├─ domain/models.ts                  # 领域模型，不依赖 React 或 Supabase
│  ├─ services/
│  │  ├─ types.ts                       # Backend 接口（页面只依赖它）
│  │  ├─ supabaseBackend.ts             # 云端实现：查询、写入、幂等重试
│  │  ├─ demoBackend.ts                 # 本地演示实现：同一套接口
│  │  └─ index.ts                       # 按配置选择后端
│  ├─ hooks/
│  │  ├─ useAuthSession.ts              # 登录状态
│  │  ├─ useCloudResource.ts            # 云端读取、刷新、保留旧数据
│  │  └─ useMutationQueue.ts            # 乐观更新、排队、失败回滚
│  ├─ features/
│  │  ├─ auth/                          # 登录页、无权限页、配置缺失页
│  │  ├─ home/                          # 首页
│  │  ├─ tasks/                         # useTasks + TasksPage + 单测
│  │  ├─ messages/                      # useMessages + MessagesPage
│  │  └─ promises/                      # usePromises + PromisesPage
│  ├─ components/                       # 顶栏、底部导航、弹层、提示、确认框
│  ├─ lib/                              # 北京时间计算、幂等 ID、错误文案
│  └─ styles/index.css                  # 设计变量、布局、组件样式与动效
├─ tests/
│  ├─ e2e-demo.mjs                      # 演示模式端到端测试（自带静态服务器）
│  └─ visual-check.mjs                  # 手机/桌面截图检查
├─ .env.example                         # 云端配置模板（仅公开变量）
├─ .env.demo                            # 仅演示模式加载的配置
└─ package.json / pnpm-lock.yaml
```

### 为什么这样分层

- **页面**只和 `features/*/use*.ts` 打交道；这些 Hook 只调用 `Backend` 接口。
- **数据访问**集中在 `services/supabaseBackend.ts`。更换或升级数据库只改这一层及 SQL，不碰页面。
- **领域模型**集中在 `domain/models.ts`，每个实体都有独立的类型和字段。
- **样式**只有入口 `styles/index.css`，顶部是颜色、圆角、阴影、字体变量和 `prefers-reduced-motion` 降级，末尾按页面分组。

### 以后怎么加新功能（例如纪念日倒计时）

1. 在 `domain/models.ts` 增加 `Anniversary` 类型。
2. 在 `services/types.ts` 的 `Backend` 增加 `anniversaries` 分组，并在 `supabaseBackend.ts`、`demoBackend.ts` 各自实现；如果先只做云端，演示后端可先返回空数组。
3. 在 `supabase/schema.sql` 追加一张表，沿用现有模式：启用 RLS、`revoke all ... from public, anon, authenticated`、只给 `authenticated` 必要权限、策略里用 `public.is_member()` 限定成员，同时给新表写最小 grant。注意 `is_member()` 是 `security definer`，新表不要让匿名角色获得任何策略或权限。
4. 新建 `features/anniversaries/useAnniversaries.ts`（可复用 `useCloudResource` / `useMutationQueue`）和页面组件，在 `app/tabs.ts` 增加标签，在 `App.tsx` 增加路由分支和底部导航入口，在 `components/BottomNav.tsx` 补图标。
5. 为新逻辑加单测。需要保持“云端为准、失败可重试”的写入，不要直接把内容只存在浏览器状态里。

心情打卡、见面记录同理；如果以后加照片，优先使用私有 Storage bucket + 短时签名 URL，或单独做第二版，不要直接放进公开仓库。

## 本地开发

要求 Node.js 24、pnpm 11.28.5（CI 使用同一版本）。Windows 可通过 `npm install -g pnpm@11.28.5` 安装 pnpm。

```powershell
pnpm install
pnpm dev:demo       # 演示模式，无需任何云端账号
pnpm typecheck
pnpm test
pnpm build:demo     # 演示构建到 dist-demo
pnpm test:e2e       # 需本机 Edge，且先有 dist-demo；测试会自己启动静态服务器
```

端到端测试默认使用 `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`，其他路径通过环境变量 `BROWSER_PATH` 指定；也可用 `E2E_DIST` 指向其他静态构建目录，但测试里的演示账号和标识只适用于演示构建。

### 连接真实云端做本地开发

1. 按 [部署教程](docs/deployment.md) 完成 Supabase 项目、建表和两个账号。
2. 复制 `.env.example` 为 `.env.local`，填入自己的值：

```dotenv
VITE_SUPABASE_URL=https://你的项目编号.supabase.co
VITE_SUPABASE_ANON_KEY=你的 publishable key（旧项目也叫 anon key）
VITE_COUPLE_START_DATE=2025-05-20
VITE_HOME_QUOTE=不能每天见面，那就每天多喜欢一点。
# VITE_DEMO_MODE 保持不设置！
```

3. 执行 `pnpm dev`，用创建的账号登录并做一次新增、刷新、第二账号登录测试。

## 测试与验证现状

已在本地实际执行并通过：

- `pnpm typecheck`：TypeScript 无错误。
- `pnpm test`：**4 个测试文件、19 个单元测试全部通过**。覆盖配置校验、北京时间/在一起天数、任务乐观更新/失败回滚/串行队列、演示后端登录/任务/留言分页与幂等/约定/昵称权限。
- `pnpm build`：云端生产包构建成功。生产构建不加载 `.env.demo`，`demoMode` 为 `false`；演示后端的代码仍会打进包里供本地预览使用，但在生产配置下不可达，界面、URL 或浏览器存储都不能切换到演示数据，也不含任何真实密钥。
- `pnpm build:demo` + `pnpm test:e2e`：**15 步端到端全部通过**。两个演示账号轮流登录同一份数据：新增/勾选划掉/真实鼠标拖动排序/刷新仍保留/删除；留言互看与刷新；约定新增/编辑/关闭/启用与刷新；改昵称同步到旧留言；退出后不可见任何业务数据；全程无控制台错误。
- `pnpm test:visual`：已在 390×844 手机视口和桌面视口截图人工核对布局。

**尚未在此环境完成、需要你按教程亲自做一次的事：**

- 没有你的 Supabase 账号、GitHub 仓库和真实密钥，因此**没有代替你注册、建云项目或发布上线**，也未对真实云端执行 SQL 或做双手机网络测试。前端通过了演示后端与本地构建测试，真实云端路径要按教程验收。
- 本项目已全部整理到 `D:\慕慕慕慕慕\网页`，与同级的 `毕业` 文件夹分开；`毕业` 不属于本项目。当前制作环境没有 `git` 命令，请在 `网页` 文件夹内初始化仓库并推送（不要把仓库建在上一级目录）；详细步骤见 [部署教程](docs/deployment.md)。`our-little-home-v1.zip` 仅作为备份或复制到另一台电脑使用时的干净副本。

## 安全边界（请务必读）

- 前端只需要 **Project URL + publishable key / anon key**；这两个值按设计会出现在网页源码里，不是秘密，也**不足以**读数据：所有业务表开启 RLS，`anon` 没有任何表权限，`authenticated` 还必须通过 `is_member()` 白名单。真正的门锁是数据库权限，不是把 key 藏起来。
- **绝对不要**把 `service_role` key、Secret key、数据库密码、SMTP 密码或任何 `.env.local` 提交到仓库；它们不是 `VITE_` 公开变量，也不应填进 GitHub Variables。`.gitignore` 已忽略本地 env 文件，`.env.example` 全部是占位符。
- `couple_members` 是整个权限体系的白名单，只有 SQL Editor / 管理员能写入；普通登录用户只能读两位成员的非敏感资料并修改自己的 `nickname`。昵称不是身份凭证。
- 留言只允许已登录成员新增和读取，没有给客户端 update / delete 权限；任务和约定只能操作白名单成员共享的这份数据。
- GitHub Pages 上的静态页面本身是公开可访问的，敏感的是 RLS 后面的内容；不要把照片、真实姓名、住址或其他私密信息写进源码、README、提交历史或公开截图。
- 免费版额度、休眠、备份与国内网络限制见教程开头和末尾。

## 部署

完整步骤见 **[docs/deployment.md](docs/deployment.md)**：Supabase 注册与建表、关闭公开注册、创建两个账号、填写白名单、配置 GitHub Variables、发布 Pages、两部手机登录与外人访问测试、更新与故障排查。
