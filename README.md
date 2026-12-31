# BetterBookmarks

A bookmark manager for the Mac. Your folders are on the left, and your links are beside them with a picture from each site.

It's a standalone app. There's no account, and your bookmarks stay in one file on your Mac.

![The BetterBookmarks window: a tree of collections, and a list of links with pictures](docs/screenshot.png)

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
  file, then choose File > Import Bookmarks. Your folders stay as they are, and pages saved twice are skipped.
- **Collections inside collections:** the sidebar shows your folders as a tree, as deep as you like. Drag links onto any of
  them, and give each one its own color and icon.
- **Three views:** a list with pictures, cards, or one-line headlines. Sort them, or show only one site.
- **Finds things:** search the open collection, or everything, by name, address, tag and collection (⌘F).
- **Tidies up:** finds duplicate links, and tags, moves or deletes many at once. Deleting can be undone.
- **Saves from any browser:** add the bookmarks bar button from Help > Save from a Browser. Or turn on Quick Save and
  press ⌥⇧S in Chrome, Safari, Edge, Brave, Arc or Vivaldi.
- **Lets you leave:** File > Export Bookmarks writes a file every browser can import.

## Your data

Your library is `~/Library/Application Support/BetterBookmarks/library.json`. The `Backups` folder next to it keeps a
copy from each of the last 14 days it changed. The app goes online for two things: to ask GitHub
whether there's a newer version, and to get the picture for each link you scroll to. Pictures come straight from the saved site,
without cookies or any service in between, and are kept in `~/Library/Caches`. Addresses on a private network are never contacted.
You can turn site pictures off in the ••• menu.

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
