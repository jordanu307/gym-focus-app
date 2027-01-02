// Shows Spotter full screen, and does the things a web page can't: real taps you can feel, keeping the screen on, telling you
// rest is over while the phone is locked, Apple's sign-in window for Google, and the share sheet.
// The page asks for them through src/lib/native.js.
import AuthenticationServices
import SafariServices
import UIKit
import UserNotifications
import WebKit

final class WebScreen: UIViewController {
    private let site = Site()
    private var web: WKWebView!
    private var lightClock: Bool?      // the phone's clock and battery: white on dark pages. nil follows the phone.
    private var started = false        // the page said it's running
    private var updateReady = false
    private var looking = false
    private var lastLook = Date.distantPast
    private var signingIn: ASWebAuthenticationSession?

    override var preferredStatusBarStyle: UIStatusBarStyle {
        guard let lightClock else { return .default }
        return lightClock ? .lightContent : .darkContent
    }

    override func loadView() {
        let setup = WKWebViewConfiguration()
        setup.setURLSchemeHandler(site, forURLScheme: Site.scheme)
        setup.allowsInlineMediaPlayback = true
        setup.mediaTypesRequiringUserActionForPlayback = []
        setup.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "spotter")
        web = WKWebView(frame: .zero, configuration: setup)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.allowsLinkPreview = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        // The page's own background while it loads, so there's no white flash in dark mode.
        web.isOpaque = false
        web.backgroundColor = UIColor { $0.userInterfaceStyle == .dark ? UIColor(red: 0.067, green: 0.071, blue: 0.102, alpha: 1) : .white }
        #if DEBUG
        web.isInspectable = true
        #endif
        view = web
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        showSite()
    }

    private func showSite() {
        started = false
        web.load(URLRequest(url: Site.home))
        guard site.isNew else { return }
        Task {
            try? await Task.sleep(for: .seconds(15))
            guard !started, site.isNew else { return }
            site.giveUp()
            showSite()
        }
    }

    // Every time you come back to the app, but not more than once every few minutes.
    func lookForUpdate() {
        guard !looking, !updateReady, Date.now.timeIntervalSince(lastLook) > 180 else { return }
        looking = true
        Task {
            updateReady = await site.update()
            looking = false
            lastLook = .now
            if updateReady { _ = try? await web.evaluateJavaScript("window.dispatchEvent(new Event('spotter-update')); true") }
        }
    }

    private var front: UIViewController {
        var top: UIViewController = self
        while let next = top.presentedViewController { top = next }
        return top
    }
}

// ---------- What the page can ask for ----------
extension WebScreen: WKScriptMessageHandlerWithReply {
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) async -> (Any?, String?) {
        // Only Spotter's own page may ask.
        guard message.frameInfo.isMainFrame, message.frameInfo.securityOrigin.protocol == Site.scheme,
              let ask = message.body as? [String: Any], let job = ask["do"] as? String else { return (nil, "not allowed") }
        switch job {
        case "ready":
            started = true
            site.works()
            return (updateReady, nil)
        case "update":
            updateReady = false
            site.useNewest()
            showSite()
        case "haptic": buzz(ask["kind"] as? String)
        case "awake": UIApplication.shared.isIdleTimerDisabled = ask["on"] as? Bool ?? false
        case "clock":
            lightClock = ask["light"] as? Bool
            setNeedsStatusBarAppearanceUpdate()
        case "alerts":
            return ((try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])) ?? false, nil)
        case "rest": await remind(at: ask["at"] as? Double, next: ask["next"] as? String)
        case "signIn": return (await signIn(ask["url"] as? String), nil)
        case "share": return (await share(ask), nil)
        default: return (nil, "unknown")
        }
        return (true, nil)
    }

    private func buzz(_ kind: String?) {
        switch kind {
        case "success": UINotificationFeedbackGenerator().notificationOccurred(.success)
        case "alert":
            UINotificationFeedbackGenerator().notificationOccurred(.warning)
            Task {
                try? await Task.sleep(for: .milliseconds(450))
                UINotificationFeedbackGenerator().notificationOccurred(.warning)
            }
        default: UIImpactFeedbackGenerator(style: .light).impactOccurred()
        }
    }

    // One reminder at a time. iOS only shows it when Spotter isn't on the screen; when it is, the page does the chime.
    private func remind(at time: Double?, next: String?) async {
        let center = UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers: ["rest"])
        guard let time else { return }
        let left = time / 1000 - Date.now.timeIntervalSince1970
        guard left > 1 else { return }
        let note = UNMutableNotificationContent()
        note.title = "Rest is over"
        note.body = next ?? "Time for your next set."
        note.sound = .default
        note.interruptionLevel = .active
        try? await center.add(UNNotificationRequest(identifier: "rest", content: note, trigger: UNTimeIntervalNotificationTrigger(timeInterval: left, repeats: false)))
    }

    // Google doesn't allow its sign-in page inside an app, so Apple's own window shows it. The page gets back the address it ended on.
    private func signIn(_ address: String?) async -> String? {
        guard let address, let url = URL(string: address), url.scheme == "https", url.host() == "lznnwetlyyshqgngfgef.supabase.co" else { return nil }
        return await withCheckedContinuation { wait in
            let once = Once(wait)
            let session = ASWebAuthenticationSession(url: url, callbackURLScheme: "io.github.jordanu307.spotter") { back, _ in
                once.finish(back?.absoluteString)
            }
            session.presentationContextProvider = self
            signingIn = session
            if !session.start() { once.finish(nil) }
        }
    }

    // A file (a video or a picture) or a link. True if it was sent or saved.
    private func share(_ ask: [String: Any]) async -> Bool {
        var things: [Any] = [], temporary: URL?
        if let text = ask["data"] as? String, let data = Data(base64Encoded: text) {
            let name = ((ask["name"] as? String ?? "spotter") as NSString).lastPathComponent
            let file = URL.temporaryDirectory.appending(path: name)
            guard (try? data.write(to: file)) != nil else { return false }
            things = [file]
            temporary = file
        } else {
            if let text = ask["text"] as? String { things.append(text) }
            if let link = ask["url"] as? String, let url = URL(string: link), url.scheme == "https" { things.append(url) }
        }
        guard !things.isEmpty else { return false }
        let sheet = UIActivityViewController(activityItems: things, applicationActivities: nil)
        let sent: Bool = await withCheckedContinuation { wait in
            let once = Once(wait)
            sheet.completionWithItemsHandler = { _, done, _, _ in once.finish(done) }
            front.present(sheet, animated: true)
        }
        if let temporary { try? FileManager.default.removeItem(at: temporary) }
        return sent
    }
}

// Apple's sheets can report back twice. Only the first answer counts.
private final class Once<Answer> {
    private var wait: CheckedContinuation<Answer, Never>?
    init(_ wait: CheckedContinuation<Answer, Never>) { self.wait = wait }
    func finish(_ answer: Answer) {
        wait?.resume(returning: answer)
        wait = nil
    }
}

extension WebScreen: ASWebAuthenticationPresentationContextProviding {
    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor { view.window ?? ASPresentationAnchor() }
}

// ---------- Links, the camera, and getting back up ----------
extension WebScreen: WKNavigationDelegate, WKUIDelegate {
    // Spotter itself stays here. Privacy, terms and other websites open in Safari's window on top, with a Done button.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let url = action.request.url else { return .cancel }
        switch url.scheme {
        case Site.scheme:
            let page = url.lastPathComponent
            if ["", "/", "index.html"].contains(page) { return .allow }
            front.present(SFSafariViewController(url: Site.source.appending(path: page)), animated: true)
        case "https", "http": front.present(SFSafariViewController(url: url), animated: true)
        case "mailto": await UIApplication.shared.open(url)
        default: break
        }
        return .cancel
    }

    // iOS asks you about the camera once. Without this, the page would ask a second time.
    @objc(webView:requestMediaCapturePermissionForOrigin:initiatedByFrame:type:decisionHandler:)
    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping @MainActor (WKPermissionDecision) -> Void) {
        decisionHandler(origin.protocol == Site.scheme && type == .camera ? .grant : .deny)
    }

    // The phone ran out of memory and closed the page. Your workout is saved after every tap, so open it again.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { showSite() }
}
