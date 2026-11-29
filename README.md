# STEAM OLED

By **FalconFo** · Version **1.7.0-beta.1**

![STEAM OLED Library Home](https://raw.githubusercontent.com/FalconFo/steam-oled/main/media/library.png)

A true-black OLED theme that keeps Steam’s familiar layout while giving it a cleaner, more refined look. Customize rounded corners, accent colors, spacing, and more. Optional enhancements include a recently played game banner, release countdowns, and Focus Mode—all while preserving original game artwork and Steam’s native controls.

Store, Community, profiles and other webpages retain their original styling.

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
Switch to Steam's default theme in Millennium, fully exit and reopen Steam.
You can then remove only the `steam-oled` theme folder. Export settings first.
To downgrade, exit Steam, replace this folder with your saved previous version,
then restart. Settings from newer versions may be ignored by older versions.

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