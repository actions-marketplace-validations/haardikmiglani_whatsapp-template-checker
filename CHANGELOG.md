# Changelog

This project follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and Semantic Versioning.

## [1.1.1] - 2026-12-26

### Fixed

- Report the template number and field path for malformed text, buttons, examples and carousel cards. The CLI exits with code 2 for these input errors.

## [1.1.0] - 2026-12-26

### Added

- `checkFiles` checks several files as one set.

### Changed

- A mistake in the JSON is explained with its line, its column and what to change.

### Fixed

- The command line and the GitHub Action now find the same text in two different files. Before, they compared templates only inside one file.
- The README said that a repeated name is reported. Only repeated text is.

## [1.0.0] - 2026-12-25

The first release.

### Added

- 35 checks from Meta’s published template rules, each with its source.
- A command line, a GitHub Action, a JavaScript library and a skill for AI assistants.
- Reads Meta’s format, lists, API replies and a short form.
