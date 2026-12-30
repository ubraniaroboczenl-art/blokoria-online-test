import SwiftUI
import WebKit

// iOS store candidate. Loads the actual WebGL game over HTTPS.
// A dedicated iOS review, offline behavior and Apple Developer signing are
// required before distributing this build to customers.
private let gameURL = URL(string: "https://blokoria-2-0-lab.onrender.com/")!
private let privacyURL = URL(string: "https://blokoria-2-0-lab.onrender.com/prywatnosc.html")!
private let deletionURL = URL(string: "https://blokoria-2-0-lab.onrender.com/usun-postac.html")!

@main
struct BLOKORIAApp: App {
    var body: some Scene {
        WindowGroup {
            StartScreen()
        }
    }
}

struct StartScreen: View {
    @State private var play = false

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 18) {
                    Image(systemName: "square.stack.3d.up.fill")
                        .resizable()
                        .scaledToFit()
                        .frame(width: 82, height: 82)
                        .foregroundStyle(.teal)
                        .accessibilityHidden(true)
                    Text("BLOKORIA")
                        .font(.system(size: 36, weight: .black, design: .rounded))
                    Text("Odkrywcy Krain")
                        .font(.title3)
                    Text("Buduj, odkrywaj i graj ze znajomymi w świecie 3D.")
                        .multilineTextAlignment(.center)
                    Button {
                        play = true
                    } label: {
                        Label("Uruchom grę", systemImage: "play.fill")
                            .font(.title3.bold())
                            .frame(maxWidth: .infinity)
                            .padding(14)
                    }
                    .buttonStyle(.borderedProminent)
                    ShareLink(item: gameURL) {
                        Label("Zaproś znajomych", systemImage: "square.and.arrow.up")
                    }
                    Link(destination: privacyURL) {
                        Label("Prywatność", systemImage: "hand.raised")
                    }
                    Link(destination: deletionURL) {
                        Label("Usuń postać online", systemImage: "trash")
                    }
                    Text("Do gry online wymagany jest internet. Sprawdź zapis swojej postaci przed zmianą urządzenia.")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.center)
                }
                .padding(24)
                .frame(maxWidth: 520)
                .frame(maxWidth: .infinity)
            }
            .background(Color(red: 0.06, green: 0.13, blue: 0.20))
            .foregroundStyle(.white)
            .navigationDestination(isPresented: $play) {
                GameScreen()
            }
        }
        .tint(.mint)
    }
}

struct GameScreen: View {
    var body: some View {
        BlokoriaWebView()
            .background(Color(red: 0.06, green: 0.13, blue: 0.20))
            .navigationTitle("BLOKORIA")
            .navigationBarTitleDisplayMode(.inline)
            .toolbarBackground(.visible, for: .navigationBar)
    }
}

struct BlokoriaWebView: UIViewRepresentable {
    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.defaultWebpagePreferences.allowsContentJavaScript = true
        let browser = WKWebView(frame: .zero, configuration: config)
        browser.navigationDelegate = context.coordinator
        browser.isOpaque = false
        browser.backgroundColor = UIColor(red: 0.06, green: 0.13, blue: 0.20, alpha: 1)
        browser.scrollView.bounces = false
        browser.load(URLRequest(url: gameURL))
        return browser
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate {
        func webView(_ webView: WKWebView,
                     decidePolicyFor navigationAction: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = navigationAction.request.url else {
                decisionHandler(.cancel)
                return
            }
            // Only our dedicated game host may run inside the application.
            if url.scheme == "https", url.host == gameURL.host {
                decisionHandler(.allow)
                return
            }
            decisionHandler(.cancel)
            if navigationAction.navigationType == .linkActivated,
               url.scheme == "https" || url.scheme == "mailto" {
                UIApplication.shared.open(url)
            }
        }
    }
}
