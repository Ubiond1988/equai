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


if __name__ == "__main__":
    unittest.main()
