# STEAM OLED

By **FalconFo** · Version **0.8 Beta**

![STEAM OLED Library Home](https://raw.githubusercontent.com/FalconFo/steam-oled/main/media/library.png)

A true-black OLED theme that keeps Steam’s familiar layout while giving it a cleaner, more refined look. Customize rounded corners, accent colors, spacing, and more. Optional enhancements include a recently played game banner, release countdowns, and Focus Mode—all while preserving original game artwork and Steam’s native controls.

Store, Community, profiles and other webpages retain their original styling.

## New in 0.8 Beta

Open **OLED > Library tools** to enable any of these additions. All three start
off, including after an update and in both presets.

- **Play Next:** build an ordered queue on Library Home. Add games through search
  or from their game pages, reorder them, and remove them when you are done.
- **Game picker:** get a random suggestion from your visible library. Combine
  filters for games installed on a device, never played, or in your queue. It
  avoids repeating the previous suggestion when there is more than one match.
- **Personal notes:** open a game's page and choose Personal notes. Save up to
  20,000 characters per game with the Save note button. Failed saves display an
  error and keep the draft available during the current Steam session.


Limits: 100 queued games and 1,000 saved game notes.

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
Switch to Steam's default theme in Millennium
or safely remove the theme within Millennium settings then fully exit and reopen Steam.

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
