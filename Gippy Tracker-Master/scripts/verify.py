"""Read the MIDI independently and compare its timeline to the original score."""
from collections import Counter
from decimal import Decimal
from hashlib import sha1
import json
from pathlib import Path
import re
import struct

root = Path(__file__).resolve().parents[1]
catalog = json.loads((root / "catalog.json").read_bytes())
entry, = catalog["tracks"]
for item in catalog["tracks"]:
    for field in ("cover", "score", "html", "midi"):
        assert (root / item[field]).is_file(), (item["id"], field)
    assert set(item["genres"]) <= set(catalog["genres"])
assert len({item["id"] for item in catalog["tracks"]}) == len(catalog["tracks"])
source = (root / entry["html"]).read_bytes()
assert sha1(f"blob {len(source)}\0".encode() + source).hexdigest() == entry["sourceBlob"]
original = json.loads(re.search(rb"const notes=(\[\[.*?\]\]);", source).group(1))
score = json.loads((root / entry["score"]).read_bytes())
assert original == score["notes"]
assert entry["notes"] == len(original)
assert entry["duration"] == score["duration"] == 281
assert round(max(note[0] + note[1] for note in original), 4) == score["noteEnd"] == 280.8225


def read_vlq(data, cursor):
    value = 0
    for _ in range(4):
        octet = data[cursor]
        cursor += 1
        value = (value << 7) + (octet & 127)
        if octet < 128:
            return value, cursor
    raise ValueError("Invalid variable-length quantity")


midi = (root / entry["midi"]).read_bytes()
assert midi[:4] == b"MThd"
size, format_id, tracks, ppq = struct.unpack_from(">IHHH", midi, 4)
assert (size, format_id, tracks, ppq) == (6, 1, 13, 9600)
cursor = 14
note_events = Counter()
assigned = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 9, 11]
read_names = []
tempos = []
for track in range(tracks):
    assert midi[cursor:cursor + 4] == b"MTrk"
    length, = struct.unpack_from(">I", midi, cursor + 4)
    cursor += 8
    end = cursor + length
    tick = 0
    eot = False
    while cursor < end:
        delta, cursor = read_vlq(midi, cursor)
        tick += delta
        status = midi[cursor]
        cursor += 1
        if status == 0xff:
            kind = midi[cursor]
            count, cursor = read_vlq(midi, cursor + 1)
            data = midi[cursor:cursor + count]
            cursor += count
            if kind == 0x51:
                assert track == tick == 0
                tempos.append(int.from_bytes(data, "big"))
            elif kind == 3 and track > 0:
                read_names.append(data.decode())
            elif kind == 0x2f:
                assert count == 0 and cursor == end
                eot = True
            continue
        assert status & 15 == assigned[track - 1] and track > 0
        kind = status & 0xf0
        if kind == 0xc0:
            assert midi[cursor] < 128
            cursor += 1
            continue
        pitch, velocity = midi[cursor:cursor + 2]
        assert kind in (0x80, 0x90) and pitch < 128 and velocity < 128
        note_events[track - 1, tick, kind, pitch, velocity] += 1
        cursor += 2
    assert eot
assert cursor == len(midi)
assert tempos == [697674] and round(60_000_000 / tempos[0]) == score["bpm"] == entry["bpm"]
assert read_names == score["channels"] and len(read_names) == entry["channels"]

expected = Counter()
ticks_per_second = Decimal(ppq * 1_000_000) / Decimal(tempos[0])
for start, duration, pitch, velocity, lane in original:
    onset = round(Decimal(str(start)) * ticks_per_second)
    release = round((Decimal(str(start)) + Decimal(str(duration))) * ticks_per_second)
    expected[lane, onset, 0x90, pitch, velocity] += 1
    expected[lane, max(onset + 1, release), 0x80, pitch, 0] += 1
assert expected == note_events
last = max(event[1] for event in note_events) / ticks_per_second
assert abs(float(last) - score["noteEnd"]) < .00008
print(f"HTML exacto. MIDI SMF 1: {tracks} pistas, {len(assigned)} canales, "
      f"{sum(note_events.values())} eventos de nota, 86 BPM, fin {float(last):.6f} s.")
