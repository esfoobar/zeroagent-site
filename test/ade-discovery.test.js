import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const home = read('index.html');
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&middot;/g, '·');

function graph() {
	const blocks = [...home.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
	assert.equal(blocks.length, 1, 'one JSON-LD block');
	return JSON.parse(blocks[0][1])['@graph'];
}

test('the homepage graph holds the four entities', () => {
	const types = graph().map((n) => n['@type']);
	for (const t of ['Organization', 'WebSite', 'SoftwareApplication', 'FAQPage']) assert.ok(types.includes(t), t);
	const app = graph().find((n) => n['@type'] === 'SoftwareApplication');
	assert.equal(app.applicationSubCategory, 'Agentic Development Environment (ADE)');
	assert.equal(app.softwareVersion, undefined, 'no hardcoded version');
});

test('every FAQPage answer matches the visible FAQ word for word', () => {
	const faq = graph().find((n) => n['@type'] === 'FAQPage').mainEntity;
	const visible = [...home.matchAll(/<summary>(.*?)<\/summary>\s*<div><p>([\s\S]*?)<\/p><\/div>/g)].map((m) => [
		decode(m[1]),
		decode(m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()),
	]);
	assert.equal(faq.length, visible.length);
	faq.forEach((q, i) => {
		assert.equal(q.name, visible[i][0]);
		assert.equal(q.acceptedAnswer.text, visible[i][1]);
	});
});

test('llms files exist, name the category, carry no price, and are served as text/plain', () => {
	for (const f of ['llms.txt', 'llms-full.txt']) {
		const t = read(f);
		assert.match(t, /^# ZeroAgent/);
		assert.match(t, /Agentic Development Environment \(ADE\)/);
		assert.match(t, /agent-zero\.ai/);
		assert.doesNotMatch(t, /\$\s?\d/);
		assert.doesNotMatch(t, /—/);
	}
	const rule = JSON.parse(read('vercel.json')).headers.find((h) => h.source.includes('llms'));
	assert.equal(rule.headers[0].value, 'text/plain; charset=utf-8');
	assert.doesNotMatch(read('.vercelignore'), /llms/);
});

test('robots.txt allows the search and AI crawlers and never disallows anything', () => {
	const r = read('robots.txt');
	for (const bot of ['Googlebot', 'Bingbot', 'OAI-SearchBot', 'ChatGPT-User', 'GPTBot', 'PerplexityBot', 'ClaudeBot', 'Claude-SearchBot', 'Google-Extended', 'Applebot'])
		assert.match(r, new RegExp(`User-agent: ${bot}\\nAllow: /\\n`));
	assert.doesNotMatch(r, /Disallow/i);
	assert.match(r, /Sitemap: https:\/\/zeroagenthq\.com\/sitemap\.xml/);
});

test('sitemap lists /ade and keeps /stats and /account out', () => {
	const s = read('sitemap.xml');
	assert.match(s, /zeroagenthq\.com\/ade</);
	assert.doesNotMatch(s, /\/stats|\/account/);
});
