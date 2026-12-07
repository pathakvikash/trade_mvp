// Per-source content policy for the news feed, from context/news-terms.md (desk read of publisher terms, not legal advice).
// enabled: kill switch for takedown requests (or NEWS_DISABLED_SOURCES=Name,Name, matched case-insensitively, read on every call).
// snippet: false, or max chars of feed text we may show. image: whether the feed's image URL may be returned.
// Applied on the server so a disabled field never leaves the API; the UI hiding it is not the control.
const POLICY = {
    Cointelegraph: { enabled: true, snippet: 100, image: false },
    CoinDesk: { enabled: true, snippet: 100, image: false },
    Decrypt: { enabled: true, snippet: 100, image: false },
    // Mint / Economic Times terms were unreadable (low confidence): most restrictive until a person reads them.
    Mint: { enabled: true, snippet: false, image: false },
    'Economic Times': { enabled: true, snippet: false, image: false },
    'Business Standard': { enabled: true, snippet: false, image: false },
};
const STRICT = { enabled: true, snippet: false, image: false }; // unknown source: headline + link only

function policyFor(name) {
    const off = String(process.env.NEWS_DISABLED_SOURCES || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
    const p = POLICY[name] || STRICT;
    return off.includes(String(name).toLowerCase()) ? { ...p, enabled: false } : { ...p };
}

// word-boundary cut to <= max chars with an ellipsis; shorter text is returned unchanged
function clip(t, max) {
    if (t.length <= max) return t;
    let head = t.slice(0, max - 1);
    if (t[max - 1] !== ' ') { const sp = head.lastIndexOf(' '); if (sp > 0) head = head.slice(0, sp); }
    return head.replace(/[\ud800-\udbff]$/, '').trimEnd() + '…';
}

// parsed item -> item with image/summary stripped or clipped per the source's policy
function applyPolicy(name, it) {
    const p = policyFor(name);
    return { ...it, image: p.image ? it.image : null, summary: p.snippet ? clip(it.summary || '', p.snippet) : '' };
}

module.exports = { POLICY, policyFor, applyPolicy, clip };
