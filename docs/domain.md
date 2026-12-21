# README ASMR domain

[readmeasmr.com](https://readmeasmr.com/) is the canonical address for the website and future podcast feed. The [GitHub organization](https://github.com/organizations/readmeasmr/settings/pages) verified the domain on December 21, 2026. Keep the TXT record at `_github-pages-challenge-readmeasmr` in place.

Cloudflare hosts DNS. The [repository Pages settings](https://github.com/readmeasmr/readmeasmr.github.io/settings/pages) hold the custom domain. The Actions workflow publishes the site from main. Its build reads the base URL in [show.json](../show.json) for the canonical link, social preview image and RSS.

## Website records

All five routing records use DNS only and automatic TTL. Other subdomains are managed independently.

| Type | Name | Target |
|---|---|---|
| A | @ | 185.199.108.153 |
| A | @ | 185.199.109.153 |
| A | @ | 185.199.110.153 |
| A | @ | 185.199.111.153 |
| CNAME | www | readmeasmr.github.io |

## Checks after changes

Run `npm run build && npm run verify-live` after deploying. Check that both the plain HTTP address and https://www.readmeasmr.com/ reach the HTTPS apex. Check certificate status and Enforce HTTPS in Pages settings.

If moving the website, migrate DNS before disconnecting the Pages domain. Preserve the verification TXT and the existing feed address for podcast subscribers. See [GitHub’s custom domain guide](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site).
