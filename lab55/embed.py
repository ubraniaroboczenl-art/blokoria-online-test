"""Rebuild the inline modules for both the offline WebView and the web app."""
from pathlib import Path
import base64,json,re
folder=Path(__file__).resolve().parent
page=folder.parent/'index.html'
html=page.read_text()
css=(folder/'design.css').read_text().replace('HERO_DATA','data:image/webp;base64,'+base64.b64encode((folder/'kraina.webp').read_bytes()).decode())
labels=json.dumps(json.loads((folder/'labels.json').read_text()),ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
script='\n'.join((folder/(p+'.js')).read_text() for p in ['practice','features','family','localize']).replace('LABEL_DATA',labels)
modules=folder.parent/'lab61'
css+='\n'+(modules/'book.css').read_text()
script+='\n'+'\n'.join((modules/(p+'.js')).read_text() for p in ['worlds','house','movement','guide'])
modules=folder.parent/'lab67'
css+='\n'+(modules/'expedition.css').read_text()
script+='\n'+'\n'.join((modules/(p+'.js')).read_text() for p in ['expedition','wildlife','controls'])
modules=folder.parent/'lab73'
css+='\n'+(modules/'life.css').read_text()
script+='\n'+'\n'.join((modules/(p+'.js')).read_text() for p in ['life','panels','models','weather','dragon'])
html=re.sub(r'/\* sky73 \*/.*?/\* end sky73 \*/',lambda _: '/* sky73 */\n'+(modules/'sky.glsl').read_text()+'/* end sky73 */',html,flags=re.S)
modules=folder.parent/'lab74'
css+='\n'+(modules/'lanterns.css').read_text()
script+='\n'+'\n'.join((modules/(p+'.js')).read_text() for p in ['route','lanterns','book'])
modules=folder.parent/'lab80'
css+='\n'+(modules/'style.css').read_text()
script+='\n'+'\n'.join((modules/(p+'.js')).read_text() for p in ['story','room'])
modules=folder.parent/'lab83'
css+='\n'+(modules/'style.css').read_text()
script+='\n'+'\n'.join((modules/(p+'.js')).read_text() for p in ['terrain','render','atlas','rescue'])
modules=folder.parent/'lab85'
css+='\n'+(modules/'style.css').read_text()
script+='\n'+(modules/'touch.js').read_text()
modules=folder.parent/'lab89'
css+='\n'+(modules/'wardrobe.css').read_text()
script+='\n'+(modules/'wardrobe.js').read_text()
avatar=(modules/'model.js').read_text().replace('AVATAR_CATALOG',json.dumps(json.loads((modules/'catalog.json').read_text()),ensure_ascii=False,separators=(',',':')))
modules=folder.parent/'lab90'
css+='\n'+(modules/'fixes.css').read_text()
script+='\n'+'\n'.join((modules/(p+'.js')).read_text() for p in ['save','treasure'])
modules=folder.parent/'lab91'
css+='\n'+(modules/'field.css').read_text()
script+='\n'+'\n'.join((modules/(p+'.js')).read_text() for p in ['pack','map'])
assert '</script' not in avatar
html,count=re.subn(r'/\* avatar89 \*/.*?/\* end avatar89 \*/',lambda _: '/* avatar89 */\n'+avatar+'/* end avatar89 */',html,flags=re.S)
assert count==1
assert '</script' not in script
for name,body in [('style',css),('modules',script)]:
 pattern=f'/\\* lab55 {name} \\*/.*?/\\* end lab55 {name} \\*/'
 html,count=re.subn(pattern,lambda _: f'/* lab55 {name} */\n{body}\n/* end lab55 {name} */',html,flags=re.S)
 assert count==1
page.write_text(html)
