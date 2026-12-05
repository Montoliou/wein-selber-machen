import { beforeEach, describe, expect, it, vi } from 'vitest'
import { naehrsalzPlan } from '../domain/oenologie'
import { erzeugeStartdaten } from '../startdaten'
import { WeinbegleiterApp } from './app'
import { layoutKlasse } from './layout'

vi.mock('../speicher/indexeddb', () => ({
  speichereDatenstand: vi.fn().mockResolvedValue(undefined),
  speichereFoto: vi.fn().mockResolvedValue(undefined),
  ersetzeFotos: vi.fn().mockResolvedValue(undefined),
}))

function klicke(element: Element | null): void {
  if (!(element instanceof HTMLElement)) throw new Error('Das erwartete Bedienelement fehlt.')
  element.click()
}

function aendere(element: HTMLInputElement | HTMLSelectElement, wert?: string): void {
  if (wert !== undefined) element.value = wert
  element.dispatchEvent(new Event('change', { bubbles: true }))
}

function starteRunde(root: HTMLElement): void {
  klicke(root.querySelector('.bottom-nav [data-action="runde-start"]'))
}

function lokalesIsoDatum(datum = new Date()): string {
  const jahr = datum.getFullYear()
  const monat = String(datum.getMonth() + 1).padStart(2, '0')
  const tag = String(datum.getDate()).padStart(2, '0')
  return `${jahr}-${monat}-${tag}`
}

async function warteAufRendern(): Promise<void> {
  await new Promise(resolve => setTimeout(resolve, 5))
}

describe('Layoutklassen', () => {
  it('ordnet iPad und Schreibtisch an den freigegebenen Grenzen ein', () => {
    expect(layoutKlasse(599)).toBe('telefon')
    expect(layoutKlasse(1024)).toBe('tablet')
    expect(layoutKlasse(1200)).toBe('schreibtisch')
  })

  it('schreibt die Layoutklasse an die Wurzel und erneuert sie bei Größenänderung', () => {
    document.body.innerHTML = '<div id="app"></div>'
    history.replaceState(null, '', '/')
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 })
    const root = document.querySelector<HTMLElement>('#app')!
    new WeinbegleiterApp(root, erzeugeStartdaten(), []).start()
    expect(root.dataset.layout).toBe('tablet')

    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1200 })
    window.dispatchEvent(new Event('resize'))
    expect(root.dataset.layout).toBe('schreibtisch')
  })

  it('liefert am Telefon vier Ziele und am Schreibtisch drei Spalten', () => {
    document.body.innerHTML = '<div id="app"></div>'
    history.replaceState(null, '', '/')
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 375 })
    const root = document.querySelector<HTMLElement>('#app')!
    new WeinbegleiterApp(root, erzeugeStartdaten(), []).start()
    expect(root.querySelectorAll('.bottom-nav .nav-knopf')).toHaveLength(4)

    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 })
    window.dispatchEvent(new Event('resize'))
    expect(root.querySelector('.desktop-shell.desktop-heute')).not.toBeNull()
    expect(root.querySelector('.desktop-seite')).not.toBeNull()
    expect(root.querySelector('.desktop-mitte')).not.toBeNull()
    expect(root.querySelector('.desktop-detail')).not.toBeNull()
  })
})

describe('Runde im DOM', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>'
    history.replaceState(null, '', '/')
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 })
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
  })

  it('erzeugt aus leeren Rundenfeldern keinen Datensatz', () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = structuredClone(erzeugeStartdaten())
    const vorher = stand.messungen.length
    new WeinbegleiterApp(root, stand, []).start()
    starteRunde(root)

    root.querySelector<HTMLFormElement>('#runde-form')!.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }))

    expect(stand.messungen).toHaveLength(vorher)
    expect(root.querySelector('#erfassen-fehler')?.textContent).toContain('mindestens einen Messwert')
  })

  it('gibt allen Werten denselben Zeitpunkt und springt nach dem Speichern nicht weiter', async () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = structuredClone(erzeugeStartdaten())
    new WeinbegleiterApp(root, stand, []).start()
    starteRunde(root)
    aendere(root.querySelector<HTMLInputElement>('#runden-zeit')!, '2026-09-04T08:05')
    root.querySelector<HTMLInputElement>('[name="runde-temperatur"]')!.value = '22,8'
    root.querySelector<HTMLInputElement>('[name="runde-oechsle"]')!.value = '58'

    root.querySelector<HTMLFormElement>('#runde-form')!.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }))
    await warteAufRendern()

    const neu = stand.messungen.filter(messung => messung.zeit === new Date('2026-09-04T08:05').toISOString())
    expect(neu.map(messung => messung.typ)).toEqual(['temperatur', 'oechsle'])
    expect(new Set(neu.map(messung => messung.zeit)).size).toBe(1)
    expect(root.querySelector('.runde-gefaess h1')?.textContent).toBe('Bottich 1')
    expect(root.querySelector('[data-action="runde-weiter"]')).not.toBeNull()
    expect(root.querySelector<HTMLInputElement>('#runden-zeit')?.disabled).toBe(true)

    klicke(root.querySelector('[data-action="runde-weiter"]'))
    root.querySelector<HTMLInputElement>('[name="runde-temperatur"]')!.value = '21,9'
    root.querySelector<HTMLFormElement>('#runde-form')!.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }))
    await warteAufRendern()

    const rundenWerte = stand.messungen.filter(messung => messung.zeit === new Date('2026-09-04T08:05').toISOString())
    expect(new Set(rundenWerte.map(messung => messung.chargeId)).size).toBe(2)
    expect(new Set(rundenWerte.map(messung => messung.zeit)).size).toBe(1)
    klicke(root.querySelector('[data-action="runde-undo"]'))
    await warteAufRendern()
  })

  it('nimmt genau die zuletzt gespeicherten Datensätze zurück', async () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = erzeugeStartdaten()
    const messungenVorher = stand.messungen.map(messung => messung.id)
    const ereignisseVorher = stand.ereignisse.map(ereignis => ereignis.id)
    new WeinbegleiterApp(root, stand, []).start()
    starteRunde(root)
    root.querySelector<HTMLInputElement>('[name="runde-temperatur"]')!.value = '22,8'
    root.querySelector<HTMLSelectElement>('[name="runde-geruch"]')!.value = 'sauber / fruchtig'
    root.querySelector<HTMLInputElement>('[name="untergestossen"]')!.checked = true

    root.querySelector<HTMLFormElement>('#runde-form')!.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }))
    await warteAufRendern()
    expect(stand.messungen.length).toBe(messungenVorher.length + 2)
    expect(stand.ereignisse.length).toBe(ereignisseVorher.length + 1)
    klicke(root.querySelector('[data-action="runde-undo"]'))
    await warteAufRendern()

    expect(stand.messungen.map(messung => messung.id)).toEqual(messungenVorher)
    expect(stand.ereignisse.map(ereignis => ereignis.id)).toEqual(ereignisseVorher)
  })

  it('erzeugt aus einem leeren Zugabemengenfeld keine Zugabe', async () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = structuredClone(erzeugeStartdaten())
    const ereignisseVorher = stand.ereignisse.length
    new WeinbegleiterApp(root, stand, []).start()
    starteRunde(root)
    root.querySelector<HTMLInputElement>('[name="runde-temperatur"]')!.value = '21,4'
    const menge = root.querySelector<HTMLInputElement>('[name="zugabe-naehrsalz-menge"]')!
    menge.value = ''
    menge.dispatchEvent(new Event('input', { bubbles: true }))

    root.querySelector<HTMLFormElement>('#runde-form')!.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }))
    await warteAufRendern()

    expect(stand.ereignisse).toHaveLength(ereignisseVorher)
    expect(stand.ereignisse.filter(ereignis => ereignis.art === 'naehrsalz')).toHaveLength(4)
  })

  it('speichert eine Zugabe mit Vorrat, Begründung und Rundenzeitpunkt', async () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = structuredClone(erzeugeStartdaten())
    new WeinbegleiterApp(root, stand, []).start()
    starteRunde(root)
    aendere(root.querySelector<HTMLInputElement>('#runden-zeit')!, '2026-09-04T10:15')
    const aktiv = root.querySelector<HTMLInputElement>('[name="zugabe-naehrsalz-aktiv"]')!
    aktiv.checked = true
    aendere(aktiv)
    const begruendung = root.querySelector<HTMLTextAreaElement>('[name="zugabe-naehrsalz-begruendung"]')!
    begruendung.value = ''
    begruendung.dispatchEvent(new Event('input', { bubbles: true }))

    root.querySelector<HTMLFormElement>('#runde-form')!.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }))
    await warteAufRendern()

    const zugabe = stand.ereignisse.filter(ereignis => ereignis.chargeId === 'charge-bottich-1' && ereignis.art === 'naehrsalz').at(-1)!
    expect(zugabe.vorratId).toBe('vorrat-naehrsalz')
    expect(zugabe.begruendung.trim().length).toBeGreaterThan(0)
    expect(zugabe.begruendung).toContain('04.09.26')
    expect(zugabe.zeit).toBe(new Date('2026-09-04T10:15').toISOString())
  })

  it('schlägt für 8,6 L exakt die Fachmenge je Nährsalzportion vor', () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = structuredClone(erzeugeStartdaten())
    new WeinbegleiterApp(root, stand, []).start()
    starteRunde(root)
    klicke(root.querySelector('[data-action="runde-wechsel"][data-richtung="1"]'))

    const menge = root.querySelector<HTMLInputElement>('[name="zugabe-naehrsalz-menge"]')!.value
    expect(Number(menge.replace(',', '.'))).toBe(naehrsalzPlan(8.6).proPortion)
    expect(root.querySelector('[data-zugabe-art="naehrsalz"]')?.textContent).toContain('Portion 2 von 3')
  })

  it('erledigt einen gemeinsamen Zugabe-Reminder nach allen Gefäßen und nennt ihn in der Zusammenfassung', async () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = structuredClone(erzeugeStartdaten())
    const reminder = stand.reminder.find(eintrag => eintrag.id === 'rem-naehrsalz-2')!
    reminder.faellig = '2026-09-01T08:00:00.000Z'
    new WeinbegleiterApp(root, stand, []).start()
    starteRunde(root)

    for (let index = 0; index < 4; index += 1) {
      const aktiv = root.querySelector<HTMLInputElement>('[name="zugabe-naehrsalz-aktiv"]')!
      aktiv.checked = true
      aendere(aktiv)
      root.querySelector<HTMLFormElement>('#runde-form')!.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }))
      await warteAufRendern()
      if (index < 3) klicke(root.querySelector('[data-action="runde-weiter"]'))
    }

    expect(reminder.erledigt).toBe(true)
    klicke(root.querySelector('[data-action="runde-weiter"]'))
    expect(root.querySelector('.runden-zusammenfassung')?.textContent).toContain('Messungen und Zugaben')
    expect(root.querySelector('.runden-zusammenfassung')?.textContent).toContain('Bottich 4')
    expect(root.querySelector('.runden-zusammenfassung')?.textContent).toContain('ErledigtHefenährsalz Portion 2 von 3')
  })

  it('erledigt einen fälligen Zugabe-Reminder der aktuellen Charge', async () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = structuredClone(erzeugeStartdaten())
    const reminder = {
      id: 'rem-test-naehrsalz',
      chargeId: 'charge-bottich-1',
      faellig: '2026-09-01T08:00:00.000Z',
      titel: 'Hefenährsalz Portion 2 von 3',
      beschreibung: 'Am betroffenen Gefäß geben.',
      erledigt: false,
      quelle: 'manuell' as const,
    }
    stand.reminder.push(reminder)
    new WeinbegleiterApp(root, stand, []).start()
    starteRunde(root)
    expect(root.querySelector('.runden-zugabe-reminder')?.textContent).toContain('Fällig: Hefenährsalz Portion 2 von 3')
    const aktiv = root.querySelector<HTMLInputElement>('[name="zugabe-naehrsalz-aktiv"]')!
    aktiv.checked = true
    aendere(aktiv)

    root.querySelector<HTMLFormElement>('#runde-form')!.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }))
    await warteAufRendern()

    expect(reminder.erledigt).toBe(true)
  })

  it('nimmt Zugabe, Vorratsbuchung und Reminder-Erledigung gemeinsam zurück', async () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = structuredClone(erzeugeStartdaten())
    const reminder = {
      id: 'rem-test-undo',
      chargeId: 'charge-bottich-1',
      faellig: '2026-09-01T08:00:00.000Z',
      titel: 'Hefenährsalz Portion 2 von 3',
      beschreibung: 'Am betroffenen Gefäß geben.',
      erledigt: false,
      quelle: 'manuell' as const,
    }
    stand.reminder.push(reminder)
    const ereignisseVorher = stand.ereignisse.map(ereignis => ereignis.id)
    const vorratVorher = stand.vorrat.find(posten => posten.id === 'vorrat-naehrsalz')!.mengeWert
    new WeinbegleiterApp(root, stand, []).start()
    starteRunde(root)
    const aktiv = root.querySelector<HTMLInputElement>('[name="zugabe-naehrsalz-aktiv"]')!
    aktiv.checked = true
    aendere(aktiv)

    root.querySelector<HTMLFormElement>('#runde-form')!.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }))
    await warteAufRendern()
    expect(reminder.erledigt).toBe(true)
    expect(stand.vorrat.find(posten => posten.id === 'vorrat-naehrsalz')!.mengeWert).toBeLessThan(vorratVorher)
    klicke(root.querySelector('[data-action="runde-undo"]'))
    await warteAufRendern()

    expect(stand.ereignisse.map(ereignis => ereignis.id)).toEqual(ereignisseVorher)
    expect(stand.vorrat.find(posten => posten.id === 'vorrat-naehrsalz')!.mengeWert).toBe(vorratVorher)
    expect(reminder.erledigt).toBe(false)
  })

  it('setzt einen wiederkehrenden Zugabe-Reminder weiter und stellt ihn bei Rücknahme wieder her', async () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = structuredClone(erzeugeStartdaten())
    const faelligVorher = '2026-09-01T08:00:00.000Z'
    const reminder = {
      id: 'rem-test-wiederholung',
      chargeId: 'charge-bottich-1',
      faellig: faelligVorher,
      titel: 'Hefenährsalz Portion 2 von 3',
      beschreibung: 'Am betroffenen Gefäß geben.',
      erledigt: false,
      wiederholungTage: 1,
      quelle: 'manuell' as const,
    }
    stand.reminder.push(reminder)
    new WeinbegleiterApp(root, stand, []).start()
    starteRunde(root)
    const aktiv = root.querySelector<HTMLInputElement>('[name="zugabe-naehrsalz-aktiv"]')!
    aktiv.checked = true
    aendere(aktiv)

    root.querySelector<HTMLFormElement>('#runde-form')!.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }))
    await warteAufRendern()

    expect(reminder.erledigt).toBe(false)
    expect(new Date(reminder.faellig).getTime()).toBeGreaterThan(Date.now())
    klicke(root.querySelector('[data-action="runde-undo"]'))
    await warteAufRendern()
    expect(reminder.erledigt).toBe(false)
    expect(reminder.faellig).toBe(faelligVorher)
  })

  it('speichert ohne Vorratskopplung, wenn der passende Posten fehlt', async () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = structuredClone(erzeugeStartdaten())
    stand.vorrat = stand.vorrat.filter(posten => posten.id !== 'vorrat-naehrsalz')
    const vorratVorher = structuredClone(stand.vorrat)
    new WeinbegleiterApp(root, stand, []).start()
    starteRunde(root)
    expect(root.querySelector('[data-zugabe-art="naehrsalz"] [data-runde-zugabe-vorrat]')?.textContent).toContain('Vorrat unverändert')
    const aktiv = root.querySelector<HTMLInputElement>('[name="zugabe-naehrsalz-aktiv"]')!
    aktiv.checked = true
    aendere(aktiv)

    root.querySelector<HTMLFormElement>('#runde-form')!.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }))
    await warteAufRendern()

    const zugabe = stand.ereignisse.filter(ereignis => ereignis.chargeId === 'charge-bottich-1' && ereignis.art === 'naehrsalz').at(-1)!
    expect(zugabe.vorratId).toBeUndefined()
    expect(stand.vorrat).toEqual(vorratVorher)
  })
})

describe('Messerfassung im DOM', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>'
    history.replaceState(null, '', '/')
  })

  it('erhält in Modus B die Chargenauswahl beim Wechsel der Messgröße', () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = erzeugeStartdaten()
    new WeinbegleiterApp(root, stand, []).start()

    klicke(root.querySelector('[data-action="erfassen"]'))
    klicke(root.querySelector('[data-action="mess-erfassungsmodus"][data-mode="messgroesse"]'))

    const auswahl = [...root.querySelectorAll<HTMLInputElement>('input[name="chargeIds"]')]
    expect(auswahl.length).toBeGreaterThanOrEqual(3)
    auswahl[0]!.checked = false
    aendere(auswahl[0]!)
    auswahl[1]!.checked = true
    aendere(auswahl[1]!)
    auswahl[2]!.checked = true
    aendere(auswahl[2]!)

    const messTyp = root.querySelector<HTMLSelectElement>('#mess-typ')!
    aendere(messTyp, 'ph')

    const danach = [...root.querySelectorAll<HTMLInputElement>('input[name="chargeIds"]')]
    expect(danach.filter(feld => feld.checked).map(feld => feld.value)).toEqual([auswahl[1]!.value, auswahl[2]!.value])
    expect(root.querySelector<HTMLOptionElement>('#mess-typ option[selected]')?.value).toBe('ph')
  })

  it('erzeugt in Modus A aus leeren Messfeldern keinen Datensatz', () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = erzeugeStartdaten()
    const anzahlVorher = stand.messungen.length
    new WeinbegleiterApp(root, stand, []).start()

    klicke(root.querySelector('[data-action="erfassen"]'))
    const formular = root.querySelector<HTMLFormElement>('#mess-form')!
    formular.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }))

    expect(stand.messungen).toHaveLength(anzahlVorher)
    expect(root.querySelector('#erfassen-fehler')?.textContent).toContain('mindestens einen Messwert')
  })

  it('zeigt unter Mehr den Abgleichsstand und den manuellen Knopf', () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = erzeugeStartdaten()
    new WeinbegleiterApp(root, stand, []).start()

    klicke(root.querySelector('[data-action="nav"][data-view="mehr"]'))

    expect(root.querySelector('.abgleich-zeile')?.textContent).toContain('Abgleich: noch nie')
    expect(root.querySelector('[data-action="sync-jetzt"]')?.textContent).toBe('Jetzt abgleichen')
    expect(root.querySelector('.abgleich-hinweis')?.textContent).toBe('Nicht abgeglichen')
  })
})

describe('Gefäßverwaltung im DOM', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>'
    history.replaceState(null, '', '/')
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 })
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
  })

  it('zeigt ein ab heute vorhandenes Gefäß als frei und nur künftige Lieferungen als erwartet', () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = erzeugeStartdaten()
    const heute = lokalesIsoDatum()
    const morgen = new Date()
    morgen.setDate(morgen.getDate() + 1)
    stand.behaelter.push(
      { id: 'test-heute', name: 'Testballon heute', bruttoLiter: 5, material: 'Glas', verschluss: 'Stopfen', vorhandenAb: heute },
      { id: 'test-morgen', name: 'Testballon morgen', bruttoLiter: 5, material: 'Glas', verschluss: 'Stopfen', vorhandenAb: lokalesIsoDatum(morgen) },
    )
    new WeinbegleiterApp(root, stand, []).start()

    klicke(root.querySelector('[data-action="nav"][data-view="mehr"]'))

    expect(root.querySelector('[data-behaelter-id="test-heute"] .gefaess-zustand')?.textContent).toBe('frei')
    expect(root.querySelector('[data-behaelter-id="test-morgen"] .gefaess-zustand')?.textContent).toContain('erwartet ab')
  })

  it('führt ein ausgemustertes Gefäß in keiner Zielauswahl', () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = erzeugeStartdaten()
    const quelle = stand.chargen[0]!
    quelle.phase = 'PRESS_GATE'
    quelle.phaseSeit = new Date(Date.now() - 60_000).toISOString()
    stand.messungen.push({ id: 'test-press-dichte-gefaess', chargeId: quelle.id, zeit: new Date().toISOString(), typ: 'oechsle', wert: 8, methode: 'spindel' })
    const ausgemustert = stand.behaelter.find(behaelter => behaelter.id === 'ballon-1')!
    ausgemustert.ausgemustertAm = new Date().toISOString()
    ausgemustert.ausgemustertGrund = 'Im Transport zerbrochen'
    history.replaceState(null, '', `/#gate/${quelle.id}`)
    new WeinbegleiterApp(root, stand, []).start()

    const formular = root.querySelector<HTMLFormElement>('#press-teilung-form')!
    expect(formular).not.toBeNull()
    expect(formular.querySelector('[name$="BehaelterIds"][value="ballon-1"]')).toBeNull()
  })

  it('lehnt Ausmustern ohne Grund ab', async () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = erzeugeStartdaten()
    const behaelter = stand.behaelter.find(eintrag => eintrag.id === 'ballon-1')!
    new WeinbegleiterApp(root, stand, []).start()
    klicke(root.querySelector('[data-action="nav"][data-view="mehr"]'))
    klicke(root.querySelector('[data-action="behaelter-ausmustern"][data-id="ballon-1"]'))

    root.querySelector<HTMLFormElement>('#behaelter-ausmustern-form')!.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }))
    await Promise.resolve()

    expect(behaelter.ausgemustertAm).toBeUndefined()
    expect(behaelter.ausgemustertGrund).toBeUndefined()
    expect(root.querySelector('#dialog-fehler')?.textContent).toContain('Grund ist Pflicht')
  })

  it('mustert ein Gefäß über den Absendeknopf aus und schließt den Dialog', async () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = structuredClone(erzeugeStartdaten())
    const behaelter = stand.behaelter.find(eintrag => eintrag.id === 'ballon-1')!
    new WeinbegleiterApp(root, stand, []).start()
    klicke(root.querySelector('[data-action="nav"][data-view="mehr"]'))
    klicke(root.querySelector('[data-action="behaelter-ausmustern"][data-id="ballon-1"]'))

    root.querySelector<HTMLTextAreaElement>('#ausmustern-grund')!.value = 'Im Transport zerbrochen'
    klicke(root.querySelector('#behaelter-ausmustern-form button[type="submit"]'))
    await warteAufRendern()

    expect(behaelter.ausgemustertGrund).toBe('Im Transport zerbrochen')
    expect(behaelter.ausgemustertAm).toBeDefined()
    expect(root.querySelector('#behaelter-ausmustern-form')).toBeNull()
    expect(root.querySelector('[role="dialog"]')).toBeNull()

    klicke(root.querySelector('[data-action="behaelter-zurueckholen"][data-id="ballon-1"]'))
    await warteAufRendern()
    expect(behaelter.ausgemustertAm).toBeUndefined()
    expect(behaelter.ausgemustertGrund).toBeUndefined()
  })

  it('legt ein Gefäß an und bearbeitet seine Stammdaten', async () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = erzeugeStartdaten()
    new WeinbegleiterApp(root, stand, []).start()
    klicke(root.querySelector('[data-action="nav"][data-view="mehr"]'))
    klicke(root.querySelector('[data-action="behaelter-neu"]'))
    root.querySelector<HTMLInputElement>('#behaelter-name')!.value = 'Testballon'
    root.querySelector<HTMLInputElement>('#behaelter-liter')!.value = '7,5'
    root.querySelector<HTMLInputElement>('#behaelter-material')!.value = 'Glas'
    root.querySelector<HTMLInputElement>('#behaelter-verschluss')!.value = 'Stopfen'
    klicke(root.querySelector('#behaelter-verwalten-form button[type="submit"]'))
    await warteAufRendern()

    const angelegt = stand.behaelter.find(behaelter => behaelter.name === 'Testballon')!
    expect(angelegt.bruttoLiter).toBe(7.5)
    expect(root.querySelector('#behaelter-verwalten-form')).toBeNull()
    klicke(root.querySelector(`[data-action="behaelter-bearbeiten"][data-id="${angelegt.id}"]`))
    root.querySelector<HTMLInputElement>('#behaelter-name')!.value = 'Testballon groß'
    root.querySelector<HTMLInputElement>('#behaelter-liter')!.value = '8'
    klicke(root.querySelector('#behaelter-verwalten-form button[type="submit"]'))
    await warteAufRendern()

    expect(angelegt.name).toBe('Testballon groß')
    expect(angelegt.bruttoLiter).toBe(8)
  })

  it('entfernt bei Angekommen das erwartete Lieferdatum', async () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = erzeugeStartdaten()
    const behaelter = stand.behaelter.find(eintrag => eintrag.id === 'ballon-klein-1')!
    new WeinbegleiterApp(root, stand, []).start()
    klicke(root.querySelector('[data-action="nav"][data-view="mehr"]'))

    klicke(root.querySelector('[data-action="behaelter-angekommen"][data-id="ballon-klein-1"]'))
    await warteAufRendern()

    expect(behaelter.vorhandenAb).toBeUndefined()
    expect(root.querySelector('[data-behaelter-id="ballon-klein-1"] .gefaess-zustand')?.textContent).toBe('frei')
  })

  it('löst einen fälligen Liefertermin mit vorausgewählter Gefäßliste ein', async () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = erzeugeStartdaten()
    const heute = lokalesIsoDatum()
    const angekommen = stand.behaelter.find(behaelter => behaelter.id === 'ballon-3')!
    const nichtAngekommen = stand.behaelter.find(behaelter => behaelter.id === 'ballon-4')!
    angekommen.vorhandenAb = heute
    nichtAngekommen.vorhandenAb = heute
    const reminder = stand.reminder.find(eintrag => eintrag.id === 'rem-ballons')!
    const faellig = new Date()
    faellig.setHours(0, 0, 0, 0)
    reminder.faellig = faellig.toISOString()
    reminder.beschreibung = 'Zwei Gärballons werden heute erwartet.'
    new WeinbegleiterApp(root, stand, []).start()
    klicke(root.querySelector('[data-action="nav"][data-view="termine"]'))

    klicke(root.querySelector('[data-action="reminder-toggle"][data-id="rem-ballons"]'))
    const formular = root.querySelector<HTMLFormElement>('#lieferung-erledigen-form')!
    const auswahl = [...formular.querySelectorAll<HTMLInputElement>('input[name="behaelterIds"]')]
    const erwarteteIds = stand.behaelter.filter(behaelter => behaelter.vorhandenAb && behaelter.vorhandenAb <= heute).map(behaelter => behaelter.id).sort()
    expect(auswahl.map(feld => feld.value).sort()).toEqual(erwarteteIds)
    expect(auswahl.every(feld => feld.checked)).toBe(true)
    auswahl.find(feld => feld.value === nichtAngekommen.id)!.checked = false

    formular.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }))
    await warteAufRendern()

    expect(angekommen.vorhandenAb).toBeUndefined()
    expect(nichtAngekommen.vorhandenAb).toBe(heute)
    expect(reminder.erledigt).toBe(true)
  })
})

describe('Wiki-Formular im DOM', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>'
    history.replaceState(null, '', '/')
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 })
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
  })

  it('speichert eine Wiki-Seite über den Absendeknopf', async () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = structuredClone(erzeugeStartdaten())
    new WeinbegleiterApp(root, stand, []).start()
    klicke(root.querySelector('[data-action="nav"][data-view="mehr"]'))
    klicke(root.querySelector('[data-action="nav"][data-view="wiki"]'))
    klicke(root.querySelector('[data-action="wiki-neu"]'))
    root.querySelector<HTMLInputElement>('#wiki-titel-feld')!.value = 'Klicktest'
    root.querySelector<HTMLInputElement>('#wiki-tags-feld')!.value = 'Test, Formular'
    root.querySelector<HTMLTextAreaElement>('#wiki-inhalt')!.value = '# Per Klick gespeichert'

    klicke(root.querySelector('#wiki-form button[type="submit"]'))
    await warteAufRendern()

    const seite = stand.wiki.find(eintrag => eintrag.titel === 'Klicktest')
    expect(seite).toMatchObject({ tags: ['Test', 'Formular'], inhalt: '# Per Klick gespeichert' })
    expect(root.querySelector('#wiki-form')).toBeNull()
    expect(root.dataset.ansicht).toBe('wiki-seite')
  })
})

describe('Formularfeldnamen im DOM', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>'
    history.replaceState(null, '', '/')
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 })
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
  })

  it('verdeckt in keinem gerenderten Formular eine HTMLFormElement-Eigenschaft', () => {
    const formularEigenschaften = new Set<string>()
    let ebene: object | null = document.createElement('form')
    while (ebene) {
      Object.getOwnPropertyNames(ebene).forEach(eigenschaft => formularEigenschaften.add(eigenschaft))
      ebene = Object.getPrototypeOf(ebene) as object | null
    }
    const gerenderteFormulare = new Set<string>()
    const pruefeFormulare = (root: HTMLElement): void => {
      root.querySelectorAll<HTMLFormElement>('form').forEach(formular => {
        const formularId = formular.getAttribute('id') ?? '(Formular ohne ID)'
        gerenderteFormulare.add(formularId)
        formular.querySelectorAll<HTMLElement>('[name]').forEach(feld => {
          const feldname = feld.getAttribute('name')!
          expect(formularEigenschaften.has(feldname), `${formularId}: name="${feldname}" verdeckt eine Formulareigenschaft`).toBe(false)
        })
      })
    }
    const starteAnsicht = (hash: string, stand = structuredClone(erzeugeStartdaten())): HTMLElement => {
      document.body.innerHTML = '<div id="app"></div>'
      history.replaceState(null, '', `/${hash}`)
      const root = document.querySelector<HTMLElement>('#app')!
      new WeinbegleiterApp(root, stand, []).start()
      return root
    }

    let stand = structuredClone(erzeugeStartdaten())
    let root = starteAnsicht('#runde', stand)
    pruefeFormulare(root)

    const chargeId = stand.chargen[0]!.id
    root = starteAnsicht(`#charge/${chargeId}`, stand)
    klicke(root.querySelector('[data-action="charge-tab"][data-tab="gefaess"]'))
    pruefeFormulare(root)
    klicke(root.querySelector('[data-action="erfassen"]'))
    pruefeFormulare(root)
    klicke(root.querySelector('[data-action="mess-erfassungsmodus"][data-mode="messgroesse"]'))
    pruefeFormulare(root)
    klicke(root.querySelector('[data-action="erfassen-modus"][data-mode="ereignis"]'))
    pruefeFormulare(root)

    const messung = stand.messungen.find(eintrag => stand.chargen.some(charge => charge.id === eintrag.chargeId))!
    root = starteAnsicht(`#charge/${messung.chargeId}`, stand)
    klicke(root.querySelector('[data-action="charge-tab"][data-tab="messungen"]'))
    klicke(root.querySelector(`[data-action="messung-bearbeiten"][data-id="${messung.id}"]`))
    pruefeFormulare(root)

    const ereignis = stand.ereignisse.find(eintrag => stand.chargen.some(charge => charge.id === eintrag.chargeId))!
    root = starteAnsicht(`#charge/${ereignis.chargeId}`, stand)
    klicke(root.querySelector('[data-action="charge-tab"][data-tab="ereignisse"]'))
    klicke(root.querySelector(`[data-action="ereignis-bearbeiten"][data-id="${ereignis.id}"]`))
    pruefeFormulare(root)

    root = starteAnsicht(`#charge/${chargeId}`, stand)
    klicke(root.querySelector('[data-action="nav"][data-view="rechner"]'))
    pruefeFormulare(root)
    root = starteAnsicht('', stand)
    klicke(root.querySelector('[data-action="nav"][data-view="umverteilen"]'))
    pruefeFormulare(root)

    root = starteAnsicht('#termine', stand)
    pruefeFormulare(root)
    const heute = lokalesIsoDatum()
    const lieferStand = structuredClone(erzeugeStartdaten())
    const lieferReminder = lieferStand.reminder.find(eintrag => eintrag.id === 'rem-ballons')!
    const faellig = new Date()
    faellig.setHours(0, 0, 0, 0)
    lieferReminder.faellig = faellig.toISOString()
    lieferReminder.erledigt = false
    lieferReminder.beschreibung = 'Zwei Gärballons werden heute erwartet.'
    lieferStand.behaelter.find(eintrag => eintrag.id === 'ballon-3')!.vorhandenAb = heute
    lieferStand.behaelter.find(eintrag => eintrag.id === 'ballon-4')!.vorhandenAb = heute
    root = starteAnsicht('', lieferStand)
    klicke(root.querySelector('[data-action="nav"][data-view="termine"]'))
    klicke(root.querySelector('[data-action="reminder-toggle"][data-id="rem-ballons"]'))
    expect(root.querySelector('#lieferung-erledigen-form')).not.toBeNull()
    pruefeFormulare(root)

    root = starteAnsicht('#wiki', stand)
    klicke(root.querySelector('[data-action="wiki-neu"]'))
    pruefeFormulare(root)

    root = starteAnsicht('#mehr', stand)
    pruefeFormulare(root)
    klicke(root.querySelector('[data-action="behaelter-neu"]'))
    pruefeFormulare(root)
    klicke(root.querySelector('[data-action="dialog-schliessen"]'))
    klicke(root.querySelector('[data-action="behaelter-ausmustern"]'))
    pruefeFormulare(root)

    const gateStand = structuredClone(erzeugeStartdaten())
    const gateCharge = gateStand.chargen[0]!
    gateCharge.phase = 'PRESS_GATE'
    gateStand.messungen = gateStand.messungen.filter(eintrag => eintrag.chargeId !== gateCharge.id || !['oechsle', 'sg'].includes(eintrag.typ))
    root = starteAnsicht(`#gate/${gateCharge.id}`, gateStand)
    pruefeFormulare(root)

    const pressStand = structuredClone(erzeugeStartdaten())
    const pressCharge = pressStand.chargen[0]!
    pressCharge.phase = 'PRESS_GATE'
    pressCharge.phaseSeit = '2026-09-04T08:00:00+02:00'
    pressStand.messungen.push({ id: 'test-formularnamen-press-dichte', chargeId: pressCharge.id, zeit: '2026-09-04T08:05:00+02:00', typ: 'oechsle', wert: 8, methode: 'spindel' })
    root = starteAnsicht(`#gate/${pressCharge.id}`, pressStand)
    pruefeFormulare(root)

    expect([...gerenderteFormulare].sort()).toEqual([
      'behaelter-ausmustern-form',
      'behaelter-verwalten-form',
      'ereignis-bearbeiten-form',
      'ereignis-form',
      'gate-mess-form',
      'gefaess-form',
      'klima-form',
      'lieferung-erledigen-form',
      'mess-form',
      'messung-bearbeiten-form',
      'press-teilung-form',
      'rechner-form',
      'reminder-form',
      'runde-form',
      'sensor-form',
      'umverteilen-form',
      'wiki-form',
    ])
  })
})

describe('Press-Gate im DOM', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>'
    history.replaceState(null, '', '/')
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 })
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
  })

  it('stellt eine unbekannte Prüfung als Frage mit direktem Messfeld dar', () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = erzeugeStartdaten()
    const quelle = stand.chargen[0]!
    quelle.phase = 'PRESS_GATE'
    stand.messungen = stand.messungen.filter(messung => messung.chargeId !== quelle.id || !['oechsle', 'sg'].includes(messung.typ))
    history.replaceState(null, '', `/#gate/${quelle.id}`)
    new WeinbegleiterApp(root, stand, []).start()

    expect(root.querySelector('[data-gate-open] h2')?.textContent).toMatch(/\?$/)
    expect(root.querySelector('.gate-status')?.textContent).toBe('Noch offen')
    expect(root.querySelector('#gate-mess-form')).not.toBeNull()
    expect(root.querySelector('.fehlerbox')).toBeNull()
  })

  it('legt fünf Vorlauf-Chargen und eine Presswein-Charge in zwei Losen an', async () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = structuredClone(erzeugeStartdaten())
    const quelle = stand.chargen[0]!
    quelle.phase = 'PRESS_GATE'
    quelle.phaseSeit = '2026-09-04T08:00:00+02:00'
    stand.messungen.push({ id: 'test-press-dichte', chargeId: quelle.id, zeit: '2026-09-04T08:05:00+02:00', typ: 'oechsle', wert: 8, methode: 'spindel' })
    history.replaceState(null, '', `/#gate/${quelle.id}`)
    new WeinbegleiterApp(root, stand, []).start()

    const formular = root.querySelector<HTMLFormElement>('#press-teilung-form')!
    expect(formular).not.toBeNull()
    aendere(formular.querySelector<HTMLInputElement>('[name="vorlaufVolumen"]')!, '24,5')
    for (const nr of [1, 2, 3, 4, 5]) klicke(formular.querySelector(`[name="vorlaufBehaelterIds"][value="ballon-${nr}"]`))
    aendere(formular.querySelector<HTMLInputElement>('[name="pressweinVolumen"]')!, '4,9')
    klicke(formular.querySelector('[name="pressweinBehaelterIds"][value="ballon-6"]'))

    klicke(formular.querySelector('button[type="submit"]'))
    await warteAufRendern()

    const kinder = stand.chargen.filter(charge => charge.herkunftIds?.includes(quelle.id))
    expect(stand.chargen.filter(charge => charge.typ === 'maische').every(charge => charge.archiviert)).toBe(true)
    expect(kinder.filter(charge => charge.los === 'Vorlauf 2026')).toHaveLength(5)
    expect(kinder.filter(charge => charge.los === 'Presswein 2026')).toHaveLength(1)
    expect(kinder.every(charge => charge.phase === 'NACHGAERUNG')).toBe(true)
    expect(kinder.every(charge => charge.name === `${charge.los} · ${stand.behaelter.find(behaelter => behaelter.id === charge.behaelterId)?.name}`)).toBe(true)
    expect(kinder.every(charge => charge.herkunftIds?.length === 4 && charge.volumenHistorie?.length === 1)).toBe(true)
  })

  it('speichert 5,0 L Presswein im 5-L-Ballon und dokumentiert den Rest als Auffüllflasche', async () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = structuredClone(erzeugeStartdaten())
    const quelle = stand.chargen[0]!
    quelle.phase = 'PRESS_GATE'
    quelle.phaseSeit = '2026-09-04T08:00:00+02:00'
    stand.messungen.push({ id: 'test-press-dichte-echte-liter', chargeId: quelle.id, zeit: '2026-09-04T08:05:00+02:00', typ: 'oechsle', wert: 8, methode: 'spindel' })
    history.replaceState(null, '', `/#gate/${quelle.id}`)
    new WeinbegleiterApp(root, stand, []).start()

    const formular = root.querySelector<HTMLFormElement>('#press-teilung-form')!
    aendere(formular.querySelector<HTMLInputElement>('[name="vorlaufVolumen"]')!, '24,5')
    for (const nr of [1, 2, 3, 4, 5]) klicke(formular.querySelector(`[name="vorlaufBehaelterIds"][value="ballon-${nr}"]`))
    aendere(formular.querySelector<HTMLInputElement>('[name="pressweinVolumen"]')!, '4,9')
    klicke(formular.querySelector('[name="pressweinBehaelterIds"][value="ballon-6"]'))
    aendere(formular.querySelector<HTMLInputElement>('[name="pressweinFuellLiter:ballon-6"]')!, '5,0')

    klicke(formular.querySelector('button[type="submit"]'))
    expect(formular.querySelector('#erfassen-fehler')?.textContent).toContain('Presswein: Die eingetragenen Gefäßmengen')
    expect(formular.querySelector('#erfassen-fehler')?.textContent).toContain('überschreiten das Gesamtvolumen von 4,90 L')

    aendere(formular.querySelector<HTMLInputElement>('[name="pressweinVolumen"]')!, '6,5')
    aendere(formular.querySelector<HTMLInputElement>('[name="pressweinFuellLiter:ballon-6"]')!, '5,0')
    klicke(formular.querySelector('button[type="submit"]'))
    await warteAufRendern()

    const presswein = stand.chargen.find(charge => charge.typ === 'presswein')!
    expect(presswein.fuellLiter).toBe(5)
    expect(presswein.volumenHistorie?.[0]?.anlass).toContain('Auffüllflasche 1,5 L')
    expect(stand.ereignisse.find(ereignis => ereignis.art === 'pressen')?.mengeWert).toBe(31)
    expect(stand.chargen.filter(charge => charge.typ === 'maische').every(charge => charge.archiviert)).toBe(true)
  })

  it('deaktiviert ein beim Vorlauf gewähltes Gefäß sofort beim Presswein', () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = structuredClone(erzeugeStartdaten())
    const quelle = stand.chargen[0]!
    quelle.phase = 'PRESS_GATE'
    quelle.phaseSeit = '2026-09-04T08:00:00+02:00'
    stand.messungen.push({ id: 'test-press-dichte-konflikt', chargeId: quelle.id, zeit: '2026-09-04T08:05:00+02:00', typ: 'oechsle', wert: 8, methode: 'spindel' })
    history.replaceState(null, '', `/#gate/${quelle.id}`)
    new WeinbegleiterApp(root, stand, []).start()

    const vorlauf = root.querySelector<HTMLInputElement>('[name="vorlaufBehaelterIds"][value="ballon-1"]')!
    const presswein = root.querySelector<HTMLInputElement>('[name="pressweinBehaelterIds"][value="ballon-1"]')!
    klicke(vorlauf)

    expect(presswein.disabled).toBe(true)
    expect(presswein.closest('label')?.textContent).toContain('beim Vorlauf gewählt')

    klicke(vorlauf)
    klicke(presswein)
    expect(vorlauf.disabled).toBe(true)
    expect(vorlauf.closest('label')?.textContent).toContain('beim Presswein gewählt')
  })
})

function abstichStand(typen: Array<'vorlauf' | 'presswein'>, volumenGesamt: number, mitPh = false) {
  const stand = erzeugeStartdaten()
  const los = 'Vorlauf 2026'
  stand.behaelter = typen.map((_, index) => ({ id: `test-ballon-${index + 1}`, name: `Ballon ${index + 1}`, bruttoLiter: 5, material: 'Glas', verschluss: 'Stopfen', regalPosition: index + 1 }))
  stand.behaelter.push({ id: 'test-ballon-klein', name: 'Ballon klein', bruttoLiter: 3, material: 'Glas', verschluss: 'Stopfen', regalPosition: 99 })
  stand.chargen = typen.map((typ, index) => ({
    id: `test-charge-${index + 1}`, jahrgang: 2026, name: `${los} · Ballon ${index + 1}`, typ, los,
    phase: 'GAERENDE_GATE', phaseSeit: '2026-09-26T08:00:00.000Z', startdatum: '2026-09-09T08:00:00.000Z',
    behaelterId: `test-ballon-${index + 1}`, fuellLiter: volumenGesamt / typen.length,
    volumenHistorie: [{ zeit: '2026-09-09T08:00:00.000Z', fuellLiter: volumenGesamt / typen.length, behaelterId: `test-ballon-${index + 1}`, anlass: 'Pressen' }],
    gesperrt: false, isoliert: false,
  }))
  stand.messungen = [
    { id: `${stand.chargen[0]!.id}-d1`, chargeId: stand.chargen[0]!.id, zeit: '2026-09-23T08:00:00.000Z', typ: 'oechsle' as const, wert: -4, methode: 'spindel' as const },
    { id: `${stand.chargen[0]!.id}-d2`, chargeId: stand.chargen[0]!.id, zeit: '2026-09-26T08:00:00.000Z', typ: 'oechsle' as const, wert: -4, methode: 'spindel' as const },
  ]
  if (mitPh) stand.messungen.push({ id: 'test-ph', chargeId: stand.chargen[0]!.id, zeit: '2026-09-26T09:00:00.000Z', typ: 'ph', wert: 3.28 })
  stand.ereignisse = []
  return stand
}

async function fuehreAbstichBisZumSpeichern(root: HTMLElement, abstichZeit?: string): Promise<void> {
  klicke(root.querySelector('[data-action="abstich-start"]'))
  if (abstichZeit) aendere(root.querySelector<HTMLInputElement>('#abstich-zeit')!, abstichZeit)
  let weiter = root.querySelector<HTMLButtonElement>('[data-action="abstich-weiter"]:not([disabled])')
  while (weiter) {
    const pruefungVorher = root.querySelector('[data-abstich-check]')?.getAttribute('data-abstich-check')
    klicke(weiter)
    expect(root.querySelector('[data-abstich-check]')?.getAttribute('data-abstich-check')).not.toBe(pruefungVorher)
    weiter = root.querySelector<HTMLButtonElement>('[data-action="abstich-weiter"]:not([disabled])')
  }
  klicke(root.querySelector('[data-action="abstich-abgekuehlt"]'))
  const senden = root.querySelector<HTMLButtonElement>('#abstich-form button[type="submit"]')!
  const pruefstand = [...root.querySelectorAll<HTMLElement>('.gate-fortschritt i')].map(eintrag => eintrag.className || 'offen').join(', ')
  expect(senden.disabled, `${root.querySelector('.gate-frage')?.textContent ?? 'Abstichprüfung fehlt'} [${pruefstand}]`).toBe(false)
  klicke(senden)
  await warteAufRendern()
}

describe('Ausbau im DOM', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>'
    history.replaceState(null, '', '/')
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 })
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
  })

  it('führt beim Abstich fünf Chargen weiter und lässt den 3-L-Ballon frei', async () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = abstichStand(['vorlauf', 'vorlauf', 'vorlauf', 'vorlauf', 'vorlauf'], 27.73)
    history.replaceState(null, '', `/#charge/${stand.chargen[0]!.id}`)
    new WeinbegleiterApp(root, stand, []).start()
    const idsVorher = stand.chargen.map(charge => charge.id)

    await fuehreAbstichBisZumSpeichern(root)

    const aktiv = stand.chargen.filter(charge => !charge.archiviert)
    expect(stand.chargen).toHaveLength(5)
    expect(aktiv.map(charge => charge.id)).toEqual(idsVorher)
    expect(aktiv.every(charge => charge.phase === 'AUSBAU')).toBe(true)
    expect(aktiv.some(charge => charge.behaelterId === 'test-ballon-klein')).toBe(false)
    expect(stand.messungen.filter(messung => messung.typ === 'fuellstand' && messung.text === 'im Hals')).toHaveLength(5)
  })

  it('wählt nur ausbautaugliche Gefäße des Loses vor und kennzeichnet Gärbottiche', () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = abstichStand(['vorlauf'], 5)
    stand.behaelter.push({ id: 'test-gaerbottich', name: 'Gärbottich', bruttoLiter: 20, material: 'Kunststoff', verschluss: 'Deckel', regalPosition: 100 })
    history.replaceState(null, '', `/#charge/${stand.chargen[0]!.id}`)
    new WeinbegleiterApp(root, stand, []).start()

    klicke(root.querySelector('[data-action="abstich-start"]'))

    expect(root.querySelector<HTMLInputElement>('[name="abstichZiele"][value="test-ballon-1"]')?.checked).toBe(true)
    expect(root.querySelector<HTMLInputElement>('[name="abstichZiele"][value="test-ballon-klein"]')?.checked).toBe(false)
    const gaerbottich = root.querySelector<HTMLInputElement>('[name="abstichZiele"][value="test-gaerbottich"]')!
    expect(gaerbottich.checked).toBe(false)
    expect(gaerbottich.closest('label')?.textContent).toContain('nur Zwischengefäß')
  })

  it('zeigt Füllliter unter Heute und im Kopf der Chargenseite', () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = abstichStand(['vorlauf'], 5.3)
    new WeinbegleiterApp(root, stand, []).start()

    const karte = root.querySelector<HTMLElement>(`[data-action="charge"][data-id="${stand.chargen[0]!.id}"]`)!
    expect(karte.textContent).toContain('5,3 L')
    expect(karte.textContent).not.toContain('Menge offen')

    klicke(karte)
    expect(root.querySelector('.charge-meta')?.textContent).toContain('5,3 L')
    expect(root.querySelector('.charge-meta')?.textContent).not.toContain('Menge offen')
  })

  it('blockiert einen Abstich, der Presswein und Vorlauf mischt', () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = abstichStand(['vorlauf', 'presswein'], 10)
    history.replaceState(null, '', `/#charge/${stand.chargen[0]!.id}`)
    new WeinbegleiterApp(root, stand, []).start()

    klicke(root.querySelector('[data-action="abstich-start"]'))
    klicke(root.querySelector('[data-action="abstich-weiter"]'))

    expect(root.querySelector('[data-abstich-check="abstich-getrennt"]')?.textContent).toContain('Presswein und Vorlauf würden zusammenlaufen')
    expect(root.querySelector<HTMLButtonElement>('#abstich-form button[type="submit"]')?.disabled).toBe(true)
    expect(stand.chargen.every(charge => !charge.archiviert)).toBe(true)
  })

  it('speichert und zeigt eine Dichtemessung unter dem Skalenende', async () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = structuredClone(erzeugeStartdaten())
    new WeinbegleiterApp(root, stand, []).start()
    starteRunde(root)

    klicke(root.querySelector('[name="grenze-oechsle"]'))
    klicke(root.querySelector('#runde-form button[type="submit"]'))
    await warteAufRendern()

    const messung = stand.messungen.filter(eintrag => eintrag.chargeId === stand.chargen[0]!.id && eintrag.typ === 'oechsle').at(-1)!
    expect(messung).toMatchObject({ wert: -3, grenze: 'unter' })
    klicke(root.querySelector('[data-action="runde-abbrechen"]'))
    klicke(root.querySelector(`[data-action="charge"][data-id="${stand.chargen[0]!.id}"]`))
    klicke(root.querySelector('[data-action="charge-tab"][data-tab="messungen"]'))
    expect(root.querySelector('.protokoll-liste')?.textContent).toContain('< −3 °Oe')
  })

  it('zeigt nach dem Abstich für 5,3 L bei pH 3,28 genau 16,8 ml Stammlösung', async () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = abstichStand(['vorlauf'], 5.58, true)
    stand.behaelter = stand.behaelter.filter(behaelter => behaelter.id === 'test-ballon-1')
    history.replaceState(null, '', `/#charge/${stand.chargen[0]!.id}`)
    new WeinbegleiterApp(root, stand, []).start()

    await fuehreAbstichBisZumSpeichern(root)

    expect(root.querySelector('.schwefel-gefaess .schwefel-menge')?.textContent).toContain('16,8 ml')
    klicke(root.querySelector('#abstich-schwefel-form button[type="submit"]'))
    await warteAufRendern()
    expect(stand.ereignisse.find(ereignis => ereignis.art === 'schwefeln')).toMatchObject({ stoff: 'Kaliumpyrosulfit', mengeWert: 0.168, mengeEinheit: 'g' })
  })

  it('speichert für die Schwefelung einen änderbaren eigenen Zeitpunkt', async () => {
    const root = document.querySelector<HTMLElement>('#app')!
    const stand = abstichStand(['vorlauf'], 5.58, true)
    stand.behaelter = stand.behaelter.filter(behaelter => behaelter.id === 'test-ballon-1')
    history.replaceState(null, '', `/#charge/${stand.chargen[0]!.id}`)
    new WeinbegleiterApp(root, stand, []).start()

    await fuehreAbstichBisZumSpeichern(root, '2026-09-26T08:00')

    const schwefelZeit = root.querySelector<HTMLInputElement>('#abstich-schwefel-zeit')!
    expect(schwefelZeit.value).toBe('2026-09-26T08:00')
    aendere(schwefelZeit, '2026-10-04T10:15')
    klicke(root.querySelector('#abstich-schwefel-form button[type="submit"]'))
    await warteAufRendern()

    expect(stand.ereignisse.find(ereignis => ereignis.art === 'abstich')?.zeit).toBe(new Date('2026-09-26T08:00').toISOString())
    expect(stand.ereignisse.find(ereignis => ereignis.art === 'schwefeln')?.zeit).toBe(new Date('2026-10-04T10:15').toISOString())
  })
})

describe('H12 Keller und Kontrolle über Klicks', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>'
    history.replaceState(null, '', '/')
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1180 })
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
  })

  function kellerStand() {
    const stand = abstichStand(['vorlauf', 'vorlauf', 'vorlauf', 'vorlauf', 'vorlauf'], 26.5, true)
    stand.reminder = []
    for (const charge of stand.chargen) {
      charge.phase = 'AUSBAU'
      charge.phaseSeit = '2026-10-09T10:00:00.000Z'
      charge.kopfraumLiter = 0
      stand.messungen.push({ id: `fuell-${charge.id}`, chargeId: charge.id, zeit: charge.phaseSeit, typ: 'fuellstand', wert: null, text: 'im Hals' })
    }
    return stand
  }

  function oeffneKontrolle(stand = kellerStand()) {
    const root = document.querySelector<HTMLElement>('#app')!
    new WeinbegleiterApp(root, stand, []).start()
    klicke(root.querySelector('.regal [data-action="keller-kontrolle"]'))
    return { root, stand }
  }

  it('zeigt nach echtem H10-Abstich fünf gefüllte und ein leeres Gefäß auf Heute', async () => {
    const stand = abstichStand(['vorlauf', 'vorlauf', 'vorlauf', 'vorlauf', 'vorlauf'], 27.73)
    const root = document.querySelector<HTMLElement>('#app')!
    history.replaceState(null, '', `/#charge/${stand.chargen[0]!.id}`)
    new WeinbegleiterApp(root, stand, []).start()
    await fuehreAbstichBisZumSpeichern(root)
    klicke(root.querySelector('[data-action="nav"][data-view="heute"]'))
    expect(root.querySelectorAll('.regal-ballon.befuellt')).toHaveLength(5)
    expect(root.querySelectorAll('.regal-ballon.leer')).toHaveLength(1)
    expect(root.querySelector('.gaerkurve')).toBeNull()
    expect(root.querySelector('.los-karte')?.textContent).toContain('bestätigt')
    klicke(root.querySelector('.regal-ballon.befuellt'))
    expect(root.querySelector('#runde-titel')?.textContent).toBe('Ausbau-Kontrolle')
  })

  it.each([['darunter', 'orange'], ['an der Schulter', 'yellow']])('speichert Füllstand %s und zeigt den %s Befund der Regelengine', async (wert, ampel) => {
    const { root, stand } = oeffneKontrolle()
    klicke(root.querySelector(`[data-action="kontroll-wahl"][data-wert="${wert}"]`))
    klicke(root.querySelector('#runde-form button[type="submit"]'))
    await warteAufRendern()
    expect(stand.messungen.at(-1)).toMatchObject({ typ: 'fuellstand', text: wert })
    expect(root.querySelector(`.runden-befund.befund-${ampel}`)).not.toBeNull()
    klicke(root.querySelector('[data-action="runde-undo"]'))
    await warteAufRendern()
    expect(stand.messungen.at(-1)?.text).toBe('im Hals')
  })

  it('protokolliert nachgefülltes Gärröhrchen und nimmt das Ereignis wieder zurück', async () => {
    const { root, stand } = oeffneKontrolle()
    klicke(root.querySelector('[data-action="kontroll-roehrchen"][data-wert="nachgefüllt"]'))
    klicke(root.querySelector('#runde-form button[type="submit"]'))
    await warteAufRendern()
    expect(stand.ereignisse.at(-1)).toMatchObject({ art: 'kontrolle', stoff: 'Gärröhrchen', begruendung: 'Gärröhrchen nachgefüllt.' })
    klicke(root.querySelector('[data-action="runde-undo"]'))
    await warteAufRendern()
    expect(stand.ereignisse).toHaveLength(0)
  })

  it('sperrt die Schwefel-Kachel ohne Gärende und prüft das Gate auch beim Speichern', async () => {
    const stand = kellerStand()
    stand.messungen = stand.messungen.filter(m => m.typ !== 'oechsle')
    const { root } = oeffneKontrolle(stand)
    const zugabe = root.querySelector<HTMLInputElement>('[name="zugabe-schwefeln-aktiv"]')!
    expect(zugabe.disabled).toBe(true)
    expect(root.querySelector('#schwefel-sperre')?.textContent).toContain('weniger als zwei Dichtemessungen')
    zugabe.disabled = false
    klicke(zugabe)
    klicke(root.querySelector('#runde-form button[type="submit"]'))
    await warteAufRendern()
    expect(root.querySelector('#erfassen-fehler')?.textContent).toContain('Schwefel gesperrt')
    expect(stand.ereignisse).toHaveLength(0)
  })

  it('speichert in der Kontrolle 16 ml statt des Vorschlags 16,8 ml und bucht 0,16 g Vorrat', async () => {
    const { root, stand } = oeffneKontrolle()
    const vorrat = stand.vorrat.find(p => p.id === 'vorrat-kps')!
    const vorher = vorrat.mengeWert
    const menge = root.querySelector<HTMLInputElement>('[name="zugabe-schwefeln-menge"]')!
    expect(menge.value).toBe('16,8')
    aendere(menge, '16')
    klicke(root.querySelector('[name="zugabe-schwefeln-aktiv"]'))
    klicke(root.querySelector('#runde-form button[type="submit"]'))
    await warteAufRendern()
    expect(stand.ereignisse.at(-1)).toMatchObject({ art: 'schwefeln', mengeWert: 0.16, mengeEinheit: 'g' })
    expect(stand.ereignisse.at(-1)?.begruendung).toContain('Vorschlag 16,8 ml, gegeben 16 ml')
    expect(vorrat.mengeWert).toBeCloseTo(vorher - 0.16)
    klicke(root.querySelector('[data-action="runde-undo"]'))
    await warteAufRendern()
    expect(vorrat.mengeWert).toBeCloseTo(vorher)
  })

  it('speichert auch im Abstich-Fluss die geänderten 16 ml', async () => {
    const stand = abstichStand(['vorlauf'], 5.58, true)
    stand.behaelter = stand.behaelter.filter(b => b.id === 'test-ballon-1')
    const root = document.querySelector<HTMLElement>('#app')!
    history.replaceState(null, '', `/#charge/${stand.chargen[0]!.id}`)
    new WeinbegleiterApp(root, stand, []).start()
    await fuehreAbstichBisZumSpeichern(root)
    aendere(root.querySelector<HTMLInputElement>('.schwefel-menge input')!, '16')
    klicke(root.querySelector('#abstich-schwefel-form button[type="submit"]'))
    await warteAufRendern()
    expect(stand.ereignisse.at(-1)).toMatchObject({ art: 'schwefeln', mengeWert: 0.16, mengeEinheit: 'g' })
    expect(stand.ereignisse.at(-1)?.begruendung).toContain('Vorschlag 16,8 ml, gegeben 16 ml')
  })

  it('zeigt Gärung oberhalb des Kellers und erhält den Gärverlauf über die Charge', () => {
    const stand = kellerStand()
    stand.chargen.push({ ...stand.chargen[0]!, id: 'oktober', los: 'Oktoberlese', name: 'Oktoberlese', phase: 'AKTIVE_GAERUNG', behaelterId: undefined })
    stand.messungen.push({ id: 'okt-oe', chargeId: 'oktober', typ: 'oechsle', wert: 55, zeit: '2026-10-10T10:00:00Z' })
    const root = document.querySelector<HTMLElement>('#app')!
    new WeinbegleiterApp(root, stand, []).start()
    expect(root.querySelector('.keller-gaerung')?.nextElementSibling?.classList.contains('keller-seite')).toBe(true)
    klicke(root.querySelector('.los-karte [data-action="charge"]'))
    expect(root.querySelector('.gaerkurve')).not.toBeNull()
  })

  it('zeigt Loswerte, Grenzdichte, reale Termine und nur Klimawerte der letzten sieben Tage', () => {
    const stand = kellerStand()
    const jetzt = new Date()
    const letzte = new Date(jetzt.getTime() - 864e5).toISOString()
    stand.messungen.push({ id: 'grenze', chargeId: stand.chargen[0]!.id, typ: 'oechsle', wert: -3, grenze: 'unter', zeit: letzte })
    stand.ereignisse.push({ id: 's', chargeId: stand.chargen[0]!.id, art: 'schwefeln', stoff: 'Kaliumpyrosulfit', mengeWert: 0.16, mengeEinheit: 'g', zeit: letzte, begruendung: 'Stammlösung' })
    stand.klima = [
      { id: 'alt', zeit: new Date(jetzt.getTime() - 8 * 864e5).toISOString(), temperatur: 30, quelle: 'sensor' },
      { id: 'min', zeit: letzte, temperatur: 19, quelle: 'sensor' },
      { id: 'aktuell', zeit: jetzt.toISOString(), temperatur: 20, quelle: 'sensor' },
    ]
    const root = document.querySelector<HTMLElement>('#app')!
    new WeinbegleiterApp(root, stand, []).start()
    expect(root.querySelector('.los-karte')?.textContent).toContain('< −3 °Oe')
    expect(root.querySelector('.los-karte')?.textContent).toContain('16 ml')
    expect(root.querySelector('.keller-klima')?.textContent).toContain('7 Tage 19,0–20,0 °C')
    expect(root.querySelector('.klima-hinweis')?.textContent).toBe('4 Grad über dem Ziel. Für den Ausbau über Monate zu warm.')
    const faellig = new Date(new Date(letzte).getTime() + 14 * 864e5)
    expect(root.querySelector('.keller-aufgaben time')?.textContent).toBe(new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(faellig))
  })

  it('ändert die Regalposition in der Gefäßverwaltung und sortiert den Keller danach', async () => {
    const stand = kellerStand()
    const root = document.querySelector<HTMLElement>('#app')!
    new WeinbegleiterApp(root, stand, []).start()
    klicke(root.querySelector('.keller-regal [data-view="mehr"]'))
    klicke(root.querySelector('[data-action="behaelter-bearbeiten"][data-id="test-ballon-klein"]'))
    aendere(root.querySelector<HTMLInputElement>('#behaelter-regal')!, '1')
    aendere(root.querySelector<HTMLInputElement>('#behaelter-name')!, 'Ballon 0')
    klicke(root.querySelector('#behaelter-verwalten-form button[type="submit"]'))
    await warteAufRendern()
    expect(stand.behaelter.find(b => b.id === 'test-ballon-klein')?.regalPosition).toBe(1)
    klicke(root.querySelector('[data-action="nav"][data-view="heute"]'))
    expect(root.querySelector('.regal-ballon')?.getAttribute('aria-label')).toContain('Ballon 0')
  })
})

describe('H12 Startbedingung', () => {
  it('behält vor dem Ausbau die bisherige Heute-Ansicht und zeigt den Keller auch am Schreibtisch', () => {
    document.body.innerHTML = '<div id="app"></div>'
    history.replaceState(null, '', '/')
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 })
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
    const stand = abstichStand(['vorlauf'], 5.3, true)
    stand.chargen[0]!.phase = 'ERSTER_ABSTICH'
    const root = document.querySelector<HTMLElement>('#app')!
    new WeinbegleiterApp(root, stand, []).start()
    expect(root.querySelector('.keller-seite')).toBeNull()
    stand.chargen[0]!.phase = 'AUSBAU'
    klicke(root.querySelector('[data-action="nav"][data-view="heute"]'))
    expect(root.querySelector('.keller-seite')).not.toBeNull()
    expect(root.querySelector('.desktop-heute')).toBeNull()
  })

  it('bezieht eine neue Dichtemessung in die Schwefelsperre derselben Speicherung ein', async () => {
    document.body.innerHTML = '<div id="app"></div>'
    history.replaceState(null, '', '/')
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1180 })
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
    const stand = abstichStand(['vorlauf'], 5.3, true)
    stand.chargen[0]!.phase = 'AUSBAU'
    const root = document.querySelector<HTMLElement>('#app')!
    new WeinbegleiterApp(root, stand, []).start()
    klicke(root.querySelector('.regal [data-action="keller-kontrolle"]'))
    expect(root.querySelector<HTMLInputElement>('[name="zugabe-schwefeln-aktiv"]')?.disabled).toBe(false)
    aendere(root.querySelector<HTMLInputElement>('[name="runde-oechsle"]')!, '5')
    klicke(root.querySelector('[name="zugabe-schwefeln-aktiv"]'))
    klicke(root.querySelector('#runde-form button[type="submit"]'))
    await warteAufRendern()
    expect(root.querySelector('#erfassen-fehler')?.textContent).toContain('Schwefel gesperrt')
    expect(stand.ereignisse).toHaveLength(0)
    expect(stand.messungen.some(m => m.wert === 5)).toBe(false)
  })
})
