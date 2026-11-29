"""Synthetic PNG fixture writers only; no capture or production pixel decoder.

The unfiltered arrays are explicit test inputs. Unsupported gray, indexed,
16-bit and animated forms exist solely as rejection controls.
"""
import struct
import zlib
import numpy as np


def chunk(kind, data):
    return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))


def encoded(samples):
    values = np.asarray(samples)
    if values.ndim == 2:
        colour = 0
    elif values.ndim == 3 and values.shape[2] in (3, 4):
        colour = 2 if values.shape[2] == 3 else 6
    else:
        raise ValueError('unsupported synthetic array shape')
    if values.dtype == np.uint8:
        depth, data = 8, values
    elif values.dtype == np.uint16:
        depth, data = 16, values.astype('>u2')
    else:
        raise ValueError('unsupported synthetic sample type')
    height, width = values.shape[:2]
    rows = b''.join(b'\0' + row.tobytes() for row in data)
    header = struct.pack('>IIBBBBB', width, height, depth, colour, 0, 0, 0)
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header)
            + chunk(b'IDAT', zlib.compress(rows)) + chunk(b'IEND', b''))


def indexed_png():
    header = struct.pack('>IIBBBBB', 325, 530, 8, 3, 0, 0, 0)
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header)
            + chunk(b'PLTE', b'\0\0\0') + chunk(b'IDAT', zlib.compress(bytes(326*530)))
            + chunk(b'IEND', b''))


def animated_png():
    header = struct.pack('>IIBBBBB', 325, 530, 8, 2, 0, 0, 0)
    frame = lambda seq: struct.pack('>IIIIIHHBB', seq, 325, 530, 0, 0, 100, 1000, 0, 0)
    rows = lambda code: zlib.compress((b'\0' + bytes([code]) * 975) * 530)
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header)
            + chunk(b'acTL', struct.pack('>II', 2, 0)) + chunk(b'fcTL', frame(0))
            + chunk(b'IDAT', rows(64)) + chunk(b'fcTL', frame(1))
            + chunk(b'fdAT', struct.pack('>I', 2) + rows(255)) + chunk(b'IEND', b''))
