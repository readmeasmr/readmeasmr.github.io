# Connecting readmeasmr.com

The organization site works at https://readmeasmr.github.io/ while the custom domain is pending. The registrar at setup was GoDaddy. The authoritative nameservers were darwin.ns.cloudflare.com and chloe.ns.cloudflare.com. Check that the domain is present in the correct DNS account. A parking provider can manage its own Cloudflare zone. Do not change nameservers without inventorying all records and confirming ownership.

1. Verify ownership in the [organization’s Pages settings](https://github.com/organizations/readmeasmr/settings/pages) using GitHub’s TXT challenge. Leave the verification record in place.
2. Save a copy of the current DNS records. In [repository Pages settings](https://github.com/readmeasmr/readmeasmr.github.io/settings/pages), enter the custom domain readmeasmr.com immediately before cutover. The Actions workflow uses GitHub’s settings for this. Do not rely on a CNAME file.
3. Replace only the conflicting parking records at the root and www. Use DNS-only mode for initial checks. Preserve all unrelated records, including mail and verification records. Check for old IPv6 parking targets too.

| Type | Name | Target |
|---|---|---|
| A | @ | 185.199.108.153 |
| A | @ | 185.199.109.153 |
| A | @ | 185.199.110.153 |
| A | @ | 185.199.111.153 |
| CNAME | www | readmeasmr.github.io |

4. Confirm GitHub's DNS check and certificate issuance for both names. Enable Enforce HTTPS once available. Check the apex loads over HTTPS and www redirects to it. Update the base in show.json to `https://readmeasmr.com/` and update the README listening link. Build, publish and run the live checks again.
5. If cutover fails, restore the saved parking records before clearing the custom domain from Pages. Avoid leaving dangling DNS records.

See [GitHub’s custom domain guide](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site).
