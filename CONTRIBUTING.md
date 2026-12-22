# Contributing to NoorFlow

Thank you for helping improve the public mobile client.

## Good places to start

- Reproduce and document an Android build from a clean checkout.
- Add unit tests for prayer-time calculations, time zones, midnight boundaries, and reminder behavior.
- Improve accessibility and localizations without altering prayer records.
- Review the cloud privacy migration described in `PUBLICATION-NOTES.md` using synthetic test data only.

## Development workflow

Read the README first. Create a branch for a focused change, describe the problem and expected behavior, and include reproducible verification in the pull request. Run the two existing scripts listed in the README. Device or emulator tests should state the Android version and what was actually tested.

Do not commit credentials, signing keys, real user records, device identifiers, or private administrator code. Do not test on the live backend. For security-sensitive issues, report privately rather than posting personal data in an issue.
