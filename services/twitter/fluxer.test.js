const assert = require('node:assert/strict');
const { Readable } = require('node:stream');
const { test } = require('node:test');
const axios = require('axios');
const { Client, ClientUser, Events, Message } = require('@fluxerjs/core');

const post = 'https://x.com/artist/status/123';
const photo = number => ({ type: 'photo', url: `https://pbs.twimg.com/media/${number}.jpg` });
const video = { type: 'video', url: 'https://video.twimg.com/ext_tw_video/123/pu/vid/clip.mp4' };
const gif = { type: 'gif', url: 'https://video.twimg.com/tweet_video/loop.mp4' };
const tweet = {
	id: '123',
	url: post,
	author: { name: 'Artist', screen_name: 'artist', avatar_url: photo('avatar').url },
	text: 'Original text',
	created_timestamp: 1760000000,
	likes: 0,
};
const bot = { id: '40', username: 'Mizuki', discriminator: '0001', bot: true };
const user = { id: '30', username: 'Reader', discriminator: '0001' };
const fx = data => Response.json({ code: 200, tweet: data });
const notFound = () => new Response(null, { status: 404 });

test('Fluxer tweet preview repair', async t => {
	let client;
	t.mock.method(console, 'warn', () => undefined);
	t.mock.method(console, 'error', () => undefined);
	t.mock.method(Client.prototype, 'login', async function() {
		client = this;
		client.user = new ClientUser(client, bot);
	});
	const previousToken = process.env.FLUXER_BOT_TOKEN;
	process.env.FLUXER_BOT_TOKEN = 'offline-test';
	require('../../index');
	if (previousToken === undefined) delete process.env.FLUXER_BOT_TOKEN;
	else process.env.FLUXER_BOT_TOKEN = previousToken;

	async function dispatch(context, content, fields = {}, sendFailure = false) {
		const operations = [];
		const source = { id: '10', channel_id: '20', guild_id: '50', author: user, content, ...fields };
		context.mock.method(client.rest, 'post', async (route, { body }) => {
			if (sendFailure) throw new Error('Missing permissions');
			operations.push([route, body]);
			return { ...source, ...body, id: '11', author: bot };
		});
		context.mock.method(client.rest, 'patch', async (route, { body }) => {
			operations.push([route, body]);
			return { ...source, ...body };
		});
		await client.listeners(Events.MessageCreate)[0](new Message(client, source));
		return operations;
	}

	await t.test('ordinary and mirror posts preserve all images; unrelated hosts are ignored', async context => {
		const photos = Array.from({ length: 11 }, (_, i) => photo(i));
		const provider = context.mock.method(globalThis, 'fetch', async () => fx({ ...tweet, media: { photos } }));
		const operations = await dispatch(context, `[post](https://fixvx.com/i/web/status/123?ref=x) ${post} ${post}`);
		assert.equal(provider.mock.callCount(), 2);
		assert.deepEqual(operations.slice(0, -1).map(([, body]) => body.embeds.length), [10, 1, 10, 1]);
		assert.deepEqual(operations.slice(0, 2).flatMap(([, body]) => body.embeds.map(embed => embed.image.url)), photos.map(value => value.url));
		assert.equal(operations[0][1].embeds[0].author.icon_url, tweet.author.avatar_url);
		assert.equal(operations[0][1].embeds[0].footer.text, bot.username);
		assert.deepEqual(operations.at(-1), ['/channels/20/messages/10', { flags: 4 }]);
		assert.deepEqual(await dispatch(context, 'https://x.com.evil.example/artist/status/123 https://pixiv.net/artworks/123'), []);
	});

	await t.test('translation preserves the quoted text, both photos and a separate video link', async context => {
		const quote = { ...tweet, id: '456', url: 'https://x.com/artist/status/456', media: { photos: [photo('quote')] } };
		const translated = { ...tweet, translation: { text: '主貼文' }, quote, media: { photos: [photo('main')], videos: [video] } };
		context.mock.method(globalThis, 'fetch', async url => url.endsWith('/123/tw') ? fx(translated) : fx({ translation: { text: '引用貼文' } }));
		const operations = await dispatch(context, 'https://fixupx.com/artist/status/123/TW https://example.org/');
		assert.equal(operations[0][1].content, `[Preview](${video.url})`);
		assert.equal(operations[0][1].embeds, undefined);
		const embeds = operations[1][1].embeds;
		assert.equal(embeds[0].description, '主貼文');
		assert.ok(embeds[0].fields.some(field => field.value.includes(quote.url)));
		assert.ok(embeds[0].fields.some(field => field.value.includes('引用貼文')));
		assert.deepEqual(embeds.map(embed => embed.image.url), [photo('main').url, photo('quote').url]);
		assert.equal(operations.length, 2);
	});

	await t.test('a GIF checks the all-media index and falls back to an indexed FixVX preview', async context => {
		const cover = photo('cover');
		context.mock.method(globalThis, 'fetch', async () => fx({ ...tweet, media: { photos: [cover], videos: [gif], all: [cover, gif] } }));
		const animatedUrl = 'https://d.fixupx.com/artist/status/123/video/2';
		const fixedUrl = 'https://fixvx.com/artist/status/123/2';
		let animated = true;
		const probe = context.mock.method(axios, 'get', async url => {
			if (url === animatedUrl && animated) {
				return { headers: { 'content-type': 'image/gif' }, data: Readable.from([Buffer.from('GIF89a')]) };
			}
			throw new Error('No animated image');
		});
		const repaired = await dispatch(context, post, { flags: 4 });
		assert.deepEqual(repaired[0][1].embeds.map(embed => embed.image.url), [cover.url, animatedUrl]);
		assert.equal(repaired.length, 1);
		animated = false;
		const fallback = await dispatch(context, post);
		assert.deepEqual(probe.mock.calls.map(call => call.arguments[0]), [animatedUrl, animatedUrl, fixedUrl]);
		assert.equal(fallback[0][1].content, fixedUrl);
		assert.equal(fallback[1][1].embeds[0].image.url, cover.url);
	});

	await t.test('FixVX data and links survive FixupX failures', async context => {
		const provider = context.mock.method(globalThis, 'fetch', async url => url === 'https://api.vxtwitter.com/i/status/123'
			? Response.json({ user_name: 'Artist', user_screen_name: 'artist', text: 'FixVX fallback' })
			: notFound());
		const repaired = await dispatch(context, post, { guild_id: undefined });
		assert.equal(repaired[0][1].embeds[0].description, 'FixVX fallback');
		assert.equal(repaired.length, 1);
		provider.mock.mockImplementation(notFound);
		const fallback = await dispatch(context, 'https://fixupx.com/artist/status/123');
		assert.equal(fallback[0][1].content, 'https://fixvx.com/artist/status/123');
		assert.deepEqual(await dispatch(context, 'https://fixvx.com/artist/status/123'), []);
		assert.deepEqual(await dispatch(context, 'https://fixupx.com/artist/status/123/tw'), []);
	});

	await t.test('does not suppress after a send failure or react to other bots', async context => {
		const provider = context.mock.method(globalThis, 'fetch', async () => fx(tweet));
		assert.deepEqual(await dispatch(context, post, {}, true), []);
		assert.deepEqual(await dispatch(context, post, { author: bot }), []);
		assert.equal(provider.mock.callCount(), 1);
	});
});
