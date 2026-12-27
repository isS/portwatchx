# portwatchx

> See which local dev project is using each TCP port on your machine.

[![CI](https://github.com/isS/portwatchx/actions/workflows/ci.yml/badge.svg)](https://github.com/isS/portwatchx/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

Running several Node / Python projects at once and forgetting which port belongs to which? **portwatchx** is a small, fast local dashboard that lists listening ports, the owning process, and — most importantly — the project directory on disk.

## Which project is using port 3000?

When a local server reports `EADDRINUSE`, the process name alone may not help: two different repositories can both appear as `node`. PortWatchX combines local TCP listener information with the process working directory and project markers. It reports the owner your account can see; a directory it cannot establish is not proof that a port is free.

### Try the CLI once (no background service)

Requires Node.js 20+ and `lsof`. On macOS or Linux:

```sh
npx portwatchx@0.2.0 ls
```

npm may prompt to download the package. The `ls` command prints a table and exits; it does not start the dashboard, install a login item or stop a process. Find your port in the **Port** column, then check **Process**, **PID** and **Project** on the same row. The default list shows likely development services. Use `npx portwatchx@0.2.0 ls --all` for all visible TCP listeners.

![PortWatchX CLI output for a local demo web server, limited to the test process](./assets/cli-port-owner-demo.png)

### For coding agents

Start with a read-only question, not an instruction to free a port:

> Which local project is listening on port 3000? If PortWatchX is installed, use its ls command and report only the matching process, PID and project name. If you cannot determine the owner, say so. Ask before installing anything. Do not stop or restart a process.

See the [agent usage notes](./docs/port-owner.md) for ambiguous results and the limits of the public CLI. Do not paste a raw process listing into a public ticket: other rows and command arguments may disclose local paths or credentials.

### Optional macOS menu bar

```sh
npm install -g portwatchx@0.2.0
portwatchx tray
```

The menu bar is optional. Only use `portwatchx tray --install` if you want a persistent macOS login item. `portwatchx tray --uninstall` removes that item. Neither is needed for the CLI check.

## Requirements

- **Node.js ≥ 20**
- **macOS** (full experience) or **Linux** (CLI only)
- `lsof` available in `$PATH` (standard on macOS; install via your package manager on Linux if missing)

Windows is not supported.

## Development

See [CONTRIBUTING.md](./CONTRIBUTING.md) for setup and workflow.

## License

[MIT](./LICENSE) — © PortwatchX contributors
