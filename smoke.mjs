import assert from 'node:assert/strict';
import { test } from 'node:test';

const base = 'http://127.0.0.1:' + (process.env.READER_PORT || '3000') + '/';
const get = (path, options) => fetch(base + path, {signal:AbortSignal.timeout(60000), ...options});

test('Ready on loopback', async () => {
  assert.equal(await (await get('health')).text(), 'OK');
  assert.match(await (await get('')).text(), /Page URL/);
});
test('Reject invalid protocols and cross-site reads', async () => {
  assert.equal((await get('file:///invalid')).status,400);
  assert.equal((await get('https://example.com/', {headers:{Origin:'https://example.org'}})).status,403);
});
test('Markdown with source URL and query string', async () => {
  const url = 'https://example.com/?a=1&b=2';
  const response = await get(url);
  const text = await response.text();
  assert.equal(response.status,200,text.slice(0,150));
  assert.ok(text.includes('URL Source: '+url));
  assert.match(text,/Markdown Content:/);
});
test('Browser rendering with a selector via JSON POST', async () => {
  const response = await get('', {
    method:'POST',
    body:JSON.stringify({url:'https://example.com/'}),
    headers:{Accept:'application/json','Content-Type':'application/json','X-Engine':'browser','X-Target-Selector':'a'},
  });
  const json = await response.json();
  assert.equal(response.status,200,json.message);
  assert.match(json.data.content,/Learn more/i);
  assert.doesNotMatch(json.data.content,/documentation examples/);
});
test('Public PDF', async () => {
  const response = await get('https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf');
  assert.match(await response.text(),/Dummy PDF file/);
});
