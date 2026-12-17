[繁體中文](README.zh-TW.md) · [Changelog](CHANGELOG.md)

# Akiyama Mizuki Fluxer Bot

The first Fluxer release (v1.0.0) repairs X/Twitter post previews with FixupX and FixVX. It runs on Fluxer.js.

## Setup

1. Install Node.js 22.19.0 or newer and run `npm ci`.
2. Create a bot in the Fluxer developer portal and add its token to a `.env` file in the project root:

   ```env
   FLUXER_BOT_TOKEN=your_fluxer_bot_token
   ```

3. Add the bot to your Fluxer community. Give it **View Channel**, **Send Messages**, and **Embed Links** in the channels it should monitor. **Manage Messages** is optional and lets the bot hide original previews after posting replacements.
4. Run `npm start`.

On Windows, if startup fails at `createZstdDecompress`, upgrade Node.js (not npm), reopen your terminal, and check `node -v`.

## Usage

Post an `x.com`, `twitter.com`, `fixupx.com`, or `fixvx.com` status link. No command is needed.

- The bot posts the text and images as embeds. Video preview links are posted separately.
- If FixupX cannot provide an animated GIF preview, the bot falls back to FixVX.
- Mirror links with a language suffix such as `/status/123/tw` can show translated text and the quoted post.
- If the message also contains an unrelated URL, the bot leaves its original previews intact.

## License

This project is for learning and personal use only. See [LICENSE](LICENSE).
