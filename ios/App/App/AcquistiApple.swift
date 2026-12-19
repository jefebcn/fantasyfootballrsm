import Foundation
import Capacitor
import StoreKit

/**
 * Acquisti in-app con StoreKit 2 (Alex, 18/12, versione 1.3): le casse di Titan Deck.
 *
 * Il gioco è una pagina del sito (fantatitano.site/gioco) aperta in questo guscio: lì il ponte
 * negozio-apple.js (repository del gioco) chiama questo plugin. Su iPhone e iPad si compra solo con
 * l'App Store: niente Google Play e nessun link a pagamenti fuori (regola 3.1.1).
 *
 * Prodotti consumabili, stessi ID di Google Play: tretorri.cassa.piccola / media / grande.
 * Il flusso: compra → il gioco manda l'ID della transazione al server, che lo controlla con l'App Store
 * Server API e consegna le buste → il gioco chiama finisci, che fa finish() sulla transazione (per i
 * consumabili è così che la stessa cassa si può ricomprare). Le transazioni non chiuse (rete caduta,
 * acquisti approvati più tardi) le dà sospesi, e quelle che arrivano mentre l'app è aperta le avvisa
 * l'evento «transazione». Niente «Ripristina acquisti»: i consumabili non si ripristinano.
 *
 * Metodi (jsName «AcquistiApple»):
 *  - prodotti({ ids }) → { prezzi: { id: displayPrice }, paese, valuta, dettagli, negozioId, lingua }
 *    (dettagli: per prodotto displayPrice grezzo, valuta, prezzo e lingua del formato, per il controllo del proprietario)
 *  - compra({ prodotto }) → { stato: "fatto", prodotto, transazione } | { stato: "attesa" } | { stato: "annullato" };
 *    un acquisto fallito o non verificato arriva come errore
 *  - finisci({ transazione }) → { finita }
 *  - sospesi() → { acquisti: [{ prodotto, transazione }] }
 * Eventi: «transazione» (un acquisto arrivato da solo) e «negozio» (è cambiato il negozio dell'App Store: i prezzi
 * vanno richiesti, il gioco lo fa da sé).
 */
@objc(AcquistiApplePlugin)
public class AcquistiApplePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AcquistiApplePlugin"
    public let jsName = "AcquistiApple"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "prodotti", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "compra", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "finisci", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "sospesi", returnType: CAPPluginReturnPromise)
    ]

    /// I prodotti già chiesti all'App Store, per non richiederli a ogni acquisto (solo dal thread principale).
    @MainActor private var caricati: [String: Product] = [:]
    /// L'ascolto delle transazioni che arrivano da sole (approvate più tardi, comprate su un altro dispositivo).
    private var ascolto: Task<Void, Never>?
    /// L'ascolto del negozio dell'App Store (paese dell'account): se cambia, i prezzi vanno richiesti di nuovo.
    private var ascoltoNegozio: Task<Void, Never>?

    override public func load() {
        // Apple chiede di ascoltare Transaction.updates appena parte l'app, se no gli acquisti in attesa si perdono
        ascolto = Task.detached { [weak self] in
            for await esito in Transaction.updates {
                guard case .verified(let t) = esito, t.productType == .consumable, t.revocationDate == nil else { continue }
                self?.notifyListeners("transazione", data: AcquistiApplePlugin.dati(t))
            }
        }
        /* Alex, 19/12: in TestFlight il tasto diceva $1.99 e la finestra di Apple 2,39 €. I prodotti tenuti in memoria
           erano di un altro negozio: quando il negozio cambia si buttano e il gioco richiede i prezzi. */
        ascoltoNegozio = Task.detached { [weak self] in
            for await negozio in Storefront.updates {
                await MainActor.run { self?.caricati.removeAll() }
                self?.notifyListeners("negozio", data: ["paese": negozio.countryCode])
            }
        }
    }

    deinit { ascolto?.cancel(); ascoltoNegozio?.cancel() }

    static func dati(_ t: Transaction) -> [String: Any] {
        ["prodotto": t.productID, "transazione": String(t.id)]
    }

    @MainActor private func prodotto(_ id: String) async throws -> Product? {
        if let p = caricati[id] { return p }
        let p = try await Product.products(for: [id]).first
        if let p = p { caricati[id] = p }
        return p
    }

    /// { ids: [String] } → { prezzi: { id: displayPrice }, paese, valuta } nella valuta e con le tasse di chi compra;
    /// paese è il negozio dell'App Store (per esempio ITA), valuta quella dei prezzi (per esempio EUR)
    @objc func prodotti(_ call: CAPPluginCall) {
        let ids = call.getArray("ids", String.self) ?? []
        Task { @MainActor in
            do {
                var prezzi: [String: Any] = [:]
                var dettagli: [String: Any] = [:]
                var valuta = ""
                for p in try await Product.products(for: ids) {
                    self.caricati[p.id] = p
                    // displayPrice così come lo dà StoreKit: niente price riformattato, niente valuta o lingua nostre
                    prezzi[p.id] = p.displayPrice
                    valuta = p.priceFormatStyle.currencyCode
                    /* Alex, 19/12: il tasto diceva $1.99 e la finestra di Apple 2,39 €. Per capire dove si perde l'euro,
                       per ogni prodotto quello che dice StoreKit: displayPrice grezzo, valuta, prezzo numerico e lingua
                       del formato. Il gioco lo mostra solo al proprietario. */
                    dettagli[p.id] = [
                        "displayPrice": p.displayPrice,
                        "valuta": p.priceFormatStyle.currencyCode,
                        "prezzo": "\(p.price)",
                        "locale": p.priceFormatStyle.locale.identifier
                    ]
                }
                let negozio = await Storefront.current
                call.resolve([
                    "prezzi": prezzi, "paese": negozio?.countryCode ?? "", "valuta": valuta,
                    "dettagli": dettagli, "negozioId": negozio?.id ?? "", "lingua": Locale.current.identifier
                ])
            } catch {
                call.reject("L'App Store non ha dato i prezzi: \(error.localizedDescription)", "PRODOTTI")
            }
        }
    }

    /// { prodotto } → { stato, prodotto, transazione }
    @objc func compra(_ call: CAPPluginCall) {
        guard let id = call.getString("prodotto"), !id.isEmpty else {
            call.reject("Cassa mancante.", "PRODOTTO")
            return
        }
        Task { @MainActor in
            do {
                guard let p = try await self.prodotto(id) else {
                    call.reject("Questa cassa non è disponibile sull'App Store in questo momento.", "NON_DISPONIBILE")
                    return
                }
                switch try await p.purchase() {
                case .success(let verifica):
                    switch verifica {
                    case .verified(let t):
                        call.resolve(["stato": "fatto", "prodotto": t.productID, "transazione": String(t.id)])
                    case .unverified(_, let errore):
                        call.reject("L'App Store non ha confermato l'acquisto: \(errore.localizedDescription)", "NON_VERIFICATO")
                    }
                case .pending:
                    // «Chiedi di acquistare» o un pagamento da confermare: arriva più tardi da Transaction.updates
                    call.resolve(["stato": "attesa"])
                case .userCancelled:
                    call.resolve(["stato": "annullato"])
                @unknown default:
                    call.reject("Acquisto non riuscito.", "SCONOSCIUTO")
                }
            } catch {
                call.reject("Acquisto non riuscito: \(error.localizedDescription)", "FALLITO")
            }
        }
    }

    /// { transazione } → { finita }: chiude la transazione dopo che il server ha consegnato la cassa
    /// (se non è più fra quelle aperte vuol dire che è già chiusa: finita lo stesso)
    @objc func finisci(_ call: CAPPluginCall) {
        guard let testo = call.getString("transazione"), let id = UInt64(testo) else {
            call.reject("Transazione mancante.", "TRANSAZIONE")
            return
        }
        Task {
            for await esito in Transaction.unfinished {
                if case .verified(let t) = esito, t.id == id {
                    await t.finish()
                    call.resolve(["finita": true])
                    return
                }
            }
            // non c'è fra quelle aperte: era già chiusa, la cassa si può già ricomprare
            call.resolve(["finita": true, "gia": true])
        }
    }

    /// → { acquisti: [{ prodotto, transazione }] }: pagati e non ancora chiusi
    @objc func sospesi(_ call: CAPPluginCall) {
        Task {
            var lista: [[String: Any]] = []
            for await esito in Transaction.unfinished {
                if case .verified(let t) = esito, t.productType == .consumable, t.revocationDate == nil {
                    lista.append(AcquistiApplePlugin.dati(t))
                }
            }
            call.resolve(["acquisti": lista])
        }
    }
}
