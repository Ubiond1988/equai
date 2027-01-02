# Verification plan for the safety and mobile fixes

This change set is intentionally delivered through a pull request. CI must pass before merge; manual device checks remain required.

## Automated checks
- Python compilation for desktop, gateway and backend modules.
- Existing desktop/gateway offline unit tests.
- Backend router tests (local-first routing and remote consent).
- JavaScript syntax checks, including the 3D avatar and service worker.
- PWA web bundle generation.
- Android debug APK build and artifact upload on pull requests and pushes to `main`.

## Manual checks before release

### Windows desktop
1. Start EquaAI with no existing settings file, or temporarily rename `%USERPROFILE%\.equai\desktop_settings.json`.
2. Confirm the selected local model is `qwen2.5:1.5b`, not the largest catalogue model.
3. Save settings, close and reopen EquaAI. Confirm the model remains selected but remote consent is unchecked.
4. Select Gateway mode, leave consent unchecked and send a test message: no remote request should be sent.
5. Enable consent, send exactly one message, then send another without re-enabling consent: the second message must be blocked.

### Gateway HTTP
1. Start the development gateway with a test token and a mock free provider.
2. POST to `/v1/chat/completions` without `allow_remote: true`: expect HTTP 403 and no provider call.
3. Repeat with `allow_remote: true`: expect the mock provider response.
4. Send a JSON array instead of an object: expect HTTP 400, not a server exception.

### Android / PWA (POCO X6 Pro 5G)
1. Open the mobile app and refresh once after the new service worker deploys.
2. In browser site settings, verify the active service worker is the new version and the cache names use the `equai-mobile-` prefix.
3. Open the app once online, then enable airplane mode and reload. The app shell, CSS, JS, doctor and avatar fallback assets should load.
4. Restore connectivity and confirm normal navigation and chat UI work.
5. Check that unrelated sites hosted on `github.io` are unaffected by cache cleanup.
6. Install the generated debug APK only after CI creates the artifact; verify launch, orientation, keyboard, scrolling and offline shell.

## Known limitations not solved by this PR
- The two gateway implementations have not yet been consolidated; the standard-library gateway remains a development prototype.
- The backend and all clients still need a coordinated protocol migration before one gateway can be declared canonical.
- No production authentication, TLS deployment, persistent per-user quotas or secret manager is added.
- Android artifact creation is not the same as a signed production release.
- Governance remains interim/proposed pending a real public consultation and documented vote.
- Branch protection/rulesets require repository administration permissions and are not changed by this code PR.


## HTTP request isolation regression (Test 65)

- Send a first `/v1/chat/completions` request containing unique canary strings, then send a second independent HTTP request containing only a retrieval question.
- Assert that the Worker forwards only the second request's supplied messages to Workers AI; the first request's messages must not be appended or restored as chat history.
- This unit test covers application-level message isolation in the Worker. It does not prove that Cloudflare platform logs, account-level caches, monitoring systems or external provider infrastructure retain no data; those require separate configuration and platform-level verification.
