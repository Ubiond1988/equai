# Hybrid chat: local Ollama and Gateway

The mobile client can send chat completions to an OpenAI-compatible Ollama endpoint or to the EquaAI Gateway. Ollama is preferred by default. A Gateway request is added to the route list only when the user explicitly enables cloud consent and supplies a Gateway token. The token is sent only in the Gateway `Authorization` header; provider API keys remain server-side.

Each route has a 30-second timeout. Network errors, non-success HTTP responses, invalid/empty completions and timeouts allow the next authorized route to be tried. If all routes fail, the failed user message remains visible but is removed from conversation context so it is not replayed as a successful turn. Remote error bodies are not shown in the UI.

## Safety and limitations

- Do not expose Ollama's port 11434 or the included development Gateway publicly. The Gateway binds to `127.0.0.1` and remains a local prototype.
- For a phone or remote browser, use a private, authenticated HTTPS endpoint; `127.0.0.1` on Android refers to the phone.
- These automated tests use mocked browser requests and offline local Gateway tests. They do not prove connectivity to an installed Ollama model or a deployed cloud service.

Run the hybrid client tests with `node --test mobile/tests/*.test.js`; the preview GitHub Actions workflow runs them together with the Gateway tests.
