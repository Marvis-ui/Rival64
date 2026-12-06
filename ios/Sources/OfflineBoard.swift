import SwiftUI
import JavaScriptCore

private struct Submission: Codable { let from,to,promotion:String; let ply:Int }
private struct Position: Decodable {
    let submit: Submission?
    let history: [String]
    struct Cell: Decodable { let square, piece: String; let active, target: Bool }
    let status: String
    let promotion: Bool
    let cells: [Cell]
}
private final class LocalRules: ObservableObject {
    private let js = JSContext()
    @Published var state: Position?
    @Published var room = UserDefaults.standard.string(forKey:"room") ?? ""
    @Published var message = ""
    private var token = UserDefaults.standard.string(forKey:"seat") ?? ""
    private var posting = false
    private var revision = 0
    @MainActor func request(_ path:String, body:Data? = nil) async {
        if posting { return }
        revision += 1
        let stamp = revision
        posting = body != nil
        defer { if stamp == revision { posting = false } }
        var req = URLRequest(url:URL(string:"https://rival64.vercel.app/api/rooms"+path)!,cachePolicy:.reloadIgnoringLocalCacheData,timeoutInterval:10)
        req.httpShouldHandleCookies = false
        if !token.isEmpty { req.setValue("Bearer "+token,forHTTPHeaderField:"Authorization") }
        if let body { req.httpMethod="POST"; req.httpBody=body; req.setValue("application/json",forHTTPHeaderField:"Content-Type") }
        do {
            let (data,_) = try await URLSession.shared.data(for:req)
            guard stamp == revision, let r = try JSONSerialization.jsonObject(with:data) as? [String:Any] else { return }
            guard let id=r["id"] as? String, UUID(uuidString:id) != nil, r["color"] is String else { message=r["error"] as? String ?? "Seat unavailable"; return }
            if room != id { room=id }
            token=r["key"] as? String ?? token
            UserDefaults.standard.set(room,forKey:"room")
            UserDefaults.standard.set(token,forKey:"seat")
            message=""
            play(["room":r])
        } catch { if stamp == revision { message="Connection interrupted. Retry when online." } }
    }
    func disconnect(){
        revision += 1; posting=false; room="";token="";message=""
        UserDefaults.standard.removeObject(forKey:"room");UserDefaults.standard.removeObject(forKey:"seat")
        play(["restore":UserDefaults.standard.stringArray(forKey:"offlineMoves") ?? []])
    }
    init() {
        for name in ["chess","board"] {
            guard let path = Bundle.main.url(forResource:name,withExtension:"js"),
                  let code = try? String(contentsOf:path,encoding:.utf8) else { return }
            js?.evaluateScript(code)
        }
        play(["restore":UserDefaults.standard.stringArray(forKey:"offlineMoves") ?? []])
    }
    func play(_ action: Any) {
        guard let fn = js?.objectForKeyedSubscript("nativeMove"),
              let text = fn.call(withArguments:[action])?.toString() else { return }
        state = try? JSONDecoder().decode(Position.self,from:Data(text.utf8))
        if room.isEmpty { UserDefaults.standard.set(state?.history,forKey:"offlineMoves") }
        if let move=state?.submit, let data=try? JSONEncoder().encode(move) {
            Task { await self.request("/"+self.room+"/move",body:data) }
        }
    }
}
struct OfflineBoard: View {
    @State private var invite=""
    @State private var confirmLeave=false
    @StateObject private var rules = LocalRules()
    var body: some View {
        ScrollView {
            Text(rules.message)
            if rules.room.isEmpty {
                DisclosureGroup("Play a friend online"){
                    Button("Create 5-minute game"){Task { await rules.request("",body:Data("{\"minutes\":5,\"increment\":0}".utf8)) }}
                    TextField("Invite code or link",text:$invite)
                    Button("Join game"){
                        let id=invite.components(separatedBy:"game=").last?.trimmingCharacters(in:.whitespacesAndNewlines) ?? ""
                        guard UUID(uuidString:id) != nil else { rules.message="Invalid code";return }
                        Task { await rules.request("/"+id.lowercased()+"/join",body:Data("{}".utf8)) }
                    }
                }
            } else {
                ShareLink(item:URL(string:"https://rival64.vercel.app/?game="+rules.room)!)
                Button("Leave online board"){confirmLeave=true}
                    .confirmationDialog("Forget this seat? The game clock may continue.",isPresented:$confirmLeave){
                        Button("Forget seat",role:.destructive){rules.disconnect()}
                    }
            }
            if let state = rules.state {
                Text(state.status).font(.title2).padding()
                LazyVGrid(columns:Array(repeating:GridItem(.flexible(),spacing:0),count:8),spacing:0) {
                    ForEach(state.cells.indices,id:\.self) { i in
                        let cell = state.cells[i]
                        Button { rules.play(i) } label: {
                            Text(cell.piece.isEmpty && cell.target ? "•" : cell.piece)
                                .font(.system(size:36)).minimumScaleFactor(0.5)
                                .frame(maxWidth:.infinity,maxHeight:.infinity).aspectRatio(1,contentMode:.fit)
                                .foregroundColor(.black)
                                .background(cell.active ? Color.orange : cell.target ? Color.mint : (i/8+i%8)%2 == 0 ? Color.white : Color(red:0.51,green:0.67,blue:0.74))
                        }.accessibilityLabel(cell.square+" "+cell.piece)
                    }
                }
                if state.promotion {
                    HStack { ForEach(["q","r","b","n"],id:\.self) { p in Button(p.uppercased()) { rules.play(p) } }; Button("Cancel") { rules.play("cancel") } }
                }
                HStack {
                    if rules.room.isEmpty { Button("Undo") { rules.play("undo") } }
                    Button("Flip") { rules.play("flip") }
                    if rules.room.isEmpty { Button("New game") { rules.play("new") } }
                }.padding()
            } else { Text("Offline rules could not load.") }
        }.padding().task(id:rules.room){
            while !Task.isCancelled && !rules.room.isEmpty {
                await rules.request("/"+rules.room)
                try? await Task.sleep(nanoseconds:650_000_000)
            }
        }
    }
}