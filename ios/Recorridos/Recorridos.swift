// Recorre el juego en un iPhone simulado como lo haría una persona: toques, deslizamientos y pellizco.
import XCTest

final class Recorridos: XCTestCase {
    let app = XCUIApplication()
    static var lineas: [String] = []
    static var n = 0
    var dir: String { ProcessInfo.processInfo.environment["CAPTURAS"] ?? "/tmp/capturas" }

    override func setUp() {
        continueAfterFailure = true
        XCUIDevice.shared.orientation = .landscapeLeft
    }

    // MARK: ayudas
    func anotar(_ t: String) {
        print(t)
        Self.lineas.append(t)
        try? (Self.lineas.joined(separator: "\n") + "\n").write(toFile: dir + "/ios.txt", atomically: true, encoding: .utf8)
    }
    @discardableResult func ver(_ ok: Bool, _ que: String) -> Bool {
        anotar((ok ? "  bien " : "  MAL  ") + que)
        XCTAssertTrue(ok, que)
        return ok
    }
    func foto(_ nombre: String) {
        Self.n += 1
        try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: String(format: "%@/%02d-%@.png", dir, Self.n, nombre)))
    }
    func boton(_ t: String) -> XCUIElement {
        let exacto = app.webViews.buttons.matching(NSPredicate(format: "label == %@", t)).firstMatch
        if exacto.exists { return exacto }
        // Los botones que quedan marcados (facción, dificultad) aparecen como interruptores.
        let tipos = [XCUIElement.ElementType.button, .switch, .toggle, .checkBox].map { NSNumber(value: $0.rawValue) }
        let marcable = app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@ AND elementType IN %@", t, tipos)).firstMatch
        if marcable.exists { return marcable }
        return app.webViews.buttons.matching(NSPredicate(format: "label CONTAINS %@", t)).firstMatch
    }
    @discardableResult func tocar(_ t: String, obligatorio: Bool = true, espera: Double = 8) -> Bool {
        var b = boton(t)
        if !b.waitForExistence(timeout: espera) { b = boton(t) }
        guard b.exists else {
            if obligatorio { ver(false, "no apareció el botón «\(t)»") }
            return false
        }
        if b.isHittable { b.tap() } else { b.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap() }
        Thread.sleep(forTimeInterval: 0.6)
        return true
    }
    /// El juego tapa el mapa hasta tener subidos los dibujos: recién ahí corre y recibe toques.
    func cargada() {
        let t = app.staticTexts["Preparando el Valle…"]
        for _ in 0..<150 where t.exists { Thread.sleep(forTimeInterval: 1) }
    }
    func hay(_ texto: String, _ espera: Double = 8) -> Bool {
        app.webViews.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", texto)).firstMatch.waitForExistence(timeout: espera)
    }
    func punto(_ x: Double, _ y: Double) -> XCUICoordinate { app.coordinate(withNormalizedOffset: CGVector(dx: x, dy: y)) }
    func abrir() {
        app.launch()
        _ = app.webViews.firstMatch.waitForExistence(timeout: 60)
        // En un simulador muy lento el menú puede tardar más de un minuto en poder tocarse.
        if !app.webViews.buttons["Jugar"].waitForExistence(timeout: 180) { anotar("  ojo: el menú no apareció en tres minutos") }
    }
    func recuadro() {
        punto(0.22, 0.34).press(forDuration: 1.0, thenDragTo: punto(0.8, 0.74))
        Thread.sleep(forTimeInterval: 0.8)
    }
    func construir(_ nombre: String) {
        if !boton("Construir").exists { tocar("Trabajador inactivo") }
        tocar("Construir")
        for _ in 0..<3 where !boton(nombre).exists { tocar("Más", obligatorio: false, espera: 1) }
        tocar(nombre)
    }

    // MARK: recorridos
    func test1Tutorial() {
        anotar("R1 instalar y abrir")
        let t0 = Date()
        abrir()
        ver(boton("Jugar").waitForExistence(timeout: 300), String(format: "el menú aparece (%.1f s en el simulador)", Date().timeIntervalSince(t0)))
        foto("menu")
        // En un simulador muy lento la primera carga puede cortarse: se anota y se vuelve a abrir.
        if !boton("Tutorial").waitForExistence(timeout: 60) { anotar("  ojo: el menú dejó de responder tras abrir; se reabre"); abrir(); _ = boton("Tutorial").waitForExistence(timeout: 200) }
        anotar("R2 tutorial")
        tocar("Tutorial")
        cargada()
        ver(hay("1/9", 20), "arranca en el paso 1 de 9")
        foto("tutorial-1")
        app.webViews.firstMatch.pinch(withScale: 1.8, velocity: 1.5)
        Thread.sleep(forTimeInterval: 1)
        foto("pellizco")
        punto(0.7, 0.55).press(forDuration: 0.05, thenDragTo: punto(0.25, 0.55))
        ver(hay("2/9"), "arrastrar mueve la cámara y completa el paso 1")
        foto("tutorial-2")
        recuadro()
        if !ver(hay("3/9"), "mantener y arrastrar elige trabajadores") { tocar("Trabajador inactivo") }
        foto("tutorial-3")
        tocar("Saltar")
        recuadro()
        construir("Vivienda")
        foto("vivienda-fantasma")
        tocar("Construir")
        ver(hay("5/9", 180), "la Vivienda se termina")
        foto("tutorial-5")
        construir("Cuartel")
        tocar("Construir")
        ver(hay("6/9", 240), "el Cuartel se termina")
        foto("tutorial-6")
        for (x, y) in [(0.5, 0.42), (0.5, 0.36), (0.54, 0.45), (0.46, 0.45), (0.5, 0.5), (0.58, 0.4), (0.42, 0.4)] {
            if boton("Lancero").exists { break }
            punto(x, y).tap()
            Thread.sleep(forTimeInterval: 0.8)
        }
        ver(boton("Lancero").exists, "tocar el Cuartel muestra sus botones")
        tocar("Lancero")
        tocar("Lancero")
        foto("cuartel")
        ver(hay("7/9", 150), "se entrenan dos Lanceros")
        Thread.sleep(forTimeInterval: 8)
        ver(hay("7/9", 1), "el paso del jinete espera: no se cumple solo")
        foto("tutorial-7")
        tocar("Todo el ejército")
        // El rival está dos casillas al este de donde queda la cámara. El zoom puede ser el inicial o el del pellizco.
        let f = app.frame, base = max(40.0, min(66.0, f.height / 9.8))
        intentos: for tw in [base, base * 1.8] {
            for (dx, dy) in [(1.0, 0.3), (1.0, 0.55), (1.0, 0.05), (1.0, 0.75), (0.8, 0.4), (1.2, 0.4)] {
                // Un toque que no le da al rival mueve al ejército o lo suelta: se vuelve a elegir en cada intento.
                tocar("Todo el ejército", obligatorio: false)
                punto(0.5 + dx * tw / f.width, 0.5 + dy * tw / f.height).tap()
                if hay("8/9", 4) { break intentos }
            }
        }
        ver(hay("8/9", 60), "atacar al Jinete rival")
        foto("tutorial-8")
        tocar("Trabajador inactivo", obligatorio: false)
        construir("Muralla")
        punto(0.55, 0.72).press(forDuration: 0.1, thenDragTo: punto(0.78, 0.58))
        // El tutorial pide tres tramos: si el trazo cruzó edificios quedan menos, y se sigue arrastrando como haría cualquiera.
        for (x1, y1, x2, y2) in [(0.30, 0.45, 0.44, 0.62), (0.66, 0.40, 0.54, 0.52), (0.62, 0.76, 0.46, 0.66)] {
            if hay("9/9", 6) { break }
            punto(x1, y1).press(forDuration: 0.1, thenDragTo: punto(x2, y2))
        }
        ver(hay("9/9", 20), "la muralla se traza con el dedo")
        foto("tutorial-9")
        tocar("Listo", obligatorio: false)
        tocar("Terminar")
        ver(boton("Jugar").waitForExistence(timeout: 10), "al terminar vuelve al menú")
    }

    func test2Partida() {
        abrir()
        anotar("R3 a R5: facciones, armar partida y jugar")
        tocar("Historia y facciones", espera: 60)
        foto("facciones")
        ver(hay("Comunista"), "la ficha de facciones dice quién es quién")
        tocar("Volver")
        tocar("Jugar")
        foto("armar")
        tocar("Conciencia de Clase")
        foto("armar-conciencia")
        tocar("Fácil", obligatorio: false)
        tocar("Empezar")
        cargada()
        Thread.sleep(forTimeInterval: 2)
        foto("presentacion")
        tocar("Ir a la Sede")
        tocar("Trabajador")
        foto("sede")
        anotar("R9 interrupciones")
        // Un simulador trabado puede perder el botón de inicio: se mira si la app salió de verdad.
        for n in 1...3 {
            XCUIDevice.shared.press(.home)
            Thread.sleep(forTimeInterval: 4)
            if app.state != .runningForeground { break }
            anotar("  ojo: el simulador ignoró el botón de inicio (intento \(n))")
        }
        app.activate()
        ver(hay("Pausa"), "salir a otra app y volver deja la partida en pausa")
        foto("vuelta")
        tocar("Seguir")
        Thread.sleep(forTimeInterval: 1)
        tocar("Pausa")
        if !boton("Guardar y salir").waitForExistence(timeout: 15) { anotar("  ojo: se perdió el toque en «Pausa»; se repite"); tocar("Pausa") }
        tocar("Guardar y salir")
        app.terminate()
        abrir()
        ver(boton("Continuar partida").waitForExistence(timeout: 60), "después de cerrar la app aparece «Continuar partida»")
        tocar("Continuar partida")
        cargada()
        Thread.sleep(forTimeInterval: 1.5)
        foto("continuada")
        anotar("R7 perder")
        // Con la máquina muy lenta, el rival puede ganar antes de que la prueba llegue a rendirse.
        if hay("Perdiste") { anotar("  ojo: el rival ganó antes de rendirse") } else {
            tocar("Pausa")
            tocar("Rendirme")
            tocar("Sí, me rindo")
        }
        ver(hay("Perdiste"), "pantalla final")
        foto("perdiste")
        tocar("Menú")
    }

    func test3Espectador() {
        abrir()
        anotar("R8 espectador")
        tocar("Observar", espera: 60)
        foto("observar")
        tocar("Mirar la partida")
        cargada()
        Thread.sleep(forTimeInterval: 3)
        for _ in 0..<3 { tocar("Más rápido") }
        Thread.sleep(forTimeInterval: 30)
        foto("espectador")
        ver(!boton("Construir").exists, "el espectador no tiene botones de órdenes")
        tocar("Estadísticas")
        foto("estadisticas")
        ver(app.state == .runningForeground, "la app sigue abierta")
    }

    func test4FaccionesNuevas() {
        abrir()
        anotar("R10 La Planificación y La Propiedad Privada")
        tocar("Jugar", espera: 60)
        tocar("La Planificación")
        tocar("Empezar")
        cargada()
        Thread.sleep(forTimeInterval: 7)
        tocar("Elegir una meta")
        foto("metas")
        tocar("Obra 5")
        Thread.sleep(forTimeInterval: 1)
        foto("meta-en-curso")
        ver(boton("Obra 0/5").waitForExistence(timeout: 8), "la meta y lo que falta quedan a la vista")
        tocar("Pausa")
        tocar("Rendirme")
        tocar("Sí, me rindo")
        tocar("Menú")
        tocar("Jugar")
        tocar("La Propiedad Privada")
        tocar("Empezar")
        cargada()
        Thread.sleep(forTimeInterval: 7)
        tocar("Ir a la Sede")
        foto("terreno")
        ver(app.state == .runningForeground, "la app sigue abierta")
    }

    func test5DestruccionYHegemonia() {
        abrir()
        anotar("R11 La Destrucción Creativa y La Hegemonía")
        tocar("Jugar", espera: 60)
        tocar("La Destrucción Creativa")
        foto("ocho-facciones")
        tocar("Empezar")
        cargada()
        Thread.sleep(forTimeInterval: 8)
        foto("destruccion")
        tocar("Pausa")
        ver(boton("Apagar el sonido").waitForExistence(timeout: 8), "el botón de sonido está en la pausa")
        tocar("Apagar el sonido")
        ver(boton("Prender el sonido").waitForExistence(timeout: 8), "apaga el sonido")
        tocar("Prender el sonido")
        tocar("Rendirme")
        tocar("Sí, me rindo")
        tocar("Menú")
        tocar("Jugar")
        tocar("La Hegemonía")
        tocar("Empezar")
        cargada()
        Thread.sleep(forTimeInterval: 8)
        foto("hegemonia")
        ver(app.state == .runningForeground, "la app sigue abierta")
    }

    func test6Campana() {
        abrir()
        anotar("R14 campaña")
        tocar("Campaña", espera: 60)
        // El título va dentro de un botón: ahí no figura como texto suelto.
        let campanas = ["La hora del Mercado", "La hora de la Comuna"].map { app.webViews.buttons.matching(NSPredicate(format: "label CONTAINS %@", $0)).firstMatch }
        ver(campanas.allSatisfy { $0.waitForExistence(timeout: 20) }, "se abren las dos campañas")
        foto("campana")
        tocar("Jugar")
        // La primera vez van el prólogo de la campaña y la apertura del capítulo.
        ver(boton("Saltar").waitForExistence(timeout: 60), "se ve el prólogo")
        foto("prologo")
        tocar("Saltar")
        Thread.sleep(forTimeInterval: 4)
        // El cartel se ve en mayúsculas, y así lo lee el simulador.
        ver(hay("AÑO 1", 12) || hay("Año 1", 1), "después, la apertura del capítulo")
        foto("apertura")
        // La escena dura medio minuto: en un simulador lento puede terminar sola antes del toque.
        if boton("Saltar").exists { tocar("Saltar") }
        ver(hay("¿Cuándo algo pasa a ser tuyo?", 20), "se presenta el capítulo")
        foto("campana-intro")
        tocar("Empezar")
        cargada()
        Thread.sleep(forTimeInterval: 5)
        ver(boton("levantá dos Depósitos").waitForExistence(timeout: 20), "la misión queda a la vista")
        foto("campana-mision")
        tocar("Pausa")
        tocar("Guardar y salir")
        tocar("Campaña")
        ver(boton("Seguir (").waitForExistence(timeout: 10), "el capítulo se puede retomar")
        tocar("Cuaderno")
        ver(hay("En la teoría"), "se abre el cuaderno")
        foto("cuaderno")
    }
}
