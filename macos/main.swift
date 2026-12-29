// Copy Page PDF Helper — macOS native messaging host for the "Copy Page as PDF" extension.
// No UI, no Dock icon (LSUIElement). Two modes:
//  1. Opened by the user (no chrome-extension:// argument): register this app with Chromium browsers, then quit.
//  2. Launched by the browser (argument chrome-extension://<id>/): read one message {name, data(base64 PDF)},
//     save the PDF to ~/Library/Caches/CopyPagePDF, put the FILE on the clipboard, reply, quit.
import AppKit
import Foundation

let hostName = "com.eason.copy_page_pdf"
let extensionIDs = ["lmahaaejnpkocljkngnbpmgkkiepnbed", "maoccdldjffgggdfdhmboflikjehljbj"]
let fm = FileManager.default
let home = fm.homeDirectoryForCurrentUser

func browserDirs() -> [URL] {
    let base = home.appendingPathComponent("Library/Application Support")
    return ["Google/Chrome", "Google/Chrome Beta", "Google/Chrome Canary", "Chromium",
            "BraveSoftware/Brave-Browser", "Microsoft Edge", "Arc/User Data", "Vivaldi"]
        .map { base.appendingPathComponent($0) }
}

func register() -> Int {
    let exe = URL(fileURLWithPath: CommandLine.arguments[0]).resolvingSymlinksInPath().path
    let manifest: [String: Any] = [
        "name": hostName,
        "description": "Copy Page as PDF clipboard helper",
        "path": exe,
        "type": "stdio",
        "allowed_origins": extensionIDs.map { "chrome-extension://\($0)/" },
    ]
    let data = try! JSONSerialization.data(withJSONObject: manifest, options: [.prettyPrinted, .sortedKeys])
    var n = 0
    for dir in browserDirs() where fm.fileExists(atPath: dir.path) {
        let hosts = dir.appendingPathComponent("NativeMessagingHosts")
        try? fm.createDirectory(at: hosts, withIntermediateDirectories: true)
        if (try? data.write(to: hosts.appendingPathComponent("\(hostName).json"))) != nil { n += 1 }
    }
    return n
}

func reply(_ obj: [String: Any]) {
    let d = try! JSONSerialization.data(withJSONObject: obj)
    var len = UInt32(d.count).littleEndian
    FileHandle.standardOutput.write(Data(bytes: &len, count: 4))
    FileHandle.standardOutput.write(d)
}

func readExactly(_ n: Int) -> Data? {
    var buf = Data()
    while buf.count < n {
        let chunk = FileHandle.standardInput.readData(ofLength: n - buf.count)
        if chunk.isEmpty { return nil }
        buf.append(chunk)
    }
    return buf
}

func safeName(_ raw: String) -> String {
    var s = raw.components(separatedBy: CharacterSet(charactersIn: "/\\:\0").union(.controlCharacters)).joined(separator: " ")
    s = s.trimmingCharacters(in: .whitespaces)
    while s.hasPrefix(".") { s.removeFirst() }
    if s.isEmpty { s = "page.pdf" }
    if !s.lowercased().hasSuffix(".pdf") { s += ".pdf" }
    return String(s.prefix(150))
}

func serve() {
    guard let hdr = readExactly(4) else { return }
    let len = hdr.withUnsafeBytes { Int(UInt32(littleEndian: $0.loadUnaligned(as: UInt32.self))) }
    guard len > 0, len < 512 * 1024 * 1024, let body = readExactly(len),
          let msg = try? JSONSerialization.jsonObject(with: body) as? [String: Any],
          let b64 = msg["data"] as? String, let pdf = Data(base64Encoded: b64) else {
        reply(["ok": false, "error": "bad message"]); return
    }
    let root = home.appendingPathComponent("Library/Caches/CopyPagePDF")
    try? fm.createDirectory(at: root, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
    // prune entries older than 2 days
    if let items = try? fm.contentsOfDirectory(at: root, includingPropertiesForKeys: [.contentModificationDateKey]) {
        for u in items {
            if let d = (try? u.resourceValues(forKeys: [.contentModificationDateKey]))?.contentModificationDate,
               Date().timeIntervalSince(d) > 2 * 86400 { try? fm.removeItem(at: u) }
        }
    }
    let dir = root.appendingPathComponent("\(Int(Date().timeIntervalSince1970))-\(getpid())")
    try? fm.createDirectory(at: dir, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
    let file = dir.appendingPathComponent(safeName(msg["name"] as? String ?? "page.pdf"))
    do { try pdf.write(to: file) } catch { reply(["ok": false, "error": "write: \(error.localizedDescription)"]); return }
    let pb = NSPasteboard.general
    pb.clearContents()
    // Write the file URL eagerly (writeObjects can be lazy and is lost when this short-lived process exits).
    let item = NSPasteboardItem()
    var ok = item.setString(file.absoluteString, forType: .fileURL)
    ok = pb.writeObjects([item]) && ok
    reply(ok ? ["ok": true, "path": file.path, "bytes": pdf.count] : ["ok": false, "error": "clipboard write failed", "path": file.path])
}

if CommandLine.arguments.dropFirst().contains(where: { $0.hasPrefix("chrome-extension://") }) {
    serve()
} else if CommandLine.arguments.contains("--register") {
    print("registered for \(register()) browser(s)")
} else {
    // Opened from Finder: register silently, confirm with a system notification-style alert once.
    let n = register()
    let app = NSApplication.shared
    app.setActivationPolicy(.accessory)
    app.activate(ignoringOtherApps: true)
    let a = NSAlert()
    a.messageText = n > 0 ? "Copy Page PDF Helper is ready" : "No supported browser found"
    a.informativeText = n > 0
        ? "Registered with \(n) browser profile folder(s). You can close this; it runs only when you copy a page. To remove it, move the app to the Trash."
        : "Open Chrome (or Brave, Edge, Arc) once, then open this app again."
    a.runModal()
}
