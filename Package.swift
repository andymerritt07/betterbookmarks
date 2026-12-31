// swift-tools-version:5.9
import PackageDescription

let package = Package(
    name: "BetterBookmarks",
    platforms: [.macOS(.v14)],
    targets: [
        .executableTarget(name: "BetterBookmarks", path: "Sources/BetterBookmarks")
    ]
)
