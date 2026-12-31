import UniformTypeIdentifiers
import WebKit

/// Serves the interface from inside the app at app://local/. Nothing is loaded from the internet.
final class WebFiles: NSObject, WKURLSchemeHandler {
    static let home = URL(string: "app://local/index.html")!
    private let root = Bundle.main.resourceURL!.appendingPathComponent("web").standardizedFileURL

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        let file = root.appendingPathComponent(url.path).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"), let data = try? Data(contentsOf: file) else {
            return task.didFailWithError(URLError(.fileDoesNotExist))
        }
        let type = UTType(filenameExtension: file.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
        let headers = [
            "Content-Type": type + "; charset=utf-8", "Content-Length": String(data.count), "Cache-Control": "no-store",
            "Content-Security-Policy": "default-src 'none'; script-src app:; style-src app: 'unsafe-inline'; img-src app: data:; form-action 'none'; base-uri 'none'",
        ]
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers)!)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}
