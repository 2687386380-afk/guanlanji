# 观澜集 · Guanlan Pop Lab

> 观水有术，必观其澜。——《孟子·尽心上》

面向全球大学生与年轻创造者的**波普风交互式数字实验室**：反 AI 焦虑、循证思考、独立判断。
不是一个静态博客，也不是新闻搬运站，而是四个真实可玩的工具：认知体检、观点碰撞、专注胶囊、知识卡片工坊。

- 线上域名：`guanlanji.cn`（见根目录 `CNAME`）
- 纯静态：原生 HTML5 + CSS3 + Vanilla ES6 + Canvas/SVG
- 零构建、零 npm、零外部 CDN、零字体请求，可离线打开
- 双主题：日光波普 Sun Pop / 霓虹暗房 Night Pop
- 全局中英双语：界面、题库、议题、计时器、导出海报与 Markdown 全部跟随语言切换
- 数据只留在浏览器 `localStorage`，不上传服务器，不引入追踪脚本

---

## 快速体验 & 反馈交流

- **线上体验**：<https://guanlanji.cn/> —— 顶栏 `?` /「说明与反馈」按钮与页脚同名入口，随时打开说明弹窗（`Esc` 或点遮罩关闭）。
- **本地体验**：在项目根目录执行 `python -m http.server 8080`，然后访问 <http://localhost:8080/>。
- **反馈与需求**：GitHub Issues → <https://github.com/2687386380-afk/guanlanji/issues>
- **邮件探讨**：`2687386380@qq.com`（弹窗内提供一键复制）
- **协作说明**：需求定义与验收由 Zhuoyi Xie 负责；工程实现由多 Agent 协作构建（Built with AI Agents）。纯静态零后端，个人记录仅存本地浏览器。

---

## 一、设计理念

「观澜」不是看热闹的水花，而是看水势与波澜的成因。对应到 AI 时代的学习：

1. **反 AI 焦虑，不反 AI**：工具不是敌人，外包判断才是。
2. **证据优先于情绪**：每个观点都配反方与边界条件，结论必须说明「何时成立、何时失效」。
3. **作品优先于收藏**：用一次 25 分钟的开始、一张能发出去的知识卡，替代无限下滑的焦虑。
4. **独立判断是练出来的**：体检不是给人贴标签，而是把模糊的使用习惯变成可复盘的坐标。

视觉上采用 **Pop Art × Neo-Brutalism**：奶油米白底 + 极淡 Halftone 波点、2.5px 墨线描边、5px 硬阴影、酸性撞色、微倾贴纸、无缝跑马灯。所有交互按钮都有明确的 hover 上浮与 active 下压手感；同时保留键盘 focus 轮廓，并遵循 `prefers-reduced-motion`。

站内没有虚构的奖项、媒体背书或统计数据；议题与处方均为可检验的推理练习，不构成专业建议。

---

## 二、四大创新实验室

### LAB 01 · AI 认知体检仪（Cognitive Calibration Lab）
- 6 道大学生真实情景题（先建模还是先问 AI、论文摘要能否替代精读、新工具刷屏时的反应等）
- 二维坐标：X 轴「独立主导度」、Y 轴「工具杠杆率」；实时绘制 SVG 波普四象限
- 四种原型：稳健舵手 / 工具收藏家 / 外包冲浪者 / 手写原教旨
- 每种原型 3 条具体可执行的「AI 协作处方」
- **Canvas 海报引擎**：一键导出 **1080×1440 PNG**，包含原型、象限图、三维处方、日期、`guanlanji.cn` 印章；支持中英双语版
- **URL Hash 病毒式分享**：「复制分享链接」把四象限得分与原型代号编码进 `#quiz=pilot&x=78&y=82&lang=en`，朋友打开链接即可直接看到对方的波普诊断卡片，并可一键「测测我的」——零后端、零上传

### LAB 02 · 观点碰撞台（Evidence Debate Arena）
- 6 组双语争议议题：学习、编程、科研、审美、注意力、职业规划
- 波普撕裂式对比：钴蓝正方 + 珊瑚朱红反方 + 柠檬黄「观澜校准」
- 每张卡都包含：正方论点与依据、反方反驳与边界反例、成立/失效条件
- 支持分类筛选与关键词搜索
- 「支持正方 / 支持反方 / 视条件而定」投票，比例条实时更新并持久化
- 「写下我的反例」本地笔记，支持一键导出 Markdown

### LAB 03 · 25 分钟反内耗专注胶囊（Anti-Panic Capsule）
- 输入「我现在只做这一件最小的事」，可选 25 / 15 / 5 分钟
- 大号翻页风格倒计时 + 进度条 + 暂停/继续/重置
- 完成后弹出波普成就贴纸，写入「今日完成」列表（`localStorage` 持久化）
- 一键复制打卡文案（日期、任务、时长、时间），用于学习群或日记

### LAB 04 · 波普知识卡片工坊（Pop Zine Card Forge）
- 输入概念、大白话直觉、正例、边界反例
- 4 套波普配色：钴蓝 / 柠檬黄 / 珊瑚红 / 薄荷青
- 实时杂志级预览，一键导出 **1080×1350 PNG** 或复制 Markdown
- 所有渲染在本地完成，不上传任何输入

### Hero 首屏
- 杂志封面式超大标题、放射状波普日光底纹、微倾贴纸徽章、双语无缝跑马灯
- **可点击的波普贴纸徽章**：点击即弹跳并切换波普配色与拟声词（POP! / ZAP! / WOW! / BAM!）
- 可点击「反焦虑波普状态条」：循环切换 5 种今日状态，每次配一条犀利、不鸡汤的提醒
- 顶部支持中 / EN 一键切换（内容淡入换帧）、双主题切换（整屏波普擦除转场）、章节快速跳转
- **全局波普点击音开关**：纯 Web Audio API 合成的极轻清脆机械点击音，**默认关闭**，点击顶栏喇叭图标后启用；零外部音频文件

---

## 三、目录结构

```
guanlanji-pop/
├── index.html            # 语义化结构、OG/Twitter 卡片、内联 SVG Favicon
├── manifest.json         # PWA 安装清单（中英描述、主题色、本地 SVG 图标）
├── sw.js                 # 离线外壳：网络优先、缓存兜底，仅同源 GET
├── assets/
│   ├── icon.svg          # 波普图标（any）
│   └── icon-maskable.svg # 波普图标（maskable，安全区内）
├── css/
│   ├── tokens.css        # 双主题设计变量、8px 栅格、硬阴影
│   └── style.css         # 布局、组件、Halftone、响应式、动效与无障碍
├── js/
│   ├── i18n.js           # 完整中英文字典：UI、体检题库、6 组议题、人格处方
│   ├── poster.js         # Canvas 海报/知识卡导出引擎（1080×1440 / 1080×1350）
│   └── app.js            # 全部交互、localStorage、备份恢复、XSS 防护（零 innerHTML）
├── tests/
│   └── test_site.py      # 标准库自动化测试
├── CNAME                 # guanlanji.cn
└── README.md
```

工程约束：

- 不引用任何外部字体、JS、CSS 或图片；Favicon 为内联 data URI SVG，图标文件为本地 SVG。
- 用户输入全部通过 `textContent` / `value` 写入 DOM，项目内不使用 `innerHTML`。
- 关闭 JavaScript 时页面仍可阅读静态内容；交互工具需要启用 JS。
- 响应式覆盖 375px 手机到 1440px+ 宽屏，导航在窄屏可横向滚动。

---

## 三点五、PWA 离线体验与数据主权

### PWA 与离线外壳
- `manifest.json`：名称 / 短名称 / 中英描述 / `lang` / `display: standalone` / 主题色与背景色（`#FFF8EC`），图标全部为本地 SVG（`any` + `maskable`）。
- `sw.js`：**网络优先、缓存兜底**——在线时永远拿最新文件，离线时回退到缓存；只处理同源 `GET`，不缓存任何第三方资源；仅在 `https` / `localhost` 下注册。
- 内联 SVG Favicon 采用 16×16 像素栅格：柠檬黄底 + 1px 墨线边框 + 钴蓝波浪 + 珊瑚红圆点，浏览器标签页里边缘锐利、一眼可辨。
- 社交分享：`og:type / site_name / locale / title / description / url` 与 `twitter:card / title / description` 齐全，全部指向 `https://guanlanji.cn`，且随语言切换实时更新。

### 跨设备备份与恢复
页脚「数据备份与恢复」卡片提供两个轻量入口：

- **导出备份 JSON**：把观点碰撞台投票与个人笔记、AI 认知体检结果与历史、专注胶囊累计记录、主题与语言偏好，打包成带时间戳的 `guanlanji-backup-YYYYMMDD-HHMMSS.json`。
- **从 JSON 恢复**：先用 `FileReader` 读取，再走 `validateBackup()` 严格校验——`app` / `version` 标记、字段类型、议题 ID 白名单、投票数值为非负整数、笔记长度 ≤ 280、象限得分 0–100、日期与时间格式、数组长度上限全部校验通过后才写入 `localStorage`；任何一项不合格即整份拒绝，**脏数据不会污染本机**。文件大小上限 512KB。

恢复成功后会重新载入全部状态（主题、语言、投票、笔记、体检结果、专注记录）并立即重绘界面。

---

## 四、本地预览

任选其一，在项目根目录执行：

```bash
# Python 3（推荐，零依赖）
python -m http.server 8080

# 或者 Windows 下使用你本机的 Python
C:\msys64\ucrt64\bin\python.exe -m http.server 8080
```

然后访问 <http://localhost:8080/>。直接双击 `index.html` 也可离线使用，但剪贴板 API 在部分浏览器的 `file://` 下可能受限。

### 运行测试

```bash
C:\msys64\ucrt64\bin\python.exe -m unittest discover -s tests -v
```

测试使用 Python 标准库，校验：

1. HTML/CSS/JS 引用路径全部存在，且无外部 CDN / 字体请求；
2. `js/i18n.js` 中英所有 key、数组长度、对象结构 100% 对齐；
3. 关键 DOM ID 与 `app.js` 的 `byId(...)` 绑定一致，且无重复 ID；
4. 启动本地临时 HTTP Server，各静态文件返回 200；
5. `CNAME`、README、无障碍与响应式关键规则存在；
6. URL Hash 分享逻辑存在（编码、解析、校验、零后端）；
7. Web Audio 点击音默认关闭、零音频文件、仅在用户点击后创建 `AudioContext`；
8. CSS 花括号闭合，且每个 `var(--x)` 都能在 tokens 中找到定义；
9. 全部 JS（含内联脚本）无 `innerHTML` / `document.write` / `eval` 等注入面；
10. JS 语法结构检查（词法扫描括号与字符串闭合；本机有 `node` 时额外执行 `node --check`）；
11. `manifest.json` 合法性、本地 SVG 图标存在、`sw.js` 只缓存同源资源；
12. Open Graph / Twitter Card 元标签完整，且绝对链接只指向 `guanlanji.cn`；
13. 备份 / 恢复前端契约：入口 DOM、严格校验分支、写入只走 `save()` / `setRaw()`、中英文案对齐；
14. Night Pop 深色契约：`color-scheme: dark`、关键前景/背景对比度 ≥ 4.5:1、禁用态与滚动条可读；
15. 全部上线文件零外部 CDN / 外链、零 `innerHTML` 等注入面；
16. 375px 手机契约：无超宽固定宽度、导出与操作按钮整行不裁切；
17. 说明与反馈弹窗契约：顶栏 / 页脚入口、原生 `<dialog>`、`Esc` 与遮罩关闭、邮箱一键复制、中英文案对齐；
18. 说明弹窗在 Sun Pop / Night Pop 双主题下的前景 / 背景对比度 ≥ 4.5:1。

---

## 五、部署到 GitHub Pages（guanlanji.cn）

1. 新建一个 GitHub 仓库（例如 `guanlanji-pop`），将本目录全部文件推送到 `main` 分支根目录。
2. 仓库 **Settings → Pages**：
   - Source 选择 **Deploy from a branch**
   - Branch 选择 `main`，目录选择 `/ (root)`
   - 保存后等待 Pages 构建完成。
3. 自定义域名：
   - 根目录 `CNAME` 已写入 `guanlanji.cn`，无需重复创建；
   - 在域名服务商添加 GitHub Pages 的 A 记录（apex 域名）：
     - `185.199.108.153`
     - `185.199.109.153`
     - `185.199.110.153`
     - `185.199.111.153`
   - 如需 `www`，添加一条 CNAME 指向 `<你的用户名>.github.io`。
4. 回到 **Settings → Pages**，填写 `guanlanji.cn`，勾选 **Enforce HTTPS**；DNS 生效后即可通过 HTTPS 访问。
5. 若更换仓库或域名，只需修改 `CNAME` 内容并重新推送。

> GitHub Pages 的 A 记录地址可能调整，请以 GitHub 官方文档为准。

---

## 六、无障碍与性能

- 语义化 landmark、skip link、键盘可达、清晰的 `:focus-visible` 轮廓；
- 颜色对比以正文可读为先，暗色主题下自动切换描边与文字色（`--muted` 在 Night Pop 下提亮至 `#C4BCD6`）；
- `prefers-reduced-motion: reduce` 时关闭跑马灯、翻页闪烁、入场与位移动效；
- 无网络请求阻塞：CSS/JS 均为本地小文件，海报导出时才创建 Canvas；
- 所有海报导出使用 2 倍以上像素尺寸，适合社媒分享与打印截图；
- 声音默认静音，只有用户主动开启后才会创建 `AudioContext`，不会自动发声。

---

## 七、内容与隐私

- 投票、笔记、体检结果与历史、专注记录、卡片模板仅保存在本机 `localStorage`；
- 清空浏览器站点数据即可重置全部记录；
- 页脚「导出备份 JSON」可把上述数据一次性带走；「从 JSON 恢复」只接受通过严格校验的同版本备份文件；
- 导出的 PNG / Markdown / JSON 由用户自行保存与分享；
- 站内议题是思维训练材料，不是学术结论或职业建议；引用论文/研究时请回到原始来源核对。

---

**观澜集 · Guanlan Pop Lab** — Watch water, read waves. 少一点收藏，多一点完成。
