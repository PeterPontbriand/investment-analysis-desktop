# Investment Analysis Desktop

A desktop application for investors who want to use the [Investment Analysis Engine](https://github.com/PeterPontbriand/investment-analysis-engine) without a command line.

This project is pre-release and is not ready for general use.

**Platforms:** Windows, macOS and Linux. The project tries to keep the application usable on all three. Continuous integration runs the full quality gate on each platform after every merge. It checks pull requests on Linux only. The project does not claim that it has verified every operating system version. No installers or release binaries exist yet.

## Try it

The first time that the application starts, it asks for your SEC identity. This is a name and an email address. The SEC asks every program that reads its filings to declare one. After that, the application opens Getting started.

A sample workspace comes with the application. It holds example watchlists and saved runs for well-known companies. The project prepared it in advance, so opening it needs no setup, no internet and no SEC identity.

- Open the sample from Getting started or from Settings.
- The sample is a snapshot, so its figures are not today's.
- While the sample is open, a banner on every screen says that anything you add there is not permanent and does not change your real data.
- The Try it guide in the sidebar walks through six steps.
- "Back to my workspace" returns to your own data.

The last two steps of the Try it guide add a Momentum entry of your own and refresh it. These steps need an SEC identity and the internet.

## Your data

Settings has a Your data section.

- A newer version of the application can need a one-time update of your saved data. A screen then says so. The application makes a backup first, then makes the update. Nothing is lost.
- You can make a backup at any time.
- You can restore a backup. All your data changes back to how it was when you made the backup. The application makes a backup of your current data first.
- You can delete a backup.
- You can remove all your data and every backup. You cannot undo this.

Backups stay on the same computer as your data. They protect against mistakes and failed updates. They do not protect against a lost or damaged disk.

## Development setup

The [developer setup guide](docs/project/DEVELOPER_SETUP.md) takes a fresh computer, Windows first, from nothing to a running development build, with the exact tools, versions and commands, and common errors. On Windows, `tools\setup\setup.ps1` does the whole setup in one run. In short, install the pinned Node and pnpm toolchains, then run `pnpm install --frozen-lockfile` and `pnpm gate`. Rust is pinned by `rust-toolchain.toml`; Rustup installs that toolchain with the required `rustfmt` and `clippy` components when Cargo runs. The steps above apply on every platform; the notes below add what each platform needs for the Rust and Tauri build.

**Windows.** Install Visual Studio 2022 or later, or Visual Studio Build Tools with the **Desktop development with C++** workload. It must include MSVC v143 build tools and a Windows 11 SDK. Run Cargo commands from a Visual Studio Developer PowerShell, or initialize the environment with the installation's `VC/Auxiliary/Build/vcvars64.bat`, so `cl.exe`, `link.exe`, the SDK headers, and libraries are available.

**macOS.** Install the Xcode Command Line Tools (`xcode-select --install`), which provide the compiler and linker that Cargo needs.

**Linux.** Install a C toolchain and the WebKitGTK 4.1 development packages that Tauri requires. On Debian and Ubuntu, the continuous integration workflow installs `build-essential curl file libayatana-appindicator3-dev libssl-dev libwebkit2gtk-4.1-dev libxdo-dev librsvg2-dev patchelf xvfb`, and after `pnpm install --frozen-lockfile` runs `pnpm exec playwright install-deps chromium webkit` for the system libraries that Playwright's Chromium and WebKit need; other distributions need the equivalent packages. On a machine without a display, run `pnpm gate` under `xvfb-run`.

## License

Distributed under the [Apache License 2.0](LICENSE). The copyright notice is in [NOTICE](NOTICE).

The engine and the desktop application are open source under Apache-2.0. The planned assistant, evaluator and portfolio applications, and any hosted service, may be sold. The [suite direction record](https://github.com/PeterPontbriand/investment-analysis-suite/blob/main/docs/DIRECTION.md#licensing-and-the-openpaid-line-2026-12-09-project-owner) states this rule.

The license covers this project's code. It does not cover data from third-party providers.

The desktop application accepts no code pull requests yet. The project owner will accept them after a contributor license agreement is published. Until then, open an issue to report a problem or propose a change.
