const { fetchTweetData, buildTranslatedTweetMessage, getTweetMedia } = require('./twitterUtils');
const { createTweetEmbeds } = require('./tweetEmbeds');

const LINK_REGEX = /https?:\/\/[^\s<>()[\]{}"'`]+/gi;
const STATUS_URL = /^https?:\/\/(?:www\.)?(x|twitter|fixupx|fixvx|fxtwitter|vxtwitter)\.com(\/(?:(?:i\/web|\w+)\/)?status(?:es)?\/(\d+)(?:\/([a-z]{2}|\d+))?)(?=[/?#.,!;:]|$)/i;

class TwitterService {
	detectUrls(content) {
		const urls = [];
		for (const link of content.match(LINK_REGEX) ?? []) {
			const url = STATUS_URL.exec(link)?.[0];
			if (url) urls.push(url);
		}
		return urls;
	}

	async processUrl(url) {
		const [, host, path, tweetId, suffix] = url.match(STATUS_URL);
		if (!/^(x|twitter)$/i.test(host) && /^[a-z]{2}$/i.test(suffix)) {
			const translated = await buildTranslatedTweetMessage(tweetId, suffix.toLowerCase());
			return translated
				? { type: 'embeds', text: translated.text, content: translated.embeds }
				: { type: 'fallback', content: url };
		}

		const tweetResult = await fetchTweetData(tweetId);
		if (!tweetResult?.data) {
			const domain = tweetResult?.source === 'vxtwitter' ? 'fixvx.com' : 'fixupx.com';
			return { type: 'fallback', content: `https://${domain}${path}` };
		}

		const { imageUrls, previewLinks } = await getTweetMedia(tweetResult.data, url);
		return {
			type: 'embeds',
			text: previewLinks.join('\n') || undefined,
			content: createTweetEmbeds(tweetResult.data, url, imageUrls),
		};
	}
}

module.exports = TwitterService;