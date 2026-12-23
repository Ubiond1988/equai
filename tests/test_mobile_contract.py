from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]
MOBILE = ROOT / "mobile"


class MobileContractTests(unittest.TestCase):
    def setUp(self):
        self.html = (MOBILE / "index.html").read_text(encoding="utf-8")

    def test_javascript_dom_ids_exist(self):
        html_ids = set(re.findall(r'\\bid=["\\']([^"\\']+)["\\']', self.html))
        missing = []
        for filename in ("app.js", "avatar.js", "avatar-3d.js", "doctor.js"):
            source = (MOBILE / filename).read_text(encoding="utf-8")
            refs = re.findall(r'getElementById\\(["\\']([^"\\']+)["\\']\\)', source)
            refs += re.findall(r'\\$\\(["\\']([^"\\']+)["\\']\\)', source)
            missing.extend(f"{filename}: #{item}" for item in refs if item not in html_ids)
        self.assertEqual([], missing, "JavaScript refers to missing HTML elements")

    def test_service_worker_precache_files_exist(self):
        source = (MOBILE / "sw.js").read_text(encoding="utf-8")
        match = re.search(r"const APP_SHELL = \\[(.*?)\\];", source, re.S)
        self.assertIsNotNone(match, "APP_SHELL list not found")
        paths = re.findall(r'["\\'](\\./[^"\\']+)["\\']', match.group(1))
        self.assertTrue(paths, "APP_SHELL is empty")
        missing = [item for item in paths if not (MOBILE / item.removeprefix("./")).is_file()]
        self.assertEqual([], missing, "Service worker precaches missing files")

    def test_android_chat_declares_remote_consent(self):
        source = (MOBILE / "app.js").read_text(encoding="utf-8")
        self.assertRegex(source, r"allow_remote\\s*:\\s*true")
        self.assertNotIn("127.0.0.1:8787", source)

    def test_html_loads_required_client_scripts(self):
        for name in ("app.js", "avatar.js", "avatar-3d.js", "doctor.js"):
            self.assertIn(name, self.html)


if __name__ == "__main__":
    unittest.main()
