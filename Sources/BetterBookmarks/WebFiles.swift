import UniformTypeIdentifiers
import WebKit

/// Serves the interface from inside the app at app://local/. The page itself can't reach the internet;
/// app://local/preview?u=<address> is answered with a link's picture (see Previews.swift).
@MainActor
final class WebFiles: NSObject, WKURLSchemeHandler {
    static let home = URL(string: "app://local/index.html")!
    private let root = Bundle.main.resourceURL!.appendingPathComponent("web").standardizedFileURL
    private let previews = Previews()
    private var live = Set<ObjectIdentifier>() // requests the page still wants

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        if url.path == "/preview" { return preview(url, task) }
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

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) { live.remove(ObjectIdentifier(task)) }

    private func preview(_ url: URL, _ task: WKURLSchemeTask) {
        let query = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? [], id = ObjectIdentifier(task)
        let address = query.first { $0.name == "u" }?.value ?? "", icon = query.contains { $0.name == "icon" }
        live.insert(id)
        Task {
            let image = await previews.image(for: address, icon: icon)
            guard live.remove(id) != nil else { return }
            guard let image else { return task.didFailWithError(URLError(.resourceUnavailable)) }
            let type = image.starts(with: [0x89, 0x50]) ? "image/png" : "image/jpeg"
            task.didReceive(URLResponse(url: url, mimeType: type, expectedContentLength: image.count, textEncodingName: nil))
            task.didReceive(image)
            task.didFinish()
        }
    }
}
