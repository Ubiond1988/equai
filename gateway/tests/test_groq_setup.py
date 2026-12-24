import json
import unittest
from io import BytesIO
from unittest.mock import patch

from gateway.start_groq_windows import build_provider_config, fetch_groq_models


class GroqSetupTests(unittest.TestCase):
    @patch("gateway.start_groq_windows.urllib.request.urlopen")
    def test_fetch_models_returns_sorted_unique_ids(self, urlopen):
        payload = {
            "data": [
                {"id": "z-model"},
                {"id": "a-model"},
                {"id": "z-model"},
                {"name": "missing-id"},
                "invalid",
            ]
        }
        urlopen.return_value = BytesIO(json.dumps(payload).encode("utf-8"))

        self.assertEqual(fetch_groq_models("secret"), ["a-model", "z-model"])
        request = urlopen.call_args.args[0]
        self.assertEqual(request.full_url, "https://api.groq.com/openai/v1/models")
        self.assertEqual(request.get_header("Authorization"), "Bearer secret")

    @patch("gateway.start_groq_windows.urllib.request.urlopen")
    def test_fetch_models_rejects_unexpected_payload(self, urlopen):
        urlopen.return_value = BytesIO(b'{"models": []}')
        with self.assertRaises(SystemExit):
            fetch_groq_models("secret")

    def test_provider_config_contains_only_selected_model(self):
        config = json.loads(build_provider_config("chosen-model", "2026-12-24"))
        self.assertEqual(len(config), 1)
        self.assertEqual(config[0]["id"], "groq")
        self.assertEqual(config[0]["models"], [{
            "id": "chosen-model",
            "free": True,
            "verified_on": "2026-12-24",
        }])
        self.assertNotIn("secret", json.dumps(config))


if __name__ == "__main__":
    unittest.main()
