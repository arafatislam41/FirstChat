# Synthetic history benchmark

Windows, Node 24.20. Run `npm run test:performance`. Generate one window of 40 ISO timestamps at a time and parse the oldest item in each. Assert strictly decreasing time. The first local run measured the following. CPU includes synthetic generation. Heap change is a noisy before/after sample including garbage collection.

|Logical rows|Windows|Wall ms|CPU ms|Heap delta bytes|
|---:|---:|---:|---:|---:|
|10000|250|13|16|659408|
|50000|1250|50|47|-209840|
|100000|2500|103|125|-592232|
|250000|6250|243|235|-561424|
|500000|12500|483|484|949456|
|1000000|25000|962|969|88136|

Investigate sustained doubling over this baseline on comparable hardware. This measures date parsing and fixture construction only. It cannot predict browser heap, DOM cost, Messenger latency or the number of messages reachable. Extended browser soak and live measurements remain unverified.

## Beta 2 metadata counter

Windows, Node 24.20.0, tests/performance/count.js. Each generated record had a verifiable identity. All five totals matched the inputs.

|Records|Elapsed ms|Heap change in bytes|
|---:|---:|---:|
|10,000|40.71|2,113,160|
|50,000|114.18|6,210,136|
|100,000|226.77|10,763,696|
|500,000|1,175.68|30,903,304|
|1,000,000|2,470.06|29,506,064|

Heap deltas vary with garbage collection and do not measure peak memory. This isolated counter benchmark excludes file parsing, DOM traversal, page loading and rendering. It cannot establish live accuracy, speed or memory use.
