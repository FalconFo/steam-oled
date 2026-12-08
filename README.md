# STEAM OLED

By **FalconFo** · Version **0.9 Beta**

![STEAM OLED Library Home](https://raw.githubusercontent.com/FalconFo/steam-oled/main/media/library.png)

A true-black OLED theme that keeps Steam’s familiar layout while giving it a cleaner, more refined look. Customize rounded corners, accent colors, spacing, and more. Optional enhancements include a recently played game banner, release countdowns, and Focus Mode—all while preserving original game artwork and Steam’s native controls.

Store, Community, profiles and other webpages retain their original styling.

## New in 0.9 Beta

- **OLED Friends window:** black Friends list and group-chat section, enabled by default. Turn off **OLED → Appearance → OLED Friends window** to restore Steam's original colors immediately. Uses storage events, with no polling or DOM observer. This option targets the Friends List window; separate conversation windows are unchanged.

- Compact OLED-black Play Next menu with readable disabled actions and clean keyboard focus.
- Pure-black Library recommendation prompt, retaining Steam’s blue action labels.
- Artwork shelf, native picker action, quiet notes links, and searchable OLED settings.

## Library tools

Open **OLED > Library tools** to enable any of these additions. All three start
off, including after an update and in both presets. There is no master switch.

- **Play Next:** build an ordered queue on Library Home. Add games through search
  or from their game pages, reorder them, and remove them when you are done.
- **Game picker:** get a random suggestion from your visible library. Combine
  filters for games installed on a device, never played, or in your queue. It
  avoids repeating the previous suggestion when there is more than one match.
- **Personal notes:** open a game's page and choose Personal notes, then **New note**
  for each entry. Browse titled notes, search their text, and see created/edited
  dates. Save with **Save note** or Ctrl+S. Failed saves keep your draft available
  during the current session. **Undo deletion** restores deleted entries until
  the theme reloads or Steam closes.
- **Where I left off preview:** an independent option under Library tools, off
  by default. Shows the most recently edited saved note on the game page; click
  it to open that entry. Personal game notes must also be enabled.

Choose **Help me choose** on Library Home for a suggestion with artwork and
Steam's own Play/Install control. Steam owns its state and colors; if the native
component is unavailable, the action opens the normal Library game page instead.
The picker never launches a game automatically.

Use **Search OLED settings** at the top of the OLED panel to find controls.
Escape clears the query; clearing restores the previous expanded sections.
Hidden games are excluded from search and suggestions. Previously queued games
that become hidden or unavailable retain their place with an unnamed placeholder.


Limits: 100 queued games, 100 notes per game, 1,000 notes total, and 20,000
characters per note. The installed filter uses
the devices Steam reports, so it can include a remote device.

## Screenshots

Full-window captures at 2560 × 1440.

![Game page with rounded artwork and a separate statistics card](https://raw.githubusercontent.com/FalconFo/steam-oled/main/media/gamepage.png)

## Customize

![STEAM OLED settings panel](https://raw.githubusercontent.com/FalconFo/steam-oled/main/media/settings.png)

![Banner and countdown customization](https://raw.githubusercontent.com/FalconFo/steam-oled/main/media/settings-options.png)

Classic OLED disables the banner, countdown, detached statistics card, accents,
extra rounding and motion. Enhanced enables these additions. Every control can
be changed independently. Presets reset settings; export first to preserve them.

- Appearance: black/raised card surfaces, border strength, corners and radius,
  separate statistics card, artwork/Steam/custom accent, selection and text contrast.
- Spacing: compact/native/comfortable for added banner and countdown panels.
  Steam's virtualized game lists retain their native geometry.
- Banner: recent game or pinned favorite, height, achievements and library shortcut.
- Focus: independently hide What's New and game activity when enabled.
- Countdown: enable, full/compact size and heading color.
- Backup: export JSON, paste/import JSON or load a local JSON file.
- Compatibility: report availability of Steam library, artwork, release data and button.

Preferences are stored locally in Steam. Export contains an optional pinned app ID,
not account details or library history. Steam may block file downloads: use Export
settings and copy the JSON text instead. No analytics or external theme service.
Artwork and release data use Steam's existing client APIs and asset URLs.

## Removal and recovery
Switch to Steam's default theme in Millennium or safely remove the theme within Millennium settings then fully exit and reopen Steam.

## Known limitations
Public beta, tested on one Windows Steam build. Other operating systems, Steam
beta builds and future updates need community testing. Private Steam APIs and
CSS class names can change. If the banner's native action component is unavailable,
it offers View in Library; actual launch/install/stop actions remain Steam-owned.
Missing artwork falls back to a game title. Hidden/unavailable pinned games hide
the banner until another game is chosen. Games without a precise release timestamp
keep Steam's own label. Countdown reflects the standard schedule, not a guarantee
of access or edition-specific early access; at zero it waits for Steam to unlock.
OS reduced-motion preference overrides theme animation. Polling pauses while the
Steam document is hidden. Some nested native surfaces retain their native styling.

## Reporting a problem
Open an [issue](https://github.com/FalconFo/steam-oled/issues) using the bug-report template. Include Steam/Millennium versions, window size and scaling,
reproduction steps and a screenshot with personal details removed. Exported
preferences help reproduce issues; inspect the pinned game ID before sharing.

STEAM OLED is an independent community theme by FalconFo, not affiliated with Valve.
Game artwork and Steam branding belong to their respective owners. Screenshots
show the theme in use; runtime artwork comes from each user's Steam client.


DISCLAIMER** AI generation was USED in development of the theme. **
