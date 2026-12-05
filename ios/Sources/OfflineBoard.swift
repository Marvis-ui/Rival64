import SwiftUI
import JavaScriptCore

private struct Position: Decodable {
    struct Cell: Decodable { let square, piece: String; let active, target: Bool }
    let status: String
    let promotion: Bool
    let cells: [Cell]
}
private final class LocalRules: ObservableObject {
    private let js = JSContext()
    @Published var state: Position?
    init() {
        for name in ["chess","board"] {
            guard let path = Bundle.main.url(forResource:name,withExtension:"js"),
                  let code = try? String(contentsOf:path,encoding:.utf8) else { return }
            js?.evaluateScript(code)
        }
        play("new")
    }
    func play(_ action: Any) {
        guard let fn = js?.objectForKeyedSubscript("nativeMove"),
              let text = fn.call(withArguments:[action])?.toString() else { return }
        state = try? JSONDecoder().decode(Position.self,from:Data(text.utf8))
    }
}
struct OfflineBoard: View {
    @StateObject private var rules = LocalRules()
    var body: some View {
        ScrollView {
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
                    Button("Undo") { rules.play("undo") }
                    Button("Flip") { rules.play("flip") }
                    Button("New game") { rules.play("new") }
                }.padding()
            } else { Text("Offline rules could not load.") }
        }.padding()
    }
}