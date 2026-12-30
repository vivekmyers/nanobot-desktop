'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { gatewayURL, bundledURL, originMatches } = require('../connection');
test('accepts HTTPS gateways and HTTP loopback, retaining login fragments', () => {
  assert.equal(gatewayURL(' https://example.com/gateway/#/?bootstrapSecret=test ').hash, '#/?bootstrapSecret=test');
  for (const url of ['http://localhost:8765', 'http://[::1]:8765', 'http://127.0.0.1:8765']) assert.doesNotThrow(() => gatewayURL(url));
});
test('rejects remote plaintext, embedded credentials and non-web protocols', () => {
  for (const url of ['http://localhost.example.com', 'https://user:pass@example.com', 'file:///tmp/launcher.html', 'javascript:alert(1)']) {
    assert.throws(() => gatewayURL(url));
  }
});
test('reads only the expected authenticated loopback login line from the bundled CLI', () => {
  assert.equal(bundledURL('http://127.0.0.1:54321/#/?bootstrapSecret=sample_e%2B').port, '54321');
  assert.equal(bundledURL('https://example.com/#/?bootstrapSecret=sample_e'), null);
  assert.equal(bundledURL('http://127.0.0.1:54321/'), null);
});
test('navigation stays on the exact origin', () => {
  assert.ok(originMatches('https://example.com/path', 'https://example.com'));
  assert.equal(originMatches('https://example.com.attacker.invalid/', 'https://example.com'), false);
  assert.equal(originMatches('https://example.com:8443/', 'https://example.com'), false);
});
