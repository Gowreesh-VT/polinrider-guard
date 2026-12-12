# Detection rules

Every finding has a rule name, a severity and the evidence (file, line shape, branch). Severity decides the verdict:
**high** = infected, **medium** = suspicious, **low** = informational (shown, never counted).

## Repository rules

| Rule | Looks for | Severity |
|---|---|---|
| `padded-payload` | Code placed after 80+ spaces on a line (hiding it off-screen), or ~30 KB lines in config files | high |
| `init-file` | A hidden `init` (or `service`) file that a script runs with `node init` / `node service` | high |
| `package-hook` | `node init &&` or `node service &&` (or similar loader) in package.json scripts | high |
| `package-scripts` | Loader-shaped lifecycle scripts (high); unknown lifecycle scripts, review/dep-from-URL (low) | high / low |
| `vscode-autorun` | `.vscode/tasks.json` task that runs when the folder opens, or `task.allowAutomaticTasks` | high |
| `decode-exec` / `env-loader` | Base64 or environment-variable decoded and passed to `eval`/`Function`/`exec` (`atob(process.env.AUTH_API_KEY)` style) | high |
| `env-loader-key` | The loader's key set in a `.env` file | high |
| `python-chain-loader` | The Python variant: a `.py` module that reads a blockchain transaction (Ethereum, Tron, Aptos, Etherscan or BscScan APIs), decodes its input and runs it with `node` (or contains the known wallet address). Cleaned by deleting a module that holds only the loader and the `import <package>.<module>` line that triggers it; other uses are left for a human | high |
| `chain-loader` | A JavaScript/TypeScript file that reads from a blockchain API (Ethereum, Tron, Aptos, Etherscan, BscScan), including names hidden as base64, and also runs code (`eval`, `new Function`, `vm`) in the same file. Reported for a person to review; not edited automatically | high |
| `gradle-loader` | A `build.gradle(.kts)` / `settings.gradle(.kts)` task that starts node in the background (`nohup node`, `Start-Process node`), and the build step that waits for it. Reported for a person to review; not edited automatically | high |
| `gitignore-config-bat` | `config.bat` or the dropper script name hidden in `.gitignore` | medium |
| `dropper-file` | Known dropper filenames present in the tree | high |
| `fake-binary` | A "font" or media file (.woff2, .ttf, .orc ...) that is really script text | high |
| `media-trailing-code` / `media-check` | Code appended after a real media file's end, or a known marker inside one | high |
| `known-signature` | Exact payload markers from reported samples (skips prose and `.gitignore`) | high |
| `known-bad-package` | Reported malicious npm names in dependencies | high |
| `eval-network` | `eval` of data fetched from the network | medium |
| `credential-access` | Reading browser stores, keychains or wallets | medium |
| `shell-download-exec` | `curl … | sh` style chains; strong forms high, plain installers low | high / low |
| `git-amend-force-push` | Scripts that amend the last commit and force-push (the spreading mechanism) | high in scripts, low in source |
| `suspicious-endpoint` | Paste/file-host endpoints used by samples | low |
| `devcontainer-hook`, `workflow-pr-target` | Hooks that run code automatically | low |
| `obfuscated` | Heavily obfuscated code | medium |

Fixture/test/example folders cap some rules to low. Vendored and bundled paths (`node_modules`, `vendor`, `venv`, `dist` ...)
are only checked for exact signatures.

## History scan

`git log -S` over all refs for known markers finds malware that was added and later removed. A trace in old commits
whose current files are clean is reported as history only: the repo is clean now, but anything that ran from it may
have been exposed. `folderOpen`, `allowAutomaticTasks` and `AUTH_API_KEY` also appear in normal projects, so they are
listed only when a more specific marker is in the same repo's history. Disable with `--no-history`.

## Computer checks (`polinrider-guard host`)

Hidden `~/.node_modules`; `node` processes whose own command is a font/`init` file; connections to reported IPs
(medium, because the addresses are secondhand); launchd, cron, systemd, Windows Run keys, scheduled tasks and shell
profiles that download and run code; dropper files, hidden dropper folders (`~/.n2`, `~/.npl`, `~/.pyp`, `~/.sysinfo`, `~/.nlp`; medium, unverified) and shell history lines tied to the malware (medium); VS Code automatic tasks; globally installed reported npm packages;
infected project folders. A separate list shows credentials a stealer could have read.

Verdict: **likely infected** needs a host-level high finding. Infected projects alone do not make the machine
"compromised", but should be cleaned.

## Indicators and how sure they are

- npm packages: `tailwind-mainanimation`, `tailwindcss-style-animate`, `tailwind-autoanimation`, `tailwind-animationbased`,
  `tailwindcss-typography-style`, `tailwindcss-style-modify` (now registry security stubs) and `tailwindcss-animate-style`
  (unpublished). Checked against the npm registry. Legitimate look-alikes (`tailwindcss-animate`, `tailwindcss-typography`) are excluded.
- IP addresses: from public reports, not independently verified. The command-and-control address differs between victims, so match behaviour, not one IP.

## Scanning this repository

The rule definitions (`src/core/rules`, `src/sources/history.ts`) and tests quote the indicators they detect, so
`polinrider-guard scan` on this repo reports findings in those files. They are not malware. We deliberately have no
"ignore me" marker, because malware could add one too.
