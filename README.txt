PIXELPARFAIT
by 009Yann · 009ヤンン
A photo and video gallery for Windows and Linux.


UPDATING

  Close PixelParfait, unzip the new version, then run its installer again
  (install_windows.bat, or bash install_linux.sh). Your favorites, albums,
  Hidden items, mods and settings are kept.


INSTALL

Linux (made on Linux Mint; Ubuntu, Debian and other Linux systems work too)
  1. Unzip this folder anywhere.
  2. Open a terminal in it and run:   bash install_linux.sh
  3. Say yes when it offers the helpers (thumbnails, video tools, app window).
  4. Start "PixelParfait" from the menu, under Graphics.
  To try it without installing:       bash run_linux.sh

Windows (10 and 11)
  1. Right-click the zip > Extract All. (The installer can't run from inside the zip.)
  2. Double-click install_windows.bat in the unzipped folder.
       - If a blue "Windows protected your PC" box appears, click "More info", then
         "Run anyway". Windows shows it for any new program that hasn't paid for a
         signing certificate; PixelParfait is free and open source.
  3. It checks what is needed:
       - Python 3, which PixelParfait runs on. If it isn't there yet, the installer
         asks, then installs it with winget (Windows' own app installer).
       - Pillow, for fast thumbnails and the crop tool (added by itself, it's small)
       - ffmpeg, for trimming videos (optional: it asks)
  4. Start "PixelParfait" from the Desktop or the Start menu.
  No administrator rights are needed. Everything is installed for your user only.
  To try it without installing: double-click run_windows.bat (needs Python 3).


UNINSTALL

Windows   Settings > Apps > PixelParfait > Uninstall.
Linux     bash uninstall_linux.sh
Your photos and videos are never touched. Your settings, favorites and albums
are kept (on Windows, the uninstaller asks whether to remove them too), and
anything still in Hidden is always kept (see WHERE THINGS ARE KEPT).


HOW IT WORKS

PixelParfait runs on your own computer only. It shows its window using a
Chromium-type browser (Chromium, Chrome, Brave or Edge) in "app" mode, so it
looks like a normal program with no address bar. If none of those is installed
it opens as a tab in your usual web browser instead; the Linux installer
offers to add Chromium for you.

The first start looks through your home folder and plugged-in drives for
photos and videos. System folders and hidden folders are skipped.

Nothing is ever deleted for good: Trash sends files to the system Trash
(Recycle Bin on Windows). Crop and Trim always save a new copy.


KEYS

In the library
  Click            select           Ctrl+click / Shift+click   select several
  Double-click     open             Enter                      open
  Arrow keys       move selection   Ctrl+A                     select all
  F                favorite         Delete                     move to Trash
  F2               rename           Esc                        clear selection
  H                hide (in Hidden: unhide)
  T                tag the selected items
  Ctrl+H           open Hidden (also when it is taken out of the sidebar)
  Ctrl+F           search (or click the magnifier at the top right)

Getting around (works like a web browser)
  Backspace, or the Back button on your mouse     go back to where you were
  The Forward button on your mouse, or Alt+Right  go forward again
  Back also closes the viewer; Forward reopens it on the same photo.
  Each tab has its own history (up to 50 steps), kept after a restart.
  Back never jumps to another tab.

In the viewer
  Left / Right     previous / next (always silent)
  Scroll wheel     on a photo: zoom at the pointer; drag to pan; double-click to zoom
                   in or out. On a video: the volume (5 a notch)
  F                favorite         Delete                     Trash, then next item
  Enter            full screen      Esc                        back one step
  Space            play or pause a video
  Up / Down        skip forward / back in a video (10 seconds; 5 or 30 in Settings)
  J / L            the same: skip back / forward
  + / -            video volume
  M                mute or unmute videos
  B                in full screen: hide the play bar completely (B again brings it back)
  T                tag this item
  (Hover the speaker on the play bar: an upright volume slider pops up above it. The
  speed button shows its choices when clicked. Video volume is separate from the
  interface sounds.)
  In full screen the play bar comes up when you move the mouse near the bottom of the
  screen, and leaves a second after the mouse stops while a video plays.
  The two buttons next to the speaker: Loop repeats the current video; Auto-play next
  starts the next video in the list when one ends (photos in between are skipped).
  Only one can be on at a time, and the app remembers your choice.
  F2               rename           I                          details panel
  H                hide this item (in Hidden: unhide it), then the next one shows

Tabs
  Middle-click a folder, album or library section    open it in a new tab
  Right-click it and choose "Open in new tab"        the same
  The round + button                                 new tab
  Middle-click a tab, or its small x                 close it
  Right-click a tab                                  duplicate, close others
  Each tab keeps its own place, and your tabs come back next time you start.
  Dragging photos onto a folder's tab moves them into that folder.
  Drag a tab left or right to put it somewhere else in the row.

Sorting (the button at the top right of the list)
  Newest first / Oldest first   by the file's own date (last modified)
  Recently added                what arrived in a folder most recently comes first,
                                even if the photo itself is old
  Name A to Z / Z to A, Largest first
Every folder and page remembers its own sort order and thumbnail size. Ctrl + scroll
wheel (or Ctrl and + / -) resizes quickly; Ctrl+0 goes back to the default size.

Copying and moving
  Drag photos or a folder card onto a folder (sidebar, folder card, path button or
  folder tab). On the same drive that moves them; onto another drive (a USB stick, an
  SD card) it copies them. Hold Ctrl while dragging to always copy, Shift to always
  move. A label next to the pointer says which it will be.
  Ctrl+C copy, Ctrl+X cut, Ctrl+V paste into the folder you're in. Right-click also has
  Copy, Cut, Paste, Copy to... and Move to... (with a folder picker).
  Nothing is ever overwritten (a name that is taken gets " (2)"), every copy is checked
  against the original, and big copies show their progress with a Cancel button.
  Favorites and albums follow anything you move. Your home folder, whole drives and
  system folders can't be moved, and folders can't be deleted.
Drives
  Plugged-in drives are listed by name under DRIVES in the Folders sidebar.
The sidebar's right edge can be dragged to make it wider (double-click it to reset).

Drag photos onto an album to add them. Right-click almost anything for more options.
Selecting: click a photo to select it; the bar at the bottom has Favorite, Add to album,
Tag, Select multiple, Hide and Trash. With "Select multiple" on, every click adds or
removes a photo (Ctrl+click and Shift+click work too). Press it again, or ×, to finish.
Clicking empty space never clears what you picked: only × or Esc does.


TAGS

Tags label photos and videos without moving them, and a photo can have many.
  - Tag the selected items with the Tag button on the selection bar, the T key,
    right-click > Tag, or "+ Add tag" in the Details panel. Type to find a tag, or
    a new name to make one.
  - "All tags" in the sidebar opens the Tags page. Click a tag to see everything
    with it; "+ or..." at the top adds another tag (items with either tag show).
    Ctrl+click picks several tags at once.
  - Thumbnails show their first tag. Search "#summer" finds items tagged summer.
  - Right-click a tag to rename it, change its colour or delete it (the photos stay).
  - Tags live in PixelParfait, never inside your files, and follow anything you move.


DETAILS PANEL

The (i) button in the viewer (or the I key) opens the details: name, location with a
Copy button, tags, date, size and albums, plus:
  Set as wallpaper       Fill, Fit, Center or Stretch, with a preview (photos only;
                         Windows, and Cinnamon, GNOME, MATE, XFCE and KDE on Linux)
  Show in folder         opens the folder inside PixelParfait
  Show in file manager   opens your file manager with the file picked out
  Rename


MAKE A VIDEO

Select some videos and press "Make a video" on the selection bar to join them into one
new video. Put the clips in order, trim each one, set its speed, and choose Cut or Fade
between clips. The preview plays the whole new video. Saving makes a new file next to
the first clip and never changes the originals (needs ffmpeg).


SETTINGS

The Settings button sits at the bottom of the sidebar and opens in a tab.
  Appearance        light, dark or follow the system; theme animations;
                    reduce motion; default thumbnail size and "Reset all pages",
                    names under thumbnails, month headings
  Sounds            volume, all sounds on or off, and each sound on its own (with a play button)
  Library           which places are looked through (home, drives, folders you add),
                    folders to skip, Scan now, scan at every start
  Viewer & video    slideshow speed, filmstrip, real-size photos, what happens when a
                    video ends, start muted, video volume, how far the skip buttons jump,
                    which chip draws the window (graphics card or processor), and on
                    Linux "Use the graphics card for videos"
  Hidden            change code, new backup code, lock after 1, 5 or 15 minutes,
                    show Hidden in the sidebar (asks for your code first)
  Storage           preview cache size and Clear; where your things are kept
  Keyboard shortcuts and About

Switching a place off, skipping a folder or unplugging a drive takes its photos out of
the Library but keeps their favorites and albums, so they come back as they were.


MODS

Mods change how PixelParfait looks, sounds and works. There are two kinds:
  Look packs    colors, background, fonts and sounds. No code, so completely safe.
  Script mods   new buttons and features. Each runs sealed off, and can only do what
                its permissions say. You see those before it switches on.
No mod can ever use the internet, open Hidden, or delete anything for good.

  - Install a mod: double-click its .ppmod file, drag it onto the window, or use
    Settings > Mods > Install a mod (.ppmod or .zip) or Install from a folder.
    A card shows what it is and what it may do.
  - Settings > Mods: switch mods on and off, remove them (they go to the Trash).
  - Look packs that change different things mix (a colour theme with a sound pack).
    If two change the same thing, PixelParfait asks which one to use.
  - Two examples come with PixelParfait, switched off: "Sunset" (a warm look pack)
    and "Random photo" (a dice button; Alt+R).
  - If a mod ever stops PixelParfait from starting, the next start is without mods
    and says which one it was. There is also a "PixelParfait (without mods)"
    shortcut: in the Start menu on Windows; on Linux, right-click PixelParfait in
    the menu.
  - Want to make mods? Read MODDING.txt.
  - Want an AI assistant to make one for you? Open AI-MOD-PROMPT.txt, copy the
    text it shows into the AI chat, and add your idea at the end.


HIDDEN

Hidden keeps private photos and videos out of the Library, Folders, Favorites
and albums. Hide them with the eye button (selection bar or viewer), the H key,
or by dragging them onto Hidden in the sidebar.

  - The first time, you choose a code of 4 to 6 digits and get a backup code
    (like ABCD-EFGH-JKLM). Write the backup code down. If you forget your code,
    "Forgot your code?" lets you use the backup code to choose a new one.
    If you lose both, the hidden items can't be opened in PixelParfait.
  - Hiding needs no code. Opening Hidden does.
  - Hidden locks again when you leave it, after 5 minutes without use, and
    when the app closes. The Lock button locks it at once.
  - After 5 wrong tries there is a short wait, which grows with more wrong tries.
  - Unhide puts an item back in its folder, still a favorite and still in its
    albums. If that folder is gone (for example a drive is unplugged), it goes
    to Pictures or Videos instead. Nothing is ever overwritten.
  - Trash on a hidden item puts it back in its folder and from there into the
    system Trash, so restoring it brings it back as a normal photo.
  - The key button next to Lock: change your code, or make a new backup code.
  - Hidden items are moved into PixelParfait's own settings folder under plain
    names, so other apps and file browsers don't show them. They are not
    encrypted: this keeps them out of sight, it is not a safe for secrets.


TEST CHECKLIST

1. Window, themes, sounds
   - The window opens with the startup chime.
   - Click the moon, click the sun, and drag the knob. Night spreads in for dark mode;
     the sun rises with light rays for light mode.
   - Buttons lift on hover with a soft tick and click with a tap.
   - Settings > Sounds: the volume slider and each sound's switch work.

2. Library and Folders
   - Library lists everything by month. Photos / Videos filter it.
   - The heart on a tile, the F key and the Favorite button all favorite.
     Favorite photos and Favorite videos are separate lists.
   - Albums: "All albums" in the sidebar opens the Albums page (cards with
     4-photo covers, sort, search, size). Click a card to open it; the top
     then reads Albums > name. Your 3 most recent albums are under "All albums".
   - New album, Add to album (type to find an album), drag onto an album,
     right-click an album card to rename or delete it.
   - Back and Forward stay in the tab you're in: open two tabs, move around
     in each, and Back only steps through that tab.
   - Folders: open folders from the tree, the cards and the path buttons.
     "Computer" (or a drive on Windows) reaches the whole PC.
   - Delete moves to the Trash with no prompt. The Trash list can restore (Linux).
   - Rename a photo and a folder (F2 or right-click).

3. Viewer
   - Double-click a photo. Left/Right, F, Delete, Esc.
   - Scroll to zoom, drag to pan.
   - The icons at the top right (hover for names): favorite, album, rotate, crop,
     slideshow, trash. Filmstrip hides the strip of thumbnails. Details opens the side panel.
   - Full screen shows only the image; the keys still work.

4. Video and editing
   - A video plays with the play bar; the speed buttons change speed.
   - Trim: drag the two handles, Save as new copy.
   - Crop a photo: drag the frame, try the shapes, Rotate and Flip, Save as new copy.

5. Hidden
   - Select two photos, press Hide. Choose a code, type it again, write down the
     backup code. The photos are now only in Hidden.
   - Lock, then a wrong code (it says how many tries are left), then the right one.
   - Leave Hidden and come back: it asks for the code again.
   - "Forgot your code?" with the backup code, then choose a new code.
   - Open a hidden photo: the button says Unhide. Press H: it goes back to its folder.

6. Settings
   - Open Settings, switch to Dark, then Follow system.
   - Switch one sound off and press its play button.
   - Skip a folder: its photos leave the Library. Remove the skip: they come back.
   - Set the skip buttons to 30 s and check the play bar.

7. Mods
   - Settings > Mods: switch on Sunset, then Random photo (read its card first).
   - Press the dice above the photos, or Alt+R. Switch both off again.
   - Double-click a .ppmod file (with PixelParfait closed, then open): the install
     card appears.

9. Install and uninstall (Windows)
   - The installer finds Python (or offers to install it), then adds the shortcuts.
   - PixelParfait is listed in Settings > Apps, with its icon and version 2.0.
   - Uninstall from there: the shortcuts and the Apps entry go, settings stay.

8. Polish
   - Opening a photo zooms it out of its tile; deleting drops it away;
     favoriting pops a little burst.
   - The PixelParfait icon shows in the menu or on the Desktop.


WHERE THINGS ARE KEPT

Linux:    ~/.config/pixel-pret   (favorites, albums, settings; the old name, kept so nothing is lost)
          ~/.config/pixel-pret/vault   (your Hidden items)
          ~/.cache/pixel-pret    (thumbnails; safe to delete)
Windows:  %APPDATA%\PixelPret and %LOCALAPPDATA%\PixelPret
          %APPDATA%\PixelPret\vault   (your Hidden items)

Never delete the vault folder while anything is hidden: unhide everything first.
Uninstalling PixelParfait never deletes it while it holds hidden items.


HOW IT WAS MADE

PixelParfait was made with AI, openly. 009Yann came up with the idea and directed
everything you see and hear: the look, the layout, the sounds, the features, and
every decision about how it should work. He also tested it on Windows and Linux Mint.
The code, the tests and these guides were written by Claude, an AI assistant made by
Anthropic, following his direction.

LICENSE

PixelParfait is free and open source under the MIT License (see LICENSE.txt):
use it, change it, share it and mod it, as long as the copyright notice stays.
Copyright (c) 2026 009Yann · 009ヤンン
