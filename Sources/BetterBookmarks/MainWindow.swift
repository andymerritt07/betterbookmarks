import AppKit
import UniformTypeIdentifiers
import WebKit

/// Remembers the last press, so the toolbar can move the window from it.
final class WebView: WKWebView {
    private(set) var press: NSEvent?
    override func mouseDown(with event: NSEvent) { press = event; super.mouseDown(with: event) }
}

/// The window, and the small set of requests the interface can make (see web/host.js).
@MainActor
final class MainWindow: NSObject, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandlerWithReply {
    let window: NSWindow
    let web: WebView
    private let library: Library
    private var ready = false
    private var waiting: [() -> Void] = []
    var onRecent: ([QuickSave.Link]) -> Void = { _ in }
    var onQuickSave: (Bool) throws -> Bool = { _ in false }

    init(library: Library) {
        self.library = library
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(WebFiles(), forURLScheme: "app")
        web = WebView(frame: .zero, configuration: config)
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1360, height: 880),
                          styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView],
                          backing: .buffered, defer: true)
        super.init()
        web.configuration.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "host")
        web.navigationDelegate = self
        web.uiDelegate = self
        let back = NSColor(name: nil) { $0.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua
            ? NSColor(srgbRed: 0.114, green: 0.114, blue: 0.122, alpha: 1) : .white }
        web.underPageBackgroundColor = back
        window.backgroundColor = back
        window.title = "BetterBookmarks"
        window.titleVisibility = .hidden
        window.titlebarAppearsTransparent = true
        window.isReleasedWhenClosed = false
        window.minSize = NSSize(width: 420, height: 480)
        window.contentView = web
        window.delegate = self
        window.center()
        window.setFrameAutosaveName("Main")
        web.load(URLRequest(url: WebFiles.home))
        // Shown once the library is drawn, so there's no blank flash; this is the fallback.
        DispatchQueue.main.asyncAfter(deadline: .now() + 2) { [self] in if !ready { show() } }
    }

    func show() {
        NSApp.activate(ignoringOtherApps: true)
        window.makeKeyAndOrderFront(nil)
        placeButtons()
    }

    /// Calls a function on `window.app` in the interface, once the library is open.
    func call(_ function: String, _ arguments: [Any] = [], then done: ((Result<Any?, Error>) -> Void)? = nil) {
        let run = { [self] in
            web.callAsyncJavaScript("return await app[f](...a)", arguments: ["f": function, "a": arguments], in: nil, in: .page) { r in
                done?(r.map { $0 as Any? })
            }
        }
        if ready { run() } else { waiting.append(run) }
    }

    // MARK: Requests from the interface

    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler reply: @escaping @MainActor (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, message.frameInfo.securityOrigin.protocol == "app",
              let body = message.body as? [String: Any], let cmd = body["cmd"] as? String else { return reply(nil, "Not allowed") }
        let text = body["text"] as? String ?? ""
        do {
            switch cmd {
            case "load": reply(try library.load(), nil)
            case "save": try library.save(text); reply(true, nil)
            case "copy":
                NSPasteboard.general.clearContents()
                reply(NSPasteboard.general.setString(text, forType: .string), nil)
            case "export": export(text, named: body["name"] as? String ?? "bookmarks.html", reply)
            case "quickSave": reply(try onQuickSave(body["on"] as? Bool ?? false), nil)
            case "recent":
                onRecent((body["links"] as? [[String: String]] ?? []).compactMap { l in
                    guard let t = l["t"], let u = l["u"].flatMap(URL.init(string:)), u.isWeb else { return nil }
                    return QuickSave.Link(title: t, url: u)
                })
                reply(true, nil)
            case "drag": if let e = web.press { window.performDrag(with: e) }; reply(true, nil)
            case "zoom": window.performZoom(nil); reply(true, nil)
            case "ready":
                reply(true, nil)
                guard !ready else { return }
                ready = true
                if !window.isVisible { show() }
                waiting.forEach { $0() }; waiting = []
            default: reply(nil, "Unknown request")
            }
        } catch { reply(nil, error.localizedDescription) }
    }

    private func export(_ text: String, named name: String, _ reply: @escaping @MainActor (Any?, String?) -> Void) {
        let p = NSSavePanel()
        p.nameFieldStringValue = name
        p.allowedContentTypes = [.html]
        p.beginSheetModal(for: window) { r in
            guard r == .OK, let url = p.url else { return reply(false, nil) }
            do { try Data(text.utf8).write(to: url, options: .atomic); reply(true, nil) } catch { reply(nil, error.localizedDescription) }
        }
    }

    // MARK: Links open in your browser, never in this window

    func webView(_ w: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { return decisionHandler(.cancel) }
        if url.scheme == "app" { return decisionHandler(.allow) }
        if url.isWeb, action.navigationType == .linkActivated { openWeb(url) }
        decisionHandler(.cancel)
    }

    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures f: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url, url.isWeb { openWeb(url) }
        return nil
    }

    private func openWeb(_ url: URL) {
        #if DEBUG
        if ProcessInfo.processInfo.environment["BETTERBOOKMARKS_TEST"] != nil { return print("OPEN", url.absoluteString) }
        #endif
        NSWorkspace.shared.open(url)
    }

    func webView(_ w: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame f: WKFrameInfo, completionHandler: @escaping @MainActor ([URL]?) -> Void) {
        let p = NSOpenPanel()
        p.allowedContentTypes = [.html]
        p.message = "Choose the bookmarks file you exported from a browser"
        p.prompt = "Import"
        p.beginSheetModal(for: window) { completionHandler($0 == .OK ? p.urls : nil) }
    }

    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { ready = false; w.load(URLRequest(url: WebFiles.home)) }

    // MARK: Window controls, centred in the 56-point toolbar

    private func placeButtons() {
        guard !window.styleMask.contains(.fullScreen), let close = window.standardWindowButton(.closeButton),
              let bar = close.superview, let box = bar.superview else { return }
        let height: CGFloat = 56
        box.frame = NSRect(x: 0, y: window.frame.height - height, width: window.frame.width, height: height)
        bar.frame = box.bounds
        for (i, kind) in [NSWindow.ButtonType.closeButton, .miniaturizeButton, .zoomButton].enumerated() {
            guard let b = window.standardWindowButton(kind) else { continue }
            b.setFrameOrigin(NSPoint(x: 19 + CGFloat(i) * 20, y: (height - b.frame.height) / 2))
        }
    }

    private func fullScreen(_ on: Bool) { web.evaluateJavaScript("document.documentElement.classList.toggle('full', \(on))") }
    func windowDidResize(_ n: Notification) { placeButtons() }
    func windowDidBecomeKey(_ n: Notification) { placeButtons() }
    func windowDidResignKey(_ n: Notification) { placeButtons() }
    func windowWillEnterFullScreen(_ n: Notification) { fullScreen(true) }
    func windowDidExitFullScreen(_ n: Notification) { fullScreen(false); placeButtons() }
}

extension URL { var isWeb: Bool { ["http", "https"].contains(scheme?.lowercased() ?? "") } }
