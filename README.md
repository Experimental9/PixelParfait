<p align="center">
  <img src="app/icon.png" width="112" alt="PixelParfait logo">
</p>

<h1 align="center">PixelParfait</h1>

<p align="center">
  <b>A photo and video gallery for Windows and Linux, in full Frutiger Aero.</b><br>
  by 009Yann · 009ヤンン
</p>

<p align="center">
  <a href="https://github.com/Experimental9/PixelParfait/releases/latest"><b>⬇ Download the latest version</b></a>
  &nbsp;·&nbsp; Free and open source (MIT) &nbsp;·&nbsp; Version 2.0
</p>

![PixelParfait in light mode](docs/screenshots/library-light.png)

See-through glass panels, a sky-to-grass background and soft console-style sounds.
PixelParfait shows all your photos and videos by date, browses every folder and drive on your
PC, and copies and moves them for you. It runs on modest PCs and never connects to the internet.

**New in 2.0:** a see-through glass look, tags, Make a video, Set as wallpaper, a volume
pop-up and a new full-screen play bar. See the [changelog](CHANGELOG.md).

## Features

- **Your whole library, by date.** Photos and videos from your home folder, plugged-in drives and any folders you add.
- **Folders and drives:**
  - a folder tree with pinned folders, plus USB sticks, SD cards and other drives listed by name
  - drag photos (or whole folders) to move them; dropping onto another drive copies instead
  - Ctrl+C / Ctrl+X / Ctrl+V, Copy to… and Move to…
  - every copy is checked, nothing is ever overwritten, and big copies show progress with a Cancel button
- **Every folder remembers its own look:** thumbnail size and sort order, per folder and per page.
- **Albums** with photo-collage covers, search, and a quick "Add to album" picker for when you have lots of them.
- **Tags:** label photos and videos with as many tags as you like, browse them on the Tags page, combine them, or search with `#name`.
- **Tabs, like a web browser:**
  - drag tabs to rearrange them
  - each tab has its own Back/Forward history
  - everything comes back after a restart
- **Viewer** for photos and videos:
  - zoom, a filmstrip and a slideshow
  - crop and rotate; trim videos and change their speed (always saved as a new copy)
  - **Make a video:** join clips into one new video, with trims, speeds and fades
  - a volume pop-up and mouse-wheel volume; in full screen, a play bar that gets out of the way (B hides it)
  - Details: set a photo as your wallpaper, or show it in your file manager
- **Favorites, Select multiple,** rename, and the Trash (Recycle Bin).
- **Hidden:** a private place for photos and videos, opened with a 4–6 digit code, with a backup code.
- **Light and dark mode,** with their own switching animations.
- **Mods:**
  - **look packs** change colors, pictures and sounds
  - **script mods** run sealed in a sandbox, with permissions you approve
  - mods can never use the internet or see Hidden

| | |
|---|---|
| ![Dark mode](docs/screenshots/library-dark.png) | ![Copying to a USB stick](docs/screenshots/folders-copy-usb.png) |
| ![Albums](docs/screenshots/albums.png) | ![Viewer](docs/screenshots/viewer.png) |
| ![Tags](docs/screenshots/tags.png) | ![Full-screen video](docs/screenshots/fullscreen-video.png) |
| ![Lagoon look mod](docs/screenshots/mod-lagoon-dark.png) | ![Mods in Settings](docs/screenshots/settings-mods.png) |

## Install

Download **PixelParfait-2.0.zip** from the [Releases page](https://github.com/Experimental9/PixelParfait/releases/latest).

**Windows 10 and 11**
1. Right-click the zip and choose **Extract All**.
2. Double-click **install_windows.bat**. If a blue "Windows protected your PC" box appears, click **More info**, then **Run anyway**. Windows shows that box for new programs without a paid signing certificate.
3. The installer asks before adding anything. If Python 3 is missing, it installs it for you with winget, Windows' own app installer. It also adds Pillow, and offers ffmpeg for trimming videos.
4. Start **PixelParfait** from the Desktop or the Start menu.

No administrator rights are needed. To remove it: **Settings > Apps > PixelParfait > Uninstall**.

**Linux** (Linux Mint, Ubuntu and others): unzip it, open a terminal in the folder, and run
```
bash install_linux.sh
```
It finds or offers what it needs (Python 3, Pillow, ffmpeg) and adds PixelParfait to your menu.
To remove it: `bash uninstall_linux.sh`.

Updating works the same way: run the installer of the new version. Your favorites, albums, Hidden items, mods and settings are kept.
Everything else is in [README.txt](README.txt), the full user guide.

## Mods

Install a mod by double-clicking its `.ppmod` file, dragging it onto the window, or using
**Settings > Mods** (a `.zip` or a plain folder works too). A card shows what a mod will
change before you say yes.

- Make your own: **[MODDING.txt](MODDING.txt)** is a beginner-friendly guide.
- Let an AI assistant make one: paste **[AI-MOD-PROMPT.txt](AI-MOD-PROMPT.txt)** into any AI chat and add your idea.
- Two extra mods to try are on the [Releases page](https://github.com/Experimental9/PixelParfait/releases/latest): **Lagoon** (a turquoise look) and **Crystal Chimes** (glass-chime sounds).

Made a mod? Share it in [Discussions](https://github.com/Experimental9/PixelParfait/discussions).

## How it was made

PixelParfait was made with AI, openly. I (**009Yann**) had the idea and directed everything you see and
hear: the look, the layout, the sounds, the features, and every decision about how it should work.
I tested it on Windows and Linux Mint. The code, the tests, and the guides were written by
**Claude**, an AI assistant made by Anthropic, following my direction.

## Feedback

Found a bug, or have an idea? Open an [issue](https://github.com/Experimental9/PixelParfait/issues),
or say hello in [Discussions](https://github.com/Experimental9/PixelParfait/discussions).
I read everything. Screenshots help a lot, and please say whether you use Windows or Linux.

## License

[MIT](LICENSE): use it, change it, share it and mod it, as long as the copyright notice stays.
Some icons are based on [Lucide](https://lucide.dev) ([ISC License](THIRD-PARTY-NOTICES.md)).

Also by 009Yann: **NebulaNest**, an atmospheric, CRT-infused virtual desktop sanctuary that blends
Y2K anime aesthetics, an interactive companion, and original retro arcade games.
More of my work: [DeviantArt](https://www.deviantart.com/009yann).
