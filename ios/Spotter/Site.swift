// The files Spotter is made of (the same ones as on the website). A copy comes with the app, so it opens without internet.
// When the website has a newer version, the app downloads the files that changed and checks each one against the list.
// If a new version doesn't start, the app goes back to the last one that did.
import CryptoKit
import Foundation
import WebKit

@MainActor
final class Site: NSObject, WKURLSchemeHandler {
    // The camera only works in a page that counts as secure. For an app that means the name has to be "localhost".
    static let scheme = "spotter"
    static let home = URL(string: "spotter://localhost/index.html")!
    static let source = URL(string: "https://jordanu307.github.io/gym-focus-app/")!

    // app-files.json: made by scripts/app-files.mjs every time the website is built.
    struct List: Codable {
        let id: String
        let built: Int              // seconds since 1970, so an older version never replaces a newer one
        let files: [String: String] // path: SHA-256
    }

    private var root: URL
    private var list: List
    private(set) var isNew = false // running a downloaded version that hasn't proved it starts
    private static let saved = UserDefaults.standard
    private static let listName = "app-files.json"

    override init() {
        (root, list, isNew) = Site.newest()
        super.init()
    }

    // ---------- Which version to show ----------
    private static func folder(_ name: String) -> URL {
        URL.applicationSupportDirectory.appending(path: "Site").appending(path: name)
    }

    private static func list(in folder: URL) -> List? {
        guard let data = try? Data(contentsOf: folder.appending(path: listName)) else { return nil }
        return try? JSONDecoder().decode(List.self, from: data)
    }

    private static func newest() -> (URL, List, Bool) {
        guard let packed = Bundle.main.url(forResource: "site", withExtension: nil), let own = list(in: packed) else {
            fatalError("The app has no copy of Spotter in it. Run `npm run ios` first, then build again.")
        }
        if let id = saved.string(forKey: "site"), let better = list(in: folder(id)), better.id == id, better.built > own.built {
            return (folder(id), better, saved.string(forKey: "siteWorks") != id)
        }
        return (packed, own, false)
    }

    func useNewest() { (root, list, isNew) = Site.newest() }

    // The page says it's up and running.
    func works() {
        guard isNew else { return }
        isNew = false
        Site.saved.set(list.id, forKey: "siteWorks")
        let all = (try? FileManager.default.contentsOfDirectory(at: Site.folder(""), includingPropertiesForKeys: nil)) ?? []
        for old in all where old.lastPathComponent != list.id { try? FileManager.default.removeItem(at: old) }
    }

    // It never came up: forget this version and don't download it again.
    func giveUp() {
        Site.saved.set(list.id, forKey: "siteBroken")
        Site.saved.removeObject(forKey: "site")
        try? FileManager.default.removeItem(at: Site.folder(list.id))
        useNewest()
    }

    // ---------- Updates ----------
    private func get(_ path: String) async throws -> Data {
        var request = URLRequest(url: Site.source.appending(path: path))
        request.cachePolicy = .reloadIgnoringLocalCacheData
        request.timeoutInterval = 20
        let (data, answer) = try await URLSession.shared.data(for: request)
        guard (answer as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
        return data
    }

    // Downloads a newer version if there is one. True when it's ready to switch to.
    func update() async -> Bool {
        let files = FileManager.default, draft = Site.folder("draft")
        do {
            let new = try JSONDecoder().decode(List.self, from: try await get(Site.listName))
            guard new.id != list.id, new.built > list.built, new.files["index.html"] != nil,
                  Site.saved.string(forKey: "siteBroken") != new.id else { return false }
            if Site.saved.string(forKey: "site") == new.id, Site.list(in: Site.folder(new.id)) != nil { return true }
            try? files.removeItem(at: draft)
            try files.createDirectory(at: draft, withIntermediateDirectories: true)
            for (path, hash) in new.files {
                guard Site.isPlain(path) else { throw URLError(.badURL) }
                let to = draft.appending(path: path)
                try files.createDirectory(at: to.deletingLastPathComponent(), withIntermediateDirectories: true)
                if list.files[path] == hash {
                    try files.copyItem(at: root.appending(path: path), to: to)
                } else {
                    let data = try await get(path)
                    guard SHA256.hash(data: data).map({ String(format: "%02x", $0) }).joined() == hash else { throw URLError(.cannotDecodeContentData) }
                    try data.write(to: to)
                }
            }
            try JSONEncoder().encode(new).write(to: draft.appending(path: Site.listName))
            let place = Site.folder(new.id)
            try? files.removeItem(at: place)
            try files.moveItem(at: draft, to: place)
            var main = Site.folder(""), rules = URLResourceValues()
            rules.isExcludedFromBackup = true // it can always be downloaded again
            try? main.setResourceValues(rules)
            Site.saved.set(new.id, forKey: "site")
            return true
        } catch {
            return false // no internet, or the website is changing right now: try again next time
        }
    }

    // Only ordinary names like "assets/index-abc.js", never a way out of the folder.
    private static func isPlain(_ path: String) -> Bool {
        !path.isEmpty && !path.hasPrefix("/") && !path.contains("..") && path.range(of: "^[A-Za-z0-9._/-]+$", options: .regularExpression) != nil
    }

    // ---------- Handing files to the page ----------
    private static let kinds = [
        "html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "css": "text/css; charset=utf-8", "json": "application/json",
        "webmanifest": "application/manifest+json", "svg": "image/svg+xml", "png": "image/png", "webp": "image/webp", "jpg": "image/jpeg",
        "ico": "image/x-icon", "woff2": "font/woff2", "txt": "text/plain; charset=utf-8",
    ]

    func webView(_ webView: WKWebView, start task: any WKURLSchemeTask) {
        guard let url = task.request.url else { return task.didFailWithError(URLError(.badURL)) }
        let asked = String(url.path(percentEncoded: false).drop(while: { $0 == "/" })), path = asked.isEmpty ? "index.html" : asked
        var status = 404, data = Data(), kind = "text/plain"
        if list.files[path] != nil, Site.isPlain(path), let found = try? Data(contentsOf: root.appending(path: path)) {
            (status, data, kind) = (200, found, Site.kinds[(path as NSString).pathExtension] ?? "application/octet-stream")
        }
        let head = ["Content-Type": kind, "Content-Length": String(data.count), "Cache-Control": "no-cache"]
        guard let answer = HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: head) else { return task.didFailWithError(URLError(.unknown)) }
        task.didReceive(answer)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: any WKURLSchemeTask) {} // every file is sent in one go, so there's nothing to stop
}
