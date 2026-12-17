async function main() {
	const [major, minor] = process.versions.node.split('.').map(Number);
	if (major < 22 || (major === 22 && minor < 19)) {
		throw new Error(`Node.js 22.19.0 or newer is required (found ${process.version}). Upgrade Node.js, reopen your terminal, then run npm start.`);
	}

	const { FLUXER_BOT_TOKEN } = require('./config');
	if (!FLUXER_BOT_TOKEN) {
		throw new Error('Set FLUXER_BOT_TOKEN in .env or in the environment.');
	}

	const { Client, Events } = require('@fluxerjs/core');
	const TwitterService = require('./services/twitter/twitterService');
	const twitter = new TwitterService();
	const client = new Client();
	client.on(Events.Ready, () => console.log(`Logged in to Fluxer as ${client.user.tag}!`));
	client.on(Events.Error, error => console.error('Fluxer client error:', error));

	client.on(Events.MessageCreate, async message => {
		if (message.author.bot && !message.webhookId) return;

		const urls = twitter.detectUrls(message.content);
		if (urls.length === 0) return;

		let sentAll = true;
		const allowedMentions = { parse: [] };
		for (const url of new Set(urls)) {
			try {
				const result = await twitter.processUrl(url);
				if (result.type === 'fallback') {
					if (result.content === url) sentAll = false;
					else await message.send({ content: result.content, allowedMentions });
					continue;
				}

				// Video and GIF fallback links need their own message to unfurl.
				for (const content of result.text?.split('\n') ?? []) {
					await message.send({ content, allowedMentions });
				}

				if (client.user) {
					result.content[0].setFooter({
						text: client.user.globalName || client.user.username,
						iconURL: client.user.displayAvatarURL({ extension: 'png', size: 128 }),
					});
				}

				for (let i = 0; i < result.content.length; i += 10) {
					await message.send({ embeds: result.content.slice(i, i + 10), allowedMentions });
				}
			}
			catch (error) {
				sentAll = false;
				console.error(`Failed to repair preview for ${url}:`, error);
			}
		}

		// Fluxer's flag persists even if the original preview has not unfurled yet.
		// The flag applies to the entire message, including unrelated links.
		if (!sentAll || !message.guildId || message.flags.has('SuppressEmbeds')
			|| urls.length !== message.content.match(/https?:\/\//gi).length) return;

		try {
			await message.edit({ flags: 'SuppressEmbeds' });
		}
		catch (error) {
			console.error('Failed to suppress original preview:', error);
		}
	});

	await client.login(FLUXER_BOT_TOKEN);
}

main().catch(error => {
	console.error(error.message);
	process.exitCode = 1;
});