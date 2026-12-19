/**
 * O(1) fixed-capacity RingBuffer for `dsh-fast` sampling histories and rolling
 * latency windows (avoids O(n) `Array.shift()` / full-array slicing on hot paths).
 *
 * @module dsh-fast/ring-buffer
 */

export class RingBuffer<T> {
  private readonly buf: Array<T | undefined>
  private head = 0
  private count = 0

  constructor(readonly capacity: number) {
    if (!Number.isInteger(capacity) || capacity < 1) {
      throw new RangeError(`RingBuffer capacity must be a positive integer, got ${capacity}`)
    }
    this.buf = new Array<T | undefined>(capacity)
  }

  get size(): number {
    return this.count
  }

  /** O(1) append; overwrites oldest element when full. */
  push(item: T): void {
    const tail = (this.head + this.count) % this.capacity
    this.buf[tail] = item
    if (this.count < this.capacity) {
      this.count += 1
    } else {
      this.head = (this.head + 1) % this.capacity
    }
  }

  /** O(1) read of the most recently pushed item. */
  latest(): T | undefined {
    if (this.count === 0) return undefined
    const index = (this.head + this.count - 1) % this.capacity
    return this.buf[index]
  }

  /** Return all elements in chronological (oldest → newest) order. */
  toArray(): T[] {
    const out = new Array<T>(this.count)
    for (let i = 0; i < this.count; i += 1) {
      out[i] = this.buf[(this.head + i) % this.capacity]!
    }
    return out
  }

  clear(): void {
    this.buf.fill(undefined)
    this.head = 0
    this.count = 0
  }
}
