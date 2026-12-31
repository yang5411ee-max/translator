# 擴視機教學影片（三支，直式 1080 × 1920，各約一分鐘）

2026年12月31日 第一版：① 幫家人裝好擴視機（給家屬、志工、居服員）② 放大、換顏色 ③ 把字唸出來。
旁白要做到「光用聽的就學得會」，所以按鈕的位置、顏色都講出來；字幕是黑底黃字的大字，跟旁白一字不差。

- `旁白稿.txt`：三支的旁白全文。
- `script_data.py`：旁白、字幕、每一句配哪個畫面。改稿改這裡。
- `demo.py` → `demo.png`：假藥袋。轉成 y4m 當假相機的畫面。
- `cap.js`、`cap2.js`、`cap_ios.js`：用 Playwright 加假相機，截擴視機的真畫面到 `shots/`（先在倉庫根目錄開 `python3 -m http.server 8770`）。有擋 docs.google.com，不會動到使用統計。路徑寫的是當時工作區的位置，換地方要改。
- `make_video.py frames|render`：排畫面、接成無聲影片。
- `finish.py starts.json voice.mp3`：照配音每一句真正的長度重排畫面，再配上聲音。

配音：vidIQ 的 vidiq_voiceover_generate，`scriptLines` 一次送 31 句，聲音 Anna Su（voiceId `9lHjugDhwqoxA5MhX0az`，台灣國語女聲），一次 14 點。回傳每一句的 `startSeconds` 存成 `starts.json`，整段 MP3 存成 `voice.mp3`。

三支影片檔：`magnifier-tutorial-1-install.mp4`、`magnifier-tutorial-2-zoom-colour.mp4`、`magnifier-tutorial-3-read-aloud.mp4`。截圖沒有放進倉庫。
