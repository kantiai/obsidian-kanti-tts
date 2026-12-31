"""check_sound.py RAW TIMES: was there speech after each key press, soon, and for the whole long text?"""
import array
import sys

raw = open(sys.argv[1], "rb").read()
pcm = array.array("h", raw[: len(raw) // 2 * 2])
loud = [max(map(abs, pcm[i : i + 2400])) > 500 for i in range(0, len(pcm) - 2400, 2400)]
at = {w: float(t) for t, w in (line.split() for line in open(sys.argv[2]))}
for what in ("short", "window", "long"):
    start = next((i / 10 for i in range(int(at[what] * 10), len(loud)) if loud[i]), None)
    print(f"{what}: pressed at {at[what]:.1f} s, first sound at {start} s")
    assert start is not None and start - at[what] < 2.5, what
tail = loud[int((at["end"] - 10) * 10) : int(at["end"] * 10)]
print(f"long text: {sum(tail) / 10:.1f} of the last 10 s before {at['end']:.0f} s are speech")
assert sum(tail) > 40, "the long text stopped early"
print("PASS")
