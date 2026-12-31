# 官網上的「手機擴視機」

這個資料夾是放在新北市輔具資源中心官網上的東西的原始檔，擴視機本身不會用到。

| 放在官網哪裡 | 原始檔 |
| --- | --- |
| 服務介紹 → 手機擴視機 https://atrc.aihsin.ntpc.gov.tw/Service/11 （後台 `/Admin/Service/Edit/11`） | `page-body.html`：整頁內文，樣式都寫在行內，字的大小用 em，會跟著官網的「字級」變。 |
| 內文的兩張圖 | `magnifier_hero.jpg`、`magnifier_how.jpg`（用假藥袋拍的示意畫面） |
| 首頁輪播（後台「輪播管理」Id 56，順序 18，連到 /Service/11） | `banner.html` → `python3 render_banner.py` → `magnifier_banner_20261231.png`（1200 × 400） |

- 2026年12月31日 上線。官網後台的做法（TinyMCE 4、傳圖的方式）寫在專案文件「我想說溝通板」。
- 要改官網的字：到後台改，改完把 `page-body.html` 也改成一樣的。
- 橫幅和內文裡的 QR Code 都是 `https://yang5411ee-max.github.io/translator/magnifier/?openExternalBrowser=1`。
