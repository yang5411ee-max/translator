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

## 教學影片（2026年12月31日 放上「瞭輔具」YouTube，公開）
1. 幫家人裝好擴視機 https://www.youtube.com/watch?v=PYxfCfDkARI
2. 把字放大、換顏色 https://www.youtube.com/watch?v=zSIs9cUdwhI
3. 把字唸出來 https://www.youtube.com/watch?v=9RmRZ2V-j98

官網那一頁的「看影片學怎麼用」放的就是這三支（`video-section.html` 是那一段，已經併進 `page-body.html`）。影片怎麼做的見 `video/README.md`。

## 臉書粉絲團（2027年1月1日 發了三則，各配一支教學影片，臉書當成 Reels）
1. https://www.facebook.com/reel/29802193092776132
2. https://www.facebook.com/reel/30253905330881967
3. https://www.facebook.com/reel/1729805375212974

粉絲團「新北市輔具資源中心」已經連到 vidIQ，之後可以直接從那裡發文。
