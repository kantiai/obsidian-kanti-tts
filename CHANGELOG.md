# Changelog

## 1.0.4 (1 January 2027)

The voice is now [Kanti Tiny 1.0.2](https://github.com/kantiai/kanti-tts/blob/main/CHANGELOG.md).

- **Much faster.** The voice uses the vector instructions of the processor, which today's browsers offer. In our test on a Mac it made speech at least seven times as fast as before. Where a browser does not have them, a second file does the work at about the old speed. It draws on [warp-tts](https://github.com/chuanqisun/warp-tts) by [Chuanqi Sun](https://github.com/chuanqisun).
- **Better reading.** Dates, times with seconds, ratios, fractions, math signs, prices, web and network addresses, units and more accented letters are read better. Prices and negative readings were contributed by [langrenlibai](https://github.com/langrenlibai). Accented letters were reported by [rxolve](https://github.com/rxolve), and network addresses, seconds and device initials by [gtxaspec](https://github.com/gtxaspec).
- The 50 reference sentences give the same samples as before.

## 1.0.3 (31 December 2026)

- Titles such as Dr. and St. stay with the name that follows.
