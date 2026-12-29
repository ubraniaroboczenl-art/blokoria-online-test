"""Check store metadata and lossless PNGs before exporting the review package."""
from pathlib import Path
import struct
import zlib

root = Path(__file__).resolve().parent
for locale in ('pl-PL', 'en-US', 'nl-NL'):
    for file, limit in [('title', 30), ('short-description', 80), ('full-description', 4000)]:
        path = root/'listings'/locale/(file+'.txt')
        value = path.read_text(encoding='utf-8').strip()
        length = len(value.encode('utf-16-le')) // 2
        assert 0 < length <= limit, (path, length)
        print('PASS', locale, file, length)

def verify_png(path, size, rgb=False):
    data = path.read_bytes()
    assert data[:8] == b'\x89PNG\r\n\x1a\n', path
    i, payload = 8, bytearray()
    while i < len(data):
        length, tag = struct.unpack_from('>I4s', data, i)
        end = i+8+length
        chunk = data[i+8:end]
        assert zlib.crc32(data[i+4:end]) == struct.unpack_from('>I', data, end)[0], path
        i = end+4
        if tag == b'IHDR':
            w,h,depth,colour,comp,filt,interlace = struct.unpack('>IIBBBBB', chunk)
            assert (w,h) == size and depth == 8 and interlace == 0, path
            assert colour in ((2,) if rgb else (2,6)), path
        elif tag == b'IDAT':
            payload.extend(chunk)
        elif tag == b'IEND':
            break
    assert tag == b'IEND' and i == len(data), path
    pixels = zlib.decompress(payload)
    assert len(pixels) == h*(1+w*(3 if colour==2 else 4)), path
    assert len(set(pixels)) > 32, path
    print('PASS', path.name, size, len(data))

verify_png(root/'icon-512.png', (512,512), True)
verify_png(root/'feature-1024x500.png', (1024,500), True)
shots = sorted(Path('play-shots').glob('*.png'))
assert len(shots) == 7 and len({p.read_bytes() for p in shots}) == 7
for shot in shots:
    verify_png(shot, (1920,1080))
