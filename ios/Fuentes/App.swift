import AVFoundation
import SwiftUI
import UniformTypeIdentifiers
import WebKit

@main
struct JuegoApp: App {
    @Environment(\.scenePhase) private var fase

    var body: some Scene {
        WindowGroup {
            Pantalla()
                .ignoresSafeArea()
                .statusBarHidden()
                .persistentSystemOverlays(.hidden)
                // Un toque cerca del borde es del juego; el gesto del sistema pide un segundo intento.
                .defersSystemGestures(on: .all)
                .background(Color.black)
        }
        .onChange(of: fase) { nueva in
            // Al pasar a segundo plano, el juego guarda, pausa y se silencia.
            if nueva != .active { Pantalla.web?.evaluateJavaScript("window.juegoFondo && window.juegoFondo()") }
        }
    }
}

struct Pantalla: UIViewRepresentable {
    static weak var web: WKWebView?

    func makeCoordinator() -> Puente { Puente() }

    func makeUIView(context: Context) -> WKWebView {
        // Que suene aunque el interruptor lateral esté en silencio, sin cortar la música que ya esté puesta.
        try? AVAudioSession.sharedInstance().setCategory(.playback, options: [.mixWithOthers])
        try? AVAudioSession.sharedInstance().setActive(true)
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(ArchivosLocales(), forURLScheme: "juego")
        config.userContentController.add(context.coordinator, name: "pantalla")
        config.mediaTypesRequiringUserActionForPlayback = []
        let web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = context.coordinator
        web.isOpaque = false
        web.backgroundColor = .black
        web.scrollView.isScrollEnabled = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        // La prueba automática abre una pantalla puntual con el argumento "-vista observar".
        let vista = (UserDefaults.standard.string(forKey: "vista") ?? "").filter { $0.isLetter && $0.isASCII }
        web.load(URLRequest(url: URL(string: "juego://app/index.html" + (vista.isEmpty ? "" : "#" + vista))!))
        Pantalla.web = web
        return web
    }

    func updateUIView(_ web: WKWebView, context: Context) {}
}

/// Mantiene la pantalla encendida durante la partida.
final class Puente: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
    /// Si a iOS le falta memoria puede cerrar el motor web y dejar la pantalla vacía: se vuelve a abrir el juego.
    func webViewWebContentProcessDidTerminate(_ web: WKWebView) {
        web.load(URLRequest(url: URL(string: "juego://app/index.html")!))
    }

    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        UIApplication.shared.isIdleTimerDisabled = (m.body as? Bool) ?? false
    }
}

/// Entrega los archivos incluidos en la app. No hay ningún pedido de red.
final class ArchivosLocales: NSObject, WKURLSchemeHandler {
    func webView(_ web: WKWebView, start tarea: WKURLSchemeTask) {
        guard let url = tarea.request.url,
              let base = Bundle.main.resourceURL?.appendingPathComponent("www").standardizedFileURL else { return }
        let archivo = base.appendingPathComponent(url.path).standardizedFileURL
        guard archivo.path.hasPrefix(base.path), let datos = try? Data(contentsOf: archivo) else {
            tarea.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        let tipo = UTType(filenameExtension: archivo.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
        tarea.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: [
            "Content-Type": tipo, "Content-Length": String(datos.count),
        ])!)
        tarea.didReceive(datos)
        tarea.didFinish()
    }

    func webView(_ web: WKWebView, stop tarea: WKURLSchemeTask) {}
}
