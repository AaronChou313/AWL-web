# AWL 570 · 层层筛选

一个跑在这台 Mac 上的个人背单词 Web 服务，但**不是按计划每天背**。它只做一件事：把 **Academic Word List 570 个词**反复快速过几轮，每轮把「不认识」的词筛出来，下一轮只出现这些词，直到生词越来越少。

每个词包含英文、音标、词性、中文释义、英文释义、真实例句与中文翻译。进度存在服务端，任意设备通过局域网或 Tailscale 打开同一地址，都会从同一个待筛词继续。

## 现在就能访问

| 网络 | 地址 |
| --- | --- |
| 本机 | <http://localhost:8787> |
| 局域网 | <http://192.168.31.160:8787> |
| 局域网（备用网卡） | <http://192.168.31.194:8787> |
| Tailscale | <http://100.66.1.2:8787> |

手机、iPad、另一台电脑只要和这台 Mac 在同一个 Wi-Fi，或者登录同一个 Tailscale 网络，直接打开上面的地址即可。IP 变了也没关系，服务会在「设置 → 访问地址」里自动列出最新地址。

## 怎么用

1. 首页点「继续筛选」，进入第 1 轮，共 570 个词。
2. 看到单词后凭第一印象判断：
   - **认识**：`1` / `←` / 点左侧的「认识」，下一轮不再出现。
   - **不认识**：`2` / `→` / 点右侧的「不认识」，进入下一轮。
   - **看释义**：`Space`，中文、英文释义和例句会展开；看完再决定。
3. 一轮结束后，页面会显示「从 570 个词里筛出 37 个」。
4. 点「复习这 37 个」进入生词页，逐张看释义和例句；看完了再点「开始第 2 轮」。
5. 第 2 轮只会出现这 37 个词，继续筛。重复到 0 个生词，或者你满意为止。
6. 想重新从 570 个词开始，随时在首页或设置里点「重新开始筛选」。词库、轮次记录和收藏都会保留。

没有每日目标、没有打卡、没有间隔重复的到期队列。唯一的节奏就是你自己按「认识 / 不认识」的速度。

## 功能

- **多轮筛选**：每轮的队列 = 上一轮标记为「不认识」的词，层层收窄。
- **快速键盘操作**：`1` / `←` 认识，`2` / `→` 不认识，`Space` 看释义，`A` 朗读，`Backspace` 撤销上一个判断，`Esc` 退出。
- **生词页**：把当前轮筛出的词集中展示，包含完整释义、例句、词形、词族和搭配，适合针对性看一遍。
- **筛选漏斗**：首页和统计页展示每一轮的「多少词 → 多少生词」。
- **轮次记录**：每一轮的筛选数、认识数、生词数、用时。
- **跨设备续筛**：服务端记录当前轮次、队列、已经过到哪、每个词的认识/不认识状态。
- **词库**：570 词全文搜索，按「待筛 / 生词 / 认识 / 收藏」筛选，查看任意词详情。
- **收藏**：标记想反复看的词。
- **导出 / 备份**：设置页导出 JSON，服务端每日自动备份。
- **响应式 / 深色模式 / PWA 图标**：手机底部导航，桌面顶部导航。

## 进度与数据

- 当前进度：`data/progress.json`
- 每日自动备份：`data/backups/progress-YYYY-MM-DD.json`（当天第一次写入时生成）
- 导出：设置页「导出筛选进度」，或访问 `/api/export`
- 旧版（按天/间隔重复）的进度会自动迁移：之前标记为「认识 / 简单」的词会直接进入已筛状态，不会让你重头再来。

## 启动与停止

无需 `npm install`，项目只用 Node.js 内置模块。

手动前台启动（调试用）：

```bash
cd /Users/aaron/Projects/AWL-web
npm start
```

后台常驻（推荐）使用 macOS LaunchAgent，登录时自动启动，退出后自动拉起：

```bash
./scripts/install-launchagent.sh
```

> 已经安装 LaunchAgent 时，不要再运行 `npm start`，否则 8787 端口会冲突。需要手动调试时先执行 `./scripts/uninstall-launchagent.sh`。

查看状态 / 日志：

```bash
launchctl print gui/$(id -u)/com.aaron.awl570 | head -30
tail -f data/launchd.out.log
tail -f data/launchd.err.log
```

停止并移除自启动：

```bash
./scripts/uninstall-launchagent.sh
```

端口和其他环境变量可以覆盖：

```bash
PORT=9000 HOST=0.0.0.0 APP_TZ=Asia/Shanghai npm start
```

## 词库与来源

- **词表**：[Academic Word List](https://www.wgtn.ac.nz/lals/resources/academicwordlist)，Averil Coxhead（2000），570 个词族，10 个 sublist。
- **中文释义**：参考 [nolanzhao/learn-english](https://github.com/nolanzhao/learn-english) 的 AWL 中文词表（CC BY 4.0）并做学习向整理。
- **英文释义、音标、例句与例句翻译**：通过 [有道词典公开查询接口](https://dict.youdao.com/) 整理（WordNet / Collins / Oxford 内容），仅供个人学习使用，不再分发。
- 如需重新生成词库：`npm run data`（需要联网，约 3 分钟；日常使用不需要）。

## 技术结构

```text
server/index.js      零依赖 Node HTTP 服务、API、静态文件、SPA fallback
server/store.js      筛选轮次、队列、进度持久化、统计、v1 迁移
public/              原生 HTML / CSS / JS（无打包步骤）
data/seed.json       570 个官方 headword + 分表 + 中文释义种子
data/words.json      最终学习数据
data/progress.json   运行时进度（自动生成）
scripts/             数据抓取、规范化、LaunchAgent 安装
```

API 摘要：

```text
GET  /api/bootstrap          词库 + 进度 + 统计 + 当前待筛词 + 网络地址
GET  /api/next               当前待筛词与统计
POST /api/sieve/decide       { wordId, known, revealed? }
POST /api/sieve/undo         撤销上一个判断
POST /api/sieve/next-round   用当前轮生词创建下一轮
POST /api/sieve/restart      从 570 个词重新开始（保留历史/收藏）
POST /api/favorite           { wordId, favorite }
POST /api/settings           { autoSpeak?, revealByDefault?, shuffleRounds? }
POST /api/reset              { scope: "all" | "progress" | "word" }
GET  /api/export             导出进度 JSON
GET  /api/health             健康检查
```

## 访问不了时

1. 确认服务在跑：`launchctl print gui/$(id -u)/com.aaron.awl570 | grep state`，或访问 <http://localhost:8787/api/health>。
2. 局域网设备必须和 Mac 在同一个子网；公司/学校 Wi-Fi 可能开启了客户端隔离，此时用 Tailscale 更稳。
3. Tailscale 设备需要登录同一个 tailnet，并确认 Mac 上的 Tailscale 处于连接状态。
4. Mac 睡眠时服务不可达。可以在「系统设置 → 能源」中开启「防止自动睡眠」，或让 Mac 保持通电和唤醒。
5. 如果启用了 macOS 防火墙，首次运行 Node 时请在「系统设置 → 网络 → 防火墙」中允许连接。
6. 查看错误日志：`tail -n 80 data/launchd.err.log`。

## 安全说明

服务没有账号系统，默认监听 `0.0.0.0:8787`，只适合在可信的局域网 / Tailscale 网络中使用。不要把它直接暴露到公网；如果需要在公网访问，请在前面加一层反向代理和认证。
