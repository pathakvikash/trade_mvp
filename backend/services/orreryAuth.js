// Orrery service auth: HS256 when configured with a shared secret, otherwise ES256 via Orrery's JWKS.
const crypto = require('crypto');

const SKEW_S = 30;
const SSO_MAX_LIFETIME_S = 60;
const JWKS_TTL_MS = 10 * 60 * 1000;
const UNKNOWN_KID_REFRESH_MS = 60 * 1000;
const jwksCache = new Map();
const jwksInflight = new Map();
const unknownKidRefreshAt = new Map();

const settings = () => {
    const secret = process.env.ORRERY_APP_SECRET || '';
    const orreryUrl = (process.env.ORRERY_URL || 'https://dev-chat-beta.vercel.app').replace(/\/+$/, '');
    return {
        secret,
        mode: secret ? 'hs256' : 'jwks',
        iss: process.env.ORRERY_ISSUER || 'orrery',
        orreryUrl,
        jwksUrl: process.env.ORRERY_JWKS_URL || `${orreryUrl}/.well-known/jwks.json`,
        aud: process.env.ORRERY_APP_ID || 'trade',
    };
};
const enabled = () => true;

const part = (s) => { try { return JSON.parse(Buffer.from(s, 'base64url').toString('utf8')); } catch { return null; } };

function checkClaims(c, { aud }, expectedIss, purpose, nowMs) {
    if (!c || typeof c !== 'object') throw new Error('malformed');
    const now = Math.floor(nowMs / 1000);
    if (c.iss !== expectedIss) throw new Error('iss');
    if (!(Array.isArray(c.aud) ? c.aud.includes(aud) : c.aud === aud)) throw new Error('aud');
    if (typeof c.sub !== 'string' || !c.sub) throw new Error('sub');
    if (!Number.isFinite(c.exp) || c.exp + SKEW_S < now) throw new Error('expired');
    if (!Number.isFinite(c.iat) || c.iat - SKEW_S > now) throw new Error('iat');
    if (c.purpose !== purpose) throw new Error('purpose');
    if (purpose === 'sso' && (!c.jti || c.exp - c.iat > SSO_MAX_LIFETIME_S)) throw new Error('sso claims');
    return c;
}

// Synchronous by design for the legacy HS256 path; JWKS mode returns a promise.
function verifyJwt(token, { purpose, nowMs = Date.now() } = {}) {
    const config = settings();
    if (!config.secret) return verifyJwksJwt(token, config, purpose, nowMs);
    const parts = typeof token === 'string' ? token.split('.') : [];
    if (parts.length !== 3) throw new Error('malformed');
    const header = part(parts[0]);
    if (!header || header.alg !== 'HS256') throw new Error('alg'); // also rejects "none" and every other alg
    const want = crypto.createHmac('sha256', config.secret).update(`${parts[0]}.${parts[1]}`).digest();
    const got = Buffer.from(parts[2], 'base64url');
    if (got.length !== want.length || !crypto.timingSafeEqual(got, want)) throw new Error('signature');
    return checkClaims(part(parts[1]), config, config.iss, purpose, nowMs);
}

async function fetchJwks(url) {
    if (jwksInflight.has(url)) return jwksInflight.get(url);
    const request = (async () => {
        const response = await fetch(url, { headers: { accept: 'application/json' } });
        if (!response.ok) throw new Error('jwks response');
        const document = await response.json();
        if (!document || !Array.isArray(document.keys)) throw new Error('jwks format');
        jwksCache.set(url, { keys: document.keys, fetchedAt: Date.now() });
        return document.keys;
    })();
    jwksInflight.set(url, request);
    try {
        return await request;
    } finally {
        if (jwksInflight.get(url) === request) jwksInflight.delete(url);
    }
}

async function keysFor(url) {
    const cached = jwksCache.get(url);
    if (cached && Date.now() - cached.fetchedAt < JWKS_TTL_MS) return cached.keys;
    return fetchJwks(url);
}

async function refreshUnknownKid(url) {
    if (jwksInflight.has(url)) return jwksInflight.get(url);
    const lastRefresh = unknownKidRefreshAt.get(url);
    if (lastRefresh !== undefined && Date.now() - lastRefresh < UNKNOWN_KID_REFRESH_MS) throw new Error('unknown kid');
    unknownKidRefreshAt.set(url, Date.now());
    return fetchJwks(url);
}

async function verifyJwksJwt(token, config, purpose, nowMs) {
    const parts = typeof token === 'string' ? token.split('.') : [];
    if (parts.length !== 3) throw new Error('malformed');
    const header = part(parts[0]);
    if (!header || header.alg !== 'ES256') throw new Error('alg');
    if (typeof header.kid !== 'string' || !header.kid) throw new Error('kid');

    let keys = await keysFor(config.jwksUrl);
    let matches = keys.filter((key) => key && key.kid === header.kid);
    if (!matches.length) {
        keys = await refreshUnknownKid(config.jwksUrl);
        matches = keys.filter((key) => key && key.kid === header.kid);
    }
    if (matches.length !== 1) throw new Error('unknown kid');

    const jwk = matches[0];
    if (jwk.kty !== 'EC' || jwk.crv !== 'P-256' || typeof jwk.x !== 'string' || typeof jwk.y !== 'string' || Object.prototype.hasOwnProperty.call(jwk, 'd')) {
        throw new Error('key');
    }
    if ((jwk.alg && jwk.alg !== 'ES256') || (jwk.use && jwk.use !== 'sig')) throw new Error('key');

    let publicKey;
    try { publicKey = crypto.createPublicKey({ key: jwk, format: 'jwk' }); } catch { throw new Error('key'); }
    const signature = Buffer.from(parts[2], 'base64url');
    if (signature.length !== 64 || !crypto.verify('sha256', Buffer.from(`${parts[0]}.${parts[1]}`), { key: publicKey, dsaEncoding: 'ieee-p1363' }, signature)) {
        throw new Error('signature');
    }

    let expectedIss;
    try { expectedIss = new URL(config.orreryUrl).origin; } catch { throw new Error('iss config'); }
    return checkClaims(part(parts[1]), config, expectedIss, purpose, nowMs);
}

// Single-use jti set (in memory, single instance; a restart forgets it, which the 60 s lifetime bounds).
const seen = new Map(); // jti -> expiry ms
const MAX_SEEN = 10000;
function consumeJti(jti, expMs, nowMs = Date.now()) {
    for (const [k, e] of seen) if (e < nowMs) seen.delete(k); else break; // insertion order ~ expiry order for 60 s tokens
    if (seen.has(jti)) return false;
    if (seen.size >= MAX_SEEN) seen.delete(seen.keys().next().value);
    seen.set(jti, expMs + SKEW_S * 1000);
    return true;
}

function reset() {
    seen.clear();
    jwksCache.clear();
    jwksInflight.clear();
    unknownKidRefreshAt.clear();
}

module.exports = { enabled, settings, verifyJwt, consumeJti, _test: { reset } };
