# Packaging and signing

How the installable bundles are made, and what the project owner must provide before a build can be signed. The decisions are D429 to D439 in the [GUI.5 slice plan, Appendix D](milestones/v0.1/gui-5/GUI_5_FIRST_RUN_AND_INSTALLER_SLICE_PLAN.md#appendix-d-2026-11-30-decisions-for-gui5c). Nothing here claims that a build is signed: until a signed build has been installed and checked on a machine of its platform, the application's bundles are called unsigned.

## Building the bundles

Open the repository's Actions page, choose Package, and Run workflow. The workflow (`.github/workflows/package.yaml`) builds on GitHub's runners and keeps what it makes as workflow artifacts, one per target, each with a `SHA256SUMS.txt`:

| Artifact | Contents |
| :--- | :--- |
| `unsigned-x86_64-pc-windows-msvc` | the Windows NSIS installer (`.exe`, per user, no administrator) |
| `unsigned-aarch64-apple-darwin` | the macOS disk image for Apple silicon |
| `unsigned-x86_64-apple-darwin` | the macOS disk image for Intel Macs (the Package workflow only; releases have no Intel build) |
| `unsigned-x86_64-unknown-linux-gnu` | the Linux AppImage |

An artifact is named `signed-...` only when the macOS signing secrets below exist. Artifacts are kept by GitHub for 90 days and need a signed-in GitHub account to download. To test on a Mac without GitHub access, download the disk image and send it to the tester, with the [Mac test guide](MAC_TEST_GUIDE.pdf).

A bundle contains no engine. The suite installer installs the engine, and the application uses it when it is the version in `src-tauri/engine-pin.json` or newer.

## Publishing a release

Push a tag `v<version>`, for example `v0.9.0`, on `main`. The Release workflow (`.github/workflows/release.yaml`, decision D686) then:

1. Checks that the tag, `tauri.conf.json`, `package.json` and `Cargo.toml` name one version, that `docs/releases/<version>.md` exists, and that `src-tauri/engine-pin.json` names a published engine release.
2. Builds the Windows setup program, the macOS `.dmg` and `.app.tar.gz` for Apple silicon (no Intel Mac build: the project owner decided on 2026-12-23 that Intel macOS is not worth a delay), and the Linux AppImage. The files are named `Investment-Analysis-Desktop-<platform>...`, and one `SHA256SUMS` lists them.
3. Makes a draft release, attaches every file, and then publishes it. A version with `-rc`, `-beta` or `-alpha`, and every version that starts with `0.`, is marked as a pre-release. Any other version is the latest release.

To rehearse a release without publishing, start the workflow by hand (Actions > Release > Run workflow). It builds the same files as workflow artifacts. A pull request that changes the workflow runs the rehearsal without the macOS builds. The Package workflow stays for test builds.

The release builds are unsigned. SignPath Foundation declined the project on 2026-12-29, so no signing step exists. If a route accepts the project later, a signing step goes between the Windows build and the release (D685).

## Giving a tester a build

Mail services refuse to carry installers, and a workflow artifact needs a GitHub login. To give a tester a plain download link, push a tag whose name starts with `test-build-`, for example `test-build-1`, on the commit to be tested:

```
git tag test-build-1
git push origin test-build-1
```

The Package workflow then builds all four installers and attaches them, with their checksum files and the Mac test guide PDF, to a public pre-release named after the tag, at `https://github.com/PeterPontbriand/investment-analysis-desktop/releases/tag/test-build-1`. Anyone with the link can download them without an account; the builds are unsigned and the release says they are not for use. When the test is over, remove it so nothing stays public:

```
gh release delete test-build-1 --cleanup-tag --yes
```

## What the project owner provides

Nothing below exists yet. The build runs without it and produces unsigned bundles.

### macOS: Apple Developer Program (not planned)

The project's budget is USD 0 for now (D436), so macOS builds are unsigned and not notarized. A user opens one by choosing Open Anyway in System Settings > Privacy & Security, as the [Mac test guide](MAC_TEST_GUIDE.pdf) shows. The rest of this section is what to do if that changes.

1. Enroll in the Apple Developer Program (about USD 99 a year) with the Apple ID that will own the releases.
2. In the developer account, create a Developer ID Application certificate, export it with its private key as a `.p12` file with a password, and encode it: `base64 -i certificate.p12 | pbcopy` on a Mac.
3. Create an app-specific password for that Apple ID at appleid.apple.com.
4. Add these repository secrets (Settings > Secrets and variables > Actions): `APPLE_CERTIFICATE` (the base64 text), `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY` (for example `Developer ID Application: Your Name (TEAMID)`), `APPLE_ID`, `APPLE_PASSWORD` (the app-specific password) and `APPLE_TEAM_ID`.

With these, the Package workflow signs the application and its bundled `uv`, enables the hardened runtime, and submits the disk image for notarization (Tauri does all of it from these variables). A first signed build is installed and opened on a Mac before anything calls it signed.

### Windows: a code-signing route (the project owner arranges it)

SignPath Foundation declined the project on 2026-12-29. Its answer was that the project does not yet show enough public trust: community use (stars, forks, contributors), independent articles or discussions, institutional backing, and a sustained record of activity. The same answer came for the suite installer. The budget is USD 0, so the other routes stay closed. Each route needs the project owner's identity checks:

- SignPath Foundation: free for open-source projects, by application. Apply again when the project shows the signals above. The project owner records the reapplication date here.
- Azure Trusted Signing: about USD 10 a month, needs an Azure account and identity validation.
- An EV or OV code-signing certificate from a certificate authority: recurring cost, the key lives on hardware or in a cloud key service.

The build step that calls the chosen signer is added once the route is chosen, because it differs for each (a `signCommand` in the Tauri Windows bundle settings, or a signing step in the workflow). Until then the Windows installer is unsigned and Windows shows a SmartScreen warning. The README and the suite download page tell users how to open it.

### Linux

The AppImage is unsigned. Its checksum file is the only integrity record until the release unit.

## Virtualised app-data check

The Claude desktop app is packaged as an MSIX on Windows, which redirects writes to a program's app-data folder. The first managed-engine install failed there because `uv` could not create its Python link. The application now tells `uv` to make no such link and to keep any it needs inside the engine folder. This is verified on Linux and, by the project owner on 2026-11-30, on Windows: started from the Claude desktop app's Claude Code, the managed engine installed under the redirected folder and started. To repeat the check on a Windows machine with the Claude desktop app:

1. Download the `unsigned-x86_64-pc-windows-msvc` artifact and install it.
2. Start the application from a terminal run by the Claude desktop app's Claude Code (so the app-data redirection applies), for example by asking Claude Code to run the installed `Investment Analysis Desktop.exe`.
3. Watch the setup screen. Expected: the engine installs and starts. An engine that starts and reports that the database needs a set-up or upgrade (`database_upgrade_required`) counts as a pass for this check: from GUI.5d on, the application shows its update screen for that case instead of stopping. If the install itself fails, repeat with Repair; if it still fails, copy the application's standard error output and report it.
