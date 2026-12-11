# Shuttle Up Admin V0.4A — UAT only
Read-only aggregate dashboard. OAuth authorization-code login. No player-level data or writes.
Upload these frontend files only. Do not upload the Apps Script backend, OAuth JSON or secrets.
In the standalone UAT Apps Script project set ADMIN_OAUTH_CLIENT_SECRET to the newly rotated secret, privately in Script Properties. Preserve ADMIN_TEST_ACCOUNTS. Keep V0.3 manifest and Sheets API. Deploy a new version of the existing endpoint. Google OAuth popup origin: https://noursz.github.io. If redirect_uri_mismatch, register that exact origin as an authorized redirect URI. Test in a private tab first.
Session token held only in browser memory; server cache expiry 15 minutes maximum; access checked each request. No refresh tokens retained. Cache eviction requires sign-in again. Live OAuth and mobile tests required. No production use.
