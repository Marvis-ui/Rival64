import SwiftUI
import SafariServices

struct Browser: UIViewControllerRepresentable {
    let url: URL
    func makeUIViewController(context: Context) -> SFSafariViewController { SFSafariViewController(url: url) }
    func updateUIViewController(_ controller: SFSafariViewController, context: Context) {}
}

@main struct Rival64: App {
    var body: some Scene { WindowGroup { Home().preferredColorScheme(.dark).tint(.orange) } }
}
struct Home: View {
    @State private var route = ""
    @State private var showing = false
    var body: some View {
        TabView {
            NavigationStack {
                List {
                    ForEach(["Play","Puzzles","Learn","Game review","Clubs","Account"], id: \.self) { label in
                        Button(label) {
                            route = ["Puzzles":"?tab=puzzles","Learn":"?tab=learn","Game review":"?tab=review","Clubs":"?tab=clubs","Account":"?tab=profile"][label] ?? ""
                            showing = true
                        }
                    }
                }.navigationTitle("Rival64")
            }.tabItem { Label("Chess", systemImage:"house") }
            OfflineBoard().tabItem { Label("Pass and play",systemImage:"square.grid.3x3") }
            MatchClock().tabItem { Label("Offline clock",systemImage:"timer") }
        }.sheet(isPresented:$showing) { Browser(url:URL(string:"https://rival64.vercel.app/"+route)!) }
    }
}
struct MatchClock: View {
    @State private var minutes = 5
    @State private var left = [300.0,300.0]
    @State private var active = 0
    @State private var since: Date?
    func remaining(_ i:Int,_ now:Date) -> Double {
        max(0,left[i] - (active == i ? max(0,now.timeIntervalSince(since ?? now)) : 0))
    }
    func face(_ i:Int,_ now:Date) -> some View {
        let seconds = Int(ceil(remaining(i,now)))
        return Button {
            let time = Date()
            left[i] = remaining(i,time)
            if left[i] > 0 { active = 1-i; since = time } else { since = nil }
        } label: {
            Text(String(format:"%d:%02d",seconds/60,seconds%60)).font(.system(size:62,weight:.bold)).monospacedDigit()
                .frame(maxWidth:.infinity,maxHeight:.infinity).background(active == i ? Color.orange : Color.gray).foregroundColor(.black).cornerRadius(18)
        }.disabled(active != i || since == nil || seconds == 0).rotationEffect(.degrees(i == 1 ? 180 : 0))
    }
    var body: some View {
        TimelineView(.periodic(from:.now,by:0.2)) { tick in
            VStack {
                face(1,tick.date)
                HStack {
                    Picker("Minutes",selection:$minutes) {
                        ForEach([1,3,5,10,15],id:\.self) { Text("\($0) min") }
                    }.disabled(since != nil).onChange(of:minutes) { _ in reset() }
                    Button(since == nil ? "Start" : "Pause") {
                        if since == nil { since = Date() }
                        else { left[active] = remaining(active,Date()); since = nil }
                    }.disabled(remaining(active,tick.date)<=0)
                    Button("Reset") { reset() }
                }
                face(0,tick.date)
            }.padding()
        }
    }
    func reset() { since = nil; active = 0; left = Array(repeating:Double(minutes*60),count:2) }
}
