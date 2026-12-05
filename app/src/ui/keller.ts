import type { Behaelter, Charge, Datenstand, Ereignis, Messung } from '../domain/typen'
import { PHASEN_REIHE } from '../domain/typen'
import { behaelterVerfuegbar, gaerendeGateFuerLos, GRENZEN } from '../domain/regeln'
import { datumFormat, datumZeitFormat, formatiereZahl, html, zahlFormat } from './format'

export function istKellerCharge(charge: Charge): boolean {
  return !charge.archiviert && PHASEN_REIHE.indexOf(charge.phase) >= PHASEN_REIHE.indexOf('ERSTER_ABSTICH') && charge.phase !== 'FLASCHE'
}

export function regalSortierung(a: Behaelter, b: Behaelter): number {
  return (a.regalPosition ?? Number.MAX_SAFE_INTEGER) - (b.regalPosition ?? Number.MAX_SAFE_INTEGER)
    || a.name.localeCompare(b.name, 'de', { numeric: true })
}

export function losChargen(stand: Datenstand, charge: Charge): Charge[] {
  return stand.chargen.filter(c => !c.archiviert && (charge.los ? c.los === charge.los : c.id === charge.id))
}

export function juengsteLosMessung(stand: Datenstand, charge: Charge, typen: Messung['typ'][]): Messung | undefined {
  const ids = new Set(stand.chargen.filter(c => charge.los ? c.los === charge.los : c.id === charge.id).map(c => c.id))
  return stand.messungen.filter(m => ids.has(m.chargeId) && typen.includes(m.typ)).sort((a, b) => b.zeit.localeCompare(a.zeit))[0]
}

export function letzteSchwefelung(stand: Datenstand, chargeIds: string[]): Ereignis | undefined {
  return stand.ereignisse.filter(e => chargeIds.includes(e.chargeId) && e.art === 'schwefeln' && e.stoff === 'Kaliumpyrosulfit')
    .sort((a, b) => b.zeit.localeCompare(a.zeit))[0]
}

// Die gespeicherte Menge bleibt Gramm KPS, wie im H10-Abstich. Stammlösung: 1 g / 100 ml.
export function schwefelMlText(ereignis: Ereignis): string {
  if (ereignis.mengeWert === undefined) return 'Menge unbekannt'
  if (ereignis.mengeEinheit === 'g') return `${zahlFormat.format(ereignis.mengeWert * 100)} ml`
  if (ereignis.mengeEinheit === 'ml') return `${zahlFormat.format(ereignis.mengeWert)} ml`
  return `${zahlFormat.format(ereignis.mengeWert)} ${ereignis.mengeEinheit ?? ''}`
}

export function ballonSvg(stand: string | undefined, index: number): string {
  const form = 'M33 4H47V22C47 27 73 31 74 58V104C74 112 68 118 60 118H20C12 118 6 112 6 104V58C7 31 33 27 33 22Z'
  const pegel = stand === 'im Hals' ? 12 : stand === 'an der Schulter' ? 34 : stand === 'darunter' ? 64 : 124
  return `<svg viewBox="0 0 80 124" aria-hidden="true"><defs><clipPath id="regal-${index}"><path d="${form}"/></clipPath></defs><path d="${form}" fill="#1b1514" stroke="#7a6c65" stroke-width="1.6"/><rect y="${pegel}" width="80" height="124" fill="#8e1f36" clip-path="url(#regal-${index})"/><path d="${form}" fill="none" stroke="#7a6c65" stroke-width="1.6"/><rect x="4" y="94" width="72" height="26" rx="6" fill="rgba(200,165,91,.32)"/><path d="M8 102H72M8 110H72" stroke="rgba(200,165,91,.5)"/></svg>`
}

export function renderKeller(stand: Datenstand, messwertText: (messung: Messung) => string, jetzt = new Date()): string {
  const chargen = stand.chargen.filter(istKellerCharge)
  const lose = chargen.filter((c, i) => chargen.findIndex(e => (e.los ?? e.id) === (c.los ?? c.id)) === i)
  const regal = stand.behaelter.filter(b => behaelterVerfuegbar(b, jetzt.toLocaleDateString('sv-SE'))).sort(regalSortierung)
  const klima = [...stand.klima].sort((a, b) => b.zeit.localeCompare(a.zeit))[0]
  const kontrollen = lose.map(charge => {
    const ids = new Set(losChargen(stand, charge).map(c => c.id))
    const zeit = [...stand.messungen, ...stand.ereignisse].filter(e => ids.has(e.chargeId)).map(e => e.zeit).sort().at(-1)
    return { charge, faellig: zeit ? new Date(new Date(zeit).getTime() + GRENZEN.kontrollintervallAusbauTage * 864e5).toISOString() : undefined }
  })
  const aufgaben = [
    ...stand.reminder.filter(r => !r.erledigt).map(r => ({ faellig: r.faellig, titel: r.titel, text: r.beschreibung, action: 'reminder-oeffnen', id: r.id })),
    ...kontrollen.map(k => ({ faellig: k.faellig, titel: `Kontrolle · ${k.charge.los ?? k.charge.name}`, text: k.faellig ? `Füllstand, Oberfläche, Geruch und Gärröhrchen · alle ${GRENZEN.kontrollintervallAusbauTage} Tage` : 'Noch kein Eintrag; Fälligkeit unbekannt.', action: 'keller-kontrolle', id: k.charge.id })),
  ].sort((a, b) => (a.faellig ?? '').localeCompare(b.faellig ?? ''))
  const naechste = aufgaben.find(a => a.faellig)?.faellig
  const kopfraum = chargen.filter(c => {
    const m = stand.messungen.filter(m => m.chargeId === c.id && m.typ === 'fuellstand').sort((a, b) => b.zeit.localeCompare(a.zeit))[0]
    return m?.text === 'darunter' || m?.text === 'an der Schulter'
  }).length
  return `<section class="seite keller-seite" aria-label="Keller"><h1 class="sr-only">Keller</h1>
    <div class="statusband keller-status"><div class="statuswert"><strong>${formatiereZahl(chargen.reduce((s, c) => s + (c.fuellLiter ?? 0), 0))} L</strong><span>im Keller</span></div><div class="statuswert"><strong>${chargen.length}</strong><span>Gefäße belegt</span></div><div class="statuswert"><strong>${kopfraum}</strong><span>mit Kopfraum</span></div><div class="statuswert"><strong>${naechste ? datumFormat.format(new Date(naechste)) : 'offen'}</strong><span>nächster Schritt</span></div><div class="statuswert"><strong>${klima ? `${formatiereZahl(klima.temperatur)} °C` : '–'}</strong><span>Keller</span></div></div>
    <div class="karte keller-regal"><h2>Das Regal · so wie es im Keller steht</h2><div class="regal">${regal.map((b, i) => {
      const charge = stand.chargen.find(c => !c.archiviert && c.behaelterId === b.id)
      const fuellstand = charge ? stand.messungen.filter(m => m.chargeId === charge.id && m.typ === 'fuellstand').sort((a, b) => b.zeit.localeCompare(a.zeit))[0]?.text : undefined
      const gaerende = charge && gaerendeGateFuerLos(stand, losChargen(stand, charge)).freigegeben
      const schwefel = charge && letzteSchwefelung(stand, [charge.id])
      return `<button type="button" class="regal-ballon ${charge ? 'befuellt' : 'leer'}" ${charge ? `data-action="keller-kontrolle" data-id="${html(charge.id)}"` : 'disabled'} aria-label="${html(b.name)} · ${html(charge?.los ?? charge?.name ?? 'leer')} · ${html(fuellstand ?? (charge ? 'Füllstand unbekannt' : 'leer'))}">${ballonSvg(fuellstand, i)}<strong class="ballon-nummer">${html(b.name.match(/\d+/)?.[0] ?? b.name)}</strong><span>${html(charge?.los ?? charge?.name ?? `leer · ${zahlFormat.format(b.bruttoLiter)} L`)}</span><small>${html(charge ? fuellstand ?? 'Füllstand unbekannt' : b.name)}</small>${charge ? `<span class="regal-plaketten"><i class="${gaerende ? 'bestaetigt' : 'offen'}">Gärende</i><i class="${schwefel ? 'bestaetigt' : 'offen'}">SO₂</i></span>` : ''}</button>`
    }).join('')}</div><div class="keller-lose">${lose.map(charge => {
      const los = losChargen(stand, charge)
      const ph = juengsteLosMessung(stand, charge, ['ph'])
      const dichte = juengsteLosMessung(stand, charge, ['oechsle', 'sg'])
      const gate = gaerendeGateFuerLos(stand, los)
      const schwefel = letzteSchwefelung(stand, los.map(c => c.id))
      return `<article class="los-karte"><h3>${html(charge.los ?? charge.name)}</h3><div class="zeile"><span>Menge</span><b>${formatiereZahl(los.reduce((s, c) => s + (c.fuellLiter ?? 0), 0))} L</b></div><div class="zeile"><span>Gefäße</span><b>${html(los.map(c => stand.behaelter.find(b => b.id === c.behaelterId)?.name ?? 'Gefäß offen').join(', '))}</b></div><div class="zeile"><span>pH</span><b>${ph?.wert == null ? '–' : formatiereZahl(ph.wert, 2)}</b></div><div class="zeile"><span>Dichte</span><b>${dichte ? `${html(messwertText(dichte))} (${datumFormat.format(new Date(dichte.zeit))})` : '–'}</b></div><div class="zeile"><span>Gärende</span><b class="${gate.freigegeben ? 'bestaetigt' : 'offen'}">${gate.freigegeben ? 'bestätigt' : 'offen'}</b></div><div class="zeile"><span>Schwefel</span><b class="${schwefel ? 'bestaetigt' : 'offen'}">${schwefel ? `${datumFormat.format(new Date(schwefel.zeit))} · ${html(schwefelMlText(schwefel))}` : 'offen'}</b></div><button class="text-knopf" type="button" data-action="charge" data-id="${html(charge.id)}">Charge und Gärverlauf öffnen</button></article>`
    }).join('')}</div><button class="text-knopf" type="button" data-action="nav" data-view="mehr">Gefäße und Regalposition verwalten</button></div>
    <aside class="keller-rechts"><div class="karte"><h2>Was ansteht</h2><div class="keller-aufgaben">${aufgaben.map(a => `<button type="button" data-action="${a.action}" data-id="${html(a.id)}"><time>${a.faellig ? datumFormat.format(new Date(a.faellig)) : 'offen'}</time><span><strong>${html(a.titel)}</strong><small>${html(a.text)}</small></span></button>`).join('') || '<p>Keine offenen Aufgaben.</p>'}</div></div>${renderAusbauKlima(stand, jetzt)}</aside></section>`
}

function renderAusbauKlima(stand: Datenstand, jetzt: Date): string {
  const klima = [...stand.klima].sort((a, b) => b.zeit.localeCompare(a.zeit))[0]
  const woche = stand.klima.filter(k => new Date(k.zeit).getTime() >= jetzt.getTime() - 7 * 864e5 && new Date(k.zeit) <= jetzt)
  // Darstellungsmaßstab und Zielband aus dem abgenommenen Mockup, keine Ampelentscheidung.
  const position = (t: number) => Math.min(99, Math.max(0, (t - 8) / 15 * 100))
  return `<div class="karte keller-klima"><h2>Kellerklima</h2><div class="keller-klimawert"><b>${klima ? `${formatiereZahl(klima.temperatur)} °C` : '–'}</b><span>${klima?.feuchte === undefined ? '' : `${formatiereZahl(klima.feuchte, 0)} % · `}7 Tage ${woche.length ? `${formatiereZahl(Math.min(...woche.map(k => k.temperatur)))}–${formatiereZahl(Math.max(...woche.map(k => k.temperatur)))} °C` : 'keine Werte'}</span></div><small>${klima ? datumZeitFormat.format(new Date(klima.zeit)) : 'Noch kein Klimawert'}</small><div class="klima-band" role="img" aria-label="Ausbau-Ziel 12–16 °C${klima ? `, Ist ${formatiereZahl(klima.temperatur)} °C` : ', Ist unbekannt'}"><i class="ziel"></i>${klima ? `<i class="ist" style="left:${position(klima.temperatur)}%"></i>` : ''}</div><div class="klima-achse"><span>8 °C</span><span>Ausbau-Ziel 12–16 °C</span><span>23 °C</span></div>${klima && klima.temperatur > 16 ? `<p class="klima-hinweis">${formatiereZahl(klima.temperatur - 16).replace(/,0$/, '')} Grad über dem Ziel. Für den Ausbau über Monate zu warm.</p>` : ''}</div>`
}
