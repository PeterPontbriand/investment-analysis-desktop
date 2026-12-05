# Investment Analysis Desktop

A desktop application for investors who want to use the [Investment Analysis Engine](https://github.com/PeterPontbriand/investment-analysis-engine) without a command line.

This project is pre-release and is not ready for general use.

**Platforms:** Windows, macOS, and Linux. Efforts have been made to keep the application usable on all three: continuous integration runs the full quality gate on each after every merge, and pull requests are checked on Linux. This is not a claim that every operating system version has been verified, and no installers or release binaries exist yet.

## Try it

The first time the application starts it asks for your SEC identity (a name and an email address, which the SEC asks every program that reads its filings to declare) and then goes to Getting started. A sample workspace of example watchlists and saved runs for well-known companies comes with the application, prepared in advance, so opening it needs no setup, no internet and no SEC identity. Open it from Getting started or from Settings. It is a snapshot, so its figures are not today's. While it is open, a banner on every screen says that anything you add there is not permanent and does not affect your real data, and the Try it guide in the sidebar walks through six steps. "Back to my workspace" returns to your own data. The Try it guide also shows how to add a Momentum entry of your own and refresh it, which does need an SEC identity and the internet.

## Your data

Settings has a Your data section. When a newer version of the application needs a one-time update of your saved data, a screen says so and makes the update after it has made a backup; nothing is lost. In Settings you can make a backup at any time, restore one (all your data changes back to how it was when the backup was made, after a backup of the current data), delete one, or remove all your data and every backup. Removing cannot be undone. Backups stay on the same computer as your data, so they protect against mistakes and failed updates, not against a lost or damaged disk.

## Development setup

The [developer setup guide](docs/project/DEVELOPER_SETUP.md) takes a fresh computer, Windows first, from nothing to a running development build, with the exact tools, versions and commands, and common errors. On Windows, `tools\setup\setup.ps1` does the whole setup in one run. In short, install the pinned Node and pnpm toolchains, then run `pnpm install --frozen-lockfile` and `pnpm gate`. Rust is pinned by `rust-toolchain.toml`; Rustup installs that toolchain with the required `rustfmt` and `clippy` components when Cargo runs. The steps above apply on every platform; the notes below add what each platform needs for the Rust and Tauri build.

**Windows.** Install Visual Studio 2022 or later, or Visual Studio Build Tools with the **Desktop development with C++** workload. It must include MSVC v143 build tools and a Windows 11 SDK. Run Cargo commands from a Visual Studio Developer PowerShell, or initialize the environment with the installation's `VC/Auxiliary/Build/vcvars64.bat`, so `cl.exe`, `link.exe`, the SDK headers, and libraries are available.

**macOS.** Install the Xcode Command Line Tools (`xcode-select --install`), which provide the compiler and linker that Cargo needs.

**Linux.** Install a C toolchain and the WebKitGTK 4.1 development packages that Tauri requires. On Debian and Ubuntu, the continuous integration workflow installs `build-essential curl file libayatana-appindicator3-dev libssl-dev libwebkit2gtk-4.1-dev libxdo-dev librsvg2-dev patchelf xvfb`, and after `pnpm install --frozen-lockfile` runs `pnpm exec playwright install-deps chromium webkit` for the system libraries that Playwright's Chromium and WebKit need; other distributions need the equivalent packages. On a machine without a display, run `pnpm gate` under `xvfb-run`.
