# Hydration Card

[![HACS Custom](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://hacs.xyz/docs/faq/custom_repositories/)
[![GitHub release](https://img.shields.io/github/v/release/artech-lab/hydration-card)](https://github.com/artech-lab/hydration-card/releases)
[![Validate](https://github.com/artech-lab/hydration-card/actions/workflows/validate.yml/badge.svg)](https://github.com/artech-lab/hydration-card/actions/workflows/validate.yml)
[![Licenza: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-blue.svg)](LICENSE)

[English](README.md) | **Italiano**

Una card per le plance di Home Assistant dedicata all'acqua che bevi ogni giorno, giocosa ma chiara: un
bicchiere che si riempie con un'onda animata, i litri e la percentuale dell'obiettivo giornaliero, un
messaggio per ogni fase e una fila di bicchieri. I **pulsanti rapidi** aggiungono un bicchiere o una borraccia
con un tocco, con **annulla**. Se il telefono registra l'idratazione (per esempio Health Connect tramite l'app
companion) la sua acqua viene sommata al totale.

Aggiungila e funziona: niente YAML, nessun helper da creare a mano, nessun riavvio.

<img src="https://raw.githubusercontent.com/artech-lab/hydration-card/main/images/light-it.png" alt="La card con dati dimostrativi, in italiano con il tema chiaro" width="440">

<sub>Immagini realizzate con dati dimostrativi inventati.</sub>

## Funzionalità

- **Nessuna configurazione**: la prima volta che un amministratore aggiunge acqua, la card crea da sola i suoi
  helper in Home Assistant (vedi [Come funziona](#come-funziona)). Il sensore di idratazione del telefono,
  se c'è, viene trovato in automatico.
- **Pulsanti rapidi**: quattro pulsanti configurabili (di default bicchiere 250 mL, borraccia 500 mL,
  borraccia 750 mL, bottiglia 1 L), con vibrazione nell'app companion e l'avviso "+250 mL".
- **Annulla** l'ultima quantità, visibile solo quando c'è qualcosa da annullare.
- **Bicchiere animato**: onda e bollicine mentre si riempie, verde quando raggiungi l'obiettivo.
- **I dati restano in Home Assistant**: nel browser non viene salvato né calcolato nulla. Il totale del giorno
  è un sensore con cronologia e statistiche a lungo termine, pronto per automazioni, obiettivi e altre card.
- **Un solo totale, più fonti**: l'acqua dell'app più quella aggiunta con la card, da qualsiasi dispositivo o
  plancia, e da automazioni, tag NFC o comandi vocali tramite lo stesso script.
- **Italiano e inglese**, secondo la lingua e il formato dei numeri del profilo di Home Assistant.
- **Aspetto nativo**: colori del tema, modalità chiara e scura, layout a sezioni, accessibile da tastiera,
  editor visuale per ogni opzione.

## Requisiti

- Home Assistant 2024.8 o successivo, con i file predefiniti `automations.yaml` e `scripts.yaml` (presenti in
  ogni nuova installazione).
- Un account amministratore per aggiungere acqua la prima volta (poi la card funziona per tutti gli utenti).
- Facoltativo: un sensore di idratazione del telefono o di un'altra integrazione, in mL, L, cL, dL o fl. oz.
  Per esempio il sensore *Idratazione giornaliera* (*Daily hydration*) dell'app companion Android, da
  attivare tra i suoi sensori Health Connect.

## Installazione

### HACS (consigliata)

[![Apri Home Assistant e questo repository in HACS.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=artech-lab&repository=hydration-card&category=plugin)

1. In HACS (*Marketplace* da Home Assistant 2026.11) cerca **Hydration Card**. Se non compare, aggiungi
   `https://github.com/artech-lab/hydration-card` come repository personalizzato di tipo **Dashboard**.
2. Scaricala. HACS aggiunge da solo la risorsa della plancia.
3. Ricarica la pagina del browser.

### Manuale

1. Scarica `hydration-card.js` dall'[ultima release](https://github.com/artech-lab/hydration-card/releases/latest)
   e copialo in `/config/www/`.
2. *Impostazioni → Plance → ⋮ → Risorse → Aggiungi risorsa*: URL `/local/hydration-card.js`, tipo
   **Modulo JavaScript**.
3. Ricarica la pagina del browser.

## Uso

In una plancia: *Modifica → Aggiungi scheda → Hydration Card*. Non serve altro:

```yaml
type: custom:hydration-card
```

Tocca un pulsante rapido per aggiungere acqua e **Annulla ultima** per toglierla. Tocca il bicchiere o i valori
per aprire la cronologia del totale del giorno. La prima volta un amministratore deve aggiungere acqua una
volta: la card mostra "Creazione degli helper in Home Assistant..." per qualche secondo e poi funziona per
tutti.

## Come funziona

L'acqua che aggiungi deve stare in un posto visibile da ogni telefono, tablet e automazione, e che sopravviva
alla pulizia del browser. Per questo la card la tiene in Home Assistant, in cinque entità che crea da sola la
prima volta che un amministratore aggiunge acqua (oppure premendo **Crea ora** nell'editor visuale):

| Entità | Tipo | Cosa fa |
| --- | --- | --- |
| `input_number.hydration_logged_today` | Helper numerico | Acqua aggiunta oggi con la card (mL). |
| `input_number.hydration_last_amount` | Helper numerico | L'ultima quantità aggiunta, per **Annulla**. |
| `sensor.hydration_today` | Sensore template | **Totale del giorno** (mL, `state_class: measurement`): il sensore di idratazione dell'app più l'acqua aggiunta con la card. |
| `script.hydration_log_water` | Script | Aggiunge una quantità (`amount`, mL; negativa per togliere) o annulla l'ultima (`undo: true`). |
| `automation.hydration_daily_reset` | Automazione | A mezzanotte riporta a 0 i due helper numerici, e all'avvio se Home Assistant era spento a mezzanotte. |

I nomi sono stringhe inglesi fisse in ogni lingua, così gli entity id sono prevedibili. Le entità che esistono
già con questi nomi vengono riutilizzate: nulla viene mai creato due volte. La card si limita a mostrare i
valori di queste entità e a chiamare lo script; somme, annullamento e azzeramento giornaliero avvengono tutti
in Home Assistant. Nel browser non resta nulla (niente local storage, niente cookie).

Il sensore di idratazione del telefono di solito riparte da zero a mezzanotte da solo, quindi dopo
l'azzeramento riparte anche il totale del giorno.

Se preferisci lo YAML, [`examples/packages/hydration.yaml`](examples/packages/hydration.yaml) definisce le
stesse entità come package: la card le trova e non crea nulla.

### Il sensore di idratazione dell'app

La card cerca un sensore con un'unità di volume e *hydration* (anche *idratazione*, *water intake*) nell'id,
nel nome o nella translation key, preferendo uno giornaliero collegato a un dispositivo; i sensori template e
le entità nascoste vengono ignorati. Viene sommato a `sensor.hydration_today` quando gli helper vengono
creati. Per usarne un altro sceglilo nell'editor (*Sensori e helper → Sensore di idratazione dell'app*): la
card aggiorna il sensore del totale per te.

L'acqua registrata nell'app di idratazione del telefono arriva in Home Assistant tramite l'app; quella
aggiunta con la card resta in Home Assistant (l'app companion non può scrivere in Health Connect). Registra
ogni bevuta in un solo posto, altrimenti viene contata due volte.

## Configurazione

Ogni opzione è facoltativa e disponibile nell'editor visuale.

| Opzione | Default | Descrizione |
| --- | --- | --- |
| `title` | "Idratazione" (tradotto) | Titolo della card. |
| `icon` | `mdi:cup-water` | Icona dell'intestazione. |
| `target` | `2000` | Obiettivo giornaliero in mL. |
| `glass_size` | `250` | mL di un bicchiere nella fila di bicchieri (fino a 16 bicchieri). |
| `show_glasses` | `true` | Fila di bicchieri. |
| `show_buttons` | `true` | Pulsanti rapidi e annulla. |
| `preset1_name` … `preset4_name` | Bicchiere, Borraccia, Borraccia, Bottiglia (tradotti) | Nomi dei quattro pulsanti. |
| `preset1_ml` … `preset4_ml` | `250`, `500`, `750`, `1000` | Quantità in mL; `0` nasconde il pulsante. |
| `preset1_icon` … `preset4_icon` | `mdi:cup-water`, `mdi:bottle-tonic-outline`, `mdi:bottle-tonic`, `mdi:bottle-soda-classic-outline` | Icone dei pulsanti. |
| `source_entity` | trovato in automatico | Sensore di idratazione dell'app, sommato al totale. |
| `entity` | `sensor.hydration_today` | Totale del giorno mostrato dalla card. |
| `logged_entity` | `input_number.hydration_logged_today` | Acqua aggiunta oggi. |
| `last_entity` | `input_number.hydration_last_amount` | Ultima quantità, per annullare. |
| `script` | `script.hydration_log_water` | Script chiamato con `amount` (mL) o `undo: true`. |

Impostare `script`, `logged_entity` o `last_entity` significa gestire gli helper da sé: in quel caso la card non
ne crea mai. Vedi [`examples/`](examples) per una configurazione completa. L'opzione `phone_entity` delle
precedenti versioni inline della card funziona ancora; l'editor visuale la rinomina in `source_entity` al
salvataggio.

### L'obiettivo giornaliero

L'obiettivo di default è 2 L di bevande al giorno. L'EFSA fissa l'assunzione adeguata di acqua *totale* a
2,0 L al giorno per le donne e 2,5 L per gli uomini, di cui circa il 20% arriva di solito dal cibo [1]. Il
fabbisogno cresce con il caldo, l'attività fisica, la gravidanza e l'allattamento: imposta il tuo obiettivo con
`target`.

## In automazioni, tag NFC e comandi vocali

Lo script funziona da qualsiasi punto, e ogni card mostra il nuovo totale:

```yaml
# Un tag NFC sulla borraccia
triggers:
  - trigger: tag
    tag_id: borraccia
actions:
  - action: script.hydration_log_water
    data:
      amount: 750
```

```yaml
# Togli l'ultima quantità
action: script.hydration_log_water
data:
  undo: true
```

`sensor.hydration_today` funziona con automazioni di obiettivi e promemoria, per esempio una notifica alle
18:00 se è sotto i 1500 mL, e con altre card (grafico della cronologia, statistiche, indicatori).

## Rimuovere gli helper

Elimina i due helper numerici e *Hydration today* in *Impostazioni → Dispositivi e servizi → Aiutanti*, lo
script *Hydration log water* in *Impostazioni → Automazioni e scene → Script* e l'automazione *Hydration daily
reset* in *Impostazioni → Automazioni e scene*. Se la card è ancora in una plancia, li ricrea la prossima volta
che un amministratore aggiunge acqua.

## Lingue

Italiano e inglese, per la card e per l'editor visuale. La lingua segue il profilo di Home Assistant; le altre
lingue usano l'inglese. Nuove lingue sono benvenute: aggiungi un dizionario a `HYC_I18N` con le stesse chiavi
e gli stessi segnaposto di `en`. Il file della card è in UTF-8, quindi scrivi i testi normalmente, con accenti e
lettere speciali (`"Oltre metà"`, `"Größe"`), senza escape `\uXXXX`.

## Risoluzione dei problemi

- **"Per iniziare un amministratore aggiunge acqua una volta"** — gli helper non esistono ancora e solo un
  amministratore può crearli. Un amministratore tocca un pulsante una volta, oppure preme **Crea ora**
  nell'editor visuale.
- **"Impossibile creare gli helper"** — il messaggio indica la causa. Home Assistant ha bisogno delle righe
  predefinite `automation: !include automations.yaml` e `script: !include scripts.yaml` in
  `configuration.yaml`. Risolvi la causa e aggiungi di nuovo acqua: la card riprende da dove si era fermata.
- **Manca l'acqua dell'app** — controlla che il sensore abbia un valore e un'unità di volume, poi sceglilo
  nell'editor. Con l'app companion Android attiva il sensore *Idratazione giornaliera* in *Impostazioni → App
  companion → Gestisci sensori* e concedi il permesso di Health Connect.
- **Acqua contata due volte** — la stessa bevuta è stata registrata sia nell'app del telefono sia con la card.
- **Al mattino c'è ancora l'acqua di ieri** — l'azzeramento avviene a mezzanotte; all'avvio solo se lo script
  ha aggiunto acqua l'ultima volta prima di oggi, quindi aggiungi acqua con la card o con lo script invece di
  modificare a mano l'helper numerico.
- **La card non compare nell'elenco delle schede** — ricarica la pagina del browser svuotando la cache dopo
  l'installazione o l'aggiornamento.
- **Due copie caricate** — la console del browser avvisa quando la card è caricata due volte (per esempio una
  risorsa manuale e HACS): tieni solo `/hacsfiles/hydration-card/hydration-card.js`.

## Sviluppo

```bash
npm test             # test unitari di ricerca dei sensori, formattazione, helper, traduzioni e codifica (Node 20+)
node tests/check-encoding.mjs   # solo il controllo della codifica: UTF-8 senza BOM, LF, nessun carattere invisibile
npm install && npx playwright install chromium   # una volta, per i due comandi seguenti
npm run test:e2e     # test nel browser con un Home Assistant simulato
npm run screenshots  # rigenera le immagini in images/ con dati dimostrativi
```

## Avvertenze

Questa card è un aiuto per tenere traccia, non un dispositivo medico. Chiedi al tuo medico quanta acqua è
giusta per te, soprattutto in caso di problemi cardiaci o renali. Health Connect e gli altri nomi di prodotto
appartengono ai rispettivi proprietari; questo progetto non è affiliato con loro.

## Riferimenti

1. EFSA Panel on Dietetic Products, Nutrition and Allergies (NDA). *Scientific Opinion on Dietary reference
   values for water.* EFSA Journal, 2010; 8(3):1459. [doi:10.2903/j.efsa.2010.1459](https://doi.org/10.2903/j.efsa.2010.1459)

## Licenza

Copyright © 2026 The hydration-card contributors. Rilasciata con licenza
[GNU General Public License v3.0 o successiva](LICENSE).
