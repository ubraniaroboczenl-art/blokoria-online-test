"""External HTTPS check of the public LAB deployment. No credentials or rooms."""
from http.client import HTTPException
import json
import time
from urllib.error import HTTPError, URLError
from urllib.request import build_opener, HTTPRedirectHandler


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def attempt():
    url = 'https://blokoria-2-0-lab.onrender.com/status.json?check=' + str(time.time_ns())
    try:
        try:
            response = build_opener(NoRedirect).open(url, timeout=30)
        except HTTPError as error:
            response = error
        with response:
            if response.status not in (200, 503):
                return 'http', None
            if response.headers.get_content_type() != 'application/json':
                return 'format', None
            data = json.loads(response.read(8193))
        if not isinstance(data, dict):
            return 'format', None
        if data.get('status') in ['stale','checking','unconfigured','stopping']:
            return data['status'], None
        if data.get('database') == 'unavailable':
            return 'database', None
        if data.get('saves') == 'delayed':
            return 'delay', None
        if (response.status != 200 or data.get('ok') is not True or data.get('status') != 'ok'
                or data.get('saves') != 'clear' or data.get('database') != 'ok'):
            return 'inconsistent', None
        now = int(time.time()*1000)
        if abs(now-data['time']) > 120000 or not 0 <= data['time']-data['history'][-1]['at'] <= 330000:
            return 'stale', None
        if data['history'][-1]['ok'] is not True:
            return 'inconsistent', None
        incident = data.get('incident')
        if incident and type(incident.get('end')) is int and 0 <= now-incident['end'] <= 3600000:
            return 'ok', incident['end']
        return 'ok', None
    except (URLError, OSError, HTTPException):
        return 'network', None
    except (ValueError, KeyError, TypeError, IndexError, AttributeError, OverflowError):
        return 'format', None


def check(probe=attempt, pause=time.sleep):
    for n in range(1, 4):
        reason, recovered = probe()
        if reason == 'ok':
            return dict(ok=True, attempts=n, recoveredAtMs=recovered)
        if n < 3:
            pause(20)
    return dict(ok=False, attempts=n, reason=reason)


if __name__ == '__main__':
    result = check()
    print(json.dumps(result))
    raise SystemExit(0 if result['ok'] else 1)
