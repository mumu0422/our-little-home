# 部署与双人使用教程

这份教程带你从零把「我们的小屋」放到网上：**Supabase Free（登录 + 云数据库）+ GitHub Pages（免费静态托管）**。不需要买域名、不用备案、不用绑信用卡。

> 说明：以下控制台路径按 Supabase / GitHub 常见界面编写，按钮文案可能随版本略变，认准同义入口即可。我们无法替你注册账号或保存密码，下面的步骤需要你本人操作。

## 0. 开始前准备

- 一个 Supabase 账号（可用邮箱或 GitHub 注册）和你的 GitHub 账号。
- **两个不同的常用邮箱**作为你们俩的登录账号（不需要开启公开注册，也不依赖收验证邮件；但请用自己能长期使用的邮箱并保管好密码）。
- 在一起的第一天，格式 `YYYY-MM-DD`，不能晚于今天。
- 想好在首页显示的一句短寄语（最多 80 字），不填也有默认句子。
- **不要**准备或使用 `service_role` / Secret key；整个前端只需要公开的 Project URL 和 Publishable key。

整体数据流：

```text
手机 A（她） ─┐
             ├─ HTTPS ─→ GitHub Pages 静态页面（公开可下载的 HTML/JS/CSS）
手机 B（你） ─┘                    │
                                   ├─ 登录：邮箱 + 密码 ─→ Supabase Auth
                                   └─ 读写：带登录令牌 ─→ PostgreSQL（RLS 只放行白名单两人）
```

## 1. 注册 Supabase 并创建项目

1. 打开 <https://supabase.com/dashboard>，点击 **Sign up**，用邮箱或 GitHub 注册并登录。
2. 点击 **New project**（若提示先建组织，按引导创建一个个人组织即可）。
3. 填写：
   - **Project name**：例如 `our-little-home`；
   - **Database Password**：点 Generate 生成一个强密码，**立刻存进密码管理器**。它只用于后台/数据库管理，不填进网页或 GitHub；
   - **Region**：选离国内较近的区域实测，例如 Singapore / Tokyo 等（这里只决定延迟上限，不能保证国内所有网络都稳定）；
   - 套餐选 **Free**。
4. 点 **Create new project**，等待项目状态就绪（通常需要一两分钟）。

### 1.1 记下两个公开配置

在项目 Dashboard 左侧/顶部找到：

- **Project URL**：形如 `https://<一串项目编号>.supabase.co`。通常在 **Project Settings → Data API**（或顶部 **Connect** 弹窗）里。
- **Publishable key**：通常在 **Project Settings → API Keys**。新项目以 `sb_publishable_` 开头；如果你的界面只显示旧版密钥，就用标有 **anon / public** 的那个。

把它们先记在安全的地方，后面填 GitHub Variables 用。**不要复制 Secret key、`sb_secret_...`、`service_role` 或数据库密码。**

## 2. 建表、开启 RLS 与最小授权

项目就绪后，打开左侧 **SQL Editor → New query**。把项目里的 [`supabase/schema.sql`](../supabase/schema.sql) 全文复制进去（在 GitHub 仓库打开后点 Raw 再全选复制），点击 **Run**。

只需要执行这一个文件。它会：

- 创建 `couple_members`（两人白名单）以及 `tasks`、`messages`、`promises` 三张业务表；
- 创建 `is_member()` 判断当前登录者是否在白名单里；
- 给四张表开启 **Row Level Security（RLS）**；
- 收回 `public` / `anon` / `authenticated` 的全部表权限，再只补必要动作：
  - `anon`（未登录）：一张表都没有权限；
  - `authenticated`：还必须通过 `is_member()` 的 RLS；
  - `messages`：只可读取和新增，不可改、不可删；
  - `tasks`：白名单成员可读、增、改、删、排序；
  - `promises`：白名单成员可读、增、改（含启用/关闭），没有删除授权；
  - `couple_members`：成员可读两位的昵称，只能改自己的 `nickname`；不能改 `slot` 或 `user_id`；
- 创建 `reorder_tasks(uuid[])` 排序函数，按完整 id 列表一次性更新顺序；另一台手机刚好增删任务使列表过期时会拒绝旧排序，页面会提示重新同步；
- 脚本可重复运行，不会删除已有任务、留言、约定或成员。

执行后应显示 **Success**。可选检查：

```sql
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
  and tablename in ('couple_members', 'tasks', 'messages', 'promises')
order by tablename;
```

四张表的 `rowsecurity` 都应为 `true`。

> 此时业务表都是空的，是正常的；脚本不会写入任何示例留言或任务。

## 3. 关闭公开注册

打开 **Authentication → Sign In / Providers**（有的版本在 **Authentication → Providers → Email** 或 **User Signups**）：

1. 保持 **Email** 登录方式启用（关闭它会导致邮箱密码无法登录）。
2. 找到 **Allow new users to sign up**（或 **Enable Sign Ups / Allow new users to sign up**），**关闭**并保存。

这样外部访客无法自己注册账号。管理员仍然可以在后台手动创建用户。

> 建议在创建完两个账号后再核对一次这个开关仍为关闭。

## 4. 只创建你们两个人的账号

进入 **Authentication → Users → Add user → Create new user**（按钮也可能叫 **Invite / Add user**，选创建邮箱密码用户的入口）：

1. 第一个账号：填她的邮箱 + 一个强密码（建议 12 位以上、不要复用其他网站密码），勾选 **Auto Confirm User**（自动确认邮箱）。创建后把邮箱和密码通过你们自己的安全方式告诉她，不要写进仓库。
2. 再点 **Add user → Create new user** 创建你自己的账号，同样自动确认。
3. 在 Users 列表核对：**只有这两个账号**，并且都是已确认状态（不是 Waiting for verification / Email not confirmed）。
4. 记下两个用户各自的 **ID（UUID）**，形如 `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`。两个 ID 要能对应谁是谁。

如果创建后提示未确认或无法登录：编辑该用户，使用界面里的 **Confirm email** / 自动确认选项；或重新创建并确认。不要打开公开注册。

> 为什么不用自助注册/邮件找回：Supabase 默认邮件服务只适合测试、有严格发送限制，不适合给公开用户发验证信。所以第一版由管理员开两个号，不提供前台注册入口。

### 4.1 写入两人白名单

回到 **SQL Editor → New query**，把下面模板里的两个 UUID 和昵称换成你们自己的，然后 **Run**（昵称 1–20 个字符，可随时在页面里改）：

```sql
-- 只替换下面两行的 UUID 和昵称；保留单引号。
-- 先清空白名单再加，重复执行不会重复；不会删除任务、留言、约定。
delete from public.couple_members;

insert into public.couple_members (user_id, slot, nickname) values
  ('11111111-1111-1111-1111-111111111111', 1, '阿慕'),
  ('22222222-2222-2222-2222-222222222222', 2, '小满');
```

必须恰好两行：`slot` 分别为 `1` 和 `2`，`user_id` 必须等于 Authentication → Users 里的真实 UUID。谁用 slot 1、谁用 slot 2 都可以；首页的“我”和“TA”按登录身份区分，不按 slot 区分。

验证：

```sql
select m.slot, m.nickname, m.user_id, u.email
from public.couple_members as m
join auth.users as u on u.id = m.user_id
order by m.slot;
```

应返回两行，邮箱与本人对应。若报外键错误，说明 UUID 抄错了或该用户还没创建成功。

> 首页的问候显示当前登录者自己的昵称；点右上角圆形头像打开“我的小屋名片”，能同时看到“我”和“TA”的昵称。开始日期和寄语来自构建变量，不在白名单表里。

### 4.2（可选）放入三条初始小约定

如果你不想面对空白页，可以在写完白名单后执行下面这段（不需要示例就跳过）。之后在页面里可以直接改或关闭它们：

```sql
insert into public.promises (id, content, active, position, created_by)
select gen_random_uuid(), item.content, true, item.position, member.user_id
from public.couple_members as member
cross join (values
  ('吵架不过夜', 0),
  ('每周至少打一次电话', 1),
  ('见面的时候要拥抱很久', 2)
) as item(content, position)
where member.slot = 1;
```

任务和留言不预置，第一次使用时由你们自己写。

## 5. 待发布的代码（已整理到 `网页` 文件夹）

本项目所有代码、文档、测试、配置和工作流都已统一放在 `D:\慕慕慕慕慕\网页`；同级的 `D:\慕慕慕慕慕\毕业` 不属于本项目，保持原位即可。`网页` 文件夹内直接能看到 `package.json`、`src`、`.github`、`docs` 等。

1. 在这台电脑上操作时，直接使用 `D:\慕慕慕慕慕\网页`，**不需要再解压或复制**。Git 仓库只在这个文件夹里初始化；它的上一级目录里还有 `毕业`，**绝不能在上一级目录执行 `git init` 或 `git add .`**。
2. `网页\our-little-home-v1.zip` 是只含本项目源码的干净副本，适合拷贝到另一台电脑时解压使用；日常在本机发布不必使用它。
3. `网页` 内的 `node_modules`、`dist`、`dist-demo`、`.artifacts` 和演示用 `.env.demo` 都不会被提交或发布；真实云端配置由 GitHub Actions Variables 在构建时注入。

本地想先试演示（可选）：

```powershell
cd 'D:\慕慕慕慕慕\网页'
npm install -g pnpm@11.28.5
pnpm install
pnpm dev:demo
```

演示模式只写入浏览器本地，页面上会显示“演示模式”，不要把它当成云端版验收。正式上线由 GitHub Actions 自动安装依赖和构建，不需要把 `node_modules` 或 `dist` 上传到仓库。

## 6. 部署到 GitHub Pages

### 6.1 创建仓库

1. 注册/登录 <https://github.com>，点右上角 **+ → New repository**。
2. Repository name 例如 `our-little-home`；Description 随意。
3. 可见性选 **Public**。GitHub Free 的 Pages 在公共仓库免费；私有仓库要发布 Pages 通常需要付费计划。
4. **不要**勾选 Add a README、Add .gitignore、Choose a license，保持空仓库，方便首次推送。
5. 点 **Create repository**。

> 如果你打算用下面 6.3 的 **方式 B（GitHub Desktop）**，可以跳过本节的手动建仓库：让 GitHub Desktop 帮你创建并发布，发布后再回来配置 6.2 和 6.4。

### 6.2 配置 3 个必填 + 1 个可选 Variables

在仓库页面进入 **Settings → Secrets and variables → Actions → Variables → New repository variable**，逐个添加：

| Variable 名称 | 是否必填 | 示例值 | 说明 |
|---|---|---|---|
| `VITE_SUPABASE_URL` | 必填 | `https://abcdefghijklmnop.supabase.co` | 第 1.1 步的 Project URL，必须 `https://`，末尾不要加斜杠或 `/rest/v1` |
| `VITE_SUPABASE_ANON_KEY` | 必填 | `sb_publishable_xxxxxxxx` | 第 1.1 步的 Publishable key；旧项目填 `anon` public key |
| `VITE_COUPLE_START_DATE` | 必填 | `2025-05-20` | 在一起第一天，`YYYY-MM-DD`，不能晚于今天 |
| `VITE_HOME_QUOTE` | 可选 | `不能每天见面，那就每天多喜欢一点。` | 首页寄语，最多 80 字；留空则用默认句子 |

这些是 **Variables**，不是 Secrets。它们最终会进入公开的静态网页，本来就是可公开的前端配置，不是什么机密。**绝不能**把 `service_role`、`sb_secret_...`、数据库密码、邮箱密码或 `.env.local` 填进这里或提交到仓库。

### 6.3 发布代码

当前制作环境没有 `git`，所以需要你在自己的电脑上执行。以下两种方式二选一。

**方式 A：命令行 Git**

先确保当前目录是 `网页`（提示符应显示位于 `D:\慕慕慕慕慕\网页`），再执行（把 `<你的GitHub用户名>` 换成实际用户名；仓库名若不同也相应替换）：

```powershell
cd 'D:\慕慕慕慕慕\网页'
git init -b main
git add .
git commit -m "feat: 我们的小屋第一版"
git remote add origin https://github.com/<你的GitHub用户名>/our-little-home.git
git push -u origin main
```

第一次推送可能弹出浏览器登录 GitHub，按提示授权即可。确认提交列表里只有本项目文件，没有 `node_modules`、`dist`、`.env.local` 或任何私人文件夹。

**方式 B：GitHub Desktop（不熟悉命令行时，推荐）**

1. 安装并登录 GitHub Desktop：**File → Add local repository**，选择 `D:\慕慕慕慕慕\网页`。
2. 如果提示该文件夹还不是 Git 仓库，选 **create a repository**，仓库名填 `our-little-home`，不要勾选任何模板；确认列表只显示 `网页` 里的项目文件（`node_modules`、`dist`、`dist-demo`、`.artifacts` 应被忽略），提交说明写 `feat: 我们的小屋第一版`，然后提交。
3. 点 **Publish repository**，**取消勾选 Keep this code private**（即发布为 Public），选择你的个人账号，仓库名填 `our-little-home`。
4. 发布后打开 GitHub 网页确认仓库为 Public、默认分支是 `main`。此时首次自动构建可能因还没配置 Variables 或 Pages 而失败，这是正常的：继续完成 6.2 和 6.4，回到 **Actions → Deploy to GitHub Pages → Run workflow**，选择 `main` 手动运行即可。

### 6.4 确认 Pages 发布方式

1. GitHub 仓库 → **Settings → Pages**。
2. 在 **Build and deployment → Source** 选择 **GitHub Actions**（不是 Deploy from a branch）。
3. 不需要在这里选分支或填自定义域名；工作流会自己上传 `dist`。

### 6.5 看 Actions 变成绿色

1. 打开仓库的 **Actions** 标签，点最新的 **Deploy to GitHub Pages**。
2. 工作流会依次：检出代码 → 安装 pnpm 11.28.5 和 Node 24 → `pnpm install --frozen-lockfile` → 检查必填 Variables → `pnpm test` → `pnpm build`（云端版）→ 上传静态站点 → 部署到 `github-pages` 环境。
3. 等 `build` 与 `deploy` 两个任务都变绿。首次运行如果因为 You have not enabled GitHub Pages 或缺少 Variables 失败，先确认 6.2 和 6.4 已配置好，再点 **Re-run all jobs**，或在 **Actions → Deploy to GitHub Pages → Run workflow** 手动重新运行。
4. 打开 **Settings → Pages** 或 deploy 日志里的 `page_url`，你的网址形如：

   ```text
   https://<你的GitHub用户名>.github.io/our-little-home/
   ```

以后每次向 `main` 推送，都会重新测试并发布。若仓库名、用户名不同，最终网址相应变化；Vite 已使用相对资源路径，可直接在子路径下工作。

> 这一步依赖你的 GitHub 账号与 Actions 实际运行；本环境没有代为推送，所以交付时尚未在真实 GitHub Pages 上访问过。

## 7. 两部手机的上线验收

建议两个人都用手机自带浏览器（Safari / Chrome / Edge 等），分别用各自账号登录，并在 **Wi-Fi 和移动流量各试一次**。页面底部是“首页 / 任务 / 留言 / 约定”，右上角的圆形刷新按钮和头像分别是“手动拉取云端 / 我的小屋名片”。

### 7.1 登录与首页

1. **手机 A（她）**：打开网址 → 输入她的邮箱和密码 → 进入后右上角头像应是她自己的名字首字；首页大数字为按北京时间计算的“在一起第 N 天”，日期与寄语正确，页面显示“云端已同步 · 时间”，**没有**“演示模式”字样。
2. **手机 B（你）**：同样用你的账号登录，看到自己的昵称与同一开始日期；两人首页的“第 N 天”应一致（即使手机时区设成别处也按北京时间）。
3. 刷新浏览器，登录状态应保留；云端慢或偶发失败时不应出现演示数据。

### 7.2 共享任务（两个账号、两个浏览器窗口/设备交替操作）

1. A 在“共同任务”新增“一起去看海”和“周末同步看一场电影”，等项目出现并等同步状态回到“云端已同步”。B 点击右上角刷新（或切回页面），应看到同样两条；B 重新打开网页也在。
2. B 勾选“一起去看海”：文字应有划掉样式并变为完成。A 刷新后看到同一任务已完成；A 取消勾选，B 刷新后恢复未完成。
3. B 按住任务左边六点手柄，把“周末同步看一场电影”拖到第一行；A 刷新后顺序一致；关闭浏览器再打开仍一致。
4. A 删除一条任务，确认二次提示后消失；B 刷新后同样消失。
5. 可选失败演练：B 开启飞行模式后勾选/新增，界面应提示保存失败并回到云端确认的状态；恢复网络点重试/刷新后再操作。它不会把失败操作算作已保存。

### 7.3 留言板

1. A 写一句只有你们知道的测试留言并发布，应显示“刚刚/今天 + 时间”、A 的昵称、自己的标记（我）。
2. B 刷新或重新打开“留言”，应看到同一句、作者昵称和时间；B 回复一句，A 刷新能看到 B 的留言并带自己的标记。
3. 互评：留言没有编辑/删除按钮是第一版设计（只增不改），不是缺失；如果以后想删除，需要管理员在后台处理，不要给客户端开放删除权限。

### 7.4 小约定与昵称

1. A 新增一条约定；B 刷新可见。B 点击铅笔编辑文字后保存，A 刷新看到最新文字。B 关闭开关，A 刷新后该条应显示“暂时关闭 / paused”并弱化；B 再重新启用后，A 刷新仍显示“正在遵守”，状态已写入云端。
2. A 点右上角头像 → 修改昵称 → 保存；B 刷新后顶部名字与留言上的作者名同步变化。A 不能修改 B 的昵称。

### 7.5 未登录与外人访问测试

**① 未登录看不到内容**

用无痕/隐私窗口打开网址，应该只有登录页（“进入小屋”），没有注册入口；直接访问 `#tasks`、`#messages` 等 hash 也不会先展示数据。登录后退出登录，再刷新，仍回到登录页。

**② 直接拿公开 key 调接口也应被拒绝**

在电脑 PowerShell 用第 1.1 步的 URL 和 Publishable key 测试匿名读取（键不是秘密，这里只是模拟拿到网页源码的访客）：

```powershell
$url = 'https://<你的项目编号>.supabase.co'
$key = '<你的Publishable key>'
curl.exe -i "$url/rest/v1/tasks?select=*" -H "apikey: $key"
```

预期是 **401 / permission denied for table tasks**（错误码 `42501` 之类）或至少没有任何业务数据；绝不能返回任务内容。可以用同样方式试 `/rest/v1/messages?select=*`、`/rest/v1/promises?select=*`、`/rest/v1/couple_members?select=*`。如果任何一张表返回了真实内容：立刻不要录入真实数据，回到第 2 步重跑 `schema.sql` 并检查权限。

**③ 白名单之外的普通账号读不到**

这一步可选但推荐，用管理员在 **Authentication → Users** 新建第三个测试账号（例如 `outsider+test@你的邮箱域名`，自动确认，记住其密码）：

- 用无痕窗口登录这个第三账号：应看到“这把钥匙还打不开门”，只显示当前邮箱与退出按钮，没有任何首页数据。
- B 或 A 在正常账号里新增一条临时任务后，第三账号无法看到；它无论怎样改 hash 都读不到业务页面。
- 验证完回到 **Authentication → Users** 删除第三账号（右上角/行菜单删除）；确保最终只剩两个已确认账号，`couple_members` 恰好两行。若你的界面删除前要求确认，确认即可。**不要删除你们俩自己的账号。**

**④ 额外检查（可选）**

- 在正常账号浏览器开发者工具的 Network 中，业务请求应带 `Authorization: Bearer eyJ...`（用户 access token）；`anon` key 只在登录前使用。
- 白名单账号尝试修改别人昵称、冒充别人留言作者会被数据库策略/授权拒绝；这是前端故意不提供的入口，因此不要求界面有按钮。

## 8. 日常更新、修改配置与备份

### 修改寄语或开始日期

GitHub 仓库 → **Settings → Secrets and variables → Actions → Variables**，改对应值（寄语可留空）→ 保存后到 **Actions → Deploy to GitHub Pages → Run workflow** 手动重跑一次，等绿色完成。只修改变量本身不会自动触发部署。开始日期不能晚于当天；若填错，页面会显示“小屋还差一点点布置”及需修正的变量名。

### 更新代码

本地修改 → `pnpm test` → `git add ...`、`git commit`、`git push` → Actions 自动测试/构建/部署。若是依赖改动，同步更新 `pnpm-lock.yaml`。

### 手动备份（免费版没有自动备份保障）

至少偶尔备份一次。管理员可在 Supabase Dashboard 的 **Table Editor** 查看各表并导出 CSV；或者用 SQL Editor 查：

```sql
select * from public.tasks order by position, created_at;
select * from public.messages order by created_at;
select * from public.promises order by position, created_at;
```

把结果保存到只有你们能访问的地方。不要公开导出文件，里面包含你们的留言和昵称。第一版不包含自动导出按钮或定时备份。

### 忘记密码 / 换账号

第一版没有自助“忘记密码”页面，默认邮件服务也不适合直接拿来发大量验证信。优先在 **Authentication → Users** 对应用户的菜单里使用可用的密码/登录方式更新；若确实要换登录邮箱或账号，最稳妥的是先备份数据，由懂数据库的管理员处理相关外键后再改，不要直接删除已有留言/任务的用户记录。日常请用密码管理器保管密码。

## 9. 免费方案的边界与常见问题

| 现象 | 可能原因与处理 |
|---|---|
| 页面显示“小屋还差一点点布置” | GitHub Variables 缺失/名字拼错/URL 不是 https/日期格式不对或晚于今天；修正后手动重跑工作流 |
| Actions 在 Check required cloud settings 失败 | 日志会列出缺哪个变量；到 Settings → Secrets and variables → Actions → **Variables**（不是 Environments）补上再重跑 |
| Actions build 失败在 pnpm install | 确认推送的是完整干净的发布包，含 `pnpm-lock.yaml`；Node/pnpm 版本工作流已固定 |
| 登录提示邮箱或密码错误 | 核对账号；在 Users 里看是否已确认、是否复制了多余空格；重置/重建账号并更新白名单 UUID |
| 能登录但显示“这把钥匙还打不开门” | 当前 UID 不在 `couple_members`，或 UUID 填错；重新执行第 4.1 步并核对两行 |
| 能登录但一直白屏/加载或“暂时连不上云端” | 国内到 Supabase 的网络波动、项目被暂停、URL/key 填错。先换 Wi-Fi/流量，或到 Supabase 控制台看项目是否已暂停并恢复；用浏览器无痕+其他网络判断是否网络问题 |
| 显示“同步失败 · 正在显示上次的云端内容，点此重试” | 云端读取失败，页面保留上次云端数据而不是假装最新；确认网络后点提示或右上角刷新。写操作失败时界面会回滚到云端确认状态并提示重试 |
| 两台手机短时间内容不同 | 设计上不做实时推送；在另一台设备打开页面、切回页面或点右上角刷新即可。同时修改同一条时以最后提交到云端的为准 |
| 页面很慢、登录转圈、偶发超时 | 跨境访问问题，先换网络/时段再试；若你的常用网络长期无法访问 Supabase 或 GitHub Pages，零成本架构无法承诺国内所有地区稳定，需要另行评估替代托管/后端（本版不包含） |
| 一周多完全没用后打不开 | 免费项目可能因不活跃被暂停；登录 Supabase Dashboard，打开项目点 **Resume project**，等待恢复后再刷新网页，通常数据仍在 |
| 页面一直显示旧版本 | Pages 部署完成后等一两分钟并强制刷新/无痕窗口；确认 Actions 的 deploy 对应当前 commit |
| 误删了任务/约定或改了内容 | 没有自动备份；如做过 CSV 导出可由管理员恢复。前台删除任务有二次确认 |
| 中国国内访问 | Supabase 与 GitHub Pages 都无国内稳定性承诺。请用你们实际的两张卡分别在 Wi-Fi/流量测试几天；若其中一张完全不可达，需要换网络或更换托管方案，而不是继续加前端代码 |

额度提醒：两个人纯文字使用，Supabase Free 的数据库容量、请求和流量通常绰绰有余；照片墙不在第一版，因此不占用 Storage，也没有公开照片链接。真正要接受的是网络体验、长时间不用需手动恢复、没有自动备份和 SLA，以及免费政策以后可能变化。代码采用标准 PostgreSQL + React，数据访问集中在 `src/services/supabaseBackend.ts`，以后迁移无需重写页面。

## 10. 上线完成清单

- [ ] `schema.sql` 已执行，四张表 RLS 为 true
- [ ] 公开注册已关闭，Email 登录仍启用
- [ ] 只有你们两人的已确认账号，两个 UUID 已写入 `couple_members`（恰好两行）
- [ ] 三个必填 GitHub Variables 已设置，未填入任何 secret key
- [ ] Actions 的 build 与 deploy 均为绿色，Pages Source 为 GitHub Actions
- [ ] 两部手机各自账号登录成功，无“演示模式”
- [ ] 任务新增/勾选划掉/拖动/删除跨设备刷新一致
- [ ] 留言互看一致、时间与昵称正确
- [ ] 约定新增/编辑/启用关闭跨设备一致
- [ ] 未登录只看到登录页；匿名接口读请求返回 401；第三测试账号无法进入且已被删除
- [ ] 确认平时打开/切回/手动刷新会同步；接受不做实时推送、免费版无自动备份及可能休眠
