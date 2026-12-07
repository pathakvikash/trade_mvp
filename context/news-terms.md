# News feed terms review (Paperline)

Date: 2026-12-07. **NOT LEGAL ADVICE.** A desk read of public terms, not a legal opinion. Re-verify before launch.

## Method and gaps

- Read directly: Cointelegraph terms, CoinDesk terms. Read via search excerpts only: Decrypt, Business Standard.
- **Could not read at all**: Mint (livemint.com) and Economic Times terms. Both sites block our fetch tool and search crawler (403 / "not accessible"), and I did not work around that. Their rows below are **inferred, low confidence**. A person must open their Terms of Use and RSS pages in a normal browser.
- None of the six publishers' terms I could read has an RSS-specific licence for third-party apps. Where RSS is silent, the general "personal, non-commercial, no redistribution without written consent" clauses apply, and that is the safest reading.
- "Free app" does not mean "non-commercial" if it has ads, a Pro tier or promotes a business. Assume Paperline may be seen as commercial.

## Per-publisher findings (paraphrased)

- **Cointelegraph** (terms-and-privacy, s.3 and s.17): content is for personal and informational use. Reproduction, redistribution and automated scraping need prior written authorisation. Quoting is allowed if it is fair use and clearly credits Cointelegraph. Downloaded text and images are limited to the user's own non-commercial use; public display needs permission. No RSS or image clause. The feeds page states no reuse terms.
- **CoinDesk** (coindesk.com/terms, "Copyright, Trademark and Ownership", "Links", "Access and Interference"): view and download only for personal, informational, non-commercial purposes. Copying, republishing or distributing content, including photographs and images, needs written consent. Framing needs permission. Robots, scrapers and automated access are barred without written permission. Using its trademarks as a hot link is barred. No RSS mention. Attribution: only "do not remove notices".
- **Decrypt** (decrypt.co/terms-of-service, dated 2020; search excerpts only): content is owned by Decrypt and its licensors. Bots, scripts and scrapers for data-mining are barred, as is caching or archiving content (search engines excepted). Reproducing needs authorisation. No RSS clause seen.
- **Business Standard** (terms-conditions, disclaimer and partner-with-us pages; search excerpts only): all content is owned by Business Standard Pvt Ltd. Redistribution in any form, including headlines, articles and photographs, in whole or part, needs prior written consent. It runs a paid syndication route. Trademarks protected. No RSS clause seen.
- **Mint** (UNVERIFIED): a third-party summary of HT/Mint terms suggests personal non-commercial use and a ban on scraping. Not confirmed from the official page.
- **Economic Times** (UNVERIFIED): Times Internet / BCCL sites typically allow personal non-commercial use only. Not confirmed from the official page.

## Verdict table

Legend: A = allowed, AC = allowed with conditions, U = unclear, N = not allowed. Confidence in brackets. "Allowed" for headline+link rests on a general view that a headline plus link is a pointer, not a copy; no publisher grants it in writing.

| Publisher | Headline + link | Snippet (200 chars) | Thumbnail hotlink | In-app detail page |
|---|---|---|---|---|
| Cointelegraph | AC: show "Source: Cointelegraph", link out (med) | U, lean N: reproduction needs consent, fair-use quote with credit is the only opening (med) | N: images are non-commercial personal use only (med) | AC if headline only plus button; U with snippet (low) |
| CoinDesk | AC: link and credit (med) | U, lean N (med) | N: images covered by consent clause; hotlinking is not addressed (med) | AC if headline only; U with snippet (low) |
| Decrypt | AC (low-med; terms seen only in excerpts) | U (low) | U, lean N (low) | AC if headline only (low) |
| Business Standard | U, lean AC: headline is expressly in the written-consent list (low-med) | N (med) | N (med) | U; headline only at most (low) |
| Mint | U (low, unverified) | U, lean N (low) | U, lean N (low) | U (low) |
| Economic Times | U (low, unverified) | U, lean N (low) | U, lean N (low) | U (low) |

## Recommended product settings

1. **All sources: headline + link + source name + time.** Add "Source: {name}" on every row and the detail page. This is the lowest-risk tier and is already the core feature.
2. **Snippets: turn off by default**, or cut to one short clause (about 100 chars) only for crypto sources where the fair-use-with-credit language exists (Cointelegraph). Business Standard, Mint and ET: no snippet.
3. **Thumbnails: drop for all six.** Images are the clearest "personal non-commercial only" item, and the hotlink also loads the publisher's CDN on every view. Use a text source badge or logo-less coloured initial instead. Do not use publisher logos (trademark terms).
4. **Detail page: keep as a thin interstitial** (headline, source, time, disclaimer, "Read full article on {source}" button). Do not show any feed body text there. Consider whether the interstitial is needed; a direct link-out is safer than anything framed. Never iframe an article (CoinDesk bans framing).
5. **Keep the existing disclaimer** ("not our analysis, not investment advice"). Honour robots.txt, keep the 10 min cache and the 1 MB / 100 item caps, and send an honest User-Agent that names Paperline with a contact address.
6. **Remove a source quickly** on a takedown request. Add a one-line per-source kill switch, and list Legal contacts: Cointelegraph Legal@cointelegraph.com, CoinDesk copyrightagent@coindesk.com.
7. **Before any monetisation** (ads, Pro tier), email each publisher for written permission, or switch to licensed sources, official APIs or a licensed aggregator. CoinDesk has a separate data/API licence at data.coindesk.com.
8. **Action items:** a human reads the Mint and ET terms pages and the full Decrypt and Business Standard terms, and ideally emails the Indian publishers.

## General legal context (brief, not legal advice)

- Publishing an RSS feed is not a licence by itself. Terms of use, copyright and database rights still apply. Courts and publishers often treat feeds as intended for personal readers or for display with link-back, but there is no universal rule.
- Headlines are short and often not protected on their own (US: thin copyright; EU/UK: short phrases rarely qualify, though the EU press-publisher right can cover snippets). Photos are clearly copyright-protected.
- Hotlinking: a US court (Perfect 10 "server test") held that merely linking or embedding an image served from another server does not itself display a copy; the CJEU (Svensson, BestWater) treats embedding of freely available content as not a new communication in many cases. This is jurisdiction-dependent and does not override a site's contract terms.
- India (publishers are Indian, Paperline serves India): Copyright Act 1957 and fair dealing for news reporting is narrow; terms of use can be enforced as contract. Expect takedown notices, not litigation, for a small free app.
- Scraping-prohibition clauses can be enforced as contract even where copyright does not apply.

## Sources

- https://cointelegraph.com/terms-and-privacy (read)
- https://cointelegraph.com/rss-feeds (search listing only; page returned 404 on fetch)
- https://coindesk.com/terms/ (read)
- https://decrypt.co/terms-of-service (search excerpts; fetch 403)
- https://www.business-standard.com/terms-conditions, https://www.business-standard.com/disclaimer, https://www.business-standard.com/partner-with-us (search excerpts; fetch 403)
- https://www.livemint.com/terms-of-use and https://economictimes.indiatimes.com/terms-conditions (not readable by our tools)
- https://toolongdidntread.it.com/companies/hindustan-times/terms (third-party summary, not authoritative)
- https://data.coindesk.com/api-licence-agreement (CoinDesk separate data licence)
