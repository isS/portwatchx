# Install PortWatchX or run a one-time port lookup

For the public npm package `portwatchx@0.2.1` on macOS or Linux, verify Node.js 20+ and `lsof` first. If the CLI is already installed, run `portwatchx ls`. A listing or a "No dev services" result completes the read-only lookup.

If it is not installed, ask whether the user wants a one-off npm run (`npx portwatchx@0.2.1 ls`) or a global install (`npm install -g portwatchx@0.2.1`). Do not use sudo. Do not start a service or install a login item as a side effect of inspecting a port. The optional macOS `portwatchx tray --install` persists after login and requires a separate request for that behavior.

If a command fails or the project is unknown, tell the user which step failed; do not alter another process to make the check pass. [Usage and limitations](./docs/port-owner.md).
