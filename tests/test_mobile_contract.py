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
        html_ids = set(re.findall(r'\bid="([^"]+)"', self.html))
        missing = []
        for filename in ("app.js", "avatar.js", "avatar-3d.js", "doctor.js"):
            source = (MOBILE / filename).read_text(encoding="utf-8")
            refs = re.findall(r"""getElementById\(["']([^"']+)["']\)""", source)
            refs += re.findall(r"""\$\(["']([^"']+)["']\)""", source)
            missing.extend(f"{filename}: #{item}" for item in refs if item not in html_ids)
        self.assertEqual([], missing, "JavaScript refers to missing HTML elements")

    def test_service_worker_precache_files_exist(self):
        source = (MOBILE / "sw.js").read_text(encoding="utf-8")
        match = re.search(r"const APP_SHELL = \[(.*?)\]\s*(?:\.map\(appAsset\))?;", source, re.S)
        self.assertIsNotNone(match, "APP_SHELL list not found")
        paths = re.findall(r"""["'](\./[^"']+)["']""", match.group(1))
        self.assertTrue(paths, "APP_SHELL is empty")
        missing = [
            item for item in paths
            if not (MOBILE / urlsplit(item).path.removeprefix("./")).is_file()
        ]
        self.assertEqual([], missing, "Service worker precaches missing files")

        stylesheet = re.search(
            r'<link\s+rel="stylesheet"\s+href="([^"]+)"', self.html
        )
        self.assertIsNotNone(stylesheet, "Mobile stylesheet link not found")
        expected_css = urlsplit(stylesheet.group(1))
        precache_urls = {
            (urlsplit(item).path.removeprefix("./"), urlsplit(item).query)
            for item in paths
        }
        expected_url = (
            expected_css.path.removeprefix("./"),
            expected_css.query,
        )
        self.assertIn(
            expected_url, precache_urls,
            "The exact versioned stylesheet URL must be precached for offline use",
        )
        self.assertIn("STATIC_ASSET_PATHS", source)
        self.assertIn('const CACHE = "equai-mobile-v6";', source)
        self.assertIn(
            "if (!STATIC_ASSET_PATHS.has(url.pathname) || request.headers.has(\"Authorization\")) return;",
            source,
            "The service worker must not cache API or authenticated responses",
        )

    def test_stylesheet_defines_the_mobile_interface(self):
        source = (MOBILE / "styles.css").read_text(encoding="utf-8")
        for selector in (".topbar", ".experience", ".avatar-stage", ".conversation", ".drawer"):
            with self.subTest(selector=selector):
                self.assertIn(selector, source)
        self.assertIn("@media(max-width:760px)", source)


    def test_mobile_layout_tracks_visible_viewport_and_keyboard(self):
        stylesheet = (MOBILE / "styles.css").read_text(encoding="utf-8")
        self.assertIn("--app-viewport-height", stylesheet)
        self.assertRegex(stylesheet, r"body\.keyboard-open \.avatar-panel\s*\{\s*display:\s*none;?\s*\}")
        self.assertIn("body.keyboard-open .conversation", stylesheet)
        self.assertIn("@media(max-height:700px) and (max-width:760px)", stylesheet)
        self.assertIn("min-height:0", stylesheet)

        self.assertIn("interactive-widget=resizes-content", self.html)
        self.assertIn("window.visualViewport", self.html)
        self.assertIn('classList.add("keyboard-open")', self.html)

    def test_android_chat_declares_remote_consent(self):
        source = (MOBILE / "app.js").read_text(encoding="utf-8")
        self.assertRegex(source, r"allow_remote\s*:\s*true")
        self.assertNotIn("127.0.0.1:8787", source)

    def test_mobile_gateway_requires_https_and_rejects_unsafe_urls(self):
        app_source = (MOBILE / "app.js").read_text(encoding="utf-8")
        doctor_source = (MOBILE / "doctor.js").read_text(encoding="utf-8")
        self.assertIn('url.protocol !== "https:"', app_source)
        self.assertIn("url.username || url.password || url.search || url.hash", app_source)
        self.assertIn("isMobileDevice", doctor_source)
        self.assertIn("localhost e 127.0.0.1 indicano questo telefono", doctor_source)

    def test_insecure_gateway_url_is_not_restored_from_storage(self):
        self.assertIn("isSafeRemoteGateway", self.html)
        self.assertIn("localStorage.removeItem('equai.gatewayUrl')", self.html)

    def test_html_loads_required_client_scripts(self):
        for name in ("app.js", "avatar.js", "avatar-3d.js", "doctor.js"):
            self.assertIn(name, self.html)


if __name__ == "__main__":
    unittest.main()
