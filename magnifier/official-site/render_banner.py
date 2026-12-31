import pathlib
from playwright.sync_api import sync_playwright
here=pathlib.Path(__file__).parent
with sync_playwright() as p:
    b=p.chromium.launch()
    pg=b.new_page(viewport={'width':1200,'height':400},device_scale_factor=1)
    pg.goto((here/'banner.html').as_uri()); pg.wait_for_timeout(500)
    pg.screenshot(path=str(here/'magnifier_banner_20261231.png'))
    pg2=b.new_page(viewport={'width':1200,'height':400},device_scale_factor=2)
    pg2.goto((here/'banner.html').as_uri()); pg2.wait_for_timeout(500)
    pg2.screenshot(path=str(here/'banner@2x.png'))
    b.close()
