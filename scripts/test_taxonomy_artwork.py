import struct
import unittest
import zlib

from plugin.taxonomy import check_png


def sample(width=1, pixels=b"\0\xff\0\xff\xff"):
    def chunk(kind, data):
        return (
            struct.pack(">I", len(data))
            + kind
            + data
            + struct.pack(">I", zlib.crc32(kind + data))
        )

    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", width, 1, 8, 6, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(pixels))
        + chunk(b"IEND", b"")
    )


class ArtworkTest(unittest.TestCase):
    def test_normalized_png(self):
        check_png(sample())

    def test_invalid_images(self):
        for data in (
            b"<svg/>",
            sample(1025),
            sample() + b"trailing",
            sample()[:-1] + b"\0",
            sample(pixels=b"\xff" * 5),
            sample(pixels=b"\0" * 10000),
        ):
            with self.subTest(length=len(data)), self.assertRaises(ValueError):
                check_png(data)
