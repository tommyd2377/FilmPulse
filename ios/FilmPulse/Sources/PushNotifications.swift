import SwiftUI
import UIKit
import UserNotifications

@MainActor
final class FilmPushNotifications: NSObject, ObservableObject, UNUserNotificationCenterDelegate {
    static let shared = FilmPushNotifications()

    @Published private(set) var enabled = false
    @Published private(set) var busy = false
    @Published private(set) var permissionDenied = false
    @Published private(set) var statusMessage: String?

    private weak var store: FilmStore?
    private var pendingRecipient: String?
    private var registrationTask: Task<Void, Never>?
    private var registrationKey: String?
    private var registrationGeneration = 0
    private let preferencePrefix = "FilmPulse.recommendationNotifications."

    #if DEBUG
    private let environment = "sandbox"
    #else
    private let environment = "production"
    #endif

    private func tokenKey(_ environment: String) -> String {
        "FilmPulse.pushDeviceToken." + environment
    }

    private func previousTokensKey(_ environment: String) -> String {
        "FilmPulse.previousPushDeviceTokens." + environment
    }

    private var token: String? {
        get { UserDefaults.standard.string(forKey: tokenKey(environment)) }
        set { UserDefaults.standard.set(newValue, forKey: tokenKey(environment)) }
    }

    // The authenticated session is the source of the account identity. The
    // notification payload only selects a destination and grants no access.
    private func accountID(_ session: Session?) -> String? {
        guard let jwt = session?.accessToken else { return nil }
        let segments = jwt.split(separator: ".")
        guard segments.count == 3 else { return nil }
        var payload = String(segments[1]).replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
        payload += String(repeating: "=", count: (4 - payload.count % 4) % 4)
        guard let data = Data(base64Encoded: payload),
              let claims = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let subject = claims["sub"] as? String, UUID(uuidString: subject) != nil else { return nil }
        return subject.lowercased()
    }

    func configure(_ store: FilmStore) {
        self.store = store
        UNUserNotificationCenter.current().delegate = self
    }

    func refresh() async {
        guard let store, store.pushNotificationsAvailable, !busy else { return }
        let settings = await UNUserNotificationCenter.current().notificationSettings()
        permissionDenied = settings.authorizationStatus == .denied
        let authorized = settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional || settings.authorizationStatus == .ephemeral
        let account = accountID(store.session)
        enabled = account.map { authorized && UserDefaults.standard.bool(forKey: preferencePrefix + $0) } ?? false
        presentPendingIfPossible()
        guard enabled, !store.busy, store.viewer != nil, !store.needsTerms, !store.accountRestricted else { return }
        statusMessage = "Connecting notifications…"
        UIApplication.shared.registerForRemoteNotifications()
        if let token, let account {
            beginRegistration(token, account: account)
        }
    }

    func setEnabled(_ value: Bool) async {
        guard let store, let account = accountID(store.session), !busy else { return }
        busy = true
        defer { busy = false }
        if value {
            do {
                let granted = try await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge])
                guard granted else { permissionDenied = true; return }
                guard accountID(store.session) == account else { return }
                UserDefaults.standard.set(true, forKey: preferencePrefix + account)
                enabled = true
                permissionDenied = false
                statusMessage = "Connecting notifications…"
                UIApplication.shared.registerForRemoteNotifications()
                if let token { beginRegistration(token, account: account) }
            } catch {
                store.error = "Could not turn on notifications. Please try again."
            }
        } else {
            enabled = false
            do {
                try await removeDevice()
                UserDefaults.standard.set(false, forKey: preferencePrefix + account)
                statusMessage = nil
            } catch {
                enabled = true
                store.error = "Could not turn off notifications. Please try again."
            }
        }
    }

    private func beginRegistration(_ token: String, account: String) {
        guard let store else { return }
        let key = account + ":" + token
        guard registrationTask == nil || registrationKey != key else { return }
        let previousTask = registrationTask
        previousTask?.cancel()
        registrationGeneration += 1
        let generation = registrationGeneration
        registrationKey = key
        registrationTask = Task { [weak self, weak store] in
            guard let self, let store else { return }
            await previousTask?.value
            defer {
                if self.registrationGeneration == generation {
                    self.registrationTask = nil
                    self.registrationKey = nil
                }
            }
            guard !Task.isCancelled, self.accountID(store.session) == account, self.enabled else { return }
            do {
                let previousKey = self.previousTokensKey(self.environment)
                for oldToken in UserDefaults.standard.stringArray(forKey: previousKey) ?? [] where oldToken != token {
                    _ = try await store.request(body: ["action": "unregisterPushDevice", "token": oldToken, "environment": self.environment])
                    guard !Task.isCancelled, self.accountID(store.session) == account else { return }
                }
                UserDefaults.standard.removeObject(forKey: previousKey)
                _ = try await store.request(body: ["action": "registerPushDevice", "token": token, "environment": self.environment])
                if self.accountID(store.session) == account { self.statusMessage = nil }
            } catch {
                if !Task.isCancelled && self.accountID(store.session) == account {
                    self.statusMessage = "Notifications aren't connected. FilmPulse will try again when you reopen the app."
                }
            }
        }
    }

    func removeDevice() async throws {
        registrationTask?.cancel()
        await registrationTask?.value
        guard let store, let account = accountID(store.session),
              UserDefaults.standard.bool(forKey: preferencePrefix + account) else { return }
        for environment in ["sandbox", "production"] {
            let current = UserDefaults.standard.string(forKey: tokenKey(environment))
            let previousKey = previousTokensKey(environment)
            let previous = UserDefaults.standard.stringArray(forKey: previousKey) ?? []
            for registeredToken in Set([current].compactMap { $0 } + previous) {
                _ = try await store.request(body: ["action": "unregisterPushDevice", "token": registeredToken, "environment": environment])
            }
            UserDefaults.standard.removeObject(forKey: previousKey)
        }
    }

    func receivedDeviceToken(_ data: Data) {
        let next = data.map { String(format: "%02x", $0) }.joined()
        guard !next.isEmpty, next.count <= 1024 else { return }
        let previous = token
        if let previous, previous != next {
            let previousKey = previousTokensKey(environment)
            var previousTokens = UserDefaults.standard.stringArray(forKey: previousKey) ?? []
            if !previousTokens.contains(previous) { previousTokens.append(previous) }
            UserDefaults.standard.set(previousTokens, forKey: previousKey)
        }
        token = next
        guard let store, let account = accountID(store.session), enabled, !store.busy else { return }
        beginRegistration(next, account: account)
    }

    func registrationFailed() {
        if enabled { statusMessage = "Notifications aren't connected. FilmPulse will try again when you reopen the app." }
    }

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
        let payload = notification.request.content.userInfo
        guard payload["type"] as? String == "recommendation",
              let recipient = payload["recipientUserId"] as? String,
              UUID(uuidString: recipient) != nil else { return [] }
        return await MainActor.run {
            guard let store, let account = accountID(store.session),
                  account == recipient.lowercased(), store.viewer != nil,
                  !store.accountRestricted, !store.needsTerms,
                  UserDefaults.standard.bool(forKey: preferencePrefix + account) else { return [] }
            return [.banner, .sound]
        }
    }

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse) async {
        let payload = response.notification.request.content.userInfo
        guard payload["type"] as? String == "recommendation",
              let recipient = payload["recipientUserId"] as? String,
              UUID(uuidString: recipient) != nil else { return }
        await MainActor.run {
            pendingRecipient = recipient.lowercased()
            presentPendingIfPossible()
        }
    }

    private func presentPendingIfPossible() {
        guard let recipient = pendingRecipient, let store else { return }
        guard let current = accountID(store.session) else {
            store.showWelcome = false
            store.showAuth = true
            return
        }
        guard current == recipient else {
            pendingRecipient = nil
            store.notice = "Sign in to the account that received this recommendation to view it."
            return
        }
        guard store.viewer != nil, !store.needsTerms, !store.needsProfile, !store.accountRestricted, !store.showAuth else { return }
        pendingRecipient = nil
        store.showRecommendationInbox = true
    }
}

final class FilmAppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        UNUserNotificationCenter.current().delegate = FilmPushNotifications.shared
        return true
    }

    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        Task { @MainActor in FilmPushNotifications.shared.receivedDeviceToken(deviceToken) }
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        Task { @MainActor in FilmPushNotifications.shared.registrationFailed() }
    }
}

struct RecommendationNotificationSettings: View {
    @ObservedObject private var notifications = FilmPushNotifications.shared
    @EnvironmentObject private var store: FilmStore

    var body: some View {
        Section("Notifications") {
            Toggle("Private recommendations", isOn: Binding(
                get: { notifications.enabled },
                set: { enabled in Task { await notifications.setEnabled(enabled) } }
            ))
            .disabled(notifications.busy)
            .accessibilityIdentifier("settings.recommendationNotifications")
            if let message = notifications.statusMessage, notifications.enabled {
                Text(message).font(.footnote).foregroundStyle(.secondary)
            }
            if notifications.permissionDenied {
                Text("Allow notifications in iPhone Settings to receive recommendations.")
                    .font(.footnote).foregroundStyle(.secondary)
                if let url = URL(string: UIApplication.openSettingsURLString) {
                    Link("Open iPhone Settings", destination: url)
                }
            }
        }
        .task { await notifications.refresh() }
    }
}
