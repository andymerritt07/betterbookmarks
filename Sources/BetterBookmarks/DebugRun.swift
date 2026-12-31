#if DEBUG
import AppKit
import WebKit

/// Debug builds only: BETTERBOOKMARKS_TEST=<script.js> runs a script in the real app, prints what it returns and
/// writes a picture next to it. Set BETTERBOOKMARKS_DATA too, so it never touches your own library.
@MainActor
enum DebugRun {
    static func start(_ main: MainWindow) -> Bool {
        let env = ProcessInfo.processInfo.environment
        guard let path = env["BETTERBOOKMARKS_TEST"], env["BETTERBOOKMARKS_DATA"] != nil, let code = try? String(contentsOfFile: path, encoding: .utf8) else { return false }
        DispatchQueue.main.asyncAfter(deadline: .now() + 4) { // says what's wrong if the interface never starts
            main.web.evaluateJavaScript("[location.href, document.readyState, document.getElementById('note')?.textContent, typeof window.app, !!window.webkit?.messageHandlers?.host].join(' | ')") { v, e in print("STATE", v ?? "", e ?? ""); fflush(stdout) }
        }
        main.call("toast", [""]) { _ in
            main.web.callAsyncJavaScript(code, arguments: [:], in: nil, in: .page) { r in
                switch r {
                case .success(let v): print("RESULT", v)
                case .failure(let e): print("FAILED", (e as NSError).userInfo)
                }
                main.web.takeSnapshot(with: nil) { image, _ in
                    if let t = image?.tiffRepresentation, let png = NSBitmapImageRep(data: t)?.representation(using: .png, properties: [:]) {
                        try? png.write(to: URL(fileURLWithPath: path + ".png"))
                    }
                    if env["BETTERBOOKMARKS_STAY"] == nil { fflush(stdout); exit(0) }
                }
            }
        }
        return true
    }
}
#endif
