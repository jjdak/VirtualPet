import SwiftUI

@main
struct VirtualPetApp: App {
    @StateObject private var companion = CompanionStore()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(companion)
        }
#if os(macOS)
        .defaultSize(width: 560, height: 720)
        .windowResizability(.contentMinSize)
#endif
    }
}
