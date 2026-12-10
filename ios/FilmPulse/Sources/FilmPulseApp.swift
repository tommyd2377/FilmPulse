import SwiftUI
import AuthenticationServices
import CryptoKit
import Security
import UIKit
import PhotosUI
import ImageIO
import MessageUI

private let filmGreen = Color(uiColor: UIColor { traits in
    traits.userInterfaceStyle == .dark
        ? UIColor(red: 139 / 255, green: 195 / 255, blue: 74 / 255, alpha: 1)
        : UIColor(red: 81 / 255, green: 184 / 255, blue: 49 / 255, alpha: 1)
})
private let filmBackground = Color(uiColor: UIColor { traits in
    traits.userInterfaceStyle == .dark
        ? UIColor(red: 38 / 255, green: 40 / 255, blue: 41 / 255, alpha: 1)
        : UIColor(red: 227 / 255, green: 229 / 255, blue: 225 / 255, alpha: 1)
})
private let filmPanel = Color(uiColor: UIColor { traits in
    traits.userInterfaceStyle == .dark
        ? UIColor(red: 48 / 255, green: 51 / 255, blue: 52 / 255, alpha: 1)
        : UIColor(red: 246 / 255, green: 247 / 255, blue: 243 / 255, alpha: 1)
})
private let filmText = Color(uiColor: UIColor { traits in
    traits.userInterfaceStyle == .dark
        ? UIColor(red: 244 / 255, green: 244 / 255, blue: 239 / 255, alpha: 1)
        : UIColor(red: 34 / 255, green: 42 / 255, blue: 34 / 255, alpha: 1)
})
private let filmSecondary = Color(uiColor: UIColor { traits in
    traits.userInterfaceStyle == .dark
        ? UIColor(red: 192 / 255, green: 198 / 255, blue: 195 / 255, alpha: 1)
        : UIColor(red: 79 / 255, green: 93 / 255, blue: 73 / 255, alpha: 1)
})
private let filmBorder = Color(uiColor: UIColor { traits in
    traits.userInterfaceStyle == .dark
        ? UIColor(red: 85 / 255, green: 92 / 255, blue: 88 / 255, alpha: 1)
        : UIColor(red: 159 / 255, green: 168 / 255, blue: 150 / 255, alpha: 1)
})
private let filmHeader = Color(uiColor: UIColor { traits in
    traits.userInterfaceStyle == .dark
        ? UIColor(red: 48 / 255, green: 51 / 255, blue: 52 / 255, alpha: 1)
        : UIColor(red: 81 / 255, green: 184 / 255, blue: 49 / 255, alpha: 1)
})
private let filmBar = Color(uiColor: UIColor { traits in
    traits.userInterfaceStyle == .dark
        ? UIColor(red: 48 / 255, green: 51 / 255, blue: 52 / 255, alpha: 1)
        : UIColor(red: 56 / 255, green: 134 / 255, blue: 41 / 255, alpha: 1)
})
private let filmAccentText = Color(red: 34 / 255, green: 42 / 255, blue: 34 / 255)
private let filmLinkColor = Color(uiColor: UIColor { traits in
    traits.userInterfaceStyle == .dark
        ? UIColor(red: 139 / 255, green: 195 / 255, blue: 74 / 255, alpha: 1)
        : UIColor(red: 34 / 255, green: 42 / 255, blue: 34 / 255, alpha: 1)
})
private let filmSecondaryAccent = Color(uiColor: UIColor { traits in
    traits.userInterfaceStyle == .dark
        ? UIColor(red: 139 / 255, green: 195 / 255, blue: 74 / 255, alpha: 1)
        : UIColor(red: 54 / 255, green: 113 / 255, blue: 42 / 255, alpha: 1)
})

private enum FilmMotion {
    static let duration: Double = 0.8
    static let curve = Animation.easeInOut(duration: duration)
}

private struct FilmHeartbeat: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    var size: CGFloat = 40

    var body: some View {
        Group {
            if reduceMotion {
                mark
            } else {
                mark.keyframeAnimator(initialValue: CGFloat(1), repeating: true) { content, scale in
                    content.scaleEffect(scale)
                } keyframes: { _ in
                    LinearKeyframe(1.10, duration: FilmMotion.duration * 0.15)
                    LinearKeyframe(1.0, duration: FilmMotion.duration * 0.15)
                    LinearKeyframe(1.07, duration: FilmMotion.duration * 0.15)
                    LinearKeyframe(1.0, duration: FilmMotion.duration * 0.15)
                    LinearKeyframe(1.0, duration: FilmMotion.duration * 0.40)
                }
            }
        }
        .frame(width: size * 1.12, height: size * 1.12)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Loading")
        .accessibilityAddTraits(.updatesFrequently)
    }

    private var mark: some View {
        Image("FilmPulseMark").resizable().scaledToFit()
            .frame(width: size, height: size)
            .clipShape(RoundedRectangle(cornerRadius: size * 0.15))
    }
}

private struct FilmEntrance: ViewModifier {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var visible = false

    func body(content: Content) -> some View {
        content
            .opacity(reduceMotion || visible ? 1 : 0)
            .offset(y: reduceMotion || visible ? 0 : 8)
            .onAppear {
                if reduceMotion {
                    visible = true
                } else {
                    withAnimation(FilmMotion.curve) { visible = true }
                }
            }
    }
}

private struct FilmPressStyle: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .opacity(configuration.isPressed ? 0.75 : 1)
            .scaleEffect(reduceMotion ? 1 : (configuration.isPressed ? 0.98 : 1))
            .animation(reduceMotion ? nil : FilmMotion.curve, value: configuration.isPressed)
    }
}

private struct FilmSmallOutlineButtonStyle: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.caption)
            .fixedSize(horizontal: true, vertical: false)
            .padding(.horizontal, 8)
            .padding(.vertical, 5)
            .overlay(RoundedRectangle(cornerRadius: 8).strokeBorder(filmSecondaryAccent, lineWidth: 1.5))
            .frame(minHeight: 44)
            .contentShape(Rectangle())
            .opacity(configuration.isPressed ? 0.75 : 1)
            .scaleEffect(reduceMotion ? 1 : (configuration.isPressed ? 0.98 : 1))
            .animation(reduceMotion ? nil : FilmMotion.curve, value: configuration.isPressed)
    }
}

private struct FilmPrimaryButtonStyle: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.controlSize) private var controlSize

    @ViewBuilder func makeBody(configuration: Configuration) -> some View {
        if #available(iOS 26.0, *) {
            label(configuration)
                .glassEffect(.regular.tint(filmGreen.opacity(isEnabled ? 1 : 0.4)).interactive(), in: Capsule())
        } else {
            label(configuration)
                .background(filmGreen.opacity(isEnabled ? (configuration.isPressed ? 0.75 : 1) : 0.4), in: Capsule())
        }
    }

    private func label(_ configuration: Configuration) -> some View {
        configuration.label
            .font(.body.weight(.semibold))
            .foregroundStyle(filmAccentText)
            .padding(.horizontal, 16)
            .frame(minHeight: controlSize == .large ? 44 : 36)
            .scaleEffect(reduceMotion ? 1 : (configuration.isPressed ? 0.98 : 1))
            .animation(reduceMotion ? nil : FilmMotion.curve, value: configuration.isPressed)
    }
}

private struct FilmSurface: ViewModifier {
    func body(content: Content) -> some View {
        content
            .frame(maxWidth: .infinity)
            .background(filmBackground.ignoresSafeArea())
            .foregroundStyle(filmText)
    }
}

private struct FilmListSurface: ViewModifier {
    func body(content: Content) -> some View {
        content
            .scrollContentBackground(.hidden)
            .background(filmBackground.ignoresSafeArea())
            .listRowBackground(filmPanel)
            .foregroundStyle(filmText)
    }
}

private struct FilmSheetSurface: ViewModifier {
    @EnvironmentObject private var store: FilmStore

    @ViewBuilder
    func body(content: Content) -> some View {
        if #available(iOS 26.0, *) {
            decorated(content)
        } else {
            decorated(content).presentationBackground(filmBackground)
        }
    }

    private func decorated(_ content: Content) -> some View {
        content
            .filmEntrance()
            .foregroundStyle(filmText)
            .alert("FilmPulse", isPresented: Binding(
                get: { store.error != nil },
                set: { if !$0 { store.error = nil } }
            )) {
                if store.pending != nil && store.viewer != nil {
                    Button("Retry") { Task { await store.performPending() } }
                    Button("Cancel", role: .cancel) { store.pending = nil }
                } else {
                    Button("OK") { store.error = nil }
                }
            } message: { Text(store.error ?? "") }
    }
}

private struct FilmGlassInput: ViewModifier {
    @ViewBuilder func body(content: Content) -> some View {
        if #available(iOS 26.0, *) {
            content.glassEffect(.regular.interactive(), in: RoundedRectangle(cornerRadius: 8))
        } else {
            content.background(filmPanel, in: RoundedRectangle(cornerRadius: 8))
        }
    }
}

private struct FilmGlassPrimaryBackground: ViewModifier {
    @ViewBuilder func body(content: Content) -> some View {
        if #available(iOS 26.0, *) {
            content.glassEffect(.regular.tint(filmGreen).interactive(), in: RoundedRectangle(cornerRadius: 7))
        } else {
            content.background(filmGreen, in: RoundedRectangle(cornerRadius: 7))
        }
    }
}

private struct FilmGlassGroup: ViewModifier {
    @ViewBuilder func body(content: Content) -> some View {
        if #available(iOS 26.0, *) {
            GlassEffectContainer(spacing: 8) { content }
        } else {
            content
        }
    }
}

private extension View {
    func filmSurface() -> some View { modifier(FilmSurface()) }
    func filmListSurface() -> some View { modifier(FilmListSurface()) }
    func filmSheetSurface() -> some View { modifier(FilmSheetSurface()) }
    func filmEntrance() -> some View { modifier(FilmEntrance()) }
    func filmGlassInput() -> some View { modifier(FilmGlassInput()) }
    func filmGlassPrimaryBackground() -> some View { modifier(FilmGlassPrimaryBackground()) }
    func filmGlassGroup() -> some View { modifier(FilmGlassGroup()) }
}

#if DEBUG
private func isLocalPreviewHost(_ host: String) -> Bool {
    if host == "127.0.0.1" || host == "localhost" { return true }
    let parts = host.split(separator: ".", omittingEmptySubsequences: false)
    let octets = parts.compactMap { UInt8($0) }
    guard parts.count == 4, octets.count == 4 else { return false }
    switch (octets[0], octets[1]) {
    case (10, _), (172, 16...31), (192, 168): return true
    default: return false
    }
}
#endif

private let socialBaseURL: URL? = {
    let configuredOrigin = Bundle.main.object(forInfoDictionaryKey: "FilmPulseAPIURL") as? String ?? ""
    #if DEBUG
    let candidate = ProcessInfo.processInfo.environment["FILMPULSE_API_URL"]
        ?? (configuredOrigin.isEmpty ? "http://127.0.0.1:3100" : configuredOrigin)
    #else
    let candidate = configuredOrigin
    #endif
    guard let url = URL(string: candidate), let scheme = url.scheme?.lowercased(), url.host != nil else { return nil }
    #if DEBUG
    guard scheme == "https" || (scheme == "http" && isLocalPreviewHost(url.host?.lowercased() ?? "")) else { return nil }
    #else
    guard scheme == "https" else { return nil }
    #endif
    return url
}()

private let usesLocalFixtures = socialBaseURL?.scheme == "http"
private let tvSocialIDOffset = 4_294_967_296

struct Film: Codable, Identifiable, Hashable {
    let id: Int
    let title: String
    let year: Int?
    let posterUrl: String?
    let overview: String?
    let director: String?
    let runtime: Int?
    let trailerUrl: String?
    let watchUrl: String?
    let recommendedBy: [Person]?

    var mediaType: String { id > tvSocialIDOffset ? "tv" : "movie" }
    var tmdbID: Int { mediaType == "tv" ? id - tvSocialIDOffset : id }
}

struct Person: Codable, Identifiable, Hashable {
    let handle: String
    let name: String
    let bio: String?
    let avatarUrl: String?
    let followers: Int?
    let following: Int?
    let topFilmTitle: String?
    var id: String { handle }
}

struct Activity: Codable, Identifiable {
    let id: String
    let kind: String
    let person: Person
    let film: Film
    let value: Int?
    let text: String?
    let rank: Int?
    let createdAt: String
    let credit: Person?
}

struct FilmComment: Codable, Identifiable {
    let id: String
    let person: Person
    let text: String
    let createdAt: String
}

struct FilmReaction: Codable, Identifiable {
    let person: Person
    let value: Int
    var id: String { person.handle }
}

struct EnlargedPoster {
    let film: Film
    let image: Image
    let source: CGRect
}

struct Recommendation: Codable {
    let person: Person
    let rank: Int
}

struct RecommendationMedia: Codable, Identifiable, Hashable {
    let id: Int
    let mediaType: String
    let title: String
    let year: Int?
    let posterUrl: String?

    var socialID: Int? {
        guard id > 0, id <= Int(Int32.max) else { return nil }
        switch mediaType {
        case "movie": return id
        case "tv": return tvSocialIDOffset + id
        default: return nil
        }
    }
}

struct PrivateRecommendation: Codable, Identifiable {
    let id: String
    let sender: Person
    let media: RecommendationMedia
    let createdAt: String
    let note: String?
}

struct Session: Codable {
    let accessToken: String
    let refreshToken: String
}

struct SocialResponse: Codable {
    var viewer: Person?
    var profile: Person?
    var film: Film?
    var films: [Film]?
    var lineup: [Film]?
    var shared: [Film]?
    var people: [Person]?
    var likes: [Film]?
    var dislikes: [Film]?
    var feed: [Activity]?
    var comments: [FilmComment]?
    var reactions: [FilmReaction]?
    var following: Bool?
    var ownReaction: Int?
    var inLineup: Bool?
    var recommendation: Recommendation?
    var recommendations: [PrivateRecommendation]?
    var unreadRecommendationCount: Int?
    var media: [RecommendationMedia]?
    var needsProfile: Bool?
    var termsVersion: String?
    var needsTerms: Bool?
    var termsDocument: InformationDocument?
    var privacyDocument: InformationDocument?
    var accountRestricted: Bool?
    var accountDeletionMethod: String?
    var session: Session?
    var message: String?
    var nextCursor: String?
    var error: String?
}

private struct GoogleResponse: Decodable {
    let available: Bool?
    let url: String?
    let session: Session?
    let viewer: Person?
    let needsProfile: Bool?
    let termsVersion: String?
    let needsTerms: Bool?
    let termsDocument: InformationDocument?
    let privacyDocument: InformationDocument?
    let accountRestricted: Bool?
    let error: String?
}

@MainActor
private final class GooglePresentation: NSObject, ASWebAuthenticationPresentationContextProviding {
    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .flatMap(\.windows)
            .first(where: \.isKeyWindow) ?? ASPresentationAnchor()
    }
}

enum Destination: Hashable {
    case film(Int, String?)
    case profile(String)
}

private struct FilmTransitionNamespaceKey: EnvironmentKey {
    static let defaultValue: Namespace.ID? = nil
}

extension EnvironmentValues {
    var filmTransitionNamespace: Namespace.ID? {
        get { self[FilmTransitionNamespaceKey.self] }
        set { self[FilmTransitionNamespaceKey.self] = newValue }
    }
}

enum AppTab: Hashable {
    case home, popular, search, profile
}

enum PendingAction {
    case react(Int, Int, String?)
    case follow(String)
    case comment(Int, String)
    case addToLineup(Int)
    case profile
    case readProfile
    case recommendationInbox
    case recommendFilm(RecommendationMedia)
}

enum RecommendationLaunch {
    case inbox
    case compose(RecommendationMedia?)
}

enum ClientError: LocalizedError {
    case server(String)
    case invalidResponse

    var errorDescription: String? {
        switch self {
        case .server(let message): return message
        case .invalidResponse: return "FilmPulse could not read the response."
        }
    }
}

@MainActor
final class FilmStore: ObservableObject {
    var pushNotificationsAvailable: Bool { !usesLocalFixtures }
    @Published var viewer: Person?
    @Published var filmTitles: [Int: String] = [:]
    @Published var personNames: [String: String] = [:]
    @Published var session: Session?
    @Published var tab: AppTab = .home
    @Published var path: [Destination] = []
    @Published var showWelcome = false
    @Published var startAuthAfterWelcome = false
    @Published var showAuth = false
    @Published var showEmail = false
    @Published var email = ""
    @Published var code = ""
    @Published var codeSent = false
    @Published var googleAvailable: Bool?
    @Published var needsProfile = false
    @Published var termsVersion: String?
    @Published var termsDocument: InformationDocument?
    @Published var privacyDocument: InformationDocument?
    @Published var needsTerms = false
    @Published var termsAccepted = false
    @Published var accountRestricted = false
    @Published var profileName = ""
    @Published var profileHandle = ""
    @Published var error: String?
    @Published var notice: String?
    @Published var busy = false
    @Published private(set) var pendingActions: Set<String> = []
    @Published var pending: PendingAction?
    @Published var revision = 0
    @Published var replacingFilm: FilmReplacement?
    @Published var showRecommendationInbox = false
    @Published var unreadRecommendationCount = 0
    var recommendationReadRevision = 0
    @Published var showRecommendationComposer = false
    @Published var recommendationDraft: RecommendationMedia?
    @Published var recommendationAfterAuth: RecommendationLaunch?
    @Published var filmAfterInbox: Int?
    @Published var enlargedPoster: EnlargedPoster?

    private let storageKey = usesLocalFixtures ? "FilmPulse.localPreview.session" : "FilmPulse.session"
    private let baseURL: URL?
    private var usesEphemeralSession: Bool {
        #if DEBUG
        return ProcessInfo.processInfo.arguments.contains("-filmPulseUITest")
        #else
        return false
        #endif
    }
    private var appleNonce: String?
    private let googlePresentation = GooglePresentation()
    private var googleSession: ASWebAuthenticationSession?

    init() {
        baseURL = socialBaseURL
        if let data = readKeychain(), let restored = try? JSONDecoder().decode(Session.self, from: data) {
            session = restored
        }
    }

    private func readKeychain() -> Data? {
        guard !usesEphemeralSession else { return nil }
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: storageKey,
            kSecAttrAccount as String: storageKey,
            kSecReturnData as String: true
        ]
        var item: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &item) == errSecSuccess else { return nil }
        return item as? Data
    }

    private func persistSession(_ value: Session?) {
        session = value
        if value == nil {
            needsTerms = false
            termsAccepted = false
        }
        guard !usesEphemeralSession else { return }
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: storageKey,
            kSecAttrAccount as String: storageKey
        ]
        SecItemDelete(query as CFDictionary)
        guard let value, let data = try? JSONEncoder().encode(value) else { return }
        var item = query
        item[kSecValueData as String] = data
        item[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        SecItemAdd(item as CFDictionary, nil)
    }

    func request(_ query: [String: String] = [:], body: [String: Any]? = nil, retry: Bool = true) async throws -> SocialResponse {
        guard let baseURL else { throw ClientError.server("FilmPulse service is not configured.") }
        var components = URLComponents(url: baseURL.appendingPathComponent("api/social"), resolvingAgainstBaseURL: false)!
        components.queryItems = query.map { URLQueryItem(name: $0.key, value: $0.value) }
        var request = URLRequest(url: components.url!)
        request.timeoutInterval = 20
        request.setValue("ios", forHTTPHeaderField: "X-FilmPulse-Client")
        if let session {
            request.setValue("Bearer \(session.accessToken)", forHTTPHeaderField: "Authorization")
        }
        if let body {
            request.httpMethod = "POST"
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = try JSONSerialization.data(withJSONObject: body)
        }
        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw ClientError.invalidResponse }
        let decoded = try JSONDecoder().decode(SocialResponse.self, from: data)
        let action = body?["action"] as? String
        if http.statusCode == 401, retry, let refreshToken = session?.refreshToken,
           !["refresh", "verifyCode", "emailCode", "apple", "deleteAccount"].contains(action ?? "") {
            let fresh = try await self.request(body: ["action": "refresh", "refreshToken": refreshToken], retry: false)
            guard let newSession = fresh.session else { throw ClientError.server("Please sign in again.") }
            persistSession(newSession)
            return try await self.request(query, body: body, retry: false)
        }
        guard (200..<300).contains(http.statusCode) else {
            throw ClientError.server(decoded.error ?? "Please try again.")
        }
        return decoded
    }

    func uploadAvatar(_ image: Data, retry: Bool = true) async throws {
        guard let baseURL, let session, let originalHandle = viewer?.handle else { throw ClientError.server("Please sign in again.") }
        var request = URLRequest(url: baseURL.appendingPathComponent("api/social/avatar"))
        request.httpMethod = "POST"
        request.timeoutInterval = 30
        request.setValue("ios", forHTTPHeaderField: "X-FilmPulse-Client")
        request.setValue("Bearer \(session.accessToken)", forHTTPHeaderField: "Authorization")
        request.setValue("image/jpeg", forHTTPHeaderField: "Content-Type")
        request.httpBody = image
        let (data, response) = try await URLSession.shared.data(for: request)
        guard self.session != nil, viewer?.handle == originalHandle else { throw ClientError.server("Your profile changed. Please try again.") }
        guard let http = response as? HTTPURLResponse else { throw ClientError.invalidResponse }
        if http.statusCode == 401 && retry {
            let fresh = try await self.request(body: ["action": "refresh", "refreshToken": session.refreshToken], retry: false)
            guard let newSession = fresh.session else { throw ClientError.server("Please sign in again.") }
            guard self.session != nil, viewer?.handle == originalHandle else { throw ClientError.server("Your profile changed. Please try again.") }
            persistSession(newSession)
            try await uploadAvatar(image, retry: false)
            return
        }
        let result = try JSONDecoder().decode(SocialResponse.self, from: data)
        guard (200..<300).contains(http.statusCode) else {
            throw ClientError.server(result.error ?? "Could not update your profile picture. Please try again.")
        }
        guard let updatedViewer = result.viewer else { throw ClientError.invalidResponse }
        viewer = updatedViewer
        revision += 1
    }

    func refreshViewer() async {
        do {
            let result = try await request(["view": "session"])
            updateTerms(version: result.termsVersion, needed: result.needsTerms, document: result.termsDocument, privacy: result.privacyDocument)
            viewer = result.viewer
            accountRestricted = result.accountRestricted == true
            if accountRestricted { needsProfile = false; showAuth = false; tab = .profile; path = [] }
            else if result.needsProfile == true {
                needsProfile = true
                showWelcome = false
                showAuth = true
            } else if needsTerms, viewer != nil {
                showWelcome = false
                showAuth = true
            }
        } catch {
            if session != nil { self.error = error.localizedDescription }
        }
    }

    func requireSignIn(_ action: PendingAction, afterSheetDismissal: Bool = false) -> Bool {
        if needsTerms {
            pending = action
            if !afterSheetDismissal { showAuth = true }
            return false
        }
        guard viewer != nil else {
            if accountRestricted { tab = .profile; path = []; return false }
            pending = action
            if !afterSheetDismissal { showAuth = true }
            return false
        }
        return true
    }

    func presentPendingSignIn() {
        if (viewer == nil || needsTerms) && pending != nil { showAuth = true }
    }

    private func updateTerms(version: String?, needed: Bool?, document: InformationDocument?, privacy: InformationDocument?) {
        if termsVersion != version || termsDocument != document || privacyDocument != privacy { termsAccepted = false }
        termsVersion = version
        needsTerms = version != nil && needed == true
        termsDocument = version == nil ? nil : document
        privacyDocument = version == nil ? nil : privacy
    }

    private func googleRequest(check: Bool = false, body: [String: Any]? = nil, method: String = "POST", authenticated: Bool = false) async throws -> GoogleResponse {
        guard let baseURL else { throw ClientError.server("FilmPulse service is not configured.") }
        var components = URLComponents(url: baseURL.appendingPathComponent("api/social/google"), resolvingAgainstBaseURL: false)!
        if check { components.queryItems = [URLQueryItem(name: "check", value: "1")] }
        var request = URLRequest(url: components.url!)
        request.timeoutInterval = 20
        request.setValue("ios", forHTTPHeaderField: "X-FilmPulse-Client")
        if authenticated {
            guard let session else { throw ClientError.server("Please sign in again.") }
            request.setValue("Bearer \(session.accessToken)", forHTTPHeaderField: "Authorization")
        }
        if let body {
            request.httpMethod = method
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = try JSONSerialization.data(withJSONObject: body)
        }
        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw ClientError.invalidResponse }
        let result = try JSONDecoder().decode(GoogleResponse.self, from: data)
        guard (200..<300).contains(http.statusCode) else {
            throw ClientError.server(result.error ?? "Google sign-in is unavailable. Please try again.")
        }
        return result
    }

    func checkGoogleAvailability() async {
        do { googleAvailable = try await googleRequest(check: true).available ?? false }
        catch { googleAvailable = false }
    }

    private func randomURLToken() throws -> String {
        var bytes = [UInt8](repeating: 0, count: 32)
        guard SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes) == errSecSuccess else {
            throw ClientError.server("Unable to start Google sign-in.")
        }
        return Data(bytes).base64EncodedString().replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
    }

    private func googleCallback(from url: URL) async throws -> URL {
        try await withCheckedThrowingContinuation { continuation in
            let session = ASWebAuthenticationSession(url: url, callbackURLScheme: "filmpulse") { [weak self] callback, error in
                Task { @MainActor in
                    self?.googleSession = nil
                    if let error { continuation.resume(throwing: error) }
                    else if let callback { continuation.resume(returning: callback) }
                    else { continuation.resume(throwing: ClientError.invalidResponse) }
                }
            }
            googleSession = session
            session.presentationContextProvider = googlePresentation
            guard session.start() else {
                googleSession = nil
                continuation.resume(throwing: ClientError.server("Unable to open Google sign-in."))
                return
            }
        }
    }

    private func googleAuthorization(operation: String? = nil) async throws -> (code: String, verifier: String, state: String) {
            let verifier = try randomURLToken()
            let state = try randomURLToken()
            let digest = Data(SHA256.hash(data: Data(verifier.utf8)))
            let challenge = digest.base64EncodedString().replacingOccurrences(of: "+", with: "-")
                .replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
            var parameters: [String: Any] = ["challenge": challenge, "state": state]
            if let operation { parameters["operation"] = operation }
            let start = try await googleRequest(body: parameters)
            guard let link = start.url, let url = URL(string: link), url.scheme == "https", url.host != nil else {
                throw ClientError.invalidResponse
            }
            let callback = try await googleCallback(from: url)
            guard let components = URLComponents(url: callback, resolvingAgainstBaseURL: false),
                  components.scheme == "filmpulse", components.host == "oauth", components.path == "/google",
                  components.user == nil, components.password == nil, components.port == nil, components.fragment == nil else {
                throw ClientError.server("Google sign-in returned an invalid callback.")
            }
            let items = components.queryItems ?? []
            let states = items.filter { $0.name == "state" }
            let codes = items.filter { $0.name == "code" }
            guard states.count == 1, states[0].value == state,
                  codes.count == 1, let code = codes[0].value, !code.isEmpty else {
                throw ClientError.server("Google sign-in could not be verified. Please try again.")
            }
            return (code, verifier, state)
    }

    func signInWithGoogle() async {
        guard !busy, googleAvailable == true else { return }
        busy = true
        defer { busy = false }
        do {
            let credentials = try await googleAuthorization()
            let result = try await googleRequest(body: ["code": credentials.code, "verifier": credentials.verifier, "state": credentials.state])
            guard let authenticated = result.session else { throw ClientError.invalidResponse }
            persistSession(authenticated)
            updateTerms(version: result.termsVersion, needed: result.needsTerms, document: result.termsDocument, privacy: result.privacyDocument)
            viewer = result.viewer
            accountRestricted = result.accountRestricted == true
            if accountRestricted { needsProfile = false; showAuth = false; showEmail = false; tab = .profile; path = []; pending = nil }
            else if result.needsProfile == true {
                needsProfile = true
            } else if needsTerms {
                showEmail = false
                showAuth = true
            } else if viewer != nil {
                showAuth = false
                showEmail = false
                await performPending()
            } else {
                throw ClientError.invalidResponse
            }
        } catch let error as ASWebAuthenticationSessionError where error.code == .canceledLogin {
            // The user dismissed the system sign-in sheet.
        } catch { self.error = error.localizedDescription }
    }

    func sendCode() async {
        error = nil
        busy = true
        defer { busy = false }
        do {
            _ = try await request(body: ["action": "emailCode", "email": email.trimmingCharacters(in: .whitespacesAndNewlines)])
            codeSent = true
        } catch { self.error = error.localizedDescription }
    }

    func verifyCode() async {
        error = nil
        busy = true
        defer { busy = false }
        do {
            let result = try await request(body: ["action": "verifyCode", "email": email.trimmingCharacters(in: .whitespacesAndNewlines), "code": code])
            guard let authenticated = result.session else { throw ClientError.invalidResponse }
            persistSession(authenticated)
            updateTerms(version: result.termsVersion, needed: result.needsTerms, document: result.termsDocument, privacy: result.privacyDocument)
            viewer = result.viewer
            if viewer == nil { await refreshViewer() }
            code = ""
            codeSent = false
            if accountRestricted { needsProfile = false; showAuth = false; showEmail = false; tab = .profile; path = []; pending = nil }
            else if viewer == nil {
                needsProfile = true
            } else if needsTerms {
                showEmail = false
            } else {
                showAuth = false
                showEmail = false
                await performPending()
            }
        } catch { self.error = error.localizedDescription }
    }

    func configureApple(_ request: ASAuthorizationAppleIDRequest) {
        var bytes = [UInt8](repeating: 0, count: 32)
        guard SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes) == errSecSuccess else {
            self.error = "Unable to start Apple sign-in."
            return
        }
        let nonce = bytes.map { String(format: "%02x", $0) }.joined()
        appleNonce = nonce
        request.nonce = SHA256.hash(data: Data(nonce.utf8)).map { String(format: "%02x", $0) }.joined()
        request.requestedScopes = [.fullName, .email]
    }

    func finishApple(_ result: Result<ASAuthorization, Error>) async {
        busy = true
        defer { busy = false }
        do {
            let authorization = try result.get()
            guard let credential = authorization.credential as? ASAuthorizationAppleIDCredential,
                  let token = credential.identityToken,
                  let idToken = String(data: token, encoding: .utf8),
                  let nonce = appleNonce else { throw ClientError.invalidResponse }
            let response = try await request(body: ["action": "apple", "idToken": idToken, "nonce": nonce])
            guard let authenticated = response.session else { throw ClientError.invalidResponse }
            persistSession(authenticated)
            updateTerms(version: response.termsVersion, needed: response.needsTerms, document: response.termsDocument, privacy: response.privacyDocument)
            viewer = response.viewer
            if viewer == nil { await refreshViewer() }
            if accountRestricted { needsProfile = false; showAuth = false; tab = .profile; path = []; pending = nil }
            else if viewer == nil {
                needsProfile = true
            } else if needsTerms {
                showEmail = false
            } else {
                showAuth = false
                await performPending()
            }
        } catch {
            self.error = error.localizedDescription
        }
    }

    func createProfile() async {
        guard termsVersion == nil || (termsAccepted && termsDocument != nil && privacyDocument != nil) else { return }
        busy = true
        defer { busy = false }
        do {
            var body: [String: Any] = [
                "action": "profile",
                "name": profileName.trimmingCharacters(in: .whitespacesAndNewlines),
                "handle": profileHandle.trimmingCharacters(in: .whitespacesAndNewlines)
            ]
            if let termsVersion { body["termsVersion"] = termsVersion }
            let response = try await request(body: body)
            viewer = response.viewer ?? response.profile
            guard viewer != nil else { throw ClientError.invalidResponse }
            needsProfile = false
            needsTerms = false
            termsAccepted = false
            showEmail = false
            showAuth = false
            await performPending()
        } catch { self.error = error.localizedDescription }
    }

    func acceptTerms() async {
        guard let termsVersion, termsDocument != nil, privacyDocument != nil, termsAccepted, !busy, let previousHandle = viewer?.handle else { return }
        busy = true
        defer { busy = false }
        do {
            let response = try await request(body: ["action": "acceptTerms", "termsVersion": termsVersion])
            guard session != nil, viewer?.handle == previousHandle else { throw ClientError.server("Your profile changed. Please try again.") }
            guard response.needsTerms == false else { throw ClientError.invalidResponse }
            viewer = response.viewer ?? viewer
            updateTerms(version: response.termsVersion ?? termsVersion, needed: false,
                        document: response.termsDocument ?? termsDocument, privacy: response.privacyDocument ?? privacyDocument)
            termsAccepted = false
            showAuth = false
            await performPending()
        } catch { self.error = error.localizedDescription }
    }

    func performPending() async {
        guard let action = pending, viewer != nil, !needsTerms else { return }
        let succeeded: Bool
        switch action {
        case let .react(id, value, credit):
            var body: [String: Any] = ["action": "reaction", "filmId": id, "value": value]
            if let credit { body["credit"] = credit }
            succeeded = await mutate(body)
        case let .follow(handle):
            succeeded = await mutate(["action": "follow", "handle": handle])
        case let .comment(id, text):
            succeeded = await mutate(["action": "comment", "filmId": id, "text": text])
        case let .addToLineup(id):
            succeeded = await addToLineup(id)
        case .profile:
            tab = .profile
            succeeded = true
        case .readProfile:
            revision += 1
            succeeded = true
        case .recommendationInbox:
            recommendationAfterAuth = .inbox
            succeeded = true
        case let .recommendFilm(media):
            recommendationAfterAuth = .compose(media)
            succeeded = true
        }
        if succeeded { pending = nil }
    }

    func openRecommendationInbox() {
        guard requireSignIn(.recommendationInbox) else { return }
        showRecommendationInbox = true
    }

    func recommend(_ film: Film) {
        let media = RecommendationMedia(id: film.tmdbID, mediaType: film.mediaType, title: film.title, year: film.year, posterUrl: film.posterUrl)
        guard requireSignIn(.recommendFilm(media)) else { return }
        recommendationDraft = media
        showRecommendationComposer = true
    }

    func presentRecommendationAfterAuth() {
        guard let next = recommendationAfterAuth, viewer != nil else { return }
        recommendationAfterAuth = nil
        switch next {
        case .inbox:
            showRecommendationInbox = true
        case let .compose(media):
            recommendationDraft = media
            showRecommendationComposer = true
        }
    }

    func actionInFlight(_ action: String, id: String) -> Bool {
        pendingActions.contains("\(action):\(id)")
    }

    @discardableResult
    func mutate(_ body: [String: Any]) async -> Bool {
        let action = String(describing: body["action"] ?? "")
        let target = body["filmId"] ?? body["handle"] ?? body["commentId"] ?? ""
        let key = "\(action):\(target)"
        guard pendingActions.insert(key).inserted else { return false }
        defer { pendingActions.remove(key) }
        do {
            let response = try await request(body: body)
            if let person = response.viewer { viewer = person }
            revision += 1
            if let message = response.message, message != "Saved." { notice = message }
            return true
        } catch {
            self.error = error.localizedDescription
            return false
        }
    }

    @discardableResult
    func addToLineup(_ id: Int) async -> Bool {
        guard let viewer else { return false }
        let key = "add:\(id)"
        guard pendingActions.insert(key).inserted else { return false }
        defer { pendingActions.remove(key) }
        do {
            let result = try await request(["view": "profile", "handle": viewer.handle])
            let lineup = result.lineup ?? []
            var films = lineup.map(\.id)
            guard !films.contains(id) else { notice = "Already in your lineup."; return true }
            guard films.count < 10 else {
                replacingFilm = FilmReplacement(filmId: id, lineup: lineup)
                return true
            }
            films.append(id)
            return await mutate(["action": "lineup", "filmIds": films])
        } catch {
            self.error = error.localizedDescription
            return false
        }
    }

    @discardableResult
    func signOut() async -> Bool {
        guard !busy else { return false }
        busy = true
        defer { busy = false }
        do {
            if pushNotificationsAvailable { try await FilmPushNotifications.shared.removeDevice() }
            var body: [String: Any] = ["action": "signOut"]
            if let refreshToken = session?.refreshToken { body["refreshToken"] = refreshToken }
            _ = try await request(body: body)
        }
        catch {
            self.error = error.localizedDescription
            if pushNotificationsAvailable { Task { await FilmPushNotifications.shared.refresh() } }
            return false
        }
        persistSession(nil)
        accountRestricted = false
        viewer = nil
        path = []
        tab = .home
        revision += 1
        return true
    }

    func deleteGoogleAccount() async -> Bool {
        guard !busy else { return false }
        busy = true
        defer { busy = false }
        do {
            let credentials = try await googleAuthorization(operation: "delete")
            _ = try await googleRequest(body: ["code": credentials.code, "verifier": credentials.verifier, "state": credentials.state], method: "DELETE", authenticated: true)
            persistSession(nil)
            accountRestricted = false
            viewer = nil
            path = []
            tab = .home
            revision += 1
            return true
        } catch let error as ASWebAuthenticationSessionError where error.code == .canceledLogin {
            return false
        } catch {
            self.error = error.localizedDescription
            return false
        }
    }

    func deleteAppleAccount(_ result: Result<ASAuthorization, Error>) async -> Bool {
        do {
            let authorization = try result.get()
            guard let credential = authorization.credential as? ASAuthorizationAppleIDCredential,
                  let token = credential.identityToken, let idToken = String(data: token, encoding: .utf8),
                  let codeData = credential.authorizationCode, let authorizationCode = String(data: codeData, encoding: .utf8),
                  let nonce = appleNonce else { throw ClientError.invalidResponse }
            _ = try await request(body: [
                "action": "deleteAccount", "idToken": idToken, "nonce": nonce,
                "authorizationCode": authorizationCode
            ])
            persistSession(nil)
            accountRestricted = false
            viewer = nil
            path = []
            tab = .home
            revision += 1
            return true
        } catch {
            self.error = error.localizedDescription
            return false
        }
    }

    func deleteAccount(email: String, code: String) async -> Bool {
        do {
            _ = try await request(body: ["action": "deleteAccount", "email": email, "code": code])
            persistSession(nil)
            accountRestricted = false
            viewer = nil
            path = []
            tab = .home
            revision += 1
            return true
        } catch {
            self.error = error.localizedDescription
            return false
        }
    }

    func open(_ url: URL) {
        #if !DEBUG
        guard url.scheme?.lowercased() == "https",
              url.host?.lowercased() == socialBaseURL?.host?.lowercased() else { return }
        #endif
        var parts = url.pathComponents.filter { $0 != "/" }
        if parts.first == "social" { parts.removeFirst() }
        guard parts.count >= 2 else { return }
        if ["u", "profile", "lineup"].contains(parts[0]) {
            showWelcome = false
            tab = .home
            path = [.profile(parts[1])]
        } else if ["film", "films"].contains(parts[0]), let id = Int(parts[1]) {
            showWelcome = false
            let credit = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first { $0.name == "credit" }?.value
            tab = .home
            path = [.film(id, credit)]
        }
    }
}

@main
struct FilmPulseApp: App {
    @UIApplicationDelegateAdaptor(FilmAppDelegate.self) private var appDelegate
    @StateObject private var store = FilmStore()
    @Environment(\.scenePhase) private var scenePhase

    init() {
        #if DEBUG
        if ProcessInfo.processInfo.arguments.contains("-filmPulseResetAppearance") {
            UserDefaults.standard.removeObject(forKey: "filmpulseAppearance")
        }
        #endif
    }

    var body: some Scene {
        WindowGroup {
            AppRoot()
                .environmentObject(store)
                .background(KeyboardDismissal().frame(width: 0, height: 0))
                .onChange(of: store.session?.accessToken) { _, _ in Task { await FilmPushNotifications.shared.refresh() } }
                .onChange(of: store.viewer?.handle) { _, _ in Task { await FilmPushNotifications.shared.refresh() } }
                .onChange(of: store.showAuth) { _, _ in Task { await FilmPushNotifications.shared.refresh() } }
                .onChange(of: scenePhase) { _, phase in
                    if phase == .active { Task { await FilmPushNotifications.shared.refresh() } }
                }
                .onOpenURL { store.open($0) }
                .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
                    if let url = activity.webpageURL { store.open(url) }
                }
                .task {
                    FilmPushNotifications.shared.configure(store)
                    #if DEBUG
                    let args = ProcessInfo.processInfo.arguments
                    if let index = args.firstIndex(of: "-filmPulseOpen"), args.indices.contains(index + 1),
                       let url = URL(string: args[index + 1]) {
                        store.open(url)
                    } else if !args.contains("-filmPulseUITest") && store.path.isEmpty && !UserDefaults.standard.bool(forKey: "hasSeenWelcome") {
                        store.showWelcome = true
                    }
                    #else
                    if store.path.isEmpty && !UserDefaults.standard.bool(forKey: "hasSeenWelcome") { store.showWelcome = true }
                    #endif
                    await store.refreshViewer()
                    await FilmPushNotifications.shared.refresh()
                }
        }
    }
}

struct AppRoot: View {
    @EnvironmentObject private var store: FilmStore
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @AppStorage("filmpulseAppearance") private var appearance = "light"
    @Namespace private var filmTransition

    private var tabTransition: AnyTransition {
        reduceMotion ? .identity : .opacity.combined(with: .offset(y: 6))
    }

    @State private var showingSettings = false
    @State private var showingBlock = false
    @State private var showingProfileReport = false
    @State private var posterExpanded = false
    @State private var posterClosing = false

    private func closePoster() {
        guard !posterClosing else { return }
        posterClosing = true
        withAnimation(reduceMotion ? nil : .timingCurve(0.4, 0, 0.2, 1, duration: 0.8)) {
            posterExpanded = false
        }
        Task { @MainActor in
            if !reduceMotion { try? await Task.sleep(for: .milliseconds(800)) }
            store.enlargedPoster = nil
            posterClosing = false
        }
    }

    private var title: String {
        if let destination = store.path.last {
            switch destination {
            case let .film(id, _): return store.filmTitles[id] ?? "Film"
            case let .profile(handle): return store.personNames[handle] ?? "Profile"
            }
        }
        switch store.tab {
        case .home: return "Home"
        case .popular: return "Popular"
        case .search: return "Search"
        case .profile: return store.viewer?.name ?? "Profile"
        }
    }

    @ViewBuilder private var headerAction: some View {
        if case let .profile(handle) = store.path.last, handle != store.viewer?.handle {
            if store.viewer != nil {
                Menu {
                    Button("Report profile") { showingProfileReport = true }
                    Button("Block user", role: .destructive) { showingBlock = true }
                } label: { Image(systemName: "ellipsis").frame(width: 44, height: 44) }
                    .accessibilityLabel("Profile options")
            }
        } else if store.path.last == nil && store.tab == .profile {
            Button { showingSettings = true } label: {
                Image(systemName: "gearshape").frame(width: 44, height: 44)
            }.accessibilityLabel("Settings")
        } else if case let .profile(handle) = store.path.last, handle == store.viewer?.handle {
            Button { showingSettings = true } label: {
                Image(systemName: "gearshape").frame(width: 44, height: 44)
            }.accessibilityLabel("Settings")
        }
    }

    var body: some View {
        VStack(spacing: 0) {
            AppHeader(title: title, back: !store.path.isEmpty, trailing: AnyView(headerAction))
            NavigationStack(path: $store.path) {
                ZStack {
                    switch store.tab {
                    case .home: HomeScreen().transition(tabTransition)
                    case .popular: PopularScreen().transition(tabTransition)
                    case .search: SearchScreen().transition(tabTransition)
                    case .profile:
                        if store.accountRestricted {
                            RestrictedProfileScreen().transition(tabTransition)
                        } else if let person = store.viewer {
                            ProfileScreen(handle: person.handle).transition(tabTransition)
                        } else {
                            GuestProfileScreen().transition(tabTransition)
                        }
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .filmSurface()
                .animation(reduceMotion ? nil : FilmMotion.curve, value: store.tab)
                .navigationBarHidden(true)
                .navigationDestination(for: Destination.self) { destination in
                    switch destination {
                    case let .film(id, credit):
                        FilmScreen(id: id, credit: credit).filmEntrance().filmSurface()
                            .navigationTransition(.zoom(sourceID: id, in: filmTransition))
                    case let .profile(handle):
                        ProfileScreen(handle: handle).filmEntrance().filmSurface()
                    }
                }
            }
            BottomBar()
        }
        .filmSurface()
        .blur(radius: posterExpanded ? 8 : 0)
        .allowsHitTesting(store.enlargedPoster == nil)
        .accessibilityHidden(store.enlargedPoster != nil)
        .overlay {
            if let poster = store.enlargedPoster {
                GeometryReader { safeGeometry in
                    GeometryReader { geometry in
                        let root = geometry.frame(in: .global)
                        let width = max(0, min(512, geometry.size.width - 32, (geometry.size.height - 32) / 1.5))
                        let source = poster.source.offsetBy(dx: -root.minX, dy: -root.minY)
                        ZStack(alignment: .topTrailing) {
                            Color(red: 5 / 255, green: 9 / 255, blue: 24 / 255).opacity(0.58)
                                .opacity(posterExpanded ? 1 : 0)
                                .ignoresSafeArea()
                                .onTapGesture { closePoster() }
                            poster.image.resizable().scaledToFill()
                                .frame(width: posterExpanded ? width : source.width, height: (posterExpanded ? width : source.width) * 1.5)
                                .clipped().clipShape(RoundedRectangle(cornerRadius: 3))
                                .position(posterExpanded ? CGPoint(x: geometry.size.width / 2, y: geometry.size.height / 2) : CGPoint(x: source.midX, y: source.midY))
                                .contentShape(Rectangle())
                                .onTapGesture { closePoster() }
                                .accessibilityLabel("Enlarged poster for \(poster.film.title)")
                            Button(action: closePoster) {
                                Image(systemName: "xmark.circle.fill").font(.title).foregroundStyle(.white).padding(20)
                            }
                            .padding(.top, safeGeometry.safeAreaInsets.top)
                            .opacity(posterExpanded ? 1 : 0)
                            .accessibilityLabel("Close enlarged poster")
                            .accessibilityIdentifier("film.poster.close")
                        }
                        .accessibilityElement(children: .contain)
                        .accessibilityIdentifier("film.poster.enlarged")
                        .accessibilityAddTraits(.isModal)
                        .accessibilityAction(.escape) { closePoster() }
                        .onAppear {
                            posterExpanded = false
                            DispatchQueue.main.async {
                                guard store.enlargedPoster != nil, !posterClosing else { return }
                                withAnimation(reduceMotion ? nil : .timingCurve(0.4, 0, 0.2, 1, duration: 0.8)) { posterExpanded = true }
                            }
                        }
                    }
                    .ignoresSafeArea()
                }
            }
        }
        .preferredColorScheme(appearance == "dark" ? .dark : .light)
        .tint(filmLinkColor)
        .environment(\.filmTransitionNamespace, filmTransition)
        .sheet(isPresented: $store.showWelcome, onDismiss: {
            if store.startAuthAfterWelcome {
                store.startAuthAfterWelcome = false
                store.showAuth = true
            }
        }) { WelcomeScreen().filmSheetSurface() }
        .sheet(isPresented: $store.showAuth, onDismiss: { store.presentRecommendationAfterAuth() }) {
            AuthenticationScreen().filmSheetSurface()
        }
        .sheet(isPresented: $showingSettings) { SettingsScreen().filmSheetSurface() }
        .sheet(isPresented: $store.showRecommendationInbox, onDismiss: {
            if let filmID = store.filmAfterInbox {
                store.filmAfterInbox = nil
                store.path.append(.film(filmID, nil))
            }
        }) { RecommendationInboxScreen().filmSheetSurface() }
        .sheet(isPresented: $store.showRecommendationComposer) {
            RecommendationComposer(initialMedia: store.recommendationDraft).filmSheetSurface()
        }
        .confirmationDialog("Report this profile?", isPresented: $showingProfileReport) {
            if case let .profile(handle) = store.path.last {
                Button("Report", role: .destructive) {
                    Task { await store.mutate(["action": "reportProfile", "handle": handle]) }
                }
            }
        }
        .confirmationDialog("Block this user?", isPresented: $showingBlock) {
            if case let .profile(handle) = store.path.last {
                Button("Block", role: .destructive) {
                    Task { await store.mutate(["action": "block", "handle": handle]) }
                }
            }
        }
        .sheet(item: $store.replacingFilm) { replacement in
            ReplaceLineupScreen(replacement: replacement).filmSheetSurface()
        }
        .alert("FilmPulse", isPresented: Binding(get: { store.error != nil && !store.showAuth }, set: { if !$0 && !store.showAuth { store.error = nil } })) {
            if store.pending != nil && store.viewer != nil {
                Button("Retry") { Task { await store.performPending() } }
                Button("Cancel", role: .cancel) { store.pending = nil }
            } else {
                Button("OK") { store.error = nil }
            }
        } message: { Text(store.error ?? "") }
        .alert("FilmPulse", isPresented: Binding(get: { store.notice != nil }, set: { if !$0 { store.notice = nil } })) {
            Button("OK") { store.notice = nil }
        } message: { Text(store.notice ?? "") }
    }
}

struct AppHeader: View {
    @EnvironmentObject private var store: FilmStore
    let title: String
    var back = false
    var trailing: AnyView?
    private var content: some View {
        ZStack {
            Text(title).font(.headline).foregroundStyle(filmText).lineLimit(1)
            HStack {
                if back {
                    Button { if !store.path.isEmpty { store.path.removeLast() } } label: { Image(systemName: "chevron.left").fontWeight(.semibold).frame(width: 44, height: 44) }
                        .accessibilityLabel("Back")
                }
                Spacer()
                if !store.pendingActions.isEmpty { FilmHeartbeat(size: 20) }
                trailing
            }
            .foregroundStyle(filmText)
        }
        .frame(height: 47)
        .accessibilityIdentifier("header.\(title)")
    }

    var body: some View {
        if #available(iOS 26.0, *) {
            GlassEffectContainer {
                content
                    .glassEffect(.regular.tint(filmHeader).interactive(), in: RoundedRectangle(cornerRadius: 16))
            }
            .padding(.horizontal, 10)
            .padding(.vertical, 4)
        } else {
            content.background(filmHeader)
        }
    }
}

struct BottomBar: View {
    @EnvironmentObject private var store: FilmStore
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    let tabs: [(AppTab, String, String)] = [
        (.home, "Home", "house"), (.popular, "Popular", "film"),
        (.search, "Search", "magnifyingglass"), (.profile, "Profile", "person.crop.rectangle")
    ]

    private func tabButton(_ tab: AppTab, _ label: String, _ symbol: String) -> some View {
        Button {
            store.path = []
            store.tab = tab
        } label: {
            Group {
                if dynamicTypeSize.isAccessibilitySize {
                    ViewThatFits(in: .horizontal) {
                        HStack(spacing: 6) {
                            tabIcon(tab, symbol)
                            Text(label).font(.caption2.weight(.medium)).multilineTextAlignment(.center)
                        }
                        tabStack(tab, label, symbol)
                    }
                } else {
                    tabStack(tab, label, symbol)
                }
            }
            .frame(maxWidth: .infinity, minHeight: 53)
            .background(colorScheme == .light && store.tab == tab ? Color.black.opacity(0.18) : .clear)
            .overlay(alignment: .bottom) {
                if colorScheme == .dark && store.tab == tab {
                    Rectangle().fill(filmGreen).frame(height: 2)
                }
            }
        }
        .foregroundStyle(.white)
        .buttonStyle(FilmPressStyle())
        .accessibilityLabel(label)
        .accessibilityAddTraits(store.tab == tab ? .isSelected : [])
        .accessibilityIdentifier("tab.\(label.lowercased())")
    }

    private func tabStack(_ tab: AppTab, _ label: String, _ symbol: String) -> some View {
        VStack(spacing: 2) {
            tabIcon(tab, symbol)
            Text(label).font(.caption2.weight(.medium)).multilineTextAlignment(.center)
        }
    }

    @ViewBuilder private func tabIcon(_ tab: AppTab, _ symbol: String) -> some View {
        if tab == .popular {
            Image("FilmPulseTabMark").resizable().scaledToFit().frame(width: 25, height: 25).accessibilityHidden(true)
        } else {
            Image(systemName: symbol).font(.system(size: 21, weight: .medium)).frame(height: 25).accessibilityHidden(true)
        }
    }

    private var controls: some View {
        VStack(spacing: 0) {
            let rows = dynamicTypeSize.isAccessibilitySize ? [Array(tabs.prefix(2)), Array(tabs.suffix(2))] : [tabs]
            ForEach(Array(rows.enumerated()), id: \.offset) { _, row in
                HStack(spacing: 0) {
                    ForEach(row, id: \.0) { tab, label, symbol in
                        tabButton(tab, label, symbol)
                    }
                }
            }
        }
    }

    var body: some View {
        if #available(iOS 26.0, *) {
            GlassEffectContainer {
                controls
                    .clipShape(RoundedRectangle(cornerRadius: 18))
                    .glassEffect(.regular.tint(filmBar).interactive(), in: RoundedRectangle(cornerRadius: 18))
            }
            .padding(.horizontal, 10)
            .padding(.vertical, 4)
        } else {
            controls.background(filmBar)
        }
    }
}

struct Poster: View {
    let film: Film
    var width: CGFloat = 48
    var onImageChange: ((Image?) -> Void)? = nil
    var body: some View {
        Group {
            if let poster = film.posterUrl, let url = URL(string: poster, relativeTo: socialBaseURL)?.absoluteURL, url.scheme != nil {
                AsyncImage(url: url) { phase in
                    switch phase {
                    case .empty:
                        ZStack {
                            filmPanel
                            FilmHeartbeat(size: min(width * 0.45, 35))
                        }.onAppear { onImageChange?(nil) }
                    case .success(let image):
                        image.resizable().scaledToFill().onAppear { onImageChange?(image) }
                    case .failure:
                        ZStack {
                            filmPanel
                            Image(systemName: "film")
                                .font(.system(size: min(width * 0.35, 28)))
                                .foregroundStyle(filmSecondary)
                        }.onAppear { onImageChange?(nil) }
                    @unknown default:
                        filmPanel
                    }
                }
            } else {
                ZStack {
                    Color.secondary.opacity(0.12)
                    Text(film.title).font(.system(size: 9)).multilineTextAlignment(.center).padding(3)
                }.onAppear { onImageChange?(nil) }
            }
        }
        .frame(width: width, height: width * 1.5)
        .clipped()
        .clipShape(RoundedRectangle(cornerRadius: 3))
        .accessibilityHidden(true)
    }
}

struct FilmRow: View {
    @Environment(\.filmTransitionNamespace) private var namespace
    let film: Film
    var rank: Int?
    var credit: String?

    var body: some View {
        NavigationLink(value: Destination.film(film.id, credit)) {
            HStack(spacing: 12) {
                if let rank { Text("\(rank)").font(.headline.monospacedDigit()).frame(width: 24) }
                if let namespace {
                    Poster(film: film).matchedTransitionSource(id: film.id, in: namespace)
                } else {
                    Poster(film: film)
                }
                VStack(alignment: .leading, spacing: 4) {
                    Text(film.title).font(.body.weight(.medium)).foregroundStyle(filmText)
                    if film.mediaType == "tv" {
                        Text(["TV", film.year.map(String.init)].compactMap { $0 }.joined(separator: " · "))
                            .font(.caption).foregroundStyle(filmSecondary)
                    } else if let year = film.year {
                        Text(String(year)).font(.caption).foregroundStyle(filmSecondary)
                    }
                    if let people = film.recommendedBy, !people.isEmpty {
                        Text("Loved by " + people.map(\.name).joined(separator: ", "))
                            .font(.caption).foregroundStyle(filmSecondary).lineLimit(2)
                    }
                }
                Spacer()
                Image(systemName: "chevron.right").font(.caption.weight(.semibold)).foregroundStyle(filmSecondary)
            }
            .padding(.horizontal, 16).padding(.vertical, 10)
            .contentShape(Rectangle())
        }
        .buttonStyle(FilmPressStyle())
        .background(filmPanel)
        .accessibilityIdentifier("film.\(film.id)")
        Divider().overlay(filmBorder)
    }
}

struct PersonRow: View {
    let person: Person
    var body: some View {
        NavigationLink(value: Destination.profile(person.handle)) {
            HStack(spacing: 12) {
                Avatar(person: person)
                VStack(alignment: .leading) {
                    Text(person.name).fontWeight(.medium).foregroundStyle(filmText)
                    Text("@\(person.handle)").font(.caption).foregroundStyle(filmSecondary)
                    if let title = person.topFilmTitle, !title.isEmpty {
                        Text("#1 · \(title)").font(.caption).foregroundStyle(filmSecondary).lineLimit(1)
                    }
                }
                Spacer()
                Image(systemName: "chevron.right").font(.caption).foregroundStyle(filmSecondary)
            }
            .padding(.horizontal, 16).padding(.vertical, 10)
            .frame(maxWidth: .infinity)
            .contentShape(Rectangle())
        }.buttonStyle(.plain).background(filmPanel)
        Divider().overlay(filmBorder)
    }
}

struct Avatar: View {
    let person: Person
    var size: CGFloat = 42
    var body: some View {
        let initials = person.name.split(separator: " ").prefix(2).compactMap(\.first).map(String.init).joined().uppercased()
        Group {
            if let avatar = person.avatarUrl, let url = URL(string: avatar, relativeTo: socialBaseURL)?.absoluteURL,
               ["http", "https"].contains(url.scheme?.lowercased() ?? "") {
                AsyncImage(url: url) { phase in
                    if let image = phase.image {
                        image.resizable().scaledToFill()
                    } else {
                        avatarInitials(initials)
                    }
                }
            } else {
                avatarInitials(initials)
            }
        }
        .frame(width: size, height: size).clipShape(Circle())
        .accessibilityHidden(true)
    }

    private func avatarInitials(_ initials: String) -> some View {
        ZStack {
            filmGreen.opacity(0.13)
            Text(initials).font(.system(size: size * 0.3, weight: .semibold)).foregroundStyle(filmLinkColor)
        }
    }
}

private func profileJPEG(from data: Data) throws -> Data {
    guard let source = CGImageSourceCreateWithData(data as CFData, nil),
          let image = CGImageSourceCreateThumbnailAtIndex(source, 0, [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: 1024
          ] as CFDictionary) else {
        throw ClientError.server("This picture could not be opened. Please choose another.")
    }
    let width = CGFloat(image.width)
    let height = CGFloat(image.height)
    let side = min(width, height)
    let crop = CGRect(x: (width - side) / 2, y: (height - side) / 2, width: side, height: side).integral
    guard let cropped = image.cropping(to: crop) else {
        throw ClientError.server("This picture could not be opened. Please choose another.")
    }
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    format.opaque = true
    let rendered = UIGraphicsImageRenderer(size: CGSize(width: 512, height: 512), format: format).image { context in
        UIColor.white.setFill()
        context.fill(CGRect(x: 0, y: 0, width: 512, height: 512))
        UIImage(cgImage: cropped).draw(in: CGRect(x: 0, y: 0, width: 512, height: 512))
    }
    let qualities: [CGFloat] = [0.85, 0.7, 0.55, 0.4]
    for quality in qualities {
        if let jpeg = rendered.jpegData(compressionQuality: quality), jpeg.count <= 512 * 1024 {
            return jpeg
        }
    }
    throw ClientError.server("This picture is too large. Please choose another.")
}

struct ContentError: View {
    let message: String
    let retry: () -> Void
    var body: some View {
        VStack(spacing: 12) {
            Image(systemName: "wifi.exclamationmark").font(.title2).foregroundStyle(filmSecondary)
            Text(message).multilineTextAlignment(.center).foregroundStyle(filmSecondary)
            Button("Try again", action: retry).buttonStyle(.bordered)
        }.padding(32).frame(maxWidth: .infinity)
    }
}

func reactionName(_ value: Int) -> String {
    switch value {
    case 2: return "two thumbs up"
    case 1: return "a thumbs up"
    case -1: return "a thumbs down"
    case -2: return "two thumbs down"
    default: return "a reaction"
    }
}

private struct ReactionIcon: View {
    let value: Int

    var body: some View {
        if abs(value) == 2 {
            HStack(spacing: 0) {
                Image(systemName: "hand.thumbsup")
                Image(systemName: "hand.thumbsup")
                    .scaleEffect(x: -1, y: 1)
            }
                .environment(\.layoutDirection, .leftToRight)
                .scaleEffect(x: 1, y: value < 0 ? -1 : 1)
                .accessibilityHidden(true)
        } else {
            Image(systemName: value < 0 ? "hand.thumbsdown" : "hand.thumbsup")
                .accessibilityHidden(true)
        }
    }
}

struct HomeScreen: View {
    @EnvironmentObject private var store: FilmStore
    @State private var response: SocialResponse?
    @State private var failure: String?
    @State private var loading = false
    @State private var loadingMore = false
    @State private var moreFailure: String?
    @State private var generation = 0

    func load() async {
        generation += 1
        let currentGeneration = generation
        loading = true
        moreFailure = nil
        defer { if generation == currentGeneration { loading = false } }
        do {
            let result = try await store.request(["view": "home"])
            guard generation == currentGeneration, !Task.isCancelled else { return }
            response = result
            failure = nil
        } catch {
            guard generation == currentGeneration, !Task.isCancelled else { return }
            failure = error.localizedDescription
        }
    }

    func loadMore() async {
        guard !loadingMore, let cursor = response?.nextCursor else { return }
        let currentGeneration = generation
        loadingMore = true
        defer { loadingMore = false }
        do {
            let page = try await store.request(["view": "home", "cursor": cursor])
            guard generation == currentGeneration, !Task.isCancelled, response?.nextCursor == cursor else { return }
            var combined = response?.feed ?? []
            var seen = Set(combined.map(\.id))
            for item in page.feed ?? [] where seen.insert(item.id).inserted {
                combined.append(item)
            }
            response?.feed = combined
            response?.nextCursor = page.nextCursor
            moreFailure = nil
        } catch {
            guard generation == currentGeneration, !Task.isCancelled else { return }
            moreFailure = error.localizedDescription
        }
    }

    var body: some View {
        VStack(spacing: 0) {
            ScrollView {
                if let failure { ContentError(message: failure) { Task { await load() } } }
                else if loading && response == nil { FilmHeartbeat().padding(40) }
                else if let feed = response?.feed, !feed.isEmpty {
                    LazyVStack(spacing: 0) {
                        ForEach(feed) { item in ActivityRow(item: item) }
                        if response?.nextCursor != nil {
                            VStack(spacing: 8) {
                                if let moreFailure {
                                    Text(moreFailure).font(.caption).foregroundStyle(filmSecondary)
                                        .multilineTextAlignment(.center)
                                }
                                Button {
                                    Task {
                                        if moreFailure == "The feed changed. Refresh to see the latest activity." {
                                            await load()
                                        } else {
                                            await loadMore()
                                        }
                                    }
                                } label: {
                                    if loadingMore { FilmHeartbeat(size: 24) }
                                    else if moreFailure == "The feed changed. Refresh to see the latest activity." {
                                        Text("Refresh feed")
                                    } else { Text(moreFailure == nil ? "Load older activity" : "Try again") }
                                }
                                .foregroundStyle(filmSecondaryAccent)
                                .disabled(loadingMore)
                                .accessibilityIdentifier("home.loadMore")
                            }.frame(maxWidth: .infinity).padding(16)
                        }
                    }
                } else {
                    VStack(spacing: 12) {
                        Image(systemName: "person.2").font(.largeTitle).foregroundStyle(filmSecondaryAccent)
                        Text("Find films through friends").font(.title3.weight(.semibold))
                        Text("Follow someone to see the films they love and what they have to say.").font(.subheadline).foregroundStyle(filmSecondary).multilineTextAlignment(.center)
                        Button("Find people") { store.tab = .search }.buttonStyle(FilmPrimaryButtonStyle())
                    }.padding(32)
                }
            }.refreshable { await load() }
        }
        .task(id: store.revision) { await load() }
        .accessibilityIdentifier("screen.home")
    }
}

struct ActivityRow: View {
    @EnvironmentObject private var store: FilmStore
    let item: Activity
    private let filmLink = URL(string: "filmpulse-activity://film")!
    private let profileLink = URL(string: "filmpulse-activity://profile")!

    private var sentence: AttributedString {
        let prefix: String
        let suffix: String
        switch item.kind {
        case "reaction":
            prefix = "gave "
            suffix = " \(reactionName(item.value ?? 0))."
        case "lineup":
            prefix = "added "
            suffix = item.rank.map { " to their lineup at #\($0)." } ?? " to their lineup."
        default:
            prefix = "commented on "
            suffix = "."
        }
        var title = AttributedString(item.film.title)
        title.link = filmLink
        title.underlineStyle = .single
        var name = AttributedString(item.person.name)
        name.link = profileLink
        name.underlineStyle = .single
        name.font = .subheadline.weight(.semibold)
        return name + AttributedString(" " + prefix) + title + AttributedString(suffix)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 9) {
            Text(sentence)
                .font(.subheadline)
                .tint(filmSecondaryAccent)
                .environment(\.openURL, OpenURLAction { url in
                    if url == filmLink {
                        store.path.append(.film(item.film.id, item.person.handle))
                        return .handled
                    }
                    if url == profileLink {
                        store.path.append(.profile(item.person.handle))
                        return .handled
                    }
                    return .discarded
                })
            if let text = item.text, !text.isEmpty { Text("“\(text)”").font(.subheadline).foregroundStyle(filmSecondary) }
            if let credit = item.credit { Text("Picked by \(credit.name)").font(.caption).foregroundStyle(filmSecondary) }
            NavigationLink(value: Destination.film(item.film.id, item.person.handle)) {
                Poster(film: item.film)
            }
            .accessibilityLabel("View \(item.film.title)")
        }.frame(maxWidth: .infinity, alignment: .leading).padding(16)
            .background(filmPanel)
            .accessibilityElement(children: .contain)
            .accessibilityIdentifier("activity.\(item.id)")
        Divider().overlay(filmBorder)
    }
}

struct PopularScreen: View {
    @EnvironmentObject private var store: FilmStore
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var selection = "top"
    @State private var response: SocialResponse?
    @State private var failure: String?
    @State private var loading = false
    @State private var generation = 0

    func load() async {
        generation += 1
        let currentGeneration = generation
        let requestedSelection = selection
        loading = true
        failure = nil
        defer { if generation == currentGeneration { loading = false } }
        do {
            let result = try await store.request(["view": "popular", "kind": requestedSelection])
            guard generation == currentGeneration, selection == requestedSelection, !Task.isCancelled else { return }
            response = result
        } catch {
            guard generation == currentGeneration, selection == requestedSelection, !Task.isCancelled else { return }
            failure = error.localizedDescription
        }
    }
    var body: some View {
        VStack(spacing: 0) {
            Picker("Browse", selection: $selection) {
                Text("Top 25").tag("top")
                Text("Theaters").tag("theaters")
                Text("Friends’ Picks").tag("friends")
            }.pickerStyle(.segmented).padding(12)
                .animation(reduceMotion ? nil : FilmMotion.curve, value: selection)
            ScrollView {
                if let failure { ContentError(message: failure) { Task { await load() } } }
                else if loading || response == nil { FilmHeartbeat().padding(30) }
                else if let films = response?.films, !films.isEmpty {
                    LazyVStack(spacing: 0) {
                        ForEach(Array(films.enumerated()), id: \.element.id) { index, film in
                            FilmRow(film: film, rank: selection == "top" ? index + 1 : nil)
                        }
                    }
                } else {
                    Text(selection == "friends" ? "Films your friends love will appear here." : "No films available right now.")
                        .foregroundStyle(filmSecondary).padding(30)
                }
            }.refreshable { await load() }
        }
        .task(id: "\(selection)-\(store.revision)") { await load() }
        .accessibilityIdentifier("screen.popular")
    }
}

struct SearchScreen: View {
    @EnvironmentObject private var store: FilmStore
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var kind = "films"
    @State private var query = ""
    @State private var response: SocialResponse?
    @State private var failure: String?
    @State private var loading = false
    @State private var generation = 0

    func search() async {
        generation += 1
        let currentGeneration = generation
        let requestedQuery = query.trimmingCharacters(in: .whitespacesAndNewlines)
        let requestedKind = kind
        response = nil
        failure = nil
        guard !requestedQuery.isEmpty else { loading = false; return }
        loading = true
        defer { if generation == currentGeneration { loading = false } }
        do {
            try await Task.sleep(for: .milliseconds(300))
            let result = try await store.request(["view": "search", "kind": requestedKind, "q": requestedQuery])
            guard generation == currentGeneration, !Task.isCancelled else { return }
            response = result
        } catch {
            guard generation == currentGeneration, !Task.isCancelled else { return }
            failure = error.localizedDescription
        }
    }
    var body: some View {
        VStack(spacing: 0) {
            Picker("Search", selection: $kind) {
                Text("Films").tag("films")
                Text("Users").tag("users")
            }.pickerStyle(.segmented).padding([.horizontal, .top], 12)
                .animation(reduceMotion ? nil : FilmMotion.curve, value: kind)
            HStack {
                Image(systemName: "magnifyingglass").foregroundStyle(filmSecondary)
                TextField(kind == "films" ? "Search" : "Search users", text: $query)
                    .autocorrectionDisabled()
                    .textInputAutocapitalization(.never)
                    .accessibilityIdentifier("search.query")
                if !query.isEmpty {
                    Button { query = "" } label: { Image(systemName: "xmark.circle.fill").foregroundStyle(filmSecondary) }
                        .accessibilityLabel("Clear search")
                }
            }.padding(10).filmGlassInput().padding(12)
            ScrollView {
                if let failure { ContentError(message: failure) { Task { await search() } } }
                else if loading { FilmHeartbeat().padding(24) }
                else if kind == "films", let films = response?.films {
                    if films.isEmpty { Text("No results found.").foregroundStyle(filmSecondary).padding(24) }
                    else { LazyVStack(spacing: 0) { ForEach(films) { FilmRow(film: $0) } } }
                } else if kind == "users", let people = response?.people {
                    if people.isEmpty { Text("No people found.").foregroundStyle(filmSecondary).padding(24) }
                    else { LazyVStack(spacing: 0) { ForEach(people) { PersonRow(person: $0) } } }
                } else if query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                    Text(kind == "films" ? "Search by title" : "Search by name")
                        .foregroundStyle(filmSecondary).padding(24)
                        .frame(maxWidth: .infinity, alignment: .center)
                }
            }.frame(maxWidth: .infinity)
        }
        .task(id: "\(kind):\(query)") { await search() }
    }
}

struct FilmScreen: View {
    let id: Int
    let credit: String?
    @EnvironmentObject private var store: FilmStore
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var response: SocialResponse?
    @State private var failure: String?
    @State private var showReactions = false
    @State private var showComments = false
    @State private var showPlot = false
    @State private var showWatchInfo = false
    @State private var creditRecommendation = false
    @State private var posterFrame: CGRect = .zero
    @State private var posterImage: Image?

    func load() async {
        do {
            var query = ["view": "film", "filmId": String(id)]
            if let credit { query["credit"] = credit }
            let result = try await store.request(query)
            guard !Task.isCancelled else { return }
            response = result
            if let film = result.film { store.filmTitles[id] = film.title }
            failure = nil
        } catch {
            guard !Task.isCancelled else { return }
            failure = error.localizedDescription
        }
    }
    var body: some View {
        VStack(spacing: 0) {
            ScrollView {
                if let failure { ContentError(message: failure) { Task { await load() } } }
                else if let film = response?.film {
                    VStack(spacing: 0) {
                        Poster(film: film, width: 190, onImageChange: { posterImage = $0 })
                            .background(GeometryReader { geometry in
                                Color.clear.onAppear { posterFrame = geometry.frame(in: .global) }
                                    .onChange(of: geometry.frame(in: .global)) { _, frame in posterFrame = frame }
                            })
                            .opacity(store.enlargedPoster == nil ? 1 : 0)
                            .contentShape(Rectangle())
                            .gesture(TapGesture(count: 2).exclusively(before: TapGesture(count: 1)).onEnded { result in
                                guard let posterImage else { return }
                                switch result {
                                case .first:
                                    if !store.actionInFlight("reaction", id: String(id)) { showReactions = true }
                                case .second:
                                    if posterFrame.width > 0 { store.enlargedPoster = EnlargedPoster(film: film, image: posterImage, source: posterFrame) }
                                }
                            })
                            .accessibilityElement(children: .ignore)
                            .accessibilityLabel("Poster for \(film.title)")
                            .accessibilityAddTraits(.isButton)
                            .accessibilityAction {
                                if let posterImage, posterFrame.width > 0 { store.enlargedPoster = EnlargedPoster(film: film, image: posterImage, source: posterFrame) }
                            }
                            .accessibilityAction(named: Text("Rate")) {
                                if posterImage != nil && !store.actionInFlight("reaction", id: String(id)) { showReactions = true }
                            }
                            .accessibilityIdentifier("film.poster")
                            .accessibilityHidden(posterImage == nil)
                            .padding(.top, 20)
                        Text([film.year.map(String.init), film.director, film.runtime.map { "\($0) min" }]
                            .compactMap { $0 }.joined(separator: " · "))
                            .font(.caption).foregroundStyle(filmSecondary).padding(.vertical, 9)
                        if let recommendation = response?.recommendation {
                            NavigationLink(value: Destination.profile(recommendation.person.handle)) {
                                Text("\(recommendation.person.name)’s #\(recommendation.rank) favorite")
                                    .font(.subheadline.weight(.medium))
                                    .foregroundStyle(filmSecondaryAccent)
                            }.padding(.bottom, 9)
                        }
                        HStack(spacing: 8) {
                            Button {
                                guard store.requireSignIn(.addToLineup(id)) else { return }
                                Task { await store.addToLineup(id) }
                            } label: {
                                if store.actionInFlight("add", id: String(id)) {
                                    FilmHeartbeat(size: 20)
                                } else {
                                    Text(response?.inLineup == true ? "Added" : "Add")
                                }
                            }
                            .buttonStyle(FilmActionStyle(color: .red))
                            .disabled(store.actionInFlight("add", id: String(id)))
                            .accessibilityIdentifier("film.add")
                            Button {
                                showReactions = true
                            } label: {
                                HStack(spacing: 3) {
                                    if store.actionInFlight("reaction", id: String(id)) {
                                        FilmHeartbeat(size: 20)
                                    } else {
                                        let value = response?.ownReaction ?? 0
                                        ReactionIcon(value: value)
                                        Text("Rate")
                                    }
                                }
                            }.buttonStyle(FilmActionStyle(color: filmGreen, usesAccentText: true))
                                .disabled(store.actionInFlight("reaction", id: String(id)))
                                .accessibilityIdentifier("film.rate")
                            Link("Trailer", destination: film.trailerUrl.flatMap { URL(string: $0) } ?? URL(string: "https://www.themoviedb.org/\(film.mediaType)/\(film.tmdbID)")!)
                                .buttonStyle(FilmActionStyle(color: .blue))
                            if let link = film.watchUrl, let url = URL(string: link), url.scheme == "https" {
                                Link("Watch", destination: url).buttonStyle(FilmActionStyle(color: .red.opacity(0.8)))
                            } else {
                                Button("Watch") { showWatchInfo = true }
                                    .buttonStyle(FilmActionStyle(color: .red.opacity(0.8)))
                            }
                        }.filmGlassGroup().padding(.horizontal, 12).padding(.bottom, 12)
                        if let reactions = response?.reactions, !reactions.isEmpty {
                            VStack(alignment: .leading, spacing: 8) {
                                Text("Reactions").font(.subheadline.weight(.semibold))
                                ForEach(reactions.prefix(3)) { reaction in
                                    NavigationLink(value: Destination.profile(reaction.person.handle)) {
                                        HStack {
                                            Avatar(person: reaction.person, size: 28)
                                            Text(reaction.person.name).fontWeight(.medium)
                                            Text(reactionName(reaction.value)).foregroundStyle(filmSecondary)
                                            Spacer()
                                        }.font(.subheadline).foregroundStyle(filmText)
                                    }
                                }
                            }.frame(maxWidth: .infinity, alignment: .leading).padding(14)
                            Divider().overlay(filmBorder)
                        }
                        DisclosureGroup("Plot", isExpanded: $showPlot) {
                            Text(film.overview?.isEmpty == false ? film.overview! : "No plot is available.")
                                .font(.subheadline).foregroundStyle(filmSecondary)
                                .frame(maxWidth: .infinity, alignment: .leading).padding(.top, 4)
                        }
                        .font(.headline).padding(16)
                        .animation(reduceMotion ? nil : FilmMotion.curve, value: showPlot)
                        Divider().overlay(filmBorder)
                        Button { showComments = true } label: {
                            HStack {
                                Text("Comment Board").font(.headline)
                                if let count = response?.comments?.count { Text("(\(count))").foregroundStyle(filmSecondary) }
                                Spacer()
                                Image(systemName: "chevron.right").font(.caption)
                            }.padding(16).contentShape(Rectangle())
                        }.buttonStyle(.plain).accessibilityIdentifier("film.comments")
                        Divider().overlay(filmBorder)
                        Button { store.recommend(film) } label: {
                            Label {
                                Text("Recommend to a follower")
                            } icon: {
                                Image(systemName: "paperplane").foregroundStyle(filmSecondaryAccent)
                            }
                            .font(.subheadline.weight(.medium)).padding(16)
                        }
                        .buttonStyle(FilmPressStyle())
                        .accessibilityIdentifier("recommendation.fromFilm")
                        if let url = shareURL(film) {
                            ShareLink(item: url) {
                                Label(film.mediaType == "tv" ? "Share TV show" : "Share film", systemImage: "square.and.arrow.up")
                                    .font(.subheadline.weight(.medium)).padding(16)
                            }
                        }
                    }
                } else { FilmHeartbeat().padding(40) }
            }
        }
        .navigationBarBackButtonHidden()
        .toolbar(.hidden, for: .navigationBar)
        .sheet(isPresented: $showReactions, onDismiss: { store.presentPendingSignIn() }) {
            NavigationStack {
                ScrollView {
                VStack(spacing: 12) {
                    Text("What did you think?").font(.title3.weight(.semibold)).padding(.top, 12)
                    if let recommendation = response?.recommendation,
                       recommendation.person.handle != store.viewer?.handle {
                        Toggle("Credit \(recommendation.person.name) for this pick", isOn: $creditRecommendation)
                            .font(.subheadline).padding(.vertical, 4)
                    }
                    ForEach([2, 1, -1, -2], id: \.self) { value in
                        Button {
                            showReactions = false
                            let creditedHandle = creditRecommendation ? response?.recommendation?.person.handle : nil
                            guard store.requireSignIn(.react(id, value, creditedHandle), afterSheetDismissal: true) else { return }
                            UIImpactFeedbackGenerator(style: .light).impactOccurred()
                            Task {
                                var body: [String: Any] = ["action": "reaction", "filmId": id, "value": value]
                                if let creditedHandle { body["credit"] = creditedHandle }
                                await store.mutate(body)
                            }
                        } label: {
                            HStack {
                                ReactionIcon(value: value)
                                Text(reactionName(value).capitalized)
                                Spacer()
                                if response?.ownReaction == value { Image(systemName: "checkmark") }
                            }.padding(14).background(filmPanel, in: RoundedRectangle(cornerRadius: 8))
                        }.buttonStyle(.plain).accessibilityIdentifier("reaction.\(value)")
                    }
                    if response?.ownReaction != nil {
                        Button("Remove reaction", role: .destructive) {
                            showReactions = false
                            Task { await store.mutate(["action": "reaction", "filmId": id, "value": NSNull()]) }
                        }.padding(.top, 4)
                    }
                }.padding()
                }
                .navigationTitle("Your reaction").navigationBarTitleDisplayMode(.inline)
                    .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Cancel") { showReactions = false } } }
            }.presentationDetents([.medium, .large]).filmSheetSurface()
        }
        .sheet(isPresented: $showComments, onDismiss: { store.presentPendingSignIn() }) {
            CommentsScreen(filmId: id, title: response?.film?.title ?? "Film").filmSheetSurface()
        }
        .alert("Watch", isPresented: $showWatchInfo) {
            Button("OK") { }
        } message: {
            Text("Viewing options are unavailable for this film right now.")
        }
        .task(id: store.revision) { await load() }
        .accessibilityIdentifier("screen.film")
    }

    func shareURL(_ film: Film) -> URL? {
        guard let base = socialBaseURL else { return nil }
        var components = URLComponents(url: base.appendingPathComponent("social/film/\(film.id)"), resolvingAgainstBaseURL: false)!
        if let handle = store.viewer?.handle { components.queryItems = [URLQueryItem(name: "credit", value: handle)] }
        return components.url
    }
}

struct FilmActionStyle: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let color: Color
    var usesAccentText = false
    @ViewBuilder func makeBody(configuration: Configuration) -> some View {
        if #available(iOS 26.0, *) {
            label(configuration)
                .glassEffect(.regular.tint(color).interactive(), in: Capsule())
        } else {
            label(configuration)
                .background(color.opacity(configuration.isPressed ? 0.7 : 1), in: Capsule())
        }
    }

    private func label(_ configuration: Configuration) -> some View {
        configuration.label
            .font(.subheadline.weight(.semibold))
            .frame(maxWidth: .infinity, minHeight: 42)
            .foregroundStyle(usesAccentText ? filmAccentText : .white)
            .scaleEffect(reduceMotion ? 1 : (configuration.isPressed ? 0.98 : 1))
            .animation(reduceMotion ? nil : FilmMotion.curve, value: configuration.isPressed)
    }
}

struct CommentsScreen: View {
    let filmId: Int
    let title: String
    @Environment(\.dismiss) private var dismiss
    @EnvironmentObject private var store: FilmStore
    @State private var comments: [FilmComment]?
    @State private var text = ""
    @State private var failure: String?
    @State private var showingReport = false
    @State private var selectedComment: FilmComment?

    func load() async {
        do {
            let response = try await store.request(["view": "film", "filmId": String(filmId)])
            guard !Task.isCancelled else { return }
            comments = response.comments ?? []
            failure = nil
        } catch {
            guard !Task.isCancelled else { return }
            failure = error.localizedDescription
        }
    }
    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                ScrollView {
                    if let failure { ContentError(message: failure) { Task { await load() } } }
                    else if let comments, comments.isEmpty {
                        Text("Be the first to comment.").foregroundStyle(filmSecondary).padding(30)
                    } else if let comments {
                        LazyVStack(spacing: 0) {
                            ForEach(comments) { comment in
                                HStack(alignment: .top, spacing: 10) {
                                    Avatar(person: comment.person, size: 34)
                                    VStack(alignment: .leading, spacing: 4) {
                                        Text(comment.person.name).font(.subheadline.weight(.semibold))
                                        Text(comment.text).font(.body)
                                    }
                                    Spacer()
                                    Menu {
                                        Button("Report comment", role: .destructive) {
                                            selectedComment = comment
                                            showingReport = true
                                        }
                                    } label: { Image(systemName: "ellipsis").padding(8) }
                                    .accessibilityLabel("Options for \(comment.person.name)’s comment")
                                }.padding(14)
                                Divider().overlay(filmBorder)
                            }
                        }
                    } else {
                        FilmHeartbeat().padding(30)
                    }
                }
                HStack(alignment: .bottom, spacing: 10) {
                    TextField("Add a comment", text: $text, axis: .vertical)
                        .lineLimit(1...4).padding(10)
                        .filmGlassInput()
                        .accessibilityIdentifier("comment.text")
                    Button {
                        let clean = text.trimmingCharacters(in: .whitespacesAndNewlines)
                        guard !clean.isEmpty else { return }
                        guard store.requireSignIn(.comment(filmId, clean), afterSheetDismissal: true) else { dismiss(); return }
                        Task {
                            if await store.mutate(["action": "comment", "filmId": filmId, "text": clean]) {
                                text = ""
                            }
                        }
                    } label: {
                        if store.actionInFlight("comment", id: String(filmId)) {
                            FilmHeartbeat(size: 22)
                        } else { Text("Post") }
                    }
                    .fontWeight(.semibold)
                    .buttonStyle(FilmPressStyle())
                    .disabled(store.actionInFlight("comment", id: String(filmId)) || text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                    .accessibilityIdentifier("comment.post")
                }.padding(12)
            }
            .filmSurface()
            .navigationTitle("Comment Board")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Done") { dismiss() } } }
            .confirmationDialog("Report this comment?", isPresented: $showingReport) {
                Button("Report", role: .destructive) {
                    guard let selectedComment else { return }
                    guard store.viewer != nil else { store.pending = .readProfile; dismiss(); return }
                    Task { await store.mutate(["action": "report", "commentId": selectedComment.id]) }
                }
            }
            .task(id: store.revision) { await load() }
        }
    }
}

struct ProfileScreen: View {
    let handle: String
    @EnvironmentObject private var store: FilmStore
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @State private var response: SocialResponse?
    @State private var failure: String?
    @State private var selected = "lineup"
    @State private var editingLineup = false
    @State private var peopleKind: PeopleKind?
    @State private var selectedPersonAfterDismissal: String?

    var own: Bool { store.viewer?.handle == handle }
    private var actionsLayout: AnyLayout {
        dynamicTypeSize.isAccessibilitySize
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: 12))
            : AnyLayout(HStackLayout(spacing: 12))
    }
    func load() async {
        let readRevision = store.recommendationReadRevision
        do {
            let result = try await store.request(["view": "profile", "handle": handle])
            guard !Task.isCancelled else { return }
            response = result
            if own && readRevision == store.recommendationReadRevision {
                store.unreadRecommendationCount = result.unreadRecommendationCount ?? 0
            }
            if let person = result.profile { store.personNames[handle] = person.name }
            failure = nil
        } catch {
            guard !Task.isCancelled else { return }
            failure = error.localizedDescription
        }
    }
    var body: some View {
        VStack(spacing: 0) {
            ScrollView {
                if let failure { ContentError(message: failure) { Task { await load() } } }
                else if let person = response?.profile {
                    HStack(spacing: 16) {
                        Avatar(person: person, size: 76)
                        VStack(alignment: .leading, spacing: 7) {
                            Text(person.name).font(.title3.weight(.semibold))
                            Text("@\(person.handle)").font(.subheadline).foregroundStyle(filmSecondary)
                            ViewThatFits(in: .horizontal) {
                                HStack(spacing: 8) {
                                    followerCountButtons(person)
                                }
                                VStack(alignment: .leading, spacing: 6) {
                                    followerCountButtons(person)
                                }
                            }
                        }
                        Spacer(minLength: 0)
                    }.frame(maxWidth: .infinity, alignment: .leading).padding(16)
                    if let bio = person.bio, !bio.isEmpty {
                        ProfileBio(text: bio)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(.horizontal, 16).padding(.bottom, 12)
                    }
                    if let shared = response?.shared, !shared.isEmpty, !own {
                        Text("You both picked " + shared.prefix(2).map(\.title).joined(separator: " and "))
                            .font(.caption).foregroundStyle(filmSecondary).frame(maxWidth: .infinity, alignment: .leading).padding(.horizontal, 16).padding(.bottom, 10)
                    }
                    actionsLayout {
                        if own {
                            Button { editingLineup = true } label: {
                                Text("Edit lineup")
                                    .padding(.horizontal, 12)
                                    .frame(minHeight: 44)
                                    .overlay(RoundedRectangle(cornerRadius: 8).strokeBorder(filmSecondaryAccent, lineWidth: 1.5))
                            }
                            .buttonStyle(FilmPressStyle())
                            .accessibilityIdentifier("profile.edit")
                        } else {
                            Button {
                                guard store.requireSignIn(.follow(handle)) else { return }
                                Task { await store.mutate(["action": "follow", "handle": handle]) }
                            } label: {
                                Group {
                                    if store.actionInFlight("follow", id: handle) {
                                        FilmHeartbeat(size: 22)
                                    } else {
                                        Text(response?.following == true ? "Following" : "Follow")
                                    }
                                }
                                .padding(.horizontal, 12)
                                .frame(minHeight: 44)
                                .overlay(RoundedRectangle(cornerRadius: 8).strokeBorder(filmSecondaryAccent, lineWidth: 1.5))
                                .contentShape(Rectangle())
                            }
                            .disabled(store.actionInFlight("follow", id: handle))
                            .buttonStyle(FilmPressStyle())
                            .accessibilityIdentifier("profile.follow")
                        }
                        if let base = socialBaseURL {
                            ShareLink(item: base.appendingPathComponent("social/lineup/\(handle)")) {
                                Label("Share", systemImage: "square.and.arrow.up")
                            }
                        }
                        if !dynamicTypeSize.isAccessibilitySize { Spacer() }
                    }.font(.subheadline.weight(.semibold)).padding(.horizontal, 16).padding(.bottom, 12)
                    if own {
                        Button { store.openRecommendationInbox() } label: {
                            HStack {
                                Label {
                                    Text("Recommendations")
                                } icon: {
                                    Image(systemName: "tray").foregroundStyle(filmSecondaryAccent)
                                }
                                if store.unreadRecommendationCount > 0 {
                                    Text("\(store.unreadRecommendationCount)")
                                        .font(.caption.weight(.semibold))
                                        .foregroundStyle(filmAccentText)
                                        .padding(.horizontal, 7)
                                        .padding(.vertical, 3)
                                        .background(filmGreen, in: Capsule())
                                        .accessibilityLabel("\(store.unreadRecommendationCount) unread recommendations")
                                }
                                Spacer()
                                Image(systemName: "chevron.right").font(.caption)
                            }.padding(.horizontal, 16).padding(.vertical, 12).contentShape(Rectangle())
                        }
                        .buttonStyle(FilmPressStyle())
                        .accessibilityIdentifier("recommendation.openInbox")
                    }
                    Picker("Profile section", selection: $selected) {
                        Text("Lineup").tag("lineup")
                        Image("ProfileThumbsUp")
                            .accessibilityLabel("Thumbs up films")
                            .accessibilityIdentifier("profile.tab.up")
                            .tag("up")
                        Image("ProfileThumbsDown")
                            .accessibilityLabel("Thumbs down films")
                            .accessibilityIdentifier("profile.tab.down")
                            .tag("down")
                        Text("Activity").tag("activity")
                    }.pickerStyle(.segmented).padding(.horizontal, 12).padding(.bottom, 8)
                    if store.viewer == nil && selected != "lineup" {
                        VStack(spacing: 12) {
                            Text("Sign in to see \(person.name)’s activity.").foregroundStyle(filmSecondary)
                            Button("Sign in") { _ = store.requireSignIn(.readProfile) }
                                .buttonStyle(FilmPrimaryButtonStyle())
                        }.padding(24)
                    } else if selected == "lineup" {
                        HStack {
                            Text("Top 10 favorites").font(.headline)
                            Spacer()
                            Text("\(response?.lineup?.count ?? 0) of 10").font(.caption).foregroundStyle(filmSecondary)
                        }.padding(.horizontal, 16).padding(.vertical, 8)
                        if let lineup = response?.lineup, !lineup.isEmpty {
                            LazyVStack(spacing: 0) {
                                ForEach(Array(lineup.enumerated()), id: \.element.id) { index, film in
                                    FilmRow(film: film, rank: index + 1, credit: handle)
                                }
                            }
                        } else { Text("No films in this lineup yet.").foregroundStyle(filmSecondary).padding(24) }
                    } else if selected == "activity" {
                        if let feed = response?.feed, !feed.isEmpty {
                            LazyVStack(spacing: 0) { ForEach(feed) { ActivityRow(item: $0) } }
                        } else { Text("No activity yet.").foregroundStyle(filmSecondary).padding(24) }
                    } else {
                        let items = selected == "up" ? (response?.likes ?? []) : (response?.dislikes ?? [])
                        if items.isEmpty { Text("No films here yet.").foregroundStyle(filmSecondary).padding(24) }
                        else { LazyVStack(spacing: 0) { ForEach(items) { FilmRow(film: $0, credit: handle) } } }
                    }
                } else { FilmHeartbeat().padding(40) }
            }.refreshable { await load() }
        }
        .navigationBarBackButtonHidden()
        .toolbar(.hidden, for: .navigationBar)
        .sheet(isPresented: $editingLineup) {
            LineupEditor(films: response?.lineup ?? []).filmSheetSurface()
        }
        .sheet(item: $peopleKind, onDismiss: {
            if let handle = selectedPersonAfterDismissal {
                selectedPersonAfterDismissal = nil
                store.path.append(.profile(handle))
            }
        }) { kind in
            PeopleScreen(handle: handle, kind: kind) { selectedPersonAfterDismissal = $0 }.filmSheetSurface()
        }
        .task(id: "\(handle)-\(store.revision)") { await load() }
        .accessibilityIdentifier("screen.profile")
    }

    @ViewBuilder private func followerCountButtons(_ person: Person) -> some View {
        Button("\(person.followers ?? 0) \(person.followers == 1 ? "follower" : "followers")") {
            guard store.requireSignIn(.readProfile) else { return }
            peopleKind = .followers
        }
        .buttonStyle(FilmSmallOutlineButtonStyle())
        Button("\(person.following ?? 0) following") {
            guard store.requireSignIn(.readProfile) else { return }
            peopleKind = .following
        }
        .buttonStyle(FilmSmallOutlineButtonStyle())
    }

}

private struct ProfileBio: View {
    let text: String
    @State private var expanded = false
    @State private var fullHeight: CGFloat = 0
    @State private var collapsedHeight: CGFloat = 0

    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(text)
                .font(.subheadline)
                .lineLimit(expanded ? nil : 3)
                .fixedSize(horizontal: false, vertical: true)
                .background(alignment: .topLeading) {
                    Text(text).font(.subheadline)
                        .fixedSize(horizontal: false, vertical: true)
                        .hidden().accessibilityHidden(true)
                        .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { fullHeight = $0 }
                }
                .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { height in
                    if !expanded { collapsedHeight = height }
                }
                .accessibilityIdentifier("profile.bio")
            if collapsedHeight > 0 && fullHeight > collapsedHeight + 1 {
                Button(expanded ? "Less" : "More") { expanded.toggle() }
                    .font(.subheadline.weight(.medium))
                    .foregroundStyle(filmSecondaryAccent)
                    .accessibilityIdentifier("profile.bioMore")
            }
        }
        .onChange(of: text) { _, _ in expanded = false }
    }
}

enum PeopleKind: String, Identifiable {
    case followers, following
    var id: String { rawValue }
}

struct PeopleScreen: View {
    let handle: String
    let kind: PeopleKind
    let onSelect: (String) -> Void
    @Environment(\.dismiss) private var dismiss
    @EnvironmentObject private var store: FilmStore
    @State private var people: [Person]?
    @State private var failure: String?

    func load() async {
        do {
            let response = try await store.request(["view": "people", "handle": handle, "kind": kind.rawValue])
            guard !Task.isCancelled else { return }
            people = response.people ?? []
            failure = nil
        } catch {
            guard !Task.isCancelled else { return }
            failure = error.localizedDescription
        }
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                if let failure { ContentError(message: failure) { Task { await load() } } }
                else if let people {
                    if people.isEmpty {
                        Text("No people here yet.").foregroundStyle(filmSecondary).padding(24)
                    } else {
                        LazyVStack(spacing: 0) {
                            ForEach(people) { person in
                                Button {
                                    onSelect(person.handle)
                                    dismiss()
                                } label: {
                                    HStack(spacing: 12) {
                                        Avatar(person: person)
                                        VStack(alignment: .leading) {
                                            Text(person.name).fontWeight(.medium).foregroundStyle(filmText)
                                            Text("@\(person.handle)").font(.caption).foregroundStyle(filmSecondary)
                                        }
                                        Spacer()
                                        Image(systemName: "chevron.right").font(.caption).foregroundStyle(filmSecondary)
                                    }.padding(14)
                                        .frame(maxWidth: .infinity)
                                        .contentShape(Rectangle())
                                }.buttonStyle(.plain)
                                Divider().overlay(filmBorder)
                            }
                        }
                    }
                } else { FilmHeartbeat().padding(24) }
            }
            .filmSurface()
            .navigationTitle(kind == .followers ? "Followers" : "Following")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Done") { dismiss() } } }
            .task { await load() }
        }
    }
}

struct FilmReplacement: Identifiable {
    let filmId: Int
    let lineup: [Film]
    var id: Int { filmId }
}

struct ReplaceLineupScreen: View {
    let replacement: FilmReplacement
    @EnvironmentObject private var store: FilmStore
    @Environment(\.dismiss) private var dismiss
    @State private var saving = false

    var body: some View {
        NavigationStack {
            List {
                Section("Choose a film to replace") {
                    ForEach(Array(replacement.lineup.enumerated()), id: \.element.id) { index, film in
                        Button {
                            var films = replacement.lineup.map(\.id)
                            films[index] = replacement.filmId
                            saving = true
                            Task {
                                if await store.mutate(["action": "lineup", "filmIds": films]) { dismiss() }
                                saving = false
                            }
                        } label: {
                            HStack {
                                Text("\(index + 1)").frame(width: 24)
                                Poster(film: film, width: 34)
                                Text(film.title)
                            }.foregroundStyle(filmText)
                        }.disabled(saving)
                    }
                }
            }
            .filmListSurface()
            .navigationTitle("Lineup is full").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() }.disabled(saving) }
                if saving { ToolbarItem(placement: .confirmationAction) { FilmHeartbeat(size: 22) } }
            }
        }
        .interactiveDismissDisabled(saving)
    }
}

struct LineupEditor: View {
    @Environment(\.dismiss) private var dismiss
    @EnvironmentObject private var store: FilmStore
    @State var films: [Film]
    @State private var saving = false

    var body: some View {
        NavigationStack {
            List {
                ForEach(Array(films.enumerated()), id: \.element.id) { index, film in
                    HStack {
                        Text("\(index + 1)").font(.headline.monospacedDigit()).frame(width: 25)
                        Poster(film: film, width: 36)
                        Text(film.title)
                    }
                }
                .onMove { indices, destination in films.move(fromOffsets: indices, toOffset: destination) }
                .onDelete { indices in films.remove(atOffsets: indices) }
            }
            .filmListSurface()
            .disabled(saving)
            .environment(\.editMode, .constant(.active))
            .navigationTitle("Edit lineup")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() }.disabled(saving) }
                ToolbarItem(placement: .confirmationAction) {
                    Button {
                        saving = true
                        Task {
                            do {
                                _ = try await store.request(body: ["action": "lineup", "filmIds": films.map(\.id)])
                                store.revision += 1
                                dismiss()
                            } catch { store.error = error.localizedDescription; saving = false }
                        }
                    } label: {
                        if saving { FilmHeartbeat(size: 22) }
                        else { Text("Save") }
                    }.disabled(saving).accessibilityIdentifier("lineup.save")
                }
            }
        }
        .interactiveDismissDisabled(saving)
    }
}

struct RecommendationPoster: View {
    let media: RecommendationMedia
    var width: CGFloat = 48

    var body: some View {
        Poster(film: Film(id: media.id, title: media.title, year: media.year, posterUrl: media.posterUrl,
                          overview: nil, director: nil, runtime: nil, trailerUrl: nil, watchUrl: nil, recommendedBy: nil),
               width: width)
    }
}

struct RecommendationInboxScreen: View {
    @EnvironmentObject private var store: FilmStore
    @Environment(\.dismiss) private var dismiss
    @State private var recommendations: [PrivateRecommendation]?
    @State private var failure: String?
    @State private var showingComposer = false

    private func load() async {
        do {
            let result = try await store.request(["view": "recommendationInbox"])
            guard !Task.isCancelled else { return }
            recommendations = result.recommendations ?? []
            failure = nil
        } catch {
            guard !Task.isCancelled else { return }
            failure = error.localizedDescription
        }
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                if let failure {
                    ContentError(message: failure) { Task { await load() } }
                } else if let recommendations {
                    if recommendations.isEmpty {
                        VStack(spacing: 10) {
                            Image(systemName: "tray").font(.title).foregroundStyle(filmSecondary)
                            Text("No recommendations yet").font(.headline)
                            Text("Films and TV recommended by people you follow will appear here.")
                                .font(.subheadline).foregroundStyle(filmSecondary).multilineTextAlignment(.center)
                        }.padding(28)
                    } else {
                        LazyVStack(spacing: 0) {
                            ForEach(recommendations) { recommendation in
                                NavigationLink {
                                    RecommendationDetail(media: recommendation.media, sender: recommendation.sender, note: recommendation.note) {
                                        guard let id = recommendation.media.socialID else { return }
                                        store.filmAfterInbox = id
                                        dismiss()
                                    }
                                } label: {
                                    HStack(spacing: 12) {
                                        RecommendationPoster(media: recommendation.media)
                                        VStack(alignment: .leading, spacing: 4) {
                                            Text(recommendation.media.title).font(.body.weight(.medium))
                                            Text("From \(recommendation.sender.name)").font(.subheadline).foregroundStyle(filmSecondary)
                                            Text(recommendation.media.mediaType == "tv" ? "TV" : "Film")
                                                .font(.caption).foregroundStyle(filmSecondary)
                                        }
                                        Spacer()
                                        Image(systemName: "chevron.right").font(.caption).foregroundStyle(filmSecondary)
                                    }.padding(14).foregroundStyle(filmText).background(filmPanel)
                                }
                                .buttonStyle(FilmPressStyle())
                                .accessibilityIdentifier("recommendation.item.\(recommendation.id)")
                                Divider().overlay(filmBorder)
                            }
                        }
                    }
                } else {
                    FilmHeartbeat().padding(30)
                }
            }
            .filmSurface()
            .refreshable { await load() }
            .navigationTitle("Recommendations").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Done") { dismiss() } }
                ToolbarItem(placement: .primaryAction) {
                    Button { showingComposer = true } label: { Image(systemName: "plus") }
                        .accessibilityLabel("New recommendation")
                        .accessibilityIdentifier("recommendation.new")
                }
            }
            .sheet(isPresented: $showingComposer) { RecommendationComposer(initialMedia: nil).filmSheetSurface() }
            .task(id: store.revision) { await load() }
            .onChange(of: recommendations?.map(\.id), initial: true) { _, ids in
                guard let ids, !ids.isEmpty, let handle = store.viewer?.handle else { return }
                Task {
                    do {
                        let result = try await store.request(body: [
                            "action": "markRecommendationsRead",
                            "ids": ids
                        ])
                        guard store.viewer?.handle == handle else { return }
                        if let count = result.unreadRecommendationCount {
                            store.recommendationReadRevision += 1
                            store.unreadRecommendationCount = count
                        }
                    } catch {
                        // Keep the unread badge until the next successful visit.
                    }
                }
            }
        }
        .accessibilityIdentifier("recommendation.inbox")
    }
}

struct RecommendationDetail: View {
    let media: RecommendationMedia
    let sender: Person
    let note: String?
    let openFilm: () -> Void

    var body: some View {
        VStack(spacing: 12) {
            RecommendationPoster(media: media, width: 190).padding(.top, 20)
            Text(media.title).font(.title2.weight(.semibold)).multilineTextAlignment(.center)
            Text([media.mediaType == "tv" ? "TV" : "Film", media.year.map(String.init)].compactMap { $0 }.joined(separator: " · "))
                .font(.subheadline).foregroundStyle(filmSecondary)
            Text("Recommended by \(sender.name)").font(.subheadline)
            if let note, !note.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                Text("“\(note)”")
                    .font(.subheadline).multilineTextAlignment(.center)
                    .accessibilityIdentifier("recommendation.detail.note")
            }
            if media.socialID != nil {
                Button(media.mediaType == "tv" ? "Open TV show" : "Open film", action: openFilm)
                    .buttonStyle(FilmPrimaryButtonStyle())
            }
            Spacer()
        }
        .frame(maxWidth: .infinity).padding(.horizontal, 20).filmSurface()
        .navigationTitle(media.mediaType == "tv" ? "TV" : "Film").navigationBarTitleDisplayMode(.inline)
    }
}

struct RecommendationComposer: View {
    let initialMedia: RecommendationMedia?
    @EnvironmentObject private var store: FilmStore
    @Environment(\.dismiss) private var dismiss
    @State private var mediaType: String
    @State private var selectedMedia: RecommendationMedia?
    @State private var recipient: String?
    @State private var recipients: [Person]?
    @State private var recipientsFailure: String?
    @State private var query = ""
    @State private var results: [RecommendationMedia]?
    @State private var searchFailure: String?
    @State private var searching = false
    @State private var generation = 0
    @State private var sending = false
    @State private var sentMessage: String?
    @State private var sendFailure: String?
    @State private var note = ""

    init(initialMedia: RecommendationMedia?) {
        self.initialMedia = initialMedia
        _selectedMedia = State(initialValue: initialMedia)
        _mediaType = State(initialValue: initialMedia?.mediaType ?? "movie")
    }

    private func loadRecipients() async {
        do {
            let result = try await store.request(["view": "recommendationRecipients"])
            guard !Task.isCancelled else { return }
            recipients = result.people ?? []
            recipientsFailure = nil
        } catch {
            guard !Task.isCancelled else { return }
            recipientsFailure = error.localizedDescription
        }
    }

    private func search() async {
        generation += 1
        let current = generation
        let term = query.trimmingCharacters(in: .whitespacesAndNewlines)
        let kind = mediaType
        results = nil
        searchFailure = nil
        guard term.count >= 2 else { searching = false; return }
        searching = true
        defer { if generation == current { searching = false } }
        do {
            try await Task.sleep(for: .milliseconds(300))
            let result = try await store.request(["view": "recommendationSearch", "kind": kind, "q": term])
            guard generation == current, !Task.isCancelled else { return }
            results = result.media ?? []
        } catch {
            guard generation == current, !Task.isCancelled else { return }
            searchFailure = error.localizedDescription
        }
    }

    private func send() async {
        guard !sending, let selectedMedia, let recipient else { return }
        sending = true
        defer { sending = false }
        do {
            var body: [String: Any] = ["action": "sendRecommendation", "handle": recipient,
                                       "mediaType": selectedMedia.mediaType, "mediaId": selectedMedia.id]
            let trimmedNote = note.trimmingCharacters(in: .whitespacesAndNewlines)
            if !trimmedNote.isEmpty { body["note"] = trimmedNote }
            let result = try await store.request(body: body)
            sentMessage = result.message ?? "Recommendation sent."
            sendFailure = nil
        } catch { sendFailure = error.localizedDescription }
    }

    @ViewBuilder private var recipientsSection: some View {
        Section("Choose a follower") {
            if let recipientsFailure {
                Text(recipientsFailure).font(.footnote).foregroundStyle(filmSecondary)
                Button("Try again") { Task { await loadRecipients() } }
            } else if let recipients {
                if recipients.isEmpty {
                    Text("Your followers will appear here when they join you.").foregroundStyle(filmSecondary)
                } else {
                    Picker("Send to", selection: $recipient) {
                        Text("Choose a follower").tag(nil as String?)
                        ForEach(recipients) { person in
                            Text("\(person.name) (@\(person.handle))").tag(person.handle as String?)
                        }
                    }.accessibilityIdentifier("recommendation.recipient")
                }
            } else { FilmHeartbeat(size: 26) }
        }
    }

    @ViewBuilder private var searchResults: some View {
        if let searchFailure {
            Text(searchFailure).font(.footnote).foregroundStyle(filmSecondary)
            Button("Try again") { Task { await search() } }
        } else if searching {
            FilmHeartbeat(size: 26)
        } else if let results {
            if results.isEmpty {
                Text("No results found.").foregroundStyle(filmSecondary)
            } else {
                ForEach(results) { media in
                    Button {
                        selectedMedia = media
                        query = ""
                        self.results = nil
                    } label: {
                        HStack(spacing: 10) {
                            RecommendationPoster(media: media, width: 34)
                            VStack(alignment: .leading) {
                                Text(media.title).foregroundStyle(filmText)
                                if let year = media.year {
                                    Text(String(year)).font(.caption).foregroundStyle(filmSecondary)
                                }
                            }
                        }
                    }.accessibilityIdentifier("recommendation.media.\(media.mediaType).\(media.id)")
                }
            }
        }
    }

    @ViewBuilder private var mediaSection: some View {
        Section("Choose a film or TV series") {
            if let selectedMedia {
                HStack(spacing: 12) {
                    RecommendationPoster(media: selectedMedia, width: 38)
                    VStack(alignment: .leading) {
                        Text(selectedMedia.title).fontWeight(.medium)
                        Text(selectedMedia.mediaType == "tv" ? "TV" : "Film")
                            .font(.caption).foregroundStyle(filmSecondary)
                    }
                    Spacer()
                    Button("Change") { self.selectedMedia = nil }
                }.accessibilityIdentifier("recommendation.selectedMedia")
            } else {
                Picker("Type", selection: $mediaType) {
                    Text("Films").tag("movie")
                    Text("TV").tag("tv")
                }.pickerStyle(.segmented)
                TextField(mediaType == "tv" ? "Search TV" : "Search films", text: $query)
                    .autocorrectionDisabled().accessibilityIdentifier("recommendation.search")
                searchResults
            }
        }
    }

    var body: some View {
        NavigationStack {
            Form {
                if let sentMessage {
                    Section {
                        Label(sentMessage, systemImage: "checkmark.circle")
                            .foregroundStyle(filmLinkColor)
                    }
                } else {
                    recipientsSection
                    mediaSection
                    Section("Add a note (optional)") {
                        TextEditor(text: Binding(
                            get: { note },
                            set: { note = String(String.UnicodeScalarView($0.unicodeScalars.prefix(250))) }
                        ))
                        .frame(minHeight: 80)
                        .accessibilityLabel("Recommendation note")
                        .accessibilityIdentifier("recommendation.note")
                        Text("\(note.unicodeScalars.count)/250")
                            .font(.caption).foregroundStyle(filmSecondary)
                            .accessibilityLabel("\(note.unicodeScalars.count) of 250 characters")
                    }
                    if let sendFailure {
                        Section { Text(sendFailure).foregroundStyle(filmSecondary) }
                    }
                    Section {
                        Button { Task { await send() } } label: {
                            if sending { FilmHeartbeat(size: 24) }
                            else { Text("Send recommendation") }
                        }
                        .disabled(sending || selectedMedia == nil || recipient == nil)
                        .accessibilityIdentifier("recommendation.send")
                    }
                }
            }
            .filmListSurface()
            .navigationTitle("Recommend").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button(sentMessage == nil ? "Cancel" : "Done") { dismiss() }.disabled(sending)
                }
            }
            .task { await loadRecipients() }
            .task(id: "\(mediaType):\(query)") { await search() }
        }
        .interactiveDismissDisabled(sending)
    }
}

struct RestrictedProfileScreen: View {
    var body: some View {
        VStack(spacing: 12) {
            Image(systemName: "person.crop.circle.badge.exclamationmark").font(.largeTitle)
            Text("Profile unavailable").font(.title3.weight(.semibold))
            Text("Your profile is currently unavailable. Open Settings to contact support, sign out, or delete your account.")
                .foregroundStyle(filmSecondary).multilineTextAlignment(.center)
        }.padding(30).frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

struct GuestProfileScreen: View {
    @EnvironmentObject private var store: FilmStore
    var body: some View {
        VStack(spacing: 0) {
            Spacer()
            VStack(spacing: 12) {
                Image("FilmPulseMark").resizable().scaledToFit().frame(width: 64, height: 64)
                Text("Your films. Your lineup.").font(.title3.weight(.semibold))
                Text("Sign in to share your favorites and follow people you know.").foregroundStyle(filmSecondary).multilineTextAlignment(.center)
                Button("Sign in") { store.pending = .profile; store.showAuth = true }
                    .buttonStyle(FilmPrimaryButtonStyle()).accessibilityIdentifier("guest.signin")
                Button("Recommendations") { store.openRecommendationInbox() }
                    .foregroundStyle(filmSecondaryAccent)
                    .accessibilityIdentifier("recommendation.openInbox")
            }.padding(30)
            Spacer()
        }
    }
}

struct WelcomeScreen: View {
    @EnvironmentObject private var store: FilmStore
    @State private var showingPrivacy = false
    @State private var showingTerms = false
    var body: some View {
        VStack(spacing: 16) {
            Spacer()
            Image("FilmPulseMark").resizable().scaledToFit().frame(width: 90, height: 90).clipShape(RoundedRectangle(cornerRadius: 14))
            Text("FilmPulse").font(.largeTitle.weight(.bold)).foregroundStyle(filmLinkColor)
            Text("Find films through friends.").font(.title2.weight(.semibold)).multilineTextAlignment(.center).padding(.top, 8)
            Text("Follow people, share what you think, and put your ten favorite films in your lineup.")
                .multilineTextAlignment(.center).foregroundStyle(filmSecondary).padding(.horizontal, 28)
            Spacer()
            Button("Get started") {
                UserDefaults.standard.set(true, forKey: "hasSeenWelcome")
                store.startAuthAfterWelcome = true
                store.showWelcome = false
            }.buttonStyle(FilmPrimaryButtonStyle()).controlSize(.large).accessibilityIdentifier("welcome.getStarted")
            Button("Explore films") {
                UserDefaults.standard.set(true, forKey: "hasSeenWelcome")
                store.showWelcome = false
            }.accessibilityIdentifier("welcome.explore")
            Button("Privacy policy") { showingPrivacy = true }
                .font(.footnote).foregroundStyle(filmSecondaryAccent)
            if store.termsVersion != nil {
                Button("Terms of Use") { showingTerms = true }
                    .font(.footnote).foregroundStyle(filmSecondaryAccent)
            }
        }.frame(maxWidth: .infinity).interactiveDismissDisabled()
        .sheet(isPresented: $showingPrivacy) {
            NavigationStack {
                InformationScreen(kind: .privacy)
                    .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Done") { showingPrivacy = false } } }
            }.filmSheetSurface()
        }
        .sheet(isPresented: $showingTerms) {
            NavigationStack {
                InformationScreen(kind: .terms)
                    .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Done") { showingTerms = false } } }
            }.filmSheetSurface()
        }
    }
}

private struct TermsAgreementControls: View {
    @EnvironmentObject private var store: FilmStore

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Button { store.termsAccepted.toggle() } label: {
                HStack(alignment: .top, spacing: 10) {
                    Image(systemName: store.termsAccepted ? "checkmark.square.fill" : "square")
                    Text("I confirm I’m at least 13, agree to the FilmPulse Terms of Use and acknowledge the Privacy Policy")
                        .multilineTextAlignment(.leading)
                }
            }
            .buttonStyle(.plain)
            .accessibilityLabel("I confirm I’m at least 13, agree to the FilmPulse Terms of Use and acknowledge the Privacy Policy")
            .accessibilityValue(store.termsAccepted ? "Checked" : "Unchecked")
            .accessibilityIdentifier("auth.acceptTermsCheckbox")
            .disabled(store.termsDocument == nil || store.privacyDocument == nil)
            HStack {
                NavigationLink("Terms of Use") { InformationScreen(kind: .terms) }
                NavigationLink("Privacy Policy") { InformationScreen(kind: .privacy) }
            }.foregroundStyle(filmSecondaryAccent)
            Text("You must be at least 13 to create an account.")
                .font(.footnote).foregroundStyle(filmSecondary)
            if store.termsDocument == nil || store.privacyDocument == nil {
                Text("The current terms and privacy policy are unavailable. Please try again.")
                    .font(.footnote).foregroundStyle(filmSecondary)
                Button("Try again") { Task { await store.refreshViewer() } }
            }
        }.font(.subheadline)
    }
}

struct AuthenticationScreen: View {
    @EnvironmentObject private var store: FilmStore
    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var showingDeletion = false
    var body: some View {
        NavigationStack {
            ScrollView {
            VStack(spacing: 18) {
                if store.needsProfile {
                    Text("Create your profile").font(.title2.weight(.semibold)).padding(.top, 30)
                    Text("Choose a name and username so friends can find you.").foregroundStyle(filmSecondary).multilineTextAlignment(.center)
                    TextField("Name", text: $store.profileName)
                        .textContentType(.name).textFieldStyle(.roundedBorder)
                        .accessibilityIdentifier("auth.name")
                    TextField("Username", text: $store.profileHandle)
                        .textInputAutocapitalization(.never).autocorrectionDisabled()
                        .textFieldStyle(.roundedBorder).accessibilityIdentifier("auth.handle")
                    if store.termsVersion != nil { TermsAgreementControls() }
                    Button("Create profile") { Task { await store.createProfile() } }
                        .buttonStyle(FilmPrimaryButtonStyle()).controlSize(.large)
                        .disabled(store.busy || (store.termsVersion != nil && (!store.termsAccepted || store.termsDocument == nil || store.privacyDocument == nil)) || store.profileName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || store.profileHandle.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                        .accessibilityIdentifier("auth.createProfile")
                    if store.termsVersion != nil && store.session != nil {
                        Button("Delete account", role: .destructive) { showingDeletion = true }
                            .disabled(store.busy)
                    }
                } else if store.needsTerms {
                    Text("Review FilmPulse terms").font(.title2.weight(.semibold)).padding(.top, 30)
                    TermsAgreementControls()
                    Button("Continue") { Task { await store.acceptTerms() } }
                        .buttonStyle(FilmPrimaryButtonStyle()).controlSize(.large)
                        .disabled(store.busy || !store.termsAccepted || store.termsDocument == nil || store.privacyDocument == nil)
                        .accessibilityIdentifier("auth.continueTerms")
                    Button("Sign out") {
                        Task {
                            if await store.signOut() { store.pending = nil; dismiss() }
                        }
                    }.disabled(store.busy)
                    Button("Delete account", role: .destructive) { showingDeletion = true }
                        .disabled(store.busy)
                } else if store.showEmail {
                    Text(store.codeSent ? "Check your email" : "Continue with email")
                        .font(.title2.weight(.semibold)).padding(.top, 30)
                    Text(usesLocalFixtures
                         ? (store.codeSent ? "Local demo code: 112233. No email is sent." : "Choose a demo account. No email is sent.")
                         : (store.codeSent ? "Enter the code sent to \(store.email)." : "We'll send you a sign-in code."))
                        .foregroundStyle(filmSecondary).multilineTextAlignment(.center)
                    if store.codeSent {
                        TextField("Code", text: $store.code)
                            .keyboardType(.numberPad).textContentType(.oneTimeCode)
                            .textFieldStyle(.roundedBorder).accessibilityIdentifier("auth.code")
                        Button("Continue") { Task { await store.verifyCode() } }
                            .buttonStyle(FilmPrimaryButtonStyle()).controlSize(.large).disabled(store.busy || store.code.isEmpty)
                            .accessibilityIdentifier("auth.verify")
                        Button("Use a different email") { store.codeSent = false; store.code = "" }
                        Button("Resend code") { Task { await store.sendCode() } }.disabled(store.busy)
                    } else {
                        if usesLocalFixtures {
                            HStack {
                                Button("Julian demo") { store.email = "julian@example.test" }
                                Button("Maya demo") { store.email = "maya@example.test" }
                            }.font(.subheadline)
                        }
                        TextField("Email", text: $store.email)
                            .keyboardType(.emailAddress).textContentType(.emailAddress)
                            .textInputAutocapitalization(.never).autocorrectionDisabled()
                            .textFieldStyle(.roundedBorder).accessibilityIdentifier("auth.email")
                        Button("Send code") { Task { await store.sendCode() } }
                            .buttonStyle(FilmPrimaryButtonStyle()).controlSize(.large).disabled(store.busy || store.email.isEmpty)
                            .accessibilityIdentifier("auth.sendCode")
                    }
                } else {
                    Image("FilmPulseMark").resizable().scaledToFit().frame(width: 60, height: 60).padding(.top, 28)
                    Text("Welcome to FilmPulse").font(.title2.weight(.semibold))
                    Text("Share your favorites and find films through friends.").foregroundStyle(filmSecondary).multilineTextAlignment(.center)
                    if !usesLocalFixtures && !(Bundle.main.object(forInfoDictionaryKey: "FilmPulseAppleSignInEntitlements") as? String ?? "").isEmpty {
                        SignInWithAppleButton(.continue) { request in
                            store.configureApple(request)
                        } onCompletion: { result in
                            Task { await store.finishApple(result) }
                        }.signInWithAppleButtonStyle(.black).frame(height: 48).disabled(store.busy).accessibilityIdentifier("auth.apple")
                    } else if !usesLocalFixtures {
                        Text("Apple sign-in is unavailable in this build.")
                            .font(.caption).foregroundStyle(filmSecondary)
                    }
                    Button { Task { await store.signInWithGoogle() } } label: {
                        HStack(spacing: 12) {
                            Image("GoogleSignInMark")
                                .resizable().frame(width: 44, height: 44)
                                .frame(width: 20, height: 20).clipped()
                                .accessibilityHidden(true)
                            Text("Continue with Google")
                                .font(.custom("GoogleSans-Medium", size: 18, relativeTo: .body))
                        }
                            .foregroundStyle(Color(red: 31 / 255, green: 31 / 255, blue: 31 / 255))
                            .frame(maxWidth: .infinity, minHeight: 48)
                            .background(.white, in: RoundedRectangle(cornerRadius: 6))
                            .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color(red: 116 / 255, green: 119 / 255, blue: 117 / 255), lineWidth: 1))
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(FilmPressStyle())
                    .disabled(store.busy || store.googleAvailable != true)
                    .accessibilityIdentifier("auth.google")
                    if store.googleAvailable == false {
                        Text("Google sign-in is unavailable right now.")
                            .font(.caption).foregroundStyle(filmSecondary)
                    }
                    Button { store.showEmail = true } label: {
                        Text("Continue with email")
                            .fontWeight(.semibold)
                            .foregroundStyle(filmAccentText)
                            .frame(maxWidth: .infinity, minHeight: 48)
                            .filmGlassPrimaryBackground()
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(FilmPressStyle())
                    .accessibilityIdentifier("auth.emailOption")
                }
                if store.busy { FilmHeartbeat(size: 30) }
                Spacer()
            }.padding(.horizontal, 25).frame(maxWidth: .infinity)
            }
                .scrollDismissesKeyboard(.interactively)
                .filmSurface()
                .animation(reduceMotion ? nil : FilmMotion.curve, value: store.showEmail)
                .animation(reduceMotion ? nil : FilmMotion.curve, value: store.codeSent)
                .animation(reduceMotion ? nil : FilmMotion.curve, value: store.needsProfile)
                .animation(reduceMotion ? nil : FilmMotion.curve, value: store.needsTerms)
                .navigationTitle("Sign in").navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button("Cancel") {
                            store.error = nil
                            store.showEmail = false
                            store.codeSent = false
                            if store.needsProfile || store.needsTerms {
                                Task {
                                    if await store.signOut() {
                                        store.pending = nil
                                        store.needsProfile = false
                                        dismiss()
                                    }
                                }
                            } else {
                                store.pending = nil
                                dismiss()
                            }
                        }.disabled(store.busy)
                    }
                }
        }
        .interactiveDismissDisabled(store.busy || store.needsTerms || store.needsProfile)
        .sheet(isPresented: $showingDeletion, onDismiss: {
            if store.session == nil {
                store.needsProfile = false
                store.pending = nil
                dismiss()
            }
        }) { DeleteAccountScreen().filmSheetSurface() }
        .presentationDetents([.large])
        .task { await store.checkGoogleAvailability() }
    }
}

struct SettingsScreen: View {
    @AppStorage("filmpulseAppearance") private var appearance = "light"
    @EnvironmentObject private var store: FilmStore
    @Environment(\.dismiss) private var dismiss
    @State private var confirmDelete = false
    @State private var showingDeletion = false
    var body: some View {
        NavigationStack {
            List {
                Section("Appearance") {
                    Picker("Appearance", selection: $appearance) {
                        Text("Light").tag("light")
                        Text("Dark").tag("dark")
                    }
                    .pickerStyle(.segmented)
                    .accessibilityIdentifier("settings.appearance")
                }
                if store.viewer != nil {
                    Section("Profile") {
                        NavigationLink("Edit profile") { EditProfileScreen() }
                            .accessibilityIdentifier("settings.editProfile")
                    }
                    if store.pushNotificationsAvailable { RecommendationNotificationSettings() }
                }
                Section {
                    if store.termsVersion != nil {
                        NavigationLink("Terms of Use") { InformationScreen(kind: .terms) }
                            .accessibilityIdentifier("settings.terms")
                    }
                    NavigationLink("Privacy") { InformationScreen(kind: .privacy) }
                        .accessibilityIdentifier("settings.privacy")
                    NavigationLink("Contact support") { InformationScreen(kind: .support) }
                        .accessibilityIdentifier("settings.support")
                }
                if store.session != nil {
                    Button {
                        Task { if await store.signOut() { dismiss() } }
                    } label: {
                        HStack {
                            Text("Sign out")
                            Spacer()
                            if store.busy { FilmHeartbeat(size: 22) }
                        }
                    }.disabled(store.busy)
                    Button("Delete account", role: .destructive) { confirmDelete = true }
                }
                Section("Movie data") {
                    Link(destination: URL(string: "https://www.themoviedb.org")!) {
                        Image("TMDBMark").resizable().scaledToFit()
                            .frame(width: 90, height: 28, alignment: .leading)
                            .accessibilityLabel("The Movie Database")
                    }
                    Text("This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.")
                        .font(.footnote).foregroundStyle(filmSecondary)
                    Link("U.S. availability data from JustWatch", destination: URL(string: "https://www.justwatch.com")!)
                        .font(.footnote)
                }
            }
            .filmListSurface()
            .navigationTitle("Settings")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Done") { dismiss() } } }
            .confirmationDialog("Delete your account and FilmPulse data?", isPresented: $confirmDelete) {
                Button("Continue", role: .destructive) { showingDeletion = true }
            }
            .sheet(isPresented: $showingDeletion) { DeleteAccountScreen().filmSheetSurface() }
        }
        .preferredColorScheme(appearance == "dark" ? .dark : .light)
    }
}

private struct EditProfileScreen: View {
    @EnvironmentObject private var store: FilmStore
    @State private var name = ""
    @State private var handle = ""
    @State private var bio = ""
    @State private var selectedPhoto: PhotosPickerItem?
    @State private var uploadingPhoto = false
    @State private var saving = false
    @State private var error: String?
    @State private var saved = false
    @State private var confirmingUsernameChange = false

    private var normalizedBio: String {
        bio.replacingOccurrences(of: "\r\n", with: "\n").replacingOccurrences(of: "\r", with: "\n")
    }

    var body: some View {
        List {
            if let viewer = store.viewer {
                Section("Profile picture") {
                    PhotosPicker(selection: $selectedPhoto, matching: .images) { [uploadingPhoto] in
                        HStack(spacing: 16) {
                            Avatar(person: viewer, size: 64)
                            Text(uploadingPhoto ? "Updating picture" : "Change profile picture")
                            Spacer()
                            if uploadingPhoto { FilmHeartbeat(size: 22) }
                        }
                    }
                    .disabled(uploadingPhoto || saving)
                    .accessibilityValue(uploadingPhoto ? "Uploading" : (viewer.avatarUrl == nil ? "No profile picture" : "Profile picture set"))
                    .accessibilityIdentifier("settings.changePhoto")
                }
                Section("Profile details") {
                    VStack(alignment: .leading, spacing: 6) {
                        Text("Name").font(.subheadline).foregroundStyle(filmSecondary)
                        TextField("Name", text: $name)
                            .textContentType(.name)
                            .accessibilityIdentifier("settings.name")
                    }
                    VStack(alignment: .leading, spacing: 6) {
                        Text("Username").font(.subheadline).foregroundStyle(filmSecondary)
                        TextField("Username", text: $handle)
                            .textInputAutocapitalization(.never)
                            .autocorrectionDisabled()
                            .accessibilityIdentifier("settings.username")
                    }
                    if viewer.bio != nil {
                        VStack(alignment: .leading, spacing: 6) {
                            Text("Bio (optional)").font(.subheadline).foregroundStyle(filmSecondary)
                            TextEditor(text: $bio)
                                .frame(minHeight: 80)
                                .scrollContentBackground(.hidden)
                                .accessibilityLabel("Bio, optional")
                                .accessibilityIdentifier("settings.bio")
                            Text("\(normalizedBio.unicodeScalars.count)/150")
                                .font(.caption).foregroundStyle(normalizedBio.unicodeScalars.count > 150 ? .red : filmSecondary)
                                .accessibilityLabel("\(normalizedBio.unicodeScalars.count) of 150 characters")
                                .accessibilityIdentifier("settings.bioCount")
                        }
                    }
                    if handle.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() != viewer.handle {
                        Text("Changing your username changes your public Lineup link. Previous links may stop working.")
                            .font(.footnote).foregroundStyle(filmSecondary)
                    }
                    Button {
                        if handle.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() != viewer.handle.lowercased() {
                            confirmingUsernameChange = true
                        } else {
                            Task { await saveProfile() }
                        }
                    } label: {
                        HStack {
                            Text("Save changes")
                            Spacer()
                            if saving { FilmHeartbeat(size: 22) }
                        }
                    }
                    .disabled(saving || uploadingPhoto || normalizedBio.unicodeScalars.count > 150 || name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || handle.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                    .accessibilityIdentifier("settings.saveProfile")
                    if saved { Text("Profile updated.").font(.footnote).foregroundStyle(filmSecondary) }
                }
            }
        }
        .filmListSurface()
        .navigationTitle("Edit profile")
        .navigationBarTitleDisplayMode(.inline)
        .alert("Change username?", isPresented: $confirmingUsernameChange) {
            Button("Cancel", role: .cancel) {}
            Button("Change username") { Task { await saveProfile() } }
        } message: {
            Text("Your old username @\(store.viewer?.handle ?? "") will be reserved for you for seven days. After that, someone else can take it.")
        }
        .onAppear {
            name = store.viewer?.name ?? ""
            handle = store.viewer?.handle ?? ""
            bio = store.viewer?.bio ?? ""
        }
        .onChange(of: name) { _, _ in saved = false }
        .onChange(of: handle) { _, _ in saved = false }
        .onChange(of: bio) { _, _ in saved = false }
        .onChange(of: selectedPhoto) { _, item in
            guard let item, let originalHandle = store.viewer?.handle else { return }
            uploadingPhoto = true
            Task {
                defer { selectedPhoto = nil; uploadingPhoto = false }
                do {
                    guard let data = try await item.loadTransferable(type: Data.self) else {
                        throw ClientError.server("This picture could not be opened. Please choose another.")
                    }
                    guard store.session != nil, store.viewer?.handle == originalHandle else {
                        throw ClientError.server("Your profile changed. Please try again.")
                    }
                    try await store.uploadAvatar(profileJPEG(from: data))
                } catch { self.error = error.localizedDescription }
            }
        }
        .alert("Couldn’t update profile", isPresented: Binding(
            get: { error != nil }, set: { if !$0 { error = nil } }
        )) {
            Button("OK", role: .cancel) { error = nil }
        } message: { Text(error ?? "Please try again.") }
    }

    private func saveProfile() async {
        guard let previousViewer = store.viewer, !saving else { return }
        saving = true
        defer { saving = false }
        do {
            var changes: [String: Any] = [
                "action": "profile",
                "name": name.trimmingCharacters(in: .whitespacesAndNewlines),
                "handle": handle.trimmingCharacters(in: .whitespacesAndNewlines)
            ]
            let previousBio = (previousViewer.bio ?? "")
                .replacingOccurrences(of: "\r\n", with: "\n")
                .replacingOccurrences(of: "\r", with: "\n")
                .trimmingCharacters(in: .whitespacesAndNewlines)
            if normalizedBio.trimmingCharacters(in: .whitespacesAndNewlines) != previousBio {
                changes["bio"] = normalizedBio
            }
            let result = try await store.request(body: changes)
            guard let viewer = result.viewer ?? result.profile else { throw ClientError.invalidResponse }
            guard store.session != nil, store.viewer?.handle == previousViewer.handle else {
                throw ClientError.server("Your profile changed. Please try again.")
            }
            store.viewer = viewer
            store.personNames[viewer.handle] = viewer.name
            store.path = store.path.map { destination in
                if case let .profile(currentHandle) = destination, currentHandle == previousViewer.handle {
                    return .profile(viewer.handle)
                }
                return destination
            }
            name = viewer.name
            handle = viewer.handle
            bio = viewer.bio ?? ""
            store.revision += 1
            saved = true
        } catch { self.error = error.localizedDescription }
    }
}

private enum InformationKind: String {
    case privacy, support, terms
}

struct InformationDocument: Codable, Equatable {
    struct Section: Codable, Equatable {
        let heading: String
        let paragraphs: [String]
    }
    let title: String
    let sections: [Section]
}

private struct InformationContent: Decodable {
    let supportEmail: String
    let privacy: InformationDocument
    let support: InformationDocument
    let terms: InformationDocument?
}

private struct InformationScreen: View {
    let kind: InformationKind
    @EnvironmentObject private var store: FilmStore
    @State private var showingMail = false
    @State private var copiedAddress = false
    private static let content: InformationContent? = {
        guard let url = Bundle.main.url(forResource: "FilmPulseInformation", withExtension: "json"),
              let data = try? Data(contentsOf: url) else { return nil }
        return try? JSONDecoder().decode(InformationContent.self, from: data)
    }()

    private var document: InformationDocument? {
        switch kind {
        case .privacy: return store.termsVersion == nil ? Self.content?.privacy : store.privacyDocument
        case .support: return Self.content?.support
        case .terms: return store.termsDocument
        }
    }
    private var supportEmail: String { Self.content?.supportEmail ?? "filmpulsesupport@icloud.com" }

    var body: some View {
        ScrollView {
            if let document {
                VStack(alignment: .leading, spacing: 18) {
                    ForEach(Array(document.sections.enumerated()), id: \.offset) { index, section in
                        VStack(alignment: .leading, spacing: 10) {
                            if !section.heading.isEmpty { Text(section.heading).font(.headline) }
                            if kind == .support && section.heading == "Credits" {
                                Link(destination: URL(string: "https://www.themoviedb.org")!) {
                                    Image("TMDBMark").resizable().scaledToFit().frame(width: 90, height: 28)
                                        .accessibilityLabel("The Movie Database")
                                }
                            }
                            ForEach(Array(section.paragraphs.enumerated()), id: \.offset) { _, paragraph in
                                Text(paragraph).fixedSize(horizontal: false, vertical: true)
                            }
                            if kind == .support && index == 0 { supportActions }
                        }
                    }
                    if kind == .support {
                        NavigationLink("Privacy") { InformationScreen(kind: .privacy) }
                    } else if kind == .terms {
                        NavigationLink("Privacy Policy") { InformationScreen(kind: .privacy) }
                    } else {
                        NavigationLink("Contact support") { InformationScreen(kind: .support) }
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(20)
            } else {
                Text("This information is currently unavailable.").padding(20)
            }
        }
        .filmSurface()
        .navigationTitle(document?.title ?? (kind == .privacy ? "Privacy" : kind == .terms ? "Terms of Use" : "Contact support"))
        .navigationBarTitleDisplayMode(.inline)
        .sheet(isPresented: $showingMail) { SupportMailComposer(recipient: supportEmail) }
        .accessibilityIdentifier("screen.\(kind.rawValue)")
    }

    @ViewBuilder private var supportActions: some View {
        if MFMailComposeViewController.canSendMail() {
            Button("Email FilmPulse Support") { showingMail = true }
                .buttonStyle(FilmPrimaryButtonStyle())
        } else {
            Button("Copy support email") {
                UIPasteboard.general.string = supportEmail
                copiedAddress = true
            }.buttonStyle(FilmPrimaryButtonStyle())
            if copiedAddress { Text("Email address copied.").font(.footnote).foregroundStyle(filmSecondary) }
        }
    }
}

private struct SupportMailComposer: UIViewControllerRepresentable {
    let recipient: String
    @Environment(\.dismiss) private var dismiss

    func makeCoordinator() -> Coordinator { Coordinator(dismiss: dismiss) }

    func makeUIViewController(context: Context) -> MFMailComposeViewController {
        let controller = MFMailComposeViewController()
        controller.mailComposeDelegate = context.coordinator
        controller.setToRecipients([recipient])
        controller.setSubject("FilmPulse Support")
        return controller
    }

    func updateUIViewController(_ controller: MFMailComposeViewController, context: Context) {}

    @MainActor final class Coordinator: NSObject, @preconcurrency MFMailComposeViewControllerDelegate {
        let dismiss: DismissAction
        init(dismiss: DismissAction) { self.dismiss = dismiss }
        func mailComposeController(_ controller: MFMailComposeViewController, didFinishWith result: MFMailComposeResult, error: Error?) {
            dismiss()
        }
    }
}

struct DeleteAccountScreen: View {
    @EnvironmentObject private var store: FilmStore
    @Environment(\.dismiss) private var dismiss
    @State private var email = ""
    @State private var code = ""
    @State private var sent = false
    @State private var busy = false
    @State private var deletionMethod: String?
    @State private var loadingMethod = true
    var body: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: 16) {
                Text("Confirm your account").font(.title2.weight(.semibold))
                Text("Confirm with the sign-in method you used for FilmPulse.")
                    .foregroundStyle(filmSecondary)
                if loadingMethod {
                    FilmHeartbeat(size: 30)
                } else if deletionMethod == "google" {
                    Button("Continue with Google") {
                        Task { if await store.deleteGoogleAccount() { dismiss() } }
                    }.buttonStyle(FilmPrimaryButtonStyle()).disabled(store.busy)
                } else if deletionMethod != nil {
                if !usesLocalFixtures {
                    SignInWithAppleButton(.continue) { request in
                        store.configureApple(request)
                    } onCompletion: { result in
                        Task {
                            if await store.deleteAppleAccount(result) { dismiss() }
                        }
                    }.signInWithAppleButtonStyle(.black).frame(height: 48)
                }
                Text(usesLocalFixtures ? "Confirm by email" : "Or confirm by email")
                    .font(.subheadline.weight(.semibold))
                TextField("Email", text: $email)
                    .keyboardType(.emailAddress).textContentType(.emailAddress)
                    .textInputAutocapitalization(.never).autocorrectionDisabled()
                    .textFieldStyle(.roundedBorder).disabled(sent)
                if sent {
                    TextField("Code", text: $code).keyboardType(.numberPad)
                        .textContentType(.oneTimeCode).textFieldStyle(.roundedBorder)
                    Button("Delete account", role: .destructive) {
                        busy = true
                        Task {
                            if await store.deleteAccount(email: email.trimmingCharacters(in: .whitespacesAndNewlines), code: code) {
                                dismiss()
                            }
                            busy = false
                        }
                    }.disabled(busy || code.isEmpty)
                } else {
                    Button("Send code") {
                        busy = true
                        Task {
                            do {
                                _ = try await store.request(body: ["action": "emailCode", "email": email.trimmingCharacters(in: .whitespacesAndNewlines)])
                                sent = true
                            } catch { store.error = error.localizedDescription }
                            busy = false
                        }
                    }.buttonStyle(FilmPrimaryButtonStyle()).disabled(busy || email.isEmpty)
                }
                if busy { FilmHeartbeat(size: 30) }
                }
                Spacer()
            }.padding(20)
                .filmSurface()
                .task {
                    do {
                        let result = try await store.request(["view": "session"])
                        if let method = result.accountDeletionMethod, ["apple", "google", "email"].contains(method) {
                            deletionMethod = method
                        } else if usesLocalFixtures {
                            deletionMethod = "email"
                        } else {
                            throw ClientError.server("Unable to confirm your account sign-in method. Please try again.")
                        }
                    } catch { store.error = error.localizedDescription }
                    loadingMethod = false
                }
                .navigationTitle("Delete account").navigationBarTitleDisplayMode(.inline)
                .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } } }
        }
    }
}
