// JCV Awards · detecta las caras de las fotos de nominados con Vision (macOS), sin mandar nada a internet. Ver scripts/jcv-recortar-fotos.py.
import Foundation
import Vision
import ImageIO
// Uso: caras <archivo>... → por archivo una línea JSON con las caras (0..1, origen arriba a la izquierda, ya rotado por EXIF)
for path in CommandLine.arguments.dropFirst() {
  let url = URL(fileURLWithPath: path)
  guard let src = CGImageSourceCreateWithURL(url as CFURL, nil),
        let img = CGImageSourceCreateImageAtIndex(src, 0, nil) else { print("{\"f\":\"\(url.lastPathComponent)\",\"error\":1}"); continue }
  let props = CGImageSourceCopyPropertiesAtIndex(src, 0, nil) as? [CFString: Any]
  let o = (props?[kCGImagePropertyOrientation] as? UInt32).flatMap { CGImagePropertyOrientation(rawValue: $0) } ?? .up
  let req = VNDetectFaceLandmarksRequest()
  try? VNImageRequestHandler(cgImage: img, orientation: o, options: [:]).perform([req])
  let caras = (req.results ?? []).map { r -> String in
    let b = r.boundingBox
    // Centro de la nariz (si hay), en coordenadas de la imagen, origen arriba a la izquierda
    var nx = b.midX, ny = 1 - b.midY
    if let pts = r.landmarks?.nose?.normalizedPoints, !pts.isEmpty {
      let mx = pts.map { $0.x }.reduce(0, +) / CGFloat(pts.count), my = pts.map { $0.y }.reduce(0, +) / CGFloat(pts.count)
      nx = b.minX + mx * b.width; ny = 1 - (b.minY + my * b.height)
    }
    return String(format: "[%.4f,%.4f,%.4f,%.4f,%.2f,%.4f,%.4f]", b.minX, 1 - b.maxY, b.width, b.height, r.confidence, nx, ny)
  }
  print("{\"f\":\"\(url.lastPathComponent)\",\"caras\":[\(caras.joined(separator: ","))]}")
}
