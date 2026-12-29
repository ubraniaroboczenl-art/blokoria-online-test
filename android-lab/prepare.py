"""Pack only the versioned client. The Android app owns its offline assets."""
from pathlib import Path
import shutil
import sys

out = Path(sys.argv[1])
root = Path(__file__).resolve().parents[1]
assets = out / 'assets'
assets.mkdir(parents=True)
shutil.copyfile(root / 'sound-bank.js', assets / 'sound-bank.js')
shutil.copytree(root / 'android-lab/res', out / 'res')
(out / 'res/drawable-nodpi').mkdir()
shutil.copyfile(root / 'icons/maskable-512.png', out / 'res/drawable-nodpi/game_icon.png')
shutil.copyfile(root / 'combat-geometry.js', assets / 'combat-geometry.js')
html = (root / 'index.html').read_text(encoding='utf-8')


def replace_section(start, end, new):
    global html
    assert html.count(start) == 1, start
    first = html.index(start)
    last = html.index(end, first)
    html = html[:first] + new + html[last:]


replace_section('<link rel="manifest"', '<title>', '')
replace_section("if ('serviceWorker' in navigator", '</script>', '')
replace_section('<p class="note" id="installHelp">', '</p>',
                '<p class="note" id="installHelp">Android · wersja testowa LAB<br>'
                'Tryb solo działa bez internetu. Aby wrócić do postaci z przeglądarki, '
                'połącz urządzenia kodem przed pierwszym wejściem online.')
replace_section('<p id="onlineHint">', '</p>',
                '<p id="onlineHint">Masz już postać w przeglądarce? Przed pierwszą grą online '
                'w aplikacji wpisz kod przeniesienia w sekcji „Masz kod ze starego telefonu?” poniżej. '
                'Sam kod pokoju nie przenosi postaci.')
replace_section('  const blob=new Blob([data]', "\n}",
                """  const answer=prompt('blokoria:save',data);
  if(answer)toast(answer);""")
# Reuse game handlers. Never bypass a blocked session or dismiss a recovery key.
replace_section('let hadSave=recover();', 'if(!hadSave)generate();', """
document.addEventListener('freeze',persist);
window.blokoriaBack=()=>{
 if(!overlay.hidden&&$('#soundBack')){$('#soundBack').click();return true}
 if(!overlay.hidden&&$('#techBack')){$('#techBack').click();return true}
 if(checking||reconnect.locked||$('#activateRescue')||$('#recoverNow'))return true;
 if($('#erasePanel')){if(!eraseSent)$('#cancelErase').click();return true}
 if(entry){leaveEntry(entry);return true}
 if(!overlay.hidden&&$('#startGame')){persist();return false}
 if(!overlay.hidden&&$('#entryBack')){$('#entryBack').click();return true}
 persist();
 menu(false);
 return true;
};
let hadSave=recover();""")
# Use the same reviewed text offline without loading a remote document.
notice = (root / 'prywatnosc.html').read_text(encoding='utf-8')
body = notice.split('<!-- offline-start -->')[1].split('<!-- offline-end -->')[0]
assert body.count('<h2>') == 6 and not any(x in body for x in ('`', '$'+'{', '<script', '<a ', '<img', 'src='))
body = body.replace('<h2>', '<h3>').replace('</h2>', '</h3>')
replace_section('<a id="privacyPage"', '<small>Formularz otwiera',
                '<details id="offlinePrivacy"><summary id="privacyPage">Jak korzystamy z danych?</summary>'
                + '<div lang="pl" translate="no">' + body + '</div></details><a id="erasePage" href="/usun-postac.html" rel="noreferrer">Formularz usuwania postaci ↗</a>')
assert 'navigator.serviceWorker.register' not in html
assert 'blokoria:save' in html and 'window.blokoriaBack' in html
(assets / 'index.html').write_text(html, encoding='utf-8')
