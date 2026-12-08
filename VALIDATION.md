# Beta validation

## Notebook checks — 8 December 2026

- Seventeen data/preference tests pass, including legacy migration without overwriting the original snapshot, multiple entries, independent edits, deletion/restoration, invalid entries, and transactional write failures.
- Isolated Chromium checks pass for save/reopen, draft recovery after failed writes, search, multiple notes, delete/undo, old-backup import, optional preview, and feature disabling.
- Notebook screenshots inspected at desktop width; 480px layout checked for horizontal overflow. No new timer or observer was added for notes.
- Notes remain local to the Steam browser profile. Unsaved drafts and deletion undo last for the current script session; saved entries survive restarts. Already overwritten text from older releases cannot be recovered by migration.

## 0.9 Beta surface/menu checks — 8 December 2026

- Friends List inspected live: black surfaces enabled through the shared settings toggle; disabling restores baseline background colors and images after Steam's native transition finishes.
- Dedicated Friends fixture checks default-on migration, cross-window enable/disable, original colors, and listener cleanup. No timers or mutation observers are used by the Friends module.
- Separate conversation windows are outside this option's scope; no messages were sent during testing.

- Live recommendation panel, surrounding review container, and resting buttons are pure black; blue text/icons retained. No review was submitted.
- Live Play Next menu is 224 CSS pixels wide, with 13px text and roughly 36px rows; all rows fit within the popup.
- Removed dialog-button class inheritance from menu items. Disabled entries remain readable and noninteractive.
- Browser regression checks cover black menu surface, row bounds, bottom/right viewport placement, keyboard/drag ordering, settings search, notes persistence, and feature disabling.
- Prior launch/stop and physical-controller test limitations still apply.

## 0.8 Beta library tools - 4 December 2026

- Twelve automated data/preference tests pass, including opt-in migration,
  queue ordering, failed writes, corrupt backups, import limits and picker filters.
- Isolated Chromium UI checks pass for queue add/reorder, hidden-game exclusion,
  picker navigation, notes save/reopen, failed saves and draft recovery, backup
  import/export, failed preference-save feedback, independent disabling, teardown,
  and a narrow 640px dialog viewport.
- Countdown regression fixture verifies that an unrelated settings change while
  loading does not discard the result, and disabling removes its timer and UI.
- New UI inspected in a mock Steam DOM. These checks do not establish compatibility
  with every live Steam build. No game launch/install or new live Steam UI pass
  was performed for this release. Existing private APIs retain their prior risk.
- Feature data uses local browser storage, shared across accounts in that profile.
  Backups are manual; unsaved drafts last only for the current script session.

## Interface refinement validation — 8 December 2026

- 13 unit checks pass, including transactional drag reordering and preference compatibility.
- Browser fixture covers drag/drop, keyboard ordering, menu ordering, settings search,
  no matches, Escape clearing, notes and failed-save recovery, backup/import,
  disabling/cleanup, narrow dialogs, and the countdown regression.
- Live Windows Steam check renders the artwork shelf and filtered OLED settings.
  The picker mounts Steam's actual PlayButton component and retains its blue Install gradient.
- Artwork uses Steam-provided hero URLs with header-image fallback. Missing images
  retain the game title. Native-action failure falls back to View in Library.
- Test preferences and queue/notes were backed up and restored after the live checks.
- No game was launched or installed. Launch/Stop transitions, native confirmation
  dialogs, and physical controller navigation have not been exercised in this pass.
  Steam's private component exports can change in future client updates.

## Previous release validation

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
