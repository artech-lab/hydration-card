# Hydration Card

[![HACS Custom](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://hacs.xyz/docs/faq/custom_repositories/)
[![GitHub release](https://img.shields.io/github/v/release/artech-lab/hydration-card)](https://github.com/artech-lab/hydration-card/releases)
[![Validate](https://github.com/artech-lab/hydration-card/actions/workflows/validate.yml/badge.svg)](https://github.com/artech-lab/hydration-card/actions/workflows/validate.yml)
[![Licenza: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-blue.svg)](LICENSE)

[English](README.md) | **Italiano**

Una card per le plance di Home Assistant dedicata all'acqua che bevi ogni giorno, giocosa ma chiara: una
**figura umana che si riempie d'acqua** (uomo o donna) con onde animate, i litri e la percentuale
dell'obiettivo giornaliero, tre zone che si accendono lungo la strada, un **programma orario** dalla sveglia
all'ora di dormire che ti dice se sei in linea, e una **serie** di giorni con l'obiettivo raggiunto. I
**pulsanti rapidi** aggiungono un sorso, un bicchiere o una borraccia con un tocco (oppure tocca la figura),
con **annulla**. Se il telefono registra l'idratazione (per esempio Health Connect tramite l'app companion) la
sua acqua viene sommata al totale. Il bicchiere della versione 1 resta disponibile con `layout: classic`.

Aggiungila, premi **Crea helper** una volta e funziona: niente YAML, nessun riavvio.

<img src="https://raw.githubusercontent.com/artech-lab/hydration-card/main/images/light-it.png" alt="La card con dati dimostrativi, in italiano con il tema chiaro" width="440">

<sub>Immagini realizzate con dati dimostrativi inventati.</sub>

## Funzionalità

- **Configurazione con un pulsante**: quando mancano i suoi helper la card li elenca, e un amministratore li crea
  con **Crea helper** (vedi [Come funziona](#come-funziona)). Il sensore di idratazione del telefono, se c'è,
  viene trovato in automatico.
- **Nulla cambia senza chiedere**: la card modifica la configurazione di Home Assistant solo quando un
  amministratore preme un pulsante che dice cosa fa.
- **Una figura che si riempie**: uomo o donna, acqua con due onde e bollicine nel colore che scegli, dai
  piedi alla testa. Toccala per aggiungere la quantità principale, tienila premuta per la cronologia.
- **Zone**: *Muscoli attivi* al 30% dell'obiettivo, *Più energia* al 60%, *Mente lucida* al 100%, ciascuna
  con l'ora entro cui raggiungerla.
- **Quando bere**: un bicchiere al risveglio, poi il resto distribuito in modo uniforme fino a 2 h prima di
  dormire (vedi [Quando bere](#quando-bere)). La card ti dice se sei avanti, in linea o indietro.
- **Serie**: i giorni di fila con l'obiettivo raggiunto, letti dalle statistiche di Home Assistant.
- **Pulsanti rapidi**: quattro pulsanti configurabili (di default sorso 150 mL, bicchiere 250 mL, borraccia
  500 mL, bottiglia 750 mL), quello principale evidenziato, con una leggera
  vibrazione nell'app companion e l'avviso "+250 mL".
- **Annulla** l'ultima quantità (il pulsante è disattivato quando non c'è niente da annullare).
- **Aspetto classico**: il bicchiere animato della versione 1, con `layout: classic`.
- **I dati restano in Home Assistant**: nel browser non viene salvato né calcolato nulla. Il totale del giorno
  è un sensore con cronologia e statistiche a lungo termine, pronto per automazioni, obiettivi e altre card.
- **Un solo totale, più fonti**: l'acqua dell'app più quella aggiunta con la card, da qualsiasi dispositivo o
  plancia, e da automazioni, tag NFC o comandi vocali tramite lo stesso script.
- **Italiano e inglese**, secondo la lingua e il formato dei numeri del profilo di Home Assistant.
- **Aspetto nativo**: colori del tema, modalità chiara e scura, layout a sezioni (da 6 colonne), accessibile
  da tastiera, animazioni spente con *riduci movimento*, editor visuale per ogni opzione.

## Requisiti

- Home Assistant 2024.8 o successivo, con i file predefiniti `automations.yaml` e `scripts.yaml` (presenti in
  ogni nuova installazione).
- Un account amministratore per creare gli helper (poi la card funziona per tutti gli utenti).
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

Tocca un pulsante rapido (o la figura, per la quantità evidenziata) per aggiungere acqua e il pulsante annulla
per toglierla. Tocca il totale, o tieni premuta la figura, per aprire la cronologia del totale del giorno.
Nell'aspetto classico tocca il bicchiere o i valori. La prima volta un amministratore preme
**Crea helper** nell'avviso sulla card: dopo qualche secondo la card funziona per tutti. Fino ad allora i
pulsanti dell'acqua non aggiungono nulla e lo segnalano. I tocchi rispondono subito e non vanno mai persi: il totale cambia appena tocchi, ogni tocco viene inviato
in ordine, anche mentre Home Assistant sta ancora rispondendo al precedente, e senza connessione la card
aspetta che torni. Se Home Assistant non risponde entro 15 secondi la card lo segnala: controlla il totale
prima di toccare di nuovo.

## Come funziona

L'acqua che aggiungi deve stare in un posto visibile da ogni telefono, tablet e automazione, e che sopravviva
alla pulizia del browser. Per questo la card la tiene in Home Assistant, in cinque entità. Quando ne manca una,
un avviso sulla card la indica, e la card la crea solo quando un amministratore preme **Crea helper** (oppure
**Crea ora** nell'editor visuale). Aggiungere acqua non crea mai nulla:

| Entità | Tipo | Cosa fa |
| --- | --- | --- |
| `input_number.hydration_logged_today` | Helper numerico | Acqua aggiunta oggi con la card (mL). |
| `input_number.hydration_last_amount` | Helper numerico | L'ultima quantità aggiunta, per **Annulla**. |
| `sensor.hydration_today` | Sensore template | **Totale del giorno** (mL, `state_class: measurement`): il sensore di idratazione dell'app più l'acqua aggiunta con la card. |
| `script.hydration_log_water` | Script | Aggiunge una quantità (`amount`, mL; negativa per togliere) o annulla l'ultima (`undo: true`). |
| `automation.hydration_daily_reset` | Automazione | A mezzanotte riporta a 0 i due helper numerici, e all'avvio se Home Assistant era spento a mezzanotte. |

I nomi sono stringhe inglesi fisse in ogni lingua, così gli entity id sono prevedibili. Le entità che esistono
già con questi nomi vengono riutilizzate. Gli helper numerici, lo script e
l'automazione vengono riconosciuti anche se ne hai cambiato sia il nome sia l'entity id; per il sensore del
totale mantieni almeno uno dei due, oppure sceglilo con `entity`. La creazione non sovrascrive mai uno script esistente. La card si limita a mostrare i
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
creati. Per usarne un altro sceglilo nell'editor (*Sensori e helper → Sensore di idratazione dell'app*). Il
sensore del totale non cambia da solo: l'editor mostra quale sensore va aggiornato, e **Aggiorna sensore
totale** ne sostituisce il template. L'aggiornamento è immediato e resta anche se poi annulli l'editor; se lo
salti, il totale continua a sommare il sensore precedente e l'avviso ricompare alla prossima apertura
dell'editor.

L'acqua registrata nell'app di idratazione del telefono arriva in Home Assistant tramite l'app; quella
aggiunta con la card resta in Home Assistant (l'app companion non può scrivere in Health Connect). Registra
ogni bevuta in un solo posto, altrimenti viene contata due volte.

## Configurazione

Ogni opzione è facoltativa e disponibile nell'editor visuale.

| Opzione | Default | Descrizione |
| --- | --- | --- |
| `layout` | `body` | `body`: la figura che si riempie; `classic`: il bicchiere della versione 1. |
| `title` | "Idratazione" (tradotto) | Titolo della card. |
| `figure` | `man` | `man` (uomo) o `woman` (donna), aspetto body. |
| `color` | `var(--info-color, #03a9f4)` | Colore dell'acqua (aspetto body): il nome di un colore del tema (`blue`, `teal`, `primary`…), un colore `#hex` o qualsiasi colore CSS. Tutte le sfumature derivano da questo. |
| `target` | `2000` | Obiettivo giornaliero in mL. |
| `glass_size` | `250` | mL di un bicchiere: "Ancora N bicchieri", il primo bicchiere del programma, la fila di bicchieri dell'aspetto classico. |
| `wake_time` | `07:00` | Ora della sveglia, per il programma (aspetto body). |
| `bed_time` | `23:00` | Ora di andare a dormire; un orario prima di `wake_time` significa dopo mezzanotte. |
| `wake_entity` | – | Ora della sveglia da un'entità: un `input_datetime` con orario, o un sensore con `device_class: timestamp` (la sua ora locale). Se valida vince su `wake_time`. |
| `bed_entity` | – | Ora di dormire da un'entità, come sopra. |
| `show_zones` | `true` | Zone sulla figura. |
| `show_streak` | `true` | Chip della serie (da 2 giorni). |
| `show_schedule_note` | `true` | Nota sugli orari. |
| `primary_preset` | `2` | Il pulsante evidenziato (1–4), aggiunto anche toccando la figura. |
| `show_buttons` | `true` | Pulsanti rapidi e annulla. |
| `icon` | `mdi:cup-water` | Icona dell'intestazione (aspetto classico). |
| `show_glasses` | `true` | Fila di bicchieri (aspetto classico). |
| `preset1_name` … `preset4_name` | Sorso, Bicchiere, Borraccia, Bottiglia (tradotti) | Nomi dei quattro pulsanti. |
| `preset1_ml` … `preset4_ml` | `150`, `250`, `500`, `750` | Quantità in mL; `0` nasconde il pulsante. |
| `preset1_icon` … `preset4_icon` | `mdi:water`, `mdi:cup-water`, `mdi:bottle-tonic-outline`, `mdi:bottle-soda-classic-outline` | Icone dei pulsanti. |
| `source_entity` | trovato in automatico | Sensore di idratazione dell'app, sommato al totale. |
| `entity` | `sensor.hydration_today` | Totale del giorno mostrato dalla card. |
| `logged_entity` | `input_number.hydration_logged_today` | Acqua aggiunta oggi. |
| `last_entity` | `input_number.hydration_last_amount` | Ultima quantità, per annullare. |
| `script` | `script.hydration_log_water` | Script chiamato con `amount` (mL) o `undo: true`. |

Impostare `script`, `logged_entity` o `last_entity` significa gestire gli helper da sé: in quel caso la card non
ne crea mai. Vedi [`examples/`](examples) per una configurazione completa. L'opzione `phone_entity` delle
precedenti versioni inline della card funziona ancora; l'editor visuale la rinomina in `source_entity` al
salvataggio.

Il testo del pulsante evidenziato è scuro, per il contrasto con l'azzurro predefinito: con un `color` scuro
scegline una tonalità più chiara.

### L'obiettivo giornaliero

L'obiettivo di default è 2 L di bevande al giorno. L'EFSA fissa l'assunzione adeguata di acqua *totale* a
2,0 L al giorno per le donne e 2,5 L per gli uomini, di cui circa il 20% arriva di solito dal cibo [1][2]. Il
fabbisogno cresce con il caldo, l'attività fisica, la gravidanza e l'allattamento: imposta il tuo obiettivo con
`target`.

### Quando bere

Nessun ente sanitario fissa un orario per bere: il programma della card è una regola pratica, non una
prescrizione medica. Solo la quantità giornaliera viene da una fonte di riferimento.

- **Quanto**: l'obiettivo giornaliero (`target`), in linea con i valori di riferimento dell'EFSA [1][2].
- **Fino a quando**: si smette di bere 2 h prima di dormire, perché l'acqua della giornata non ti svegli di
  notte.
- **Come**: un bicchiere (`glass_size`) entro 30 minuti dalla sveglia, poi il resto dell'obiettivo distribuito
  in modo uniforme fino allo stop. Con 07:00–23:00 e un obiettivo di 2,5 L: 0,75 L entro le 10:30, 1,50 L
  entro le 15:00, 2,50 L entro le 21:00.

La card confronta il totale con la quantità attesa a quest'ora: **avanti** da 150 mL in più, **in linea** fino a
100 mL in meno, altrimenti **indietro** della differenza. Se vai a dormire dopo mezzanotte imposta un
`bed_time` precedente a `wake_time` (per esempio 01:00). Con meno di 4 h tra i due, l'obiettivo è distribuito in
modo uniforme su tutto l'intervallo. Gli orari seguono il formato 12/24 h e il fuso orario del profilo,
arrotondati ai 15 minuti.

### La serie

Il chip con la fiamma conta i giorni di fila con l'obiettivo raggiunto, fino a ieri, più oggi se l'obiettivo è
già raggiunto; compare da 2 giorni. La card legge il massimo giornaliero di `sensor.hydration_today` dalle
statistiche a lungo termine del recorder (gli ultimi 60 giorni, quando la card viene mostrata e poi una volta
l'ora): nel browser non viene salvato nulla. Il sensore ha `state_class: measurement`, quindi Home Assistant
tiene queste statistiche da solo; una nuova installazione mostra la serie dopo due giorni interi. Senza
statistiche (per esempio un sensore del totale senza `state_class`, o escluso dal recorder) il chip non
compare.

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
reset* in *Impostazioni → Automazioni e scene*. Se la card è ancora in una plancia, mostra di nuovo
l'avviso con **Crea helper**, ma non crea nulla finché non lo premi.

## Lingue

Italiano e inglese, per la card e per l'editor visuale. La lingua segue il profilo di Home Assistant; le altre
lingue usano l'inglese. Nuove lingue sono benvenute: copia il blocco `en` di `HYC_I18N` in
[`dist/hydration-card.js`](dist/hydration-card.js), traduci le stringhe e apri una pull request. Nient'altro nel
file dipende dalla lingua, e i test unitari controllano che ci siano tutte le chiavi e i segnaposto
(`{amount}`). Il file della card è in UTF-8, quindi scrivi i testi normalmente, con accenti e lettere speciali
(`"Oltre metà"`, `"Größe"`), senza escape `\uXXXX`. Le prime due chiavi, `find_source` e `find_daily`, non
vengono mostrate: sono le parole (separate da virgole) che riconoscono il sensore di idratazione dell'app del
telefono quando ha un nome nella tua lingua, per esempio `"idratazione, acqua bevuta"`.

## Risoluzione dei problemi

- **"Per iniziare un amministratore preme "Crea helper""** — gli helper non esistono ancora e solo un
  amministratore può crearli, con **Crea helper** sulla card o **Crea ora** nell'editor visuale.
- **"Mancano in Home Assistant"** — gli helper elencati non sono stati trovati: premi **Crea helper**, oppure
  ripristinali se li hai eliminati o disattivati.
- **"Impossibile creare gli helper"** — il messaggio indica la causa. Home Assistant ha bisogno delle righe
  predefinite `automation: !include automations.yaml` e `script: !include scripts.yaml` in
  `configuration.yaml`. Risolvi la causa e premi di nuovo il pulsante: la card riprende da dove si era
  fermata. Se lo script "already exists but is not available", è disattivato o non valido: attivalo, correggilo o
  eliminalo.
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

## Aggiornare alla 2.2

La card non crea e non modifica più nulla da sola: la creazione degli helper, l'aggiornamento dello script della
1.0.0 e il cambio del sensore sommato dal totale hanno ciascuno il proprio pulsante. Se tutti i tuoi helper
esistono, non devi fare nulla.

## Aggiornare dalla 1.x

- L'aspetto predefinito ora è la figura: aggiungi `layout: classic` per tenere il bicchiere della versione 1.
- I pulsanti rapidi predefiniti sono cambiati (sorso 150 mL, bicchiere 250 mL, borraccia 500 mL, bottiglia
  750 mL). I pulsanti già impostati nella tua configurazione non cambiano.
- Gli helper, i loro entity id, i campi dello script e l'automazione sono gli stessi. Uno script creato dalla
  1.0.0 può richiedere un aggiornamento perché Annulla funzioni: la card e il suo editor mostrano un avviso agli
  amministratori, e **Aggiorna script** riscrive tutta la sua `sequence`, compresi i passaggi aggiunti da te (le
  altre opzioni restano). Uno script tenuto in YAML va aggiornato a mano da
  [`examples/packages/hydration.yaml`](examples/packages/hydration.yaml).

## Riferimenti

1. EFSA Panel on Dietetic Products, Nutrition and Allergies (NDA). *Scientific Opinion on Dietary reference
   values for water.* EFSA Journal, 2010; 8(3):1459. [doi:10.2903/j.efsa.2010.1459](https://doi.org/10.2903/j.efsa.2010.1459)
2. EFSA. *EFSA sets European dietary reference values for nutrient intakes* (comunicato stampa, 26 marzo 2010).
   [efsa.europa.eu](https://www.efsa.europa.eu/en/press/news/nda100326)

## Licenza

Copyright © 2026 The hydration-card contributors. Rilasciata con licenza
[GNU General Public License v3.0 o successiva](LICENSE).
