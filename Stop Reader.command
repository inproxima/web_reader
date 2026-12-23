#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
docker compose stop
