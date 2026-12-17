# Developer setup

This guide takes a fresh computer to a running development build of Investment Analysis Desktop (IAD), with Windows first and short notes for macOS and Linux. It follows the repository's own pins, so when a version here differs from a file, the file wins: [`.node-version`](../../.node-version), the `packageManager` and `engines` fields of [`package.json`](../../package.json), [`rust-toolchain.toml`](../../rust-toolchain.toml), [`src-tauri/uv-pin.json`](../../src-tauri/uv-pin.json) and the workflows in [`.github/workflows/`](../../.github/workflows/).

## What you need

| Tool                           | Version                                                         | Where the version comes from                                     |
| ------------------------------ | --------------------------------------------------------------- | ---------------------------------------------------------------- |
| Git                            | any recent                                                      |                                                                  |
| Node.js                        | 26.13.0 (`engines` accepts any 26.x)                            | `.node-version`, `package.json`                                  |
| pnpm                           | 12.16.1                                                         | `packageManager` in `package.json`                               |
| Rust (rustup)                  | 1.99.1 with `rustfmt` and `clippy`, installed by rustup itself  | `rust-toolchain.toml`                                            |
| Tauri system prerequisites     | MSVC build tools and WebView2 (Windows); see each system below  | [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) |
| `uv` and the engine checkout   | for the engine the development build runs; see [the engine](#the-engine-the-development-build-runs) | the engine repository's setup guide |

You do not install `uv` for IAD itself: `pnpm uv:fetch` downloads the pinned `uv` that Tauri bundles. You do need `uv` to install the engine from a checkout of the engine repository.

## Windows quick start: one script

On Windows, [`tools/setup/setup.ps1`](../../tools/setup/setup.ps1) does everything in the manual steps below. Install Git first if you have not (`winget install --id Git.Git -e`), clone this repository, open a new PowerShell in its folder, and run:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools\setup\setup.ps1
```

It checks each tool and installs only what is missing: Git, the C++ build tools (this asks for administrator approval and takes several minutes), Rust, `uv`, fnm with the Node version in `.node-version`, and the pnpm version in `package.json`. It then runs `pnpm install --frozen-lockfile` and `pnpm uv:fetch`, and clones the engine into a folder named `investment-analysis-engine` beside this repository when there is none, installs it and runs `ian about`. It stops with a message at the first step that fails. It is safe to run again after a fix.

Options: `-EnginePath` names an engine checkout you already have (for example `-EnginePath C:\Source\investment-analysis-engine`), and `-SkipEngine` leaves the engine out. When it finishes, open a new PowerShell and run `pnpm sandbox` as described in [Verify the setup](#verify-the-setup).

If the script cannot continue, the manual steps below say what each part does and how to do it by hand.

## Windows, step by step

Run these in PowerShell. Close and reopen PowerShell after installing a tool, so the new `PATH` takes effect. `winget` ships with current Windows 10 and 11.

### 1. Install the tools

```powershell
winget install --id Git.Git -e
winget install --id OpenJS.NodeJS.LTS -e
winget install --id Rustlang.Rustup -e
winget install --id astral-sh.uv -e
winget install --id Microsoft.VisualStudio.2022.BuildTools -e --override "--wait --passive --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
```

The Build Tools installer is large and can take several minutes. The `VCTools` workload is "Desktop development with C++": it provides the MSVC compiler, linker and a Windows SDK, which Rust needs to build the Tauri shell. If you already have Visual Studio 2022 or later with that workload, skip it.

Node 26 is the current LTS line, so `OpenJS.NodeJS.LTS` installs a 26.x release. Open a new PowerShell and check:

```powershell
node --version
```

It must print `v26.` followed by a minor version. A different major version fails `pnpm install` because of `engines`. To get exactly the version in `.node-version` (26.13.0), use fnm as described next.

#### Optional: install exactly the pinned Node version with fnm

[fnm](https://github.com/Schniz/fnm) installs Node versions side by side and reads `.node-version`, so it always selects the version this repository pins. If you use it, skip the `OpenJS.NodeJS.LTS` line above (or run `winget uninstall --id OpenJS.NodeJS.LTS` if Node is already installed that way, so the two do not compete). Run these in PowerShell:

```powershell
winget install --id Schniz.fnm -e
```

Open a new PowerShell. Then make fnm start with every PowerShell window. This creates your PowerShell profile file if it does not exist yet, and adds one line to it:

```powershell
if (-not (Test-Path $PROFILE)) { New-Item -ItemType File -Path $PROFILE -Force | Out-Null }
Add-Content -Path $PROFILE -Value 'fnm env --use-on-cd --shell powershell | Out-String | Invoke-Expression'
```

If PowerShell later reports that running scripts is disabled when it loads the profile, allow locally created scripts for your account once, then open a new PowerShell:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

Open a new PowerShell, change to the root of your IAD clone, and install and select the pinned version:

```powershell
fnm install
fnm use
node --version
```

If `fnm use` stops with `error: We can't find the necessary environment variables to replace the Node version`, fnm's startup line is not active in this PowerShell window: the profile step above was skipped, or this window was opened before it. Activate fnm in the current window, then check that the profile has the line, and repeat `fnm use`:

```powershell
fnm env --use-on-cd --shell powershell | Out-String | Invoke-Expression
Get-Content $PROFILE
fnm use
```

`Get-Content $PROFILE` must show the `fnm env` line. If it says the file does not exist or does not show the line, run the two profile commands above, then open a new PowerShell. (`fnm install` itself works without the profile; only `fnm use` and the `node` command depend on it.)

`fnm install` and `fnm use` read `.node-version` in the current folder, and `node --version` must print `v26.13.0`. Because of `--use-on-cd`, fnm switches to the pinned version by itself whenever you change into the IAD folder in a new PowerShell. To make it the default everywhere, run `fnm default 26.13.0`. Continue with [step 2](#2-install-pnpm); pnpm installed with npm belongs to the active Node version, so run `fnm use` in the IAD folder before using it. If you change Node versions, repeat the `npm install --global pnpm@12.16.1` command.

WebView2 is already part of Windows 11 and of current Windows 10. If the application window fails to open on an older Windows 10, install it with `winget install --id Microsoft.EdgeWebView2Runtime -e`.

### 2. Install pnpm

Node 26 no longer ships Corepack, so `corepack enable` does not work. Install the pinned pnpm with npm, which comes with Node:

```powershell
npm install --global pnpm@12.16.1
pnpm --version
```

The version must print `12.16.1`. If you get `pnpm : The term 'pnpm' is not recognized`, you skipped this step or are in a PowerShell opened before it; open a new one. If it is still not found, `npm config get prefix` prints the folder that must be on your `PATH` (normally `%APPDATA%\npm`).

### 3. Install the repository's dependencies

From the root of your IAD clone:

```powershell
pnpm install --frozen-lockfile
pnpm uv:fetch
```

`--frozen-lockfile` installs exactly what `pnpm-lock.yaml` records, as CI does. `pnpm uv:fetch` downloads the pinned `uv` into `src-tauri/binaries/`, checks its SHA-256 against `src-tauri/uv-pin.json` and puts it where Tauri's `externalBin` expects it. Tauri's build stops if that file is missing, so run it once per clone (and again after the pin changes).

### 4. Install the Rust toolchain

```powershell
rustup --version
cargo --version
```

Run both from the repository root. Because of `rust-toolchain.toml`, the first `cargo` command there downloads Rust 1.99.1 with `rustfmt` and `clippy`; that is expected and takes a minute. The default host must be the MSVC one: `rustc -vV` should show `host: x86_64-pc-windows-msvc` (or `aarch64-pc-windows-msvc` on an Arm laptop). If `rustup` asked you to choose an installation type, accept the default.

### 5. Install the engine and start the application

The desktop application is a front end for the Investment Analysis Engine (IAN). A development build does not install an engine for itself, so it needs an `ian` command; see [the engine](#the-engine-the-development-build-runs). With `ian` available:

```powershell
pnpm tauri dev
```

The first run compiles the Rust dependencies, which takes several minutes; later runs are fast. The application window opens when the build finishes, and the Vite dev server runs at `http://localhost:5173` (`pnpm tauri dev` starts it itself).

## The engine the development build runs

A development build (`pnpm tauri dev`) never installs its own engine. It runs the engine in this order, and uses the first that exists:

1. the file named by the environment variable `IAD_IAN_PATH` (an `.exe`, not a `.cmd` or `.bat` file),
2. `ian` on `PATH`,
3. `ian` in uv's command folder (`uv tool dir --bin`), which the engine's installer puts on `PATH`.

A development build starts that engine as its own child process (`ian serve`), which stops when the application closes.

A release build without `IAD_IAN_PATH` uses the engine service instead, which other applications share and which goes on running after the application closes. It installs the pinned engine release (`src-tauri/engine-pin.json`) into the shared folder `investment-analysis-engine-runtime` in the user's local application data, unless a newer engine is there already, which is why a release build needs no engine checkout. Its client token is in `engine-client.json` in the application's own local data folder.

To try the service in a development build, set `IAD_ENGINE` to `service`. The build then runs `ian service start` with the `ian` on `PATH`. Set the `IAN_CONFIG_DIR`, `IAN_DATA_DIR` and `IAN_LOG_DIR` folders as the engine's [AGENTS.md](https://github.com/PeterPontbriand/investment-analysis-engine/blob/main/AGENTS.md#10-os-shell--execution) says for manual runs, so the build never uses your real engine service. The application never changes the start at login on its own. Stop the service afterwards with `ian service stop` in the same PowerShell.

For development, install the engine from a checkout of the [engine repository](https://github.com/PeterPontbriand/investment-analysis-engine). Its own [Developer Setup](https://github.com/PeterPontbriand/investment-analysis-engine/blob/main/docs/project/DEVELOPER_SETUP.md) is the authority for the engine's tools and checks; this guide does not repeat it. In short, from the root of the engine clone:

```powershell
uv sync --frozen
uv run python -m scripts.install_command
```

The second command puts an `ian` command in uv's command folder. Open a new PowerShell afterwards and check:

```powershell
ian about
```

It prints the engine's version and the checkout it runs from. Details and troubleshooting for the command are in the engine's [Installation & Configuration Guide](https://github.com/PeterPontbriand/investment-analysis-engine/blob/main/docs/user/INSTALLATION.md).

The engine checkout should be at the commit IAD vendors, which `vendor/ian/SOURCE.md` names. `pnpm sandbox` (below) switches the checkout to that commit for you, and puts it back afterwards.

To use a specific `ian` instead of the one on `PATH`, set `IAD_IAN_PATH` for the current PowerShell and start the application from the same window. The file is in the folder that `uv tool dir --bin` prints:

```powershell
$bin = uv tool dir --bin
$env:IAD_IAN_PATH = Join-Path $bin 'ian.exe'
pnpm tauri dev
```

To point the engine at a different database than your own, the engine reads `IAN_DATABASE_URL`, `IAN_CONFIG_DIR`, `IAN_DATA_DIR` and `IAN_LOG_DIR` (the folders must be absolute paths). `pnpm sandbox` sets a throwaway database and three throwaway folders for you, so it never reads or changes your own users, workspaces, client tokens or settings.

The SEC asks every program that reads its filings to declare a name and email address. The application asks for it on first run and stores it in the engine's database; nothing in a development setup needs it set in the environment.

## Verify the setup

Run these from the IAD root, in this order. Each should end without an error:

```powershell
node --version
pnpm --version
pnpm typecheck
pnpm test
pnpm sandbox
```

- `pnpm test` runs the Vitest unit tests.
- `pnpm sandbox` creates a throwaway database with its own settings, data and log folders, switches the engine checkout to the vendored commit, starts `pnpm tauri dev` against it, and restores the checkout when you close the application. A window that opens and lists the watchlists Sandbox Empty, Sandbox Scratch and Sandbox Canada confirms Node, pnpm, Rust, the Tauri build, `uv` and the engine all work together.
- `pnpm gate:slice` is the routine check before a push, and `pnpm gate` is the full quality gate that CI runs; both are described in [AGENTS.md](../../AGENTS.md#verification). The full gate also installs Playwright's browsers and runs the Rust checks, so it needs everything above.

## macOS

- Install the Xcode Command Line Tools: `xcode-select --install`.
- Install Rust with `brew install rustup` followed by `rustup default stable`, or with the installer from <https://rustup.rs>; the repository's `rust-toolchain.toml` then selects 1.99.1.
- Install Node 26 with `brew install node@26`, or a version manager that reads `.node-version`, then `npm install --global pnpm@12.16.1`.
- Install `uv` with `brew install uv` and the engine as above, with `ian about` in a new terminal.
- Then `pnpm install --frozen-lockfile`, `pnpm uv:fetch` and `pnpm tauri dev`.

## Linux

- Install a C toolchain and Tauri's WebKitGTK 4.1 packages. On Debian and Ubuntu, CI uses: `sudo apt-get install --yes build-essential curl file libayatana-appindicator3-dev libssl-dev libwebkit2gtk-4.1-dev libxdo-dev librsvg2-dev patchelf xvfb`. Other distributions need the equivalents listed in [Tauri's prerequisites](https://v2.tauri.app/start/prerequisites/#linux).
- Install Rust with <https://rustup.rs>, Node 26 and pnpm 12.16.1 as above, and `uv` as the [uv documentation](https://docs.astral.sh/uv/getting-started/installation/) describes.
- After `pnpm install --frozen-lockfile`, run `pnpm exec playwright install-deps chromium webkit` for the browser tests' system libraries.
- Then `pnpm uv:fetch` and `pnpm tauri dev`. On a machine without a display, run the gate under `xvfb-run --auto-servernum`.

## Common errors

| Message or symptom                                                                       | Cause and fix                                                                                                                                                              |
| ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm : The term 'pnpm' is not recognized`                                               | pnpm is not installed, or the PowerShell was opened before it was. Do [step 2](#2-install-pnpm), then open a new PowerShell.                                               |
| `corepack` not found, or `corepack enable` does nothing                                  | Node 26 does not include Corepack. Use `npm install --global pnpm@12.16.1`.                                                                                               |
| `Unsupported engine` or `ERR_PNPM_UNSUPPORTED_ENGINE`                                    | Node is not 26.x. Check `node --version`, and open a new PowerShell after installing Node.                                                                                 |
| `node_modules` missing, or `vite` / `tauri` "is not recognized"                          | Dependencies are not installed. Run `pnpm install --frozen-lockfile`. Running a script never installs them.                                                               |
| `resource path binaries\uv-x86_64-pc-windows-msvc.exe doesn't exist` (a Tauri build error) | The bundled `uv` was not fetched. Run `pnpm uv:fetch`.                                                                                                                  |
| `error: linker link.exe not found`, or `link.exe` is the wrong one                       | The C++ build tools are missing. Install the Build Tools workload from [step 1](#1-install-the-tools), then open a new PowerShell. If it persists, run from the "Developer PowerShell for VS" that the installation adds to the Start menu. |
| `'cargo' is not recognized`                                                              | Rust is not installed or the PowerShell predates it. Open a new one.                                                                                                       |
| The window opens but shows that the engine would not start or `ian` was not found        | No `ian` is reachable. Run `ian about` in a new PowerShell; if that fails, repeat the install in [the engine section](#the-engine-the-development-build-runs) or set `IAD_IAN_PATH`. |
| `IAD_IAN_PATH names a .cmd or .bat file`                                                 | Point it at the `.exe`, not a `.cmd` or `.bat` file.                                                                                                                       |
| Blank window or "WebView2" error on Windows                                              | Install the WebView2 runtime with `winget install --id Microsoft.EdgeWebView2Runtime -e`.                                                                                  |
| `Port 5173 is already in use`                                                            | An earlier `pnpm tauri dev` is still running. Close it, or end the stray `node` process in Task Manager.                                                                   |
