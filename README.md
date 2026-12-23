# Local Reader

Open [Reader](http://127.0.0.1:3000/), paste a public web page or PDF URL, and choose **Read**. Select Markdown or JSON to copy or download the result. Under **Options**, use Browser for pages that depend on JavaScript, or enter a CSS selector such as `article` to extract a specific section.

## Running it on this Mac

Double-click **Start Reader.command** in Finder to start Docker Desktop, wait for Reader and open the page. **Stop Reader.command** stops just this project. When left running, both containers restart with Docker. You can close the tab without stopping Reader.

From a terminal in this directory, with Docker Desktop running, use these commands.

```sh
docker compose up -d --build --wait
docker compose ps
docker compose stop
```

The first command also rebuilds the interface after edits. To use another port, run `READER_PORT=3100 docker compose up -d --wait` and visit http://127.0.0.1:3100/. Use the same port when calling the API or running the tests.

## API

Prepend `http://127.0.0.1:3000/` to the full URL. Keep the quotation marks in shell commands so query strings stay intact.

```sh
curl -fsS 'http://127.0.0.1:3000/https://github.com/jina-ai/reader'
```

The default output includes the title, source URL and Markdown. For structured output, request JSON. The Markdown body is in `data.content`.

```sh
curl -fsS -H 'Accept: application/json' \
  -H 'X-Engine: browser' -H 'X-Retain-Images: none' \
  'http://127.0.0.1:3000/https://example.com/'
```

For URLs with a fragment such as `#/route`, send a POST to the root. Form data and JSON both work.

```sh
curl -fsS --data-urlencode 'url=https://example.com/#/route' http://127.0.0.1:3000/
curl -fsS -H 'Content-Type: application/json' \
  -d '{"url":"https://example.com/"}' http://127.0.0.1:3000/
```

See the option list in [web/server.mjs](web/server.mjs) and the [upstream header guide](https://github.com/jina-ai/reader#using-request-headers). Only the listed options are forwarded. HTML output is served as plain text. Direct file uploads and account-based features are outside this interface.

## Scope and privacy

- Uses the official [Jina Reader OSS](https://github.com/jina-ai/reader/tree/a9c8d46c1e4f8a2f4a4fe19e0f154c115d2aa974) crawl service, pinned by digest in [compose.yaml](compose.yaml). No API key, cloud cache or hosted search backend is configured.
- Only the local gateway publishes a port, bound to 127.0.0.1. Any local program can use it. Keep it private and use it for public URLs you trust.
- The container contacts target websites over the internet. Sites can block requests or require sign-in. Reader does not use your normal browser session. The interface keeps no reading history, but Docker logs can include URLs. Avoid links with secrets.
- Use `curl -fsS http://127.0.0.1:3000/health` to check readiness. For diagnostics run `docker compose logs --tail=50`. To repeat the five checks, run `node --test smoke.mjs` with Node 22+ and an internet connection. The live tests depend on example.com and W3C sample content.
