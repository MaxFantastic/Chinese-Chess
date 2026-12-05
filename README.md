<div align="center">

<img src="./docs/assets/banner.svg" alt="墨韵象棋 · 中国象棋 Banner" width="100%" />

# 墨韵象棋 · 中国象棋

**零构建依赖的纯原生静态网页中国象棋对弈与打谱研习应用**  
支持四档人机对战 · 本地同屏双人对弈 · 名局/杀法打谱 · PWA 桌面/手机安装

<p>
  <a href="https://maxfantastic.github.io/Chinese-Chess/">
    <img src="https://img.shields.io/badge/立即在线对弈-GitHub%20Pages-c83e2b?style=for-the-badge&logo=githubpages&logoColor=white" alt="在线对弈" />
  </a>
  <img src="https://img.shields.io/badge/Tech-Pure%20HTML%20%2F%20CSS%20%2F%20JS-d99b4e?style=for-the-badge" alt="Zero Dependencies" />
  <img src="https://img.shields.io/badge/Engine-Alpha--Beta%20%2B%20TT-3b2922?style=for-the-badge" alt="Alpha-Beta Engine" />
  <img src="https://img.shields.io/badge/PWA-Offline%20Capable-1e120d?style=for-the-badge" alt="PWA Ready" />
</p>

[在线游玩](https://maxfantastic.github.io/Chinese-Chess/) · [核心功能](#-核心玩法与功能) · [内置名局与残局](#-内置棋谱与打谱研习) · [快捷键](#-快捷键速查) · [本地与自部署](#-本地预览与-github-pages-部署)

</div>

---

## 🏮 在线对弈

> **直接访问已部署的 GitHub Pages 在线对弈**：**[https://maxfantastic.github.io/Chinese-Chess/](https://maxfantastic.github.io/Chinese-Chess/)**  
> 兼容桌面端浏览器与手机端访问，支持 `manifest.webmanifest` 添加到主屏幕作为独立 Web 应用打开。

---

## ✨ 核心玩法与功能

| 模式 / 模块 | 功能详解 |
| :--- | :--- |
| **🤖 四档人机对战** | 支持 **入门 / 初级 / 中级 / 高手** 四档 AI 难度，支持 **执红先手 / 执黑后手** 自由切换；引擎内置开局库、迭代加深 Alpha-Beta 剪枝与置换表搜索，采用异步分片计算保证界面流畅不卡顿。 |
| **👥 本地双人对战** | 同屏红黑轮流对弈，无需联网，随时翻转棋盘视角与单步悔棋。 |
| **📜 打谱研习与变着试下** | 支持逐步推演、三档自动演播、自由打谱与 **变着试下（一键返回主谱）**；内置本地 `localStorage` 存谱，并支持 **FEN / 中文纵线谱 / ICCS** 格式双向导入导出。 |
| **⚖️ 完整规则与对局辅助** | 完整判定蹩马腿、塞象眼、炮架、飞将禁手、绝杀与困毙判负、60 回合限着与重复局面判定；配备实时红黑局势评估条、锦囊提示箭头与 Web Audio 合成木质落子/铜锣音效。 |

---

## 📖 内置棋谱与打谱研习

内置 8 套精选棋谱，每步均附带文字评注：

- **四套名局布局**：中炮过河车对屏风马 · 顺炮直车对横车 · 仙人指路对卒底炮 · 飞相局对过宫炮
- **四套杀法残局**：马后炮绝杀 · 借帅车马绝杀 · 弃车重炮绝杀 · 双车错绝杀

---

## ⌨️ 快捷键速查

| 快捷键 | 功能 |
| :---: | :--- |
| `Ctrl + Z` | 悔棋（撤销最近着法） |
| `H` | 锦囊提示箭头（显示推荐着法） |
| `F` | 翻转棋盘（红黑视角切换） |

---

## 🚀 本地预览与 GitHub Pages 部署

### 本地预览
纯静态零依赖，双击根目录 `index.html` 即可开始对弈；或使用任意本地 HTTP 服务器预览：

```powershell
python -m http.server 8000
```

然后访问 `http://127.0.0.1:8000/`。

<details>
<summary>点击展开：项目文件结构与自托管部署至 GitHub Pages 说明</summary>

### 文件结构

```text
Chinese-Chess/
├── index.html             # 应用主界面
├── 404.html               # GitHub Pages 路由回退页
├── favicon.svg            # 矢量图标
├── manifest.webmanifest   # PWA 主屏幕清单（theme_color: #1e120d）
├── css/
│   └── style.css          # 中国风棋盘与界面样式
└── js/
    ├── constants.js       # 棋子、坐标与规则常量
    ├── engine.js          # 棋局规则、着法生成与胜负判定
    ├── notation.js        # FEN / 中文纵线谱 / ICCS 解析与编码
    ├── manuals.js         # 8 套内置名局与杀法残局棋谱
    ├── ai.js              # 开局库、迭代加深 Alpha-Beta 与置换表 AI
    ├── board-ui.js        # 棋盘绘制、拖拽/点击与提示箭头
    ├── sound.js           # Web Audio 木质/铜锣音效合成
    └── app.js             # 页面状态控制、打谱模式与本地存谱
```

### 部署到你自己的 GitHub Pages

1. 将仓库推送至你的 GitHub（确保 `index.html` 与 `404.html` 位于根目录）。
2. 前往仓库 **Settings → Pages → Build and deployment**。
3. 将 **Source** 设为 **Deploy from a branch**，分支选 **`main`**、目录选 **`/ (root)`** 并保存，稍候即可通过 `https://<你的用户名>.github.io/<仓库名>/` 访问。

</details>
