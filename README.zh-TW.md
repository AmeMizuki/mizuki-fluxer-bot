[English](README.md) · [更新日誌](CHANGELOG.zh-TW.md)

# 曉山瑞希 Fluxer Bot

Fluxer 首版（v1.0.0）使用 Fluxer.js 執行，透過 FixupX 與 FixVX 修復 X／Twitter 貼文預覽。

## 安裝與設定

1. 安裝 Node.js 22.19.0 以上版本，執行 `npm ci`。
2. 在 Fluxer 開發者入口建立機器人，將權杖填入專案根目錄的 `.env`：

   ```env
   FLUXER_BOT_TOKEN=你的_Fluxer_Bot_權杖
   ```

3. 將機器人加入 Fluxer 社群，並在要監聽的頻道授予「查看頻道」、「傳送訊息」及「嵌入連結」權限。若要讓機器人在送出修復版後隱藏原始預覽，再授予「管理訊息」。
4. 執行 `npm start`。

Windows 若在啟動時出現 `createZstdDecompress` 錯誤，請升級 Node.js（不是 npm），重新開啟終端機，再用 `node -v` 確認版本。

## 使用方式

在頻道貼上 `x.com`、`twitter.com`、`fixupx.com` 或 `fixvx.com` 的貼文連結，不需要輸入指令。

- 貼文內文與圖片會以嵌入訊息送出，影片預覽連結會另外發送。
- FixupX 無法提供動態 GIF 預覽時，機器人會改用 FixVX。
- 鏡像網址帶語言後綴（例如 `/status/123/tw`）時，可顯示翻譯內文與引用貼文。
- 原訊息若同時含有其他網址，機器人會保留原始預覽。

## 授權

此專案僅供學習和個人使用。詳見 [LICENSE](LICENSE)。
