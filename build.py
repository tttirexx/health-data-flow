import re,sys,pathlib
src=pathlib.Path('src'); html=(src/'index.html').read_text()
js=''.join('<script>\n'+(src/f).read_text()+'\n</script>\n' for f in ['data.js','core.js','i18n.js','app.js'])
out=re.sub(r'<!--SCRIPTS-->.*?<!--/SCRIPTS-->',lambda m:js,html,flags=re.S)
pathlib.Path('dist/index.html').write_text(out); print(len(out))
