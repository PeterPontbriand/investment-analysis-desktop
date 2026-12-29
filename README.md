# Investment Analysis Desktop

A desktop application for investors who want to use the [Investment Analysis Engine](https://github.com/PeterPontbriand/investment-analysis-engine) without a command line.

**Platforms:** Windows and Linux are supported. macOS on Apple silicon is a preview: an advisory automated check on a clean Mac tests it, and no person has tested each release on a Mac. See [the platform tiers](docs/project/RELEASE_ACCEPTANCE.md#platform-tiers). Continuous integration runs the full quality gate on Windows and Linux after every merge. The macOS check runs separately, is advisory, and no merge or release waits for it. It checks pull requests on Linux only. The project does not claim that it has verified every operating system version.

## Install

Get the suite installer from the [download page](https://peterpontbriand.github.io/investment-analysis-suite/). It installs the Engine and the Desktop app. To see results at once, open the [sample workspace](docs/user/USING_THE_DESKTOP_APP.md#the-sample-and-try-it).

To build the app from its source code, see [Development setup](#development-setup).

## Using the app

The [Using the Desktop app](docs/user/USING_THE_DESKTOP_APP.md) guide explains each screen. The application shows the same guide first on its Help screen, and each main screen has a Learn more link to the matching section.

## Try it

The first time that the application starts, it asks for your SEC identity. This is a name and an email address. You can skip this and set it later in Settings. After that, the application opens Getting started, which offers a sample workspace of example watchlists and saved runs. The guide explains [the sample and the Try it guide](docs/user/USING_THE_DESKTOP_APP.md#the-sample-and-try-it).

## Your data

Settings has a Your data section for backups and removal. The guide explains [your data and backups](docs/user/USING_THE_DESKTOP_APP.md#your-data-and-backups). Backups stay on the same computer as your data. They do not protect against a lost or damaged disk.

## Code signing policy

No Windows installer is signed yet. The project plans to apply for free code signing from SignPath.io. The policy below states what will apply once the project has signed builds.

Free code signing provided by [SignPath.io](https://signpath.io), certificate by [SignPath Foundation](https://signpath.org).

- **Authors, reviewers and approvers:** the project owner, [PeterPontbriand](https://github.com/PeterPontbriand). The project owner changes the source code, reviews each proposed change and approves each signing request. Each release needs a separate manual approval.
- **What is signed:** only the Windows installer that the project's Release workflow builds from this repository's source code. The signed files carry the product name "Investment Analysis Desktop" and one product version per build. The installer includes no Engine and no other project's binaries that the project does not build. macOS and Linux builds stay unsigned.
- **Accounts:** everyone with access to the signing service or to this repository uses multi-factor authentication.
- **Privacy:** the desktop application sends no information to other networked systems on its own. It talks only to the Engine on the same computer. The Engine sends requests to data providers, and it sends the SEC identity that you enter (a name and an email address) to the SEC, because the SEC requires it.
- **Removal:** the installer includes an uninstaller. The application's Your data section explains how to remove the application's data.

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
