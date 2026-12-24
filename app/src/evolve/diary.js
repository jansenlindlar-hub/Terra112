// Das Tagebuch der Welt: schlichte Sätze aus Bausteinen, deutsch und englisch. Jeder Satz gibt wieder, was wirklich geschah
// (was, woraus, warum, mit welchem Ergebnis) – hier wird nichts gedeutet und nichts erfunden.

const de = {
  groesse: { teppich: 'Bodendecker', kraut: 'Kraut', strauch: 'Strauch', baum: 'Baum' }, zone: { ufer: 'am Ufer', niederung: 'in der Niederung', huegel: 'auf den Hügeln', hang: 'an den Hängen', hoehe: 'in der Höhe', flachwasser: 'im flachen Wasser', riff: 'am Riff', tiefe: 'in der Tiefe' },
  bereich: { form: 'Pflanzen', koerper: 'Steine und Bauten', wesen: 'Tiere', land: 'Landschaften', boden: 'Böden', klang: 'Klänge' }, rolle: { grund: 'Grundklang', stimme: 'Stimme', wesen: 'Ruf', wasser: 'Rauschen' },
};
const en = {
  groesse: { teppich: 'ground cover', kraut: 'herb', strauch: 'shrub', baum: 'tree' }, zone: { ufer: 'on the shore', niederung: 'in the lowlands', huegel: 'on the hills', hang: 'on the slopes', hoehe: 'in the heights', flachwasser: 'in the shallows', riff: 'on the reef', tiefe: 'in the deep' },
  bereich: { form: 'plants', koerper: 'stones and buildings', wesen: 'animals', land: 'landscapes', boden: 'soils', klang: 'sounds' }, rolle: { grund: 'ground tone', stimme: 'voice', wesen: 'call', wasser: 'rushing sound' },
};
const m = (x, l) => (x < 1 ? `${Math.round(x * 100)} cm` : `${l === 'de' ? x.toFixed(1).replace('.', ',') : x.toFixed(1)} m`), pct = (x) => `${Math.round(x * 100)} %`;

/** @returns {Array<{de:string,en:string}>} ein Satz je Ereignis */
export function write(log, w) {
  const out = [];
  for (const x of log) {
    switch (x.kind) {
      case 'art': out.push({
        de: `${de.zone[x.zone][0].toUpperCase()}${de.zone[x.zone].slice(1)} fehlte ein ${de.groesse[x.groesse]}. Die Schule ${x.schule} hatte einen passenden: ${x.name}, ${m(x.hoehe, 'de')} hoch.${x.weg ? ` Dafür wich ${x.weg}: anderen ähnlich und in ihrer Schule überholt.` : ''}`,
        en: `A ${en.groesse[x.groesse]} was missing ${en.zone[x.zone]}. The school ${x.schule} had one that fits: ${x.name}, ${m(x.hoehe, 'en')} tall.${x.weg ? ` ${x.weg} made way for it: similar to others and outranked in its school.` : ''}` }); break;
      case 'stein': case 'bau': out.push({
        de: `${x.name} steht jetzt in der Landschaft, ${x.kind === 'bau' ? `ein Bau mit ${x.seiten} gleichen Seiten` : 'ein Stein'}, ${m(x.hoehe, 'de')} hoch, aus der Schule ${x.schule}.${x.weg ? ` ${x.weg} verschwand dafür.` : ''}`,
        en: `${x.name} now stands in the landscape, ${x.kind === 'bau' ? `a structure with ${x.seiten} equal sides` : 'a stone'}, ${m(x.hoehe, 'en')} tall, from the school ${x.schule}.${x.weg ? ` ${x.weg} disappeared for it.` : ''}` }); break;
      case 'wesen': out.push({ de: `${x.meer ? 'Im Meer schwimmt jetzt' : 'Über Land zieht jetzt'} ${x.name}, ein Tier von ${m(x.hoehe, 'de')} Länge, aus der Schule ${x.schule}.${x.weg ? ` ${x.weg} ist dafür verschwunden.` : ''}`, en: `${x.name}, an animal ${m(x.hoehe, 'en')} long from the school ${x.schule}, now ${x.meer ? 'swims in the sea' : 'roams the land'}.${x.weg ? ` ${x.weg} disappeared for it.` : ''}` }); break;
      case 'wandel': out.push({ de: `${x.name} hat sich in ${x.steps} ${x.steps === 1 ? 'Schritt' : 'Schritten'} verändert und gilt der Schule ${x.schule} jetzt mehr.`, en: `${x.name} changed in ${x.steps} ${x.steps === 1 ? 'step' : 'steps'}; the school ${x.schule} now rates it higher.` }); break;
      case 'land': out.push({ de: `Neues Land nach der Schule ${x.schule}: ${pct(x.meer)} Meer, Höhen bis ${x.relief} m.${x.moved ? ` ${x.moved} ${x.moved === 1 ? 'Art musste' : 'Arten mussten'} umziehen.` : ''}`, en: `New land after the school ${x.schule}: ${pct(x.meer)} sea, heights up to ${x.relief} m.${x.moved ? ` ${x.moved} species had to move.` : ''}` }); break;
      case 'boden': out.push({ de: `Der Boden bekam neue Farben, nach dem Geschmack der Schule ${x.schule}.`, en: `The ground got new colours, to the taste of the school ${x.schule}.` }); break;
      case 'luft': out.push({ de: `Das Licht hat sich verschoben: Die Sonne steht jetzt ${Math.round(x.alt)}° hoch, ${x.dunst > 0.5 ? 'im Dunst' : 'in klarer Luft'}.`, en: `The light has shifted: the sun now stands ${Math.round(x.alt)}° high, ${x.dunst > 0.5 ? 'in haze' : 'in clear air'}.` }); break;
      case 'klang': out.push({ de: `Ein neuer Klang, ${x.name}, übernimmt die Rolle ${de.rolle[x.rolle]}.${x.weg ? ` ${x.weg} schweigt seitdem.` : ''}`, en: `A new sound, ${x.name}, takes the role of ${en.rolle[x.rolle]}.${x.weg ? ` ${x.weg} has fallen silent.` : ''}` }); break;
      case 'baustein':
        if (x.neu) out.push({ de: `Ein Teilstück kam in vielen Programmen vor. Es heißt jetzt „${x.name}“, ist Baustein der Stufe ${x.stufe} und wird ${x.uses}-mal gebraucht. Die Bibliothek hat ${x.zahl} Bausteine.`, en: `A fragment kept recurring in many programs. It is now called “${x.name}”, a building block of level ${x.stufe}, used ${x.uses} times. The library holds ${x.zahl} blocks.` });
        if (x.weg?.length) out.push({ de: `Vergessen, weil unbenutzt: ${x.weg.slice(0, 4).join(', ')}.`, en: `Forgotten because unused: ${x.weg.slice(0, 4).join(', ')}.` });
        break;
      case 'karte': out.push({ de: `Der Schule ${x.schule} (${de.bereich[x.bereich]}) ging der Platz für Neues aus. Sie unterscheidet jetzt feiner, nach dem Merkmal „${x.an}“.`, en: `The school ${x.schule} (${en.bereich[x.bereich]}) ran out of room for new things. It now distinguishes more finely, by the trait “${x.an}”.` }); break;
      case 'schule': out.push({ de: `Die Schule ${x.alt} (${de.bereich[x.bereich]}) brachte kaum noch Neues. An ihre Stelle trat ${x.neu}, hervorgegangen aus ${x.von}.`, en: `The school ${x.alt} (${en.bereich[x.bereich]}) hardly produced anything new. ${x.neu}, descended from ${x.von}, took its place.` }); break;
      case 'regel': out.push(x.win ? { de: `Der Direktor hat seine eigene Regel geändert: Der Ertrag je 1000 Versuche stieg von ${x.von.toFixed(0)} auf ${x.auf.toFixed(0)}.`, en: `The director changed its own rule: the yield per 1000 trials rose from ${x.von.toFixed(0)} to ${x.auf.toFixed(0)}.` } : { de: `Der Direktor hat eine andere Regel erprobt und verworfen (${x.auf.toFixed(0)} statt ${x.von.toFixed(0)} je 1000 Versuche).`, en: `The director tried another rule and dropped it (${x.auf.toFixed(0)} instead of ${x.von.toFixed(0)} per 1000 trials).` }); break;
      case 'koennen': { const p = (v) => Math.round(v * 100); out.push({ de: `Geprüft auf ${x.n} frischen Aufgaben: GENESIS findet jetzt ${p(x.wert)} % dessen, was seine Urfassung bei gleichem Aufwand fand (${p(x.von)} bis ${p(x.bis)}).${x.still > 20 ? ` Seit ${x.still} Runden kam keine bessere Fassung.` : ''}`, en: `Tested on ${x.n} fresh tasks: GENESIS now finds ${p(x.wert)}% of what its first version found with the same effort (${p(x.von)} to ${p(x.bis)}).${x.still > 20 ? ` No better version for ${x.still} rounds.` : ''}` }); break; }
      case 'selbst': out.push(x.win ? { de: `GENESIS sucht jetzt anders: Eine neue Fassung ${x.was} fand auf ${x.n} unbekannten Aufgaben ${pct(x.plus)} mehr als die alte.`, en: `GENESIS now searches differently: a new version of its ${x.what} achieved ${pct(x.plus)} more on ${x.n} unknown tasks than the old one.` } : { de: `Eine neue Fassung ${x.was} wurde geprüft und verworfen: auf ${x.n} unbekannten Aufgaben nicht besser.`, en: `A new version of its ${x.what} was tested and dropped: no better on ${x.n} unknown tasks.` }); break;
      default:
    }
  }
  return out.slice(0, 7);
}
