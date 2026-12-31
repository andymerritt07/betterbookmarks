import AppKit
import Carbon.HIToolbox

/// Off until you turn it on: a menu bar item, and Option-Shift-S to save the page in your browser.
@MainActor
final class QuickSave: NSObject, NSMenuDelegate {
    struct Link { let title: String; let url: URL }
    struct Problem: LocalizedError { let errorDescription: String? }

    private static let key = "quickSave"
    private var item: NSStatusItem?
    private var hotKey: EventHotKeyRef?
    private var handler: EventHandlerRef?
    var recent: [Link] = []
    var save: (_ address: String, _ title: String, _ done: @escaping (Result<Bool, Error>) -> Void) -> Void = { _, _, _ in }
    var failed: (String) -> Void = { _ in }
    var openApp: () -> Void = {}

    var isOn: Bool { item != nil }

    func restore() {
        guard UserDefaults.standard.bool(forKey: Self.key) else { return }
        do { try set(true) } catch { failed(error.localizedDescription) }
    }

    func set(_ on: Bool) throws {
        UserDefaults.standard.set(on, forKey: Self.key)
        guard on else {
            if let hotKey { UnregisterEventHotKey(hotKey) }
            hotKey = nil
            if let item { NSStatusBar.system.removeStatusItem(item) }
            item = nil
            return
        }
        if item == nil {
            let i = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
            i.button?.image = NSImage(systemSymbolName: "book", accessibilityDescription: "BetterBookmarks")
            i.button?.imagePosition = .imageLeading
            let menu = NSMenu(); menu.delegate = self; i.menu = menu
            item = i
        }
        guard hotKey == nil else { return }
        if handler == nil {
            var type = EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed))
            InstallEventHandler(GetApplicationEventTarget(), { _, _, me in
                let me = Unmanaged<QuickSave>.fromOpaque(me!).takeUnretainedValue()
                MainActor.assumeIsolated { me.saveTab() }
                return noErr
            }, 1, &type, Unmanaged.passUnretained(self).toOpaque(), &handler)
        }
        let status = RegisterEventHotKey(UInt32(kVK_ANSI_S), UInt32(optionKey | shiftKey), EventHotKeyID(signature: 0x4242_4D4B, id: 1),
                                         GetApplicationEventTarget(), 0, &hotKey)
        if status != noErr { throw Problem(errorDescription: "Another app already uses ⌥⇧S. Save This Tab still works from the menu bar.") }
    }

    func menuNeedsUpdate(_ menu: NSMenu) {
        menu.removeAllItems()
        menu.addItem(withTitle: "Save This Tab", action: #selector(saveTab), keyEquivalent: "").target = self
        if !recent.isEmpty { menu.addItem(.separator()) }
        for l in recent {
            let i = menu.addItem(withTitle: l.title, action: #selector(openLink), keyEquivalent: "")
            i.target = self; i.representedObject = l.url
        }
        menu.addItem(.separator())
        menu.addItem(withTitle: "Open BetterBookmarks", action: #selector(open), keyEquivalent: "").target = self
    }

    @objc private func openLink(_ i: NSMenuItem) { if let u = i.representedObject as? URL { NSWorkspace.shared.open(u) } }
    @objc private func open() { openApp() }

    @objc func saveTab() {
        do {
            let (address, title) = try Self.frontTab()
            save(address, title) { [self] r in
                switch r {
                case .success(let new): flash(new ? "Saved" : "Already saved")
                case .failure(let e): flash("Not saved"); failed("Not saved. " + e.localizedDescription)
                }
            }
        } catch { flash("Not saved"); failed("Not saved. " + error.localizedDescription) }
    }

    private func flash(_ text: String) {
        item?.button?.title = " " + text
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) { [self] in if item?.button?.title == " " + text { item?.button?.title = "" } }
    }

    /// Asks the browser in front for its current tab.
    private static func frontTab() throws -> (String, String) {
        let id = NSWorkspace.shared.frontmostApplication?.bundleIdentifier ?? ""
        let chrome = ["com.google.Chrome", "com.microsoft.edgemac", "com.brave.Browser", "company.thebrowser.Browser", "com.vivaldi.Vivaldi"]
        let tab: String
        if id == "com.apple.Safari" { tab = "{URL, name} of current tab of front window" }
        else if chrome.contains(id) { tab = "{URL, title} of active tab of front window" }
        else { throw Problem(errorDescription: "Switch to a browser first. In Firefox, use the bookmarks bar button.") }
        var info: NSDictionary?
        let out = NSAppleScript(source: "tell application id \"\(id)\" to get \(tab)")?.executeAndReturnError(&info)
        if info?[NSAppleScript.errorNumber] as? Int == -1743 {
            throw Problem(errorDescription: "Allow it under System Settings, Privacy & Security, Automation.")
        }
        guard let out, out.numberOfItems == 2, let address = out.atIndex(1)?.stringValue, !address.isEmpty else {
            throw Problem(errorDescription: "No open tab was found.")
        }
        return (address, out.atIndex(2)?.stringValue ?? "")
    }
}
