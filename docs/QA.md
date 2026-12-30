# BlueWall verification

Use Ubuntu 24.04 with Node 24.22.3, Python 3.12.14 with venv, OpenSSL, Xvfb, xauth, x11-utils, libxtst6, fonts-noto-cjk and Playwright's Chromium libraries. On a new test machine install the system packages and run `python3 -m playwright install-deps chromium` with Playwright installed. From a clean checkout run `sh tests/local.sh`. It installs locked npm packages, creates a virtual environment, installs pinned Python tools and Chrome for Testing, then runs full QA. Acquiring dependencies needs network access.

| Command after setup | Scope |
|---|---|
| npm run qa:policy | Lint, types, unit tests, build, ZIP audit and five negative fixtures |
| npm run qa:smoke | Policy plus native permission, blocking, warning and upgrade checks. No candidate |
| npm run qa:full | Smoke plus independent rebuild, expiry, concurrency, mid-navigation revocation, screenshots and internal candidate |
| npm run test:e2e | Browser regression on the current ZIP after npm run package |
| npm run qa:release | Full plus exact tag, license, wording and approved visual reference. Expected to fail until approved |

Use `GITHUB_REF=refs/tags/v1.6.0 npm run qa:release` for a local rehearsal only. Do not create a tag to run a test. The default package name comes from dist/manifest.json. SAFENOW_ZIP and SAFENOW_SHA256 override the path and required digest. Tests use pinned 1.0.0 and 1.0.2 fixtures. A full checkout can rebuild the latter from 14e4f83 and checks its digest. An exported tree needs the matching historical ZIP and Git initialization for QA. Test reports go into fresh directories under artifacts/. Optionally choose SAFENOW_ARTIFACT_DIR there. Each candidate is a copy of the tested bytes. Check with `sha256sum -c SHA256SUMS` inside that directory.

The display launcher creates a private authenticated Xvfb without TCP. Never send test input to an existing desktop. Tests use disposable browser profiles, local TLS and HTTP fixtures, host mapping and intercepted documents. They check Chrome permission state and network requests separately from the extension’s CSP. These checks do not measure Chrome's own service traffic. No user login, real download or live scam is required. Test only fictional contacts. Do not upload raw logs or browser profiles.

## GitHub

Open [Actions](https://github.com/bdsrca/AISafeNow/actions/workflows/qa.yml), choose Run workflow on main, select full, and inspect **BlueWall QA**, results.json and run.txt. A PR runs smoke. A main push runs full. Version tags use the release gate. A failure or cancellation blocks the aggregate check. Require it in branch settings if desired. No store upload or public Release step exists.

Preflight found a public repository. Standard hosted Linux compute is normally free for public repositories. Account-specific quotas, storage and cache allowances and billing settings were unavailable. No paid runner, cache, secrets or billing changes. The separate daily source review creates no artifacts. See [maintenance](LISTS.md). Reports and eligible candidates expire after seven days. Keep a separate reviewed copy. Downloaded Actions artifacts may wrap the installation ZIP in another archive. Extract through to the folder with manifest.json.

Inspect the affected test and sanitized evidence on failure. Fix the underlying issue before retrying. Historical metrics remain in separate directories. Review first-viewport images at native resolution and check translations, contrast, focus order and safe exit with assistive technology. A maintainer may separately approve and commit reviewed *-first.png files under tests/approved. Never copy new baselines during a test. The comparator rejects size changes or more than 1% changed pixels per image and saves baseline, actual, diff and ratios. Missing required screenshots and layout assertion failures block the build even without baselines.

Before distribution, review [manual checks](TESTS.md), confirm rights, verify the MIT notice and review all four languages, replace main links with the corresponding release tag, check for placeholder destinations and verify the same-ID store upgrade privately. Keep release approval separate from merge approval.

## Signed update coverage

Both smoke and full checks run tests/online.py in a disposable profile. The harness rebuilds only a test copy of the worker with an ephemeral public key. It maps the fixed HTTPS origin to a loopback server, permits its test certificate in that process and checks the real Chrome CORS and storage paths. No production site is contacted. Network policy checks permit a single worker fetch and restrict connect-src to the exact feed path. The test does not authorize publication or certify a live feed.
