# Beta validation

Validated on this Windows Steam installation, 29 November 2026:
- Five automated preference tests passed: migration, round-trip export, invalid
  values, range limits, unknown/prototype fields and invalid/oversized envelopes.
- Twelve live Library checks passed: presets, native action component, loaded art,
  minimum/maximum banner height, Focus/news toggles, pinned-game selection,
  missing pinned games, card surfaces/borders and disabled corners.
- Game view: separate stats card uses the selected radius; disabling it restores
  native margins; activity hiding/restoration works; hero images remain loaded.
- Downloads canvas is pure black. Existing progress/button colors are retained.
- Countdown fixtures passed for a precise schedule, the early-access caveat,
  immediate disabling and omission for vague dates. A future release/unlock was
  not exercised against a live game; no actual game launch/install was performed.
- Settings fit 960x720, 1280x900, 1920x1080 and 3840x2160 emulated viewports,
  including 1.5x and 2x scale, without horizontal overflow. This is not a claim
  of exhaustive multi-monitor, operating-system or accessibility testing.
- Manifest validation rejects Store, Community and other HTTP(S) page matches.

See settings-preview.png for the settings panel. It contains no account details.
