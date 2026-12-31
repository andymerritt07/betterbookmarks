import AppKit
// Renders the app icon: a white bookmark on a blue gradient.
let out = CommandLine.arguments[1]
for (size, name) in [(16,"16x16"),(32,"16x16@2x"),(32,"32x32"),(64,"32x32@2x"),(128,"128x128"),(256,"128x128@2x"),(256,"256x256"),(512,"256x256@2x"),(512,"512x512"),(1024,"512x512@2x")] {
    let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: size, pixelsHigh: size, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    let k = CGFloat(size) / 256
    func p(_ x: CGFloat, _ y: CGFloat) -> NSPoint { NSPoint(x: x * k, y: (256 - y) * k) }
    let back = NSBezierPath(roundedRect: NSRect(x: 25 * k, y: 25 * k, width: 206 * k, height: 206 * k), xRadius: 46 * k, yRadius: 46 * k)
    NSGradient(starting: NSColor(srgbRed: 0.24, green: 0.62, blue: 0.98, alpha: 1), ending: NSColor(srgbRed: 0.05, green: 0.38, blue: 0.86, alpha: 1))!.draw(in: back, angle: -90)
    let mark = NSBezierPath() // a ribbon with a notched end
    mark.move(to: p(98, 72)); mark.line(to: p(158, 72)); mark.curve(to: p(170, 84), controlPoint1: p(165, 72), controlPoint2: p(170, 77))
    mark.line(to: p(170, 186)); mark.line(to: p(128, 156)); mark.line(to: p(86, 186)); mark.line(to: p(86, 84))
    mark.curve(to: p(98, 72), controlPoint1: p(86, 77), controlPoint2: p(91, 72)); mark.close()
    NSColor.white.setFill(); mark.fill()
    NSGraphicsContext.restoreGraphicsState()
    try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: "\(out)/icon_\(name).png"))
}
