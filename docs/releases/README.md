# Release notes

Each desktop release has one file here, named `<version>.md`, where `<version>` is the version in `tauri.conf.json`, for example `0.9.0` or `1.0.0-rc.1`. The [Release workflow](../../.github/workflows/release.yaml) refuses a tag whose notes file is missing. It uses the file as the text of the GitHub release.

A notes file says:

- The version of the Engine that this release pins, as in `src-tauri/engine-pin.json`.
- Whether the Windows setup program is signed. Until a signed build has been installed and checked on Windows, the notes say it is not signed, and what Windows shows.
- The macOS step for an unsigned app: choose Open Anyway in System Settings > Privacy & Security.
- Known issues.
- A link to the [code signing policy](../../README.md#code-signing-policy), because SignPath Foundation asks for the policy on the release pages.

A release with `-rc`, `-beta` or `-alpha` in its version, and every version that starts with `0.`, is published as a pre-release. Its notes say that it is a preview.

[Packaging and signing](../project/RELEASE_SIGNING.md) says how a release is made.
