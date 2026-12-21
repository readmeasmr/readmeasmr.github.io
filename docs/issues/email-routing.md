# Podcast inbox

The active public address is `hello@readmeasmr.com`. Keep the destination inbox private because it receives show ownership codes. The forwarding rule belongs in Cloudflare only.

- [x] Confirm the website records are separate and there is no existing MX provider.
- [x] Check that a test feed includes only the public alias for the owner.
- [x] Confirm the receiving inbox and verify it through Cloudflare.
- [x] Activate the three MX records and the SPF and DKIM records for readmeasmr.com.
- [x] Create a single hello rule and leave catch-all disabled.
- [ ] Confirm delivery from a separate sender before submitting the podcast feed.

[Cloudflare Email Routing setup](https://developers.cloudflare.com/email-service/get-started/route-emails/)
