"""Pack a single-file solo build for testers. Keep the public online client untouched."""
from pathlib import Path
import sys
root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text()
html=html[:html.index('<link rel="manifest"')]+html[html.index('<title>'):]
html=html[:html.index("if ('serviceWorker' in navigator")]+html[html.rindex('</script>'):]
for name in ['combat-geometry.js','sound-bank.js']:
    js=(root/name).read_text()
    assert '</script' not in js
    html=html.replace('<script src="./'+name+'"></script>','<script>'+js+'</script>')
html=html.replace('</style>', '#goOnline,#roomShortcut{display:none!important}@media(max-width:350px){.lab55{font-size:11px;left:8px;padding:6px 5px}}</style>',1)
html=html.replace('LAB 91 RC</div>','LAB 91 RC · SOLO</div>')
html=html.replace('function onlineMenu(){',"""function onlineMenu(){
 return toast(choose('Wersja solo','Solo version','Soloversie'));""")
html=html.replace("menu(!hadSave);resumeRoomSwitch();requestAnimationFrame(frame);","menu(!hadSave);requestAnimationFrame(frame);")
html=html.replace('Zapis solo przeniesiesz plikiem. Aby grać tą samą postacią online na innym urządzeniu, połącz je kodem z menu pokoju.', 'Zapis solo przeniesiesz plikiem.')
for route in ['prywatnosc.html','usun-postac.html']:
    html=html.replace('href="/'+route+'"','href="https://blokoria-2-0-lab.onrender.com/'+route+'"')
Path(sys.argv[1]).write_text(html)
