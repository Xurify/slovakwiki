# A linked worktree starts without the gitignored .env, so an agent working in one could not
# reach R2, ElevenLabs or the public audio host, and reported them as blocked. Runs on install.
[ -f .env ] && exit 0
MAIN="$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")"
if [ -f "$MAIN/.env" ]; then
  cp "$MAIN/.env" .env
  echo "link-env: copied .env from $MAIN"
fi
exit 0
