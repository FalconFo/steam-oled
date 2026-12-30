## 1.0.0 · Steam, refined.

- Choose Classic, Enhanced or Customize on first launch. Find changed settings under Modified and reset just one with ↺.
- Browse five recent games, adjust the banner and show your latest saved note.
- Browse portrait covers with keyboard controls and shelf counts.
- Change picker filters to refresh suggestions immediately. Search and preview notes beside the editor.
- Darkened the Notifications menu and added an independent switch for Add Non-Steam Game.
- Choose and reorder Home shelves. Mark games for Quick Sessions or give them a status.
- See playtime and available achievement progress on the optional dashboard.
- Search games, notes, Play Next and shortcuts with Ctrl + K.
- Choose darker Steam windows individually. Friends and Steam Settings now live under Steam Windows.
- See What’s New in OLED settings. Search across categories or reset a single option.
- Opening a game no longer scans your whole library. The countdown clock only runs on scheduled releases.
- Ctrl + K shows one result per row with game artwork, shortcuts and install status.
- Fixed Game Properties staying gray when the OLED switch was on.
- Library backups now include game statuses and Quick Sessions. Older backups still import. Export a fresh copy before replacing data.

## 0.9.5 Beta · December 19, 2026

- Added dark Steam Settings across tabs, enabled by default with a separate switch in OLED → Appearance.
- Restored Continue Playing artwork on the updated Steam client. Play Next and the game picker use the same artwork fallback.
- Restored the black Library Home background and removed duplicate Library links.
- Reuse Steam’s native action when available. Before opening a game page, ready local games use Steam’s Play or Install shortcut. Other states open the game page for Steam’s full controls.

# 0.9 Beta

Release identifier: `0.9.0-beta.1`.

- Personal notes are now a per-game notebook with separate titled entries, created/edited dates, search, and Ctrl+S to save. Existing single notes are preserved as “Saved note”.
- Added deletion undo for the current Steam session, explicit saved/draft feedback, and an optional “Where I left off” preview under Library tools settings.
- Library backups include every saved entry and accept previous-version backups. The old storage snapshot is retained for rollback; new notebook edits use version 2 storage.

- Added OLED Friends window styling, on by default with an independent opt-out in Appearance. Preserves avatars and presence colors; changes apply across windows through storage events without polling.

- Fixed oversized Play Next menu items inheriting Steam dialog-button styles.
- Added compact black menu surfaces, bounded rows, and readable disabled states.
- Fixed the Library recommendation prompt’s gray background.
- Includes the artwork shelf, keyboard and drag reordering, native picker action, and OLED settings search.
- Individual feature toggles and saved data are preserved.

# 0.8 Beta

Release identifier: `0.8.0-beta.1`. This release adopts the new beta numbering.

Interface refinement, 8 December 2026:
- Play Next is now an artwork shelf with drag/drop ordering and a right-click actions menu.
- Keyboard users can open card actions with Shift+F10, move between cards with arrow keys, and reorder with Alt+Left/Right.
- Help me choose uses game artwork and Steam's native observable Play/Install action, with a Library-page fallback if the component is unavailable.
- Game-page queue and notes links are quieter; secondary shelf actions appear on hover or keyboard focus.
- Added OLED settings search, matching sections/controls, an empty-result message, and Escape to clear the query.
- Feature switches and existing local data are preserved. The three Library tools remain opt-in.

- Added an optional Play Next queue with library search, ordering and removal.
- Added an optional game picker with installed, unplayed and queued filters.
- Added optional personal game notes with explicit save feedback and session drafts.
- All three new tools default off and have individual toggles; no master switch.
- Added separate queue/notes JSON export and reviewed replacement import.
- Failed saves preserve previously saved data and display an error.
- Fixed countdown requests being discarded by unrelated preference changes.
- Disabled banner/countdown polling stops until re-enabled.
- Unrelated appearance changes no longer remount the home banner's native button.

Existing theme features retained:
- Added Classic/Enhanced presets and independently configurable enhancements.
- Added pinned-game banners, height, surfaces, borders, spacing and Focus controls.
- Added strict settings import/export and a compatibility status panel.
- Added countdown layout/color controls and clearer schedule limitations.
- Pauses background timers while hidden and invalidates stale async rendering.
- Preserves Steam's native action component, game artwork and featured blue cards.
- Updated generated desktop class mappings against installed Steam sp.js.
- Desktop only; no Store or Community webpage injection.
