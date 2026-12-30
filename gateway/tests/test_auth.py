import http.client
import sys
import threading
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server  # noqa: E402


class AuthTests(unittest.TestCase):
    def setUp(self):
        self.old_token, server.TOKEN = server.TOKEN, "test-token"
        server._recent.clear()
        self.httpd = server.ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()

    def tearDown(self):
        self.httpd.shutdown()
        self.httpd.server_close()
        server.TOKEN = self.old_token
        server._recent.clear()

    def post(self, auth):
        conn = http.client.HTTPConnection(*self.httpd.server_address, timeout=5)
        conn.request("POST", "/v1/chat/completions", headers={"Authorization": auth})
        status = conn.getresponse().status
        conn.close()
        return status

    def test_non_ascii_token_gets_401(self):
        self.assertEqual(self.post("Bearer \\u00e8"), 401)

    def test_failed_attempts_are_limited(self):
        limit = server.MAX_REQUESTS_PER_WINDOW
        statuses = [self.post("Bearer no") for _ in range(limit + 1)]
        self.assertEqual(statuses, [401] * limit + [429])


if __name__ == "__main__":
    unittest.main()
