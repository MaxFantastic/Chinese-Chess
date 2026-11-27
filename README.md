# 墨韵象棋 · 中国象棋

纯原生静态网页实现的中国风中国象棋对弈与研习应用，零构建依赖，支持直接部署到 **GitHub Pages**（兼容 `https://<用户名>.github.io/<仓库名>/` 子路径与个人主页根路径）。

## 主要功能

- **人机对战**：支持 **入门 / 初级 / 中级 / 高手** 四档难度与 **执红先手 / 执黑后手** 切换；内置开局库、迭代加深 Alpha-Beta 剪枝与置换表搜索，异步分片计算不阻塞界面。
- **双人对战**：本地同屏红黑轮流对弈，支持棋盘翻转与单步悔棋，无需联网。
- **打谱研习**：
  - 内置 4 套名局布局（中炮过河车对屏风马、顺炮直车对横车、仙人指路对卒底炮、飞相局对过宫炮）与 4 套杀法残局（马后炮绝杀、借帅车马绝杀、弃车重炮绝杀、双车错绝杀），每步附带评注。
  - 支持逐步推演、自动演播（三档速度）、自由打谱、**变着试下**（一键返回主谱）、本地 `localStorage` 存谱，以及 **FEN / 中文纵线谱 / ICCS** 导入导出。
- **对局辅助**：完整象棋规则校验（蹩马腿、塞象眼、炮架、飞将禁手、绝杀与困毙判负、60 回合限着与重复局面判定）、悔棋（`Ctrl+Z`）、锦囊提示箭头（`H`）、翻转棋盘（`F`）、实时红黑局势评估条与 Web Audio 木质/铜锣音效。

---

## 部署到 GitHub Pages

本项目已预先配置好 `.nojekyll`、相对路径资源引用、`404.html` 及 GitHub Actions 自动部署工作流 [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml)。

### 1. 创建 GitHub 仓库并推送 `main` 分支

在项目根目录运行以下命令（将 `<你的GitHub用户名>` 与 `<仓库名>` 替换为你的实际信息，例如 `chinese-chess`）：

#### 方式 A：使用 GitHub CLI (`gh`) 一键创建并推送

```powershell
gh auth login
gh repo create chinese-chess --public --source=. --remote=origin --push
```

#### 方式 B：手动在 GitHub 网页新建仓库后推送

1. 前往 GitHub 新建一个空仓库（不要勾选初始化 README / .gitignore）。
2. 在本地仓库目录执行：

```powershell
git remote add origin https://github.com/<你的GitHub用户名>/chinese-chess.git
git push -u origin main
```

### 2. 在仓库开启 GitHub Pages

前往 GitHub 仓库页面 → **Settings** → **Pages**：

- **推荐方式（GitHub Actions 自动构建）**：
  - **Source** 选择 **GitHub Actions**。
  - 每次推送到 `main` 分支时，工作流会自动将站点资源打包发布（不包含 `test.html` 等测试文件）。
- **分支直出方式（Deploy from a branch）**：
  - **Source** 选择 **Deploy from a branch**，分支选 **`main`**，目录选 **`/ (root)`**，保存即可。

部署完成后，即可通过以下地址访问：

- 项目仓库：`https://<你的GitHub用户名>.github.io/<仓库名>/`
- 个人主页仓库（`<你的GitHub用户名>.github.io`）：`https://<你的GitHub用户名>.github.io/`

---

## 本地预览与测试

- 直接双击打开 `index.html` 即可开始对弈，或启动本地静态服务器预览：

```powershell
python -m http.server 8000
```

- 访问 `http://127.0.0.1:8000/test.html` 可运行引擎规则、记谱、内置棋谱与 AI 自动化测试套件。
