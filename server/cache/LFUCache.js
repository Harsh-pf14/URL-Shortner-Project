/**
 * Custom O(1) Least Frequently Used (LFU) Cache.
 *
 * Design:
 *  - A hash map (`nodeMap`) maps key -> Node for O(1) lookup.
 *  - A hash map (`freqMap`) maps frequency -> DoublyLinkedList of nodes
 *    that currently share that access frequency.
 *  - `minFreq` tracks the smallest frequency currently present, so eviction
 *    (removing the least-frequently-used, and least-recently-used among ties)
 *    is O(1): pop the tail of the list at `minFreq`.
 *
 * All operations (get, put, evict) run in O(1) amortized time.
 */

class Node {
  constructor(key, value) {
    this.key = key;
    this.value = value;
    this.freq = 1;
    this.prev = null;
    this.next = null;
  }
}

class DoublyLinkedList {
  constructor() {
    // Sentinel head/tail nodes simplify insert/remove logic
    this.head = new Node(null, null);
    this.tail = new Node(null, null);
    this.head.next = this.tail;
    this.tail.prev = this.head;
    this.size = 0;
  }

  // Insert node right after head (most-recently-used position within this frequency)
  addFront(node) {
    node.next = this.head.next;
    node.prev = this.head;
    this.head.next.prev = node;
    this.head.next = node;
    this.size++;
  }

  remove(node) {
    node.prev.next = node.next;
    node.next.prev = node.prev;
    node.prev = null;
    node.next = null;
    this.size--;
  }

  removeTail() {
    if (this.size === 0) return null;
    const node = this.tail.prev;
    this.remove(node);
    return node;
  }

  isEmpty() {
    return this.size === 0;
  }
}

class LFUCache {
  /**
   * @param {number} capacity - Maximum number of entries the cache can hold.
   */
  constructor(capacity = 500) {
    this.capacity = capacity;
    this.nodeMap = new Map(); // key -> Node
    this.freqMap = new Map(); // freq -> DoublyLinkedList
    this.minFreq = 0;
    this.hits = 0;
    this.misses = 0;
    this.evictions = 0;
  }

  _touch(node) {
    const oldFreq = node.freq;
    const oldList = this.freqMap.get(oldFreq);
    oldList.remove(node);

    if (oldList.isEmpty()) {
      this.freqMap.delete(oldFreq);
      if (this.minFreq === oldFreq) {
        this.minFreq = oldFreq + 1;
      }
    }

    node.freq += 1;
    if (!this.freqMap.has(node.freq)) {
      this.freqMap.set(node.freq, new DoublyLinkedList());
    }
    this.freqMap.get(node.freq).addFront(node);
  }

  /**
   * Retrieve a value from the cache. Increments its frequency on hit.
   * @param {string|number} key
   * @returns {*} the cached value, or undefined if not present
   */
  get(key) {
    if (!this.nodeMap.has(key)) {
      this.misses++;
      return undefined;
    }
    const node = this.nodeMap.get(key);
    this._touch(node);
    this.hits++;
    return node.value;
  }

  /**
   * Insert or update a value in the cache. Evicts the least-frequently-used
   * entry (oldest among ties) if capacity is exceeded.
   * @param {string|number} key
   * @param {*} value
   */
  put(key, value) {
    if (this.capacity <= 0) return;

    if (this.nodeMap.has(key)) {
      const node = this.nodeMap.get(key);
      node.value = value;
      this._touch(node);
      return;
    }

    if (this.nodeMap.size >= this.capacity) {
      const minList = this.freqMap.get(this.minFreq);
      if (minList) {
        const evicted = minList.removeTail();
        if (evicted) {
          this.nodeMap.delete(evicted.key);
          this.evictions++;
        }
        if (minList.isEmpty()) {
          this.freqMap.delete(this.minFreq);
        }
      }
    }

    const newNode = new Node(key, value);
    this.nodeMap.set(key, newNode);
    if (!this.freqMap.has(1)) {
      this.freqMap.set(1, new DoublyLinkedList());
    }
    this.freqMap.get(1).addFront(newNode);
    this.minFreq = 1;
  }

  /**
   * Remove a key from the cache entirely (e.g., after deletion or update in DB).
   * @param {string|number} key
   */
  delete(key) {
    if (!this.nodeMap.has(key)) return;
    const node = this.nodeMap.get(key);
    const list = this.freqMap.get(node.freq);
    list.remove(node);
    if (list.isEmpty()) {
      this.freqMap.delete(node.freq);
      if (this.minFreq === node.freq) {
        // recompute minFreq lazily; safe because cache is small enough
        this.minFreq = this.freqMap.size ? Math.min(...this.freqMap.keys()) : 0;
      }
    }
    this.nodeMap.delete(key);
  }

  has(key) {
    return this.nodeMap.has(key);
  }

  size() {
    return this.nodeMap.size;
  }

  getStats() {
    const total = this.hits + this.misses;
    return {
      capacity: this.capacity,
      currentSize: this.nodeMap.size,
      hits: this.hits,
      misses: this.misses,
      evictions: this.evictions,
      hitRate: total > 0 ? ((this.hits / total) * 100).toFixed(2) + '%' : '0.00%'
    };
  }

  clear() {
    this.nodeMap.clear();
    this.freqMap.clear();
    this.minFreq = 0;
    this.hits = 0;
    this.misses = 0;
    this.evictions = 0;
  }
}

// Singleton instance shared across the app (redirect cache: shortCode -> url row)
const redirectCache = new LFUCache(parseInt(process.env.LFU_CACHE_CAPACITY, 10) || 500);

module.exports = { LFUCache, redirectCache };
