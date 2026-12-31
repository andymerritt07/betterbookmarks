import AppKit
// Renders the app icon: an open book on an indigo gradient.
let out = CommandLine.arguments[1]
for (size, name) in [(16,"16x16"),(32,"16x16@2x"),(32,"32x32"),(64,"32x32@2x"),(128,"128x128"),(256,"128x128@2x"),(256,"256x256"),(512,"256x256@2x"),(512,"512x512"),(1024,"512x512@2x")] {
    let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: size, pixelsHigh: size, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    let k = CGFloat(size) / 256
    func p(_ x: CGFloat, _ y: CGFloat) -> NSPoint { NSPoint(x: x * k, y: (256 - y) * k) }
    let back = NSBezierPath(roundedRect: NSRect(x: 25 * k, y: 25 * k, width: 206 * k, height: 206 * k), xRadius: 46 * k, yRadius: 46 * k)
    NSGradient(starting: NSColor(srgbRed: 0.48, green: 0.46, blue: 0.94, alpha: 1), ending: NSColor(srgbRed: 0.27, green: 0.25, blue: 0.71, alpha: 1))!.draw(in: back, angle: -90)
    for (side, colour) in [(CGFloat(-1), NSColor.white), (1, NSColor(srgbRed: 0.83, green: 0.82, blue: 1, alpha: 1))] {
        func q(_ dx: CGFloat, _ y: CGFloat) -> NSPoint { p(128 + side * dx, y) }
        let page = NSBezierPath()
        page.move(to: q(3, 92)); page.curve(to: q(66, 79), controlPoint1: q(19, 78), controlPoint2: q(42, 76))
        page.line(to: q(66, 173)); page.curve(to: q(3, 186), controlPoint1: q(42, 170), controlPoint2: q(19, 173))
        page.close(); colour.setFill(); page.fill()
    }
    NSGraphicsContext.restoreGraphicsState()
    try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: "\(out)/icon_\(name).png"))
}
