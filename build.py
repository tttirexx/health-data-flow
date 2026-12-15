import re,sys,pathlib
src=pathlib.Path('src'); html=(src/'index.html').read_text()
js=''.join('<script>\n'+(src/f).read_text()+'\n</script>\n' for f in ['brand/brand.js','data.js','core.js','i18n.js','app.js'])
out=re.sub(r'<!--SCRIPTS-->.*?<!--/SCRIPTS-->',lambda m:js,html,flags=re.S)
pathlib.Path('dist/index.html').write_text(out); print(len(out))

live=src/'live'; lh=(live/'app.html').read_text()
lo=re.sub(r'<!--SCRIPTS-->.*?<!--/SCRIPTS-->',lambda m:'<script>\n'+(src/'brand'/'brand.js').read_text()+'\n</script>\n<script>\n'+(live/'live.js').read_text()+'\n</script>',lh,flags=re.S)
pathlib.Path('dist/app.html').write_text(lo); print(len(lo))
