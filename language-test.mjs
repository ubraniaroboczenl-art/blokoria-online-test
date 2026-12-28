// Run the embedded game dictionary and matcher without the WebGL scene.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const input = JSON.parse(readFileSync(new URL('./lab55/labels.json', import.meta.url), 'utf8'));
const start = html.indexOf('const labels55=');
const end = html.indexOf('function translatedNode55(', start);
assert.ok(start > 0 && end > start);
const matcher = html.slice(start, end);
const cases = [
  ["Liść", "Leaf", "Blad"],
  ["WYSPA UKOŃCZONA", "ISLAND COMPLETE", "EILAND VOLTOOID"],
  ['❤️ +3 serca', '❤️ +3 hearts', '❤️ +3 hartjes'],
  ['🌐 GRAJ ONLINE · 2–4 OSOBY', '🌐 PLAY ONLINE · 2–4 PLAYERS', '🌐 ONLINE · 2–4 SPELERS'],
  ['Niezniszczalne podłoże', 'Unbreakable ground', 'Onbreekbare bodem'],
  ['Za daleko · podejdź bliżej', 'Too far · move closer', 'Te ver · kom dichterbij'],
  ['🌐 UTWÓRZ POKÓJ', '🌐 CREATE ROOM', '🌐 KAMER MAKEN'],
  ['DOŁĄCZ DO POKOJU', 'JOIN ROOM', 'DEELNEMEN'],
  ['Następna osada przy 10', 'Next settlement at 10', 'Volgend dorp bij 10'],
  ['Przywróć kopię', 'Restore backup', 'Reservekopie terugzetten'],
  ['Przenieś postać na inne urządzenie', 'Move character to another device', 'Personage overzetten naar een ander apparaat'],
  ['Problem z nagrodą', 'Reward issue', 'Probleem met een beloning']
];
for (const [i,locale55] of ['pl','en','nl'].entries()) {
  const {local55, labels55} = runInNewContext(matcher+'\n;({local55,labels55})',{locale55});
  assert.deepEqual(JSON.parse(JSON.stringify(labels55)), input);
  for (const row of cases) assert.equal(local55(row[0]),row[i]);
  const notice = html.match(/<br>(W tej wersji nie pobieramy pieniędzy[^<]*)<\/p>/)[1];
  assert.ok(local55(notice).includes(['w online serwer','the server calculates damage','de server de schade'][i]));
  if(i) assert.doesNotMatch(local55(notice), /W tej wersji|serwer kontroluje|Ulepszenia/);
  console.log('PASS',locale55,'shop, rooms, map, saves, device transfer and support');
}
