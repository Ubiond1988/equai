"""HTTP-level smoke tests for the development Gateway; no real provider calls."""
import json
import threading
import unittest
from http.server import ThreadingHTTPServer
from unittest.mock import patch
from urllib.request import Request, urlopen
from urllib.error import HTTPError

from gateway import server


class GatewayHTTPTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        cls.thread = threading.Thread(target=cls.httpd.serve_forever, daemon=True)
        cls.thread.start()
        cls.base = "http://127.0.0.1:%s" % cls.httpd.server_address[1]

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()
        cls.thread.join(timeout=2)

    def get_json(self, path):
        with urlopen(self.base + path, timeout=2) as response:
            return response.status, json.loads(response.read().decode("utf-8"))

    def test_health_endpoint_reports_service_uptime(self):
        status, payload = self.get_json("/health")
        self.assertEqual(status, 200)
        self.assertTrue(payload["ok"])
        self.assertGreaterEqual(payload["uptime_seconds"], 0)
        self.assertIn("timestamp", payload)

    def test_readiness_is_unavailable_without_provider(self):
        with patch.object(server, "load_providers", return_value=[]):
            with self.assertRaises(HTTPError) as caught:
                self.get_json("/readyz")
        self.assertEqual(caught.exception.code, 503)

    def test_readiness_is_ok_with_configured_provider(self):
        fake = [{"provider": "test", "model": "free-test", "verified_on": "today"}]
        with patch.object(server, "load_providers", return_value=fake):
            status, payload = self.get_json("/readyz")
        self.assertEqual(status, 200)
        self.assertEqual(payload["configured_free_models"], 1)

    def test_chat_endpoint_rejects_missing_token(self):
        request = Request(self.base + "/v1/chat/completions",
                          data=b'{"messages":[{"role":"user","content":"hello"}]}',
                          headers={"Content-Type": "application/json"}, method="POST")
        with patch.object(server, "TOKEN", "test-token"):
            with self.assertRaises(HTTPError) as caught:
                urlopen(request, timeout=2)
        self.assertEqual(caught.exception.code, 401)


    def test_chat_endpoint_rejects_missing_per_request_consent(self):
        request = Request(
            self.base + "/v1/chat/completions",
            data=b'{"messages":[{"role":"user","content":"hello"}]}',
            headers={
                "Content-Type": "application/json",
                "Authorization": "Bearer test-token",
            },
            method="POST",
        )
        with patch.object(server, "TOKEN", "test-token"), \
             patch.object(server, "load_providers") as provider_loader:
            with self.assertRaises(HTTPError) as caught:
                urlopen(request, timeout=2)
        self.assertEqual(caught.exception.code, 403)
        provider_loader.assert_not_called()

    def test_chat_request_routes_to_mock_provider_and_returns_answer(self):
        """Exercise the full HTTP-to-provider adapter path without a live API."""
        upstream_payload = {
            "id": "chatcmpl-test",
            "choices": [{
                "index": 0,
                "message": {"role": "assistant", "content": "Ciao da EquaAI"},
                "finish_reason": "stop",
            }],
        }

        class FakeResponse:
            def __enter__(self):
                return self

            def __exit__(self, exc_type, exc_value, traceback):
                return False

            def read(self):
                return json.dumps(upstream_payload).encode("utf-8")

        fake_provider = [{
            "provider": "mock-community",
            "base_url": "https://mock-provider.example/v1",
            "api_key": "test-secret",
            "model": "mock-free-model",
            "verified_on": "test",
        }]
        request_body = json.dumps({
            "messages": [{"role": "user", "content": "Ciao"}],
            "model": "automatic",
            "allow_remote": True,
        }).encode("utf-8")
        request = Request(
            self.base + "/v1/chat/completions",
            data=request_body,
            headers={
                "Content-Type": "application/json",
                "Authorization": "Bearer test-token",
            },
            method="POST",
        )

        with patch.object(server, "TOKEN", "test-token"), \
             patch.object(server, "load_providers", return_value=fake_provider), \
             patch.object(server.urllib.request, "urlopen", return_value=FakeResponse()) as upstream:
            with urlopen(request, timeout=2) as response:
                status = response.status
                payload = json.loads(response.read().decode("utf-8"))

        self.assertEqual(status, 200)
        self.assertEqual(payload["choices"][0]["message"]["content"], "Ciao da EquaAI")
        self.assertEqual(payload["equai_routing"]["selection"], "automatic")
        self.assertEqual(payload["equai_routing"]["provider"], "mock-community")
        self.assertEqual(payload["equai_routing"]["model"], "mock-free-model")
        self.assertEqual(upstream.call_count, 1)

        forwarded = upstream.call_args.args[0]
        self.assertEqual(forwarded.full_url, "https://mock-provider.example/v1/chat/completions")
        self.assertEqual(forwarded.get_header("Authorization"), "Bearer test-secret")
        forwarded_body = json.loads(forwarded.data.decode("utf-8"))
        self.assertEqual(forwarded_body["model"], "mock-free-model")
        self.assertEqual(forwarded_body["messages"][0]["content"], "Ciao")
        self.assertFalse(forwarded_body["stream"])


if __name__ == "__main__":
    unittest.main()
