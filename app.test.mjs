import assert from 'node:assert/strict';
import { test } from 'node:test';

import { changesOf, errorMessage, FUNCTION_URL, loadNotice, parseHash } from './app.js';

const token = 'A'.repeat(40) + '_-9';

test('reads agree and cancel links', () => {
  assert.deepEqual(parseHash(`#agree=${token}`), { mode: 'agree', token });
  assert.deepEqual(parseHash(`#cancel=${token}`), { mode: 'cancel', token });
});

test('ignores anything else', () => {
  assert.equal(parseHash(''), null);
  assert.equal(parseHash(undefined), null);
  assert.equal(parseHash('#agree=short'), null);
  assert.equal(parseHash(`#delete=${token}`), null);
  assert.equal(parseHash(`#agree=${token}&x=1`), null);
  assert.equal(parseHash(`#agree=${token.slice(0, 42)}<`), null);
});

test('shows the server’s own error message, or a general one', async () => {
  const withMessage = new Response(JSON.stringify({ error: 'This link has expired.' }), { status: 410 });
  assert.equal(await errorMessage(withMessage), 'This link has expired.');
  assert.match(await errorMessage(new Response('oops', { status: 500 })), /Something went wrong/);
});

test('asks for the notice with the link, so a returning parent sees what changed', async () => {
  const calls = [];
  const fetcher = async (url, init) => {
    calls.push([url, init?.method ?? 'GET', init?.body]);
    return new Response(JSON.stringify({ title: 'T', changes: ['New thing'] }), { status: 200 });
  };
  const notice = await loadNotice(token, fetcher);
  assert.deepEqual(changesOf(notice), ['New thing']);
  assert.deepEqual(calls, [[`${FUNCTION_URL}/notice`, 'POST', JSON.stringify({ token })]]);
});

test('falls back to the plain notice, and a first-time parent sees no changes', async () => {
  const fetcher = async (url, init) =>
    init?.method === 'POST' ? new Response('nope', { status: 404 }) : new Response(JSON.stringify({ title: 'T' }), { status: 200 });
  const notice = await loadNotice(token, fetcher);
  assert.equal(notice.title, 'T');
  assert.equal(changesOf(notice), null);
  assert.equal(changesOf({ changes: [] }), null);
});

test('talks only to Next Play’s consent function', () => {
  assert.match(FUNCTION_URL, /^https:\/\/[a-z]+\.supabase\.co\/functions\/v1\/consent$/);
});
