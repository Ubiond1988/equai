"""Offline unit tests for the EquaAI development Gateway."""
import json
import os
import unittest
from unittest.mock import patch

from gateway import server


class GatewayConfigTests(unittest.TestCase):
    def test_provider_loader_accepts_only_https_and_configured_free_models(self):
        config = [
            {"id": "safe-provider", "base_url": "https://api.example.test/v1",
             "api_key_env": "EQUAAI_TEST_PROVIDER_KEY",
             "models": [{"id": "free-model", "free": True, "verified_on": "2026-12-22"},
                        {"id": "paid-model", "free": False}]},
            {"id": "insecure-provider", "base_url": "http://insecure.example.test/v1",
             "api_key_env": "EQUAAI_TEST_PROVIDER_KEY",
             "models": [{"id": "must-not-load", "free": True}]},
        ]
        with patch.dict(os.environ, {"EQUAAI_PROVIDERS": json.dumps(config),
                                     "EQUAAI_TEST_PROVIDER_KEY": "fake-test-secret"}, clear=False):
            providers = server.load_providers()
        self.assertEqual(len(providers), 1)
        self.assertEqual(providers[0]["provider"], "safe-provider")
        self.assertEqual(providers[0]["model"], "free-model")
        self.assertEqual(providers[0]["api_key"], "fake-test-secret")

    def test_provider_loader_returns_empty_without_key(self):
        config = [{"id": "provider", "base_url": "https://api.example.test/v1",
                   "api_key_env": "EQUAAI_MISSING_TEST_KEY",
                   "models": [{"id": "free-model", "free": True}]}]
        with patch.dict(os.environ, {"EQUAAI_PROVIDERS": json.dumps(config)}, clear=False):
            os.environ.pop("EQUAAI_MISSING_TEST_KEY", None)
            self.assertEqual(server.load_providers(), [])

    def test_provider_configuration_must_be_an_array(self):
        with patch.dict(os.environ, {"EQUAAI_PROVIDERS": "{}"}, clear=False):
            with self.assertRaises(RuntimeError):
                server.load_providers()

    def test_authorization_rejects_missing_or_wrong_token(self):
        handler = object.__new__(server.Handler)
        with patch.object(server, "TOKEN", "expected-token"):
            handler.headers = {"Authorization": "Bearer wrong-token"}
            self.assertFalse(handler.authorized())
            handler.headers = {}
            self.assertFalse(handler.authorized())
            handler.headers = {"Authorization": "Bearer expected-token"}
            self.assertTrue(handler.authorized())

    def test_rate_limit_blocks_requests_after_configured_threshold(self):
        handler = object.__new__(server.Handler)
        handler.client_address = ("192.0.2.10", 12345)
        with patch.object(server, "_recent", {}):
            with patch.object(server, "MAX_REQUESTS_PER_WINDOW", 2):
                with patch.object(server.time, "time", return_value=1000.0):
                    self.assertFalse(handler.rate_limited())
                    self.assertFalse(handler.rate_limited())
                    self.assertTrue(handler.rate_limited())


if __name__ == "__main__":
    unittest.main()
