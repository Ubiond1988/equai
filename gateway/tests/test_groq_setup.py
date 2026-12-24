import json
import unittest
from io import BytesIO
from unittest.mock import patch

from gateway.start_groq_windows import (
    build_provider_config,
    fetch_groq_models,
)
from gateway.server import load_providers


class GroqSetupTests(unittest.TestCase):
    @patch("gateway.start_groq_windows.urllib.request.urlopen")
    def test_fetch_models_returns_sorted_unique_trimmed_ids(self, urlopen):
        payload = {
            "data": [
                {"id": "z-model"},
                {"id": " a-model "},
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
        self.assertEqual(urlopen.call_args.kwargs["timeout"], 20)

    @patch("gateway.start_groq_windows.urllib.request.urlopen")
    def test_fetch_models_rejects_unexpected_payload(self, urlopen):
        urlopen.return_value = BytesIO(b'{"models": []}')
        with self.assertRaises(SystemExit):
            fetch_groq_models("secret")

    @patch("gateway.start_groq_windows.urllib.request.urlopen", side_effect=OSError("socket read failed"))
    def test_fetch_models_handles_os_error(self, _urlopen):
        with self.assertRaisesRegex(SystemExit, "Impossibile verificare Groq"):
            fetch_groq_models("secret")

    @patch("gateway.start_groq_windows.urllib.request.urlopen", side_effect=TimeoutError())
    def test_fetch_models_handles_timeout(self, _urlopen):
        with self.assertRaisesRegex(SystemExit, "Impossibile verificare Groq"):
            fetch_groq_models("secret")

    @patch("gateway.start_groq_windows.urllib.request.urlopen", side_effect=__import__("urllib.error").error.URLError("offline"))
    def test_fetch_models_handles_url_error(self, _urlopen):
        with self.assertRaisesRegex(SystemExit, "Impossibile verificare Groq"):
            fetch_groq_models("secret")

    def test_fetch_models_rejects_empty_key_before_network(self):
        with patch("gateway.start_groq_windows.urllib.request.urlopen") as urlopen:
            with self.assertRaises(SystemExit):
                fetch_groq_models(" ")
            urlopen.assert_not_called()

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

    def test_provider_config_rejects_empty_model(self):
        with self.assertRaises(ValueError):
            build_provider_config(" ", "2026-12-24")

    def test_provider_config_is_consumed_by_gateway_loader(self):
        config = build_provider_config("chosen-model", "2026-12-24")
        with patch.dict("os.environ", {
            "EQUAAI_PROVIDERS": config,
            "EQUAAI_GROQ_API_KEY": "test-secret",
        }, clear=False):
            providers = load_providers()
        self.assertEqual(len(providers), 1)
        self.assertEqual(providers[0]["provider"], "groq")
        self.assertEqual(providers[0]["model"], "chosen-model")
        self.assertEqual(providers[0]["api_key"], "test-secret")


if __name__ == "__main__":
    unittest.main()
