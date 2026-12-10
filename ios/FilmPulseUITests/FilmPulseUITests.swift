import XCTest
import UIKit
import Network

@MainActor
final class FilmPulseUITests: XCTestCase {
    private let endpoint = ProcessInfo.processInfo.environment["FILMPULSE_UI_TEST_ENDPOINT"] ?? "http://127.0.0.1:3100"

    override func setUpWithError() throws {
        continueAfterFailure = false
    }

    func testContinueWithEmailAcceptsTapsNearBothEdges() {
        let app = launch()
        app.buttons["tab.profile"].tap()
        let signIn = app.buttons["guest.signin"]
        let emailOption = app.buttons["auth.emailOption"]
        for horizontalPosition in [0.1, 0.9] {
            XCTAssertTrue(signIn.waitForExistence(timeout: 10))
            signIn.tap()
            XCTAssertTrue(emailOption.waitForExistence(timeout: 10))
            XCTAssertGreaterThan(emailOption.frame.width, app.frame.width * 0.75)
            emailOption.coordinate(withNormalizedOffset: CGVector(dx: horizontalPosition, dy: 0.5)).tap()
            XCTAssertTrue(app.textFields["auth.email"].waitForExistence(timeout: 5))
            app.buttons["Cancel"].tap()
        }
    }

    func testEmailErrorsAreVisible() {
        let app = launch()
        app.buttons["tab.profile"].tap()
        let signInButton = app.buttons["guest.signin"]
        XCTAssertTrue(signInButton.waitForExistence(timeout: 10))
        signInButton.tap()
        let emailOption = app.buttons["auth.emailOption"]
        XCTAssertTrue(emailOption.waitForExistence(timeout: 10))
        emailOption.tap()
        let email = app.textFields["auth.email"]
        XCTAssertTrue(email.waitForExistence(timeout: 10))
        email.tap()
        email.typeText("nobody@example.test")
        app.buttons["auth.sendCode"].tap()

        let alert = app.alerts["FilmPulse"]
        XCTAssertTrue(alert.waitForExistence(timeout: 10))
        XCTAssertTrue(alert.staticTexts["Use a local demo account."].exists)
        alert.buttons["OK"].tap()

        app.buttons["Julian demo"].tap()
        app.buttons["auth.sendCode"].tap()
        let code = app.textFields["auth.code"]
        XCTAssertTrue(code.waitForExistence(timeout: 10))
        code.tap()
        code.typeText("000000")
        app.buttons["auth.verify"].tap()
        XCTAssertTrue(alert.waitForExistence(timeout: 10))
        XCTAssertTrue(alert.staticTexts["The demo code is invalid."].exists)
        alert.buttons["OK"].tap()
        app.buttons["Cancel"].tap()
        XCTAssertTrue(signInButton.waitForExistence(timeout: 10))
    }

    func testGuestLineupReactionAppearsInFollowersFeed() throws {
        let app = launch(open: "/social/lineup/maya")
        let firstFilm = element("film.666277", in: app)
        XCTAssertTrue(firstFilm.waitForExistence(timeout: 20))
        attach("Guest Lineup", of: app)
        firstFilm.tap()

        let rate = app.buttons["film.rate"]
        XCTAssertTrue(rate.waitForExistence(timeout: 15))
        let credit = app.descendants(matching: .any)
            .matching(NSPredicate(format: "label == %@", "Maya Chen’s #1 favorite"))
            .firstMatch
        XCTAssertTrue(credit.waitForExistence(timeout: 8))
        attach("Film detail", of: app)
        if !rate.isHittable { app.swipeUp() }
        rate.tap()
        let twoThumbs = app.buttons["reaction.2"]
        XCTAssertTrue(twoThumbs.waitForExistence(timeout: 10))
        twoThumbs.tap()
        signIn("julian@example.test", in: app)
        XCTAssertTrue(rate.waitForExistence(timeout: 10))
        app.terminate()

        let follower = launch()
        follower.buttons["tab.profile"].tap()
        let signInButton = follower.buttons["guest.signin"]
        XCTAssertTrue(signInButton.waitForExistence(timeout: 10))
        signInButton.tap()
        signIn("maya@example.test", in: follower)
        follower.buttons["tab.home"].tap()
        let reaction = follower.staticTexts.containing(NSPredicate(format: "label CONTAINS[c] %@", "gave Past Lives two thumbs up")).firstMatch
        XCTAssertTrue(reaction.waitForExistence(timeout: 15))
        XCTAssertTrue(follower.links["Julian Reyes"].exists)
        attach("Follower Home feed", of: follower)
    }

    func testGuestCanSearchFilmsAndUsers() {
        let app = launch()
        app.buttons["tab.search"].tap()
        let query = app.textFields["search.query"]
        XCTAssertTrue(query.waitForExistence(timeout: 10))
        XCTAssertTrue(app.staticTexts["Search by title"].waitForExistence(timeout: 10))
        query.tap()
        query.typeText("Past Lives")
        XCTAssertTrue(element("film.666277", in: app).waitForExistence(timeout: 10))

        app.buttons["Users"].tap()
        query.tap()
        query.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: "Past Lives".count))
        XCTAssertTrue(app.staticTexts["Search by name"].waitForExistence(timeout: 10))
        XCTAssertEqual(query.placeholderValue, "Search users")
        query.typeText("Maya Chen")
        let person = app.buttons.matching(NSPredicate(format: "label CONTAINS %@", "Maya Chen")).firstMatch
        XCTAssertTrue(person.waitForExistence(timeout: 10))
        query.tap()
        query.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: "Maya Chen".count))
        query.typeText("maya")
        XCTAssertTrue(person.waitForExistence(timeout: 10))
        person.coordinate(withNormalizedOffset: CGVector(dx: 0.75, dy: 0.5)).tap()
        XCTAssertTrue(app.buttons["profile.follow"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.staticTexts["@maya"].firstMatch.exists)
    }

    func testKeyboardDismissesWithoutBlockingControls() throws {
        let parameters = NWParameters.tcp
        parameters.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: .any)
        let listener = try NWListener(using: parameters)
        let ready = expectation(description: "Local fixture is ready")
        listener.stateUpdateHandler = { state in
            if case .ready = state { ready.fulfill() }
        }
        listener.newConnectionHandler = { connection in
            connection.start(queue: .global())
            connection.receive(minimumIncompleteLength: 1, maximumLength: 8192) { data, _, _, _ in
                let request = String(data: data ?? Data(), encoding: .utf8) ?? ""
                let owner = "{\"handle\":\"julian\",\"name\":\"Julian Reyes\",\"bio\":\"\"}"
                let friend = "{\"handle\":\"maya\",\"name\":\"Maya Chen\"}"
                let body: String
                if request.contains("view=session") { body = "{\"viewer\":\(owner)}" }
                else if request.contains("view=search") { body = "{\"people\":[\(friend)]}" }
                else if request.contains("view=profile") {
                    body = "{\"profile\":\(request.contains("handle=maya") ? friend : owner),\"lineup\":[]}"
                } else { body = "{}" }
                let response = "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: \(body.utf8.count)\r\nConnection: close\r\n\r\n\(body)"
                connection.send(content: Data(response.utf8), completion: .contentProcessed { _ in connection.cancel() })
            }
        }
        listener.start(queue: .global())
        defer { listener.cancel() }
        wait(for: [ready], timeout: 5)
        let port = try XCTUnwrap(listener.port)

        let app = XCUIApplication()
        app.launchEnvironment["FILMPULSE_API_URL"] = "http://127.0.0.1:\(port.rawValue)"
        app.launchArguments = ["-filmPulseUITest"]
        app.launch()
        app.buttons["tab.search"].tap()
        let query = app.textFields["search.query"]
        XCTAssertTrue(query.waitForExistence(timeout: 10))
        query.tap()
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5))
        app.staticTexts["Search by title"].tap()
        XCTAssertFalse(app.keyboards.firstMatch.waitForExistence(timeout: 2))

        app.buttons["Users"].tap()
        query.tap()
        query.typeText("Maya")
        let person = app.buttons.matching(NSPredicate(format: "label CONTAINS %@", "Maya Chen")).firstMatch
        XCTAssertTrue(person.waitForExistence(timeout: 10))
        XCTAssertTrue(app.keyboards.firstMatch.exists)
        person.tap()
        XCTAssertTrue(app.buttons["profile.follow"].waitForExistence(timeout: 10))
        XCTAssertFalse(app.keyboards.firstMatch.exists)

        app.buttons["tab.profile"].tap()
        app.buttons["Settings"].tap()
        let editProfile = app.buttons["settings.editProfile"]
        XCTAssertTrue(editProfile.waitForExistence(timeout: 10))
        editProfile.tap()
        let name = app.textFields["settings.name"]
        let username = app.textFields["settings.username"]
        XCTAssertTrue(name.waitForExistence(timeout: 10))
        name.tap()
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5))
        username.tap()
        username.typeText("x")
        XCTAssertTrue(app.keyboards.firstMatch.exists)
        XCTAssertTrue((username.value as? String ?? "").contains("x"))
        app.swipeUp()
        let bio = element("settings.bio", in: app)
        XCTAssertTrue(bio.waitForExistence(timeout: 5))
        bio.tap()
        bio.typeText("Hi")
        XCTAssertTrue(app.keyboards.firstMatch.exists)
        XCTAssertTrue((bio.value as? String ?? "").contains("Hi"))
        app.navigationBars.staticTexts["Edit profile"].tap()
        XCTAssertFalse(app.keyboards.firstMatch.waitForExistence(timeout: 2))
    }

    func testPosterSingleTapOpensAndDoubleTapRates() {
        let app = launch(open: "/social/film/155")
        let poster = element("film.poster", in: app)
        XCTAssertTrue(poster.waitForExistence(timeout: 20))
        let center = poster.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        center.tap()
        let close = app.buttons["film.poster.close"]
        XCTAssertTrue(close.waitForExistence(timeout: 10))
        XCTAssertFalse(app.buttons["reaction.2"].exists)
        close.tap()
        let dismissed = XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == false"), object: close)
        XCTAssertEqual(XCTWaiter.wait(for: [dismissed], timeout: 5), .completed)
        center.doubleTap()
        XCTAssertTrue(app.buttons["reaction.2"].waitForExistence(timeout: 10))
        XCTAssertFalse(close.exists)
    }

    func testFilmCanReturnToTheLineupWithAnEdgeSwipe() {
        let app = launch(open: "/social/lineup/maya")
        let firstFilm = element("film.666277", in: app)
        XCTAssertTrue(firstFilm.waitForExistence(timeout: 20))
        firstFilm.tap()
        XCTAssertTrue(app.buttons["film.rate"].waitForExistence(timeout: 15))
        let leadingEdge = app.coordinate(withNormalizedOffset: CGVector(dx: 0.01, dy: 0.45))
        let trailingPoint = app.coordinate(withNormalizedOffset: CGVector(dx: 0.78, dy: 0.45))
        leadingEdge.press(forDuration: 0.05, thenDragTo: trailingPoint)
        XCTAssertTrue(firstFilm.waitForExistence(timeout: 8))
        XCTAssertFalse(app.buttons["film.rate"].exists)
    }

    func testNavigationKeepsHeaderAndTabsInPlace() {
        let app = launch()
        let popularTab = app.buttons["tab.popular"]
        XCTAssertTrue(popularTab.waitForExistence(timeout: 10))
        popularTab.tap()

        let firstFilm = element("film.666277", in: app)
        XCTAssertTrue(firstFilm.waitForExistence(timeout: 15))
        let popularTitle = app.staticTexts["Popular"].firstMatch
        XCTAssertTrue(popularTitle.exists)
        let headerY = popularTitle.frame.midY
        let tabFrame = popularTab.frame
        firstFilm.tap()

        XCTAssertTrue(app.buttons["film.rate"].waitForExistence(timeout: 15))
        let filmTitle = app.staticTexts["Past Lives"].firstMatch
        XCTAssertTrue(filmTitle.exists)
        XCTAssertEqual(filmTitle.frame.midY, headerY, accuracy: 1)
        XCTAssertEqual(popularTab.frame, tabFrame)

        app.buttons["Back"].tap()
        XCTAssertTrue(firstFilm.waitForExistence(timeout: 8))
        XCTAssertEqual(popularTitle.frame.midY, headerY, accuracy: 1)
        XCTAssertEqual(popularTab.frame, tabFrame)
    }

    func testProfileLoadingBackgroundFillsScreen() throws {
        let parameters = NWParameters.tcp
        parameters.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: .any)
        let listener = try NWListener(using: parameters)
        let ready = expectation(description: "Local fixture is ready")
        listener.stateUpdateHandler = { state in
            if case .ready = state { ready.fulfill() }
        }
        listener.newConnectionHandler = { connection in
            connection.start(queue: .global())
            connection.receive(minimumIncompleteLength: 1, maximumLength: 8192) { data, _, _, _ in
                let request = String(data: data ?? Data(), encoding: .utf8) ?? ""
                let delay: Double = request.contains("view=profile") ? 30 : 0
                DispatchQueue.global().asyncAfter(deadline: .now() + delay) {
                    let body = "{}"
                    let response = "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: \(body.utf8.count)\r\nConnection: close\r\n\r\n\(body)"
                    connection.send(content: Data(response.utf8), completion: .contentProcessed { _ in
                        connection.cancel()
                    })
                }
            }
        }
        listener.start(queue: .global())
        defer { listener.cancel() }
        wait(for: [ready], timeout: 5)
        let port = try XCTUnwrap(listener.port)
        let delayedEndpoint = "http://127.0.0.1:\(port.rawValue)"

        let app = XCUIApplication()
        app.launchEnvironment["FILMPULSE_API_URL"] = delayedEndpoint
        app.launchArguments = ["-filmPulseUITest", "-filmPulseOpen", delayedEndpoint + "/social/lineup/maya"]
        app.launch()

        let profile = element("screen.profile", in: app)
        XCTAssertTrue(profile.waitForExistence(timeout: 10))
        let loading = profile.descendants(matching: .any)
            .matching(NSPredicate(format: "label == %@", "Loading"))
            .firstMatch
        XCTAssertTrue(loading.waitForExistence(timeout: 10))

        let screenshot = try XCTUnwrap(app.screenshot().image.cgImage)
        let y = screenshot.height / 2
        let center = try pixel(in: screenshot, x: screenshot.width / 2, y: y)
        let left = try pixel(in: screenshot, x: screenshot.width / 10, y: y)
        let right = try pixel(in: screenshot, x: screenshot.width * 9 / 10, y: y)
        XCTAssertGreaterThan(center[0], 20)
        for channel in 0..<3 {
            XCTAssertEqual(left[channel], center[channel], accuracy: 5)
            XCTAssertEqual(right[channel], center[channel], accuracy: 5)
        }
    }

    private func pixel(in image: CGImage, x: Int, y: Int) throws -> [Int] {
        let crop = try XCTUnwrap(image.cropping(to: CGRect(x: x, y: y, width: 1, height: 1)))
        var bytes = [UInt8](repeating: 0, count: 4)
        let context = try XCTUnwrap(CGContext(data: &bytes, width: 1, height: 1, bitsPerComponent: 8,
                                             bytesPerRow: 4, space: CGColorSpaceCreateDeviceRGB(),
                                             bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
        context.draw(crop, in: CGRect(x: 0, y: 0, width: 1, height: 1))
        return bytes.map(Int.init)
    }

    func testGuestAppearancePreferencePersistsAcrossLaunches() {
        let app = XCUIApplication()
        app.launchEnvironment["FILMPULSE_API_URL"] = endpoint
        app.launchArguments = ["-filmPulseUITest", "-filmPulseResetAppearance"]
        app.launch()

        app.buttons["tab.profile"].tap()
        app.buttons["Settings"].tap()
        let light = app.buttons["Light"]
        let dark = app.buttons["Dark"]
        XCTAssertTrue(light.waitForExistence(timeout: 10))
        XCTAssertTrue(light.isSelected)
        let initialBrightness = settingsBrightness(app)
        dark.tap()
        XCTAssertTrue(dark.isSelected)
        let darkAppearance = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
            self.settingsBrightness(app) < initialBrightness - 25
        }, object: nil)
        XCTAssertEqual(XCTWaiter.wait(for: [darkAppearance], timeout: 10), .completed)
        attach("Guest Dark appearance", of: app)
        let darkBrightness = settingsBrightness(app)
        light.tap()
        XCTAssertTrue(light.isSelected)
        let lightAppearance = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
            self.settingsBrightness(app) > darkBrightness + 25
        }, object: nil)
        XCTAssertEqual(XCTWaiter.wait(for: [lightAppearance], timeout: 10), .completed)
        attach("Guest Light appearance while open", of: app)
        dark.tap()
        XCTAssertTrue(dark.isSelected)
        app.terminate()

        let relaunched = launch()
        relaunched.buttons["tab.profile"].tap()
        relaunched.buttons["Settings"].tap()
        let restoredDark = relaunched.buttons["Dark"]
        XCTAssertTrue(restoredDark.waitForExistence(timeout: 10))
        XCTAssertTrue(restoredDark.isSelected)
        relaunched.buttons["Light"].tap()
        XCTAssertTrue(relaunched.buttons["Light"].isSelected)
        attach("Guest Light appearance", of: relaunched)
    }

    func testGuestReactionArtworkInLightAndDark() {
        let app = XCUIApplication()
        app.launchEnvironment["FILMPULSE_API_URL"] = endpoint
        app.launchArguments = ["-filmPulseUITest", "-filmPulseResetAppearance", "-filmPulseOpen", endpoint + "/social/lineup/maya"]
        app.launch()
        let firstFilm = element("film.666277", in: app)
        XCTAssertTrue(firstFilm.waitForExistence(timeout: 20))
        firstFilm.tap()
        XCTAssertTrue(app.buttons["film.rate"].waitForExistence(timeout: 15))
        app.buttons["film.rate"].tap()
        XCTAssertTrue(app.buttons["reaction.2"].waitForExistence(timeout: 10))
        attach("Two thumbs up Light", of: app)
        app.buttons["Cancel"].tap()
        app.buttons["tab.profile"].tap()
        app.buttons["Settings"].tap()
        let dark = app.buttons["Dark"]
        XCTAssertTrue(dark.waitForExistence(timeout: 10))
        dark.tap()
        app.buttons["Done"].tap()
        app.buttons["tab.popular"].tap()
        XCTAssertTrue(firstFilm.waitForExistence(timeout: 15))
        firstFilm.tap()
        XCTAssertTrue(app.buttons["film.rate"].waitForExistence(timeout: 15))
        app.buttons["film.rate"].tap()
        XCTAssertTrue(app.buttons["reaction.2"].waitForExistence(timeout: 10))
        attach("Two thumbs up Dark", of: app)
    }


    func testPrivateRecommendationToFollower() throws {
        guard ProcessInfo.processInfo.environment["FILMPULSE_UI_TEST_MUTATIONS"] == "1",
              ProcessInfo.processInfo.environment["FILMPULSE_UI_TEST_ENDPOINT"] != nil,
              let url = URL(string: endpoint), url.scheme == "http",
              ["127.0.0.1", "localhost"].contains(url.host ?? ""), url.port != 3100 else {
            throw XCTSkip("Requires an isolated, disposable fixture service.")
        }
        let app = launch(open: "/social/lineup/maya")
        let firstFilm = element("film.666277", in: app)
        XCTAssertTrue(firstFilm.waitForExistence(timeout: 20))
        firstFilm.tap()
        let recommend = app.buttons["recommendation.fromFilm"]
        XCTAssertTrue(recommend.waitForExistence(timeout: 15))
        if !recommend.isHittable { app.swipeUp() }
        recommend.tap()
        signIn("julian@example.test", in: app)
        let recipient = element("recommendation.recipient", in: app)
        XCTAssertTrue(recipient.waitForExistence(timeout: 15))
        recipient.tap()
        let maya = app.buttons.matching(NSPredicate(format: "label CONTAINS %@", "Maya Chen")).firstMatch
        XCTAssertTrue(maya.waitForExistence(timeout: 8))
        maya.tap()
        let note = app.textViews["recommendation.note"]
        if !note.isHittable { app.swipeUp() }
        XCTAssertTrue(note.waitForExistence(timeout: 8))
        note.tap()
        UIPasteboard.general.string = String(repeating: "é", count: 249) + "🎬extra"
        note.press(forDuration: 1)
        let paste = app.menuItems["Paste"]
        XCTAssertTrue(paste.waitForExistence(timeout: 5))
        paste.tap()
        let alert = app.alerts.firstMatch
        if alert.waitForExistence(timeout: 2), alert.buttons["Allow Paste"].exists {
            alert.buttons["Allow Paste"].tap()
        }
        XCTAssertTrue(app.staticTexts["250 of 250 characters"].waitForExistence(timeout: 8))
        XCTAssertEqual(note.value as? String, String(repeating: "é", count: 249) + "🎬")
        app.navigationBars.staticTexts["Recommend"].tap()
        let send = app.buttons["recommendation.send"]
        if !send.isHittable { app.swipeUp() }
        XCTAssertTrue(send.waitForExistence(timeout: 8))
        send.tap()
        XCTAssertTrue(app.staticTexts["Recommendation sent."].waitForExistence(timeout: 10))
    }

    func testLocalProfilePhotoPersists() throws {
        guard ProcessInfo.processInfo.environment["FILMPULSE_UI_TEST_MUTATIONS"] == "1",
              ProcessInfo.processInfo.environment["FILMPULSE_UI_TEST_SEEDED_AVATAR"] == "1",
              ProcessInfo.processInfo.environment["FILMPULSE_UI_TEST_ENDPOINT"] != nil,
              let url = URL(string: endpoint), url.scheme == "http",
              ["127.0.0.1", "localhost"].contains(url.host ?? ""), url.port != 3100 else {
            throw XCTSkip("Requires an isolated, disposable fixture service and a seeded simulator photo.")
        }

        let app = launch()
        app.buttons["tab.profile"].tap()
        let signInButton = app.buttons["guest.signin"]
        XCTAssertTrue(signInButton.waitForExistence(timeout: 10))
        signInButton.tap()
        signIn("julian@example.test", in: app)

        app.buttons["Settings"].tap()
        app.buttons["settings.editProfile"].tap()
        let photo = app.buttons["settings.changePhoto"]
        XCTAssertTrue(photo.waitForExistence(timeout: 15))
        XCTAssertEqual(photo.value as? String, "No profile picture")
        photo.tap()
        // The system picker runs out of process and does not expose its grid
        // as cells to this test. The seeded image is the most recent photo.
        sleep(3)
        XCUIApplication(bundleIdentifier: "com.apple.springboard")
            .coordinate(withNormalizedOffset: CGVector(dx: 0.16, dy: 0.43)).tap()
        let uploaded = XCTNSPredicateExpectation(predicate: NSPredicate(format: "value == %@", "Profile picture set"), object: photo)
        XCTAssertEqual(XCTWaiter.wait(for: [uploaded], timeout: 20), .completed)
        sleep(2)
        attach("Uploaded profile photo", of: app)
        app.terminate()

        let reopened = launch()
        reopened.buttons["tab.profile"].tap()
        let reopenSignIn = reopened.buttons["guest.signin"]
        XCTAssertTrue(reopenSignIn.waitForExistence(timeout: 10))
        reopenSignIn.tap()
        signIn("julian@example.test", in: reopened)
        reopened.buttons["Settings"].tap()
        reopened.buttons["settings.editProfile"].tap()
        let restoredPhoto = reopened.buttons["settings.changePhoto"]
        XCTAssertTrue(restoredPhoto.waitForExistence(timeout: 15))
        XCTAssertEqual(restoredPhoto.value as? String, "Profile picture set")
        sleep(2)
        attach("Profile photo after reopening", of: reopened)
    }

    func testSettingsEditProfileAndInAppInformation() throws {
        guard ProcessInfo.processInfo.environment["FILMPULSE_UI_TEST_MUTATIONS"] == "1",
              ProcessInfo.processInfo.environment["FILMPULSE_UI_TEST_ENDPOINT"] != nil,
              let url = URL(string: endpoint), url.scheme == "http",
              ["127.0.0.1", "localhost"].contains(url.host ?? ""), url.port != 3100 else {
            throw XCTSkip("Requires an isolated, disposable fixture service.")
        }

        let app = launch()
        app.buttons["tab.profile"].tap()
        XCTAssertTrue(app.buttons["guest.signin"].waitForExistence(timeout: 10))
        app.buttons["guest.signin"].tap()
        signIn("julian@example.test", in: app)
        app.buttons["Settings"].tap()
        app.buttons["settings.editProfile"].tap()
        XCTAssertTrue(app.buttons["settings.changePhoto"].waitForExistence(timeout: 10))
        let name = app.textFields["settings.name"]
        XCTAssertTrue(name.waitForExistence(timeout: 10))
        name.tap()
        name.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: "Julian Reyes".count))
        name.typeText("Julian Test")
        let username = app.textFields["settings.username"]
        username.tap()
        username.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: "julian".count))
        username.typeText("julian_test")
        let bio = app.textViews["settings.bio"]
        XCTAssertTrue(bio.waitForExistence(timeout: 10))
        if !bio.isHittable { app.swipeUp() }
        bio.tap()
        let bioText = "Movies\nMake me happy\nLine three\nLine four"
        bio.typeText(bioText)
        XCTAssertEqual(app.staticTexts["settings.bioCount"].label, "\(bioText.unicodeScalars.count) of 150 characters")
        XCTAssertTrue(app.staticTexts["Changing your username changes your public Lineup link. Previous links may stop working."].exists)
        let save = app.buttons["settings.saveProfile"]
        if !save.isHittable { app.swipeUp() }
        save.tap()
        XCTAssertTrue(app.staticTexts["Profile updated."].waitForExistence(timeout: 10))
        app.navigationBars.buttons["Settings"].tap()
        app.buttons["settings.privacy"].tap()
        XCTAssertTrue(app.staticTexts["Exploring as a guest"].waitForExistence(timeout: 10))
        app.navigationBars.buttons["Settings"].tap()
        app.buttons["settings.support"].tap()
        XCTAssertTrue(app.staticTexts["Report or block"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["Copy support email"].exists || app.buttons["Email FilmPulse Support"].exists)
        app.navigationBars.buttons["Settings"].tap()
        app.buttons["Done"].tap()
        XCTAssertTrue(app.staticTexts["Julian Test"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.staticTexts["@julian_test"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.staticTexts["profile.bio"].waitForExistence(timeout: 10))
        let more = app.buttons["profile.bioMore"]
        XCTAssertTrue(more.waitForExistence(timeout: 10))
        more.tap()
        XCTAssertEqual(more.label, "Less")
    }

    func testExistingAccountCanReviewTermsAndSignOut() throws {
        guard ProcessInfo.processInfo.environment["FILMPULSE_UI_TEST_TERMS"] == "1",
              ProcessInfo.processInfo.environment["FILMPULSE_UI_TEST_ENDPOINT"] != nil,
              let url = URL(string: endpoint), url.scheme == "http",
              ["127.0.0.1", "localhost"].contains(url.host ?? ""), url.port != 3100 else {
            throw XCTSkip("Requires an isolated terms-preview fixture.")
        }

        let app = launch()
        app.buttons["tab.profile"].tap()
        XCTAssertTrue(app.buttons["guest.signin"].waitForExistence(timeout: 10))
        app.buttons["guest.signin"].tap()
        signIn("julian@example.test", in: app)

        let checkbox = app.buttons["auth.acceptTermsCheckbox"]
        let continueButton = app.buttons["auth.continueTerms"]
        XCTAssertTrue(checkbox.waitForExistence(timeout: 10))
        XCTAssertTrue(checkbox.label.contains("at least 13"))
        XCTAssertFalse(continueButton.isEnabled)
        XCTAssertTrue(app.buttons["Delete account"].exists)
        let signOut = app.buttons["Sign out"]
        signOut.tap()
        let signedOut = XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == false"), object: signOut)
        XCTAssertEqual(XCTWaiter.wait(for: [signedOut], timeout: 15), .completed)
        app.buttons["tab.profile"].tap()
        XCTAssertTrue(app.buttons["guest.signin"].waitForExistence(timeout: 10))
        app.buttons["guest.signin"].tap()
        signIn("julian@example.test", in: app)
        XCTAssertTrue(checkbox.waitForExistence(timeout: 10))
        app.buttons["Terms of Use"].tap()
        XCTAssertTrue(app.staticTexts["FilmPulse Terms of Use"].waitForExistence(timeout: 10))
        app.navigationBars.buttons["Sign in"].tap()
        checkbox.tap()
        XCTAssertTrue(continueButton.isEnabled)
        continueButton.tap()
        XCTAssertTrue(app.staticTexts["Julian Reyes"].waitForExistence(timeout: 10))
        app.terminate()

        let reopened = launch()
        reopened.buttons["tab.profile"].tap()
        XCTAssertTrue(reopened.buttons["guest.signin"].waitForExistence(timeout: 10))
        reopened.buttons["guest.signin"].tap()
        signIn("julian@example.test", in: reopened)
        XCTAssertFalse(reopened.buttons["auth.acceptTermsCheckbox"].exists)
        XCTAssertTrue(reopened.staticTexts["Julian Reyes"].waitForExistence(timeout: 10))
    }

    func testNewProfileRequiresTermsAgreement() throws {
        guard ProcessInfo.processInfo.environment["FILMPULSE_UI_TEST_NEW_TERMS"] == "1",
              ProcessInfo.processInfo.environment["FILMPULSE_UI_TEST_ENDPOINT"] != nil,
              let url = URL(string: endpoint), url.scheme == "http",
              ["127.0.0.1", "localhost"].contains(url.host ?? ""), url.port != 3100 else {
            throw XCTSkip("Requires an isolated new-account terms fixture.")
        }
        let app = launch()
        app.buttons["tab.profile"].tap()
        XCTAssertTrue(app.buttons["guest.signin"].waitForExistence(timeout: 10))
        app.buttons["guest.signin"].tap()
        signIn("new@example.test", in: app)
        let name = app.textFields["auth.name"]
        XCTAssertTrue(name.waitForExistence(timeout: 10))
        name.tap()
        name.typeText("New Film Fan")
        let username = app.textFields["auth.handle"]
        username.tap()
        username.typeText("new_film_fan")
        let create = app.buttons["auth.createProfile"]
        XCTAssertFalse(create.isEnabled)
        XCTAssertTrue(app.staticTexts["You must be at least 13 to create an account."].exists)
        XCTAssertTrue(app.buttons["Delete account"].exists)
        let checkbox = app.buttons["auth.acceptTermsCheckbox"]
        XCTAssertTrue(checkbox.label.contains("at least 13"))
        if !checkbox.isHittable { app.swipeUp() }
        checkbox.tap()
        XCTAssertTrue(create.isEnabled)
        if !create.isHittable { app.swipeUp() }
        create.tap()
        XCTAssertTrue(app.staticTexts["New Film Fan"].waitForExistence(timeout: 10))
    }

    func testWebTermsAcceptanceIsRecognizedOnIPhone() throws {
        guard ProcessInfo.processInfo.environment["FILMPULSE_UI_TEST_WEB_ACCEPTED"] == "1",
              ProcessInfo.processInfo.environment["FILMPULSE_UI_TEST_ENDPOINT"] != nil,
              let url = URL(string: endpoint), url.scheme == "http",
              ["127.0.0.1", "localhost"].contains(url.host ?? ""), url.port != 3100 else {
            throw XCTSkip("Requires an isolated fixture with web-accepted terms.")
        }
        let app = launch()
        app.buttons["tab.profile"].tap()
        XCTAssertTrue(app.buttons["guest.signin"].waitForExistence(timeout: 10))
        app.buttons["guest.signin"].tap()
        signIn("maya@example.test", in: app)
        XCTAssertFalse(app.buttons["auth.acceptTermsCheckbox"].exists)
        XCTAssertTrue(app.staticTexts["Maya Chen"].waitForExistence(timeout: 10))
    }

    func testMissingPrivacyDocumentCannotBeAccepted() throws {
        guard ProcessInfo.processInfo.environment["FILMPULSE_UI_TEST_MISSING_PRIVACY"] == "1",
              ProcessInfo.processInfo.environment["FILMPULSE_UI_TEST_ENDPOINT"] != nil,
              let url = URL(string: endpoint), url.scheme == "http",
              ["127.0.0.1", "localhost"].contains(url.host ?? ""), url.port != 3100 else {
            throw XCTSkip("Requires an isolated missing-document fixture.")
        }
        let app = launch()
        app.buttons["tab.profile"].tap()
        XCTAssertTrue(app.buttons["guest.signin"].waitForExistence(timeout: 10))
        app.buttons["guest.signin"].tap()
        signIn("new@example.test", in: app)
        let checkbox = app.buttons["auth.acceptTermsCheckbox"]
        XCTAssertTrue(checkbox.waitForExistence(timeout: 10))
        XCTAssertFalse(checkbox.isEnabled)
        XCTAssertFalse(app.buttons["auth.createProfile"].isEnabled)
        XCTAssertTrue(app.staticTexts["The current terms and privacy policy are unavailable. Please try again."].exists)
        XCTAssertTrue(app.buttons["Delete account"].exists)
    }

    func testZLocalPrivacyAndAccountDeletion() throws {
        guard ProcessInfo.processInfo.environment["FILMPULSE_UI_TEST_MUTATIONS"] == "1",
              ProcessInfo.processInfo.environment["FILMPULSE_UI_TEST_ENDPOINT"] != nil,
              let url = URL(string: endpoint), url.scheme == "http",
              ["127.0.0.1", "localhost"].contains(url.host ?? ""), url.port != 3100 else {
            throw XCTSkip("Requires an isolated, disposable fixture service.")
        }
        let app = launch(open: "/social/lineup/maya")
        let firstFilm = element("film.666277", in: app)
        XCTAssertTrue(firstFilm.waitForExistence(timeout: 20))
        firstFilm.tap()
        let rate = app.buttons["film.rate"]
        XCTAssertTrue(rate.waitForExistence(timeout: 15))
        if !rate.isHittable { app.swipeUp() }
        rate.tap()
        app.buttons["reaction.2"].tap()
        signIn("julian@example.test", in: app)
        app.buttons["tab.profile"].tap()
        app.buttons["Settings"].tap()
        let privacy = element("Privacy", in: app)
        XCTAssertTrue(privacy.waitForExistence(timeout: 10))
        privacy.tap()
        XCTAssertTrue(app.staticTexts["Exploring as a guest"].waitForExistence(timeout: 20))
        app.navigationBars.buttons["Settings"].tap()
        let delete = app.buttons["Delete account"]
        XCTAssertTrue(delete.waitForExistence(timeout: 10))
        delete.tap()
        app.buttons["Continue"].tap()
        let email = app.textFields["Email"]
        XCTAssertTrue(email.waitForExistence(timeout: 10))
        email.tap()
        email.typeText("julian@example.test")
        app.buttons["Send code"].tap()
        let code = app.textFields["Code"]
        XCTAssertTrue(code.waitForExistence(timeout: 10))
        code.tap()
        code.typeText("112233")
        app.buttons.matching(identifier: "Delete account").firstMatch.tap()
        let done = app.buttons["Done"]
        XCTAssertTrue(done.waitForExistence(timeout: 15))
        let settingsReady = XCTNSPredicateExpectation(predicate: NSPredicate(format: "hittable == true"), object: done)
        XCTAssertEqual(XCTWaiter.wait(for: [settingsReady], timeout: 15), .completed)
        done.tap()
        app.buttons["tab.profile"].tap()
        XCTAssertTrue(app.buttons["guest.signin"].waitForExistence(timeout: 15))
    }

    private func launch(open path: String? = nil) -> XCUIApplication {
        let app = XCUIApplication()
        app.launchEnvironment["FILMPULSE_API_URL"] = endpoint
        app.launchArguments = ["-filmPulseUITest"]
        if let path { app.launchArguments += ["-filmPulseOpen", endpoint + path] }
        app.launch()
        return app
    }

    private func settingsBrightness(_ app: XCUIApplication) -> Double {
        guard let image = UIImage(data: app.screenshot().pngRepresentation)?.cgImage else { return 0 }
        let region = CGRect(x: image.width / 20, y: image.height / 4, width: image.width * 9 / 10, height: image.height / 2)
        guard let crop = image.cropping(to: region) else { return 0 }
        var pixel = [UInt8](repeating: 0, count: 4)
        guard let context = CGContext(data: &pixel, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4,
                                      space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return 0 }
        context.interpolationQuality = .high
        context.draw(crop, in: CGRect(x: 0, y: 0, width: 1, height: 1))
        return (Double(pixel[0]) + Double(pixel[1]) + Double(pixel[2])) / 3
    }

    private func signIn(_ address: String, in app: XCUIApplication) {
        let emailOption = app.buttons["auth.emailOption"]
        XCTAssertTrue(emailOption.waitForExistence(timeout: 12))
        emailOption.tap()
        let email = app.textFields["auth.email"]
        XCTAssertTrue(email.waitForExistence(timeout: 8))
        email.tap()
        if let existing = email.value as? String, existing != "Email", !existing.isEmpty {
            email.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: existing.count))
        }
        email.typeText(address)
        app.buttons["auth.sendCode"].tap()
        let code = app.textFields["auth.code"]
        XCTAssertTrue(code.waitForExistence(timeout: 10))
        code.tap()
        code.typeText("112233")
        let submit = app.buttons["auth.verify"]
        submit.tap()
        let dismissed = XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == false"), object: submit)
        XCTAssertEqual(XCTWaiter.wait(for: [dismissed], timeout: 12), .completed)
    }

    private func element(_ identifier: String, in app: XCUIApplication) -> XCUIElement {
        app.descendants(matching: .any).matching(identifier: identifier).firstMatch
    }

    private func attach(_ name: String, of app: XCUIApplication) {
        let screenshot = XCTAttachment(screenshot: app.screenshot())
        screenshot.name = name
        screenshot.lifetime = .keepAlways
        add(screenshot)
    }
}
