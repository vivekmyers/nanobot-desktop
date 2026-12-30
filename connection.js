'use strict';
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);
function gatewayURL(value) {
  let url;
  try { url = new URL(value.trim()); } catch { throw new Error('Enter a full gateway WebUI URL.'); }
  if (url.username || url.password || !(url.protocol === 'https:' ||
      (url.protocol === 'http:' && LOOPBACK.has(url.hostname)))) {
    throw new Error('Use HTTPS for a remote gateway, or HTTP on localhost. Do not include username/password in the URL.');
  }
  return url;
}
function bundledURL(line) {
  const plain = line.trim();
  if (!/^http:\/\/127\.0\.0\.1:\d+\/#\/\?bootstrapSecret=[A-Za-z0-9%_.~-]+$/.test(plain)) return null;
  try { return gatewayURL(plain); } catch { return null; }
}
function originMatches(raw, origin) {
  try { return !!origin && new URL(raw).origin === origin; } catch { return false; }
}
module.exports = { gatewayURL, bundledURL, originMatches };
