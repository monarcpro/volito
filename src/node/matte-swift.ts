/**
 * The subject finder for cutouts on macOS: a small Swift program over Apple's Vision framework, compiled the first
 * time it is needed (src/node/matte.ts) and kept in Volito's cache. It reads "input<TAB>output" lines on stdin —
 * pictures in order, a video's frames one after another — and writes each one's matte as an 8-bit grey PNG of the
 * same size (white = subject).
 *
 *   any     Vision's "lift subject" (VNGenerateForegroundInstanceMaskRequest, macOS 14+): every foreground
 *           thing, whatever it is. Falls back to person on older systems.
 *   person  person segmentation (VNGeneratePersonSegmentationRequest, accurate), as a sequence so a video's
 *           frames are read together (steadier edges).
 *   median  (second argument) each matte is the median of itself and its neighbours: no flicker on footage.
 */
export const MATTE_SWIFT = String.raw`
import CoreImage
import Foundation
import ImageIO
import UniformTypeIdentifiers
import Vision

let args = CommandLine.arguments
if args.count > 1 && args[1] == "--version" { print("volito-matte 1"); exit(0) }
var mode = args.count > 1 ? args[1] : "any"
let median = args.count > 2 && args[2] == "median"
let ci = CIContext(options: [.workingColorSpace: NSNull()])
let gray = CGColorSpaceCreateDeviceGray()
let sequence = VNSequenceRequestHandler()
if mode == "any" { if #available(macOS 14.0, *) {} else { mode = "person" } }

func fail(_ s: String) { FileHandle.standardError.write((s + "\n").data(using: .utf8)!) }

func load(_ path: String) -> CGImage? {
    guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: path) as CFURL, nil) else { return nil }
    return CGImageSourceCreateImageAtIndex(src, 0, nil)
}

func grayBytes(_ cg: CGImage, _ w: Int, _ h: Int) -> [UInt8] {
    var buf = [UInt8](repeating: 0, count: w * h)
    buf.withUnsafeMutableBytes { p in
        if let ctx = CGContext(data: p.baseAddress, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w, space: gray, bitmapInfo: CGImageAlphaInfo.none.rawValue) {
            ctx.interpolationQuality = .high
            ctx.draw(cg, in: CGRect(x: 0, y: 0, width: w, height: h))
        }
    }
    return buf
}

func bytesOf(_ buffer: CVPixelBuffer, _ w: Int, _ h: Int) -> [UInt8] {
    var image = CIImage(cvPixelBuffer: buffer)
    let sx = CGFloat(w) / image.extent.width, sy = CGFloat(h) / image.extent.height
    if abs(sx - 1) > 0.001 || abs(sy - 1) > 0.001 {
        image = image.applyingFilter("CILanczosScaleTransform", parameters: [kCIInputScaleKey: sy, kCIInputAspectRatioKey: sx / sy])
    }
    guard let cg = ci.createCGImage(image, from: CGRect(x: 0, y: 0, width: w, height: h), format: .L8, colorSpace: gray) else { return [UInt8](repeating: 0, count: w * h) }
    return grayBytes(cg, w, h)
}

func matte(_ cg: CGImage) -> [UInt8] {
    let w = cg.width, h = cg.height
    do {
        if mode == "any", #available(macOS 14.0, *) {
            let request = VNGenerateForegroundInstanceMaskRequest()
            let handler = VNImageRequestHandler(cgImage: cg, options: [:])
            try handler.perform([request])
            guard let result = request.results?.first else { return [UInt8](repeating: 0, count: w * h) }
            let mask = try result.generateScaledMaskForImage(forInstances: result.allInstances, from: handler)
            return bytesOf(mask, w, h)
        }
        let request = VNGeneratePersonSegmentationRequest()
        request.qualityLevel = .accurate
        request.outputPixelFormat = kCVPixelFormatType_OneComponent8
        try sequence.perform([request], on: cg)
        guard let mask = request.results?.first?.pixelBuffer else { return [UInt8](repeating: 0, count: w * h) }
        return bytesOf(mask, w, h)
    } catch {
        fail("vision: \(error)")
        return [UInt8](repeating: 0, count: w * h)
    }
}

func write(_ bytes: [UInt8], _ w: Int, _ h: Int, _ path: String) -> Bool {
    let data = Data(bytes) as CFData
    guard let provider = CGDataProvider(data: data),
          let cg = CGImage(width: w, height: h, bitsPerComponent: 8, bitsPerPixel: 8, bytesPerRow: w, space: gray, bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.none.rawValue), provider: provider, decode: nil, shouldInterpolate: false, intent: .defaultIntent),
          let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: path) as CFURL, UTType.png.identifier as CFString, 1, nil) else { return false }
    CGImageDestinationAddImage(dest, cg, nil)
    return CGImageDestinationFinalize(dest)
}

func med3(_ a: [UInt8], _ b: [UInt8], _ c: [UInt8]) -> [UInt8] {
    if a.count != b.count || b.count != c.count { return b }
    var out = [UInt8](repeating: 0, count: b.count)
    for i in 0..<b.count {
        let x = a[i], y = b[i], z = c[i]
        out[i] = max(min(x, y), min(max(x, y), z))
    }
    return out
}

var jobs: [(String, String)] = []
while let line = readLine() {
    let parts = line.split(separator: "\t", maxSplits: 1).map(String.init)
    if parts.count == 2 { jobs.append((parts[0], parts[1])) }
}
var failed = 0
var prev: [UInt8]? = nil
var cur: (bytes: [UInt8], w: Int, h: Int, out: String)? = nil
func flush(_ next: [UInt8]?) {
    guard let c = cur else { return }
    let p = prev ?? c.bytes, n = next ?? c.bytes
    let b = median ? med3(p, c.bytes, n) : c.bytes
    if !write(b, c.w, c.h, c.out) { failed += 1; fail("could not write \(c.out)") }
    prev = c.bytes
}
for (input, output) in jobs {
    autoreleasepool {
        guard let cg = load(input) else { failed += 1; fail("could not read \(input)"); return }
        let m = matte(cg)
        flush(m)
        cur = (m, cg.width, cg.height, output)
    }
}
flush(nil)
print("done \(jobs.count - failed)")
exit(failed > 0 ? 1 : 0)
`;
