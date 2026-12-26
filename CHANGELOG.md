# Changelog

This project follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and Semantic Versioning.

## [1.3.0] - 2026-12-26

### Added

- The report gives the chance that Meta files a utility template as marketing, and marks the parts of the text that decide it. `category.marketing` and `category.parts` hold them.
- `suggest` repairs a template: it corrects the format, leaves out the promotion, moves a message out of a variable into the fixed words, and turns the details of a finished message into variables. The command prints the result.
- `TOPICS` has starting points for a message that does not say what it is about.
- `CATEGORY_UNSURE` for text that could go either way, and `LOOKS_UTILITY` for a marketing template that reads like utility.

### Fixed

- The category no longer depends on a fixed list of nouns. Version 1.2.0 warned about ordinary messages such as "your appointment is confirmed" and "a task was assigned to you". [docs/CATEGORY.md](docs/CATEGORY.md) has the method and the measured results.
- `VARIABLE_DENSITY` no longer warns about seven words around three variables.

## [1.2.0] - 2026-12-26

### Fixed

- A utility template passed when it had no sales words, even if nobody could tell what it was about. It now has to name an order, payment, account, booking or request in its fixed words, because Meta counts unclear text as marketing.
- Invitations, greetings, app promotion, sales pitches, requests for donations and prompts to start a conversation are recognised as marketing.

### Changed

- "Ready to submit" is now "No problems found". Only Meta decides.
- `category.reasons` also says why a template reads as utility.
- A template that is not in English gets the note `CATEGORY_NOT_CHECKED`.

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
