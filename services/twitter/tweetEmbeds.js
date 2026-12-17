const { EmbedBuilder } = require('@fluxerjs/core');

function createTweetEmbeds(tweet, url, images = []) {
	const { author } = tweet;
	const color = tweet.color ?? 0x0099FF;
	const main = new EmbedBuilder().setColor(color).setURL(url).setAuthor({
		name: `@${author.screen_name} (${author.name})`,
		iconURL: author.avatar_url || undefined,
		url: `https://x.com/${author.screen_name}`,
	});

	if (tweet.created_timestamp) main.setTimestamp(tweet.created_timestamp * 1000);
	if (tweet.text?.trim()) main.setDescription(tweet.text.slice(0, 4000));

	const stats = [
		['❤️', tweet.likes], ['🔁', tweet.retweets], ['💬', tweet.replies], ['👀', tweet.views],
	].filter(([, count]) => count != null)
		.map(([emoji, count]) => `${emoji} ${count.toLocaleString()}`).join('　');
	if (stats && main.data.description) main.addFields({ name: '\u200b', value: stats });
	else if (stats) main.setDescription(stats);

	if (images.length === 0) return [main];
	return images.map((image, index) => (index === 0 ? main : new EmbedBuilder().setColor(color).setURL(url)).setImage(image));
}

function createTranslatedTweetEmbed(tweet, url, quote) {
	const [embed] = createTweetEmbeds(tweet, url);
	if (quote?.url) {
		embed.addFields({ name: '\u200b', value: `>> 引用 [${quote.author?.name || quote.author?.screen_name || '查看原推文'}](${quote.url})` });
	}
	if (quote?.text) {
		const { author, description, fields } = embed.data;
		const used = author.name.length + (description?.length ?? 0)
			+ (fields?.reduce((length, field) => length + field.name.length + field.value.length, 0) ?? 0);
		// Reserve room for the bot footer and the quote field markers.
		const limit = Math.min(4000, Math.max(0, 5700 - used - 16));
		const quoted = quote.text.replace(/\n/g, '\n>> ');
		const text = quoted.length > limit && limit > 3 ? `${quoted.slice(0, limit - 3)}...` : quoted.slice(0, limit);
		for (let offset = 0; offset < text.length; offset += 1021) {
			embed.addFields({ name: '\u200b', value: `>> ${text.slice(offset, offset + 1021)}` });
		}
	}
	return embed;
}

module.exports = { createTweetEmbeds, createTranslatedTweetEmbed };
