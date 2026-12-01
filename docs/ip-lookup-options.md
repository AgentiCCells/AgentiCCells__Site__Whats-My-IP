# IP lookup options for the "What's my IP" site

- Author: researcher.my-browser@AgentiCCells.dinis
- Date of research: 2026-12-01 (all pages below were read on this date unless stated)
- Status: options paper. Nothing here is approved. No third-party call ships until Dinis approves one.

## 1. The problem in one paragraph

The site is a static page on GitHub Pages. A static page runs in the visitor's browser and has no way to read the visitor's public IP address itself: the address is only visible to a server the browser connects to. GitHub Pages serves files but runs no code we control, so it cannot echo the address back. To show the address, the page must call some server that returns it. The site promises no tracking, no analytics, no cookies and no third-party scripts. A `fetch()` to an outside API is not a third-party script, but it is a third-party request: it sends the visitor's IP address and some headers to someone else. This paper sets out the options so Dinis can decide.

## 2. What every option has in common

Whichever server the page calls, the visitor's browser sends that server:

- **The visitor's IP address.** Unavoidable: it is the thing being measured.
- **The `Origin` header** (for example `https://<owner>.github.io`). Browsers add it to every cross-origin `fetch()`; the page cannot remove it. It tells the service which site sent the visitor.
- **The `Referer` header**, unless suppressed. With the default browser policy (`strict-origin-when-cross-origin`) only the origin is sent cross-site, not the full path. The page can send none at all with `referrerPolicy: "no-referrer"` on the `fetch()` call or `<meta name="referrer" content="no-referrer">`.
- **The `User-Agent` header** and usual `Accept` headers. The page cannot remove the user agent.
- **Cookies the service has set**, unless the page uses `credentials: "omit"`. With `credentials: "omit"` the browser neither sends cookies nor stores any `Set-Cookie` from the response. This matters for Cloudflare's `www.cloudflare.com` trace (section 4.2), which sets a cookie.

Notes on method:

- "CORS" below records the `access-control-allow-origin` header seen when this researcher sent a request with an `Origin` header from the sandbox on 2026-12-01. A plain `GET` with no custom headers needs no CORS preflight.
- GitHub Pages serves over HTTPS. A browser blocks `http://` requests from an HTTPS page as mixed content, so an HTTP-only API cannot be used from the site at all.
- Quotes marked **(raw)** were copied from the page's own HTML, downloaded and stripped of tags. Quotes marked **(fetch tool)** came through a web-reading tool that returns extracts; direct download of those pages returned HTTP 404 to the command-line client, and this researcher did not work around that. They are given as the tool returned them and should be checked by a person before being relied on.
- IP addresses seen in testing are not recorded here.

## 3. What the page can show with no third-party call (plain facts)

- **Nothing about the visitor's public IP address.** JavaScript in the page has no API that exposes it.
- **How to find it on their own:**
  - The router's admin page (often `http://192.168.0.1` or `http://192.168.1.1`, model-dependent) usually shows the WAN or "Internet" address. Behind carrier-grade NAT this differs from the public address.
  - Command-line checks the visitor runs themselves (each one contacts a third party from the visitor's own machine, not from our page; not tested from this sandbox):
    - `curl https://api.ipify.org` (IPv4) and `curl https://api64.ipify.org` (IPv6 where available)
    - `curl https://one.one.one.one/cdn-cgi/trace`
    - `dig +short myip.opendns.com @resolver1.opendns.com`
    - `dig +short txt ch whoami.cloudflare @1.1.1.1`
  - Operating system network settings show the local (private) address, not the public one.
- **WebRTC does not help.** Modern browsers (Chrome, Edge, Firefox and Safari) replace local "host" ICE candidates with random mDNS names ending in `.local`, so a page cannot read the local address that way (the mechanism is the IETF mmusic draft "Using Multicast DNS to protect privacy when exposing ICE candidates"; stated from the researcher's knowledge, not re-checked today). Getting the public address through WebRTC needs a STUN server, which is itself a third-party call.
- **What the page can say about the connection without a call:** whether it was loaded over HTTPS, the browser's language list and time zone setting, and similar values the browser exposes. None of these is the IP address.

## 4. Options

### 4.1 ipify (`api.ipify.org`, `api64.ipify.org`): IP only

**Endpoints.** `https://api.ipify.org?format=json` returns IPv4. `https://api64.ipify.org?format=json` returns IPv6 if the visitor has it, else IPv4. There is also an IPv6-only host.

**Observed on 2026-12-01.**
- Both hosts answer over HTTPS with `access-control-allow-origin: *`. No `Set-Cookie` was seen.
- `api.ipify.org` responded with `server: cloudflare`; `api64.ipify.org` responded with `server: nginx`.
- Response body: `{"ip":"<address>"}`. Nothing else.
- The home page `https://www.ipify.org/` loads Google Analytics (`gtag.js`). This does not affect the API, but it is a fact about the operator's own site.
- The home page links to no terms of use or privacy policy. `https://www.ipify.org/terms` and `https://www.ipify.org/privacy` returned HTTP 404.

**Quotes, https://www.ipify.org/ (raw), read 2026-12-01:**
> "You can use it without limit (even if you're doing millions of requests per minute."

> "No visitor information is ever logged. Period."

> "ipify is completely open source (check out the GitHub repository )."

> "It's always online and available, and its infrastructure is powered by Heroku"

The last sentence does not match the `server: cloudflare` header seen today, so the home page text may be out of date.

**Related policy that may or may not cover the API.** The home page links to a separate paid product at `geo.ipify.org`. Its policies name "GEO IPIFY" and say they cover "our website, application". They do not mention `api.ipify.org` by name. Quotes for context only:

https://geo.ipify.org/privacy-policy (raw), read 2026-12-01:
> "Our privacy policy applies to information we collect when you use or access our website, application, or just interact with us."

> "Log Information: we log information about your use of our services, including the type of browser you use, access times, pages viewed, your IP address and the page you visited before navigating to our services."

https://geo.ipify.org/terms-of-service (raw), read 2026-12-01:
> "GEO IPIFY provides IP Geolocation Hosted Webservice (as defined below) to you subject to the following conditions."

**Summary.**
- Sent to ipify: IP, `Origin`, user agent, `Referer` unless suppressed.
- Returns: IP only. No ASN.
- Logging: home page says none; no formal policy for the free API was found. Whether the `geo.ipify.org` policy applies to the free API is unclear.
- Rate limit: home page says none.
- Commercial use: no terms found that restrict it.
- Account or token: none.

### 4.2 Cloudflare `/cdn-cgi/trace`

**Endpoints.** `https://www.cloudflare.com/cdn-cgi/trace`, `https://one.one.one.one/cdn-cgi/trace`, and `https://1.1.1.1/cdn-cgi/trace`. The bare-IP form returned an empty response through this sandbox's proxy, so it was not tested; `one.one.one.one` was.

**Observed on 2026-12-01.**
- Both tested hosts answer over HTTPS with `access-control-allow-origin: *`.
- Response is plain text `key=value` lines: `fl`, `h`, `ip`, `ts`, `visit_scheme`, `uag` (the user agent echoed back), `colo` (Cloudflare data centre), `sliver`, `http`, `loc` (country), `tls`, `sni`, `warp`, `gateway`, `rbi`, `kex`. No ASN.
- `www.cloudflare.com/cdn-cgi/trace` sent `Set-Cookie: __cf_bm=...` (a bot-management cookie, 30 minutes) and a `report-to`/`nel` header. `one.one.one.one/cdn-cgi/trace` sent neither.

**Is it a documented public API?** No. Cloudflare documents `/cdn-cgi/trace` as a troubleshooting path that exists on every domain proxied by Cloudflare, not as an API for third parties. No terms specific to it were found.

https://developers.cloudflare.com/fundamentals/reference/cdn-cgi-endpoint/ (raw, page dated 2026-11-25), read 2026-12-01:
> "When you add a domain to Cloudflare, Cloudflare adds a `/cdn-cgi/` endpoint (`www.example.com/cdn-cgi/`) to that domain."

> "This endpoint is managed and served by Cloudflare. It cannot be modified or customized."

> "Identify the Cloudflare data center serving your request, which is helpful for troubleshooting ( `https://<YOUR_DOMAIN>/cdn-cgi/trace`)."

https://www.cloudflare.com/website-terms/ (raw, "Effective August 1, 2025"), read 2026-12-01. This governs Cloudflare's own websites; it does not mention `/cdn-cgi/trace`:
> "You may not exceed or circumvent, or try to exceed or circumvent, limitations on the Websites or Online Services, including on any API calls, or otherwise use the Websites or Online Services in a manner that violates any Cloudflare documentation or user manuals."

https://www.cloudflare.com/privacypolicy/ (raw, "This Privacy Policy is effective as of November 4th, 2025."), read 2026-12-01. For visitors to `www.cloudflare.com`:
> "Log files : Just as when you visit and interact with most websites and services delivered via the Internet, when you visit our Websites, including the Cloudflare Community Forum, we gather certain information and store it in log files. This information may include but is not limited to Internet Protocol (IP) addresses, system configuration information, URLs of referring pages, and locale and language preferences."

No retention period for these log files was found on that page.

**Summary.**
- Sent to Cloudflare: IP, `Origin`, user agent, `Referer` unless suppressed; on `www.cloudflare.com`, also any `__cf_bm` cookie unless `credentials: "omit"` is used.
- Returns: IP, country, data centre, TLS details, echoed user agent. No ASN.
- Logging: Cloudflare's website log-file clause applies to `www.cloudflare.com`; retention not stated.
- Rate limit: none published.
- Commercial use: no specific terms; it is undocumented as an API and could change or be blocked without notice.
- Account or token: none.

### 4.3 ipinfo.io (IP plus ASN and organisation)

**Endpoints.**
- Legacy: `https://ipinfo.io/json`, works without a token.
- Current free tier "IPinfo Lite": `https://api.ipinfo.io/lite/me?token=...`, needs a token.

**Observed on 2026-12-01.**
- `https://ipinfo.io/json` without a token returned HTTP 200 with `access-control-allow-origin: *` and fields `ip`, `city`, `region`, `country`, `loc` (latitude and longitude), `org` (for example `AS<number> <name>`), `postal`, `timezone`, and `"readme": "https://ipinfo.io/missingauth"`.
- `https://api.ipinfo.io/lite/me` without a token returned HTTP 403 `"Unknown token"`, also with `access-control-allow-origin: *`.
- A token used from the browser would be visible to anyone who views the page source. With the token as a query parameter no CORS preflight is needed; as an `Authorization` header a preflight is needed.
- The terms and privacy pages returned HTTP 404 to the command-line client; the quotes below are from the fetch tool.

**Quotes, https://ipinfo.io/developers (raw), read 2026-12-01:**
> "IPinfo Lite is our free tier API service available to all users. The API returns country and ASN information without any API request quota restrictions."

> "Your API token is used to authenticate you with our API."

> "IPinfo Lite offers unlimited access to our API. Paid plans include a monthly request limit with configurable alerts to help you stay in control."

> "Our API is available over a secure HTTPS connection for all users."

**Quotes, https://ipinfo.io/missingauth (fetch tool), read 2026-12-01:**
> "You've reached this page because you made a request to IPinfo's legacy free API (ipinfo.io) without an authentication key"

> "If you prefer to keep your current integration, you can still use the legacy API with or without an authentication token."

> "API requests limited to 50k requests/month"

The tool also reported that the page says the legacy API "might receive less updates and be discontinued in the future".

**Quotes, https://ipinfo.io/terms-of-service (fetch tool; tool reported "Last updated: 23 November 2026"), read 2026-12-01:**
> "When you use the IPinfo API, you send us IP addresses and related information that may include personal data."

> "You may not use IPinfo Data in a product or service that you sell or provide to others."

The tool found no clause on free-tier limits, browser use or attribution in this page. Whether showing a visitor their own ASN on a free public site counts as "a product or service that you ... provide to others" is a question for Dinis (and possibly ipinfo); this researcher does not offer a reading.

**Quotes, https://ipinfo.io/privacy-policy (fetch tool; tool reported "Effective: 29 October 2026"), read 2026-12-01:**
> "We will keep your Information for as long as it remains necessary for the identified purpose or as required by law,"

> "We may use cookies and similar tracking technologies (like web beacons and pixels) to gather information"

The tool found no clause on what is logged for API calls specifically.

**Summary.**
- Sent to ipinfo: IP, `Origin`, user agent, `Referer` unless suppressed, and (for Lite) our token.
- Returns: legacy endpoint gives IP, ASN and organisation, plus city, postcode and coordinates; Lite gives IP, country and ASN.
- Logging: no API-specific statement found; general retention is "as long as it remains necessary".
- Rate limit: legacy 50,000 requests a month without a token (source: missingauth page via fetch tool); Lite unlimited (source: developers page).
- Commercial use: restricted by the clause quoted above.
- Account or token: Lite needs an account and a token, which Dinis would have to create and which would be public in the page.
- Note: the legacy response includes city, postcode and coordinates. The page could ignore them, but they are still sent to the browser.

### 4.4 RIPEstat Data API (RIPE NCC)

**Endpoints.**
- `https://stat.ripe.net/data/whats-my-ip/data.json`: returns the caller's IP.
- `https://stat.ripe.net/data/network-info/data.json?resource=<ip>`: returns the covering prefix and origin ASN(s).
- `https://stat.ripe.net/data/as-overview/data.json?resource=AS<n>`: returns the AS holder name.

Showing IP plus ASN plus holder name needs three calls.

**Observed on 2026-12-01.**
- All three answer over HTTPS with `access-control-allow-origin: *`, `strict-transport-security` set, and no `Set-Cookie`.
- `whats-my-ip` body includes `"data":{"ip":"<address>"}` plus metadata (`query_id`, `server_id`, `time`, and so on).
- `network-info` for a test address returned `{"asns":["3333"],"prefix":"193.0.0.0/21"}`.
- `as-overview` returned the holder, for example `"RIPE-NCC-AS Reseaux IP Europeens Network Coordination Centre (R..."`.

**Quotes, https://stat.ripe.net/docs/data-api/ripestat-data-api (raw), read 2026-12-01:**
> "No limit on the amount of requests but please register if you plan to regularly do more than 1000 requests/day, see "Regular Usage" for details."

> "The system limits the usage to 8 concurrent (at the same time) requests coming from one IP address."

> "RIPEstat Service Terms and Conditions apply, https://www.ripe.net/about-us/legal/ripestat-service-terms-and-conditions"

> "If you are using the API on a regular basis you can use the " sourceapp " parameter to provide a unique identifier to every endpoint."

> "Please drop us a short mail to stat@ripe.net with the identifier and an email address on which we can reach you."

The 1,000 requests a day threshold is for requests in total, so a site with many visitors would cross it. Registering would mean contacting RIPE NCC, which under the team rules a person must do, not an agent.

**Quotes, https://stat.ripe.net/docs/data-api/api-endpoints/whats-my-ip (raw), read 2026-12-01:**
> "This endpoint returns the IP address of the requester."

**Quotes, https://www.ripe.net/about-us/legal/ripestat-service-terms-and-conditions/ (raw; no date shown on the page), read 2026-12-01:**
> "3.1 The RIPE NCC makes the RIPEstat Service available for purposes such as network analysis, network monitoring and debugging and research (hereafter referred to as the purpose of the RIPEstat Service)."

> "3.3 A User may not re-package, compile, re-distribute the RIPEstat Service and any (or all) of the RIPEstat Data. Use of the RIPEstat Service for commercial purposes, such as by providing paid services, products or any other derivatives that are based on the RIPEstat Service, or by incorporating the RIPEstat Data with other sources of data and packaging it as commercial product is not allowed unless permission to do so is granted in writing by the RIPE NCC."

> "4.2 The RIPE NCC is entitled to restrict any use of the RIPEstat Service. The RIPE NCC may perform reasonable security checks and audits to determine unauthorised use of the RIPEstat Service."

Whether a public page that shows each visitor RIPEstat results counts as "re-distribute" under 3.3 is a question for Dinis.

**Quotes, https://www.ripe.net/about-us/legal/ripe-ncc-privacy-statement/ (raw; no date shown), read 2026-12-01.** No RIPEstat-specific logging clause was found. The general retention clause:
> "We keep your personal data only for as long as we need it for the purposes described in this Privacy Statement and as required and permitted by law."

**Summary.**
- Sent to RIPE NCC: IP, `Origin`, user agent, `Referer` unless suppressed (the docs say some endpoints treat requests with a `Referer` as browser requests for "data overload" checks).
- Returns: IP; with two more calls, prefix, ASN and holder name.
- Logging: no API-specific statement found; general RIPE NCC retention clause applies.
- Rate limit: 8 concurrent requests per IP; please register above 1,000 requests a day.
- Commercial use: not allowed without written permission (3.3).
- Account or token: none.
- Operator: RIPE NCC, a membership association under Dutch law (source: terms, Article 1).

### 4.5 ip-api.com (IP plus ASN, free tier)

**Endpoint.** `http://ip-api.com/json/`.

**Observed on 2026-12-01.**
- `http://ip-api.com/json/` returned HTTP 200 with `access-control-allow-origin: *` and fields `country`, `countryCode`, `region`, `regionName`, `city`, `zip`, `lat`, `lon`, `timezone`, `isp`, `org`, `as` (for example `AS<number> <name>`), `query` (the IP). Headers `x-rl` and `x-ttl` show remaining requests and seconds to reset.
- `https://ip-api.com/json/` returned HTTP 403: `{"status":"fail","message":"SSL unavailable for this endpoint, order a key at https://members.ip-api.com/"}`.
- **So the free tier cannot be used from our HTTPS page: the browser blocks the HTTP request as mixed content.**

**Quotes, https://ip-api.com/docs/legal (raw; page `Last-Modified` header 22 June 2026), read 2026-12-01:**
> "To protect and rate-limit the API we store the network IP address of your client in memory (RAM) for up to 1 minute."

> "Any other information you provide is discarded after your request is answered. We do not log requests."

> "The use of the API is strictly limited for a non-commercial purpose and in a non-commercial environment."

> "Only members with a pro subscription can use the API in a commercial environment."

> "If you exceed the usage limit of 45 requests per minute your access to the API will be temporarily blocked. Repeatedly exceeding the limit will result in your IP address being banned for up to 1 hour."

The page footer says "Get unlimited queries, SSL and commercial use" for the paid plan.

**Summary.**
- Sent to ip-api: IP, `Origin`, user agent, `Referer` unless suppressed.
- Returns: IP, ASN, ISP, organisation, city, postcode, coordinates.
- Logging: clearest written statement of the services reviewed (RAM only, up to 1 minute, no request logs).
- Rate limit: 45 requests per minute per client IP.
- Commercial use: free tier non-commercial only.
- HTTPS: paid plan only. **Not usable from the site on the free tier.**

### 4.6 Our own endpoint (for example a Cloudflare Worker)

**What it is.** A small script on a serverless platform that reads the caller's address and network details from the request and returns them as JSON with an `access-control-allow-origin` header naming our site. On Cloudflare Workers, the platform provides these per request.

https://developers.cloudflare.com/workers/runtime-apis/request/ (raw, page dated 2026-11-29), read 2026-12-01:
> "In addition to the properties on the standard `Request` object, the `request.cf` object on an inbound `Request` contains information about the request provided by Cloudflare’s global network."

> "`asn` Number ... ASN of the incoming request, for example, `395747`."

> "`asOrganization` string ... The organization which owns the ASN of the incoming request, for example, `Google Cloud`."

(The ellipses join a field name to its description on the next line.) The IP itself is in the `CF-Connecting-IP` request header:

https://developers.cloudflare.com/fundamentals/reference/http-headers/ (raw, page dated 2026-11-15), read 2026-12-01:
> "`CF-Connecting-IP` provides the client IP address connecting to Cloudflare to the origin web server."

**What it needs from Dinis.**
- A Cloudflare account (free plan). Signing up means accepting Cloudflare's terms, which only a person may do.
- A hostname: either the account's `workers.dev` subdomain, or a route on a domain Dinis controls that is on Cloudflare.
- A decision to turn off Workers Logs (see below), and someone to deploy the script with a scoped API token.
- Cost: free tier, with a hard daily cap.

https://developers.cloudflare.com/workers/platform/limits/ (raw, page dated 2026-11-25), read 2026-12-01:
> "Accounts on the Workers Free plan have a daily request limit of 100,000 requests, resetting at midnight UTC. When a Worker exceeds this limit, Cloudflare returns **Error 1027**."

https://developers.cloudflare.com/workers/platform/pricing/ (raw, page dated 2026-11-18), read 2026-12-01:
> "The Workers Paid plan includes Workers, Pages Functions, Workers KV, Hyperdrive, and Durable Objects usage for a minimum charge of $5 USD per month for an account."

https://developers.cloudflare.com/workers/configuration/routing/workers-dev/ (raw, page dated 2026-11-06), read 2026-12-01:
> "Your `workers.dev` subdomain is treated as a Free website and is intended for personal or hobby projects that aren't business-critical."

**Privacy properties.**
- Logging is on by default for new Workers and must be turned off:

https://developers.cloudflare.com/workers/observability/logs/workers-logs/ (raw, page dated 2026-11-30), read 2026-12-01:
> "All newly created Workers will come with the observability setting enabled by default."

The same page gives log retention as "3 Days" on Workers Free and "7 Days" on Workers Paid. Setting `"observability": { "enabled": false }` in the Wrangler file, and writing no `console.log` of request data, keeps Workers Logs empty.

- Cloudflare still sees the request. For traffic to a customer's Worker, Cloudflare describes itself as a processor:

https://www.cloudflare.com/privacypolicy/ (raw), read 2026-12-01:
> "Cloudflare processes End Users’ interactions with Customer’s Internet Properties and the Services."

> "The information processed may include but is not limited to IP addresses, traffic routing data, system configuration information, and other information about traffic to and from Customers’ websites, devices, applications, and/or networks."

> "In addition, Cloudflare is a data processor for any of the content provided by Customers and End Users through the Services that transits, or in some cases, is stored on, the Cloudflare network."

No retention period for this processing was found on the page.

- We control the response: we can return only `ip`, `asn` and `asOrganization`, set no cookies, and allow only our own origin in CORS.
- The code would be in our git repository, so the "no logging" claim can be checked by reading it, though not the platform's own processing.

**Summary.**
- Sent to Cloudflare (as our processor): IP, `Origin`, user agent, `Referer` unless suppressed.
- Returns: whatever we choose; IP, ASN and AS organisation are available.
- Logging: our code logs nothing if observability is off; Cloudflare's platform processing remains.
- Rate limit: 100,000 requests a day on the free plan, account-wide.
- Commercial use: allowed under Cloudflare's normal customer terms (not quoted here; not read for this paper).
- Needs: account, hostname, deployment by a person or an agent with a scoped token. Similar functions exist on other platforms (for example Deno Deploy, Fastly Compute, AWS Lambda behind a function URL); they were not researched for this paper.

## 5. Comparison table

Sources for every cell are the quotes and observations in section 4, read or tested on 2026-12-01.

| | ipify | Cloudflare trace | ipinfo (legacy / Lite) | RIPEstat | ip-api.com (free) | Own Worker |
|---|---|---|---|---|---|---|
| HTTPS from our page | Yes | Yes | Yes | Yes | **No (HTTP only)** | Yes |
| CORS `*` seen | Yes | Yes | Yes | Yes | Yes | We set it |
| Cookie set | None seen | `www`: yes (`__cf_bm`); `one.one.one.one`: none seen | None seen | None seen | None seen | None (our choice) |
| Returns ASN | No | No | Yes | Yes (3 calls) | Yes | Yes |
| Also returns location | No | Country | City, postcode, coordinates (legacy); country (Lite) | No | City, postcode, coordinates | Our choice |
| Token / account | No | No | Legacy no; Lite yes (public in page) | No | No | Cloudflare account |
| Documented as public API | Yes | **No** (troubleshooting path) | Yes | Yes | Yes | Our own |
| Written terms found | No formal terms | Website terms only | Yes | Yes | Yes | Cloudflare customer terms |
| Logging statement | "never logged" (home page) | Website log files, retention not stated | No API-specific statement | No API-specific statement | RAM up to 1 minute, no request logs | Off if configured; platform processing remains |
| Rate limit | "without limit" | None published | 50k/month (legacy); unlimited (Lite) | 8 concurrent per IP; register above 1,000/day | 45/min per IP | 100,000/day free |
| Commercial use | No restriction found | Not addressed | Restricted | Not without written permission | Not on free tier | Allowed |
| Cost to us | None | None | None (Lite needs sign-up) | None (may need registration) | Paid plan for HTTPS | None up to free cap |
| Needs Dinis to act | Approve only | Approve only | Approve; sign-up for Lite | Approve; possibly email RIPE NCC | Not viable without paid plan | Account, hostname, approve |

## 6. Recommendation for Dinis to decide

**PROPOSAL, not a decision.** Nothing here ships until Dinis approves it.

1. **Default page with no call.** Ship the page first with section 3's content only (how to find your IP yourself), so the site keeps its promise from day one.
2. **If an IP display is wanted with the least setup:** ipify `api64.ipify.org`, called only when the visitor presses a button ("Show my IP: this sends your address to ipify.org"), with `credentials: "omit"` and `referrerPolicy: "no-referrer"`. It returns only the IP, sets no cookie, needs no account. The weak point is that its "no logging" promise is a sentence on a home page, not a policy, and the home page text appears out of date.
3. **If ASN is wanted:** an own endpoint (section 4.6) is the only option reviewed that gives IP and ASN over HTTPS, with no token in the page, with terms that allow use on a public site, and with logging under our control. It needs a Cloudflare account and a hostname from Dinis, and logging turned off. The free cap of 100,000 requests a day is the limit to watch.
4. **Not proposed:** Cloudflare `/cdn-cgi/trace` (undocumented as an API; `www` host sets a cookie); ipinfo (token would be public, legacy endpoint returns precise location and may be discontinued, commercial clause unclear for this use); RIPEstat as the main source (three calls, 1,000 a day registration request, redistribution clause unclear for this use); ip-api.com free tier (HTTP only, so blocked on an HTTPS page; non-commercial only).
5. **Whatever is chosen:** the page should name the service it calls, before the call, and the call should happen only on a click, so no third party is contacted on page load.

Open questions for Dinis:
- Is the site commercial for the purpose of these terms (it is run by a company account)?
- Is ASN needed at all, or is IP enough?
- Does Dinis want to own a Cloudflare account and hostname for this site?

## 7. Quotes not verified against the raw page

These came through the fetch tool because direct download returned HTTP 404 to the command-line client. Check them before relying on them:

- https://ipinfo.io/terms-of-service: both quotes and the "Last updated: 23 November 2026" date.
- https://ipinfo.io/privacy-policy: both quotes and the "Effective: 29 October 2026" date.
- https://ipinfo.io/missingauth: all three quotes and the "might receive less updates and be discontinued in the future" extract.

Not tested: `https://1.1.1.1/cdn-cgi/trace` (empty response through the sandbox proxy), the `curl` and `dig` commands in section 3, and the WebRTC statement in section 3 (from the researcher's knowledge).
