ARG READER_IMAGE=ghcr.io/jina-ai/reader:oss
FROM ${READER_IMAGE}
COPY index.html reader.css reader.js server.mjs /local/
CMD ["/local/server.mjs"]
