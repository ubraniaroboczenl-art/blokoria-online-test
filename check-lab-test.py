"""Exercise the external check with local fixtures, never the deployed service."""
import json
import runpy
import time
from email.message import Message
from io import BytesIO
from unittest.mock import patch

probe = runpy.run_path('check-lab.py')
now = int(time.time()*1000)
healthy = dict(ok=True, status='ok', time=now, saves='clear', database='ok',
               history=[dict(at=now, ok=True)])


def reply(code=200, **changes):
    result = BytesIO(json.dumps({**healthy, **changes}).encode())
    result.status = code
    result.headers = Message()
    result.headers['Content-Type'] = 'application/json'
    return result


with patch('urllib.request.OpenerDirector.open') as request:
    request.side_effect = [TimeoutError(), reply(503, status='checking'), reply()]
    waits = []
    assert probe['check'](pause=waits.append) == dict(ok=True, attempts=3, recoveredAtMs=None)
    assert waits == [20, 20]
    request.side_effect = [reply(503, ok=False, saves='delayed') for _ in range(3)]
    assert probe['check'](pause=waits.append) == dict(ok=False, attempts=3, reason='delay')
    request.side_effect = [reply(history=[]), reply(time=now-600000), reply(503, database='unavailable'),
                           reply(502), reply(incident=dict(start=now-20000, end=now))]
    for expected in ['format', 'stale', 'database', 'http']:
        assert probe['attempt']() == (expected, None)
    assert probe['attempt']() == ('ok', now)
print('PASS independent check retries, HTTP failure, stale results and recent recovery')
