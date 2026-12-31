# BetterBookmarks

A bookmark manager for the Mac. Every collection is a book on a shelf, with a cover you can design.

It's a standalone app. There's no account, and your bookmarks stay in one file on your Mac.

![The BetterBookmarks window: collections as illustrated book covers, with a sidebar and an inspector](docs/screenshot.png)

## Install or update

Paste into Terminal (Applications > Utilities > Terminal):

```bash
curl -fsSL https://raw.githubusercontent.com/andymerritt07/betterbookmarks/main/install.sh | bash
```

After that, BetterBookmarks checks for new versions by itself and asks before updating.
To install by hand instead, see [INSTALL.txt](INSTALL.txt).

Requires macOS 14.5 or later, on an Apple chip or Intel Mac.

## What it does

- **Brings in what you have:** export your bookmarks from Chrome, Safari, Firefox or any other browser as an HTML
  file, then choose File > Import Bookmarks. Each folder becomes a book, and pages saved twice are skipped.
- **Shelf or list:** click a book to see its links beside it, double-click to open it, and drag links between books.
- **Books with chapters:** folders inside a collection become chapters you can open, add, rename and drag links into. Each
  book shows what you opened last and can be narrowed to one site. See its links as cards or as one list.
- **Finds things:** search the open book, or everything by name, address, tag and collection (⌘F). Favorites, tags and Recently Added
  are in the sidebar.
- **Covers:** 8 colors, 8 designs and 30 sidebar icons. New collections get one that suits their name.
- **Tidies up:** finds duplicate links, and tags, moves or deletes many at once. Deleting can be undone.
- **Saves from any browser:** add the bookmarks bar button from Help > Save from a Browser. Or turn on Quick Save and
  press ⌥⇧S in Chrome, Safari, Edge, Brave, Arc or Vivaldi.
- **Lets you leave:** File > Export Bookmarks writes a file every browser can import.

## Your data

Your library is `~/Library/Application Support/BetterBookmarks/library.json`. The `Backups` folder next to it keeps a
copy from each of the last 14 days it changed. The only thing the app looks up online is whether GitHub has a newer version.

## Build & run

```bash
./build.sh            # builds BetterBookmarks.app in this folder
./build.sh --install  # also copies it to /Applications
./build.sh --publish  # universal build, released on GitHub; installed copies offer the update
```

Needs the Xcode command-line tools. The tests need Node: `node --test tests/*.mjs`

- `Sources/`: the Mac app in Swift: window, menus, library file, Quick Save, updates
- `web/`: the interface in plain HTML, CSS and JavaScript, drawn with the system's WebKit. `host.js` is the only file
  that talks to the Swift side.
- `scripts/`: the icon and the release script
