# Identify the project behind a local TCP port

**Which project owns port 3000 on my Mac?** In PortWatchX 0.2.0, run `portwatchx ls` if already installed. Find the exact port in the table, then read its process, PID and project. Unlike a process name, the directory helps distinguish two repositories that both run Node.js or Python. Linux supports the CLI; the menu bar is macOS-only. Windows is not supported by this release.

**Why might a row be missing?** The default view filters likely development services. Try `portwatchx ls --all` to see all visible local TCP listeners. A listener might have exited, might not be visible to this account, or may be inside another environment. No row is not proof a port is free.

**What does Project mean?** It is an inferred directory, not verified ownership. The scanner walks from the process working directory looking for markers such as a Git directory or a package manifest; it can fall back to the starting directory. If the process has no visible working directory, do not guess a repository. If separate rows match, report the ambiguity.

**Can an agent automate this?** `ls` in the published 0.2.0 CLI prints a human-readable table. Do not assume a JSON output contract or an MCP server. Ask before installing packages or changing machine state. Report only the requested row, not the machine's entire process inventory. The example image uses only the isolated demo process, not a developer's live workspace.

**Why do two version numbers differ?** The 0.2.0 npm release currently prints 0.1.0 for `portwatchx --version`. For an installed global package use `npm ls -g portwatchx --depth=0` to check its package version.

**用中文理解：** 遇到“端口 3000 被占用”时，仅知道进程叫 node 还不够。先查看同一行中的端口、进程和项目目录，再决定要不要操作。项目目录是推断，不确定时应明确说不确定；不要自动杀进程。

[CLI code for the published package](https://github.com/isS/portwatchx/blob/bd29476d4eb5f8f68601ce4b966eb7e077851d5a/src/cli.ts) · [Directory detection](https://github.com/isS/portwatchx/blob/bd29476d4eb5f8f68601ce4b966eb7e077851d5a/src/scanner.ts) · [npm package metadata](https://registry.npmjs.org/portwatchx/0.2.0)
