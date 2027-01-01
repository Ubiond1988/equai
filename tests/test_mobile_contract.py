from pathlib import Path
import re
import unittest
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
MOBILE = ROOT / "mobile"


class MobileContractTests(unittest.TestCase):
    def setUp(self):
        self.html = (MOBILE / "index.html").read_text(encoding="utf-8")

    def test_javascript_dom_ids_exist(self):
        html_ids = set(re.findall(r'\\bid="([^"]+)"', self.html))
        missing = []
        for filename in ("app.js", "avatar.js", "avatar-3d.js", "doctor.js", "device-capabilities.mjs", "p2p.mjs"):
            source = (MOBILE / filename).read_text(encoding="utf-8")
            refs = re.findall(r"""getElementById\\(["']([^"']+)["']\\)""", source)
            refs += re.findall(r"""\\$\\(["']([^"']+)["']\\)""", source)
            refs += re.findall(r"""byId\\(["']([^"']+)["']\\)""", source)
            missing.extend(f"{filename}: #{item}" for item in refs if item not in html_ids)
        self.assertEqual([], missing, "JavaScript refers to missing HTML elements")

    def test_service_worker_precache_files_exist(self):
        source = (MOBILE / "sw.js").read_text(encoding="utf-8")
        match = re.search(r"const APP_SHELL = \\[(.*?)\\]\\s*(?:\\.map\\(appAsset\\))?;", source, re.S)
        self.assertIsNotNone(match, "APP_SHELL list not found")
        paths = re.findall(r"""["'](\\./[^"']+)["']""", match.group(1))
        self.assertTrue(paths, "APP_SHELL is empty")
        self.assertIn("./web-search.mjs", paths, "Imported local web-search module must be available offline")
        self.assertIn("./web-search-outcome.mjs", paths, "Imported search-outcome module must be available offline")
        self.assertIn("./math-engine.mjs", paths, "Exact local math engine must be available offline")
        missing = [item for item in paths if not (MOBILE / urlsplit(item).path.removeprefix("./")).is_file()]
        self.assertEqual([], missing, "Service worker precaches missing files")

    def test_android_chat_declares_remote_consent(self):
        source = (MOBILE / "app.js").read_text(encoding="utf-8")
        self.assertRegex(source, r"allow_remote\\s*:\\s*true")
        self.assertNotIn("127.0.0.1:8787", source)

    def test_mobile_gateway_requires_https_and_rejects_unsafe_urls(self):
        app_source = (MOBILE / "app.js").read_text(encoding="utf-8")
        doctor_source = (MOBILE / "doctor.js").read_text(encoding="utf-8")
        self.assertIn('url.protocol !== "https:"', app_source)
        self.assertIn("url.username || url.password || url.search || url.hash", app_source)
        self.assertIn("isMobileDevice", doctor_source)
        self.assertIn("localhost e 127.0.0.1 indicano questo telefono", doctor_source)

    def test_public_demo_chat_does_not_require_gateway_token(self):
        app_source = (MOBILE / "app.js").read_text(encoding="utf-8")
        doctor_source = (MOBILE / "doctor.js").read_text(encoding="utf-8")
        self.assertNotIn("tokenInput", app_source)
        self.assertNotIn('headers.Authorization = "Bearer " + token;', app_source)
        self.assertIn("Demo pubblica", app_source)
        self.assertIn("Gateway demo pubblico EquaAI accetta la chat senza token personale", doctor_source)
        self.assertNotIn("gatewayToken", doctor_source)
        self.assertNotIn('Authorization = "Bearer "', doctor_source)
        self.assertNotIn('id="gatewayToken"', self.html)
        self.assertIn("La chat demo pubblica non richiede un token personale", self.html)

    def test_insecure_gateway_url_is_not_restored_from_storage(self):
        self.assertIn("isSafeRemoteGateway", self.html)
        self.assertIn("localStorage.removeItem('equai.gatewayUrl')", self.html)

    def test_html_loads_required_client_scripts(self):
        for name in ("app.js", "avatar.js", "avatar-3d.js", "doctor.js", "device-capabilities.mjs", "p2p.mjs"):
            self.assertIn(name, self.html)

    def test_mobile_layout_tracks_viewport_and_keyboard(self):
        source = (MOBILE / "styles.css").read_text(encoding="utf-8")
        self.assertIn("--app-viewport-height", source)
        self.assertIn("body.keyboard-open .avatar-panel", source)
        self.assertIn("body.keyboard-open .conversation", source)
        self.assertIn("window.visualViewport", self.html)
        self.assertIn("updateMobileViewport", self.html)

    def test_drawers_are_accessible_and_trap_focus(self):
        for drawer_id in ("settingsDrawer", "doctorDrawer", "projectManagerDrawer"):
            self.assertRegex(self.html, rf'<aside[^>]*id="{drawer_id}"[^>]*role="dialog"')
            self.assertIn(f'id="{drawer_id}" role="dialog" aria-modal="true"', self.html)
        self.assertIn("aria-expanded", self.html)
        self.assertIn("event.key === 'Escape'", self.html)
        self.assertIn("event.key !== 'Tab'", self.html)
        self.assertIn("which.inert = false", self.html)
        self.assertIn("drawer.inert = true", self.html)
        self.assertIn("button.closest('.drawer')", self.html)
        self.assertIn("document.getElementById('openSettings')", self.html)

    def test_service_worker_only_caches_declared_static_assets(self):
        source = (MOBILE / "sw.js").read_text(encoding="utf-8")
        self.assertIn("STATIC_ASSET_PATHS", source)
        self.assertIn('request.headers.has("Authorization")', source)
        self.assertIn("!STATIC_ASSET_PATHS.has(url.pathname)", source)

    def test_primary_controls_have_event_wiring(self):
        sources = self.html + "\\n" + "\\n".join(
            (MOBILE / filename).read_text(encoding="utf-8")
            for filename in ("app.js", "avatar.js", "doctor.js", "project-manager.js", "device-capabilities.mjs")
        )
        for control_id in (
            "sendChat", "newConversation", "enableCloud", "dictate", "readReply",
            "stopSpeech", "avatarMode", "openSettings", "openDoctorFromSettings",
            "openProjectManager", "saveSettings", "runDoctor", "doctorAi",
            "doctorResetText", "doctorReload", "convert", "shortVibe",
            "rhythmVibe", "stopVibe", "pmRefresh", "pmAnalyze", "pmCreatePr",
            "openMedia", "requestLocation", "requestCamera", "requestBluetooth",
            "requestNfc", "inspectWifi", "requestMotion", "requestNotifications",
            "requestScreen", "requestUsb", "requestSerial", "requestHid", "requestMidi",
            "openP2P", "p2pCreateOffer", "p2pAcceptOffer", "p2pApplyAnswer",
            "p2pCopyCode", "p2pSend", "p2pDisconnect"
        ):
            with self.subTest(control=control_id):
                self.assertIn(f'"{control_id}"', sources)
                self.assertIn("addEventListener", sources)

    def test_mobile_tools_are_available_inside_settings_drawer(self):
        settings_start = self.html.index('id="settingsDrawer"')
        settings_end = self.html.index("</aside>", settings_start)
        tools_start = self.html.index('<details class="more-tools">')
        self.assertGreater(tools_start, settings_start)
        self.assertLess(tools_start, settings_end)
        self.assertNotIn('<details class="more-tools">', self.html[settings_end:])

    def test_mobile_layout_uses_compact_single_viewport_shell(self):
        source = (MOBILE / "styles.css").read_text(encoding="utf-8")
        self.assertIn("--topbar-height:calc(64px + env(safe-area-inset-top,0px))", source)
        self.assertIn("height:var(--app-viewport-height,100dvh)", source)
        self.assertIn("body{height:100%;min-height:0;overflow:hidden}", source)
        self.assertIn(".round-tool{width:44px;height:44px;min-width:44px;min-height:44px}", source)


if __name__ == "__main__":
    unittest.main()
