import ExpoModulesCore
import UIKit
import Vision
import ImageIO

/**
 On-device receipt OCR via Apple Vision.
 Returns text observations only — no receipt understanding.
 */
public class MarketReceiptOcrModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MarketReceiptOcr")

    Constants([
      "isAvailable": true
    ])

    Function("isAvailable") { () -> Bool in
      true
    }

    AsyncFunction("recognizeReceiptText") { (imageUri: String) -> [String: Any] in
      try await Self.recognize(imageUri: imageUri)
    }
  }

  private static func recognize(imageUri: String) async throws -> [String: Any] {
    let started = CFAbsoluteTimeGetCurrent()

    guard let url = resolveFileURL(imageUri) else {
      throw Exception(name: "InvalidImageUri", description: "Could not resolve image URI.")
    }

    guard let imageSource = CGImageSourceCreateWithURL(url as CFURL, nil),
          let cgImage = CGImageSourceCreateImageAtIndex(imageSource, 0, nil) else {
      throw Exception(name: "ImageLoadFailed", description: "Could not load image for OCR.")
    }

    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.usesLanguageCorrection = true
    request.minimumTextHeight = 0.012

    let preferred = ["tr-TR", "en-US"]
    do {
      let supported = try request.supportedRecognitionLanguages()
      let languages = preferred.filter { supported.contains($0) }
      if !languages.isEmpty {
        request.recognitionLanguages = languages
      }
    } catch {
      // Unsupported language list query — keep Vision defaults (no crash).
    }

    let usedLanguages = request.recognitionLanguages

    let handler = VNImageRequestHandler(cgImage: cgImage, options: [:])
    try handler.perform([request])

    let observations = (request.results as? [VNRecognizedTextObservation]) ?? []

    struct RawObs {
      let text: String
      let confidence: Float
      let box: CGRect // Vision: origin bottom-left, normalized
    }

    var raw: [RawObs] = []
    raw.reserveCapacity(observations.count)

    for observation in observations {
      guard let top = observation.topCandidates(1).first else { continue }
      raw.append(
        RawObs(
          text: top.string,
          confidence: top.confidence,
          box: observation.boundingBox
        )
      )
    }

    // Convert to top-left origin for reading order: top→bottom, left→right
    struct LaidOut {
      let text: String
      let confidence: Float
      let x: CGFloat
      let yTop: CGFloat
      let width: CGFloat
      let height: CGFloat
    }

    let laidOut: [LaidOut] = raw.map { obs in
      let b = obs.box
      let yTop = 1.0 - b.origin.y - b.height
      return LaidOut(
        text: obs.text,
        confidence: obs.confidence,
        x: b.origin.x,
        yTop: yTop,
        width: b.width,
        height: b.height
      )
    }
    .sorted { a, b in
      if abs(a.yTop - b.yTop) > 0.018 {
        return a.yTop < b.yTop
      }
      return a.x < b.x
    }

    // Cluster into visual lines
    var linesOut: [[String: Any]] = []
    var currentTexts: [LaidOut] = []
    var currentY: CGFloat?

    func flushLine() {
      guard !currentTexts.isEmpty else { return }
      let sorted = currentTexts.sorted { $0.x < $1.x }
      let joined = sorted.map(\.text).joined(separator: " ")
      let avgConf = sorted.map { Double($0.confidence) }.reduce(0, +) / Double(sorted.count)
      let minX = sorted.map(\.x).min() ?? 0
      let maxX = sorted.map { $0.x + $0.width }.max() ?? minX
      let minY = sorted.map(\.yTop).min() ?? 0
      let maxY = sorted.map { $0.yTop + $0.height }.max() ?? minY
      linesOut.append([
        "text": joined,
        "confidence": avgConf,
        "boundingBox": [
          "x": Double(minX),
          "y": Double(minY),
          "width": Double(maxX - minX),
          "height": Double(maxY - minY)
        ]
      ])
      currentTexts = []
    }

    for item in laidOut {
      if let y = currentY, abs(item.yTop - y) > 0.018 {
        flushLine()
        currentY = item.yTop
      } else if currentY == nil {
        currentY = item.yTop
      }
      currentTexts.append(item)
    }
    flushLine()

    let fullText = linesOut.compactMap { $0["text"] as? String }.joined(separator: "\n")
    let durationMs = Int(((CFAbsoluteTimeGetCurrent() - started) * 1000.0).rounded())

    return [
      "fullText": fullText,
      "lines": linesOut,
      "durationMs": durationMs,
      "recognitionLanguages": usedLanguages
    ]
  }

  private static func resolveFileURL(_ imageUri: String) -> URL? {
    if imageUri.hasPrefix("file://"), let url = URL(string: imageUri) {
      return url
    }
    if imageUri.hasPrefix("/") {
      return URL(fileURLWithPath: imageUri)
    }
    return URL(string: imageUri)
  }
}
