"""Independently bind original FFV1 window pixels, exact card crop and marker clocks."""
import argparse
from contextlib import contextmanager
from fractions import Fraction
import hashlib
import json
from pathlib import Path
import subprocess
import sys


# Canonical straight RGBA retains alpha; formats without alpha decode as opaque.
PIXEL_BYTES = 4
MAGENTA = bytes((228, 0, 154, 255))
GREEN = bytes((0, 220, 134, 255))
WHITE = bytes((255, 255, 255, 255))
BLACK = bytes((0, 0, 0, 255))
MARKER_PREFIX = MAGENTA * 8 + GREEN * 8


def sha256(path):
    with path.open('rb') as source:
        return hashlib.file_digest(source, 'sha256').hexdigest()


def probe(path):
    command = [
        'ffprobe', '-v', 'error', '-select_streams', 'v', '-show_streams', '-show_packets',
        '-show_entries', 'stream=codec_name,pix_fmt,width,height,time_base:packet=pts', '-of', 'json', str(path)
    ]
    info = json.loads(subprocess.check_output(command))
    if len(info['streams']) != 1 or info['streams'][0]['codec_name'] != 'ffv1':
        raise ValueError('capture must contain one lossless FFV1 video stream')
    stream = info['streams'][0]
    if stream['pix_fmt'] not in ('bgr0','bgra','rgb24','gbrp','gbrap'):
        raise ValueError('capture must preserve native RGB channels')
    pts = [packet['pts'] for packet in info['packets']]
    if len(pts) < 2 or any(type(value) is not int for value in pts) or any(
            a >= b for a, b in zip(pts, pts[1:])):
        raise ValueError('the full native stream must have increasing packet timestamps')
    return stream['width'], stream['height'], Fraction(stream['time_base']), pts


@contextmanager
def pixels(path):
    command = [
        'ffmpeg', '-v', 'error', '-nostdin', '-threads', '1', '-i', str(path),
        '-map', '0:v:0', '-an', '-pix_fmt', 'rgba', '-fps_mode', 'passthrough',
        '-c:v', 'rawvideo', '-enc_time_base', 'demux', '-threads', '1', '-f', 'rawvideo', '-'
    ]
    with subprocess.Popen(command, stdout=subprocess.PIPE) as decoder:
        try:
            yield decoder.stdout
        except BaseException:
            decoder.kill()
            raise
        finally:
            decoder.stdout.close()
        if decoder.wait():
            raise ValueError(f'failed to read exact native pixels from {path.name}')


def segment(frame, width, x, y, length):
    start = (y*width+x)*PIXEL_BYTES
    return frame[start:start+length*PIXEL_BYTES]


def locate(frame, width, height):
    matches = []
    for y in range(height-7):
        line = segment(frame, width, 0, y, width)
        offset = line.find(MARKER_PREFIX)
        while offset >= 0:
            x = offset//PIXEL_BYTES
            if offset%PIXEL_BYTES == 0 and x+80 <= width and all(
                    segment(frame, width, x, y+dy, 16) == MARKER_PREFIX for dy in range(8)):
                matches.append((x,y))
            offset = line.find(MARKER_PREFIX, offset+1)
    if len(matches) != 1:
        raise ValueError('one unique off-card native marker is required')
    return matches[0]


def marker(frame, width, x, y):
    first = segment(frame, width, x, y, 80)
    if first[:len(MARKER_PREFIX)] != MARKER_PREFIX or any(
            segment(frame, width, x, y+dy, 80) != first for dy in range(1,8)):
        raise ValueError('the measured native marker changed or is incomplete')
    result=0
    for i in range(16):
        start=len(MARKER_PREFIX)+i*4*PIXEL_BYTES
        tile=first[start:start+4*PIXEL_BYTES]
        if tile not in (BLACK*4, WHITE*4):
            raise ValueError('the measured native marker has a non-binary pixel')
        result |= int(tile == WHITE*4)<<i
    return result


def geometry(capture, width, height, x, y):
    card = capture['geometry']['card']
    location = capture['geometry']['marker']
    if capture['geometry']['dpr'] != 1 or card[2:] != [325,530] or location[2:] != [80,8]:
        raise ValueError('native DPR1 card and marker dimensions are required')
    cx,cy,cw,ch = card
    mx,my,mw,mh = location
    if cx < mx+mw and cx+cw > mx and cy < my+mh and cy+ch > my:
        raise ValueError('the timing marker overlaps the delivered card')
    left,top=x-mx+cx,y-my+cy
    if (not 0 <= left <= width-cw or not 0 <= top <= height-ch or
            left != int(left) or top != int(top)):
        raise ValueError('the card does not map to a point-exact native crop')
    return int(left),int(top)


def verify(folder, container):
    source,card,receipt = (folder/f'window.{container}',folder/f'card.{container}',folder/'result.json')
    paths = (source,card,receipt)
    expected = {path.name:sha256(path) for path in paths}
    width,height,time_base,pts = probe(source)
    card_width,card_height,card_time_base,card_pts = probe(card)
    if (card_width,card_height) != (325,530) or card_time_base != time_base or card_pts != pts:
        raise ValueError('the delivered raster changed dimensions, packet count or native PTS')
    capture = json.loads(receipt.read_bytes())['displayCapture']
    history = {identifier: stamp for identifier,stamp,_ in capture['markerHistory']}
    series=[]
    with pixels(source) as window_pixels, pixels(card) as card_pixels:
        for i,stamp in enumerate(pts):
            full_frame=window_pixels.read(width*height*PIXEL_BYTES)
            card_frame=card_pixels.read(325*530*PIXEL_BYTES)
            if len(full_frame)!=width*height*PIXEL_BYTES or len(card_frame)!=325*530*PIXEL_BYTES:
                raise ValueError('decoded frame count differs from the native packet census')
            if i==0:
                x,y=locate(full_frame,width,height)
                left,top=geometry(capture,width,height,x,y)
            identifier=marker(full_frame,width,x,y)
            if identifier not in history:
                raise ValueError('native marker does not identify an observed application frame')
            for line in range(530):
                if segment(full_frame,width,left,top+line,325) != segment(card_frame,325,0,line,325):
                    raise ValueError('the delivered card changed an original native pixel')
            series.append({'pts':float(stamp*time_base),'ptsTicks':str(stamp),
                           'marker':identifier,'pageRafMs':history[identifier]})
        if window_pixels.read(1) or card_pixels.read(1):
            raise ValueError('decoded frames extend beyond the native packet census')
    if {path.name:sha256(path) for path in paths} != expected:
        raise ValueError('capture members changed during independent verification')
    return {'schema':'salah-r0040-native-readback/1','digests':expected,
            'timing':{'timeSeries':series,'timeBase':[str(time_base.numerator),str(time_base.denominator)],
                      'cardCrop':[left,top,325,530]}}


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder',type=Path)
    parser.add_argument('container',choices=('nut','mkv'))
    args=parser.parse_args()
    try:
        print(json.dumps(verify(args.folder.resolve(strict=True),args.container)))
    except (ValueError,OSError,KeyError,subprocess.CalledProcessError) as error:
        print(str(error),file=sys.stderr)
        raise SystemExit(1) from error
