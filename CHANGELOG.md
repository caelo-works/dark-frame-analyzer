# Changelog

All notable changes to Dark Frame Analyzer are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and the project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.12.0] — 2027-01-02

### Changed
- The script now runs on the V8 JavaScript engine of PixInsight. The
  legacy engine it used until now will be removed in a future PixInsight
  release. Measurements and detection are unchanged.
- **PixInsight 1.9.4 or newer is required** (1.9.0 before). Older versions
  are no longer offered updates and keep the version they have.

### Fixed
- Pressing Return in a threshold field or in the file list no longer opens
  the *Add files* dialog.
- FITS values written with a `D` exponent are read correctly: an exposure of
  `3.0D+02` was read as 3 s instead of 300 s, and temperatures, gain and
  offset were affected the same way. A value that is not a number is now
  reported in the console and treated as missing.

## [1.11.2] — 2027-01-01

### Changed
- Copyright notices now read 2026-2027, in the script header and in the
  English and French documentation pages. The script behaves as in 1.11.1.

## [1.11.1] — 2026-10-31

### Changed
- The script is now signed with the CaeloWorks Certified PixInsight
  Developer identity (CPD Program Rules, rule 5.1): the package ships
  `DarkFrameAnalyzer.xsgn` next to the script, and PixInsight no longer
  needs to allow the execution of unsigned scripts to run it.
- Each release now ships two assets, the package zip and
  `update-package.json`. The script alone is no longer attached: on its
  own it would be unsigned. A manual install uses the script folder of the
  zip, which carries the signature.
- Releases are cut from a tag: CI builds and checks the package and opens
  a draft release, signed and published afterwards with
  `scripts/sign-package.sh`. The packaging tests now check the update
  site's ingest contract (`scripts/check-package.sh`) and exercise the
  signing step against a stubbed PixInsight.

## [1.11.0] — 2026-10-13

### Added
- Reference documentation installed with the script by the update
  repository, in English and French, and integrated in the PixInsight
  documentation: usage guide, results table, thresholds, exports, and a
  *Privacy, network and files* section describing the only network-related
  action, the only external program launched and every location written
  outside the PixInsight installation (CPD Program Rules v1.0, rule 6.1).

### Changed
- The *by CaeloWorks* link in the dialog header opens this script's own
  page, in the language of the interface, instead of the catalogue home
  page. The URL in its tooltip follows the language too.
- The README and the support knowledge base describe the network, external
  program and storage behavior of the script, and state that the update
  repository is signed with the CaeloWorks CPD identity.
- Verified with PixInsight 1.9.5: no code change needed. The script does
  not read astrometric solutions, and the update package ships neither
  an `etc/` directory nor any file protected by the PixInsight
  distribution. The packaging tests now check every package entry against
  the deployment directories allowed by the PixInsight Update Repository
  Reference.

### Fixed
- The README version badge showed 1.9.0 instead of 1.10.0.

## [1.10.0] — 2026-08-18

### Added
- `.fts` dark frames are recognized by the file picker and the directory
  scan — same FITS format as `.fits`, previously unloadable.
- A **Cancel** button interrupts a running analysis. Frames already
  measured are kept and the console reports how many were processed out
  of the total.
- The version is shown in plain text in the window header, next to the
  *by CaeloWorks* link.
- Icons on the Darks-list buttons (add files, add directory, remove,
  clear all).

### Changed
- The hot-pixel report labels follow the configured threshold (e.g.
  `Hot>3000` / `Hot pixels > 3000`) instead of the fixed `Hot>5k`. The
  CSV header stays `hot_5k` — a stable machine identifier for downstream
  tooling.
- English status wording is now consistent between the table and the
  summary line (**Alert** / **Rejected**). The CSV status values
  (`ok` / `warning` / `critical`) are unchanged.
- The Darks-list buttons drop their `+` / `-` text prefixes, now carried
  by the icons.

### Fixed
- Fewer than 3 readable darks no longer report every frame as **Valid**
  in silence: an explicit warning is shown, and the absolute,
  series-independent checks (read error, temperature, saturation, spatial
  gradient) are still applied.
- The numeric columns **Median**, **Noise**, **Hot px** and **Sat.** sort
  in numeric order instead of as text (`9` before `100`). The signed
  **Temp.** and **Δ corn.** columns keep the text-sort limitation
  (documented; use the CSV export for a reliable order on those two).
- No horizontal scrollbar on the file list, and the **Status** column is
  no longer stretched nor hidden under the vertical scrollbar — a trailing
  flexible-space column absorbs the layout stretch.

## [1.9.0] — 2026-07-11

### Added
- Script icon (`DarkFrameAnalyzer.svg`): shown by PixInsight in menus and
  Feature Scripts (`#feature-icon`), and shipped in the update package.
- Dialog header: icon, script title and a clickable "by CaeloWorks" link
  to the script catalogue.
- Script identifier in `#feature-id` — required by PixInsight to resolve
  the menu icon and to code-sign the script.
- GPL-3.0 license (LICENSE file and copyright headers).
- Distribution packaging for the CaeloWorks update repository
  (`scripts/build-update-package.sh`: reproducible install zip +
  `update-package.json` metadata contract).
- Node test suite (`tests/`) covering the statistics, CSV export,
  translations and outlier detection, and a CI pipeline (tests +
  packaging dry-run) required on every pull request.
- Optional code-signing step in the packaging (disabled until the
  CaeloWorks CPD identity is validated): `XSSK_PATH` triggers `.xsgn`
  generation through PixInsight. The key password is prompted (or preset
  for automation) and never persisted by the build.

### Changed
- README rewritten in English on the CaeloWorks template.
- The script now lives in the "CaeloWorks" menu category (was Utilities).
- The code-signing driver uses the actual PixInsight Security API
  (`loadSigningKeysFile` + 6-argument `generateScriptSignatureFile`),
  verified against PixInsight 1.9.4 with a local development key.

### Removed
- The Python reference implementation (`analyze_darks_series.py`). It had
  been frozen at the v1.0 behavior while the PixInsight script moved on
  (spatial uniformity detection, extended anti-quantization safeguards,
  CSV export, XISF); the versioned Node test suite now plays the
  statistical-reference role. It remains available in the git history.

## [1.8.0] — 2026-07-02

### Added
- Detection thresholds persist across sessions; a *Defaults* button
  restores the original values.

## [1.7.0] — 2026-07-02

### Added
- XISF dark frames are accepted alongside FITS (file picker and
  directory scan).

## [1.6.0] — 2026-07-02

### Added
- Spatial uniformity enters outlier detection: new "Δ corners" column,
  absolute gradient threshold (light leaks) and series-relative
  statistical check (abnormal amp glow), with a "Uniformity" settings
  group.

### Fixed
- No more false uniformity alerts on ADC-quantized values: the
  statistical test only engages when the series shows natural dispersion.
- Table columns fit their content and the File column absorbs the
  remaining width — no horizontal scrollbar, no elided "#" numbers on
  scaled displays.

## [1.5.0] — 2026-07-02

### Changed
- Clipped statistics now iterate to convergence (like astropy's
  `sigma_clipped_stats`) instead of a single clipping pass.

## [1.4.0] — 2026-07-02

### Changed
- The robust MAD is now exact, derived from the 16-bit histogram, instead
  of the Gaussian `avgDev × 1.2533` approximation that hot pixel tails
  inflated.

## [1.3.0] — 2026-07-02

### Added
- Bilingual interface (English/French): live language selector, choice
  persisted across sessions. English is the default and the reference.

### Changed
- CSV headers are fixed English identifiers regardless of the UI
  language.

## [1.2.0] — 2026-07-02

### Added
- "WBPP exclusions" dialog: list of frames to keep out of integration,
  `.txt` export, and one-click move of rejected files to a `rejected/`
  subdirectory.

## [1.1.0] — 2026-07-02

### Added
- CSV export of all per-frame metrics (33 columns, stable headers).

## [1.0.2] — 2026-07-02

### Fixed
- The interface is locked during an analysis: no re-entrant run or file
  list mutation mid-processing.

## [1.0.1] — 2026-07-02

### Fixed
- Row/data desynchronization after sorting the table: removal and
  re-analysis now target the right files (rows are identified by file
  path, never by index).

## [1.0.0] — 2026-07-02

### Added
- Initial release: dark series analysis for PixInsight — per-frame
  statistics (clipped median, MAD, hot pixels, saturation, thermal
  drift), robust series-relative outlier detection with
  anti-quantization safeguards, color-coded results table and detailed
  console report. Includes the Python reference implementation.

[Unreleased]: https://github.com/caelo-works/dark-frame-analyzer/compare/v1.12.0...HEAD
[1.12.0]: https://github.com/caelo-works/dark-frame-analyzer/releases/tag/v1.12.0
[1.11.2]: https://github.com/caelo-works/dark-frame-analyzer/releases/tag/v1.11.2
[1.11.1]: https://github.com/caelo-works/dark-frame-analyzer/releases/tag/v1.11.1
[1.11.0]: https://github.com/caelo-works/dark-frame-analyzer/releases/tag/v1.11.0
[1.10.0]: https://github.com/caelo-works/dark-frame-analyzer/releases/tag/v1.10.0
[1.9.0]: https://github.com/caelo-works/dark-frame-analyzer/releases/tag/v1.9.0
[1.8.0]: https://github.com/caelo-works/dark-frame-analyzer/releases/tag/v1.8.0
