from starlette.testclient import TestClient

import main


def test_darts_offline_assets():
    with TestClient(main.app) as client:
        assert 'href="/darts"' in client.get('/games').text
        assert 'Wheesht Darts' in client.get('/darts/assets/app.webmanifest').text
        assert '/darts/assets/darts.js' in client.get('/darts').text
        worker = client.get('/darts-sw.js')
        assert worker.headers['service-worker-allowed'] == '/darts'
        for name in ['darts.js', 'open-darts.js', 'open-darts.css', 'open-source.txt', '192.png', '512.png', '180.png',
                     'bricolage-grotesque.woff2', 'hanken-grotesk.woff2']:
            assert client.get('/darts/assets/' + name).status_code == 200
