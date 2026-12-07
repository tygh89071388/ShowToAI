<p align="center">
  <img src="./assets/showtoai.png" width="160" height="160" alt="ShowToAI logo">
</p>

<h1 align="center">ShowToAI</h1>

<p align="center">
  <strong>別再跟 AI 喊「再往左移一點」——直接在網頁上拖好，一鍵匯出精準指令給 AI 改程式。</strong><br>
  Drag, tweak, and edit any live webpage visually, then export exact changes as an AI-ready prompt, CSS diff, JSON, or Markdown.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-blue.svg" alt="License: Apache 2.0"></a>
  <a href="https://github.com/GoogleChromeLabs/ProjectVisBug"><img src="https://img.shields.io/badge/based%20on-ProjectVisBug-6e5494.svg" alt="Based on ProjectVisBug"></a>
</p>

<p align="center">
  <img src="docs/demo/export-dialog-zh.png" width="680" alt="ShowToAI 匯出對話框（繁體中文介面）">
  <br><sub>按 O 開啟匯出視窗，一鍵複製結構化 AI Prompt（繁體中文介面）</sub>
</p>

<p align="center">
  <img src="docs/demo/toolbar-overview.png" width="760" alt="ShowToAI toolbar on a live page">
  <br><sub>在任意網頁直接啟用左側視覺編輯工具列</sub>
</p>

<p align="center">
  <img src="docs/demo/export-dialog.png" width="680" alt="ShowToAI export dialog in English">
  <br><sub>內建繁體中文 / English 雙語即時切換</sub>
</p>

---

## 為什麼做 ShowToAI？ / Why ShowToAI

用 AI 寫網頁時，最花時間的往往不是生出第一版，而是事後微調：「把這個按鈕往左移一點、字再放大一點、間距拉開一點」——打字描述十次，AI 還是常改錯地方。

**ShowToAI** 是一個 Chrome 擴充套件，讓你直接在瀏覽器畫面上拖拉位置、調整字體、顏色、邊距、大小與旋轉角度，**按一下 `O` 就能把所有修改前後的差異（含 CSS selector 與 outerHTML）自動打包成可直接貼給 AI 的 Prompt**，貼給 Claude、ChatGPT、Cursor、Gemini 或任何 AI 工具直接改進原始碼。

> Instead of typing "move that button slightly left" ten times, tweak the live page directly with ShowToAI, press `O`, and copy a structured AI-ready prompt (or CSS diff / JSON / Markdown) straight into Claude, ChatGPT, Cursor, or Gemini.

---

## 核心功能 / Features

- **一鍵匯出 AI Prompt（`O`）**：自動追蹤樣式、文字、位置、尺寸、旋轉、DOM 變動與換圖，過濾工具自身的暫態屬性，打包成可直接貼給 AI 的結構化指令，也支援匯出 CSS diff、JSON、Markdown。
- **按住即時對比修改前後（`` ` ``）**：按住鍵盤左上角反引號鍵（`` ` ``）暫時還原成原始網頁，放開立即回到修改後狀態；不影響復原紀錄（`Ctrl/⌘ + Z`）。
- **完整視覺微調工具**：移動、間距、對齊、字體、色彩、陰影、尺寸裁切（`W`）、旋轉（`R`）、搜尋與無障礙檢查，開在大多數本機或線上網頁都能用。
- **繁體中文 / English 即時切換**：點工具列長條底部的 🌐 地球圖示即時切換介面與匯出 Prompt 語言，自動依瀏覽器語系偵測並跨網站記住偏好。

---

## 安裝方式 / Install（約 1 分鐘）

目前尚未上架 Chrome 線上應用程式商店，直接下載打包檔或由本機建置即可載入使用：

### 方法 A：直接下載打包好的擴充套件（最快）
1. 到本專案的 **[Releases](https://github.com/tygh89071388/ShowToAI/releases)** 頁面下載最新版 `showtoai-v*.zip` 並解壓縮。
2. 在 Chrome（或 Edge / Brave / Arc 等 Chromium 瀏覽器）網址列輸入 `chrome://extensions`。
3. 開啟右上角 **開發人員模式（Developer mode）**。
4. 點左上角 **載入未封裝項目（Load unpacked）**，選擇解壓縮出來的 **`ShowToAI`** 資料夾（確認該資料夾內直接看得到 `manifest.json`）即可完成！

### 方法 B：從原始碼建置（From source）
```bash
git clone https://github.com/tygh89071388/ShowToAI.git
cd ShowToAI
npm install --include=dev
npm run build
```
接著到 `chrome://extensions` 開啟開發人員模式 → 點選「載入未封裝項目」→ 選擇專案內的 `extension/` 資料夾。

---

## 快速上手 / Quick Start

> 📖 需要全部 17 個工具操作、快捷鍵表與常見問題排查，請見 **[完整繁體中文使用手冊（docs/GUIDE.md）](docs/GUIDE.md)**。

1. **先把圖示固定出來**：點瀏覽器網址列右邊的**拼圖圖示 🧩** → 找到 **ShowToAI** 按 **📌 圖釘** 固定；切到任一**一般網頁或 `localhost`**，點一下 **S 圖示**即可開關工具列（或直接按 **`Alt + Shift + D`**／頁面按右鍵選 ShowToAI）。
2. 用左側工具列直接拖移、縮放、改色、改字、旋轉頁面元素。
3. 按住 **`` ` ``（Esc 下方反引號鍵）**可隨時對比修改前後畫面；按 **`Ctrl/⌘ + Z`** 可逐步復原。
4. 改完按 **`O`**（或點工具列「匯出」），點紫色 **「複製 AI Prompt」** 按鈕，貼給你的 AI 助手套用回程式碼。
5. 點工具列長條底部的 **🌐 地球圖示**可隨時切換繁體中文／英文。

### 常用快捷鍵速查
| 按鍵 | 功能 | 按鍵 | 功能 |
| :---: | :--- | :---: | :--- |
| `Alt + Shift + D` | 開啟／關閉 ShowToAI 工具列 | `O` | 開啟匯出視窗（複製 AI Prompt） |
| `` ` ``（按住） | 暫時預覽修改前原畫面 | `Ctrl/⌘ + Z` | 逐步復原上一步修改 |
| `L` / `M` / `P` | 定位拖移 / 外距 / 內距 | `F` / `E` | 字型大小粗細 / 雙擊改文字 |
| `R` / `W` | 旋轉角度 / 寬度與圖片裁切 | `H` / `D` | 調整色相亮度 / 陰影效果 |

👉 完整 17 個工具細節、貼給 AI 技巧與 FAQ（含本機 `file://` 開權限）請見 **[docs/GUIDE.md](docs/GUIDE.md)**。

---

## 已知限制 / Known Limitations

- **SVG 位移**：用定位工具拖移 SVG 元素時修改的是 SVG `transform` 屬性而非 inline CSS，目前匯出尚未記錄此項；一般 HTML 元素不受影響。
- **按住對比範圍**：按住 `` ` `` 預覽原樣支援樣式、文字、圖片、背景圖、刪除與複製還原；DOM 層級搬移（Move 工具移動節點位置）在預覽時維持不動。
- **嚴格安全政策網站**：部分啟用嚴格 Trusted Types 安全政策的網站（例如 YouTube）與 Chrome 內建系統頁（`chrome://`）會阻擋擴充功能注入介面，屬瀏覽器安全限制。

---

## 上游致謝與授權 / Attribution & License

- 本專案採用 **Apache License 2.0** 開源授權，詳見 [LICENSE](LICENSE) 與 [NOTICE](NOTICE)。
- ShowToAI 的底層視覺編輯工具與 DOM 檢視架構，衍生修改自已封存的開源專案 **[GoogleChromeLabs/ProjectVisBug](https://github.com/GoogleChromeLabs/ProjectVisBug)**（原作者 [Adam Argyle](https://argyleink.com)，Apache-2.0 授權）。
- **本專案為獨立衍生專案，與 Google 官方及 VisBug 團隊無任何關聯或背書**；ShowToAI 名稱與標誌均為全新原創。
