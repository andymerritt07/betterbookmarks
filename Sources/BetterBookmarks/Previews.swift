import AppKit
import CryptoKit

/// The picture beside each link: the one a page offers for previews, or else its site's icon.
/// Asked for only when a link comes into view, straight from that site, then kept in Caches.
/// Addresses on a private network are never contacted, and nothing goes through another service.
actor Previews {
    private let folder: URL
    private let session: URLSession
    private var running: [String: Task<Data?, Never>] = [:]
    private var free = 6
    private var line: [CheckedContinuation<Void, Never>] = []

    init() {
        let data = ProcessInfo.processInfo.environment["BETTERBOOKMARKS_DATA"].map { URL(fileURLWithPath: $0) }
        let base = data ?? FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("local.betterbookmarks.app")
        folder = base.appendingPathComponent("Previews")
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let c = URLSessionConfiguration.ephemeral
        c.timeoutIntervalForRequest = 8
        c.timeoutIntervalForResource = 15
        c.httpShouldSetCookies = false
        c.httpCookieAcceptPolicy = .never
        c.httpAdditionalHeaders = ["User-Agent": "Mozilla/5.0 (compatible; link preview)", "Accept-Language": "en"]
        session = URLSession(configuration: c)
    }

    /// `icon` asks for the site's small icon only.
    func image(for address: String, icon: Bool) async -> Data? {
        guard var parts = URLComponents(string: address), let host = parts.host, Self.isPublic(host) else { return nil }
        parts.scheme = "https"
        parts.fragment = nil
        // One-time and signed-in addresses are left alone; the site's front page has the same icon.
        if icon || Self.isPersonal(parts) { parts.path = "/"; parts.query = nil; parts.user = nil; parts.password = nil }
        guard let page = parts.url else { return nil }
        let key = SHA256.hash(data: Data((page.absoluteString + (icon ? " icon" : "")).utf8)).map { String(format: "%02x", $0) }.joined()
        let file = folder.appendingPathComponent(key)
        if let kept = try? Data(contentsOf: file) {
            if !kept.isEmpty { return kept }
            // An empty file means there was no picture. Look again after a week.
            let made = (try? file.resourceValues(forKeys: [.contentModificationDateKey]))?.contentModificationDate ?? .distantPast
            if made.timeIntervalSinceNow > -7 * 86400 { return nil }
        }
        if let task = running[key] { return await task.value }
        let task = Task { () -> Data? in
            await enter()
            let (image, online) = await find(page, icon: icon)
            leave()
            if online { try? (image ?? Data()).write(to: file, options: .atomic) }
            return image
        }
        running[key] = task
        let image = await task.value
        running[key] = nil
        return image
    }

    private func enter() async { if free > 0 { free -= 1 } else { await withCheckedContinuation { line.append($0) } } }
    private func leave() { if line.isEmpty { free += 1 } else { line.removeFirst().resume() } }

    private func find(_ page: URL, icon: Bool) async -> (Data?, online: Bool) {
        var covers: [URL] = [], icons: [URL] = [], base = page
        do {
            let (data, url) = try await get(page, limit: 4_000_000)
            base = url
            let html = String(decoding: data.prefix(800_000), as: UTF8.self)
            for tag in Self.tags(in: html) {
                guard let link = (tag["content"] ?? tag["href"]).flatMap({ URL(string: $0.replacingOccurrences(of: "&amp;", with: "&"), relativeTo: url)?.absoluteURL }) else { continue }
                let name = (tag["property"] ?? tag["name"] ?? "").lowercased(), rel = (tag["rel"] ?? "").lowercased()
                if ["og:image", "og:image:url", "og:image:secure_url", "twitter:image", "twitter:image:src"].contains(name) { covers.append(link) }
                else if rel.contains("apple-touch-icon") { icons.insert(link, at: 0) }
                else if rel.split(separator: " ").contains("icon") { icons.append(link) }
            }
        } catch let e as URLError where [.notConnectedToInternet, .networkConnectionLost, .dataNotAllowed].contains(e.code) {
            return (nil, false)
        } catch {}
        if !icon { for u in covers.prefix(2) { if let i = await picture(u, side: 640, cover: true) { return (i, true) } } }
        icons += ["/apple-touch-icon.png", "/favicon.ico"].compactMap { URL(string: $0, relativeTo: base)?.absoluteURL }
        for u in icons.prefix(5) { if let i = await picture(u, side: 128, cover: false) { return (i, true) } }
        return (nil, true)
    }

    private func picture(_ url: URL, side: Int, cover: Bool) async -> Data? {
        var parts = URLComponents(url: url, resolvingAgainstBaseURL: true)
        if parts?.scheme == "http" { parts?.scheme = "https" }
        guard let u = parts?.url, let (data, _) = try? await get(u, limit: 12_000_000),
              let source = CGImageSourceCreateWithData(data as CFData, nil) else { return nil }
        // An .ico holds several sizes; take the largest.
        let sizes = (0..<CGImageSourceGetCount(source)).map { n -> Int in
            (CGImageSourceCopyPropertiesAtIndex(source, n, nil) as? [CFString: Any])?[kCGImagePropertyPixelWidth] as? Int ?? 0
        }
        guard let best = sizes.indices.max(by: { sizes[$0] < sizes[$1] }), sizes[best] >= (cover ? 100 : 16) else { return nil }
        let options: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: side]
        guard let image = CGImageSourceCreateThumbnailAtIndex(source, cover ? 0 : best, options as CFDictionary) else { return nil }
        let clear = ![.none, .noneSkipFirst, .noneSkipLast].contains(image.alphaInfo)
        return NSBitmapImageRep(cgImage: image).representation(using: clear ? .png : .jpeg, properties: [.compressionFactor: 0.8])
    }

    private func get(_ url: URL, limit: Int) async throws -> (Data, URL) {
        guard url.scheme == "https", let host = url.host, Self.isPublic(host) else { throw URLError(.badURL) }
        let (file, response) = try await session.download(from: url, delegate: Guard())
        defer { try? FileManager.default.removeItem(at: file) }
        guard let r = response as? HTTPURLResponse, r.statusCode == 200, let end = r.url else { throw URLError(.badServerResponse) }
        guard let size = try file.resourceValues(forKeys: [.fileSizeKey]).fileSize, size > 0, size <= limit else { throw URLError(.dataLengthExceedsMaximum) }
        return (try Data(contentsOf: file), end)
    }

    /// Stops a public page from sending us on to a private address.
    private final class Guard: NSObject, URLSessionTaskDelegate {
        func urlSession(_ s: URLSession, task: URLSessionTask, willPerformHTTPRedirection r: HTTPURLResponse, newRequest q: URLRequest, completionHandler done: @escaping (URLRequest?) -> Void) {
            done(q.url?.scheme == "https" && Previews.isPublic(q.url?.host ?? "") ? q : nil)
        }
    }

    static func isPublic(_ host: String) -> Bool {
        let h = host.lowercased()
        guard h.contains("."), !h.contains(":"), h.contains(where: \.isLetter) else { return false } // no bare names or number addresses
        return ![".local", ".internal", ".lan", ".home", ".corp", ".intranet", ".localhost", ".test", ".arpa"].contains { h.hasSuffix($0) }
    }

    private static func isPersonal(_ p: URLComponents) -> Bool {
        if p.user != nil { return true }
        let words = ["token", "auth", "session", "sid", "key", "secret", "password", "code", "ticket", "signature", "sig", "unsubscribe", "confirm", "verify", "reset", "logout", "invite"]
        let names = (p.queryItems ?? []).map { $0.name.lowercased() }, path = p.path.lowercased()
        return names.contains { n in words.contains { n.contains($0) } } || ["unsubscribe", "logout", "signout", "confirm", "verify", "reset", "invite"].contains { path.contains($0) }
    }

    /// The attributes of each <meta> and <link>.
    private static func tags(in html: String) -> [[String: String]] {
        let tag = try! NSRegularExpression(pattern: "<(?:meta|link)\\b[^>]{1,3000}>", options: .caseInsensitive)
        let part = try! NSRegularExpression(pattern: "([a-zA-Z:-]+)\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s\"'>]+))")
        let s = html as NSString
        return tag.matches(in: html, range: NSRange(location: 0, length: s.length)).prefix(400).map { m in
            let t = s.substring(with: m.range) as NSString
            return part.matches(in: t as String, range: NSRange(location: 0, length: t.length)).reduce(into: [:]) { d, a in
                let v = (2...4).map { a.range(at: $0) }.first { $0.location != NSNotFound }
                if let v { d[t.substring(with: a.range(at: 1)).lowercased()] = t.substring(with: v) }
            }
        }
    }
}
