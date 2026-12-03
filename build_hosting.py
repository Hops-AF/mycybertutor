"""Build the standalone Worker and its local asset catalogue from the public source."""
from pathlib import Path
import json
import shutil
from build_public_files import build_public_files
from build_delivery import prepare_delivery, write_homepages
from build_site_pages import finalize_pages


root = Path(__file__).resolve().parent
out = root / 'dist'
finalize_pages(root)
server = out / 'server'
if server.exists():
    shutil.rmtree(server)
server.mkdir()

raw_campaign = (root / 'campaign-pages.mjs').read_text()
homepages = json.loads(raw_campaign.split('export default ', 1)[1].strip().removesuffix(';'))
delivery, delivered_homepages, style_hash = prepare_delivery(out, homepages)
build_public_files(out, server, delivery, style_hash)
write_homepages(server / 'campaign-pages.mjs', delivered_homepages)
(root / 'not-found-page.mjs').write_text('export default ' + json.dumps((out / '404.html').read_text(), ensure_ascii=False) + ';\n')
(server / 'not-found-page.mjs').write_text('export default ' + json.dumps(delivery['404.html'], ensure_ascii=False) + ';\n')
shutil.copy2(root / 'worker.mjs', server / 'index.js')
for name in ['campaign.mjs', 'campaign-data.mjs', 'asset-cache.mjs',
             'content-security-policy.mjs', 'quiz-answer.mjs', 'quiz-answer-data.mjs']:
    shutil.copy2(root / name, server / name)
(server / 'package.json').write_text('{"type":"module"}\n')
