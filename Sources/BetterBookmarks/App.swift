import AppKit

@main
@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate, NSMenuItemValidation {
    private let library = Library.standard
    private var main: MainWindow!
    private let quick = QuickSave()
    private static var keep: AppDelegate?

    static func main() {
        let me = AppDelegate(); keep = me
        NSApplication.shared.delegate = me
        NSApplication.shared.setActivationPolicy(.regular)
        NSApplication.shared.run()
    }

    func applicationWillFinishLaunching(_ n: Notification) {
        main = MainWindow(library: library)
        main.onRecent = { [quick] in quick.recent = $0 }
        main.onQuickSave = { [self] on in defer { main.call("quickIs", [quick.isOn]) }; try quick.set(on); return quick.isOn }
        quick.failed = { [self] in main.call("toast", [$0]) }
        quick.openApp = { [self] in main.show() }
        quick.save = { [self] address, title, done in
            main.call("quickSave", [address, title]) { done($0.map { $0 as? Bool ?? false }) }
        }
        NSApp.mainMenu = makeMenu()
    }

    func applicationDidFinishLaunching(_ n: Notification) {
        quick.restore()
        main.call("quickIs", [quick.isOn])
        #if DEBUG
        if DebugRun.start(main) { return }
        #endif
        Updater.shared.start()
    }

    func applicationShouldHandleReopen(_ a: NSApplication, hasVisibleWindows v: Bool) -> Bool { if !v { main.show() }; return true }
    func applicationSupportsSecureRestorableState(_ a: NSApplication) -> Bool { true }

    /// betterbookmarks://add/<hex> from the bookmarks bar button, or a bookmarks file to import.
    func application(_ a: NSApplication, open urls: [URL]) {
        for url in urls {
            if url.isFileURL {
                guard ["html", "htm"].contains(url.pathExtension.lowercased()), let text = try? String(contentsOf: url, encoding: .utf8) else { continue }
                main.show(); main.call("importHtml", [text])
            } else if url.host() == "add" {
                main.show(); main.call("incoming", [url.lastPathComponent])
            }
        }
    }

    // MARK: Menus

    private func makeMenu() -> NSMenu {
        let bar = NSMenu()
        func menu(_ title: String, _ items: [NSMenuItem]) -> NSMenu {
            let m = NSMenu(title: title); items.forEach(m.addItem)
            let i = NSMenuItem(title: title, action: nil, keyEquivalent: ""); i.submenu = m; bar.addItem(i); return m
        }
        func item(_ title: String, _ action: Selector?, _ key: String = "", _ mods: NSEvent.ModifierFlags = .command) -> NSMenuItem {
            let i = NSMenuItem(title: title, action: action, keyEquivalent: key); i.keyEquivalentModifierMask = mods; return i
        }
        func page(_ title: String, _ call: [String], _ key: String = "", _ mods: NSEvent.ModifierFlags = .command) -> NSMenuItem {
            let i = item(title, #selector(callPage), key, mods); i.target = self; i.representedObject = call; return i
        }
        func mine(_ title: String, _ action: Selector) -> NSMenuItem { let i = item(title, action); i.target = self; return i }
        let update = item("Check for Updates…", #selector(Updater.checkForUpdates)); update.target = Updater.shared
        _ = menu("BetterBookmarks", [
            item("About BetterBookmarks", Selector(("orderFrontStandardAboutPanel:"))), update, .separator(),
            mine("Quick Save from Browsers", #selector(toggleQuickSave)), .separator(),
            item("Hide BetterBookmarks", #selector(NSApplication.hide), "h"),
            item("Hide Others", #selector(NSApplication.hideOtherApplications), "h", [.command, .option]),
            item("Show All", #selector(NSApplication.unhideAllApplications)), .separator(),
            item("Quit BetterBookmarks", #selector(NSApplication.terminate), "q"),
        ])
        _ = menu("File", [
            page("Add Link…", ["add"], "n"), page("New Collection…", ["make"], "n", [.command, .shift]), .separator(),
            page("Import Bookmarks…", ["import"], "i", [.command, .shift]), page("Export Bookmarks…", ["export"], "e"),
            mine("Show Library in Finder", #selector(showLibrary)), .separator(),
            item("Close", #selector(NSWindow.performClose), "w"),
        ])
        _ = menu("Edit", [
            item("Undo", Selector(("undo:")), "z"), item("Redo", Selector(("redo:")), "z", [.command, .shift]), .separator(),
            item("Cut", #selector(NSText.cut), "x"), item("Copy", #selector(NSText.copy), "c"),
            item("Paste", #selector(NSText.paste), "v"), item("Select All", #selector(NSText.selectAll), "a"), .separator(),
            page("Find", ["search"], "f"),
        ])
        _ = menu("View", [
            page("As Bookshelf", ["mode", "mShelf"]), page("As List", ["mode", "mRows"]), .separator(),
            page("Show or Hide Sidebar", ["panel", "side"], "s", [.command, .control]),
            page("Show or Hide Inspector", ["panel", "insp"], "i", [.command, .option]), .separator(),
            item("Enter Full Screen", #selector(NSWindow.toggleFullScreen), "f", [.command, .control]),
        ])
        _ = menu("Go", [
            page("Library", ["home"], "1"), page("All Bookmarks", ["go", "all"], "2"), page("Favorites", ["go", "fav"], "3"),
            page("Recently Added", ["go", "new"], "4"), .separator(), page("Duplicates", ["go", "d"]),
        ])
        NSApp.windowsMenu = menu("Window", [
            item("Minimize", #selector(NSWindow.performMiniaturize), "m"), item("Zoom", #selector(NSWindow.performZoom)),
        ])
        NSApp.helpMenu = menu("Help", [page("Save from a Browser", ["help"])])
        return bar
    }

    @objc private func callPage(_ i: NSMenuItem) {
        guard let c = i.representedObject as? [String] else { return }
        main.show(); main.call(c[0], Array(c.dropFirst()))
    }

    @objc private func toggleQuickSave() {
        if quick.isOn { try? quick.set(false); main.call("quickIs", [false]) } else { main.show(); main.call("quickSetup") }
    }

    @objc private func showLibrary() {
        let there = FileManager.default.fileExists(atPath: library.file.path)
        if there { NSWorkspace.shared.activateFileViewerSelecting([library.file]) } else { main.call("toast", ["Your library is created when you save your first link"]) }
    }

    func validateMenuItem(_ i: NSMenuItem) -> Bool {
        if i.action == #selector(toggleQuickSave) { i.state = quick.isOn ? .on : .off }
        return true
    }
}
