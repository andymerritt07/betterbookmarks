import Foundation

/// The library on disk: one readable JSON file, plus a copy from each of the last 14 days it changed.
struct Library {
    let folder: URL
    var file: URL { folder.appendingPathComponent("library.json") }
    private var backups: URL { folder.appendingPathComponent("Backups") }

    static let standard: Library = {
        // BETTERBOOKMARKS_DATA points a test run at its own folder.
        if let path = ProcessInfo.processInfo.environment["BETTERBOOKMARKS_DATA"], !path.isEmpty {
            return Library(folder: URL(fileURLWithPath: path))
        }
        return Library(folder: URL.applicationSupportDirectory.appendingPathComponent("BetterBookmarks"))
    }()

    struct Unreadable: LocalizedError {
        let folder: URL
        var errorDescription: String? { "library.json is damaged. Earlier copies are in \(folder.path)/Backups." }
    }

    /// "" when there's no library yet. A damaged file throws, so it's never mistaken for an empty library.
    func load() throws -> String {
        guard FileManager.default.fileExists(atPath: file.path) else { return "" }
        let data = try Data(contentsOf: file)
        guard Self.isObject(data), let text = String(data: data, encoding: .utf8) else { throw Unreadable(folder: folder) }
        return text
    }

    func save(_ text: String) throws {
        let data = Data(text.utf8)
        guard Self.isObject(data) else { throw CocoaError(.fileWriteUnknown) }
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try backUp()
        try data.write(to: file, options: .atomic)
    }

    /// Keeps the file as it was before the first change of each day.
    private func backUp() throws {
        let fm = FileManager.default
        guard fm.fileExists(atPath: file.path) else { return }
        let day = Date().formatted(.iso8601.year().month().day())
        let copy = backups.appendingPathComponent("library-\(day).json")
        guard !fm.fileExists(atPath: copy.path) else { return }
        try fm.createDirectory(at: backups, withIntermediateDirectories: true)
        try fm.copyItem(at: file, to: copy)
        let old = try fm.contentsOfDirectory(atPath: backups.path)
            .filter { $0.hasPrefix("library-") && $0.hasSuffix(".json") }.sorted().dropLast(14)
        for name in old { try? fm.removeItem(at: backups.appendingPathComponent(name)) }
    }

    private static func isObject(_ data: Data) -> Bool {
        (try? JSONSerialization.jsonObject(with: data)) is [String: Any]
    }
}
