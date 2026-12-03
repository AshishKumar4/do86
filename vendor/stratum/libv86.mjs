var __defProp = Object.defineProperty;
var __require = /* @__PURE__ */ ((x) => typeof require < "u" ? require : typeof Proxy < "u" ? new Proxy(x, {
  get: (a, b) => (typeof require < "u" ? require : a)[b]
}) : x)(function(x) {
  if (typeof require < "u") return require.apply(this, arguments);
  throw Error('Dynamic require of "' + x + '" is not supported');
});
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: !0 });
};

// src/const.js
var FLAG_CARRY = 1, FLAG_PARITY = 4, FLAG_ADJUST = 16, FLAG_ZERO = 64, FLAG_SIGN = 128, FLAG_TRAP = 256, FLAG_INTERRUPT = 512, FLAG_DIRECTION = 1024, FLAG_OVERFLOW = 2048;
var FLAG_VM = 1 << 17, FLAG_AC = 1 << 18, FLAG_VIF = 1 << 19, FLAG_VIP = 1 << 20, FLAG_ID = 1 << 21, FLAGS_DEFAULT = 2, REG_EAX = 0, REG_ECX = 1, REG_EDX = 2, REG_EBX = 3, REG_ESP = 4, REG_EBP = 5, REG_ESI = 6, REG_EDI = 7, REG_ES = 0, REG_CS = 1, REG_SS = 2, REG_DS = 3, REG_FS = 4, REG_GS = 5, REG_LDTR = 7, MMAP_BLOCK_BITS = 17, MMAP_BLOCK_SIZE = 1 << MMAP_BLOCK_BITS, MMAP_MAX = 4294967296, CR0_PG = 1 << 31, CR4_PAE = 32, FW_CFG_SIGNATURE = 0, FW_CFG_ID = 1, FW_CFG_RAM_SIZE = 3, FW_CFG_NB_CPUS = 5, FW_CFG_BOOT_MENU = 14, FW_CFG_MAX_CPUS = 15, FW_CFG_NUMA = 13, FW_CFG_FILE_DIR = 25, FW_CFG_CUSTOM_START = 32768, FW_CFG_FILE_START = 49152, FW_CFG_SIGNATURE_QEMU = 1431127377, WASM_TABLE_SIZE = 900, WASM_TABLE_OFFSET = 1024, MIXER_CHANNEL_LEFT = 0, MIXER_CHANNEL_RIGHT = 1, MIXER_CHANNEL_BOTH = 2, MIXER_SRC_MASTER = 0, MIXER_SRC_PCSPEAKER = 1, MIXER_SRC_DAC = 2;

// src/log.js
var LOG_LEVEL = -15786961;
function set_log_level(level) {
  LOG_LEVEL = level;
}

// src/lib.js
function pads(str, len) {
  return str = str || str === 0 ? str + "" : "", str.padEnd(len, " ");
}
function pad0(str, len) {
  return str = str || str === 0 ? str + "" : "", str.padStart(len, "0");
}
var view = function(constructor, memory, offset, length) {
  return offset >= 0, new Proxy(
    {},
    {
      get: function(target, property, receiver) {
        let b = new constructor(memory.buffer, offset, length), x = b[property];
        return typeof x == "function" ? x.bind(b) : (/^\d+$/.test(property), x);
      },
      set: function(target, property, value, receiver) {
        return /^\d+$/.test(property), new constructor(memory.buffer, offset, length)[property] = value, !0;
      }
    }
  );
};
// @__NO_SIDE_EFFECTS__
function h(n, len) {
  if (n)
    var str = n.toString(16);
  else
    var str = "";
  return "0x" + pad0(str.toUpperCase(), len || 1);
}
function hex_dump(buffer) {
  function hex(n, len) {
    return pad0(n.toString(16).toUpperCase(), len);
  }
  let result = [], offset = 0;
  for (; offset + 15 < buffer.length; offset += 16) {
    let line2 = hex(offset, 5) + "   ";
    for (let j = 0; j < 16; j++)
      line2 += hex(buffer[offset + j], 2) + " ";
    line2 += "  ";
    for (let j = 0; j < 16; j++) {
      let x = buffer[offset + j];
      line2 += x >= 33 && x !== 34 && x !== 92 && x <= 126 ? String.fromCharCode(x) : ".";
    }
    result.push(line2);
  }
  let line = hex(offset, 5) + "   ";
  for (; offset < buffer.length; offset++)
    line += hex(buffer[offset], 2) + " ";
  let remainder = offset & 15;
  line += "   ".repeat(16 - remainder), line += "  ";
  for (let j = 0; j < remainder; j++) {
    let x = buffer[offset + j];
    line += x >= 33 && x !== 34 && x !== 92 && x <= 126 ? String.fromCharCode(x) : ".";
  }
  return result.push(line), `
` + result.join(`
`) + `
`;
}
var get_rand_int;
if (typeof crypto < "u" && crypto.getRandomValues) {
  let rand_data = new Int32Array(1);
  get_rand_int = function() {
    return crypto.getRandomValues(rand_data), rand_data[0];
  };
} else if (typeof __require < "u") {
  let crypto2 = __require("crypto");
  get_rand_int = function() {
    return crypto2.randomBytes(4).readInt32LE(0);
  };
} else typeof process < "u" ? import("node:crypto").then((crypto2) => {
  get_rand_int = function() {
    return crypto2.randomBytes(4).readInt32LE(0);
  };
}) : void 0;
var int_log2;
if (typeof Math.clz32 == "function" && Math.clz32(0) === 32 && Math.clz32(74565) === 15 && Math.clz32(-1) === 0)
  int_log2 = function(x) {
    return x > 0, 31 - Math.clz32(x);
  };
else {
  for (int_log2_table = new Int8Array(256), i = 0, b = -2; i < 256; i++)
    i & i - 1 || b++, int_log2_table[i] = b;
  int_log2 = function(x) {
    x >>>= 0, x > 0;
    var tt = x >>> 16;
    if (tt) {
      var t = tt >>> 8;
      return t ? 24 + int_log2_table[t] : 16 + int_log2_table[tt];
    } else {
      var t = x >>> 8;
      return t ? 8 + int_log2_table[t] : int_log2_table[x];
    }
  };
}
var int_log2_table, i, b, round_up_to_next_power_of_2 = function(x) {
  return x >= 0, x <= 1 ? 1 : 1 << 1 + int_log2(x - 1);
};
function ByteQueue(size) {
  var data = new Uint8Array(size), start, end;
  size & size - 1, this.length = 0, this.push = function(item) {
    this.length === size || this.length++, data[end] = item, end = end + 1 & size - 1;
  }, this.shift = function() {
    if (this.length) {
      var item = data[start];
      return start = start + 1 & size - 1, this.length--, item;
    } else
      return -1;
  }, this.peek = function() {
    return this.length ? data[start] : -1;
  }, this.clear = function() {
    start = 0, end = 0, this.length = 0;
  }, this.clear();
}
function FloatQueue(size) {
  this.size = size, this.data = new Float32Array(size), this.start = 0, this.end = 0, this.length = 0, size & size - 1;
}
FloatQueue.prototype.push = function(item) {
  this.length === this.size ? this.start = this.start + 1 & this.size - 1 : this.length++, this.data[this.end] = item, this.end = this.end + 1 & this.size - 1;
};
FloatQueue.prototype.shift = function() {
  if (this.length) {
    var item = this.data[this.start];
    return this.start = this.start + 1 & this.size - 1, this.length--, item;
  } else
    return;
};
FloatQueue.prototype.shift_block = function(count) {
  var slice = new Float32Array(count);
  count > this.length && (count = this.length);
  var slice_end = this.start + count, partial = this.data.subarray(this.start, slice_end);
  return slice.set(partial), slice_end >= this.size && (slice_end -= this.size, slice.set(this.data.subarray(0, slice_end), partial.length)), this.start = slice_end, this.length -= count, slice;
};
FloatQueue.prototype.peek = function() {
  if (this.length)
    return this.data[this.start];
};
FloatQueue.prototype.clear = function() {
  this.start = 0, this.end = 0, this.length = 0;
};
function CircularQueue(size) {
  this.data = [], this.index = 0, this.size = size;
}
CircularQueue.prototype.add = function(item) {
  this.data[this.index] = item, this.index = (this.index + 1) % this.size;
};
CircularQueue.prototype.toArray = function() {
  return [].slice.call(this.data, this.index).concat([].slice.call(this.data, 0, this.index));
};
CircularQueue.prototype.clear = function() {
  this.data = [], this.index = 0;
};
CircularQueue.prototype.set = function(new_data) {
  this.data = new_data, this.index = 0;
};
function dump_file(ab, name) {
  Array.isArray(ab) || (ab = [ab]);
  var blob = new Blob(ab);
  download(blob, name);
}
function download(file_or_blob, name) {
  var a = document.createElement("a");
  if (a.download = name, a.href = window.URL.createObjectURL(file_or_blob), a.dataset.downloadurl = ["application/octet-stream", a.download, a.href].join(":"), document.createEvent) {
    var ev = document.createEvent("MouseEvent");
    ev.initMouseEvent(
      "click",
      !0,
      !0,
      window,
      0,
      0,
      0,
      0,
      0,
      !1,
      !1,
      !1,
      !1,
      0,
      null
    ), a.dispatchEvent(ev);
  } else
    a.click();
  window.URL.revokeObjectURL(a.href);
}
var Bitmap = function(length_or_buffer) {
  typeof length_or_buffer == "number" ? this.view = new Uint8Array(length_or_buffer + 7 >> 3) : length_or_buffer instanceof ArrayBuffer ? this.view = new Uint8Array(length_or_buffer) : void 0;
};
Bitmap.prototype.set = function(index, value) {
  let bit_index = index & 7, byte_index = index >> 3, bit_mask = 1 << bit_index;
  this.view[byte_index] = value ? this.view[byte_index] | bit_mask : this.view[byte_index] & ~bit_mask;
};
Bitmap.prototype.get = function(index) {
  let bit_index = index & 7, byte_index = index >> 3;
  return this.view[byte_index] >> bit_index & 1;
};
Bitmap.prototype.get_buffer = function() {
  return this.view.buffer;
};
var load_file, get_file_size;
if (typeof XMLHttpRequest > "u" || typeof process < "u" && process.versions && process.versions.node) {
  let fs, get_fs = async function() {
    return typeof __require < "u" ? __require("fs").promises : import("node:fs/promises");
  };
  load_file = async function(filename, options, n_tries) {
    if (fs || (fs = await get_fs()), options.range) {
      options.as_json;
      let fd = await fs.open(filename, "r"), length = options.range.length, buffer = Buffer.allocUnsafe(length);
      try {
        let result = await fd.read({
          buffer,
          position: options.range.start
        });
        result.bytesRead;
      } finally {
        await fd.close();
      }
      options.done && options.done(new Uint8Array(buffer));
    } else {
      let o = {
        encoding: options.as_json ? "utf-8" : null
      }, data = await fs.readFile(filename, o), result = options.as_json ? JSON.parse(data) : new Uint8Array(data).buffer;
      options.done(result);
    }
  }, get_file_size = async function(path) {
    return fs || (fs = await get_fs()), (await fs.stat(path)).size;
  };
} else
  load_file = async function(filename, options, n_tries) {
    var http = new XMLHttpRequest();
    let abort = () => http.abort();
    if (options.signal) {
      if (options.signal.aborted) return;
      options.signal.addEventListener("abort", abort, { once: !0 });
    }
    if (http.open(options.method || "get", filename, !0), options.as_json ? http.responseType = "json" : http.responseType = "arraybuffer", options.headers)
      for (var header_names = Object.keys(options.headers), i = 0; i < header_names.length; i++) {
        var name = header_names[i];
        http.setRequestHeader(name, options.headers[name]);
      }
    if (options.range) {
      let start = options.range.start, end = start + options.range.length - 1;
      http.setRequestHeader("Range", "bytes=" + start + "-" + end), http.setRequestHeader("X-Accept-Encoding", "identity"), http.onreadystatechange = function() {
        http.status === 200 && (console.error("Server sent full file in response to ranged request, aborting", { filename }), http.abort());
      };
    }
    http.onload = function(e) {
      if (options.signal && options.signal.removeEventListener("abort", abort), http.readyState === 4) {
        if (http.status !== 200 && http.status !== 206)
          console.error("Loading the image " + filename + " failed (status %d)", http.status), http.status >= 500 && http.status < 600 && retry();
        else if (http.response) {
          if (options.range) {
            let enc = http.getResponseHeader("Content-Encoding");
            enc && enc !== "identity" && console.error("Server sent Content-Encoding in response to ranged request", { filename, enc });
          }
          options.done && options.done(http.response, http);
        }
      }
    }, http.onerror = function(e) {
      options.signal && options.signal.removeEventListener("abort", abort), console.error("Loading the image " + filename + " failed", e), retry();
    }, options.progress && (http.onprogress = function(e) {
      options.progress(e);
    }), http.send(null);
    function retry() {
      let number_of_tries = n_tries || 0, timeout = [1, 1, 2, 3, 5, 8, 13, 21][number_of_tries] || 34;
      setTimeout(() => {
        load_file(filename, options, number_of_tries + 1);
      }, 1e3 * timeout);
    }
  }, get_file_size = async function(url) {
    return new Promise((resolve, reject) => {
      load_file(url, {
        done: (buffer, http) => {
          var header = http.getResponseHeader("Content-Range") || "", match = header.match(/\/(\d+)\s*$/);
          if (match)
            resolve(+match[1]);
          else {
            let error = new Error("`Range: bytes=...` header not supported (Got `" + header + "`)");
            reject(error);
          }
        },
        headers: {
          Range: "bytes=0-0",
          "X-Accept-Encoding": "identity"
        }
      });
    });
  };
function read_sized_string_from_mem(mem, offset, len) {
  return offset >>>= 0, len >>>= 0, String.fromCharCode(...new Uint8Array(mem.buffer, offset, len));
}
var CHARMAPS = {
  cp437: " \u263A\u263B\u2665\u2666\u2663\u2660\u2022\u25D8\u25CB\u25D9\u2642\u2640\u266A\u266B\u263C\u25BA\u25C4\u2195\u203C\xB6\xA7\u25AC\u21A8\u2191\u2193\u2192\u2190\u221F\u2194\u25B2\u25BC !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~\u2302\xC7\xFC\xE9\xE2\xE4\xE0\xE5\xE7\xEA\xEB\xE8\xEF\xEE\xEC\xC4\xC5\xC9\xE6\xC6\xF4\xF6\xF2\xFB\xF9\xFF\xD6\xDC\xA2\xA3\xA5\u20A7\u0192\xE1\xED\xF3\xFA\xF1\xD1\xAA\xBA\xBF\u2310\xAC\xBD\xBC\xA1\xAB\xBB\u2591\u2592\u2593\u2502\u2524\u2561\u2562\u2556\u2555\u2563\u2551\u2557\u255D\u255C\u255B\u2510\u2514\u2534\u252C\u251C\u2500\u253C\u255E\u255F\u255A\u2554\u2569\u2566\u2560\u2550\u256C\u2567\u2568\u2564\u2565\u2559\u2558\u2552\u2553\u256B\u256A\u2518\u250C\u2588\u2584\u258C\u2590\u2580\u03B1\xDF\u0393\u03C0\u03A3\u03C3\xB5\u03C4\u03A6\u0398\u03A9\u03B4\u221E\u03C6\u03B5\u2229\u2261\xB1\u2265\u2264\u2320\u2321\xF7\u2248\xB0\u2219\xB7\u221A\u207F\xB2\u25A0 ",
  cp858: "\xC7\xFC\xE9\xE2\xE4\xE0\xE5\xE7\xEA\xEB\xE8\xEF\xEE\xEC\xC4\xC5\xC9\xE6\xC6\xF4\xF6\xF2\xFB\xF9\xFF\xD6\xDC\xF8\xA3\xD8\xD7\u0192\xE1\xED\xF3\xFA\xF1\xD1\xAA\xBA\xBF\xAE\xAC\xBD\xBC\xA1\xAB\xBB\u2591\u2592\u2593\u2502\u2524\xC1\xC2\xC0\xA9\u2563\u2551\u2557\u255D\xA2\xA5\u2510\u2514\u2534\u252C\u251C\u2500\u253C\xE3\xC3\u255A\u2554\u2569\u2566\u2560\u2550\u256C\xA4\xF0\xD0\xCA\xCB\xC8\u20AC\xCD\xCE\xCF\u2518\u250C\u2588\u2584\xA6\xCC\u2580\xD3\xDF\xD4\xD2\xF5\xD5\xB5\xFE\xDE\xDA\xDB\xD9\xFD\xDD\xAF\xB4\xAD\xB1\u2017\xBE\xB6\xA7\xF7\xB8\xB0\xA8\xB7\xB9\xB3\xB2\u25A0 "
};
CHARMAPS.cp858 = CHARMAPS.cp437.slice(0, 128) + CHARMAPS.cp858;
CHARMAPS.ascii = CHARMAPS.cp437.split("").map((c, i) => i > 31 && i < 128 ? c : ".").join("");
function get_charmap(encoding) {
  return encoding && CHARMAPS[encoding] ? CHARMAPS[encoding] : CHARMAPS.cp437;
}

// src/buffer.js
var BLOCK_SIZE = 256, ASYNC_SAFE = !1;
function SyncBuffer(buffer) {
  buffer instanceof ArrayBuffer, this.buffer = buffer, this.byteLength = buffer.byteLength, this.onload = void 0, this.onprogress = void 0;
}
SyncBuffer.prototype.load = function() {
  this.onload && this.onload({ buffer: this.buffer });
};
SyncBuffer.prototype.get = function(start, len, fn) {
  start + len <= this.byteLength, fn(new Uint8Array(this.buffer, start, len));
};
SyncBuffer.prototype.get_and_cache = function(start, len, fn) {
  this.get(start, len, fn);
};
SyncBuffer.prototype.get_from_cache = function(start, len) {
  return start + len <= this.byteLength, new Uint8Array(this.buffer, start, len);
};
SyncBuffer.prototype.set = function(start, slice, fn) {
  start + slice.byteLength <= this.byteLength, new Uint8Array(this.buffer, start, slice.byteLength).set(slice), fn();
};
SyncBuffer.prototype.get_buffer = function(fn) {
  fn(this.buffer);
};
SyncBuffer.prototype.get_state = function() {
  let state = [];
  return state[0] = this.byteLength, state[1] = new Uint8Array(this.buffer), state;
};
SyncBuffer.prototype.set_state = function(state) {
  this.byteLength = state[0], this.buffer = state[1].slice().buffer;
};
function AsyncXHRBuffer(filename, size, fixed_chunk_size) {
  this.filename = filename, this.byteLength = size, this.block_cache = /* @__PURE__ */ new Map(), this.block_cache_is_write = /* @__PURE__ */ new Set(), this.fixed_chunk_size = fixed_chunk_size, this.cache_reads = !!fixed_chunk_size, this.onload = void 0, this.onprogress = void 0;
}
AsyncXHRBuffer.prototype.load = async function() {
  if (this.byteLength !== void 0) {
    this.onload && this.onload(/* @__PURE__ */ Object.create(null));
    return;
  }
  let size = await get_file_size(this.filename);
  this.byteLength = size, this.onload && this.onload(/* @__PURE__ */ Object.create(null));
};
AsyncXHRBuffer.prototype.get_from_cache = function(offset, len) {
  for (var number_of_blocks = len / BLOCK_SIZE, block_index = offset / BLOCK_SIZE, i = 0; i < number_of_blocks; i++) {
    var block = this.block_cache.get(block_index + i);
    if (!block)
      return;
  }
  if (number_of_blocks === 1)
    return this.block_cache.get(block_index);
  for (var result = new Uint8Array(len), i = 0; i < number_of_blocks; i++)
    result.set(this.block_cache.get(block_index + i), i * BLOCK_SIZE);
  return result;
};
AsyncXHRBuffer.prototype.get = function(offset, len, fn, options) {
  offset + len <= this.byteLength, offset % BLOCK_SIZE, len % BLOCK_SIZE;
  var block = this.get_from_cache(offset, len);
  if (block) {
    ASYNC_SAFE ? setTimeout(fn.bind(this, block), 0) : fn(block);
    return;
  }
  var requested_start = offset, requested_length = len;
  this.fixed_chunk_size && (requested_start = offset - offset % this.fixed_chunk_size, requested_length = Math.ceil((offset - requested_start + len) / this.fixed_chunk_size) * this.fixed_chunk_size), load_file(this.filename, {
    done: function(buffer) {
      var block2 = new Uint8Array(buffer);
      this.handle_read(requested_start, requested_length, block2), fn(requested_start === offset && requested_length === len ? block2 : block2.subarray(offset - requested_start, offset - requested_start + len));
    }.bind(this),
    range: { start: requested_start, length: requested_length },
    signal: options?.signal
  });
};
AsyncXHRBuffer.prototype.get_and_cache = function(offset, len, fn, options) {
  this.get(offset, len, function(block) {
    let start_block = offset / BLOCK_SIZE, block_count = len / BLOCK_SIZE;
    for (let i = 0; i < block_count; i++)
      this.block_cache.has(start_block + i) || this.block_cache.set(start_block + i, block.slice(i * BLOCK_SIZE, (i + 1) * BLOCK_SIZE));
    fn(block);
  }.bind(this), options);
};
AsyncXHRBuffer.prototype.set = function(start, data, fn) {
  var len = data.length;
  start + data.byteLength <= this.byteLength, start % BLOCK_SIZE, len % BLOCK_SIZE;
  for (var start_block = start / BLOCK_SIZE, block_count = len / BLOCK_SIZE, i = 0; i < block_count; i++) {
    var block = this.block_cache.get(start_block + i);
    if (block === void 0) {
      let data_slice = data.slice(i * BLOCK_SIZE, (i + 1) * BLOCK_SIZE);
      this.block_cache.set(start_block + i, data_slice);
    } else {
      let data_slice = data.subarray(i * BLOCK_SIZE, (i + 1) * BLOCK_SIZE);
      block.byteLength, data_slice.length, block.set(data_slice);
    }
    this.block_cache_is_write.add(start_block + i);
  }
  fn();
};
AsyncXHRBuffer.prototype.handle_read = function(offset, len, block) {
  for (var start_block = offset / BLOCK_SIZE, block_count = len / BLOCK_SIZE, i = 0; i < block_count; i++) {
    let cached_block = this.block_cache.get(start_block + i);
    cached_block ? block.set(cached_block, i * BLOCK_SIZE) : this.cache_reads && this.block_cache.set(start_block + i, block.slice(i * BLOCK_SIZE, (i + 1) * BLOCK_SIZE));
  }
};
AsyncXHRBuffer.prototype.get_buffer = function(fn) {
  fn();
};
AsyncXHRBuffer.prototype.get_state = function() {
  let state = [], block_cache = [];
  for (let [index, block] of this.block_cache)
    isFinite(index), this.block_cache_is_write.has(index) && block_cache.push([index, block]);
  return state[0] = block_cache, state;
};
AsyncXHRBuffer.prototype.set_state = function(state) {
  let block_cache = state[0];
  this.block_cache.clear(), this.block_cache_is_write.clear();
  for (let [index, block] of block_cache)
    isFinite(index), this.block_cache.set(index, block), this.block_cache_is_write.add(index);
};
function AsyncXHRPartfileBuffer(filename, size, fixed_chunk_size, partfile_alt_format, zstd_decompress) {
  let parts = filename.match(/\.[^\.]+(\.zst)?$/);
  this.extension = parts ? parts[0] : "", this.basename = filename.substring(0, filename.length - this.extension.length), this.is_zstd = this.extension.endsWith(".zst"), this.basename.endsWith("/") || (this.basename += "-"), this.block_cache = /* @__PURE__ */ new Map(), this.block_cache_is_write = /* @__PURE__ */ new Set(), this.byteLength = size, this.fixed_chunk_size = fixed_chunk_size, this.partfile_alt_format = !!partfile_alt_format, this.zstd_decompress = zstd_decompress, this.cache_reads = !!fixed_chunk_size, this.onload = void 0, this.onprogress = void 0;
}
AsyncXHRPartfileBuffer.prototype.load = function() {
  if (this.byteLength !== void 0) {
    this.onload && this.onload(/* @__PURE__ */ Object.create(null));
    return;
  }
  this.onload && this.onload(/* @__PURE__ */ Object.create(null));
};
AsyncXHRPartfileBuffer.prototype.get = function(offset, len, fn, options) {
  offset + len <= this.byteLength, offset % BLOCK_SIZE, len % BLOCK_SIZE;
  let block = this.get_from_cache(offset, len);
  if (block) {
    ASYNC_SAFE ? setTimeout(fn.bind(this, block), 0) : fn(block);
    return;
  }
  if (this.fixed_chunk_size) {
    let start_index = Math.floor(offset / this.fixed_chunk_size), m_offset = offset - start_index * this.fixed_chunk_size;
    m_offset >= 0;
    let total_count = Math.ceil((m_offset + len) / this.fixed_chunk_size), blocks = new Uint8Array(total_count * this.fixed_chunk_size), finished = 0;
    for (let i = 0; i < total_count; i++) {
      let offset2 = (start_index + i) * this.fixed_chunk_size, part_filename = this.partfile_alt_format ? (
        // matches output of gnu split:
        //   split -b 512 -a8 -d --additional-suffix .img w95.img w95-
        this.basename + (start_index + i + "").padStart(8, "0") + this.extension
      ) : this.basename + offset2 + "-" + (offset2 + this.fixed_chunk_size) + this.extension, block2 = this.get_from_cache(offset2, this.fixed_chunk_size);
      block2 ? (blocks.set(block2, i * this.fixed_chunk_size), finished++, finished === total_count && fn(blocks.subarray(m_offset, m_offset + len))) : load_file(part_filename, {
        done: async function(buffer) {
          let block3 = new Uint8Array(buffer);
          if (this.is_zstd) {
            let decompressed = await this.zstd_decompress(this.fixed_chunk_size, block3);
            block3 = new Uint8Array(decompressed);
          }
          blocks.set(block3, i * this.fixed_chunk_size), this.handle_read((start_index + i) * this.fixed_chunk_size, this.fixed_chunk_size | 0, block3), finished++, finished === total_count && fn(blocks.subarray(m_offset, m_offset + len));
        }.bind(this),
        signal: options?.signal
      });
    }
  } else {
    let part_filename = this.basename + offset + "-" + (offset + len) + this.extension;
    load_file(part_filename, {
      done: function(buffer) {
        buffer.byteLength;
        var block2 = new Uint8Array(buffer);
        this.handle_read(offset, len, block2), fn(block2);
      }.bind(this),
      signal: options?.signal
    });
  }
};
AsyncXHRPartfileBuffer.prototype.get_from_cache = AsyncXHRBuffer.prototype.get_from_cache;
AsyncXHRPartfileBuffer.prototype.get_and_cache = AsyncXHRBuffer.prototype.get_and_cache;
AsyncXHRPartfileBuffer.prototype.set = AsyncXHRBuffer.prototype.set;
AsyncXHRPartfileBuffer.prototype.handle_read = AsyncXHRBuffer.prototype.handle_read;
AsyncXHRPartfileBuffer.prototype.get_state = AsyncXHRBuffer.prototype.get_state;
AsyncXHRPartfileBuffer.prototype.set_state = AsyncXHRBuffer.prototype.set_state;
function SyncFileBuffer(file) {
  this.file = file, this.byteLength = file.size, file.size > 1 << 30 && console.warn("SyncFileBuffer: Allocating buffer of " + (file.size >> 20) + " MB ..."), this.buffer = new ArrayBuffer(file.size), this.onload = void 0, this.onprogress = void 0;
}
SyncFileBuffer.prototype.load = function() {
  this.load_next(0);
};
SyncFileBuffer.prototype.load_next = function(start) {
  var filereader = new FileReader();
  if (filereader.onload = function(e) {
    var buffer = new Uint8Array(e.target.result);
    new Uint8Array(this.buffer, start).set(buffer), this.load_next(start + 4194304);
  }.bind(this), this.onprogress && this.onprogress({
    loaded: start,
    total: this.byteLength,
    lengthComputable: !0
  }), start < this.byteLength) {
    var end = Math.min(start + 4194304, this.byteLength), slice = this.file.slice(start, end);
    filereader.readAsArrayBuffer(slice);
  } else
    this.file = void 0, this.onload && this.onload({ buffer: this.buffer });
};
SyncFileBuffer.prototype.get = SyncBuffer.prototype.get;
SyncFileBuffer.prototype.get_and_cache = SyncBuffer.prototype.get_and_cache;
SyncFileBuffer.prototype.get_from_cache = SyncBuffer.prototype.get_from_cache;
SyncFileBuffer.prototype.set = SyncBuffer.prototype.set;
SyncFileBuffer.prototype.get_buffer = SyncBuffer.prototype.get_buffer;
SyncFileBuffer.prototype.get_state = SyncBuffer.prototype.get_state;
SyncFileBuffer.prototype.set_state = SyncBuffer.prototype.set_state;
function AsyncFileBuffer(file) {
  this.file = file, this.byteLength = file.size, this.block_cache = /* @__PURE__ */ new Map(), this.block_cache_is_write = /* @__PURE__ */ new Set(), this.onload = void 0, this.onprogress = void 0;
}
AsyncFileBuffer.prototype.load = function() {
  this.onload && this.onload(/* @__PURE__ */ Object.create(null));
};
AsyncFileBuffer.prototype.get = function(offset, len, fn) {
  offset % BLOCK_SIZE, len % BLOCK_SIZE;
  var block = this.get_from_cache(offset, len);
  if (block) {
    fn(block);
    return;
  }
  var fr = new FileReader();
  fr.onload = function(e) {
    var buffer = e.target.result, block2 = new Uint8Array(buffer);
    this.handle_read(offset, len, block2), fn(block2);
  }.bind(this), fr.readAsArrayBuffer(this.file.slice(offset, offset + len));
};
AsyncFileBuffer.prototype.get_from_cache = AsyncXHRBuffer.prototype.get_from_cache;
AsyncFileBuffer.prototype.get_and_cache = AsyncXHRBuffer.prototype.get_and_cache;
AsyncFileBuffer.prototype.set = AsyncXHRBuffer.prototype.set;
AsyncFileBuffer.prototype.handle_read = AsyncXHRBuffer.prototype.handle_read;
AsyncFileBuffer.prototype.get_state = AsyncXHRBuffer.prototype.get_state;
AsyncFileBuffer.prototype.set_state = AsyncXHRBuffer.prototype.set_state;
AsyncFileBuffer.prototype.get_buffer = function(fn) {
  fn();
};
AsyncFileBuffer.prototype.get_as_file = function(name) {
  for (var parts = [], existing_blocks = Array.from(this.block_cache.keys()).sort(function(x, y) {
    return x - y;
  }), current_offset = 0, i = 0; i < existing_blocks.length; i++) {
    var block_index = existing_blocks[i], block = this.block_cache.get(block_index), start = block_index * BLOCK_SIZE;
    start >= current_offset, start !== current_offset && (parts.push(this.file.slice(current_offset, start)), current_offset = start), parts.push(block), current_offset += block.length;
  }
  current_offset !== this.file.size && parts.push(this.file.slice(current_offset));
  var file = new File(parts, name);
  return file.size, this.file.size, file;
};
function buffer_from_object(obj, zstd_decompress_worker) {
  if (typeof obj.get == "function" && typeof obj.set == "function")
    return obj;
  if (obj.buffer instanceof ArrayBuffer)
    return new SyncBuffer(obj.buffer);
  if (typeof File < "u" && obj.buffer instanceof File) {
    let is_async = obj.async;
    return is_async === void 0 && (is_async = obj.buffer.size >= 256 * 1024 * 1024), is_async ? new AsyncFileBuffer(obj.buffer) : new SyncFileBuffer(obj.buffer);
  } else {
    if (obj.url)
      return obj.use_parts ? new AsyncXHRPartfileBuffer(obj.url, obj.size, obj.fixed_chunk_size, !1, zstd_decompress_worker) : new AsyncXHRBuffer(obj.url, obj.size, obj.fixed_chunk_size);
    "" + obj.url + obj.buffer;
  }
}

// src/dma.js
function DMA(cpu) {
  this.cpu = cpu, this.channel_page = new Uint8Array(8), this.channel_pagehi = new Uint8Array(8), this.channel_addr = new Uint16Array(8), this.channel_addr_init = new Uint16Array(8), this.channel_count = new Uint16Array(8), this.channel_count_init = new Uint16Array(8), this.channel_mask = new Uint8Array(8), this.channel_mode = new Uint8Array(8), this.unmask_listeners = [], this.lsb_msb_flipflop = 0;
  var io = cpu.io;
  io.register_write(0, this, this.port_addr_write.bind(this, 0)), io.register_write(2, this, this.port_addr_write.bind(this, 1)), io.register_write(4, this, this.port_addr_write.bind(this, 2)), io.register_write(6, this, this.port_addr_write.bind(this, 3)), io.register_write(1, this, this.port_count_write.bind(this, 0)), io.register_write(3, this, this.port_count_write.bind(this, 1)), io.register_write(5, this, this.port_count_write.bind(this, 2)), io.register_write(7, this, this.port_count_write.bind(this, 3)), io.register_read(0, this, this.port_addr_read.bind(this, 0)), io.register_read(2, this, this.port_addr_read.bind(this, 1)), io.register_read(4, this, this.port_addr_read.bind(this, 2)), io.register_read(6, this, this.port_addr_read.bind(this, 3)), io.register_read(1, this, this.port_count_read.bind(this, 0)), io.register_read(3, this, this.port_count_read.bind(this, 1)), io.register_read(5, this, this.port_count_read.bind(this, 2)), io.register_read(7, this, this.port_count_read.bind(this, 3)), io.register_write(192, this, this.port_addr_write.bind(this, 4)), io.register_write(196, this, this.port_addr_write.bind(this, 5)), io.register_write(200, this, this.port_addr_write.bind(this, 6)), io.register_write(204, this, this.port_addr_write.bind(this, 7)), io.register_write(194, this, this.port_count_write.bind(this, 4)), io.register_write(198, this, this.port_count_write.bind(this, 5)), io.register_write(202, this, this.port_count_write.bind(this, 6)), io.register_write(206, this, this.port_count_write.bind(this, 7)), io.register_read(192, this, this.port_addr_read.bind(this, 4)), io.register_read(196, this, this.port_addr_read.bind(this, 5)), io.register_read(200, this, this.port_addr_read.bind(this, 6)), io.register_read(204, this, this.port_addr_read.bind(this, 7)), io.register_read(194, this, this.port_count_read.bind(this, 4)), io.register_read(198, this, this.port_count_read.bind(this, 5)), io.register_read(202, this, this.port_count_read.bind(this, 6)), io.register_read(206, this, this.port_count_read.bind(this, 7)), io.register_write(135, this, this.port_page_write.bind(this, 0)), io.register_write(131, this, this.port_page_write.bind(this, 1)), io.register_write(129, this, this.port_page_write.bind(this, 2)), io.register_write(130, this, this.port_page_write.bind(this, 3)), io.register_write(143, this, this.port_page_write.bind(this, 4)), io.register_write(139, this, this.port_page_write.bind(this, 5)), io.register_write(137, this, this.port_page_write.bind(this, 6)), io.register_write(138, this, this.port_page_write.bind(this, 7)), io.register_read(135, this, this.port_page_read.bind(this, 0)), io.register_read(131, this, this.port_page_read.bind(this, 1)), io.register_read(129, this, this.port_page_read.bind(this, 2)), io.register_read(130, this, this.port_page_read.bind(this, 3)), io.register_read(143, this, this.port_page_read.bind(this, 4)), io.register_read(139, this, this.port_page_read.bind(this, 5)), io.register_read(137, this, this.port_page_read.bind(this, 6)), io.register_read(138, this, this.port_page_read.bind(this, 7)), io.register_write(1159, this, this.port_pagehi_write.bind(this, 0)), io.register_write(1155, this, this.port_pagehi_write.bind(this, 1)), io.register_write(1153, this, this.port_pagehi_write.bind(this, 2)), io.register_write(1154, this, this.port_pagehi_write.bind(this, 3)), io.register_write(1163, this, this.port_pagehi_write.bind(this, 5)), io.register_write(1161, this, this.port_pagehi_write.bind(this, 6)), io.register_write(1162, this, this.port_pagehi_write.bind(this, 7)), io.register_read(1159, this, this.port_pagehi_read.bind(this, 0)), io.register_read(1155, this, this.port_pagehi_read.bind(this, 1)), io.register_read(1153, this, this.port_pagehi_read.bind(this, 2)), io.register_read(1154, this, this.port_pagehi_read.bind(this, 3)), io.register_read(1163, this, this.port_pagehi_read.bind(this, 5)), io.register_read(1161, this, this.port_pagehi_read.bind(this, 6)), io.register_read(1162, this, this.port_pagehi_read.bind(this, 7)), io.register_write(10, this, this.port_singlemask_write.bind(this, 0)), io.register_write(212, this, this.port_singlemask_write.bind(this, 4)), io.register_write(15, this, this.port_multimask_write.bind(this, 0)), io.register_write(222, this, this.port_multimask_write.bind(this, 4)), io.register_read(15, this, this.port_multimask_read.bind(this, 0)), io.register_read(222, this, this.port_multimask_read.bind(this, 4)), io.register_write(11, this, this.port_mode_write.bind(this, 0)), io.register_write(214, this, this.port_mode_write.bind(this, 4)), io.register_write(12, this, this.portC_write), io.register_write(216, this, this.portC_write);
}
DMA.prototype.get_state = function() {
  return [
    this.channel_page,
    this.channel_pagehi,
    this.channel_addr,
    this.channel_addr_init,
    this.channel_count,
    this.channel_count_init,
    this.channel_mask,
    this.channel_mode,
    this.lsb_msb_flipflop
  ];
};
DMA.prototype.set_state = function(state) {
  this.channel_page = state[0], this.channel_pagehi = state[1], this.channel_addr = state[2], this.channel_addr_init = state[3], this.channel_count = state[4], this.channel_count_init = state[5], this.channel_mask = state[6], this.channel_mode = state[7], this.lsb_msb_flipflop = state[8];
};
DMA.prototype.port_count_write = function(channel, data_byte) {
  "" + channel + h(data_byte), 16, this.channel_count[channel] = this.flipflop_get(this.channel_count[channel], data_byte, !1), this.channel_count_init[channel] = this.flipflop_get(this.channel_count_init[channel], data_byte, !0);
};
DMA.prototype.port_count_read = function(channel) {
  return "" + channel + h(this.channel_count[channel]), 16, this.flipflop_read(this.channel_count[channel]);
};
DMA.prototype.port_addr_write = function(channel, data_byte) {
  "" + channel + h(data_byte), 16, this.channel_addr[channel] = this.flipflop_get(this.channel_addr[channel], data_byte, !1), this.channel_addr_init[channel] = this.flipflop_get(this.channel_addr_init[channel], data_byte, !0);
};
DMA.prototype.port_addr_read = function(channel) {
  return "" + channel + h(this.channel_addr[channel]), 16, this.flipflop_read(this.channel_addr[channel]);
};
DMA.prototype.port_pagehi_write = function(channel, data_byte) {
  "" + channel + h(data_byte), 16, this.channel_pagehi[channel] = data_byte;
};
DMA.prototype.port_pagehi_read = function(channel) {
  return "" + channel, 16, this.channel_pagehi[channel];
};
DMA.prototype.port_page_write = function(channel, data_byte) {
  "" + channel + h(data_byte), 16, this.channel_page[channel] = data_byte;
};
DMA.prototype.port_page_read = function(channel) {
  return "" + channel, 16, this.channel_page[channel];
};
DMA.prototype.port_singlemask_write = function(channel_offset, data_byte) {
  var channel = (data_byte & 3) + channel_offset, value = data_byte & 4 ? 1 : 0;
  "" + channel + value, 16, this.update_mask(channel, value);
};
DMA.prototype.port_multimask_write = function(channel_offset, data_byte) {
  "" + h(data_byte), 16;
  for (var i = 0; i < 4; i++)
    this.update_mask(channel_offset + i, data_byte & 1 << i);
};
DMA.prototype.port_multimask_read = function(channel_offset) {
  var value = 0;
  return value |= this.channel_mask[channel_offset + 0], value |= this.channel_mask[channel_offset + 1] << 1, value |= this.channel_mask[channel_offset + 2] << 2, value |= this.channel_mask[channel_offset + 3] << 3, "" + h(value), 16, value;
};
DMA.prototype.port_mode_write = function(channel_offset, data_byte) {
  var channel = (data_byte & 3) + channel_offset;
  "" + channel + h(data_byte), 16, this.channel_mode[channel] = data_byte;
};
DMA.prototype.portC_write = function(data_byte) {
  16, this.lsb_msb_flipflop = 0;
};
DMA.prototype.on_unmask = function(fn, this_value) {
  this.unmask_listeners.push({
    fn,
    this_value
  });
};
DMA.prototype.update_mask = function(channel, value) {
  if (this.channel_mask[channel] !== value && (this.channel_mask[channel] = value, !value)) {
    "" + channel, 16;
    for (var i = 0; i < this.unmask_listeners.length; i++)
      this.unmask_listeners[i].fn.call(
        this.unmask_listeners[i].this_value,
        channel
      );
  }
};
DMA.prototype.channel_guest_memory = function(need, channel) {
  need(this.address_get_8bit(channel), 65536), need(this.channel_pagehi[channel] << 24 | this.channel_page[channel] << 16 | this.channel_addr_init[channel], 65536);
};
DMA.prototype.do_read = function(buffer, start, len, channel, fn) {
  var read_count = this.count_get_8bit(channel), addr = this.address_get_8bit(channel);
  if ("" + channel, 16, "" + h(addr) + h(read_count), 16, len < read_count && ("" + h(len) + h(read_count), 16, void 0), start + read_count > buffer.byteLength)
    16, fn(!0);
  else {
    var cpu = this.cpu;
    this.channel_addr[channel] += read_count, buffer.get(start, read_count, function(data) {
      cpu.write_blob(data, addr), fn(!1);
    });
  }
};
DMA.prototype.do_write = function(buffer, start, len, channel, fn) {
  var read_count = this.channel_count[channel] + 1 & 65535, bytes_per_count = channel >= 5 ? 2 : 1, read_bytes = read_count * bytes_per_count, addr = this.address_get_8bit(channel), unfinished = !1, want_more = !1, autoinit = this.channel_mode[channel] & 16;
  "" + channel, 16, "" + h(addr) + h(read_bytes), 16, len < read_bytes ? (16, read_count = Math.floor(len / bytes_per_count), read_bytes = read_count * bytes_per_count, unfinished = !0) : len > read_bytes && (16, want_more = !0), start + read_bytes > buffer.byteLength ? (16, fn(!0)) : (this.channel_addr[channel] += read_count, this.channel_count[channel] -= read_count, !unfinished && autoinit && (16, this.channel_addr[channel] = this.channel_addr_init[channel], this.channel_count[channel] = this.channel_count_init[channel]), buffer.set(
    start,
    this.cpu.read_blob(addr, read_bytes),
    () => {
      want_more && autoinit ? (16, this.do_write(buffer, start + read_bytes, len - read_bytes, channel, fn)) : fn(!1);
    }
  ));
};
DMA.prototype.address_get_8bit = function(channel) {
  var addr = this.channel_addr[channel], page = this.channel_page[channel];
  return channel >= 5 && (addr = addr << 1, page &= 254), addr |= page << 16, addr |= this.channel_pagehi[channel] << 24, addr;
};
DMA.prototype.count_get_8bit = function(channel) {
  var count = this.channel_count[channel] + 1;
  return channel >= 5 && (count *= 2), count;
};
DMA.prototype.flipflop_get = function(old_dword, new_byte, continuing) {
  return continuing || (this.lsb_msb_flipflop ^= 1), this.lsb_msb_flipflop ? old_dword & -256 | new_byte : old_dword & -65281 | new_byte << 8;
};
DMA.prototype.flipflop_read = function(dword) {
  return this.lsb_msb_flipflop ^= 1, this.lsb_msb_flipflop ? dword & 255 : dword >> 8 & 255;
};

// src/io.js
var LOG_ALL_IO = !1;
function IO(cpu) {
  this.ports = [], this.cpu = cpu, this.mmap_copying = /* @__PURE__ */ new Map();
  for (var i = 0; i < 65536; i++)
    this.ports[i] = this.create_empty_entry();
  for (var memory_size = cpu.guest_memory_size, i = 0; i < memory_size / MMAP_BLOCK_SIZE; i++)
    cpu.memory_map_read8[i] = cpu.memory_map_write8[i] = void 0, cpu.memory_map_read32[i] = cpu.memory_map_write32[i] = void 0;
  this.mmap_register(
    memory_size,
    MMAP_MAX - memory_size,
    function(addr) {
      return "" + h(addr >>> 0, 8), 32, 255;
    },
    function(addr, value) {
      "" + h(addr >>> 0, 8) + h(value, 2), 32;
    },
    function(addr) {
      return "" + h(addr >>> 0, 8), 32, -1;
    },
    function(addr, value) {
      "" + h(addr >>> 0, 8) + h(value >>> 0, 8), 32;
    }
  );
}
IO.prototype.create_empty_entry = function() {
  return {
    read8: this.empty_port_read8,
    read16: this.empty_port_read16,
    read32: this.empty_port_read32,
    write8: this.empty_port_write,
    write16: this.empty_port_write,
    write32: this.empty_port_write,
    device: void 0,
    // See register_write_copying
    copies_guest_memory: !1
  };
};
IO.prototype.empty_port_read8 = function() {
  return 255;
};
IO.prototype.empty_port_read16 = function() {
  return 65535;
};
IO.prototype.empty_port_read32 = function() {
  return -1;
};
IO.prototype.empty_port_write = function(x) {
};
IO.prototype.register_read = function(port_addr, device, r8, r16, r32) {
  if (0)
    var fail;
  r8 && (this.ports[port_addr].read8 = r8), r16 && (this.ports[port_addr].read16 = r16), r32 && (this.ports[port_addr].read32 = r32), this.ports[port_addr].device = device;
};
IO.prototype.register_write = function(port_addr, device, w8, w16, w32) {
  if (0)
    var fail;
  w8 && (this.ports[port_addr].write8 = w8), w16 && (this.ports[port_addr].write16 = w16), w32 && (this.ports[port_addr].write32 = w32), this.ports[port_addr].device = device;
};
IO.prototype.register_read_consecutive = function(port_addr, device, r8_1, r8_2, r8_3, r8_4) {
  arguments.length === 4 || arguments.length;
  function r16_1() {
    return r8_1.call(this) | r8_2.call(this) << 8;
  }
  function r16_2() {
    return r8_3.call(this) | r8_4.call(this) << 8;
  }
  function r32() {
    return r8_1.call(this) | r8_2.call(this) << 8 | r8_3.call(this) << 16 | r8_4.call(this) << 24;
  }
  r8_3 && r8_4 ? (this.register_read(port_addr, device, r8_1, r16_1, r32), this.register_read(port_addr + 1, device, r8_2), this.register_read(port_addr + 2, device, r8_3, r16_2), this.register_read(port_addr + 3, device, r8_4)) : (this.register_read(port_addr, device, r8_1, r16_1), this.register_read(port_addr + 1, device, r8_2));
};
IO.prototype.register_write_consecutive = function(port_addr, device, w8_1, w8_2, w8_3, w8_4) {
  arguments.length === 4 || arguments.length;
  function w16_1(data) {
    w8_1.call(this, data & 255), w8_2.call(this, data >> 8 & 255);
  }
  function w16_2(data) {
    w8_3.call(this, data & 255), w8_4.call(this, data >> 8 & 255);
  }
  function w32(data) {
    w8_1.call(this, data & 255), w8_2.call(this, data >> 8 & 255), w8_3.call(this, data >> 16 & 255), w8_4.call(this, data >>> 24);
  }
  w8_3 && w8_4 ? (this.register_write(port_addr, device, w8_1, w16_1, w32), this.register_write(port_addr + 1, device, w8_2), this.register_write(port_addr + 2, device, w8_3, w16_2), this.register_write(port_addr + 3, device, w8_4)) : (this.register_write(port_addr, device, w8_1, w16_1), this.register_write(port_addr + 1, device, w8_2));
};
IO.prototype.mmap_read32_shim = function(addr) {
  var aligned_addr = addr >>> MMAP_BLOCK_BITS, fn = this.cpu.memory_map_read8[aligned_addr];
  return fn(addr) | fn(addr + 1) << 8 | fn(addr + 2) << 16 | fn(addr + 3) << 24;
};
IO.prototype.mmap_write32_shim = function(addr, value) {
  var aligned_addr = addr >>> MMAP_BLOCK_BITS, fn = this.cpu.memory_map_write8[aligned_addr];
  fn(addr, value & 255), fn(addr + 1, value >> 8 & 255), fn(addr + 2, value >> 16 & 255), fn(addr + 3, value >>> 24);
};
IO.prototype.mmap_register = function(addr, size, read_func8, write_func8, read_func32, write_func32, copies_guest_memory) {
  "" + h(addr >>> 0, 8) + h(size, 8), 32, addr & MMAP_BLOCK_SIZE - 1, size && size & MMAP_BLOCK_SIZE - 1, read_func32 || (read_func32 = this.mmap_read32_shim.bind(this)), write_func32 || (write_func32 = this.mmap_write32_shim.bind(this));
  for (var aligned_addr = addr >>> MMAP_BLOCK_BITS; size > 0; aligned_addr++)
    this.cpu.memory_map_read8[aligned_addr] = read_func8, this.cpu.memory_map_write8[aligned_addr] = write_func8, this.cpu.memory_map_read32[aligned_addr] = read_func32, this.cpu.memory_map_write32[aligned_addr] = write_func32, copies_guest_memory && this.mmap_copying.set(aligned_addr, copies_guest_memory), size -= MMAP_BLOCK_SIZE;
};
IO.prototype.register_write_copying = function(port_addr, memory) {
  this.ports[port_addr].copies_guest_memory = memory || !0;
};
IO.prototype.mmap_copies_guest_memory = function(addr) {
  let copies = this.mmap_copying.get(addr >>> MMAP_BLOCK_BITS);
  return copies && copies(addr);
};
IO.prototype.port_write8 = function(port_addr, data) {
  var entry = this.ports[port_addr];
  return (entry.write8 === this.empty_port_write || LOG_ALL_IO) && ("" + h(port_addr, 4) + h(data, 2) + this.get_port_description(port_addr), 32, void 0), entry.write8.call(entry.device, data);
};
IO.prototype.port_write16 = function(port_addr, data) {
  var entry = this.ports[port_addr];
  return (entry.write16 === this.empty_port_write || LOG_ALL_IO) && ("" + h(port_addr, 4) + h(data, 4) + this.get_port_description(port_addr), 32, void 0), entry.write16.call(entry.device, data);
};
IO.prototype.port_write32 = function(port_addr, data) {
  var entry = this.ports[port_addr];
  return (entry.write32 === this.empty_port_write || LOG_ALL_IO) && ("" + h(port_addr, 4) + h(data >>> 0, 8) + this.get_port_description(port_addr), 32, void 0), entry.write32.call(entry.device, data);
};
IO.prototype.port_read8 = function(port_addr) {
  var entry = this.ports[port_addr];
  (entry.read8 === this.empty_port_read8 || LOG_ALL_IO) && ("" + h(port_addr, 4) + this.get_port_description(port_addr), 32, void 0);
  var value = entry.read8.call(entry.device, port_addr);
  return (value < 0 || value >= 256) && ("" + h(port_addr), void 0), value;
};
IO.prototype.port_read16 = function(port_addr) {
  var entry = this.ports[port_addr];
  (entry.read16 === this.empty_port_read16 || LOG_ALL_IO) && ("" + h(port_addr, 4) + this.get_port_description(port_addr), 32, void 0);
  var value = entry.read16.call(entry.device, port_addr);
  return (value < 0 || value >= 65536) && ("" + h(port_addr), void 0), value;
};
IO.prototype.port_read32 = function(port_addr) {
  var entry = this.ports[port_addr];
  (entry.read32 === this.empty_port_read32 || LOG_ALL_IO) && ("" + h(port_addr, 4) + this.get_port_description(port_addr), 32, void 0);
  var value = entry.read32.call(entry.device, port_addr);
  return value | 0, value;
};
var debug_port_list = {
  4: "PORT_DMA_ADDR_2",
  5: "PORT_DMA_CNT_2",
  10: "PORT_DMA1_MASK_REG",
  11: "PORT_DMA1_MODE_REG",
  12: "PORT_DMA1_CLEAR_FF_REG",
  13: "PORT_DMA1_MASTER_CLEAR",
  32: "PORT_PIC1_CMD",
  33: "PORT_PIC1_DATA",
  64: "PORT_PIT_COUNTER0",
  65: "PORT_PIT_COUNTER1",
  66: "PORT_PIT_COUNTER2",
  67: "PORT_PIT_MODE",
  96: "PORT_PS2_DATA",
  97: "PORT_PS2_CTRLB",
  100: "PORT_PS2_STATUS",
  112: "PORT_CMOS_INDEX",
  113: "PORT_CMOS_DATA",
  128: "PORT_DIAG",
  129: "PORT_DMA_PAGE_2",
  146: "PORT_A20",
  160: "PORT_PIC2_CMD",
  161: "PORT_PIC2_DATA",
  178: "PORT_SMI_CMD",
  179: "PORT_SMI_STATUS",
  212: "PORT_DMA2_MASK_REG",
  214: "PORT_DMA2_MODE_REG",
  218: "PORT_DMA2_MASTER_CLEAR",
  240: "PORT_MATH_CLEAR",
  368: "PORT_ATA2_CMD_BASE",
  496: "PORT_ATA1_CMD_BASE",
  632: "PORT_LPT2",
  744: "PORT_SERIAL4",
  760: "PORT_SERIAL2",
  884: "PORT_ATA2_CTRL_BASE",
  888: "PORT_LPT1",
  1e3: "PORT_SERIAL3",
  //0x03f4: "PORT_ATA1_CTRL_BASE",
  1008: "PORT_FD_BASE",
  1010: "PORT_FD_DOR",
  1012: "PORT_FD_STATUS",
  1013: "PORT_FD_DATA",
  1014: "PORT_HD_DATA",
  1015: "PORT_FD_DIR",
  1016: "PORT_SERIAL1",
  3320: "PORT_PCI_CMD",
  3321: "PORT_PCI_REBOOT",
  3324: "PORT_PCI_DATA",
  1026: "PORT_BIOS_DEBUG",
  1296: "PORT_QEMU_CFG_CTL",
  1297: "PORT_QEMU_CFG_DATA",
  45056: "PORT_ACPI_PM_BASE",
  45312: "PORT_SMB_BASE",
  35072: "PORT_BIOS_APM"
};
IO.prototype.get_port_description = function(addr) {
  return debug_port_list[addr] ? "  (" + debug_port_list[addr] + ")" : "";
};

// src/bus.js
var Bus = {};
function BusConnector() {
  this.listeners = {}, this.pair = void 0;
}
BusConnector.prototype.register = function(name, fn, this_value) {
  var listeners = this.listeners[name];
  listeners === void 0 && (listeners = this.listeners[name] = []), listeners.push({
    fn,
    this_value
  });
};
BusConnector.prototype.unregister = function(name, fn) {
  var listeners = this.listeners[name];
  listeners !== void 0 && (this.listeners[name] = listeners.filter(function(l) {
    return l.fn !== fn;
  }));
};
BusConnector.prototype.send = function(name, value, unused_transfer) {
  if (this.pair) {
    var listeners = this.pair.listeners[name];
    if (listeners !== void 0)
      for (var i = 0; i < listeners.length; i++) {
        var listener = listeners[i];
        listener.fn.call(listener.this_value, value);
      }
  }
};
BusConnector.prototype.send_async = function(name, value) {
  arguments.length === 1 || arguments.length, setTimeout(this.send.bind(this, name, value), 0);
};
Bus.create = function() {
  var c0 = new BusConnector(), c1 = new BusConnector();
  return c0.pair = c1, c1.pair = c0, [c0, c1];
};

// src/sb16.js
var DSP_COPYRIGHT = "COPYRIGHT (C) CREATIVE TECHNOLOGY LTD, 1992.", DSP_NO_COMMAND = 0, DSP_BUFSIZE = 64, DSP_DACSIZE = 65536, SB_DMA_BUFSIZE = 65536, SB_DMA_BLOCK_SAMPLES = 1024, SB_DMA0 = 0, SB_DMA1 = 1, SB_DMA3 = 3, SB_DMA5 = 5, SB_DMA6 = 6, SB_DMA7 = 7, SB_DMA_CHANNEL_8BIT = SB_DMA1, SB_DMA_CHANNEL_16BIT = SB_DMA5, SB_IRQ2 = 2, SB_IRQ5 = 5, SB_IRQ7 = 7, SB_IRQ10 = 10, SB_IRQ = SB_IRQ5, SB_IRQ_8BIT = 1, SB_IRQ_16BIT = 2;
var DSP_COMMAND_SIZES = new Uint8Array(256), DSP_COMMAND_HANDLERS = [], MIXER_READ_HANDLERS = [], MIXER_WRITE_HANDLERS = [], MIXER_REGISTER_IS_LEGACY = new Uint8Array(256), FM_HANDLERS = [];
function SB16(cpu, bus) {
  this.cpu = cpu, this.bus = bus, this.write_buffer = new ByteQueue(DSP_BUFSIZE), this.read_buffer = new ByteQueue(DSP_BUFSIZE), this.read_buffer_lastvalue = 0, this.command = DSP_NO_COMMAND, this.command_size = 0, this.mixer_current_address = 0, this.mixer_registers = new Uint8Array(256), this.mixer_reset(), this.dummy_speaker_enabled = !1, this.test_register = 0, this.dsp_highspeed = !1, this.dsp_stereo = !1, this.dsp_16bit = !1, this.dsp_signed = !1, this.dac_buffers = [
    new FloatQueue(DSP_DACSIZE),
    new FloatQueue(DSP_DACSIZE)
  ], this.dma = cpu.devices.dma, this.dma_sample_count = 0, this.dma_bytes_count = 0, this.dma_bytes_left = 0, this.dma_bytes_block = 0, this.dma_irq = 0, this.dma_channel = 0, this.dma_channel_8bit = SB_DMA_CHANNEL_8BIT, this.dma_channel_16bit = SB_DMA_CHANNEL_16BIT, this.dma_autoinit = !1, this.dma_buffer = new ArrayBuffer(SB_DMA_BUFSIZE), this.dma_buffer_int8 = new Int8Array(this.dma_buffer), this.dma_buffer_uint8 = new Uint8Array(this.dma_buffer), this.dma_buffer_int16 = new Int16Array(this.dma_buffer), this.dma_buffer_uint16 = new Uint16Array(this.dma_buffer), this.dma_syncbuffer = new SyncBuffer(this.dma_buffer), this.dma_waiting_transfer = !1, this.dma_paused = !1, this.sampling_rate = 22050, bus.send("dac-tell-sampling-rate", this.sampling_rate), this.bytes_per_sample = 1, this.e2_value = 170, this.e2_count = 0, this.asp_registers = new Uint8Array(256), this.mpu_read_buffer = new ByteQueue(DSP_BUFSIZE), this.mpu_read_buffer_lastvalue = 0, this.fm_current_address0 = 0, this.fm_current_address1 = 0, this.fm_waveform_select_enable = !1, this.irq = SB_IRQ, this.irq_triggered = new Uint8Array(16), cpu.io.register_read_consecutive(
    544,
    this,
    this.port2x0_read,
    this.port2x1_read,
    this.port2x2_read,
    this.port2x3_read
  ), cpu.io.register_read_consecutive(
    904,
    this,
    this.port2x0_read,
    this.port2x1_read
  ), cpu.io.register_read_consecutive(
    548,
    this,
    this.port2x4_read,
    this.port2x5_read
  ), cpu.io.register_read(550, this, this.port2x6_read), cpu.io.register_read(551, this, this.port2x7_read), cpu.io.register_read(552, this, this.port2x8_read), cpu.io.register_read(553, this, this.port2x9_read), cpu.io.register_read(554, this, this.port2xA_read), cpu.io.register_read(555, this, this.port2xB_read), cpu.io.register_read(556, this, this.port2xC_read), cpu.io.register_read(557, this, this.port2xD_read), cpu.io.register_read_consecutive(
    558,
    this,
    this.port2xE_read,
    this.port2xF_read
  ), cpu.io.register_write_consecutive(
    544,
    this,
    this.port2x0_write,
    this.port2x1_write,
    this.port2x2_write,
    this.port2x3_write
  ), cpu.io.register_write_consecutive(
    904,
    this,
    this.port2x0_write,
    this.port2x1_write
  ), cpu.io.register_write_consecutive(
    548,
    this,
    this.port2x4_write,
    this.port2x5_write
  ), cpu.io.register_write(550, this, this.port2x6_write), cpu.io.register_write(551, this, this.port2x7_write), cpu.io.register_write_consecutive(
    552,
    this,
    this.port2x8_write,
    this.port2x9_write
  ), cpu.io.register_write(554, this, this.port2xA_write), cpu.io.register_write(555, this, this.port2xB_write), cpu.io.register_write(556, this, this.port2xC_write), cpu.io.register_write(557, this, this.port2xD_write), cpu.io.register_write(558, this, this.port2xE_write), cpu.io.register_write(559, this, this.port2xF_write), cpu.io.register_read_consecutive(816, this, this.port3x0_read, this.port3x1_read), cpu.io.register_write_consecutive(816, this, this.port3x0_write, this.port3x1_write), this.dma.on_unmask(this.dma_on_unmask, this), bus.register("dac-request-data", function() {
    this.dac_handle_request();
  }, this), bus.register("speaker-has-initialized", function() {
    this.mixer_reset();
  }, this), bus.send("speaker-confirm-initialized"), this.dsp_reset();
}
SB16.prototype.dsp_reset = function() {
  this.write_buffer.clear(), this.read_buffer.clear(), this.command = DSP_NO_COMMAND, this.command_size = 0, this.dummy_speaker_enabled = !1, this.test_register = 0, this.dsp_highspeed = !1, this.dsp_stereo = !1, this.dsp_16bit = !1, this.dsp_signed = !1, this.dac_buffers[0].clear(), this.dac_buffers[1].clear(), this.dma_sample_count = 0, this.dma_bytes_count = 0, this.dma_bytes_left = 0, this.dma_bytes_block = 0, this.dma_irq = 0, this.dma_channel = 0, this.dma_autoinit = !1, this.dma_buffer_uint8.fill(0), this.dma_waiting_transfer = !1, this.dma_paused = !1, this.e2_value = 170, this.e2_count = 0, this.sampling_rate = 22050, this.bytes_per_sample = 1, this.lower_irq(SB_IRQ_8BIT), this.irq_triggered.fill(0), this.asp_registers.fill(0), this.asp_registers[5] = 1, this.asp_registers[9] = 248;
};
SB16.prototype.get_state = function() {
  var state = [];
  return state[2] = this.read_buffer_lastvalue, state[3] = this.command, state[4] = this.command_size, state[5] = this.mixer_current_address, state[6] = this.mixer_registers, state[7] = this.dummy_speaker_enabled, state[8] = this.test_register, state[9] = this.dsp_highspeed, state[10] = this.dsp_stereo, state[11] = this.dsp_16bit, state[12] = this.dsp_signed, state[15] = this.dma_sample_count, state[16] = this.dma_bytes_count, state[17] = this.dma_bytes_left, state[18] = this.dma_bytes_block, state[19] = this.dma_irq, state[20] = this.dma_channel, state[21] = this.dma_channel_8bit, state[22] = this.dma_channel_16bit, state[23] = this.dma_autoinit, state[24] = this.dma_buffer_uint8, state[25] = this.dma_waiting_transfer, state[26] = this.dma_paused, state[27] = this.sampling_rate, state[28] = this.bytes_per_sample, state[29] = this.e2_value, state[30] = this.e2_count, state[31] = this.asp_registers, state[33] = this.mpu_read_buffer_last_value, state[34] = this.irq, state[35] = this.irq_triggered, state;
};
SB16.prototype.set_state = function(state) {
  this.read_buffer_lastvalue = state[2], this.command = state[3], this.command_size = state[4], this.mixer_current_address = state[5], this.mixer_registers = state[6], this.mixer_full_update(), this.dummy_speaker_enabled = state[7], this.test_register = state[8], this.dsp_highspeed = state[9], this.dsp_stereo = state[10], this.dsp_16bit = state[11], this.dsp_signed = state[12], this.dma_sample_count = state[15], this.dma_bytes_count = state[16], this.dma_bytes_left = state[17], this.dma_bytes_block = state[18], this.dma_irq = state[19], this.dma_channel = state[20], this.dma_channel_8bit = state[21], this.dma_channel_16bit = state[22], this.dma_autoinit = state[23], this.dma_buffer_uint8 = state[24], this.dma_waiting_transfer = state[25], this.dma_paused = state[26], this.sampling_rate = state[27], this.bytes_per_sample = state[28], this.e2_value = state[29], this.e2_count = state[30], this.asp_registers = state[31], this.mpu_read_buffer_last_value = state[33], this.irq = state[34], this.irq_triggered = state[35], this.dma_buffer = this.dma_buffer_uint8.buffer, this.dma_buffer_int8 = new Int8Array(this.dma_buffer), this.dma_buffer_int16 = new Int16Array(this.dma_buffer), this.dma_buffer_uint16 = new Uint16Array(this.dma_buffer), this.dma_syncbuffer = new SyncBuffer(this.dma_buffer), this.dma_paused ? this.bus.send("dac-disable") : this.bus.send("dac-enable");
};
SB16.prototype.port2x0_read = function() {
  return 8388608, 255;
};
SB16.prototype.port2x1_read = function() {
  return 8388608, 255;
};
SB16.prototype.port2x2_read = function() {
  return 8388608, 255;
};
SB16.prototype.port2x3_read = function() {
  return 8388608, 255;
};
SB16.prototype.port2x4_read = function() {
  return 8388608, this.mixer_current_address;
};
SB16.prototype.port2x5_read = function() {
  return 8388608, this.mixer_read(this.mixer_current_address);
};
SB16.prototype.port2x6_read = function() {
  return 8388608, 255;
};
SB16.prototype.port2x7_read = function() {
  return 8388608, 255;
};
SB16.prototype.port2x8_read = function() {
  return 8388608, 255;
};
SB16.prototype.port2x9_read = function() {
  return 8388608, 255;
};
SB16.prototype.port2xA_read = function() {
  return 8388608, this.read_buffer.length && (this.read_buffer_lastvalue = this.read_buffer.shift()), "" + this.read_buffer_lastvalue + h(this.read_buffer_lastvalue) + String.fromCharCode(this.read_buffer_lastvalue), 8388608, this.read_buffer_lastvalue;
};
SB16.prototype.port2xB_read = function() {
  return 8388608, 255;
};
SB16.prototype.port2xC_read = function() {
  return 8388608, 127;
};
SB16.prototype.port2xD_read = function() {
  return 8388608, 255;
};
SB16.prototype.port2xE_read = function() {
  8388608, this.irq_triggered[SB_IRQ_8BIT] && this.lower_irq(SB_IRQ_8BIT);
  var ready = this.read_buffer.length && !this.dsp_highspeed;
  return ready << 7 | 127;
};
SB16.prototype.port2xF_read = function() {
  return 8388608, this.lower_irq(SB_IRQ_16BIT), 0;
};
SB16.prototype.port2x0_write = function(value) {
  "" + h(value), 8388608, this.fm_current_address0 = 0;
};
SB16.prototype.port2x1_write = function(value) {
  "" + h(value), 8388608;
  var handler = FM_HANDLERS[this.fm_current_address0];
  handler || (handler = this.fm_default_write), handler.call(this, value, 0, this.fm_current_address0);
};
SB16.prototype.port2x2_write = function(value) {
  "" + h(value), 8388608, this.fm_current_address1 = 0;
};
SB16.prototype.port2x3_write = function(value) {
  "" + h(value), 8388608;
  var handler = FM_HANDLERS[this.fm_current_address1];
  handler || (handler = this.fm_default_write), handler.call(this, value, 1, this.fm_current_address1);
};
SB16.prototype.port2x4_write = function(value) {
  "" + h(value), 8388608, this.mixer_current_address = value;
};
SB16.prototype.port2x5_write = function(value) {
  "" + h(value), 8388608, this.mixer_write(this.mixer_current_address, value);
};
SB16.prototype.port2x6_write = function(yesplease) {
  "" + h(yesplease), 8388608, this.dsp_highspeed ? (8388608, this.dsp_highspeed = !1) : yesplease && (8388608, this.dsp_reset()), this.read_buffer.clear(), this.read_buffer.push(170);
};
SB16.prototype.port2x7_write = function(value) {
  8388608;
};
SB16.prototype.port2x8_write = function(value) {
  8388608;
};
SB16.prototype.port2x9_write = function(value) {
  8388608;
};
SB16.prototype.port2xA_write = function(value) {
  8388608;
};
SB16.prototype.port2xB_write = function(value) {
  8388608;
};
SB16.prototype.port2xC_write = function(value) {
  8388608, this.command === DSP_NO_COMMAND ? ("" + h(value), 8388608, this.command = value, this.write_buffer.clear(), this.command_size = DSP_COMMAND_SIZES[value]) : ("" + h(value), 8388608, this.write_buffer.push(value)), this.write_buffer.length >= this.command_size && this.command_do();
};
SB16.prototype.port2xD_write = function(value) {
  8388608;
};
SB16.prototype.port2xE_write = function(value) {
  8388608;
};
SB16.prototype.port2xF_write = function(value) {
  8388608;
};
SB16.prototype.port3x0_read = function() {
  return 8388608, this.mpu_read_buffer.length && (this.mpu_read_buffer_lastvalue = this.mpu_read_buffer.shift()), "" + h(this.mpu_read_buffer_lastvalue), 8388608, this.mpu_read_buffer_lastvalue;
};
SB16.prototype.port3x0_write = function(value) {
  "" + h(value), 8388608;
};
SB16.prototype.port3x1_read = function() {
  8388608;
  var status = 0;
  return status |= 0, status |= 128 * !this.mpu_read_buffer.length, status;
};
SB16.prototype.port3x1_write = function(value) {
  "" + h(value), 8388608, value === 255 && (this.mpu_read_buffer.clear(), this.mpu_read_buffer.push(254));
};
SB16.prototype.command_do = function() {
  var handler = DSP_COMMAND_HANDLERS[this.command];
  handler || (handler = this.dsp_default_handler), handler.call(this), this.command = DSP_NO_COMMAND, this.command_size = 0, this.write_buffer.clear();
};
SB16.prototype.dsp_default_handler = function() {
  "" + h(this.command), 8388608;
};
function register_dsp_command(commands, size, handler) {
  handler || (handler = SB16.prototype.dsp_default_handler);
  for (var i = 0; i < commands.length; i++)
    DSP_COMMAND_SIZES[commands[i]] = size, DSP_COMMAND_HANDLERS[commands[i]] = handler;
}
function any_first_digit(base) {
  for (var commands = [], i = 0; i < 16; i++)
    commands.push(base + i);
  return commands;
}
register_dsp_command([4], 1);
register_dsp_command([5], 2);
register_dsp_command([8], 1, function() {
  var sub_command = this.write_buffer.shift();
  sub_command === 3 && (this.read_buffer.clear(), this.read_buffer.push(255));
});
register_dsp_command([14], 2);
register_dsp_command([15], 1, function() {
  this.read_buffer.clear(), this.read_buffer.push(this.asp_registers[this.write_buffer.shift()]);
});
register_dsp_command([16], 1, function() {
  var value = audio_normalize(this.write_buffer.shift(), 127.5, -1);
  this.dac_buffers[0].push(value), this.dac_buffers[1].push(value), this.bus.send("dac-enable");
});
register_dsp_command([20, 21], 2, function() {
  this.dma_irq = SB_IRQ_8BIT, this.dma_channel = this.dma_channel_8bit, this.dma_autoinit = !1, this.dsp_signed = !1, this.dsp_16bit = !1, this.dsp_highspeed = !1, this.dma_transfer_size_set(), this.dma_transfer_start();
});
register_dsp_command([22], 2);
register_dsp_command([23], 2);
register_dsp_command([28], 0, function() {
  this.dma_irq = SB_IRQ_8BIT, this.dma_channel = this.dma_channel_8bit, this.dma_autoinit = !0, this.dsp_signed = !1, this.dsp_16bit = !1, this.dsp_highspeed = !1, this.dma_transfer_start();
});
register_dsp_command([31], 0);
register_dsp_command([32], 0, function() {
  this.read_buffer.clear(), this.read_buffer.push(127);
});
register_dsp_command([36], 2);
register_dsp_command([44], 0);
register_dsp_command([48], 0);
register_dsp_command([49], 0);
register_dsp_command([52], 0);
register_dsp_command([53], 0);
register_dsp_command([54], 0);
register_dsp_command([55], 0);
register_dsp_command([56], 0);
register_dsp_command([64], 1, function() {
  this.sampling_rate_change(
    1e6 / (256 - this.write_buffer.shift()) / this.get_channel_count()
  );
});
register_dsp_command([65, 66], 2, function() {
  this.sampling_rate_change(this.write_buffer.shift() << 8 | this.write_buffer.shift());
});
register_dsp_command([72], 2, function() {
  this.dma_transfer_size_set();
});
register_dsp_command([116], 2);
register_dsp_command([117], 2);
register_dsp_command([118], 2);
register_dsp_command([119], 2);
register_dsp_command([125], 0);
register_dsp_command([127], 0);
register_dsp_command([128], 2);
register_dsp_command([144], 0, function() {
  this.dma_irq = SB_IRQ_8BIT, this.dma_channel = this.dma_channel_8bit, this.dma_autoinit = !0, this.dsp_signed = !1, this.dsp_highspeed = !0, this.dsp_16bit = !1, this.dma_transfer_start();
});
register_dsp_command([145], 0);
register_dsp_command([152], 0);
register_dsp_command([153], 0);
register_dsp_command([160], 0);
register_dsp_command([168], 0);
register_dsp_command(any_first_digit(176), 3, function() {
  if (this.command & 8) {
    this.dsp_default_handler();
    return;
  }
  var mode = this.write_buffer.shift();
  this.dma_irq = SB_IRQ_16BIT, this.dma_channel = this.dma_channel_16bit, this.dma_autoinit = !!(this.command & 4), this.dsp_signed = !!(mode & 16), this.dsp_stereo = !!(mode & 32), this.dsp_16bit = !0, this.dma_transfer_size_set(), this.dma_transfer_start();
});
register_dsp_command(any_first_digit(192), 3, function() {
  if (this.command & 8) {
    this.dsp_default_handler();
    return;
  }
  var mode = this.write_buffer.shift();
  this.dma_irq = SB_IRQ_8BIT, this.dma_channel = this.dma_channel_8bit, this.dma_autoinit = !!(this.command & 4), this.dsp_signed = !!(mode & 16), this.dsp_stereo = !!(mode & 32), this.dsp_16bit = !1, this.dma_transfer_size_set(), this.dma_transfer_start();
});
register_dsp_command([208], 0, function() {
  this.dma_paused = !0, this.bus.send("dac-disable");
});
register_dsp_command([209], 0, function() {
  this.dummy_speaker_enabled = !0;
});
register_dsp_command([211], 0, function() {
  this.dummy_speaker_enabled = !1;
});
register_dsp_command([212], 0, function() {
  this.dma_paused = !1, this.bus.send("dac-enable");
});
register_dsp_command([213], 0, function() {
  this.dma_paused = !0, this.bus.send("dac-disable");
});
register_dsp_command([214], 0, function() {
  this.dma_paused = !1, this.bus.send("dac-enable");
});
register_dsp_command([216], 0, function() {
  this.read_buffer.clear(), this.read_buffer.push(this.dummy_speaker_enabled * 255);
});
register_dsp_command([217, 218], 0, function() {
  this.dma_autoinit = !1;
});
register_dsp_command([224], 1, function() {
  this.read_buffer.clear(), this.read_buffer.push(~this.write_buffer.shift());
});
register_dsp_command([225], 0, function() {
  this.read_buffer.clear(), this.read_buffer.push(4), this.read_buffer.push(5);
});
register_dsp_command([226], 1);
register_dsp_command([227], 0, function() {
  this.read_buffer.clear();
  for (var i = 0; i < DSP_COPYRIGHT.length; i++)
    this.read_buffer.push(DSP_COPYRIGHT.charCodeAt(i));
  this.read_buffer.push(0);
});
register_dsp_command([228], 1, function() {
  this.test_register = this.write_buffer.shift();
});
register_dsp_command([232], 0, function() {
  this.read_buffer.clear(), this.read_buffer.push(this.test_register);
});
register_dsp_command([242], 0, function() {
  this.raise_irq(SB_IRQ_8BIT);
});
register_dsp_command([243], 0, function() {
  this.raise_irq(SB_IRQ_16BIT);
});
var SB_F9 = new Uint8Array(256);
SB_F9[14] = 255;
SB_F9[15] = 7;
SB_F9[55] = 56;
register_dsp_command([249], 1, function() {
  var input = this.write_buffer.shift();
  "" + input, 8388608, this.read_buffer.clear(), this.read_buffer.push(SB_F9[input]);
});
SB16.prototype.mixer_read = function(address) {
  var handler = MIXER_READ_HANDLERS[address], data;
  return handler ? data = handler.call(this) : (data = this.mixer_registers[address], "" + h(address) + h(data), 8388608, void 0), data;
};
SB16.prototype.mixer_write = function(address, data) {
  var handler = MIXER_WRITE_HANDLERS[address];
  handler ? handler.call(this, data) : ("" + h(address) + h(data), 8388608, void 0);
};
SB16.prototype.mixer_default_read = function() {
  return "" + h(this.mixer_current_address), 8388608, this.mixer_registers[this.mixer_current_address];
};
SB16.prototype.mixer_default_write = function(data) {
  "" + h(this.mixer_current_address) + h(data), 8388608, this.mixer_registers[this.mixer_current_address] = data;
};
SB16.prototype.mixer_reset = function() {
  this.mixer_registers[4] = 204, this.mixer_registers[34] = 204, this.mixer_registers[38] = 204, this.mixer_registers[40] = 0, this.mixer_registers[46] = 0, this.mixer_registers[10] = 0, this.mixer_registers[48] = 192, this.mixer_registers[49] = 192, this.mixer_registers[50] = 192, this.mixer_registers[51] = 192, this.mixer_registers[52] = 192, this.mixer_registers[53] = 192, this.mixer_registers[54] = 0, this.mixer_registers[55] = 0, this.mixer_registers[56] = 0, this.mixer_registers[57] = 0, this.mixer_registers[59] = 0, this.mixer_registers[60] = 31, this.mixer_registers[61] = 21, this.mixer_registers[62] = 11, this.mixer_registers[63] = 0, this.mixer_registers[64] = 0, this.mixer_registers[65] = 0, this.mixer_registers[66] = 0, this.mixer_registers[67] = 0, this.mixer_registers[68] = 128, this.mixer_registers[69] = 128, this.mixer_registers[70] = 128, this.mixer_registers[71] = 128, this.mixer_full_update();
};
SB16.prototype.mixer_full_update = function() {
  for (var i = 1; i < this.mixer_registers.length; i++)
    MIXER_REGISTER_IS_LEGACY[i] || this.mixer_write(i, this.mixer_registers[i]);
};
function register_mixer_read(address, handler) {
  handler || (handler = SB16.prototype.mixer_default_read), MIXER_READ_HANDLERS[address] = handler;
}
function register_mixer_write(address, handler) {
  handler || (handler = SB16.prototype.mixer_default_write), MIXER_WRITE_HANDLERS[address] = handler;
}
function register_mixer_legacy(address_old, address_new_left, address_new_right) {
  MIXER_REGISTER_IS_LEGACY[address_old] = 1, MIXER_READ_HANDLERS[address_old] = function() {
    var left = this.mixer_registers[address_new_left] & 240, right = this.mixer_registers[address_new_right] >>> 4;
    return left | right;
  }, MIXER_WRITE_HANDLERS[address_old] = function(data) {
    this.mixer_registers[address_old] = data;
    var prev_left = this.mixer_registers[address_new_left], prev_right = this.mixer_registers[address_new_right], left = data & 240 | prev_left & 15, right = data << 4 & 240 | prev_right & 15;
    this.mixer_write(address_new_left, left), this.mixer_write(address_new_right, right);
  };
}
function register_mixer_volume(address, mixer_source, channel) {
  MIXER_READ_HANDLERS[address] = SB16.prototype.mixer_default_read, MIXER_WRITE_HANDLERS[address] = function(data) {
    this.mixer_registers[address] = data, this.bus.send(
      "mixer-volume",
      [
        mixer_source,
        channel,
        (data >>> 2) - 62
      ]
    );
  };
}
register_mixer_read(0, function() {
  return this.mixer_reset(), 0;
});
register_mixer_write(0);
register_mixer_legacy(4, 50, 51);
register_mixer_legacy(34, 48, 49);
register_mixer_legacy(38, 52, 53);
register_mixer_legacy(40, 54, 55);
register_mixer_legacy(46, 56, 57);
register_mixer_volume(48, MIXER_SRC_MASTER, MIXER_CHANNEL_LEFT);
register_mixer_volume(49, MIXER_SRC_MASTER, MIXER_CHANNEL_RIGHT);
register_mixer_volume(50, MIXER_SRC_DAC, MIXER_CHANNEL_LEFT);
register_mixer_volume(51, MIXER_SRC_DAC, MIXER_CHANNEL_RIGHT);
register_mixer_read(59);
register_mixer_write(59, function(data) {
  this.mixer_registers[59] = data, this.bus.send("mixer-volume", [MIXER_SRC_PCSPEAKER, MIXER_CHANNEL_BOTH, (data >>> 6) * 6 - 18]);
});
register_mixer_read(65);
register_mixer_write(65, function(data) {
  this.mixer_registers[65] = data, this.bus.send("mixer-gain-left", (data >>> 6) * 6);
});
register_mixer_read(66);
register_mixer_write(66, function(data) {
  this.mixer_registers[66] = data, this.bus.send("mixer-gain-right", (data >>> 6) * 6);
});
register_mixer_read(68);
register_mixer_write(68, function(data) {
  this.mixer_registers[68] = data, data >>>= 3, this.bus.send("mixer-treble-left", data - (data < 16 ? 14 : 16));
});
register_mixer_read(69);
register_mixer_write(69, function(data) {
  this.mixer_registers[69] = data, data >>>= 3, this.bus.send("mixer-treble-right", data - (data < 16 ? 14 : 16));
});
register_mixer_read(70);
register_mixer_write(70, function(data) {
  this.mixer_registers[70] = data, data >>>= 3, this.bus.send("mixer-bass-right", data - (data < 16 ? 14 : 16));
});
register_mixer_read(71);
register_mixer_write(71, function(data) {
  this.mixer_registers[71] = data, data >>>= 3, this.bus.send("mixer-bass-right", data - (data < 16 ? 14 : 16));
});
register_mixer_read(128, function() {
  switch (this.irq) {
    case SB_IRQ2:
      return 1;
    case SB_IRQ5:
      return 2;
    case SB_IRQ7:
      return 4;
    case SB_IRQ10:
      return 8;
    default:
      return 0;
  }
});
register_mixer_write(128, function(bits) {
  bits & 1 && (this.irq = SB_IRQ2), bits & 2 && (this.irq = SB_IRQ5), bits & 4 && (this.irq = SB_IRQ7), bits & 8 && (this.irq = SB_IRQ10);
});
register_mixer_read(129, function() {
  var ret = 0;
  switch (this.dma_channel_8bit) {
    case SB_DMA0:
      ret |= 1;
      break;
    case SB_DMA1:
      ret |= 2;
      break;
    // Channel 2 is hardwired to floppy disk.
    case SB_DMA3:
      ret |= 8;
      break;
  }
  switch (this.dma_channel_16bit) {
    // Channel 4 cannot be used.
    case SB_DMA5:
      ret |= 32;
      break;
    case SB_DMA6:
      ret |= 64;
      break;
    case SB_DMA7:
      ret |= 128;
      break;
  }
  return ret;
});
register_mixer_write(129, function(bits) {
  bits & 1 && (this.dma_channel_8bit = SB_DMA0), bits & 2 && (this.dma_channel_8bit = SB_DMA1), bits & 8 && (this.dma_channel_8bit = SB_DMA3), bits & 32 && (this.dma_channel_16bit = SB_DMA5), bits & 64 && (this.dma_channel_16bit = SB_DMA6), bits & 128 && (this.dma_channel_16bit = SB_DMA7);
});
register_mixer_read(130, function() {
  for (var ret = 32, i = 0; i < 16; i++)
    ret |= i * this.irq_triggered[i];
  return ret;
});
SB16.prototype.fm_default_write = function(data, register, address) {
  "" + register + h(address) + h(data), 8388608;
};
function register_fm_write(addresses, handler) {
  handler || (handler = SB16.prototype.fm_default_write);
  for (var i = 0; i < addresses.length; i++)
    FM_HANDLERS[addresses[i]] = handler;
}
function between(start, end) {
  for (var a = [], i = start; i <= end; i++)
    a.push(i);
  return a;
}
var SB_FM_OPERATORS_BY_OFFSET = new Uint8Array(32);
SB_FM_OPERATORS_BY_OFFSET[0] = 0;
SB_FM_OPERATORS_BY_OFFSET[1] = 1;
SB_FM_OPERATORS_BY_OFFSET[2] = 2;
SB_FM_OPERATORS_BY_OFFSET[3] = 3;
SB_FM_OPERATORS_BY_OFFSET[4] = 4;
SB_FM_OPERATORS_BY_OFFSET[5] = 5;
SB_FM_OPERATORS_BY_OFFSET[8] = 6;
SB_FM_OPERATORS_BY_OFFSET[9] = 7;
SB_FM_OPERATORS_BY_OFFSET[10] = 8;
SB_FM_OPERATORS_BY_OFFSET[11] = 9;
SB_FM_OPERATORS_BY_OFFSET[12] = 10;
SB_FM_OPERATORS_BY_OFFSET[13] = 11;
SB_FM_OPERATORS_BY_OFFSET[16] = 12;
SB_FM_OPERATORS_BY_OFFSET[17] = 13;
SB_FM_OPERATORS_BY_OFFSET[18] = 14;
SB_FM_OPERATORS_BY_OFFSET[19] = 15;
SB_FM_OPERATORS_BY_OFFSET[20] = 16;
SB_FM_OPERATORS_BY_OFFSET[21] = 17;
function get_fm_operator(register, offset) {
  return register * 18 + SB_FM_OPERATORS_BY_OFFSET[offset];
}
register_fm_write([1], function(bits, register, address) {
  this.fm_waveform_select_enable[register] = bits & !0, this.fm_update_waveforms();
});
register_fm_write([2]);
register_fm_write([3]);
register_fm_write([4], function(bits, register, address) {
  switch (register) {
    case 0:
      break;
    case 1:
      break;
  }
});
register_fm_write([5], function(bits, register, address) {
  register === 0 && this.fm_default_write(bits, register, address);
});
register_fm_write([8], function(bits, register, address) {
});
register_fm_write(between(32, 53), function(bits, register, address) {
  var operator = get_fm_operator(register, address - 32);
});
register_fm_write(between(64, 85), function(bits, register, address) {
  var operator = get_fm_operator(register, address - 64);
});
register_fm_write(between(96, 117), function(bits, register, address) {
  var operator = get_fm_operator(register, address - 96);
});
register_fm_write(between(128, 149), function(bits, register, address) {
  var operator = get_fm_operator(register, address - 128);
});
register_fm_write(between(160, 168), function(bits, register, address) {
  var channel = address - 160;
});
register_fm_write(between(176, 184), function(bits, register, address) {
});
register_fm_write([189], function(bits, register, address) {
});
register_fm_write(between(192, 200), function(bits, register, address) {
});
register_fm_write(between(224, 245), function(bits, register, address) {
  var operator = get_fm_operator(register, address - 224);
});
SB16.prototype.fm_update_waveforms = function() {
};
SB16.prototype.sampling_rate_change = function(rate) {
  this.sampling_rate = rate, this.bus.send("dac-tell-sampling-rate", rate);
};
SB16.prototype.get_channel_count = function() {
  return this.dsp_stereo ? 2 : 1;
};
SB16.prototype.dma_transfer_size_set = function() {
  this.dma_sample_count = 1 + (this.write_buffer.shift() << 0) + (this.write_buffer.shift() << 8);
};
SB16.prototype.dma_transfer_start = function() {
  8388608, this.bytes_per_sample = 1, this.dsp_16bit && (this.bytes_per_sample *= 2), this.dma_bytes_count = this.dma_sample_count * this.bytes_per_sample, this.dma_bytes_block = SB_DMA_BLOCK_SAMPLES * this.bytes_per_sample;
  var max_bytes_block = Math.max(this.dma_bytes_count >> 2 & -4, 32);
  this.dma_bytes_block = Math.min(max_bytes_block, this.dma_bytes_block), this.dma_waiting_transfer = !0, this.dma.channel_mask[this.dma_channel] || this.dma_on_unmask(this.dma_channel);
};
SB16.prototype.dma_on_unmask = function(channel) {
  channel !== this.dma_channel || !this.dma_waiting_transfer || (this.dma_waiting_transfer = !1, this.dma_bytes_left = this.dma_bytes_count, this.dma_paused = !1, this.bus.send("dac-enable"));
};
SB16.prototype.dma_transfer_next = function() {
  8388608;
  var size = Math.min(this.dma_bytes_left, this.dma_bytes_block), samples = Math.floor(size / this.bytes_per_sample);
  this.dma.do_write(this.dma_syncbuffer, 0, size, this.dma_channel, (error) => {
    "" + (error ? "unsuccessful" : "successful"), 8388608, !error && (this.dma_to_dac(samples), this.dma_bytes_left -= size, this.dma_bytes_left || (this.raise_irq(this.dma_irq), this.dma_autoinit && (this.dma_bytes_left = this.dma_bytes_count)));
  });
};
SB16.prototype.dma_to_dac = function(sample_count) {
  var amplitude = this.dsp_16bit ? 32767.5 : 127.5, offset = this.dsp_signed ? 0 : -1, repeats = this.dsp_stereo ? 1 : 2, buffer;
  this.dsp_16bit ? buffer = this.dsp_signed ? this.dma_buffer_int16 : this.dma_buffer_uint16 : buffer = this.dsp_signed ? this.dma_buffer_int8 : this.dma_buffer_uint8;
  for (var channel = 0, i = 0; i < sample_count; i++)
    for (var sample = audio_normalize(buffer[i], amplitude, offset), j = 0; j < repeats; j++)
      this.dac_buffers[channel].push(sample), channel ^= 1;
  this.dac_send();
};
SB16.prototype.dac_handle_request = function() {
  !this.dma_bytes_left || this.dma_paused ? this.dac_send() : this.dma_transfer_next();
};
SB16.prototype.dac_send = function() {
  if (this.dac_buffers[0].length) {
    var out0 = this.dac_buffers[0].shift_block(this.dac_buffers[0].length), out1 = this.dac_buffers[1].shift_block(this.dac_buffers[1].length);
    this.bus.send("dac-send-data", [out0, out1], [out0.buffer, out1.buffer]);
  }
};
SB16.prototype.raise_irq = function(type) {
  8388608, this.irq_triggered[type] = 1, this.cpu.device_raise_irq(this.irq);
};
SB16.prototype.lower_irq = function(type) {
  8388608, this.irq_triggered[type] = 0, this.cpu.device_lower_irq(this.irq);
};
function audio_normalize(value, amplitude, offset) {
  return audio_clip(value / amplitude + offset, -1, 1);
}
function audio_clip(value, low, high) {
  return (value < low) * low + (value > high) * high + (low <= value && value <= high) * value;
}

// src/acpi.js
var PMTIMER_FREQ_SECONDS = 3579545;
function ACPI(cpu) {
  this.cpu = cpu;
  var io = cpu.io, acpi = {
    pci_id: 56,
    pci_space: [
      134,
      128,
      19,
      113,
      7,
      0,
      128,
      2,
      8,
      0,
      128,
      6,
      0,
      0,
      128,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      9,
      1,
      0,
      0
    ],
    pci_bars: [],
    name: "acpi"
  };
  cpu.devices.pci.register_device(acpi), this.timer_last_value = 0, this.timer_imprecision_offset = 0, this.status = 1, this.pm1_status = 0, this.pm1_enable = 0, this.last_timer = this.get_timer(v86.microtick()), this.gpe = new Uint8Array(4), io.register_read(45056, this, void 0, function() {
    return 262144, this.pm1_status;
  }), io.register_write(45056, this, void 0, function(value) {
    "" + h(value, 4), 262144, this.pm1_status &= ~value;
  }), io.register_read(45058, this, void 0, function() {
    return 262144, this.pm1_enable;
  }), io.register_write(45058, this, void 0, function(value) {
    "" + h(value), 262144, this.pm1_enable = value;
  }), io.register_read(45060, this, function() {
    return 262144, this.status & 255;
  }, function() {
    return 262144, this.status;
  }), io.register_write(45060, this, void 0, function(value) {
    "" + h(value), 262144, this.status = value, value & 8192 && ("" + (value >> 10 & 7), 262144, this.cpu.bus.send("acpi-power-off"));
  }), io.register_read(45064, this, void 0, void 0, function() {
    var value = this.get_timer(v86.microtick()) & 16777215;
    return value;
  }), io.register_read(45024, this, function() {
    return 262144, this.gpe[0];
  }), io.register_read(45025, this, function() {
    return 262144, this.gpe[1];
  }), io.register_read(45026, this, function() {
    return 262144, this.gpe[2];
  }), io.register_read(45027, this, function() {
    return 262144, this.gpe[3];
  }), io.register_write(45024, this, function(value) {
    "" + h(value), 262144, this.gpe[0] = value;
  }), io.register_write(45025, this, function(value) {
    "" + h(value), 262144, this.gpe[1] = value;
  }), io.register_write(45026, this, function(value) {
    "" + h(value), 262144, this.gpe[2] = value;
  }), io.register_write(45027, this, function(value) {
    "" + h(value), 262144, this.gpe[3] = value;
  }), io.register_write(178, this, function(value) {
    "" + h(value), 262144, value === 241 ? (this.status |= 1, 262144, void 0) : value === 240 && (this.status &= -2, 262144, void 0);
  });
}
ACPI.prototype.timer = function(now) {
  var timer = this.get_timer(now), highest_bit_changed = ((timer ^ this.last_timer) & 1 << 23) !== 0;
  return this.pm1_enable & 1 && highest_bit_changed ? (262144, this.pm1_status |= 1, this.cpu.device_raise_irq(9)) : this.cpu.device_lower_irq(9), this.last_timer = timer, 100;
};
ACPI.prototype.get_timer = function(now) {
  let t = Math.round(now * (PMTIMER_FREQ_SECONDS / 1e3));
  return t === this.timer_last_value ? this.timer_imprecision_offset < PMTIMER_FREQ_SECONDS / 1e3 && this.timer_imprecision_offset++ : (t > this.timer_last_value, this.timer_last_value + this.timer_imprecision_offset <= t ? (this.timer_imprecision_offset = 0, this.timer_last_value = t) : ("" + t + this.timer_last_value + this.timer_imprecision_offset, 262144, void 0)), this.timer_last_value + this.timer_imprecision_offset;
};
ACPI.prototype.add_s5_to_dsdt = function() {
  let cpu = this.cpu, signature_at = (addr, signature) => Array.from(signature).every((c, i) => cpu.read8(addr + i) === c.charCodeAt(0)), rsdp = 917504;
  for (; rsdp < 1048576 && !signature_at(rsdp, "RSD PTR "); )
    rsdp += 16;
  if (rsdp === 1048576)
    return;
  let rsdt = cpu.read32s(rsdp + 16) >>> 0;
  if (!signature_at(rsdt, "RSDT"))
    return;
  let rsdt_length = cpu.read32s(rsdt + 4) >>> 0, tables = [rsdt], dsdt = 0;
  for (let entry = rsdt + 36; entry < rsdt + rsdt_length; entry += 4) {
    let table2 = cpu.read32s(entry) >>> 0;
    tables.push(table2), signature_at(table2, "FACP") && (dsdt = cpu.read32s(table2 + 40) >>> 0, tables.push(dsdt, cpu.read32s(table2 + 36) >>> 0));
  }
  if (!dsdt || !signature_at(dsdt, "DSDT"))
    return;
  let length = cpu.read32s(dsdt + 4) >>> 0, table = cpu.read_blob(dsdt, length), s5_name = [95, 83, 53, 95];
  if (table.some((_, i) => i >= 36 && s5_name.every((byte, j) => table[i + j] === byte)))
    return;
  let s5 = [
    8,
    ...s5_name,
    // NameOp _S5_
    18,
    4,
    2,
    // PackageOp, PkgLength, 2 elements
    1,
    1
    // SLP_TYPa, SLP_TYPb: One
  ], end = dsdt + length, next_table = Math.min(...tables.filter((table2) => table2 >= end)), is_free = cpu.read_blob(end, s5.length).every((byte) => byte === 0);
  if (next_table - end < s5.length || !is_free) {
    "" + h(dsdt), 262144;
    return;
  }
  let patched = new Uint8Array(length + s5.length);
  patched.set(table), patched.set(s5, length), new DataView(patched.buffer).setUint32(4, patched.length, !0), patched[9] = 0, patched[9] = -patched.reduce((sum, byte) => sum + byte, 0) & 255, cpu.write_blob(patched, dsdt), "" + h(dsdt), 262144;
};
ACPI.prototype.get_state = function() {
  var state = [];
  return state[0] = this.status, state[1] = this.pm1_status, state[2] = this.pm1_enable, state[3] = this.gpe, state;
};
ACPI.prototype.set_state = function(state) {
  this.status = state[0], this.pm1_status = state[1], this.pm1_enable = state[2], this.gpe = state[3];
};

// src/pit.js
var OSCILLATOR_FREQ = 1193.1816666;
function PIT(cpu, bus) {
  this.cpu = cpu, this.bus = bus, this.counter_start_time = new Float64Array(3), this.counter_start_value = new Uint16Array(3), this.counter_next_low = new Uint8Array(4), this.counter_enabled = new Uint8Array(4), this.counter_mode = new Uint8Array(4), this.counter_read_mode = new Uint8Array(4), this.counter_latch = new Uint8Array(4), this.counter_latch_value = new Uint16Array(3), this.counter_reload = new Uint16Array(3), cpu.io.register_read(97, this, function() {
    var now = v86.microtick(), ref_toggle = now * (1e3 * 1e3 / 15e3) & 1, counter2_out = this.did_rollover(2, now);
    return ref_toggle << 4 | counter2_out << 5;
  }), cpu.io.register_write(97, this, function(data) {
    data & 1 ? this.bus.send("pcspeaker-enable") : this.bus.send("pcspeaker-disable");
  }), cpu.io.register_read(64, this, function() {
    return this.counter_read(0);
  }), cpu.io.register_read(65, this, function() {
    return this.counter_read(1);
  }), cpu.io.register_read(66, this, function() {
    return this.counter_read(2);
  }), cpu.io.register_write(64, this, function(data) {
    this.counter_write(0, data);
  }), cpu.io.register_write(65, this, function(data) {
    this.counter_write(1, data);
  }), cpu.io.register_write(66, this, function(data) {
    this.counter_write(2, data), this.bus.send("pcspeaker-update", [this.counter_mode[2], this.counter_reload[2]]);
  }), cpu.io.register_write(67, this, this.port43_write);
}
PIT.prototype.get_state = function() {
  var state = [];
  return state[0] = this.counter_next_low, state[1] = this.counter_enabled, state[2] = this.counter_mode, state[3] = this.counter_read_mode, state[4] = this.counter_latch, state[5] = this.counter_latch_value, state[6] = this.counter_reload, state[7] = this.counter_start_time, state[8] = this.counter_start_value, state;
};
PIT.prototype.set_state = function(state) {
  this.counter_next_low = state[0], this.counter_enabled = state[1], this.counter_mode = state[2], this.counter_read_mode = state[3], this.counter_latch = state[4], this.counter_latch_value = state[5], this.counter_reload = state[6], this.counter_start_time = state[7], this.counter_start_value = state[8];
};
PIT.prototype.timer = function(now, no_irq) {
  var time_to_next_interrupt = 100;
  if (!no_irq) {
    if (this.counter_enabled[0] && this.did_rollover(0, now)) {
      let diff = now - this.counter_start_time[0], diff_in_ticks = Math.floor(diff * OSCILLATOR_FREQ);
      this.counter_start_value[0] = this.get_counter_value(0, now), this.counter_start_time[0] = diff < 0 ? now : this.counter_start_time[0] + diff_in_ticks / OSCILLATOR_FREQ, "" + this.counter_start_value[0], 512, this.cpu.device_lower_irq(0), this.cpu.device_raise_irq(0);
      var mode = this.counter_mode[0];
      mode === 0 && (this.counter_enabled[0] = 0);
    } else
      this.cpu.device_lower_irq(0);
    if (this.counter_enabled[0]) {
      let diff = now - this.counter_start_time[0], diff_in_ticks = Math.floor(diff * OSCILLATOR_FREQ);
      time_to_next_interrupt = (this.counter_start_value[0] - diff_in_ticks) / OSCILLATOR_FREQ;
    }
  }
  return time_to_next_interrupt;
};
PIT.prototype.get_counter_value = function(i, now) {
  if (!this.counter_enabled[i])
    return 0;
  var diff = now - this.counter_start_time[i], diff_in_ticks = Math.floor(diff * OSCILLATOR_FREQ), value = this.counter_start_value[i] - diff_in_ticks;
  "" + diff + diff_in_ticks + value + this.counter_reload[i], 512;
  var reload = this.counter_reload[i];
  return value >= reload ? ("" + i + value + reload, 512, value %= reload) : value < 0 && (value = value % reload + reload), value;
};
PIT.prototype.did_rollover = function(i, now) {
  var diff = now - this.counter_start_time[i];
  if (diff < 0)
    return "" + i, !0;
  var diff_in_ticks = Math.floor(diff * OSCILLATOR_FREQ);
  return this.counter_start_value[i] < diff_in_ticks;
};
PIT.prototype.counter_read = function(i) {
  var latch = this.counter_latch[i];
  if (latch)
    return this.counter_latch[i]--, latch === 2 ? this.counter_latch_value[i] & 255 : this.counter_latch_value[i] >> 8;
  var next_low = this.counter_next_low[i];
  this.counter_mode[i] === 3 && (this.counter_next_low[i] ^= 1);
  var value = this.get_counter_value(i, v86.microtick());
  return next_low ? value & 255 : value >> 8;
};
PIT.prototype.counter_write = function(i, value) {
  this.counter_next_low[i] ? this.counter_reload[i] = this.counter_reload[i] & -256 | value : this.counter_reload[i] = this.counter_reload[i] & 255 | value << 8, (this.counter_read_mode[i] !== 3 || !this.counter_next_low[i]) && (this.counter_reload[i] || (this.counter_reload[i] = 65535), this.counter_start_value[i] = this.counter_reload[i], this.counter_enabled[i] = !0, this.counter_start_time[i] = v86.microtick(), "" + i + h(this.counter_reload[i]) + (this.counter_reload[i] || 65536) / OSCILLATOR_FREQ, 512, void 0), this.counter_read_mode[i] === 3 && (this.counter_next_low[i] ^= 1);
};
PIT.prototype.port43_write = function(reg_byte) {
  var mode = reg_byte >> 1 & 7, binary_mode = reg_byte & 1, i = reg_byte >> 6 & 3, read_mode = reg_byte >> 4 & 3;
  if (i === 1 && (512, void 0), i === 3) {
    512;
    return;
  }
  if (read_mode === 0) {
    this.counter_latch[i] = 2;
    var value = this.get_counter_value(i, v86.microtick());
    "" + value, 512, this.counter_latch_value[i] = value ? value - 1 : 0;
    return;
  }
  mode >= 6 && (mode &= -5), "" + mode + i + read_mode + binary_mode, 512, read_mode === 1 ? this.counter_next_low[i] = 1 : read_mode === 2 ? this.counter_next_low[i] = 0 : this.counter_next_low[i] = 1, i === 0 && this.cpu.device_lower_irq(0), mode === 0 || mode === 3 || mode === 2 || ("" + h(mode), 512, void 0), this.counter_mode[i] = mode, this.counter_read_mode[i] = read_mode, i === 2 && this.bus.send("pcspeaker-update", [this.counter_mode[2], this.counter_reload[2]]);
};
PIT.prototype.dump = function() {
  let reload = this.counter_reload[0], time = (reload || 65536) / OSCILLATOR_FREQ;
  "" + time + reload;
};

// src/uart.js
var DLAB = 128, UART_IER_MSI = 8, UART_IER_THRI = 2, UART_IER_RDI = 1, UART_IIR_MSI = 0, UART_IIR_NO_INT = 1, UART_IIR_THRI = 2, UART_IIR_RDI = 4;
var UART_IIR_CTI = 12, UART_MCR_LOOPBACK = 16, UART_MCR_RTS = 2, UART_MCR_DTR = 1, UART_LSR_DATA_READY = 1, UART_LSR_TX_EMPTY = 32, UART_LSR_TRANSMITTER_EMPTY = 64, UART_MSR_DCD = 7, UART_MSR_RI = 6, UART_MSR_DSR = 5, UART_MSR_CTS = 4;
function UART(cpu, port, bus) {
  switch (this.bus = bus, this.cpu = cpu, this.ints = 1 << UART_IIR_THRI, this.baud_rate = 0, this.line_control = 0, this.lsr = UART_LSR_TRANSMITTER_EMPTY | UART_LSR_TX_EMPTY, this.fifo_control = 0, this.ier = 0, this.iir = UART_IIR_NO_INT, this.modem_control = 0, this.modem_status = 0, this.scratch_register = 0, this.irq = 0, this.input = [], this.current_line = "", port) {
    case 1016:
      this.com = 0, this.irq = 4;
      break;
    case 760:
      this.com = 1, this.irq = 3;
      break;
    case 1e3:
      this.com = 2, this.irq = 4;
      break;
    case 744:
      this.com = 3, this.irq = 3;
      break;
    default:
      "" + h(port), 16384, this.com = 0, this.irq = 4;
  }
  this.bus.register("serial" + this.com + "-input", function(data) {
    this.data_received(data);
  }, this), this.bus.register("serial" + this.com + "-carrier-detect-input", function(data) {
    this.set_modem_status_bit(UART_MSR_DCD, data);
  }, this), this.bus.register("serial" + this.com + "-ring-indicator-input", function(data) {
    this.set_modem_status_bit(UART_MSR_RI, data);
  }, this), this.bus.register("serial" + this.com + "-data-set-ready-input", function(data) {
    this.set_modem_status_bit(UART_MSR_DSR, data);
  }, this), this.bus.register("serial" + this.com + "-clear-to-send-input", function(data) {
    this.set_modem_status_bit(UART_MSR_CTS, data);
  }, this);
  var io = cpu.io;
  io.register_write(port, this, function(out_byte) {
    this.write_data(out_byte);
  }, function(out_word) {
    this.write_data(out_word & 255), this.write_data(out_word >> 8);
  }), io.register_write(port | 1, this, function(out_byte) {
    this.line_control & DLAB ? (this.baud_rate = this.baud_rate & 255 | out_byte << 8, "" + h(this.baud_rate), 16384, void 0) : ((this.ier & UART_IIR_THRI) === 0 && out_byte & UART_IIR_THRI && this.ThrowInterrupt(UART_IIR_THRI), this.ier = out_byte & 15, "" + h(out_byte), 16384, this.CheckInterrupt());
  }), io.register_read(port, this, function() {
    if (this.line_control & DLAB)
      return this.baud_rate & 255;
    {
      let data = 0;
      return this.input.length === 0 ? (16384, void 0) : (data = this.input.shift(), "" + h(data), 16384, void 0), this.input.length === 0 && (this.lsr &= ~UART_LSR_DATA_READY, this.ClearInterrupt(UART_IIR_CTI), this.ClearInterrupt(UART_IIR_RDI)), data;
    }
  }), io.register_read(port | 1, this, function() {
    return this.line_control & DLAB ? this.baud_rate >> 8 : this.ier & 15;
  }), io.register_read(port | 2, this, function() {
    var ret = this.iir & 15;
    return "" + h(this.iir), 16384, this.iir === UART_IIR_THRI && this.ClearInterrupt(UART_IIR_THRI), this.fifo_control & 1 && (ret |= 192), ret;
  }), io.register_write(port | 2, this, function(out_byte) {
    "" + h(out_byte), 16384, this.fifo_control = out_byte;
  }), io.register_read(port | 3, this, function() {
    return "" + h(this.line_control), 16384, this.line_control;
  }), io.register_write(port | 3, this, function(out_byte) {
    "" + h(out_byte), 16384, this.line_control = out_byte;
  }), io.register_read(port | 4, this, function() {
    return this.modem_control;
  }), io.register_write(port | 4, this, function(out_byte) {
    "" + h(out_byte), 16384;
    let bits_changed = this.modem_control ^ out_byte;
    this.modem_control = out_byte, bits_changed & UART_MCR_DTR && this.bus.send("serial" + this.com + "-data-terminal-ready-output", !!(out_byte & UART_MCR_DTR)), bits_changed & UART_MCR_RTS && this.bus.send("serial" + this.com + "-request-to-send-output", !!(out_byte & UART_MCR_RTS));
  }), io.register_read(port | 5, this, function() {
    return "" + h(this.lsr), 16384, this.lsr;
  }), io.register_write(port | 5, this, function(out_byte) {
    16384;
  }), io.register_read(port | 6, this, function() {
    "" + h(this.modem_status), 16384;
    let result = this.modem_status;
    return this.modem_status &= 240, this.ClearInterrupt(UART_IIR_MSI), result;
  }), io.register_read(port | 7, this, function() {
    return this.scratch_register;
  }), io.register_write(port | 7, this, function(out_byte) {
    this.scratch_register = out_byte;
  });
}
UART.prototype.get_state = function() {
  var state = [];
  return state[0] = this.ints, state[1] = this.baud_rate, state[2] = this.line_control, state[3] = this.lsr, state[4] = this.fifo_control, state[5] = this.ier, state[6] = this.iir, state[7] = this.modem_control, state[8] = this.modem_status, state[9] = this.scratch_register, state[10] = this.irq, state;
};
UART.prototype.set_state = function(state) {
  this.ints = state[0], this.baud_rate = state[1], this.line_control = state[2], this.lsr = state[3], this.fifo_control = state[4], this.ier = state[5], this.iir = state[6], this.modem_control = state[7], this.modem_status = state[8], this.scratch_register = state[9], this.irq = state[10];
};
UART.prototype.CheckInterrupt = function() {
  this.ints & 1 << UART_IIR_CTI && this.ier & UART_IER_RDI ? (this.iir = UART_IIR_CTI, this.cpu.device_raise_irq(this.irq)) : this.ints & 1 << UART_IIR_RDI && this.ier & UART_IER_RDI ? (this.iir = UART_IIR_RDI, this.cpu.device_raise_irq(this.irq)) : this.ints & 1 << UART_IIR_THRI && this.ier & UART_IER_THRI ? (this.iir = UART_IIR_THRI, this.cpu.device_raise_irq(this.irq)) : this.ints & 1 << UART_IIR_MSI && this.ier & UART_IER_MSI ? (this.iir = UART_IIR_MSI, this.cpu.device_raise_irq(this.irq)) : (this.iir = UART_IIR_NO_INT, this.cpu.device_lower_irq(this.irq));
};
UART.prototype.ThrowInterrupt = function(line) {
  this.ints |= 1 << line, this.CheckInterrupt();
};
UART.prototype.ClearInterrupt = function(line) {
  this.ints &= ~(1 << line), this.CheckInterrupt();
};
UART.prototype.data_received = function(data) {
  "" + h(data), 16384, this.input.push(data), this.lsr |= UART_LSR_DATA_READY, this.fifo_control & 1 ? this.ThrowInterrupt(UART_IIR_CTI) : this.ThrowInterrupt(UART_IIR_RDI);
};
UART.prototype.write_data = function(out_byte) {
  if (this.line_control & DLAB) {
    this.baud_rate = this.baud_rate & -256 | out_byte;
    return;
  }
  if ("" + h(out_byte), 16384, this.ThrowInterrupt(UART_IIR_THRI), this.modem_control & UART_MCR_LOOPBACK ? this.data_received(out_byte) : this.bus.send("serial" + this.com + "-output-byte", out_byte), 0)
    var char;
};
UART.prototype.set_modem_status_bit = function(msr_bit, set_bit) {
  let new_modem_status = set_bit ? this.modem_status | 1 << msr_bit : this.modem_status & ~(1 << msr_bit), new_delta_bits = (this.modem_status ^ new_modem_status) >> 4;
  this.modem_status = new_modem_status | new_delta_bits, this.modem_status & 15 && this.ThrowInterrupt(UART_IIR_MSI);
};

// src/parallel.js
var DATA_PORT = 0, STATUS_PORT = 1, CONTROL_PORT = 2, STATUS_ERROR = 8, STATUS_SELECT = 16, STATUS_ACK = 64, STATUS_NOT_BUSY = 128, CONTROL_IRQ_ENABLE = 16, CONTROL_MASK = 31, STATUS_IDLE = STATUS_NOT_BUSY | STATUS_ACK | STATUS_SELECT | STATUS_ERROR;
function ParallelPort(cpu, port, irq, lpt, bus) {
  this.cpu = cpu, this.bus = bus, this.data = 0, this.status = STATUS_IDLE, this.control = 0, this.status_latched = void 0, this.irq = irq, this.lpt = lpt, this.data_output_event = "parallel" + this.lpt + "-data-output", this.control_output_event = "parallel" + this.lpt + "-control-output", this.status_input_event = "parallel" + this.lpt + "-status-input";
  let io = cpu.io;
  this.bus.register(this.status_input_event, this.set_status, this), io.register_read(port + DATA_PORT, this, this.read_data, this.read_data_status), io.register_read(port + STATUS_PORT, this, this.read_status, this.read_status_control), io.register_read(port + CONTROL_PORT, this, this.read_control), io.register_write(port + DATA_PORT, this, this.write_data, this.write_data_status), io.register_write(port + STATUS_PORT, this, this.write_status, this.write_status_control), io.register_write(port + CONTROL_PORT, this, this.write_control);
}
ParallelPort.prototype.read_data = function() {
  return this.data;
};
ParallelPort.prototype.read_data_status = function() {
  return this.read_data() | this.read_status() << 8;
};
ParallelPort.prototype.read_status_control = function() {
  return this.read_status() | this.read_control() << 8;
};
ParallelPort.prototype.read_control = function() {
  return this.control;
};
ParallelPort.prototype.write_data = function(value) {
  value >= 0 && value <= 255, this.data = value & 255, this.bus.send(this.data_output_event, this.data);
};
ParallelPort.prototype.write_data_status = function(value) {
  value >= 0 && value <= 65535, this.write_data(value & 255), this.write_status(value >> 8 & 255);
};
ParallelPort.prototype.write_status = function(value) {
  value >= 0 && value <= 255;
};
ParallelPort.prototype.write_status_control = function(value) {
  value >= 0 && value <= 65535, this.write_status(value & 255), this.write_control(value >> 8 & 255);
};
ParallelPort.prototype.set_status = function(value) {
  value >= 0 && value <= 255;
  let status_next = value & 255, ack_prev = this.status & STATUS_ACK, ack_next = status_next & STATUS_ACK;
  this.status = status_next, ack_prev && !ack_next && (this.status_latched = status_next, this.control & CONTROL_IRQ_ENABLE && (this.cpu.device_lower_irq(this.irq), this.cpu.device_raise_irq(this.irq)));
};
ParallelPort.prototype.read_status = function() {
  if (this.status_latched !== void 0) {
    let status = this.status_latched;
    return this.status_latched = void 0, status;
  }
  return this.status;
};
ParallelPort.prototype.write_control = function(value) {
  value >= 0 && value <= 255, this.control = value & CONTROL_MASK, this.bus.send(this.control_output_event, this.control);
};
ParallelPort.prototype.get_state = function() {
  return [
    this.data,
    this.status,
    this.control,
    this.status_latched
  ];
};
ParallelPort.prototype.set_state = function(state) {
  state && (this.data = state[0], this.status = state[1], this.control = state[2], this.status_latched = state[3]);
};

// src/pci.js
var PCI_CONFIG_ADDRESS = 3320, PCI_CONFIG_DATA = 3324;
function PCI(cpu) {
  this.pci_addr = new Uint8Array(4), this.pci_value = new Uint8Array(4), this.pci_response = new Uint8Array(4), this.pci_status = new Uint8Array(4), this.pci_addr32 = new Int32Array(this.pci_addr.buffer), this.pci_value32 = new Int32Array(this.pci_value.buffer), this.pci_response32 = new Int32Array(this.pci_response.buffer), this.pci_status32 = new Int32Array(this.pci_status.buffer), this.device_spaces = [], this.devices = [], this.cpu = cpu;
  for (var i = 0; i < 256; i++)
    this.device_spaces[i] = void 0, this.devices[i] = void 0;
  this.io = cpu.io, cpu.io.register_write(
    PCI_CONFIG_DATA,
    this,
    function(value) {
      this.pci_write8(this.pci_addr32[0], value);
    },
    function(value) {
      this.pci_write16(this.pci_addr32[0], value);
    },
    function(value) {
      this.pci_write32(this.pci_addr32[0], value);
    }
  ), cpu.io.register_write(
    PCI_CONFIG_DATA + 1,
    this,
    function(value) {
      this.pci_write8(this.pci_addr32[0] + 1 | 0, value);
    }
  ), cpu.io.register_write(
    PCI_CONFIG_DATA + 2,
    this,
    function(value) {
      this.pci_write8(this.pci_addr32[0] + 2 | 0, value);
    },
    function(value) {
      this.pci_write16(this.pci_addr32[0] + 2 | 0, value);
    }
  ), cpu.io.register_write(
    PCI_CONFIG_DATA + 3,
    this,
    function(value) {
      this.pci_write8(this.pci_addr32[0] + 3 | 0, value);
    }
  ), cpu.io.register_read_consecutive(
    PCI_CONFIG_DATA,
    this,
    function() {
      return this.pci_response[0];
    },
    function() {
      return this.pci_response[1];
    },
    function() {
      return this.pci_response[2];
    },
    function() {
      return this.pci_response[3];
    }
  ), cpu.io.register_read_consecutive(
    PCI_CONFIG_ADDRESS,
    this,
    function() {
      return this.pci_status[0];
    },
    function() {
      return this.pci_status[1];
    },
    function() {
      return this.pci_status[2];
    },
    function() {
      return this.pci_status[3];
    }
  ), cpu.io.register_write_consecutive(
    PCI_CONFIG_ADDRESS,
    this,
    function(out_byte) {
      this.pci_addr[0] = out_byte & 252;
    },
    function(out_byte) {
      if ((this.pci_addr[1] & 6) === 2 && (out_byte & 6) === 6) {
        cpu.reboot_internal();
        return;
      }
      this.pci_addr[1] = out_byte;
    },
    function(out_byte) {
      this.pci_addr[2] = out_byte;
    },
    function(out_byte) {
      this.pci_addr[3] = out_byte, this.pci_query();
    }
  );
  var host_bridge = {
    pci_id: 0,
    pci_space: [
      // 00:00.0 Host bridge: Intel Corporation 440FX - 82441FX PMC [Natoma] (rev 02)
      134,
      128,
      55,
      18,
      0,
      0,
      0,
      0,
      2,
      0,
      0,
      6,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      16,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    pci_bars: [],
    name: "82441FX PMC"
  };
  this.register_device(host_bridge), this.isa_bridge = {
    pci_id: 8,
    pci_space: [
      // 00:01.0 ISA bridge: Intel Corporation 82371SB PIIX3 ISA [Natoma/Triton II]
      134,
      128,
      0,
      112,
      7,
      0,
      0,
      2,
      0,
      0,
      1,
      6,
      0,
      0,
      128,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ],
    pci_bars: [],
    name: "82371SB PIIX3 ISA"
  }, this.isa_bridge_space = this.register_device(this.isa_bridge), this.isa_bridge_space8 = new Uint8Array(this.isa_bridge_space.buffer);
}
PCI.prototype.get_state = function() {
  for (var state = [], i = 0; i < 256; i++)
    state[i] = this.device_spaces[i];
  return state[256] = this.pci_addr, state[257] = this.pci_value, state[258] = this.pci_response, state[259] = this.pci_status, state;
};
PCI.prototype.set_state = function(state) {
  for (var i = 0; i < 256; i++) {
    var device = this.devices[i], space = state[i];
    if (!device || !space) {
      device && ("" + device.name, void 0), space && ("" + h(i, 2), void 0);
      continue;
    }
    for (var bar_nr = 0; bar_nr < device.pci_bars.length; bar_nr++) {
      var value = space[4 + bar_nr];
      if (value & 1) {
        var bar = device.pci_bars[bar_nr], from = bar.original_bar & -2 & 65535, to = value & -2 & 65535;
        this.set_io_bars(bar, from, to);
      }
    }
    this.device_spaces[i].set(space);
  }
  this.pci_addr.set(state[256]), this.pci_value.set(state[257]), this.pci_response.set(state[258]), this.pci_status.set(state[259]);
};
PCI.prototype.pci_query = function() {
  var dbg_line = "query", bdf = this.pci_addr[2] << 8 | this.pci_addr[1], addr = this.pci_addr[0] & 252, dev = bdf >> 3 & 31, enabled = this.pci_addr[3] >> 7;
  dbg_line += " enabled=" + enabled, dbg_line += " bdf=" + h(bdf, 4), dbg_line += " dev=" + h(dev, 2), dbg_line += " addr=" + h(addr, 2);
  var device = this.device_spaces[bdf];
  device !== void 0 ? (this.pci_status32[0] = -2147483648, addr < device.byteLength ? this.pci_response32[0] = device[addr >> 2] : this.pci_response32[0] = 0, dbg_line += " " + h(this.pci_addr32[0] >>> 0, 8) + " -> " + h(this.pci_response32[0] >>> 0, 8), addr >= device.byteLength && (dbg_line += " (undef)"), dbg_line += " (" + this.devices[bdf].name + ")", 2048, void 0) : (this.pci_response32[0] = -1, this.pci_status32[0] = 0);
};
PCI.prototype.pci_write8 = function(address, written) {
  var bdf = address >> 8 & 65535, addr = address & 255, device_space = this.device_spaces[bdf];
  if (device_space) {
    var space = new Uint8Array(device_space.buffer), device = this.devices[bdf];
    addr >= 16 && addr < 44 || addr >= 48 && addr < 52, "" + h(addr), "" + h(bdf >> 3, 2) + device.name + h(addr, 4) + h(written, 2), 2048, space[addr] = written;
  }
};
PCI.prototype.pci_write16 = function(address, written) {
  address & 1;
  var bdf = address >> 8 & 65535, addr = address & 255, device_space = this.device_spaces[bdf];
  if (device_space) {
    var space = new Uint16Array(device_space.buffer), device = this.devices[bdf];
    if (addr >= 16 && addr < 44) {
      "" + h(addr);
      return;
    }
    addr >= 48 && addr < 52, "" + h(addr), "" + h(bdf >> 3, 2) + device.name + h(addr, 4) + h(written, 4), 2048, space[addr >>> 1] = written;
  }
};
PCI.prototype.pci_write32 = function(address, written) {
  address & 3;
  var bdf = address >> 8 & 65535, addr = address & 255, space = this.device_spaces[bdf], device = this.devices[bdf];
  if (space)
    if (addr >= 16 && addr < 40) {
      var bar_nr = addr - 16 >> 2, bar = device.pci_bars[bar_nr];
      if ("" + bar_nr + (bar ? "y" : "n") + h(space[addr >> 2]) + h(written >>> 0) + h(bdf >> 3, 2) + device.name, 2048, bar) {
        bar.size & bar.size - 1;
        var space_addr = addr >> 2, type = space[space_addr] & 1;
        if ((written | 3 | bar.size - 1) === -1)
          written = ~(bar.size - 1) | type, type === 0 && (space[space_addr] = written);
        else if (type === 0) {
          var original_bar = bar.original_bar;
          (written & -16) !== (original_bar & -16) && (2048, void 0), space[space_addr] = original_bar;
        }
        if (type === 1) {
          var from = space[space_addr] & -2 & 65535, to = written & -2 & 65535;
          "" + h(from >>> 0, 8) + h(to >>> 0, 8) + bar.size, 2048, this.set_io_bars(bar, from, to), space[space_addr] = written | 1;
        }
      } else
        space[addr >> 2] = 0;
      "" + h(space[addr >> 2] >>> 0), 2048;
    } else addr === 48 ? ("" + h(bdf >> 3, 2) + device.name + h(written >>> 0, 8), 2048, device.pci_rom_size ? (written | 2047) === -1 ? space[addr >> 2] = -device.pci_rom_size | 0 : space[addr >> 2] = device.pci_rom_address | 0 : space[addr >> 2] = 0) : addr === 4 ? ("" + h(bdf >> 3, 2) + device.name + h(addr, 4) + h(written >>> 0, 8), 2048, void 0) : ("" + h(bdf >> 3, 2) + device.name + h(addr, 4) + h(written >>> 0, 8), 2048, space[addr >>> 2] = written);
};
PCI.prototype.register_device = function(device) {
  device.pci_id, device.pci_space, device.pci_bars;
  var device_id = device.pci_id;
  "" + h(device_id) + device.name, 2048, this.devices[device_id] && ("" + this.devices[device_id].name + device.name, 2048, void 0), device.pci_space.length >= 64, device_id < this.devices.length;
  var space = new Int32Array(64);
  space.set(new Int32Array(new Uint8Array(device.pci_space).buffer)), this.device_spaces[device_id] = space, this.devices[device_id] = device;
  for (var bar_space = space.slice(4, 10), i = 0; i < device.pci_bars.length; i++) {
    var bar = device.pci_bars[i];
    if (bar) {
      var bar_base = bar_space[i], type = bar_base & 1;
      if ("" + device.name + bar.size + h(bar_base), 2048, bar.original_bar = bar_base, bar.entries = [], type !== 0) {
        for (var port = bar_base & -2, j = 0; j < bar.size; j++)
          bar.entries[j] = this.io.ports[port + j];
      }
    }
  }
  return space;
};
PCI.prototype.set_io_bars = function(bar, from, to) {
  var count = bar.size;
  "" + h(from) + h(to) + count, 2048;
  for (var ports = this.io.ports, i = 0; i < count; i++) {
    var old_entry = ports[from + i];
    from + i >= 4096 && (ports[from + i] = this.io.create_empty_entry());
    var entry = bar.entries[i], empty_entry = ports[to + i];
    to + i >= 4096 && (ports[to + i] = entry);
  }
};
PCI.prototype.raise_irq = function(pci_id) {
  var space = this.device_spaces[pci_id];
  var pin = (space[15] >> 8 & 255) - 1, device = (pci_id >> 3) - 1 & 255, parent_pin = pin + device & 3, irq = this.isa_bridge_space8[96 + parent_pin];
  this.cpu.device_raise_irq(irq);
};
PCI.prototype.lower_irq = function(pci_id) {
  var space = this.device_spaces[pci_id];
  var pin = space[15] >> 8 & 255, device = pci_id >> 3 & 255, parent_pin = pin + device - 2 & 3, irq = this.isa_bridge_space8[96 + parent_pin];
  this.cpu.device_lower_irq(irq);
};

// src/ne2k.js
var NE2K_LOG_VERBOSE = !1, NE2K_LOG_PACKETS = !1, E8390_CMD = 0;
var EN0_STARTPG = 1;
var EN0_STOPPG = 2, EN0_BOUNDARY = 3, EN0_TSR = 4, EN0_TPSR = 4;
var EN0_TCNTLO = 5;
var EN0_TCNTHI = 6, EN0_ISR = 7;
var EN0_RSARLO = 8;
var EN0_RSARHI = 9, EN0_RCNTLO = 10, EN0_RCNTHI = 11, EN0_RSR = 12, EN0_RXCR = 12, EN0_TXCR = 13, EN0_COUNTER0 = 13, EN0_DCFG = 14, EN0_COUNTER1 = 14, EN0_IMR = 15, EN0_COUNTER2 = 15, NE_DATAPORT = 16, NE_RESET = 31, ENISR_RX = 1, ENISR_TX = 2;
var ENISR_RDC = 64, ENISR_RESET = 128;
var ENRSR_RXOK = 1, START_PAGE = 64, START_RX_PAGE = 76, STOP_PAGE = 128;
function translate_mac_address(packet, search_mac, replacement_mac) {
  packet[0] === search_mac[0] && packet[1] === search_mac[1] && packet[2] === search_mac[2] && packet[3] === search_mac[3] && packet[4] === search_mac[4] && packet[5] === search_mac[5] && (1048576, packet[0] = replacement_mac[0], packet[1] = replacement_mac[1], packet[2] = replacement_mac[2], packet[3] = replacement_mac[3], packet[4] = replacement_mac[4], packet[5] = replacement_mac[5]), packet[6] === search_mac[0] && packet[7] === search_mac[1] && packet[8] === search_mac[2] && packet[9] === search_mac[3] && packet[10] === search_mac[4] && packet[11] === search_mac[5] && (1048576, packet[6] = replacement_mac[0], packet[7] = replacement_mac[1], packet[8] = replacement_mac[2], packet[9] = replacement_mac[3], packet[10] = replacement_mac[4], packet[11] = replacement_mac[5]);
  let ethertype = packet[12] << 8 | packet[13];
  if (ethertype === 2048) {
    let ipv4_packet = packet.subarray(14), ipv4_version = ipv4_packet[0] >> 4;
    if (ipv4_version !== 4) {
      "" + ipv4_version, 1048576;
      return;
    }
    let ipv4_ihl = ipv4_packet[0] & 15;
    if (ipv4_packet[9] === 17) {
      let udp_packet = ipv4_packet.subarray(20), source_port = udp_packet[0] << 8 | udp_packet[1], destination_port = udp_packet[2] << 8 | udp_packet[3], checksum = udp_packet[6] << 8 | udp_packet[7];
      if ("" + source_port + destination_port + h(checksum, 4), 1048576, source_port === 67 || destination_port === 67) {
        let dhcp_packet = udp_packet.subarray(8), dhcp_magic = dhcp_packet[236] << 24 | dhcp_packet[237] << 16 | dhcp_packet[238] << 8 | dhcp_packet[239];
        if (dhcp_magic !== 1669485411) {
          "" + h(dhcp_magic, 8);
          return;
        }
        dhcp_packet[28] === search_mac[0] && dhcp_packet[29] === search_mac[1] && dhcp_packet[30] === search_mac[2] && dhcp_packet[31] === search_mac[3] && dhcp_packet[32] === search_mac[4] && dhcp_packet[33] === search_mac[5] && (1048576, dhcp_packet[28] = replacement_mac[0], dhcp_packet[29] = replacement_mac[1], dhcp_packet[30] = replacement_mac[2], dhcp_packet[31] = replacement_mac[3], dhcp_packet[32] = replacement_mac[4], dhcp_packet[33] = replacement_mac[5], udp_packet[6] = udp_packet[7] = 0);
        let offset = 240;
        for (; offset < dhcp_packet.length; ) {
          let dhcp_option_type = dhcp_packet[offset++];
          if (dhcp_option_type === 255)
            break;
          let length = dhcp_packet[offset++];
          dhcp_option_type === 61 && // client identifier
          dhcp_packet[offset + 0] === 1 && // ethernet
          dhcp_packet[offset + 1] === search_mac[0] && dhcp_packet[offset + 2] === search_mac[1] && dhcp_packet[offset + 3] === search_mac[2] && dhcp_packet[offset + 4] === search_mac[3] && dhcp_packet[offset + 5] === search_mac[4] && dhcp_packet[offset + 6] === search_mac[5] && (1048576, dhcp_packet[offset + 1] = replacement_mac[0], dhcp_packet[offset + 2] = replacement_mac[1], dhcp_packet[offset + 3] = replacement_mac[2], dhcp_packet[offset + 4] = replacement_mac[3], dhcp_packet[offset + 5] = replacement_mac[4], dhcp_packet[offset + 6] = replacement_mac[5], udp_packet[6] = udp_packet[7] = 0), offset += length;
        }
      }
    }
  } else if (ethertype === 2054) {
    let arp_packet = packet.subarray(14);
    "" + arp_packet[7] + format_mac(arp_packet.subarray(8, 14)) + format_mac(arp_packet.subarray(18, 24)), 1048576, arp_packet[8] === search_mac[0] && arp_packet[9] === search_mac[1] && arp_packet[10] === search_mac[2] && arp_packet[11] === search_mac[3] && arp_packet[12] === search_mac[4] && arp_packet[13] === search_mac[5] && (1048576, arp_packet[8] = replacement_mac[0], arp_packet[9] = replacement_mac[1], arp_packet[10] = replacement_mac[2], arp_packet[11] = replacement_mac[3], arp_packet[12] = replacement_mac[4], arp_packet[13] = replacement_mac[5]);
  }
}
function format_mac(mac) {
  return [
    mac[0].toString(16).padStart(2, "0"),
    mac[1].toString(16).padStart(2, "0"),
    mac[2].toString(16).padStart(2, "0"),
    mac[3].toString(16).padStart(2, "0"),
    mac[4].toString(16).padStart(2, "0"),
    mac[5].toString(16).padStart(2, "0")
  ].join(":");
}
function dump_packet(packet, prefix) {
  let ethertype = packet[12] << 8 | packet[13] << 0;
  if (ethertype === 2048) {
    let ipv4_packet = packet.subarray(14), ipv4_len = ipv4_packet[2] << 8 | ipv4_packet[3], ipv4_proto = ipv4_packet[9];
    if (ipv4_proto === 17) {
      let udp_packet = ipv4_packet.subarray(20), source_port = udp_packet[0] << 8 | udp_packet[1], destination_port = udp_packet[2] << 8 | udp_packet[3], checksum = udp_packet[6] << 8 | udp_packet[7];
      if (source_port === 67 || destination_port === 67) {
        let dhcp_chaddr = udp_packet.subarray(8).subarray(28, 34);
        prefix + "" + packet.length + h(ethertype) + ipv4_len + h(packet[23]) + source_port + destination_port + h(checksum, 4) + format_mac(dhcp_chaddr);
      } else
        prefix + "" + packet.length + h(ethertype) + ipv4_len + h(packet[23]) + source_port + destination_port + h(checksum, 4);
    } else ipv4_proto === 1 || (prefix + "" + packet.length + h(ethertype) + ipv4_len + h(packet[23]), void 0);
  } else {
    let arp_packet = packet.subarray(14);
    prefix + "" + packet.length + h(ethertype);
  }
  hex_dump(packet);
}
function Ne2k(cpu, bus, preserve_mac_from_state_image, mac_address_translation, id) {
  this.cpu = cpu, this.pci = cpu.devices.pci, this.id = id || 0, this.preserve_mac_from_state_image = preserve_mac_from_state_image, this.mac_address_translation = mac_address_translation, this.bus = bus, this.bus.register("net" + this.id + "-receive", function(data) {
    this.receive(data);
  }, this), this.port = 768 + 256 * this.id, this.name = "ne2k";
  let use_pci = !0;
  use_pci && (this.pci_space = [
    236,
    16,
    41,
    128,
    3,
    1,
    0,
    0,
    0,
    0,
    0,
    2,
    0,
    0,
    0,
    0,
    this.port & 255 | 1,
    this.port >> 8,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    244,
    26,
    0,
    17,
    0,
    0,
    184,
    254,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    1,
    0,
    0
  ], this.pci_id = (this.id === 0 ? 5 : 7 + this.id) << 3, this.pci_bars = [
    {
      size: 32
    }
  ]), this.isr = 0, this.imr = 0, this.cr = 1, this.dcfg = 0, this.rcnt = 0, this.tcnt = 0, this.tpsr = 0, this.memory = new Uint8Array(256 * 128), this.rxcr = 0, this.txcr = 0, this.tsr = 1, this.mac = new Uint8Array([
    0,
    34,
    21,
    Math.random() * 255 | 0,
    Math.random() * 255 | 0,
    Math.random() * 255 | 0
  ]), this.bus.send("net" + this.id + "-mac", format_mac(this.mac)), this.mar = Uint8Array.of(255, 255, 255, 255, 255, 255, 255, 255), this.mac_address_in_state = null;
  for (var i = 0; i < 6; i++)
    this.memory[i << 1] = this.memory[i << 1 | 1] = this.mac[i];
  this.memory[28] = this.memory[29] = 87, this.memory[30] = this.memory[31] = 87, "" + format_mac(this.mac), 1048576, this.rsar = 0, this.pstart = START_PAGE, this.pstop = STOP_PAGE, this.curpg = START_RX_PAGE, this.boundary = START_RX_PAGE;
  var io = cpu.io;
  io.register_read(
    this.port | E8390_CMD,
    this,
    function() {
      return 1048576, this.cr;
    },
    function() {
      return 1048576, this.cr;
    }
  ), io.register_write(this.port | E8390_CMD, this, function(data_byte) {
    if (this.cr = data_byte, "" + h(data_byte, 2) + (this.cr >> 6) + h(this.txcr, 2), 1048576, !(this.cr & 1) && (data_byte & 24 && this.rcnt === 0 && this.do_interrupt(ENISR_RDC), data_byte & 4)) {
      var start = this.tpsr << 8, data = this.memory.subarray(start, start + this.tcnt);
      NE2K_LOG_PACKETS && dump_packet(data, "send"), this.mac_address_in_state && (data = new Uint8Array(data), translate_mac_address(data, this.mac_address_in_state, this.mac)), this.bus.send("net" + this.id + "-send", data), this.bus.send("eth-transmit-end", [data.length]), this.cr &= -5, this.do_interrupt(ENISR_TX), "" + h(data.byteLength), 1048576;
    }
  }), io.register_read(this.port | EN0_COUNTER0, this, function() {
    var pg = this.get_page();
    return pg === 1 ? (1048576, this.mar[5]) : ("" + pg, 1048576, 0);
  }), io.register_read(
    this.port | EN0_COUNTER1,
    this,
    function() {
      var pg = this.get_page();
      return pg === 1 ? (1048576, this.mar[6]) : ("" + pg, 1048576, 0);
    },
    function() {
      return "" + this.get_page(), 1048576, 0;
    }
  ), io.register_read(this.port | EN0_COUNTER2, this, function() {
    var pg = this.get_page();
    return pg === 1 ? (1048576, this.mar[7]) : ("" + pg, 1048576, 0);
  }), io.register_read(this.port | NE_RESET, this, function() {
    var pg = this.get_page();
    return 1048576, this.do_interrupt(ENISR_RESET), 0;
  }), io.register_write(this.port | NE_RESET, this, function(data_byte) {
    var pg = this.get_page();
    "" + h(data_byte, 2), 1048576;
  }), io.register_read(this.port | EN0_STARTPG, this, function() {
    var pg = this.get_page();
    return pg === 0 ? this.pstart : pg === 1 ? (1048576, this.mac[0]) : pg === 2 ? this.pstart : ("" + pg, 0);
  }), io.register_write(this.port | EN0_STARTPG, this, function(data_byte) {
    var pg = this.get_page();
    pg === 0 ? ("" + h(data_byte, 2), 1048576, this.pstart = data_byte) : pg === 1 ? ("" + h(data_byte), 1048576, this.mac[0] = data_byte) : pg === 3 ? ("" + h(data_byte), 1048576, void 0) : ("" + pg + h(data_byte), 1048576, void 0);
  }), io.register_read(this.port | EN0_STOPPG, this, function() {
    var pg = this.get_page();
    return pg === 0 ? this.pstop : pg === 1 ? (1048576, this.mac[1]) : pg === 2 ? this.pstop : ("" + pg, 1048576, 0);
  }), io.register_write(this.port | EN0_STOPPG, this, function(data_byte) {
    var pg = this.get_page();
    pg === 0 ? ("" + h(data_byte, 2), 1048576, data_byte > this.memory.length >> 8 && (data_byte = this.memory.length >> 8, "" + h(data_byte), 1048576, void 0), this.pstop = data_byte) : pg === 1 ? ("" + h(data_byte), 1048576, this.mac[1] = data_byte) : ("" + pg + h(data_byte), 1048576, void 0);
  }), io.register_read(this.port | EN0_ISR, this, function() {
    var pg = this.get_page();
    return pg === 0 ? ("" + h(this.isr, 2), 1048576, this.isr) : pg === 1 ? ("" + h(this.curpg, 2), 1048576, this.curpg) : 0;
  }), io.register_write(this.port | EN0_ISR, this, function(data_byte) {
    var pg = this.get_page();
    pg === 0 ? ("" + h(data_byte, 2), 1048576, this.isr &= ~data_byte, this.update_irq()) : pg === 1 ? ("" + h(data_byte, 2), 1048576, this.curpg = data_byte) : void 0;
  }), io.register_write(this.port | EN0_TXCR, this, function(data_byte) {
    var pg = this.get_page();
    pg === 0 ? (this.txcr = data_byte, "" + h(data_byte, 2), 1048576, void 0) : ("" + pg + h(data_byte, 2), 1048576, void 0);
  }), io.register_write(this.port | EN0_DCFG, this, function(data_byte) {
    var pg = this.get_page();
    pg === 0 ? ("" + h(data_byte, 2), 1048576, this.dcfg = data_byte) : ("" + pg + h(data_byte, 2), 1048576, void 0);
  }), io.register_read(this.port | EN0_RCNTLO, this, function() {
    var pg = this.get_page();
    return pg === 0 ? (1048576, 80) : pg === 1 ? (1048576, this.mar[2]) : 0;
  }), io.register_write(this.port | EN0_RCNTLO, this, function(data_byte) {
    var pg = this.get_page();
    pg === 0 ? ("" + h(data_byte, 2), 1048576, this.rcnt = this.rcnt & 65280 | data_byte & 255) : ("" + pg + h(data_byte, 2), 1048576, void 0);
  }), io.register_read(this.port | EN0_RCNTHI, this, function() {
    var pg = this.get_page();
    return pg === 0 ? (1048576, 67) : pg === 1 ? (1048576, this.mar[3]) : 0;
  }), io.register_write(this.port | EN0_RCNTHI, this, function(data_byte) {
    var pg = this.get_page();
    pg === 0 ? ("" + h(data_byte, 2), 1048576, this.rcnt = this.rcnt & 255 | data_byte << 8 & 65280) : ("" + pg + h(data_byte, 2), 1048576, void 0);
  }), io.register_read(this.port | EN0_RSARLO, this, function() {
    var pg = this.get_page();
    return pg === 0 ? (1048576, this.rsar & 255) : pg === 1 ? (1048576, this.mar[0]) : ("" + pg, 1048576, 0);
  }), io.register_write(this.port | EN0_RSARLO, this, function(data_byte) {
    var pg = this.get_page();
    pg === 0 ? ("" + h(data_byte, 2), 1048576, this.rsar = this.rsar & 65280 | data_byte & 255) : ("" + pg + h(data_byte, 2), 1048576, void 0);
  }), io.register_read(this.port | EN0_RSARHI, this, function() {
    var pg = this.get_page();
    return pg === 0 ? (1048576, this.rsar >> 8 & 255) : pg === 1 ? (1048576, this.mar[1]) : ("" + pg, 1048576, 0);
  }), io.register_write(this.port | EN0_RSARHI, this, function(data_byte) {
    var pg = this.get_page();
    pg === 0 ? ("" + h(data_byte, 2), 1048576, this.rsar = this.rsar & 255 | data_byte << 8 & 65280) : ("" + pg + h(data_byte, 2), 1048576, void 0);
  }), io.register_write(this.port | EN0_IMR, this, function(data_byte) {
    var pg = this.get_page();
    pg === 0 ? ("" + h(data_byte, 2) + h(this.isr, 2), 1048576, this.imr = data_byte, this.update_irq()) : ("" + pg + h(data_byte, 2), 1048576, void 0);
  }), io.register_read(this.port | EN0_BOUNDARY, this, function() {
    var pg = this.get_page();
    return pg === 0 ? ("" + h(this.boundary, 2), 1048576, this.boundary) : pg === 1 ? (1048576, this.mac[2]) : pg === 3 ? (1048576, 0) : ("" + pg, 1048576, 0);
  }), io.register_write(this.port | EN0_BOUNDARY, this, function(data_byte) {
    var pg = this.get_page();
    pg === 0 ? ("" + h(data_byte, 2), 1048576, this.boundary = data_byte) : pg === 1 ? ("" + h(data_byte), 1048576, this.mac[2] = data_byte) : ("" + pg + h(data_byte), 1048576, void 0);
  }), io.register_read(this.port | EN0_TSR, this, function() {
    var pg = this.get_page();
    return pg === 0 ? this.tsr : pg === 1 ? (1048576, this.mac[3]) : ("" + pg, 1048576, 0);
  }), io.register_write(this.port | EN0_TPSR, this, function(data_byte) {
    var pg = this.get_page();
    pg === 0 ? ("" + h(data_byte, 2), 1048576, this.tpsr = data_byte) : pg === 1 ? ("" + h(data_byte), 1048576, this.mac[3] = data_byte) : ("" + pg + h(data_byte), 1048576, void 0);
  }), io.register_read(this.port | EN0_TCNTLO, this, function() {
    var pg = this.get_page();
    return pg === 0 ? (1048576, 0) : pg === 1 ? (1048576, this.mac[4]) : pg === 3 ? (1048576, 0) : ("" + pg, 1048576, 0);
  }), io.register_write(this.port | EN0_TCNTLO, this, function(data_byte) {
    var pg = this.get_page();
    pg === 0 ? ("" + h(data_byte, 2), 1048576, this.tcnt = this.tcnt & -256 | data_byte) : pg === 1 ? ("" + h(data_byte), 1048576, this.mac[4] = data_byte) : pg === 3 ? ("" + h(data_byte), 1048576, void 0) : ("" + pg + h(data_byte), 1048576, void 0);
  }), io.register_read(this.port | EN0_TCNTHI, this, function() {
    var pg = this.get_page();
    return pg === 0 ? 0 : pg === 1 ? (1048576, this.mac[5]) : pg === 3 ? (1048576, 0) : ("" + pg, 1048576, 0);
  }), io.register_write(this.port | EN0_TCNTHI, this, function(data_byte) {
    var pg = this.get_page();
    pg === 0 ? ("" + h(data_byte, 2), 1048576, this.tcnt = this.tcnt & 255 | data_byte << 8) : pg === 1 ? ("" + h(data_byte), 1048576, this.mac[5] = data_byte) : pg === 3 ? ("" + h(data_byte), 1048576, void 0) : ("" + pg + h(data_byte), 1048576, void 0);
  }), io.register_read(this.port | EN0_RSR, this, function() {
    var pg = this.get_page();
    return pg === 0 ? 9 : pg === 1 ? (1048576, this.mar[4]) : ("" + pg, 1048576, 0);
  }), io.register_write(this.port | EN0_RXCR, this, function(data_byte) {
    var pg = this.get_page();
    pg === 0 ? ("" + h(data_byte, 2), 1048576, this.rxcr = data_byte) : ("" + pg + h(data_byte), 1048576, void 0);
  }), io.register_read(
    this.port | NE_DATAPORT | 0,
    this,
    this.data_port_read8,
    this.data_port_read16,
    this.data_port_read32
  ), io.register_write(
    this.port | NE_DATAPORT | 0,
    this,
    this.data_port_write16,
    this.data_port_write16,
    this.data_port_write32
  ), use_pci && cpu.devices.pci.register_device(this);
}
Ne2k.prototype.get_state = function() {
  var state = [];
  return state[0] = this.isr, state[1] = this.imr, state[2] = this.cr, state[3] = this.dcfg, state[4] = this.rcnt, state[5] = this.tcnt, state[6] = this.tpsr, state[7] = this.rsar, state[8] = this.pstart, state[9] = this.curpg, state[10] = this.boundary, state[11] = this.pstop, state[12] = this.rxcr, state[13] = this.txcr, state[14] = this.tsr, state[15] = this.mac, state[16] = this.memory, state;
};
Ne2k.prototype.set_state = function(state) {
  this.isr = state[0], this.imr = state[1], this.cr = state[2], this.dcfg = state[3], this.rcnt = state[4], this.tcnt = state[5], this.tpsr = state[6], this.rsar = state[7], this.pstart = state[8], this.curpg = state[9], this.boundary = state[10], this.pstop = state[11], this.rxcr = state[12], this.txcr = state[13], this.tsr = state[14], this.preserve_mac_from_state_image ? (this.mac = state[15], this.memory = state[16]) : this.mac_address_translation && (this.mac_address_in_state = state[15], this.memory = state[16], "" + format_mac(this.mac_address_in_state) + format_mac(this.mac), 1048576, void 0), this.bus.send("net" + this.id + "-mac", format_mac(this.mac));
};
Ne2k.prototype.do_interrupt = function(ir_mask) {
  "" + h(ir_mask, 2), 1048576, this.isr |= ir_mask, this.update_irq();
};
Ne2k.prototype.update_irq = function() {
  this.imr & this.isr ? this.pci.raise_irq(this.pci_id) : this.pci.lower_irq(this.pci_id);
};
Ne2k.prototype.data_port_write = function(data_byte) {
  NE2K_LOG_VERBOSE && ("" + h(data_byte & 255, 2) + h(this.rsar, 4) + h(this.rcnt, 4), 1048576, void 0), (this.rsar <= 16 || this.rsar >= START_PAGE << 8 && this.rsar < STOP_PAGE << 8) && (this.memory[this.rsar] = data_byte), this.rsar++, this.rcnt--, this.rsar >= this.pstop << 8 && (this.rsar += this.pstart - this.pstop << 8), this.rcnt === 0 && this.do_interrupt(ENISR_RDC);
};
Ne2k.prototype.data_port_write16 = function(data) {
  this.data_port_write(data), this.dcfg & 1 && this.data_port_write(data >> 8);
};
Ne2k.prototype.data_port_write32 = function(data) {
  this.data_port_write(data), this.data_port_write(data >> 8), this.data_port_write(data >> 16), this.data_port_write(data >> 24);
};
Ne2k.prototype.data_port_read = function() {
  let data = 0;
  return this.rsar < STOP_PAGE << 8 && (data = this.memory[this.rsar]), NE2K_LOG_VERBOSE && ("" + h(data, 2) + h(this.rsar, 4) + h(this.rcnt, 4), 1048576, void 0), this.rsar++, this.rcnt--, this.rsar >= this.pstop << 8 && (this.rsar += this.pstart - this.pstop << 8), this.rcnt === 0 && this.do_interrupt(ENISR_RDC), data;
};
Ne2k.prototype.data_port_read8 = function() {
  return this.data_port_read16() & 255;
};
Ne2k.prototype.data_port_read16 = function() {
  return this.dcfg & 1 ? this.data_port_read() | this.data_port_read() << 8 : this.data_port_read();
};
Ne2k.prototype.data_port_read32 = function() {
  return this.data_port_read() | this.data_port_read() << 8 | this.data_port_read() << 16 | this.data_port_read() << 24;
};
Ne2k.prototype.receive = function(data) {
  if (this.cr & 1)
    return;
  if (NE2K_LOG_PACKETS && dump_packet(data, "receive"), this.bus.send("eth-receive-end", [data.length]), !(this.rxcr & 16)) {
    if (!(this.rxcr & 4 && data[0] === 255 && data[1] === 255 && data[2] === 255 && data[3] === 255 && data[4] === 255 && data[5] === 255)) {
      if (this.rxcr & 8 && (data[0] & 1) === 1)
        return;
      if (!(data[0] === this.mac[0] && data[1] === this.mac[1] && data[2] === this.mac[2] && data[3] === this.mac[3] && data[4] === this.mac[4] && data[5] === this.mac[5]))
        return;
    }
  }
  this.mac_address_in_state && (data = new Uint8Array(data), translate_mac_address(data, this.mac, this.mac_address_in_state));
  var packet_length = Math.max(60, data.length), offset = this.curpg << 8, total_length = packet_length + 4, data_start = offset + 4, next = this.curpg + 1 + (total_length >> 8), end = offset + total_length;
  let needed = 1 + (total_length >> 8), available = this.boundary > this.curpg ? this.boundary - this.curpg : this.pstop - this.curpg + this.boundary - this.pstart;
  if (available < needed && this.boundary !== 0) {
    "" + h(this.pstart) + h(this.pstop) + h(this.curpg) + h(needed) + h(this.boundary) + h(available), 1048576;
    return;
  }
  if (end > this.pstop << 8) {
    data.length >= 60;
    var cut = (this.pstop << 8) - data_start;
    cut >= 0, this.memory.set(data.subarray(0, cut), data_start), this.memory.set(data.subarray(cut), this.pstart << 8), "" + h(cut), 1048576;
  } else
    this.memory.set(data, data_start), data.length < 60 && this.memory.fill(0, data_start + data.length, data_start + 60);
  next >= this.pstop && (next += this.pstart - this.pstop), this.memory[offset] = ENRSR_RXOK, this.memory[offset + 1] = next, this.memory[offset + 2] = total_length, this.memory[offset + 3] = total_length >> 8, this.curpg = next, "" + h(offset) + h(total_length) + h(next), 1048576, this.do_interrupt(ENISR_RX);
};
Ne2k.prototype.get_page = function() {
  return this.cr >> 6 & 3;
};

// src/virtio.js
var VIRTIO_PCI_VENDOR_ID = 6900, VIRTIO_PCI_CAP_VENDOR = 9, VIRTIO_PCI_CAP_LENGTH = 16, VIRTIO_PCI_CAP_COMMON_CFG = 1, VIRTIO_PCI_CAP_NOTIFY_CFG = 2, VIRTIO_PCI_CAP_ISR_CFG = 3, VIRTIO_PCI_CAP_DEVICE_CFG = 4, VIRTIO_PCI_CAP_PCI_CFG = 5, VIRTIO_STATUS_ACKNOWLEDGE = 1, VIRTIO_STATUS_DRIVER = 2, VIRTIO_STATUS_DRIVER_OK = 4, VIRTIO_STATUS_FEATURES_OK = 8, VIRTIO_STATUS_DEVICE_NEEDS_RESET = 64, VIRTIO_STATUS_FAILED = 128, VIRTIO_ISR_QUEUE = 1, VIRTIO_ISR_DEVICE_CFG = 2, VIRTIO_F_RING_INDIRECT_DESC = 28, VIRTIO_F_RING_EVENT_IDX = 29, VIRTIO_F_VERSION_1 = 32, VIRTQ_DESC_ENTRYSIZE = 16;
var VIRTQ_AVAIL_ENTRYSIZE = 2;
var VIRTQ_USED_ENTRYSIZE = 8, VIRTQ_IDX_MASK = 65535, VIRTQ_DESC_F_NEXT = 1, VIRTQ_DESC_F_WRITE = 2, VIRTQ_DESC_F_INDIRECT = 4, VIRTQ_AVAIL_F_NO_INTERRUPT = 1;
function VirtIO(cpu, options) {
  let io = cpu.io;
  this.cpu = cpu, this.pci = cpu.devices.pci, this.device_id = options.device_id, this.pci_space = [
    // Vendor ID
    VIRTIO_PCI_VENDOR_ID & 255,
    VIRTIO_PCI_VENDOR_ID >> 8,
    // Device ID
    options.device_id & 255,
    options.device_id >> 8,
    // Command
    7,
    5,
    // Status - enable capabilities list
    16,
    0,
    // Revision ID
    1,
    // Prof IF, Subclass, Class code
    0,
    2,
    0,
    // Cache line size
    0,
    // Latency Timer
    0,
    // Header Type
    0,
    // Built-in self test
    0,
    // BAR0
    1,
    168,
    0,
    0,
    // BAR1
    0,
    16,
    191,
    254,
    // BAR2
    0,
    0,
    0,
    0,
    // BAR3
    0,
    0,
    0,
    0,
    // BAR4
    0,
    0,
    0,
    0,
    // BAR5
    0,
    0,
    0,
    0,
    // CardBus CIS pointer
    0,
    0,
    0,
    0,
    // Subsystem vendor ID
    VIRTIO_PCI_VENDOR_ID & 255,
    VIRTIO_PCI_VENDOR_ID >> 8,
    // Subsystem ID
    options.subsystem_device_id & 255,
    options.subsystem_device_id >> 8,
    // Expansion ROM base address
    0,
    0,
    0,
    0,
    // Capabilities pointer
    64,
    // Reserved
    0,
    0,
    0,
    // Reserved
    0,
    0,
    0,
    0,
    // Interrupt line
    0,
    // Interrupt pin
    1,
    // Min grant
    0,
    // Max latency
    0
  ], this.pci_space = this.pci_space.concat(Array(256 - this.pci_space.length).fill(0)), this.pci_id = options.pci_id, this.pci_bars = [], this.name = options.name, this.device_feature_select = 0, this.driver_feature_select = 0, this.device_feature = new Uint32Array(4), this.driver_feature = new Uint32Array(4);
  for (let f of options.common.features)
    f >= 0, "" + this.name, f < 128, "" + this.name, this.device_feature[f >>> 5] |= 1 << (f & 31), this.driver_feature[f >>> 5] |= 1 << (f & 31);
  options.common.features.includes(VIRTIO_F_VERSION_1), "" + this.name, this.features_ok = !0, this.device_status = 0, this.config_has_changed = !1, this.config_generation = 0, this.queues = [];
  for (let queue_options of options.common.queues)
    this.queues.push(new VirtQueue(cpu, this, queue_options));
  this.queue_select = 0, this.queue_selected = this.queues[0], this.isr_status = 0;
  let capabilities = [];
  capabilities.push(this.create_common_capability(options.common)), capabilities.push(this.create_notification_capability(options.notification)), capabilities.push(this.create_isr_capability(options.isr_status)), options.device_specific && capabilities.push(this.create_device_specific_capability(options.device_specific)), this.init_capabilities(capabilities), cpu.devices.pci.register_device(this), this.reset();
}
VirtIO.prototype.create_common_capability = function(options) {
  return {
    type: VIRTIO_PCI_CAP_COMMON_CFG,
    bar: 0,
    port: options.initial_port,
    use_mmio: !1,
    offset: 0,
    extra: new Uint8Array(0),
    struct: [
      {
        bytes: 4,
        name: "device_feature_select",
        read: () => this.device_feature_select,
        write: (data) => {
          this.device_feature_select = data;
        }
      },
      {
        bytes: 4,
        name: "device_feature",
        read: () => this.device_feature[this.device_feature_select] || 0,
        write: (data) => {
        }
      },
      {
        bytes: 4,
        name: "driver_feature_select",
        read: () => this.driver_feature_select,
        write: (data) => {
          this.driver_feature_select = data;
        }
      },
      {
        bytes: 4,
        name: "driver_feature",
        read: () => this.driver_feature[this.driver_feature_select] || 0,
        write: (data) => {
          let supported_feature = this.device_feature[this.driver_feature_select];
          this.driver_feature_select < this.driver_feature.length && (this.driver_feature[this.driver_feature_select] = data & supported_feature);
          let invalid_bits = data & ~supported_feature;
          this.features_ok = this.features_ok && !invalid_bits;
        }
      },
      {
        bytes: 2,
        name: "msix_config",
        read: () => (2097152, 65535),
        write: (data) => {
          2097152;
        }
      },
      {
        bytes: 2,
        name: "num_queues",
        read: () => this.queues.length,
        write: (data) => {
        }
      },
      {
        bytes: 1,
        name: "device_status",
        read: () => this.device_status,
        write: (data) => {
          data === 0 ? ("" + this.name, 2097152, this.reset()) : data & VIRTIO_STATUS_FAILED ? ("" + this.name, 2097152, void 0) : ("" + this.name + (data & VIRTIO_STATUS_ACKNOWLEDGE ? "ACKNOWLEDGE " : "") + (data & VIRTIO_STATUS_DRIVER ? "DRIVER " : "") + (data & VIRTIO_STATUS_DRIVER_OK ? "DRIVER_OK" : "") + (data & VIRTIO_STATUS_FEATURES_OK ? "FEATURES_OK " : "") + (data & VIRTIO_STATUS_DEVICE_NEEDS_RESET ? "DEVICE_NEEDS_RESET" : ""), 2097152, void 0), data & ~this.device_status & VIRTIO_STATUS_DRIVER_OK && this.device_status & VIRTIO_STATUS_DEVICE_NEEDS_RESET && this.notify_config_changes(), this.features_ok || (data &= ~VIRTIO_STATUS_FEATURES_OK), this.device_status = data, data & ~this.device_status & VIRTIO_STATUS_DRIVER_OK && options.on_driver_ok();
        }
      },
      {
        bytes: 1,
        name: "config_generation",
        read: () => this.config_generation,
        write: (data) => {
        }
      },
      {
        bytes: 2,
        name: "queue_select",
        read: () => this.queue_select,
        write: (data) => {
          this.queue_select = data, this.queue_select < this.queues.length ? this.queue_selected = this.queues[this.queue_select] : this.queue_selected = null;
        }
      },
      {
        bytes: 2,
        name: "queue_size",
        read: () => this.queue_selected ? this.queue_selected.size : 0,
        write: (data) => {
          this.queue_selected && (data & data - 1 && ("" + this.name, 2097152, data = 1 << int_log2(data - 1) + 1), data > this.queue_selected.size_supported && ("" + this.name, 2097152, data = this.queue_selected.size_supported), this.queue_selected.set_size(data));
        }
      },
      {
        bytes: 2,
        name: "queue_msix_vector",
        read: () => (2097152, 65535),
        write: (data) => {
          2097152;
        }
      },
      {
        bytes: 2,
        name: "queue_enable",
        read: () => this.queue_selected ? this.queue_selected.enabled | 0 : 0,
        write: (data) => {
          this.queue_selected && (data === 1 ? this.queue_selected.is_configured() ? this.queue_selected.enable() : (2097152, void 0) : data === 0 && (2097152, void 0));
        }
      },
      {
        bytes: 2,
        name: "queue_notify_off",
        read: () => this.queue_selected ? this.queue_selected.notify_offset : 0,
        write: (data) => {
        }
      },
      {
        bytes: 4,
        name: "queue_desc (low dword)",
        read: () => this.queue_selected ? this.queue_selected.desc_addr : 0,
        write: (data) => {
          this.queue_selected && (this.queue_selected.desc_addr = data);
        }
      },
      {
        bytes: 4,
        name: "queue_desc (high dword)",
        read: () => 0,
        write: (data) => {
          data !== 0 && ("" + data, 2097152, void 0);
        }
      },
      {
        bytes: 4,
        name: "queue_avail (low dword)",
        read: () => this.queue_selected ? this.queue_selected.avail_addr : 0,
        write: (data) => {
          this.queue_selected && (this.queue_selected.avail_addr = data);
        }
      },
      {
        bytes: 4,
        name: "queue_avail (high dword)",
        read: () => 0,
        write: (data) => {
          data !== 0 && ("" + data, 2097152, void 0);
        }
      },
      {
        bytes: 4,
        name: "queue_used (low dword)",
        read: () => this.queue_selected ? this.queue_selected.used_addr : 0,
        write: (data) => {
          this.queue_selected && (this.queue_selected.used_addr = data);
        }
      },
      {
        bytes: 4,
        name: "queue_used (high dword)",
        read: () => 0,
        write: (data) => {
          data !== 0 && ("" + data, 2097152, void 0);
        }
      }
    ]
  };
};
VirtIO.prototype.create_notification_capability = function(options) {
  let notify_struct = [], notify_off_multiplier;
  options.single_handler ? (options.handlers.length, "" + this.name, notify_off_multiplier = 0) : notify_off_multiplier = 2;
  for (let [i, handler] of options.handlers.entries())
    notify_struct.push(
      {
        bytes: 2,
        name: "notify" + i,
        read: () => 65535,
        write: handler || ((data) => {
        })
      }
    );
  return {
    type: VIRTIO_PCI_CAP_NOTIFY_CFG,
    bar: 1,
    port: options.initial_port,
    use_mmio: !1,
    offset: 0,
    extra: new Uint8Array(
      [
        notify_off_multiplier & 255,
        notify_off_multiplier >> 8 & 255,
        notify_off_multiplier >> 16 & 255,
        notify_off_multiplier >> 24
      ]
    ),
    struct: notify_struct
  };
};
VirtIO.prototype.create_isr_capability = function(options) {
  return {
    type: VIRTIO_PCI_CAP_ISR_CFG,
    bar: 2,
    port: options.initial_port,
    use_mmio: !1,
    offset: 0,
    extra: new Uint8Array(0),
    struct: [
      {
        bytes: 1,
        name: "isr_status",
        read: () => {
          let isr_status = this.isr_status;
          return this.lower_irq(), isr_status;
        },
        write: (data) => {
        }
      }
    ]
  };
};
VirtIO.prototype.create_device_specific_capability = function(options) {
  return ~options.offset & 3, "" + this.name, {
    type: VIRTIO_PCI_CAP_DEVICE_CFG,
    bar: 3,
    port: options.initial_port,
    use_mmio: !1,
    offset: 0,
    extra: new Uint8Array(0),
    struct: options.struct
  };
};
VirtIO.prototype.init_capabilities = function(capabilities) {
  let cap_next = this.pci_space[52] = 64, cap_ptr = cap_next;
  for (let cap of capabilities) {
    let cap_len2 = VIRTIO_PCI_CAP_LENGTH + cap.extra.length;
    cap_ptr = cap_next, cap_next = cap_ptr + cap_len2, cap_next <= 256, "" + this.name, 0 <= cap.bar && cap.bar < 6, "" + this.name;
    let bar_size = cap.struct.reduce((bytes, field) => bytes + field.bytes, 0);
    bar_size += cap.offset, bar_size = bar_size < 16 ? 16 : 1 << int_log2(bar_size - 1) + 1, cap.port & bar_size - 1, "" + this.name, this.pci_bars[cap.bar] = {
      size: bar_size
    }, this.pci_space[cap_ptr] = VIRTIO_PCI_CAP_VENDOR, this.pci_space[cap_ptr + 1] = cap_next, this.pci_space[cap_ptr + 2] = cap_len2, this.pci_space[cap_ptr + 3] = cap.type, this.pci_space[cap_ptr + 4] = cap.bar, this.pci_space[cap_ptr + 5] = 0, this.pci_space[cap_ptr + 6] = 0, this.pci_space[cap_ptr + 7] = 0, this.pci_space[cap_ptr + 8] = cap.offset & 255, this.pci_space[cap_ptr + 9] = cap.offset >>> 8 & 255, this.pci_space[cap_ptr + 10] = cap.offset >>> 16 & 255, this.pci_space[cap_ptr + 11] = cap.offset >>> 24, this.pci_space[cap_ptr + 12] = bar_size & 255, this.pci_space[cap_ptr + 13] = bar_size >>> 8 & 255, this.pci_space[cap_ptr + 14] = bar_size >>> 16 & 255, this.pci_space[cap_ptr + 15] = bar_size >>> 24;
    for (let [i, extra_byte] of cap.extra.entries())
      this.pci_space[cap_ptr + 16 + i] = extra_byte;
    let bar_offset = 16 + 4 * cap.bar;
    this.pci_space[bar_offset] = cap.port & 254 | !cap.use_mmio, this.pci_space[bar_offset + 1] = cap.port >>> 8 & 255, this.pci_space[bar_offset + 2] = cap.port >>> 16 & 255, this.pci_space[bar_offset + 3] = cap.port >>> 24 & 255;
    let port = cap.port + cap.offset;
    for (let field of cap.struct) {
      let read = field.read, write = field.write;
      if (cap.use_mmio)
        "" + this.name;
      else {
        let shim_read8_on_16 = function(addr) {
          return 2097152, read(addr & -2) >> ((addr & 1) << 3) & 255;
        }, shim_read8_on_32 = function(addr) {
          return 2097152, read(addr & -4) >> ((addr & 3) << 3) & 255;
        }, shim_read32_on_16 = function(addr) {
          return 2097152, read(addr);
        };
        switch (field.bytes) {
          case 4:
            this.cpu.io.register_read(port, this, shim_read8_on_32, void 0, read), this.cpu.io.register_read(port + 1, this, shim_read8_on_32), this.cpu.io.register_read(port + 2, this, shim_read8_on_32), this.cpu.io.register_read(port + 3, this, shim_read8_on_32), this.cpu.io.register_write(port, this, void 0, void 0, write), this.cpu.io.register_write_copying(port);
            break;
          case 2:
            this.cpu.io.register_read(port, this, shim_read8_on_16, read, shim_read32_on_16), this.cpu.io.register_read(port + 1, this, shim_read8_on_16), this.cpu.io.register_write(port, this, void 0, write), this.cpu.io.register_write_copying(port);
            break;
          case 1:
            this.cpu.io.register_read(port, this, read), this.cpu.io.register_write(port, this, write), this.cpu.io.register_write_copying(port);
            break;
          default:
            "" + this.name + field.bytes;
            break;
        }
      }
      port += field.bytes;
    }
  }
  let cap_len = VIRTIO_PCI_CAP_LENGTH + 4;
  cap_next + cap_len <= 256, "" + this.name, this.pci_space[cap_next] = VIRTIO_PCI_CAP_VENDOR, this.pci_space[cap_next + 1] = 0, this.pci_space[cap_next + 2] = cap_len, this.pci_space[cap_next + 3] = VIRTIO_PCI_CAP_PCI_CFG, this.pci_space[cap_next + 4] = 0, this.pci_space[cap_next + 5] = 0, this.pci_space[cap_next + 6] = 0, this.pci_space[cap_next + 7] = 0, this.pci_space[cap_next + 8] = 0, this.pci_space[cap_next + 9] = 0, this.pci_space[cap_next + 10] = 0, this.pci_space[cap_next + 11] = 0, this.pci_space[cap_next + 12] = 0, this.pci_space[cap_next + 13] = 0, this.pci_space[cap_next + 14] = 0, this.pci_space[cap_next + 15] = 0, this.pci_space[cap_next + 16] = 0, this.pci_space[cap_next + 17] = 0, this.pci_space[cap_next + 18] = 0, this.pci_space[cap_next + 19] = 0;
};
VirtIO.prototype.get_state = function() {
  let state = [];
  return state[0] = this.device_feature_select, state[1] = this.driver_feature_select, state[2] = this.device_feature, state[3] = this.driver_feature, state[4] = this.features_ok, state[5] = this.device_status, state[6] = this.config_has_changed, state[7] = this.config_generation, state[8] = this.isr_status, state[9] = this.queue_select, state = state.concat(this.queues), state;
};
VirtIO.prototype.set_state = function(state) {
  this.device_feature_select = state[0], this.driver_feature_select = state[1], this.device_feature = state[2], this.driver_feature = state[3], this.features_ok = state[4], this.device_status = state[5], this.config_has_changed = state[6], this.config_generation = state[7], this.isr_status = state[8], this.queue_select = state[9];
  let i = 0;
  for (let queue of state.slice(10))
    this.queues[i].set_state(queue), i++;
  this.queue_selected = this.queues[this.queue_select] || null;
};
VirtIO.prototype.reset = function() {
  this.device_feature_select = 0, this.driver_feature_select = 0, this.driver_feature.set(this.device_feature), this.features_ok = !0, this.device_status = 0, this.queue_select = 0, this.queue_selected = this.queues[0];
  for (let queue of this.queues)
    queue.reset();
  this.config_has_changed = !1, this.config_generation = 0, this.lower_irq();
};
VirtIO.prototype.notify_config_changes = function() {
  this.config_has_changed = !0, this.device_status & VIRTIO_STATUS_DRIVER_OK ? this.raise_irq(VIRTIO_ISR_DEVICE_CFG) : ("" + this.name, void 0);
};
VirtIO.prototype.update_config_generation = function() {
  this.config_has_changed && (this.config_generation++, this.config_generation &= 255, this.config_has_changed = !1);
};
VirtIO.prototype.is_feature_negotiated = function(feature) {
  return (this.driver_feature[feature >>> 5] & 1 << (feature & 31)) > 0;
};
VirtIO.prototype.needs_reset = function() {
  "" + this.name, 2097152, this.device_status |= VIRTIO_STATUS_DEVICE_NEEDS_RESET, this.device_status & VIRTIO_STATUS_DRIVER_OK && this.notify_config_changes();
};
VirtIO.prototype.raise_irq = function(type) {
  "" + h(type), 2097152, this.isr_status |= type, this.pci.raise_irq(this.pci_id);
};
VirtIO.prototype.lower_irq = function() {
  2097152, this.isr_status = 0, this.pci.lower_irq(this.pci_id);
};
function VirtQueue(cpu, virtio, options) {
  this.cpu = cpu, this.virtio = virtio, this.size = options.size_supported, this.size_supported = options.size_supported, this.mask = this.size - 1, this.enabled = !1, this.notify_offset = options.notify_offset, this.desc_addr = 0, this.avail_addr = 0, this.avail_last_idx = 0, this.used_addr = 0, this.num_staged_replies = 0, this.reset();
}
VirtQueue.prototype.get_state = function() {
  let state = [];
  return state[0] = this.size, state[1] = this.size_supported, state[2] = this.enabled, state[3] = this.notify_offset, state[4] = this.desc_addr, state[5] = this.avail_addr, state[6] = this.avail_last_idx, state[7] = this.used_addr, state[8] = this.num_staged_replies, state[9] = 1, state;
};
VirtQueue.prototype.set_state = function(state) {
  this.size = state[0], this.size_supported = state[1], this.enabled = state[2], this.notify_offset = state[3], this.desc_addr = state[4], this.avail_addr = state[5], this.avail_last_idx = state[6], this.used_addr = state[7], this.num_staged_replies = state[8], this.mask = this.size - 1, this.fix_wrapping = state[9] !== 1;
};
VirtQueue.prototype.reset = function() {
  this.enabled = !1, this.desc_addr = 0, this.avail_addr = 0, this.avail_last_idx = 0, this.used_addr = 0, this.num_staged_replies = 0, this.set_size(this.size_supported);
};
VirtQueue.prototype.is_configured = function() {
  return this.desc_addr && this.avail_addr && this.used_addr;
};
VirtQueue.prototype.enable = function() {
  this.is_configured(), this.enabled = !0;
};
VirtQueue.prototype.set_size = function(size) {
  size & size - 1, size <= this.size_supported, this.size = size, this.mask = size - 1;
};
VirtQueue.prototype.count_requests = function() {
  return this.avail_addr, this.fix_wrapping && (this.fix_wrapping = !1, this.avail_last_idx = (this.avail_get_idx() & ~this.mask) + (this.avail_last_idx & this.mask)), this.avail_get_idx() - this.avail_last_idx & 65535;
};
VirtQueue.prototype.has_request = function() {
  return this.avail_addr, this.count_requests() !== 0;
};
VirtQueue.prototype.pop_request = function() {
  this.avail_addr, this.has_request();
  let desc_idx = this.avail_get_entry(this.avail_last_idx);
  "" + this.avail_last_idx + desc_idx, 2097152;
  let bufchain = new VirtQueueBufferChain(this, desc_idx);
  return this.avail_last_idx = this.avail_last_idx + 1 & 65535, bufchain;
};
VirtQueue.prototype.push_reply = function(bufchain) {
  this.used_addr, this.num_staged_replies < this.size;
  let used_idx = this.used_get_idx() + this.num_staged_replies & this.mask;
  "" + used_idx + bufchain.head_idx, 2097152, this.used_set_entry(used_idx, bufchain.head_idx, bufchain.length_written), this.num_staged_replies++;
};
VirtQueue.prototype.flush_replies = function() {
  if (this.used_addr, this.num_staged_replies === 0) {
    2097152;
    return;
  }
  "" + this.num_staged_replies, 2097152;
  let old_idx = this.used_get_idx(), new_idx = old_idx + this.num_staged_replies & VIRTQ_IDX_MASK;
  if (this.used_set_idx(new_idx), this.num_staged_replies = 0, this.virtio.is_feature_negotiated(VIRTIO_F_RING_EVENT_IDX)) {
    let used_event = this.avail_get_used_event(), has_passed = old_idx <= used_event && used_event < new_idx;
    new_idx <= old_idx && (has_passed = used_event < new_idx || old_idx <= used_event), this.virtio.raise_irq(VIRTIO_ISR_QUEUE);
  } else
    ~this.avail_get_flags() & VIRTQ_AVAIL_F_NO_INTERRUPT && this.virtio.raise_irq(VIRTIO_ISR_QUEUE);
};
VirtQueue.prototype.notify_me_after = function(num_skipped_requests) {
  num_skipped_requests >= 0;
  let avail_event = this.avail_get_idx() + num_skipped_requests & 65535;
  this.used_set_avail_event(avail_event);
};
VirtQueue.prototype.get_descriptor = function(table_address, i) {
  return {
    addr_low: this.cpu.read32s(table_address + i * VIRTQ_DESC_ENTRYSIZE),
    addr_high: this.cpu.read32s(table_address + i * VIRTQ_DESC_ENTRYSIZE + 4),
    len: this.cpu.read32s(table_address + i * VIRTQ_DESC_ENTRYSIZE + 8),
    flags: this.cpu.read16(table_address + i * VIRTQ_DESC_ENTRYSIZE + 12),
    next: this.cpu.read16(table_address + i * VIRTQ_DESC_ENTRYSIZE + 14)
  };
};
VirtQueue.prototype.avail_get_flags = function() {
  return this.cpu.read16(this.avail_addr);
};
VirtQueue.prototype.avail_get_idx = function() {
  return this.cpu.read16(this.avail_addr + 2);
};
VirtQueue.prototype.avail_get_entry = function(i) {
  return this.cpu.read16(this.avail_addr + 4 + VIRTQ_AVAIL_ENTRYSIZE * (i & this.mask));
};
VirtQueue.prototype.avail_get_used_event = function() {
  return this.cpu.read16(this.avail_addr + 4 + VIRTQ_AVAIL_ENTRYSIZE * this.size);
};
VirtQueue.prototype.used_get_flags = function() {
  return this.cpu.read16(this.used_addr);
};
VirtQueue.prototype.used_set_flags = function(value) {
  this.cpu.write16(this.used_addr, value);
};
VirtQueue.prototype.used_get_idx = function() {
  return this.cpu.read16(this.used_addr + 2);
};
VirtQueue.prototype.used_set_idx = function(value) {
  this.cpu.write16(this.used_addr + 2, value);
};
VirtQueue.prototype.used_set_entry = function(i, desc_idx, length_written) {
  this.cpu.write32(this.used_addr + 4 + VIRTQ_USED_ENTRYSIZE * i, desc_idx), this.cpu.write32(this.used_addr + 8 + VIRTQ_USED_ENTRYSIZE * i, length_written);
};
VirtQueue.prototype.used_set_avail_event = function(value) {
  this.cpu.write16(this.used_addr + 4 + VIRTQ_USED_ENTRYSIZE * this.size, value);
};
function VirtQueueBufferChain(virtqueue, head_idx) {
  this.cpu = virtqueue.cpu, this.virtio = virtqueue.virtio, this.head_idx = head_idx, this.read_buffers = [], this.read_buffer_idx = 0, this.read_buffer_offset = 0, this.length_readable = 0, this.write_buffers = [], this.write_buffer_idx = 0, this.write_buffer_offset = 0, this.length_written = 0, this.length_writable = 0;
  let table_address = virtqueue.desc_addr, desc_idx = head_idx, chain_length = 0, chain_max = virtqueue.size, writable_region = !1, has_indirect_feature = this.virtio.is_feature_negotiated(VIRTIO_F_RING_INDIRECT_DESC);
  2097152;
  do {
    let desc = virtqueue.get_descriptor(table_address, desc_idx);
    if ("" + desc_idx + h(desc.addr_high, 8) + h(desc.addr_low, 8) + h(desc.len, 8) + h(desc.flags, 4) + h(desc.next, 4), 2097152, has_indirect_feature && desc.flags & VIRTQ_DESC_F_INDIRECT) {
      table_address = desc.addr_low, desc_idx = 0, chain_length = 0, chain_max = desc.len / VIRTQ_DESC_ENTRYSIZE, 2097152;
      continue;
    }
    if (desc.flags & VIRTQ_DESC_F_WRITE)
      writable_region = !0, this.write_buffers.push(desc), this.length_writable += desc.len;
    else {
      if (writable_region) {
        2097152;
        break;
      }
      this.read_buffers.push(desc), this.length_readable += desc.len;
    }
    if (chain_length++, chain_length > chain_max) {
      2097152;
      break;
    }
    if (desc.flags & VIRTQ_DESC_F_NEXT)
      desc_idx = desc.next;
    else
      break;
  } while (!0);
  2097152;
}
VirtQueueBufferChain.prototype.get_next_blob = function(dest_buffer) {
  let dest_offset = 0, remaining = dest_buffer.length;
  for (; remaining; ) {
    if (this.read_buffer_idx === this.read_buffers.length) {
      "" + this.virtio.name, 2097152;
      break;
    }
    let buf = this.read_buffers[this.read_buffer_idx], read_address = buf.addr_low + this.read_buffer_offset, read_length = buf.len - this.read_buffer_offset;
    read_length > remaining ? (read_length = remaining, this.read_buffer_offset += remaining) : (this.read_buffer_idx++, this.read_buffer_offset = 0), dest_buffer.set(this.cpu.read_blob(read_address, read_length), dest_offset), dest_offset += read_length, remaining -= read_length;
  }
  return dest_offset;
};
VirtQueueBufferChain.prototype.set_next_blob = function(src_buffer) {
  let src_offset = 0, remaining = src_buffer.length;
  for (; remaining; ) {
    if (this.write_buffer_idx === this.write_buffers.length) {
      "" + this.virtio.name, 2097152;
      break;
    }
    let buf = this.write_buffers[this.write_buffer_idx], write_address = buf.addr_low + this.write_buffer_offset, write_length = buf.len - this.write_buffer_offset;
    write_length > remaining ? (write_length = remaining, this.write_buffer_offset += remaining) : (this.write_buffer_idx++, this.write_buffer_offset = 0);
    let src_end = src_offset + write_length;
    this.cpu.write_blob(src_buffer.subarray(src_offset, src_end), write_address), src_offset += write_length, remaining -= write_length;
  }
  return this.length_written += src_offset, src_offset;
};

// lib/marshall.js
var textde = new TextDecoder(), texten = new TextEncoder();
function Marshall(typelist, input, struct, offset) {
  for (var item, size = 0, i = 0; i < typelist.length; i++)
    switch (item = input[i], typelist[i]) {
      case "w":
        struct[offset++] = item & 255, struct[offset++] = item >> 8 & 255, struct[offset++] = item >> 16 & 255, struct[offset++] = item >> 24 & 255, size += 4;
        break;
      case "d":
        struct[offset++] = item & 255, struct[offset++] = item >> 8 & 255, struct[offset++] = item >> 16 & 255, struct[offset++] = item >> 24 & 255, struct[offset++] = 0, struct[offset++] = 0, struct[offset++] = 0, struct[offset++] = 0, size += 8;
        break;
      case "h":
        struct[offset++] = item & 255, struct[offset++] = item >> 8, size += 2;
        break;
      case "b":
        struct[offset++] = item, size += 1;
        break;
      case "s":
        var lengthoffset = offset, length = 0;
        struct[offset++] = 0, struct[offset++] = 0, size += 2;
        var string_bytes = texten.encode(item);
        size += string_bytes.byteLength, length += string_bytes.byteLength, struct.set(string_bytes, offset), offset += string_bytes.byteLength, struct[lengthoffset + 0] = length & 255, struct[lengthoffset + 1] = length >> 8 & 255;
        break;
      case "Q":
        Marshall(["b", "w", "d"], [item.type, item.version, item.path], struct, offset), offset += 13, size += 13;
        break;
      default:
        "" + typelist[i];
        break;
    }
  return size;
}
function Unmarshall(typelist, struct, state) {
  let offset = state.offset;
  for (var output = [], i = 0; i < typelist.length; i++)
    switch (typelist[i]) {
      case "w":
        var val = struct[offset++];
        val += struct[offset++] << 8, val += struct[offset++] << 16, val += struct[offset++] << 24 >>> 0, output.push(val);
        break;
      case "d":
        var val = struct[offset++];
        val += struct[offset++] << 8, val += struct[offset++] << 16, val += struct[offset++] << 24 >>> 0, offset += 4, output.push(val);
        break;
      case "h":
        var val = struct[offset++];
        output.push(val + (struct[offset++] << 8));
        break;
      case "b":
        output.push(struct[offset++]);
        break;
      case "s":
        var len = struct[offset++];
        len += struct[offset++] << 8;
        var string_bytes = struct.slice(offset, offset + len);
        offset += len, output.push(textde.decode(string_bytes));
        break;
      case "Q":
        state.offset = offset;
        let qid = Unmarshall(["b", "w", "d"], struct, state);
        offset = state.offset, output.push({
          type: qid[0],
          version: qid[1],
          path: qid[2]
        });
        break;
      default:
        "" + typelist[i];
        break;
    }
  return state.offset = offset, output;
}

// src/virtio_console.js
var VIRTIO_CONSOLE_DEVICE_READY = 0, VIRTIO_CONSOLE_DEVICE_ADD = 1;
var VIRTIO_CONSOLE_PORT_READY = 3, VIRTIO_CONSOLE_CONSOLE_PORT = 4, VIRTIO_CONSOLE_RESIZE = 5, VIRTIO_CONSOLE_PORT_OPEN = 6, VIRTIO_CONSOLE_PORT_NAME = 7, VIRTIO_CONSOLE_F_SIZE = 0, VIRTIO_CONSOLE_F_MULTIPORT = 1;
function VirtioConsole(cpu, bus) {
  this.bus = bus, this.rows = 25, this.cols = 80, this.ports = 4;
  let queues = [
    {
      size_supported: 16,
      notify_offset: 0
    },
    {
      size_supported: 16,
      notify_offset: 1
    },
    {
      size_supported: 16,
      notify_offset: 2
    },
    {
      size_supported: 16,
      notify_offset: 3
    }
  ];
  for (let i = 1; i < this.ports; ++i)
    queues.push({ size_supported: 16, notify_offset: 0 }), queues.push({ size_supported: 8, notify_offset: 1 });
  this.virtio = new VirtIO(
    cpu,
    {
      name: "virtio-console",
      pci_id: 96,
      device_id: 4163,
      subsystem_device_id: 3,
      common: {
        initial_port: 47104,
        queues,
        features: [
          VIRTIO_CONSOLE_F_SIZE,
          VIRTIO_CONSOLE_F_MULTIPORT,
          VIRTIO_F_VERSION_1
        ],
        on_driver_ok: () => {
        }
      },
      notification: {
        initial_port: 47360,
        single_handler: !1,
        handlers: [
          (queue_id) => {
          },
          (queue_id) => {
            let queue = this.virtio.queues[queue_id], port = queue_id > 3 ? queue_id - 3 >> 1 : 0;
            for (; queue.has_request(); ) {
              let bufchain = queue.pop_request(), buffer = new Uint8Array(bufchain.length_readable);
              bufchain.get_next_blob(buffer), this.bus.send("virtio-console" + port + "-output-bytes", buffer), this.Ack(queue_id, bufchain);
            }
          },
          (queue_id) => {
            queue_id !== 2 && ("" + queue_id, void 0);
          },
          (queue_id) => {
            if (queue_id !== 3) {
              "" + queue_id;
              return;
            }
            let queue = this.virtio.queues[queue_id];
            for (; queue.has_request(); ) {
              let bufchain = queue.pop_request(), buffer = new Uint8Array(bufchain.length_readable);
              bufchain.get_next_blob(buffer);
              let parts = Unmarshall(["w", "h", "h"], buffer, { offset: 0 }), port = parts[0], event = parts[1], value = parts[2];
              switch (this.Ack(queue_id, bufchain), event) {
                case VIRTIO_CONSOLE_DEVICE_READY:
                  for (let i = 0; i < this.ports; ++i)
                    this.SendEvent(i, VIRTIO_CONSOLE_DEVICE_ADD, 0);
                  break;
                case VIRTIO_CONSOLE_PORT_READY:
                  this.Ack(queue_id, bufchain), this.SendEvent(port, VIRTIO_CONSOLE_CONSOLE_PORT, 1), this.SendName(port, "virtio-" + port), this.SendEvent(port, VIRTIO_CONSOLE_PORT_OPEN, 1);
                  break;
                case VIRTIO_CONSOLE_PORT_OPEN:
                  this.Ack(queue_id, bufchain), port === 0 && this.SendWindowSize(port);
                  break;
                default:
                  "" + event[1];
                  return;
              }
            }
          }
        ]
      },
      isr_status: {
        initial_port: 46848
      },
      device_specific: {
        initial_port: 46592,
        struct: [
          {
            bytes: 2,
            name: "cols",
            read: () => this.cols,
            write: (data) => {
            }
          },
          {
            bytes: 2,
            name: "rows",
            read: () => this.rows,
            write: (data) => {
            }
          },
          {
            bytes: 4,
            name: "max_nr_ports",
            read: () => this.ports,
            write: (data) => {
            }
          },
          {
            bytes: 4,
            name: "emerg_wr",
            read: () => 0,
            write: (data) => {
            }
          }
        ]
      }
    }
  );
  for (let port = 0; port < this.ports; ++port) {
    let queue_id = port === 0 ? 0 : port * 2 + 2;
    this.bus.register("virtio-console" + port + "-input-bytes", function(data) {
      let queue = this.virtio.queues[queue_id];
      if (queue.has_request()) {
        let bufchain = queue.pop_request();
        this.Send(queue_id, bufchain, new Uint8Array(data));
      }
    }, this), this.bus.register("virtio-console" + port + "-resize", function(size) {
      port === 0 && (this.cols = size[0], this.rows = size[1]), this.virtio.queues[2].is_configured() && this.virtio.queues[2].has_request() && this.SendWindowSize(port, size[0], size[1]);
    }, this);
  }
}
VirtioConsole.prototype.SendWindowSize = function(port, cols = void 0, rows = void 0) {
  rows = rows || this.rows, cols = cols || this.cols;
  let bufchain = this.virtio.queues[2].pop_request(), buf = new Uint8Array(12);
  Marshall(["w", "h", "h", "h", "h"], [port, VIRTIO_CONSOLE_RESIZE, 0, cols, rows], buf, 0), this.Send(2, bufchain, buf);
};
VirtioConsole.prototype.SendName = function(port, name) {
  let bufchain = this.virtio.queues[2].pop_request(), namex = new TextEncoder().encode(name), buf = new Uint8Array(8 + namex.length + 1);
  Marshall(["w", "h", "h"], [port, VIRTIO_CONSOLE_PORT_NAME, 1], buf, 0);
  for (let i = 0; i < namex.length; ++i)
    buf[i + 8] = namex[i];
  buf[8 + namex.length] = 0, this.Send(2, bufchain, buf);
};
VirtioConsole.prototype.get_state = function() {
  let state = [];
  return state[0] = this.virtio, state[1] = this.rows, state[2] = this.cols, state[3] = this.ports, state;
};
VirtioConsole.prototype.set_state = function(state) {
  this.virtio.set_state(state[0]), this.rows = state[1], this.cols = state[2], this.ports = state[3];
};
VirtioConsole.prototype.reset = function() {
  this.virtio.reset();
};
VirtioConsole.prototype.SendEvent = function(port, event, value) {
  let bufchain = this.virtio.queues[2].pop_request(), buf = new Uint8Array(8);
  Marshall(["w", "h", "h"], [port, event, value], buf, 0), this.Send(2, bufchain, buf);
};
VirtioConsole.prototype.Send = function(queue_id, bufchain, blob) {
  bufchain.set_next_blob(blob), this.virtio.queues[queue_id].push_reply(bufchain), this.virtio.queues[queue_id].flush_replies();
};
VirtioConsole.prototype.Ack = function(queue_id, bufchain) {
  bufchain.set_next_blob(new Uint8Array(0)), this.virtio.queues[queue_id].push_reply(bufchain), this.virtio.queues[queue_id].flush_replies();
};

// src/ps2.js
var PS2_LOG_VERBOSE = !1;
function PS2(cpu, bus) {
  this.cpu = cpu, this.bus = bus, this.reset(), this.bus.register("keyboard-code", function(code) {
    this.kbd_send_code(code);
  }, this), this.bus.register("mouse-click", function(data) {
    this.mouse_send_click(data[0], data[1], data[2]);
  }, this), this.bus.register("mouse-delta", function(data) {
    this.mouse_send_delta(data[0], data[1]);
  }, this), this.bus.register("mouse-wheel", function(data) {
    !this.have_mouse || !this.use_mouse || !this.mouse_stream_active() || (this.wheel_movement -= data[0], this.wheel_movement -= data[1] * 2, this.wheel_movement = Math.min(7, Math.max(-8, this.wheel_movement)), this.send_mouse_packet(0, 0));
  }, this), cpu.io.register_read(96, this, this.port60_read), cpu.io.register_read(100, this, this.port64_read), cpu.io.register_write(96, this, this.port60_write), cpu.io.register_write(100, this, this.port64_write);
}
PS2.prototype.reset = function() {
  this.enable_mouse_stream = !1, this.use_mouse = !1, this.have_mouse = !0, this.mouse_delta_x = 0, this.mouse_delta_y = 0, this.mouse_clicks = 0, this.have_keyboard = !0, this.enable_keyboard_stream = !1, this.next_is_mouse_command = !1, this.next_read_sample = !1, this.next_read_led = !1, this.next_handle_scan_code_set = !1, this.next_read_rate = !1, this.next_read_resolution = !1, this.kbd_buffer = new ByteQueue(1024), this.last_port60_byte = 0, this.sample_rate = 100, this.mouse_detect_state = 0, this.mouse_id = 0, this.mouse_reset_workaround = !1, this.wheel_movement = 0, this.resolution = 4, this.scaling2 = !1, this.last_mouse_packet = -1, this.mouse_buffer = new ByteQueue(1024), this.next_byte_is_ready = !1, this.next_byte_is_aux = !1, this.command_register = 5, this.controller_output_port = 0, this.read_output_register = !1, this.read_command_register = !1, this.read_controller_output_port = !1;
};
PS2.prototype.get_state = function() {
  var state = [];
  return state[0] = this.enable_mouse_stream, state[1] = this.use_mouse, state[2] = this.have_mouse, state[3] = this.mouse_delta_x, state[4] = this.mouse_delta_y, state[5] = this.mouse_clicks, state[6] = this.have_keyboard, state[7] = this.enable_keyboard_stream, state[8] = this.next_is_mouse_command, state[9] = this.next_read_sample, state[10] = this.next_read_led, state[11] = this.next_handle_scan_code_set, state[12] = this.next_read_rate, state[13] = this.next_read_resolution, state[15] = this.last_port60_byte, state[16] = this.sample_rate, state[17] = this.resolution, state[18] = this.scaling2, state[20] = this.command_register, state[21] = this.read_output_register, state[22] = this.read_command_register, state[23] = this.controller_output_port, state[24] = this.read_controller_output_port, state[25] = this.mouse_id, state[26] = this.mouse_detect_state, state[27] = this.mouse_reset_workaround, state;
};
PS2.prototype.set_state = function(state) {
  this.enable_mouse_stream = state[0], this.use_mouse = state[1], this.have_mouse = state[2], this.mouse_delta_x = state[3], this.mouse_delta_y = state[4], this.mouse_clicks = state[5], this.have_keyboard = state[6], this.enable_keyboard_stream = state[7], this.next_is_mouse_command = state[8], this.next_read_sample = state[9], this.next_read_led = state[10], this.next_handle_scan_code_set = state[11], this.next_read_rate = state[12], this.next_read_resolution = state[13], this.last_port60_byte = state[15], this.sample_rate = state[16], this.resolution = state[17], this.scaling2 = state[18], this.command_register = state[20], this.read_output_register = state[21], this.read_command_register = state[22], this.controller_output_port = state[23], this.read_controller_output_port = state[24], this.mouse_id = state[25] || 0, this.mouse_detect_state = state[26] || 0, this.mouse_reset_workaround = state[27] || !1, this.next_byte_is_ready = !1, this.next_byte_is_aux = !1, this.kbd_buffer.clear(), this.mouse_buffer.clear(), this.bus.send("mouse-enable", this.use_mouse);
};
PS2.prototype.mouse_stream_active = function() {
  return this.enable_mouse_stream && !(this.command_register & 32);
};
PS2.prototype.raise_irq = function() {
  this.next_byte_is_ready || (this.kbd_buffer.length ? this.kbd_irq() : this.mouse_buffer.length && this.mouse_irq());
};
PS2.prototype.mouse_irq = function() {
  this.next_byte_is_ready = !0, this.next_byte_is_aux = !0, this.command_register & 2 && (64, this.cpu.device_lower_irq(12), this.cpu.device_raise_irq(12));
};
PS2.prototype.kbd_irq = function() {
  this.next_byte_is_ready = !0, this.next_byte_is_aux = !1, this.command_register & 1 && (64, this.cpu.device_lower_irq(1), this.cpu.device_raise_irq(1));
};
PS2.prototype.kbd_send_code = function(code) {
  this.enable_keyboard_stream && ("" + h(code), 64, this.kbd_buffer.push(code), this.raise_irq());
};
PS2.prototype.mouse_send_delta = function(delta_x, delta_y) {
  if (!this.have_mouse || !this.use_mouse)
    return;
  let factor = 1;
  if (this.mouse_delta_x += delta_x * factor, this.mouse_delta_y += delta_y * factor, this.mouse_stream_active()) {
    var change_x = this.mouse_delta_x | 0, change_y = this.mouse_delta_y | 0;
    (change_x || change_y) && (this.mouse_delta_x -= change_x, this.mouse_delta_y -= change_y, this.send_mouse_packet(change_x, change_y));
  }
};
PS2.prototype.mouse_notify = function() {
  this.have_mouse && this.use_mouse && this.mouse_stream_active() && this.send_mouse_packet(0, 0);
};
PS2.prototype.mouse_send_click = function(left, middle, right) {
  !this.have_mouse || !this.use_mouse || (this.mouse_clicks = left | right << 1 | middle << 2, this.mouse_stream_active() && this.send_mouse_packet(0, 0));
};
PS2.prototype.send_mouse_packet = function(dx, dy) {
  var info_byte = (dy < 0) << 5 | (dx < 0) << 4 | 8 | this.mouse_clicks, delta_x = dx, delta_y = dy;
  this.last_mouse_packet = Date.now(), this.mouse_buffer.push(info_byte), this.mouse_buffer.push(delta_x), this.mouse_buffer.push(delta_y), this.mouse_id === 4 ? (this.mouse_buffer.push(
    0 | // TODO: 4th button
    this.wheel_movement & 15
  ), this.wheel_movement = 0) : this.mouse_id === 3 && (this.mouse_buffer.push(this.wheel_movement & 255), this.wheel_movement = 0), PS2_LOG_VERBOSE && ("" + [info_byte, dx, dy], 64, void 0), this.raise_irq();
};
PS2.prototype.apply_scaling2 = function(n) {
  var abs = Math.abs(n), sign = n >> 31;
  switch (abs) {
    case 0:
    case 1:
    case 3:
      return n;
    case 2:
      return sign;
    case 4:
      return 6 * sign;
    case 5:
      return 9 * sign;
    default:
      return n << 1;
  }
};
PS2.prototype.port60_read = function() {
  return this.next_byte_is_ready = !1, !this.kbd_buffer.length && !this.mouse_buffer.length ? (64, this.last_port60_byte) : (this.next_byte_is_aux ? (this.cpu.device_lower_irq(12), this.last_port60_byte = this.mouse_buffer.shift(), "" + h(this.last_port60_byte), 64, void 0) : (this.cpu.device_lower_irq(1), this.last_port60_byte = this.kbd_buffer.shift(), "" + h(this.last_port60_byte), 64, void 0), (this.kbd_buffer.length || this.mouse_buffer.length) && this.raise_irq(), this.last_port60_byte);
};
PS2.prototype.port64_read = function() {
  var status_byte = 16;
  return this.next_byte_is_ready && (status_byte |= 1), this.next_byte_is_aux && (status_byte |= 32), "" + h(status_byte), 64, status_byte;
};
PS2.prototype.port60_write = function(write_byte) {
  if ("" + h(write_byte), 64, this.read_command_register)
    this.command_register = write_byte, this.read_command_register = !1, "" + h(this.command_register), 64;
  else if (this.read_output_register)
    this.read_output_register = !1, this.mouse_buffer.clear(), this.mouse_buffer.push(write_byte), this.mouse_irq();
  else if (this.next_read_sample) {
    switch (this.next_read_sample = !1, this.mouse_buffer.clear(), this.mouse_buffer.push(250), this.sample_rate = write_byte, this.mouse_detect_state) {
      case -1:
        write_byte === 60 ? (this.mouse_reset_workaround = !0, this.mouse_detect_state = 0) : (this.mouse_reset_workaround = !1, this.mouse_detect_state = write_byte === 200 ? 1 : 0);
        break;
      case 0:
        write_byte === 200 && (this.mouse_detect_state = 1);
        break;
      case 1:
        write_byte === 100 ? this.mouse_detect_state = 2 : write_byte === 200 ? this.mouse_detect_state = 3 : this.mouse_detect_state = 0;
        break;
      case 2:
        write_byte === 80 && (this.mouse_id = 3), this.mouse_detect_state = -1;
        break;
      case 3:
        write_byte === 80 && (this.mouse_id = 4), this.mouse_detect_state = -1;
        break;
    }
    "" + h(write_byte) + h(this.mouse_id), 64, this.sample_rate || (64, this.sample_rate = 100), this.mouse_irq();
  } else if (this.next_read_resolution)
    this.next_read_resolution = !1, this.mouse_buffer.clear(), this.mouse_buffer.push(250), write_byte > 3 ? (this.resolution = 4, 64, void 0) : (this.resolution = 1 << write_byte, "" + this.resolution, 64, void 0), this.mouse_irq();
  else if (this.next_read_led)
    this.next_read_led = !1, this.kbd_buffer.push(250), this.kbd_irq();
  else if (this.next_handle_scan_code_set)
    this.next_handle_scan_code_set = !1, this.kbd_buffer.push(250), this.kbd_irq(), write_byte || this.kbd_buffer.push(1);
  else if (this.next_read_rate)
    this.next_read_rate = !1, this.kbd_buffer.push(250), this.kbd_irq();
  else if (this.next_is_mouse_command) {
    if (this.next_is_mouse_command = !1, "" + h(write_byte), 64, !this.have_mouse)
      return;
    switch (this.kbd_buffer.clear(), this.mouse_buffer.clear(), this.mouse_buffer.push(250), write_byte) {
      case 230:
        64, this.scaling2 = !1;
        break;
      case 231:
        64, this.scaling2 = !0;
        break;
      case 232:
        this.next_read_resolution = !0;
        break;
      case 233:
        this.send_mouse_packet(0, 0);
        break;
      case 235:
        64, this.send_mouse_packet(0, 0);
        break;
      case 242:
        "" + h(this.mouse_id), 64, this.mouse_buffer.push(this.mouse_id), this.mouse_clicks = this.mouse_delta_x = this.mouse_delta_y = 0, this.raise_irq();
        break;
      case 243:
        this.next_read_sample = !0;
        break;
      case 244:
        this.enable_mouse_stream = !0, this.use_mouse = !0, this.bus.send("mouse-enable", !0), this.mouse_clicks = this.mouse_delta_x = this.mouse_delta_y = 0;
        break;
      case 245:
        this.enable_mouse_stream = !1;
        break;
      case 246:
        this.enable_mouse_stream = !1, this.sample_rate = 100, this.scaling2 = !1, this.resolution = 4;
        break;
      case 255:
        64, this.mouse_buffer.push(170), this.mouse_buffer.push(0), this.use_mouse = !0, this.bus.send("mouse-enable", !0), this.enable_mouse_stream = !1, this.sample_rate = 100, this.scaling2 = !1, this.resolution = 4, this.mouse_reset_workaround || (this.mouse_id = 0), this.mouse_clicks = this.mouse_delta_x = this.mouse_delta_y = 0;
        break;
      default:
        "" + h(write_byte), 64;
    }
    this.mouse_irq();
  } else if (this.read_controller_output_port)
    this.read_controller_output_port = !1, this.controller_output_port = write_byte;
  else {
    switch ("" + h(write_byte), 64, this.mouse_buffer.clear(), this.kbd_buffer.clear(), this.kbd_buffer.push(250), write_byte) {
      case 237:
        this.next_read_led = !0;
        break;
      case 240:
        this.next_handle_scan_code_set = !0;
        break;
      case 242:
        this.kbd_buffer.push(171), this.kbd_buffer.push(131);
        break;
      case 243:
        this.next_read_rate = !0;
        break;
      case 244:
        64, this.enable_keyboard_stream = !0;
        break;
      case 245:
        64, this.enable_keyboard_stream = !1;
        break;
      case 246:
        break;
      case 255:
        this.kbd_buffer.clear(), this.kbd_buffer.push(250), this.kbd_buffer.push(170), this.kbd_buffer.push(0);
        break;
      default:
        "" + h(write_byte), 64;
    }
    this.kbd_irq();
  }
};
PS2.prototype.port64_write = function(write_byte) {
  switch ("" + h(write_byte), 64, write_byte) {
    case 32:
      this.kbd_buffer.clear(), this.mouse_buffer.clear(), this.kbd_buffer.push(this.command_register), this.kbd_irq();
      break;
    case 96:
      this.read_command_register = !0;
      break;
    case 208:
      this.kbd_buffer.clear(), this.mouse_buffer.clear(), this.kbd_buffer.push(this.controller_output_port), this.kbd_irq();
      break;
    case 209:
      this.read_controller_output_port = !0;
      break;
    case 211:
      this.read_output_register = !0;
      break;
    case 212:
      this.next_is_mouse_command = !0;
      break;
    case 167:
      64, this.command_register |= 32;
      break;
    case 168:
      64, this.command_register &= -33;
      break;
    case 169:
      this.kbd_buffer.clear(), this.mouse_buffer.clear(), this.kbd_buffer.push(0), this.kbd_irq();
      break;
    case 170:
      this.kbd_buffer.clear(), this.mouse_buffer.clear(), this.kbd_buffer.push(85), this.kbd_irq();
      break;
    case 171:
      this.kbd_buffer.clear(), this.mouse_buffer.clear(), this.kbd_buffer.push(0), this.kbd_irq();
      break;
    case 173:
      64, this.command_register |= 16;
      break;
    case 174:
      64, this.command_register &= -17;
      break;
    case 254:
      this.cpu.reboot_internal();
      break;
    default:
      "" + h(write_byte), 64;
  }
};

// src/vmware.js
var VMWARE_PORT = 22104, VMWARE_MAGIC = 1447909480, CMD_GETSELLENGTH = 6, CMD_GETNEXTPIECE = 7, CMD_SETSELLENGTH = 8, CMD_SETNEXTPIECE = 9, CMD_GETVERSION = 10, CMD_GETTIME = 23, CMD_ABSPOINTER_DATA = 39, CMD_ABSPOINTER_STATUS = 40, CMD_ABSPOINTER_COMMAND = 41, ABSPOINTER_ENABLE = 1161905490, ABSPOINTER_DISABLE = 245, ABSPOINTER_RELATIVE = 1279611474, ABSPOINTER_ABSOLUTE = 1396851026, READ_ID = 876762442, BUTTON_LEFT = 32, BUTTON_RIGHT = 16, BUTTON_MIDDLE = 8, RELATIVE_PACKET = 65536, QUEUE_MAX = 1024, CLIP_MAX = 65536;
function VMwareMouse(cpu, bus) {
  this.cpu = cpu, this.bus = bus, this.enabled = !1, this.absolute = !1, this.queue = [], this.buttons = 0, this.last_x = -1, this.last_y = -1, this.tail_is_move = !1, this.clip_out = new Uint8Array(0), this.clip_out_cursor = 0, this.clip_out_fresh = !1, this.clip_in = new Uint8Array(0), this.clip_in_cursor = 0, this.bus.register("vmware-clipboard-host", function(data) {
    this.clip_out = data.length > CLIP_MAX ? data.subarray(0, CLIP_MAX) : data, this.clip_out_cursor = 0, this.clip_out_fresh = !0;
  }, this), this.host_pointer_locked = !1, this.rel_dx = 0, this.rel_dy = 0, this.bus.register("mouse-absolute", function(data) {
    let x = Math.max(0, Math.min(65535, Math.round(data[0] / data[2] * 65535))), y = Math.max(0, Math.min(65535, Math.round(data[1] / data[3] * 65535)));
    x === this.last_x && y === this.last_y || (this.last_x = x, this.last_y = y, this.push_absolute(0, !0), this.queue.length && this.cpu.devices.ps2.mouse_notify());
  }, this), this.bus.register("mouse-delta", function(data) {
    if (!this.host_pointer_locked)
      return;
    this.rel_dx += data[0], this.rel_dy += data[1];
    let dx = this.rel_dx | 0, dy = this.rel_dy | 0;
    !dx && !dy || (this.rel_dx -= dx, this.rel_dy -= dy, this.push_relative(dx, dy, 0, !0));
  }, this), this.bus.register("mouse-pointer-lock", function(locked) {
    this.host_pointer_locked = locked, this.rel_dx = 0, this.rel_dy = 0;
  }, this), this.bus.register("mouse-click", function(data) {
    this.buttons = (data[0] ? BUTTON_LEFT : 0) | (data[1] ? BUTTON_MIDDLE : 0) | (data[2] ? BUTTON_RIGHT : 0), this.host_pointer_locked ? this.push_relative(0, 0, 0, !1) : this.push_absolute(0, !1);
  }, this), this.bus.register("mouse-wheel", function(data) {
    this.host_pointer_locked ? this.push_relative(0, 0, -data[0] | 0, !1) : this.push_absolute(-data[0] | 0, !1);
  }, this);
  let nop = function() {
  };
  cpu.io.register_read(
    VMWARE_PORT,
    this,
    function() {
      return 255;
    },
    function() {
      return 65535;
    },
    this.port_read32
  ), cpu.io.register_write(VMWARE_PORT, this, nop, nop, nop);
}
VMwareMouse.prototype.push_absolute = function(wheel, move_only) {
  if (!(!this.enabled || !this.absolute || this.last_x < 0)) {
    if (move_only && this.tail_is_move && this.queue.length >= 4 && !(this.queue[this.queue.length - 4] & RELATIVE_PACKET)) {
      this.queue[this.queue.length - 3] = this.last_x, this.queue[this.queue.length - 2] = this.last_y;
      return;
    }
    this.push_packet(this.buttons, this.last_x, this.last_y, wheel, move_only);
  }
};
VMwareMouse.prototype.push_relative = function(dx, dy, wheel, move_only) {
  if (this.enabled) {
    if (move_only && this.tail_is_move && this.queue.length >= 4 && this.queue[this.queue.length - 4] & RELATIVE_PACKET) {
      this.queue[this.queue.length - 3] += dx, this.queue[this.queue.length - 2] += dy;
      return;
    }
    this.push_packet(this.buttons | RELATIVE_PACKET, dx, dy, wheel, move_only);
  }
};
VMwareMouse.prototype.push_packet = function(status, x, y, wheel, move_only) {
  if (this.queue.length + 4 > QUEUE_MAX) {
    this.enabled = !1, this.queue.length = 0, 1;
    return;
  }
  this.queue.push(status, x, y, wheel), this.tail_is_move = move_only;
};
VMwareMouse.prototype.port_read32 = function() {
  let reg32 = this.cpu.reg32;
  if (reg32[REG_EAX] !== VMWARE_MAGIC)
    return -1;
  switch (reg32[REG_ECX] & 65535) {
    case CMD_GETVERSION:
      return reg32[REG_EBX] = VMWARE_MAGIC, 6;
    case CMD_GETSELLENGTH:
      return this.clip_out_fresh ? (this.clip_out_fresh = !1, this.clip_out_cursor = 0, this.clip_out.length) : -1;
    case CMD_GETNEXTPIECE: {
      let c = this.clip_out, i = this.clip_out_cursor, v = c[i] | 0 | (c[i + 1] | 0) << 8 | (c[i + 2] | 0) << 16 | (c[i + 3] | 0) << 24;
      return this.clip_out_cursor = i + 4, v;
    }
    case CMD_SETSELLENGTH: {
      let n = Math.min(reg32[REG_EBX] >>> 0, CLIP_MAX);
      return this.clip_in = new Uint8Array(n), this.clip_in_cursor = 0, n === 0 && this.bus.send("vmware-clipboard-guest", this.clip_in), 0;
    }
    case CMD_SETNEXTPIECE: {
      let c = this.clip_in, v = reg32[REG_EBX] >>> 0, i = this.clip_in_cursor;
      return i < c.length && (c[i++] = v), i < c.length && (c[i++] = v >>> 8), i < c.length && (c[i++] = v >>> 16), i < c.length && (c[i++] = v >>> 24), this.clip_in_cursor = i, i >= c.length && (this.bus.send("vmware-clipboard-guest", c), this.clip_in = new Uint8Array(0), this.clip_in_cursor = 0), 0;
    }
    case CMD_GETTIME: {
      let now = Date.now();
      return reg32[REG_EBX] = now % 1e3 * 1e3, reg32[REG_ECX] = 1e6, reg32[REG_EDX] = -new Date(now).getTimezoneOffset(), now / 1e3 >>> 0;
    }
    case CMD_ABSPOINTER_STATUS:
      return this.enabled ? this.queue.length : -65536;
    case CMD_ABSPOINTER_DATA: {
      let n = Math.min(reg32[REG_EBX] >>> 0, 4, this.queue.length), v = [0, 0, 0, 0];
      for (let i = 0; i < n; i++)
        v[i] = this.queue.shift();
      return reg32[REG_EBX] = v[1], reg32[REG_ECX] = v[2], reg32[REG_EDX] = v[3], v[0];
    }
    case CMD_ABSPOINTER_COMMAND:
      switch (reg32[REG_EBX]) {
        case ABSPOINTER_ENABLE:
          this.enabled = !0, this.queue.length = 0, this.tail_is_move = !1, this.queue.push(READ_ID);
          break;
        case ABSPOINTER_DISABLE:
          this.enabled = !1, this.absolute = !1, this.queue.length = 0, this.bus.send("vmware-absolute-mouse", !1);
          break;
        case ABSPOINTER_ABSOLUTE:
          this.absolute = !0, this.bus.send("vmware-absolute-mouse", !0);
          break;
        case ABSPOINTER_RELATIVE:
          this.absolute = !1, this.bus.send("vmware-absolute-mouse", !1);
          break;
      }
      return 0;
  }
  return -1;
};
VMwareMouse.prototype.get_state = function() {
  return [this.enabled, this.absolute];
};
VMwareMouse.prototype.set_state = function(state) {
  this.enabled = state[0], this.absolute = state[1], this.bus.send("vmware-absolute-mouse", this.absolute);
};

// src/elf.js
var ELF_MAGIC = 1179403647, types = DataView.prototype, U8 = { size: 1, get: types.getUint8, set: types.setUint8 }, U16 = { size: 2, get: types.getUint16, set: types.setUint16 }, U32 = { size: 4, get: types.getUint32, set: types.setUint32 }, pad = function(size) {
  return {
    size,
    get: (offset) => -1
  };
}, Header = create_struct([
  { magic: U32 },
  { class: U8 },
  { data: U8 },
  { version0: U8 },
  { osabi: U8 },
  { abiversion: U8 },
  { pad0: pad(7) },
  { type: U16 },
  { machine: U16 },
  { version1: U32 },
  { entry: U32 },
  { phoff: U32 },
  { shoff: U32 },
  { flags: U32 },
  { ehsize: U16 },
  { phentsize: U16 },
  { phnum: U16 },
  { shentsize: U16 },
  { shnum: U16 },
  { shstrndx: U16 }
]);
console.assert(Header.reduce((a, entry) => a + entry.size, 0) === 52);
var ProgramHeader = create_struct([
  { type: U32 },
  { offset: U32 },
  { vaddr: U32 },
  { paddr: U32 },
  { filesz: U32 },
  { memsz: U32 },
  { flags: U32 },
  { align: U32 }
]);
console.assert(ProgramHeader.reduce((a, entry) => a + entry.size, 0) === 32);
var SectionHeader = create_struct([
  { name: U32 },
  { type: U32 },
  { flags: U32 },
  { addr: U32 },
  { offset: U32 },
  { size: U32 },
  { link: U32 },
  { info: U32 },
  { addralign: U32 },
  { entsize: U32 }
]);
console.assert(SectionHeader.reduce((a, entry) => a + entry.size, 0) === 40);
function create_struct(struct) {
  return struct.map(function(entry) {
    let keys = Object.keys(entry);
    console.assert(keys.length === 1);
    let name = keys[0], type = entry[name];
    return console.assert(type.size > 0), {
      name,
      type,
      size: type.size,
      get: type.get,
      set: type.set
    };
  });
}
function read_elf(buffer) {
  let view2 = new DataView(buffer), [header, offset] = read_struct(view2, Header);
  console.assert(offset === 52), console.assert(header.magic === ELF_MAGIC, "Bad magic"), console.assert(header.class === 1, "Unimplemented: 64 bit elf"), console.assert(header.data === 1, "Unimplemented: big endian"), console.assert(header.version0 === 1, "Bad version0"), console.assert(header.type === 2, "Unimplemented type"), console.assert(header.version1 === 1, "Bad version1"), console.assert(header.ehsize === 52, "Bad header size"), console.assert(header.phentsize === 32, "Bad program header size"), console.assert(header.shentsize === 40, "Bad section header size");
  let [program_headers, ph_offset] = read_structs(
    view_slice(view2, header.phoff, header.phentsize * header.phnum),
    ProgramHeader,
    header.phnum
  ), [sections_headers, sh_offset] = read_structs(
    view_slice(view2, header.shoff, header.shentsize * header.shnum),
    SectionHeader,
    header.shnum
  );
  return {
    header,
    program_headers,
    sections_headers
  };
}
function read_struct(view2, Struct) {
  let result = {}, offset = 0, LITTLE_ENDIAN = !0;
  for (let entry of Struct) {
    let value = entry.get.call(view2, offset, LITTLE_ENDIAN);
    console.assert(result[entry.name] === void 0), result[entry.name] = value, offset += entry.size;
  }
  return [result, offset];
}
function read_structs(view2, Struct, count) {
  let result = [], offset = 0;
  for (var i = 0; i < count; i++) {
    let [s, size] = read_struct(view_slice(view2, offset), Struct);
    result.push(s), offset += size;
  }
  return [result, offset];
}
function view_slice(view2, offset, length) {
  return new DataView(view2.buffer, view2.byteOffset + offset, length);
}

// src/rtc.js
var CMOS_RTC_SECONDS = 0, CMOS_RTC_SECONDS_ALARM = 1, CMOS_RTC_MINUTES = 2, CMOS_RTC_MINUTES_ALARM = 3, CMOS_RTC_HOURS = 4, CMOS_RTC_HOURS_ALARM = 5, CMOS_RTC_DAY_WEEK = 6, CMOS_RTC_DAY_MONTH = 7, CMOS_RTC_MONTH = 8, CMOS_RTC_YEAR = 9, CMOS_STATUS_A = 10, CMOS_STATUS_B = 11, CMOS_STATUS_C = 12, CMOS_STATUS_D = 13, CMOS_DIAG_STATUS = 14;
var CMOS_FLOPPY_DRIVE_TYPE = 16, CMOS_DISK_DATA = 18, CMOS_EQUIPMENT_INFO = 20, CMOS_MEM_BASE_LOW = 21, CMOS_MEM_BASE_HIGH = 22, CMOS_MEM_OLD_EXT_LOW = 23, CMOS_MEM_OLD_EXT_HIGH = 24, CMOS_DISK_DRIVE1_TYPE = 25, CMOS_DISK_DRIVE2_TYPE = 26, CMOS_DISK_DRIVE1_CYL = 27, CMOS_DISK_DRIVE2_CYL = 36, CMOS_MEM_EXTMEM_LOW = 48, CMOS_MEM_EXTMEM_HIGH = 49, CMOS_CENTURY = 50, CMOS_MEM_EXTMEM2_LOW = 52, CMOS_MEM_EXTMEM2_HIGH = 53, CMOS_CENTURY2 = 55, CMOS_BIOS_BOOTFLAG1 = 56, CMOS_BIOS_DISKTRANSFLAG = 57, CMOS_BIOS_BOOTFLAG2 = 61, CMOS_MEM_HIGHMEM_LOW = 91, CMOS_MEM_HIGHMEM_MID = 92, CMOS_MEM_HIGHMEM_HIGH = 93, CMOS_BIOS_SMP_COUNT = 95, BOOT_ORDER_CD_FIRST = 291, BOOT_ORDER_HD_FIRST = 786, BOOT_ORDER_FD_FIRST = 801;
function RTC(cpu) {
  this.cpu = cpu, this.cmos_index = 0, this.cmos_data = new Uint8Array(128), this.wall_clock_offset = Date.now() - v86.microtick(), this.rtc_time = this.now(), this.last_update = this.rtc_time, this.next_interrupt = 0, this.next_interrupt_alarm = 0, this.periodic_interrupt = !1, this.periodic_interrupt_time = 1e3 / 1024, this.cmos_a = 38, this.cmos_b = 2, this.cmos_c = 0, this.cmos_diag_status = 0, this.nmi_disabled = 0, this.update_interrupt = !1, this.update_interrupt_time = 0, cpu.io.register_write(112, this, function(out_byte) {
    this.cmos_index = out_byte & 127, this.nmi_disabled = out_byte >> 7;
  }), cpu.io.register_write(113, this, this.cmos_port_write), cpu.io.register_read(113, this, this.cmos_port_read);
}
RTC.prototype.now = function() {
  return this.wall_clock_offset + v86.microtick();
};
RTC.prototype.get_state = function() {
  var state = [];
  return state[0] = this.cmos_index, state[1] = this.cmos_data, state[2] = this.rtc_time, state[3] = this.last_update, state[4] = this.next_interrupt, state[5] = this.next_interrupt_alarm, state[6] = this.periodic_interrupt, state[7] = this.periodic_interrupt_time, state[8] = this.cmos_a, state[9] = this.cmos_b, state[10] = this.cmos_c, state[11] = this.nmi_disabled, state[12] = this.update_interrupt, state[13] = this.update_interrupt_time, state[14] = this.cmos_diag_status, state;
};
RTC.prototype.set_state = function(state) {
  this.cmos_index = state[0], this.cmos_data = state[1], this.rtc_time = state[2], this.last_update = state[3], this.next_interrupt = state[4], this.next_interrupt_alarm = state[5], this.periodic_interrupt = state[6], this.periodic_interrupt_time = state[7], this.cmos_a = state[8], this.cmos_b = state[9], this.cmos_c = state[10], this.nmi_disabled = state[11], this.update_interrupt = state[12] || !1, this.update_interrupt_time = state[13] || 0, this.cmos_diag_status = state[14] || 0;
};
RTC.prototype.timer = function(time, legacy_mode) {
  time = this.now(), this.rtc_time += time - this.last_update, this.last_update = time, this.periodic_interrupt && this.next_interrupt < time ? (this.cpu.device_raise_irq(8), this.cmos_c |= 192, this.next_interrupt += this.periodic_interrupt_time * Math.ceil((time - this.next_interrupt) / this.periodic_interrupt_time)) : this.next_interrupt_alarm && this.next_interrupt_alarm < time ? (this.cpu.device_raise_irq(8), this.cmos_c |= 160, this.next_interrupt_alarm = 0) : this.update_interrupt && this.update_interrupt_time < time && (this.cpu.device_raise_irq(8), this.cmos_c |= 144, this.update_interrupt_time = time + 1e3);
  let t = 100;
  return this.periodic_interrupt && this.next_interrupt && (t = Math.min(t, Math.max(0, this.next_interrupt - time))), this.next_interrupt_alarm && (t = Math.min(t, Math.max(0, this.next_interrupt_alarm - time))), this.update_interrupt && (t = Math.min(t, Math.max(0, this.update_interrupt_time - time))), t;
};
RTC.prototype.bcd_pack = function(n) {
  for (var i = 0, result = 0, digit; n; )
    digit = n % 10, result |= digit << 4 * i, i++, n = (n - digit) / 10;
  return result;
};
RTC.prototype.bcd_unpack = function(n) {
  let low = n & 15, high = n >> 4 & 15;
  return n < 256, low < 10, high < 10, low + 10 * high;
};
RTC.prototype.encode_time = function(t) {
  return this.cmos_b & 4 ? t : this.bcd_pack(t);
};
RTC.prototype.decode_time = function(t) {
  return this.cmos_b & 4 ? t : this.bcd_unpack(t);
};
RTC.prototype.cmos_port_read = function() {
  var index = this.cmos_index;
  switch (index) {
    case CMOS_RTC_SECONDS:
      return "" + h(this.encode_time(new Date(this.rtc_time).getUTCSeconds())), 65536, this.encode_time(new Date(this.rtc_time).getUTCSeconds());
    case CMOS_RTC_MINUTES:
      return "" + h(this.encode_time(new Date(this.rtc_time).getUTCMinutes())), 65536, this.encode_time(new Date(this.rtc_time).getUTCMinutes());
    case CMOS_RTC_HOURS:
      return "" + h(this.encode_time(new Date(this.rtc_time).getUTCHours())), 65536, this.encode_time(new Date(this.rtc_time).getUTCHours());
    case CMOS_RTC_DAY_WEEK:
      return "" + h(this.encode_time(new Date(this.rtc_time).getUTCDay() + 1)), 65536, this.encode_time(new Date(this.rtc_time).getUTCDay() + 1);
    case CMOS_RTC_DAY_MONTH:
      return "" + h(this.encode_time(new Date(this.rtc_time).getUTCDate())), 65536, this.encode_time(new Date(this.rtc_time).getUTCDate());
    case CMOS_RTC_MONTH:
      return "" + h(this.encode_time(new Date(this.rtc_time).getUTCMonth() + 1)), 65536, this.encode_time(new Date(this.rtc_time).getUTCMonth() + 1);
    case CMOS_RTC_YEAR:
      return "" + h(this.encode_time(new Date(this.rtc_time).getUTCFullYear() % 100)), 65536, this.encode_time(new Date(this.rtc_time).getUTCFullYear() % 100);
    case CMOS_STATUS_A:
      return v86.microtick() % 1e3 >= 999 ? this.cmos_a | 128 : this.cmos_a;
    case CMOS_STATUS_B:
      return this.cmos_b;
    case CMOS_STATUS_C:
      this.cpu.device_lower_irq(8), 65536;
      var c = this.cmos_c;
      return this.cmos_c &= -241, c;
    case CMOS_STATUS_D:
      return 128;
    // CMOS battery charged
    case CMOS_DIAG_STATUS:
      return 65536, this.cmos_diag_status;
    case CMOS_CENTURY:
    case CMOS_CENTURY2:
      return "" + h(this.encode_time(new Date(this.rtc_time).getUTCFullYear() / 100 | 0)), 65536, this.encode_time(new Date(this.rtc_time).getUTCFullYear() / 100 | 0);
    default:
      return "" + h(index), 65536, this.cmos_data[this.cmos_index];
  }
};
RTC.prototype.cmos_port_write = function(data_byte) {
  switch (this.cmos_index) {
    case 10:
      this.cmos_a = data_byte & 127, this.periodic_interrupt_time = 1e3 / (32768 >> (this.cmos_a & 15) - 1), "" + h(this.cmos_a, 2) + this.periodic_interrupt_time, 65536;
      break;
    case 11:
      if (this.cmos_b = data_byte, this.cmos_b & 128 && (this.cmos_b &= 239), this.cmos_b & 64 && (this.next_interrupt = this.now()), this.cmos_b & 32) {
        let now = new Date(this.now()), seconds = this.decode_time(this.cmos_data[CMOS_RTC_SECONDS_ALARM]), minutes = this.decode_time(this.cmos_data[CMOS_RTC_MINUTES_ALARM]), hours = this.decode_time(this.cmos_data[CMOS_RTC_HOURS_ALARM]), alarm_date = new Date(Date.UTC(
          now.getUTCFullYear(),
          now.getUTCMonth(),
          now.getUTCDate(),
          hours,
          minutes,
          seconds
        )), ms_from_now = alarm_date - now;
        "" + alarm_date + hours + minutes + seconds + ms_from_now, 65536, this.next_interrupt_alarm = +alarm_date;
      }
      this.cmos_b & 16 && (65536, this.update_interrupt_time = this.now()), "" + h(this.cmos_b, 2), 65536;
      break;
    case CMOS_DIAG_STATUS:
      this.cmos_diag_status = data_byte;
      break;
    case CMOS_RTC_SECONDS_ALARM:
    case CMOS_RTC_MINUTES_ALARM:
    case CMOS_RTC_HOURS_ALARM:
      this.cmos_write(this.cmos_index, data_byte);
      break;
    default:
      "" + h(this.cmos_index) + h(data_byte), 65536;
  }
  this.update_interrupt = (this.cmos_b & 16) === 16 && (this.cmos_a & 15) > 0, this.periodic_interrupt = (this.cmos_b & 64) === 64 && (this.cmos_a & 15) > 0;
};
RTC.prototype.cmos_read = function(index) {
  return index < 128, this.cmos_data[index];
};
RTC.prototype.cmos_write = function(index, value) {
  "" + h(index) + h(value), 65536, index < 128, this.cmos_data[index] = value;
};

// src/floppy.js
var FDC_IRQ_CHANNEL = 6, FDC_DMA_CHANNEL = 2, CMOS_FDD_TYPE_NO_DRIVE = 0, CMOS_FDD_TYPE_360 = 1, CMOS_FDD_TYPE_1200 = 2, CMOS_FDD_TYPE_720 = 3, CMOS_FDD_TYPE_1440 = 4, CMOS_FDD_TYPE_2880 = 5, CMOS_FDD_TYPE_MEDIUM = {
  [CMOS_FDD_TYPE_NO_DRIVE]: 0,
  // no disk
  [CMOS_FDD_TYPE_360]: 525,
  // 5"1/4 disk
  [CMOS_FDD_TYPE_1200]: 525,
  // 5"1/4 disk
  [CMOS_FDD_TYPE_720]: 350,
  // 3"1/2 disk
  [CMOS_FDD_TYPE_1440]: 350,
  // 3"1/2 disk
  [CMOS_FDD_TYPE_2880]: 350
  // 3"1/2 disk
}, REG_SRA = 0, REG_SRB = 1, REG_DOR = 2, REG_TDR = 3, REG_MSR = 4, REG_DSR = 4, REG_FIFO = 5, REG_DIR = 7, REG_CCR = 7;
var SRA_INTPEND = 128, SRB_MTR0 = 1, SRB_MTR1 = 2, SRB_DR0 = 32, SRB_RESET = 192, DOR_SEL_LO = 1, DOR_SEL_HI = 2, DOR_NRESET = 4, DOR_DMAEN = 8, DOR_MOTEN0 = 16, DOR_MOTEN1 = 32;
var DOR_SELMASK = 1, TDR_BOOTSEL = 4;
var MSR_CMDBUSY = 16, MSR_NDMA = 32, MSR_DIO = 64, MSR_RQM = 128, DSR_DRATEMASK = 3, DSR_PWRDOWN = 64, DSR_SWRESET = 128, DIR_DOOR = 128, SR0_DS0 = 1, SR0_DS1 = 2, SR0_HEAD = 4;
var SR0_SEEK = 32, SR0_ABNTERM = 64, SR0_INVCMD = 128, SR0_RDYCHG = SR0_ABNTERM | SR0_INVCMD, SR1_MA = 1, SR1_NW = 2, SR1_EC = 128;
var CMD_READ_TRACK = 2, CMD_SPECIFY = 3, CMD_SENSE_DRIVE_STATUS = 4, CMD_WRITE = 5, CMD_READ = 6, CMD_RECALIBRATE = 7, CMD_SENSE_INTERRUPT_STATUS = 8, CMD_WRITE_DELETED_DATA = 9, CMD_READ_ID = 10, CMD_READ_DELETED_DATA = 12, CMD_FORMAT_TRACK = 13, CMD_DUMP_REGS = 14, CMD_SEEK = 15, CMD_VERSION = 16, CMD_SCAN_EQUAL = 17, CMD_PERPENDICULAR_MODE = 18, CMD_CONFIGURE = 19, CMD_LOCK = 20, CMD_VERIFY = 22, CMD_POWERDOWN_MODE = 23, CMD_PART_ID = 24, CMD_SCAN_LOW_OR_EQUAL = 25, CMD_SCAN_HIGH_OR_EQUAL = 29, CMD_SAVE = 46, CMD_OPTION = 51, CMD_RESTORE = 78, CMD_DRIVE_SPECIFICATION = 142, CMD_RELATIVE_SEEK_OUT = 143, CMD_FORMAT_AND_WRITE = 205, CMD_RELATIVE_SEEK_IN = 207, CMD_FLAG_MULTI_TRACK = 1, CMD_PHASE_COMMAND = 1, CMD_PHASE_EXECUTION = 2, CMD_PHASE_RESULT = 3;
var CONFIG_EFIFO = 32, CONFIG_EIS = 64, RESET_SENSE_INT_MAX = 4, SECTOR_SIZE = 512, SECTOR_SIZE_CODE = 2;
function FloppyController(cpu, fda_image, fdb_image, fdc_config) {
  this.io = cpu.io, this.cpu = cpu, this.dma = cpu.devices.dma, this.cmd_table = this.build_cmd_lookup_table(), this.sra = 0, this.srb = SRB_RESET, this.dor = DOR_NRESET | DOR_DMAEN, this.tdr = 0, this.msr = MSR_RQM, this.dsr = 0, this.cmd_phase = CMD_PHASE_COMMAND, this.cmd_code = 0, this.cmd_flags = 0, this.cmd_buffer = new Uint8Array(17), this.cmd_cursor = 0, this.cmd_remaining = 0, this.response_data = new Uint8Array(15), this.response_cursor = 0, this.response_length = 0, this.status0 = 0, this.status1 = 0, this.curr_drive_no = 0, this.reset_sense_int_count = 0, this.locked = !1, this.step_rate_interval = 0, this.head_load_time = 0, this.fdc_config = CONFIG_EIS | CONFIG_EFIFO, this.precomp_trk = 0, this.eot = 0, this.drives = [
    new FloppyDrive("fda", fdc_config?.fda, fda_image, CMOS_FDD_TYPE_1440),
    new FloppyDrive("fdb", fdc_config?.fdb, fdb_image, CMOS_FDD_TYPE_1440)
  ], Object.seal(this), this.cpu.devices.rtc.cmos_write(CMOS_FLOPPY_DRIVE_TYPE, this.drives[0].drive_type << 4 | this.drives[1].drive_type);
  let fdc_io_base = 1008;
  this.io.register_read(fdc_io_base | REG_SRA, this, this.read_reg_sra), this.io.register_read(fdc_io_base | REG_SRB, this, this.read_reg_srb), this.io.register_read(fdc_io_base | REG_DOR, this, this.read_reg_dor), this.io.register_read(fdc_io_base | REG_TDR, this, this.read_reg_tdr), this.io.register_read(fdc_io_base | REG_MSR, this, this.read_reg_msr), this.io.register_read(fdc_io_base | REG_FIFO, this, this.read_reg_fifo), this.io.register_read(fdc_io_base | REG_DIR, this, this.read_reg_dir), this.io.register_write(fdc_io_base | REG_DOR, this, this.write_reg_dor), this.io.register_write(fdc_io_base | REG_TDR, this, this.write_reg_tdr), this.io.register_write(fdc_io_base | REG_DSR, this, this.write_reg_dsr), this.io.register_write(fdc_io_base | REG_FIFO, this, this.write_reg_fifo), this.io.register_write_copying(fdc_io_base | REG_FIFO, (need) => this.dma.channel_guest_memory(need, FDC_DMA_CHANNEL)), this.io.register_write(fdc_io_base | REG_CCR, this, this.write_reg_ccr), 8192;
}
FloppyController.prototype.build_cmd_lookup_table = function() {
  let CMD_DESCRIPTOR = [
    { code: CMD_READ, mask: 31, argc: 8, name: "READ", handler: this.exec_read },
    { code: CMD_WRITE, mask: 63, argc: 8, name: "WRITE", handler: this.exec_write },
    { code: CMD_SEEK, mask: 255, argc: 2, name: "SEEK", handler: this.exec_seek },
    { code: CMD_SENSE_INTERRUPT_STATUS, mask: 255, argc: 0, name: "SENSE INTERRUPT STATUS", handler: this.exec_sense_interrupt_status },
    { code: CMD_RECALIBRATE, mask: 255, argc: 1, name: "RECALIBRATE", handler: this.exec_recalibrate },
    { code: CMD_FORMAT_TRACK, mask: 191, argc: 5, name: "FORMAT TRACK", handler: this.exec_format_track },
    { code: CMD_READ_TRACK, mask: 191, argc: 8, name: "READ TRACK", handler: this.exec_unimplemented },
    { code: CMD_RESTORE, mask: 255, argc: 17, name: "RESTORE", handler: this.exec_unimplemented },
    { code: CMD_SAVE, mask: 255, argc: 0, name: "SAVE", handler: this.exec_unimplemented },
    { code: CMD_READ_DELETED_DATA, mask: 31, argc: 8, name: "READ DELETED DATA", handler: this.exec_unimplemented },
    { code: CMD_SCAN_EQUAL, mask: 31, argc: 8, name: "SCAN EQUAL", handler: this.exec_unimplemented },
    { code: CMD_VERIFY, mask: 31, argc: 8, name: "VERIFY", handler: this.exec_unimplemented },
    { code: CMD_SCAN_LOW_OR_EQUAL, mask: 31, argc: 8, name: "SCAN LOW OR EQUAL", handler: this.exec_unimplemented },
    { code: CMD_SCAN_HIGH_OR_EQUAL, mask: 31, argc: 8, name: "SCAN HIGH OR EQUAL", handler: this.exec_unimplemented },
    { code: CMD_WRITE_DELETED_DATA, mask: 63, argc: 8, name: "WRITE DELETED DATA", handler: this.exec_unimplemented },
    { code: CMD_READ_ID, mask: 191, argc: 1, name: "READ ID", handler: this.exec_read_id },
    { code: CMD_SPECIFY, mask: 255, argc: 2, name: "SPECIFY", handler: this.exec_specify },
    { code: CMD_SENSE_DRIVE_STATUS, mask: 255, argc: 1, name: "SENSE DRIVE STATUS", handler: this.exec_sense_drive_status },
    { code: CMD_PERPENDICULAR_MODE, mask: 255, argc: 1, name: "PERPENDICULAR MODE", handler: this.exec_perpendicular_mode },
    { code: CMD_CONFIGURE, mask: 255, argc: 3, name: "CONFIGURE", handler: this.exec_configure },
    { code: CMD_POWERDOWN_MODE, mask: 255, argc: 2, name: "POWERDOWN MODE", handler: this.exec_unimplemented },
    { code: CMD_OPTION, mask: 255, argc: 1, name: "OPTION", handler: this.exec_unimplemented },
    { code: CMD_DRIVE_SPECIFICATION, mask: 255, argc: 5, name: "DRIVE SPECIFICATION", handler: this.exec_unimplemented },
    { code: CMD_RELATIVE_SEEK_OUT, mask: 255, argc: 2, name: "RELATIVE SEEK OUT", handler: this.exec_unimplemented },
    { code: CMD_FORMAT_AND_WRITE, mask: 255, argc: 10, name: "FORMAT AND WRITE", handler: this.exec_unimplemented },
    { code: CMD_RELATIVE_SEEK_IN, mask: 255, argc: 2, name: "RELATIVE SEEK IN", handler: this.exec_unimplemented },
    { code: CMD_LOCK, mask: 127, argc: 0, name: "LOCK", handler: this.exec_lock },
    { code: CMD_DUMP_REGS, mask: 255, argc: 0, name: "DUMP REGISTERS", handler: this.exec_dump_regs },
    { code: CMD_VERSION, mask: 255, argc: 0, name: "VERSION", handler: this.exec_version },
    { code: CMD_PART_ID, mask: 255, argc: 0, name: "PART ID", handler: this.exec_part_id },
    { code: 0, mask: 0, argc: 0, name: "UNKNOWN COMMAND", handler: this.exec_unimplemented }
    // default handler
  ], cmd_table = new Array(256);
  for (let i = CMD_DESCRIPTOR.length - 1; i >= 0; i--) {
    let cmd_desc = CMD_DESCRIPTOR[i];
    if (cmd_desc.mask === 255)
      cmd_table[cmd_desc.code] = cmd_desc;
    else
      for (let j = 0; j < 256; j++)
        (j & cmd_desc.mask) === cmd_desc.code && (cmd_table[j] = cmd_desc);
  }
  return cmd_table;
};
FloppyController.prototype.raise_irq = function(reason) {
  this.sra & SRA_INTPEND || (this.cpu.device_raise_irq(FDC_IRQ_CHANNEL), this.sra |= SRA_INTPEND, "" + reason, 8192, void 0), this.reset_sense_int_count = 0;
};
FloppyController.prototype.lower_irq = function(reason) {
  this.status0 = 0, this.sra & SRA_INTPEND && (this.cpu.device_lower_irq(FDC_IRQ_CHANNEL), this.sra &= ~SRA_INTPEND, "" + reason, 8192, void 0);
};
FloppyController.prototype.set_curr_drive_no = function(curr_drive_no) {
  return this.curr_drive_no = curr_drive_no & 1, this.drives[this.curr_drive_no];
};
FloppyController.prototype.enter_command_phase = function() {
  this.cmd_phase = CMD_PHASE_COMMAND, this.cmd_cursor = 0, this.cmd_remaining = 0, this.msr &= ~(MSR_CMDBUSY | MSR_DIO), this.msr |= MSR_RQM;
};
FloppyController.prototype.enter_result_phase = function(fifo_len) {
  this.cmd_phase = CMD_PHASE_RESULT, this.response_cursor = 0, this.response_length = fifo_len, this.msr |= MSR_CMDBUSY | MSR_RQM | MSR_DIO;
};
FloppyController.prototype.reset_fdc = function() {
  8192, this.lower_irq("controller reset"), this.sra = 0, this.srb = SRB_RESET, this.dor = DOR_NRESET | DOR_DMAEN, this.msr = MSR_RQM, this.curr_drive_no = 0, this.status0 |= SR0_RDYCHG, this.response_cursor = 0, this.response_length = 0, this.drives[0].seek(0, 0, 1), this.drives[1].seek(0, 0, 1), this.enter_command_phase(), this.raise_irq("controller reset"), this.reset_sense_int_count = RESET_SENSE_INT_MAX;
};
FloppyController.prototype.read_reg_sra = function() {
  return "" + h(this.sra), 8192, this.sra;
};
FloppyController.prototype.read_reg_srb = function() {
  return "" + h(this.srb), 8192, this.srb;
};
FloppyController.prototype.read_reg_dor = function() {
  let dor_byte = this.dor & ~(DOR_SEL_LO | DOR_SEL_HI) | this.curr_drive_no;
  return "" + h(dor_byte), 8192, dor_byte;
};
FloppyController.prototype.read_reg_tdr = function() {
  return "" + h(this.tdr), 8192, this.tdr;
};
FloppyController.prototype.read_reg_msr = function() {
  return "" + h(this.msr), 8192, this.dsr &= ~DSR_PWRDOWN, this.dor |= DOR_NRESET, this.msr;
};
FloppyController.prototype.read_reg_fifo = function() {
  if (this.dsr &= ~DSR_PWRDOWN, !(this.msr & MSR_RQM) || !(this.msr & MSR_DIO))
    return 8192, 0;
  if (this.cmd_phase !== CMD_PHASE_RESULT)
    return "" + this.cmd_phase, 8192, 0;
  if (this.response_cursor < this.response_length) {
    let fifo_byte = this.response_data[this.response_cursor++];
    return this.response_cursor === this.response_length && (this.msr &= ~MSR_RQM, this.enter_command_phase(), this.lower_irq("")), fifo_byte;
  } else
    return 8192, 0;
};
FloppyController.prototype.read_reg_dir = function() {
  let dir_byte = this.drives[this.curr_drive_no].media_changed ? DIR_DOOR : 0;
  return "" + h(dir_byte), 8192, dir_byte;
};
FloppyController.prototype.write_reg_dor = function(dor_byte) {
  this.srb = this.srb & ~(SRB_MTR0 | SRB_MTR1 | SRB_DR0) | (dor_byte & DOR_MOTEN0 ? SRB_MTR0 : 0) | (dor_byte & DOR_MOTEN1 ? SRB_MTR1 : 0) | (dor_byte & DOR_SEL_LO ? SRB_DR0 : 0), this.dor & DOR_NRESET ? dor_byte & DOR_NRESET || (8192, void 0) : dor_byte & DOR_NRESET && (this.reset_fdc(), this.dsr &= ~DSR_PWRDOWN, 8192, void 0);
  let new_drive_no = dor_byte & (DOR_SEL_LO | DOR_SEL_HI);
  "" + h(dor_byte) + h(dor_byte >> 4) + !!(dor_byte & DOR_DMAEN) + !(dor_byte & DOR_NRESET) + new_drive_no, 8192, new_drive_no > 1 && ("" + new_drive_no, 8192, void 0), this.curr_drive_no = new_drive_no & DOR_SEL_LO, this.dor = dor_byte;
};
FloppyController.prototype.write_reg_tdr = function(tdr_byte) {
  if (!(this.dor & DOR_NRESET)) {
    "" + h(tdr_byte), 8192;
    return;
  }
  "" + h(tdr_byte), 8192, this.tdr = tdr_byte & TDR_BOOTSEL;
};
FloppyController.prototype.write_reg_dsr = function(dsr_byte) {
  if (!(this.dor & DOR_NRESET)) {
    "" + h(dsr_byte), 8192;
    return;
  }
  "" + h(dsr_byte), 8192, dsr_byte & DSR_SWRESET && (this.dor &= ~DOR_NRESET, this.reset_fdc(), this.dor |= DOR_NRESET), dsr_byte & DSR_PWRDOWN && this.reset_fdc(), this.dsr = dsr_byte;
};
FloppyController.prototype.write_reg_fifo = function(fifo_byte) {
  if (this.dsr &= ~DSR_PWRDOWN, this.dor & DOR_NRESET) {
    if (!(this.msr & MSR_RQM) || this.msr & MSR_DIO) {
      "" + h(fifo_byte), 8192;
      return;
    } else if (this.cmd_phase !== CMD_PHASE_COMMAND) {
      "" + h(fifo_byte) + this.cmd_phase, 8192;
      return;
    }
  } else {
    "" + h(fifo_byte), 8192;
    return;
  }
  if (this.cmd_remaining === 0) {
    let cmd_desc = this.cmd_table[fifo_byte];
    this.cmd_code = fifo_byte, this.cmd_remaining = cmd_desc.argc, this.cmd_cursor = 0, this.cmd_flags = 0, (cmd_desc.code === CMD_READ || cmd_desc.code === CMD_WRITE) && this.cmd_code & 128 && (this.cmd_flags |= CMD_FLAG_MULTI_TRACK), this.cmd_remaining && (this.msr |= MSR_RQM), this.msr |= MSR_CMDBUSY;
  } else
    this.cmd_buffer[this.cmd_cursor++] = fifo_byte, this.cmd_remaining--;
  if (this.cmd_remaining === 0) {
    this.cmd_phase = CMD_PHASE_EXECUTION;
    let cmd_desc = this.cmd_table[this.cmd_code], args = this.cmd_buffer.slice(0, this.cmd_cursor);
    cmd_desc.handler.call(this, args);
  }
};
FloppyController.prototype.write_reg_ccr = function(ccr_byte) {
  if (!(this.dor & DOR_NRESET)) {
    "" + h(ccr_byte), 8192;
    return;
  }
  "" + h(ccr_byte), 8192, this.dsr = this.dsr & ~DSR_DRATEMASK | ccr_byte & DSR_DRATEMASK;
};
FloppyController.prototype.exec_unimplemented = function(args) {
  "" + h(this.cmd_code), this.status0 = SR0_INVCMD, this.response_data[0] = this.status0, this.enter_result_phase(1);
};
FloppyController.prototype.exec_read = function(args) {
  this.start_read_write(args, !1);
};
FloppyController.prototype.exec_write = function(args) {
  this.start_read_write(args, !0);
};
FloppyController.prototype.exec_seek = function(args) {
  let curr_drive = this.set_curr_drive_no(args[0] & DOR_SELMASK), track = args[1];
  this.enter_command_phase(), curr_drive.seek(curr_drive.curr_head, track, curr_drive.curr_sect), this.status0 |= SR0_SEEK, this.raise_irq("SEEK command");
};
FloppyController.prototype.exec_sense_interrupt_status = function(args) {
  let curr_drive = this.drives[this.curr_drive_no], status0;
  if (this.reset_sense_int_count > 0) {
    let drv_nr = RESET_SENSE_INT_MAX - this.reset_sense_int_count--;
    status0 = SR0_RDYCHG | drv_nr;
  } else if (this.sra & SRA_INTPEND)
    status0 = this.status0 & ~(SR0_HEAD | SR0_DS1 | SR0_DS0) | this.curr_drive_no;
  else {
    8192, this.response_data[0] = SR0_INVCMD, this.enter_result_phase(1);
    return;
  }
  this.response_data[0] = status0, this.response_data[1] = curr_drive.curr_track, this.enter_result_phase(2), this.lower_irq("SENSE INTERRUPT command"), this.status0 = SR0_RDYCHG;
};
FloppyController.prototype.exec_recalibrate = function(args) {
  this.set_curr_drive_no(args[0] & DOR_SELMASK).seek(0, 0, 1), this.enter_command_phase(), this.status0 |= SR0_SEEK, this.raise_irq("RECALIBRATE command");
};
FloppyController.prototype.exec_format_track = function(args) {
  let curr_drive = this.set_curr_drive_no(args[0] & DOR_SELMASK), status0 = 0, status1 = 0;
  curr_drive.read_only && (status0 = SR0_ABNTERM | SR0_SEEK, status1 = SR1_NW), this.end_read_write(status0, status1, 0);
};
FloppyController.prototype.exec_read_id = function(args) {
  let head_sel = args[0], curr_drive = this.drives[this.curr_drive_no];
  curr_drive.curr_head = head_sel >> 2 & 1, curr_drive.max_sect !== 0 && (curr_drive.curr_sect = curr_drive.curr_sect % curr_drive.max_sect + 1), this.msr &= ~MSR_RQM, setTimeout(() => {
    this.cmd_phase === CMD_PHASE_EXECUTION && (this.cmd_code & 191) === CMD_READ_ID && this.end_read_write(0, 0, 0);
  }, 10);
};
FloppyController.prototype.exec_specify = function(args) {
  let hut_srt = args[0], nd_hlt = args[1];
  this.step_rate_interval = hut_srt >> 4, this.head_load_time = nd_hlt >> 1, nd_hlt & 1 ? this.dor &= ~DOR_DMAEN : this.dor |= DOR_DMAEN, this.enter_command_phase();
};
FloppyController.prototype.exec_sense_drive_status = function(args) {
  let drv_sel = args[0], curr_drive = this.set_curr_drive_no(drv_sel & DOR_SELMASK);
  curr_drive.curr_head = drv_sel >> 2 & 1, this.response_data[0] = (curr_drive.read_only ? 64 : 0) | // response byte is Status Register 3
  (curr_drive.curr_track === 0 ? 16 : 0) | curr_drive.curr_head << 2 | this.curr_drive_no | 40, this.enter_result_phase(1);
};
FloppyController.prototype.exec_perpendicular_mode = function(args) {
  let perp_mode = args[0];
  if (perp_mode & 128) {
    let curr_drive = this.drives[this.curr_drive_no];
    curr_drive.perpendicular = perp_mode & 7;
  }
  this.enter_command_phase();
};
FloppyController.prototype.exec_configure = function(args) {
  this.fdc_config = args[1], this.precomp_trk = args[2], this.enter_command_phase();
};
FloppyController.prototype.exec_lock = function(args) {
  this.cmd_code & 128 ? (this.locked = !0, this.response_data[0] = 16) : (this.locked = !1, this.response_data[0] = 0), this.enter_result_phase(1);
};
FloppyController.prototype.exec_dump_regs = function(args) {
  let curr_drive = this.drives[this.curr_drive_no];
  this.response_data[0] = this.drives[0].curr_track, this.response_data[1] = this.drives[1].curr_track, this.response_data[2] = 0, this.response_data[3] = 0, this.response_data[4] = this.step_rate_interval, this.response_data[5] = this.head_load_time << 1 | (this.dor & DOR_DMAEN ? 1 : 0), this.response_data[6] = curr_drive.max_sect, this.response_data[7] = (this.locked ? 128 : 0) | curr_drive.perpendicular << 2, this.response_data[8] = this.fdc_config, this.response_data[9] = this.precomp_trk, this.enter_result_phase(10);
};
FloppyController.prototype.exec_version = function(args) {
  this.response_data[0] = 144, this.enter_result_phase(1);
};
FloppyController.prototype.exec_part_id = function(args) {
  this.response_data[0] = 65, this.enter_result_phase(1);
};
FloppyController.prototype.start_read_write = function(args, do_write) {
  let curr_drive = this.set_curr_drive_no(args[0] & DOR_SELMASK), track = args[1], head = args[2], sect = args[3], ssc = args[4], eot = args[5], dtl = args[7] < 128 ? args[7] : 128;
  switch (curr_drive.seek(head, track, sect)) {
    case 2:
      this.end_read_write(SR0_ABNTERM, 0, 0), this.response_data[3] = track, this.response_data[4] = head, this.response_data[5] = sect;
      return;
    case 3:
      this.end_read_write(SR0_ABNTERM, SR1_EC, 0), this.response_data[3] = track, this.response_data[4] = head, this.response_data[5] = sect;
      return;
    case 1:
      this.status0 |= SR0_SEEK;
      break;
  }
  let sect_size = 128 << (ssc > 7 ? 7 : ssc), data_offset = curr_drive.chs2lba(track, head, sect) * sect_size, data_length;
  if (sect_size === 128)
    do_write && dtl < 128 && ("" + dtl, void 0), data_length = dtl;
  else if (this.cmd_flags & CMD_FLAG_MULTI_TRACK ? data_length = (2 * eot - sect + 1) * sect_size : data_length = (eot - sect + 1) * sect_size, data_length <= 0) {
    "" + data_length + sect + eot, 8192, this.end_read_write(SR0_ABNTERM, SR1_MA, 0), this.response_data[3] = track, this.response_data[4] = head, this.response_data[5] = sect;
    return;
  }
  if (this.eot = eot, do_write && curr_drive.read_only) {
    this.end_read_write(SR0_ABNTERM | SR0_SEEK, SR1_NW, 0), this.response_data[3] = track, this.response_data[4] = head, this.response_data[5] = sect;
    return;
  }
  this.dor & DOR_DMAEN ? (this.msr &= ~MSR_RQM, (do_write ? this.dma.do_write : this.dma.do_read).call(
    this.dma,
    curr_drive.buffer,
    data_offset,
    data_length,
    FDC_DMA_CHANNEL,
    (dma_error) => {
      dma_error ? (8192, this.end_read_write(SR0_ABNTERM, 0, 0)) : (this.seek_next_sect(), this.end_read_write(0, 0, 0));
    }
  )) : (this.cmd_table[this.cmd_code].name + "", void 0);
};
FloppyController.prototype.end_read_write = function(status0, status1, status2) {
  let curr_drive = this.drives[this.curr_drive_no];
  this.status0 &= ~(SR0_DS0 | SR0_DS1 | SR0_HEAD), this.status0 |= this.curr_drive_no, curr_drive.curr_head && (this.status0 |= SR0_HEAD), this.status0 |= status0, this.msr |= MSR_RQM | MSR_DIO, this.msr &= ~MSR_NDMA, this.response_data[0] = this.status0, this.response_data[1] = status1, this.response_data[2] = status2, this.response_data[3] = curr_drive.curr_track, this.response_data[4] = curr_drive.curr_head, this.response_data[5] = curr_drive.curr_sect, this.response_data[6] = SECTOR_SIZE_CODE, this.enter_result_phase(7), this.raise_irq(this.cmd_table[this.cmd_code].name + " command");
};
FloppyController.prototype.seek_next_sect = function() {
  let curr_drive = this.drives[this.curr_drive_no], new_track = curr_drive.curr_track, new_head = curr_drive.curr_head, new_sect = curr_drive.curr_sect, ret = 1;
  return new_sect >= curr_drive.max_sect || new_sect === this.eot ? (new_sect = 1, this.cmd_flags & CMD_FLAG_MULTI_TRACK ? new_head === 0 && curr_drive.max_head === 2 ? new_head = 1 : (new_head = 0, new_track++, this.status0 |= SR0_SEEK, curr_drive.max_head === 1 && (ret = 0)) : (this.status0 |= SR0_SEEK, new_track++, ret = 0)) : new_sect++, curr_drive.seek(new_head, new_track, new_sect), ret;
};
FloppyController.prototype.get_state = function() {
  let state = [];
  return state[19] = this.sra, state[20] = this.srb, state[21] = this.dor, state[22] = this.tdr, state[23] = this.msr, state[24] = this.dsr, state[25] = this.cmd_phase, state[26] = this.cmd_code, state[27] = this.cmd_flags, state[28] = this.cmd_buffer, state[29] = this.cmd_cursor, state[30] = this.cmd_remaining, state[31] = this.response_data, state[32] = this.response_cursor, state[33] = this.response_length, state[34] = this.status0, state[35] = this.status1, state[36] = this.curr_drive_no, state[37] = this.reset_sense_int_count, state[38] = this.locked, state[39] = this.step_rate_interval, state[40] = this.head_load_time, state[41] = this.fdc_config, state[42] = this.precomp_trk, state[43] = this.eot, state[44] = this.drives[0].get_state(), state[45] = this.drives[1].get_state(), state;
};
FloppyController.prototype.set_state = function(state) {
  typeof state[19] > "u" || (this.sra = state[19], this.srb = state[20], this.dor = state[21], this.tdr = state[22], this.msr = state[23], this.dsr = state[24], this.cmd_phase = state[25], this.cmd_code = state[26], this.cmd_flags = state[27], this.cmd_buffer.set(state[28]), this.cmd_cursor = state[29], this.cmd_remaining = state[30], this.response_data.set(state[31]), this.response_cursor = state[32], this.response_length = state[33], this.status0 = state[34], this.status1 = state[35], this.curr_drive_no = state[36], this.reset_sense_int_count = state[37], this.locked = state[38], this.step_rate_interval = state[39], this.head_load_time = state[40], this.fdc_config = state[41], this.precomp_trk = state[42], this.eot = state[43], this.drives[0].set_state(state[44]), this.drives[1].set_state(state[45]));
};
var DISK_FORMATS = [
  //                                                                 ttl_sect     size     collides
  // 1.44 MB 3"1/2 floppy disks                                             |     |        |
  { drive_type: CMOS_FDD_TYPE_1440, sectors: 18, tracks: 80, heads: 2 },
  // 2880  1.44 MB  3.5"
  { drive_type: CMOS_FDD_TYPE_1440, sectors: 20, tracks: 80, heads: 2 },
  // 3200  1.6 MB   3.5"
  { drive_type: CMOS_FDD_TYPE_1440, sectors: 21, tracks: 80, heads: 2 },
  // 3360  1.68 MB
  { drive_type: CMOS_FDD_TYPE_1440, sectors: 21, tracks: 82, heads: 2 },
  // 3444  1.72 MB
  { drive_type: CMOS_FDD_TYPE_1440, sectors: 21, tracks: 83, heads: 2 },
  // 3486  1.74 MB
  { drive_type: CMOS_FDD_TYPE_1440, sectors: 22, tracks: 80, heads: 2 },
  // 3520  1.76 MB
  { drive_type: CMOS_FDD_TYPE_1440, sectors: 23, tracks: 80, heads: 2 },
  // 3680  1.84 MB
  { drive_type: CMOS_FDD_TYPE_1440, sectors: 24, tracks: 80, heads: 2 },
  // 3840  1.92 MB
  // 2.88 MB 3"1/2 floppy disks
  { drive_type: CMOS_FDD_TYPE_2880, sectors: 36, tracks: 80, heads: 2 },
  // 5760  2.88 MB
  { drive_type: CMOS_FDD_TYPE_2880, sectors: 39, tracks: 80, heads: 2 },
  // 6240  3.12 MB
  { drive_type: CMOS_FDD_TYPE_2880, sectors: 40, tracks: 80, heads: 2 },
  // 6400  3.2 MB
  { drive_type: CMOS_FDD_TYPE_2880, sectors: 44, tracks: 80, heads: 2 },
  // 7040  3.52 MB
  { drive_type: CMOS_FDD_TYPE_2880, sectors: 48, tracks: 80, heads: 2 },
  // 7680  3.84 MB
  // 720 kB 3"1/2 floppy disks
  { drive_type: CMOS_FDD_TYPE_1440, sectors: 8, tracks: 80, heads: 2 },
  // 1280  640 kB
  { drive_type: CMOS_FDD_TYPE_1440, sectors: 9, tracks: 80, heads: 2 },
  // 1440  720 kB   3.5"
  { drive_type: CMOS_FDD_TYPE_1440, sectors: 10, tracks: 80, heads: 2 },
  // 1600  800 kB
  { drive_type: CMOS_FDD_TYPE_1440, sectors: 10, tracks: 82, heads: 2 },
  // 1640  820 kB
  { drive_type: CMOS_FDD_TYPE_1440, sectors: 10, tracks: 83, heads: 2 },
  // 1660  830 kB
  { drive_type: CMOS_FDD_TYPE_1440, sectors: 13, tracks: 80, heads: 2 },
  // 2080  1.04 MB
  { drive_type: CMOS_FDD_TYPE_1440, sectors: 14, tracks: 80, heads: 2 },
  // 2240  1.12 MB
  // 1.2 MB 5"1/4 floppy disks
  { drive_type: CMOS_FDD_TYPE_1200, sectors: 15, tracks: 80, heads: 2 },
  // 2400  1.2 MB
  { drive_type: CMOS_FDD_TYPE_1200, sectors: 18, tracks: 80, heads: 2 },
  // 2880  1.44 MB  5.25"
  { drive_type: CMOS_FDD_TYPE_1200, sectors: 18, tracks: 82, heads: 2 },
  // 2952  1.48 MB
  { drive_type: CMOS_FDD_TYPE_1200, sectors: 18, tracks: 83, heads: 2 },
  // 2988  1.49 MB
  { drive_type: CMOS_FDD_TYPE_1200, sectors: 20, tracks: 80, heads: 2 },
  // 3200  1.6 MB   5.25"
  // 720 kB 5"1/4 floppy disks
  { drive_type: CMOS_FDD_TYPE_1200, sectors: 9, tracks: 80, heads: 2 },
  // 1440  720 kB   5.25"
  { drive_type: CMOS_FDD_TYPE_1200, sectors: 11, tracks: 80, heads: 2 },
  // 1760  880 kB
  // 360 kB 5"1/4 floppy disks
  { drive_type: CMOS_FDD_TYPE_1200, sectors: 9, tracks: 40, heads: 2 },
  // 720   360 kB   5.25"
  { drive_type: CMOS_FDD_TYPE_1200, sectors: 9, tracks: 40, heads: 1 },
  // 360   180 kB
  { drive_type: CMOS_FDD_TYPE_1200, sectors: 10, tracks: 41, heads: 2 },
  // 820   410 kB
  { drive_type: CMOS_FDD_TYPE_1200, sectors: 10, tracks: 42, heads: 2 },
  // 840   420 kB
  // 320 kB 5"1/4 floppy disks
  { drive_type: CMOS_FDD_TYPE_1200, sectors: 8, tracks: 40, heads: 2 },
  // 640   320 kB
  { drive_type: CMOS_FDD_TYPE_1200, sectors: 8, tracks: 40, heads: 1 },
  // 320   160 kB
  // 360 kB must match 5"1/4 better than 3"1/2...
  { drive_type: CMOS_FDD_TYPE_1440, sectors: 9, tracks: 80, heads: 1 },
  // 720   360 kB   3.5"
  // types defined in earlier v86 releases (not defined in qemu)
  { drive_type: CMOS_FDD_TYPE_360, sectors: 10, tracks: 40, heads: 1 },
  // 400   200 kB
  { drive_type: CMOS_FDD_TYPE_360, sectors: 10, tracks: 40, heads: 2 }
  // 800   400 kB
];
function FloppyDrive(name, fdd_config, buffer, fallback_drive_type) {
  this.name = name, this.drive_type = CMOS_FDD_TYPE_NO_DRIVE, this.max_track = 0, this.max_head = 0, this.max_sect = 0, this.curr_track = 0, this.curr_head = 0, this.curr_sect = 1, this.perpendicular = 0, this.read_only = !1, this.media_changed = !0, this.buffer = null, Object.seal(this);
  let cfg_drive_type = fdd_config?.drive_type;
  cfg_drive_type !== void 0 && cfg_drive_type >= 0 && cfg_drive_type <= 5 && (this.drive_type = cfg_drive_type), this.insert_disk(buffer, !!fdd_config?.read_only), this.drive_type === CMOS_FDD_TYPE_NO_DRIVE && cfg_drive_type === void 0 && (this.drive_type = fallback_drive_type), "" + this.name + this.drive_type, 8192;
}
FloppyDrive.prototype.insert_disk = function(buffer, read_only) {
  if (!buffer)
    return !1;
  buffer instanceof Uint8Array && (buffer = new SyncBuffer(buffer.buffer));
  let [new_buffer, disk_format] = this.find_disk_format(buffer, this.drive_type);
  return new_buffer ? (this.max_track = disk_format.tracks, this.max_head = disk_format.heads, this.max_sect = disk_format.sectors, this.read_only = !!read_only, this.media_changed = !0, this.buffer = new_buffer, this.drive_type === CMOS_FDD_TYPE_NO_DRIVE && (this.drive_type = disk_format.drive_type), !0) : ("" + buffer.byteLength, 8192, !1);
};
FloppyDrive.prototype.eject_disk = function() {
  this.max_track = 0, this.max_head = 0, this.max_sect = 0, this.media_changed = !0, this.buffer = null;
};
FloppyDrive.prototype.get_buffer = function() {
  return this.buffer ? new Uint8Array(this.buffer.buffer) : null;
};
FloppyDrive.prototype.chs2lba = function(track, head, sect) {
  return (track * this.max_head + head) * this.max_sect + sect - 1;
};
FloppyDrive.prototype.find_disk_format = function(buffer, drive_type) {
  let autodetect = drive_type === CMOS_FDD_TYPE_NO_DRIVE, buffer_size = buffer.byteLength, preferred_match = -1, medium_match = -1, size_match = -1, nearest_match = -1, nearest_size = -1;
  for (let i = 0; i < DISK_FORMATS.length; i++) {
    let disk_format = DISK_FORMATS[i], disk_size = disk_format.sectors * disk_format.tracks * disk_format.heads * SECTOR_SIZE;
    if (buffer_size === disk_size)
      if (autodetect || disk_format.drive_type === drive_type) {
        preferred_match = i;
        break;
      } else !autodetect && CMOS_FDD_TYPE_MEDIUM[disk_format.drive_type] === CMOS_FDD_TYPE_MEDIUM[drive_type] ? medium_match = medium_match === -1 ? i : medium_match : size_match = size_match === -1 ? i : size_match;
    else buffer_size < disk_size && (nearest_size === -1 || disk_size < nearest_size) && (nearest_match = i, nearest_size = disk_size);
  }
  if (preferred_match !== -1)
    return [buffer, DISK_FORMATS[preferred_match]];
  if (medium_match !== -1)
    return [buffer, DISK_FORMATS[medium_match]];
  if (size_match !== -1)
    return [buffer, DISK_FORMATS[size_match]];
  if (nearest_match !== -1) {
    let tmp_buffer = new Uint8Array(nearest_size);
    return tmp_buffer.set(new Uint8Array(buffer.buffer)), [new SyncBuffer(tmp_buffer.buffer), DISK_FORMATS[nearest_match]];
  } else
    return [null, null];
};
FloppyDrive.prototype.seek = function(head, track, sect) {
  if (track > this.max_track || head !== 0 && this.max_head === 1)
    return "" + head + track + sect, 8192, 2;
  if (sect > this.max_sect)
    return "" + sect + this.max_sect, 8192, 3;
  let result = 0, curr_lba = this.chs2lba(this.curr_track, this.curr_head, this.curr_sect), new_lba = this.chs2lba(track, head, sect);
  return curr_lba !== new_lba && (this.curr_track !== track && (this.buffer && (this.media_changed = !1), result = 1), this.curr_head = head, this.curr_track = track, this.curr_sect = sect), this.buffer || (result = 2), result;
};
FloppyDrive.prototype.get_state = function() {
  let state = [];
  return state[0] = this.drive_type, state[1] = this.max_track, state[2] = this.max_head, state[3] = this.max_sect, state[4] = this.curr_track, state[5] = this.curr_head, state[6] = this.curr_sect, state[7] = this.perpendicular, state[8] = this.read_only, state[9] = this.media_changed, state[10] = this.buffer ? this.buffer.get_state() : null, state;
};
FloppyDrive.prototype.set_state = function(state) {
  this.drive_type = state[0], this.max_track = state[1], this.max_head = state[2], this.max_sect = state[3], this.curr_track = state[4], this.curr_head = state[5], this.curr_sect = state[6], this.perpendicular = state[7], this.read_only = state[8], this.media_changed = state[9], state[10] ? (this.buffer || (this.buffer = new SyncBuffer(new ArrayBuffer(0))), this.buffer.set_state(state[10])) : this.buffer = null;
};

// src/ide.js
var CDROM_SECTOR_SIZE = 2048, HD_SECTOR_SIZE = 512, BUS_MASTER_BASE = 46080, ATA_REG_ERROR = 1, ATA_REG_STATUS = 7, ATA_REG_ALT_STATUS = 0, ATA_REG_DATA = 0, ATA_REG_SECTOR = 2, ATA_REG_LBA_LOW = 3, ATA_REG_LBA_MID = 4, ATA_REG_LBA_HIGH = 5, ATA_REG_DEVICE = 6, ATA_REG_FEATURES = 1, ATA_REG_COMMAND = 7, ATA_REG_CONTROL = 0, BMI_REG_COMMAND = 0, BMI_REG_STATUS = 2, BMI_REG_PRDT = 4, ATA_ER_ABRT = 4, ATA_SR_ERR = 1, ATA_SR_COND = 1;
var ATA_SR_DRQ = 8, ATA_SR_DSC = 16, ATA_SR_DF = 32, ATA_SR_DRDY = 64, ATA_SR_BSY = 128, ATA_DR_DEV = 16, ATA_CR_NIEN = 2, ATA_CR_SRST = 4;
var ATA_CMD_DEVICE_RESET = 8, ATA_CMD_EXECUTE_DEVICE_DIAGNOSTIC = 144, ATA_CMD_FLUSH_CACHE = 231, ATA_CMD_FLUSH_CACHE_EXT = 234, ATA_CMD_GET_MEDIA_STATUS = 218, ATA_CMD_IDENTIFY_DEVICE = 236, ATA_CMD_IDENTIFY_PACKET_DEVICE = 161, ATA_CMD_IDLE_IMMEDIATE = 225, ATA_CMD_INITIALIZE_DEVICE_PARAMETERS = 145, ATA_CMD_MEDIA_LOCK = 222, ATA_CMD_NOP = 0, ATA_CMD_PACKET = 160, ATA_CMD_READ_DMA = 200, ATA_CMD_READ_DMA_EXT = 37, ATA_CMD_READ_MULTIPLE = 41, ATA_CMD_READ_MULTIPLE_EXT = 196, ATA_CMD_READ_NATIVE_MAX_ADDRESS = 248, ATA_CMD_READ_NATIVE_MAX_ADDRESS_EXT = 39, ATA_CMD_READ_SECTORS = 32, ATA_CMD_READ_SECTORS_EXT = 36, ATA_CMD_READ_VERIFY_SECTORS = 64, ATA_CMD_SECURITY_FREEZE_LOCK = 245, ATA_CMD_SET_FEATURES = 239, ATA_CMD_SET_MAX = 249, ATA_CMD_SET_MULTIPLE_MODE = 198, ATA_CMD_STANDBY_IMMEDIATE = 224, ATA_CMD_WRITE_DMA = 202, ATA_CMD_WRITE_DMA_EXT = 53, ATA_CMD_WRITE_MULTIPLE = 57, ATA_CMD_WRITE_MULTIPLE_EXT = 197, ATA_CMD_WRITE_SECTORS = 48, ATA_CMD_WRITE_SECTORS_EXT = 52, ATA_CMD_READ_LOG_EXT = 47, ATA_CMD_10h = 16, ATA_CMD_F0h = 240, ATA_CMD_NAME = {
  [ATA_CMD_DEVICE_RESET]: "DEVICE RESET",
  [ATA_CMD_EXECUTE_DEVICE_DIAGNOSTIC]: "EXECUTE DEVICE DIAGNOSTIC",
  [ATA_CMD_FLUSH_CACHE]: "FLUSH CACHE",
  [ATA_CMD_FLUSH_CACHE_EXT]: "FLUSH CACHE EXT",
  [ATA_CMD_GET_MEDIA_STATUS]: "GET MEDIA STATUS",
  [ATA_CMD_IDENTIFY_DEVICE]: "IDENTIFY DEVICE",
  [ATA_CMD_IDENTIFY_PACKET_DEVICE]: "IDENTIFY PACKET DEVICE",
  [ATA_CMD_IDLE_IMMEDIATE]: "IDLE IMMEDIATE",
  [ATA_CMD_INITIALIZE_DEVICE_PARAMETERS]: "INITIALIZE DEVICE PARAMETERS",
  [ATA_CMD_MEDIA_LOCK]: "MEDIA LOCK",
  [ATA_CMD_NOP]: "NOP",
  [ATA_CMD_PACKET]: "PACKET",
  [ATA_CMD_READ_DMA]: "READ DMA",
  [ATA_CMD_READ_DMA_EXT]: "READ DMA EXT",
  [ATA_CMD_READ_MULTIPLE]: "READ MULTIPLE",
  [ATA_CMD_READ_MULTIPLE_EXT]: "READ MULTIPLE EXT",
  [ATA_CMD_READ_NATIVE_MAX_ADDRESS]: "READ NATIVE MAX ADDRESS",
  [ATA_CMD_READ_NATIVE_MAX_ADDRESS_EXT]: "READ NATIVE MAX ADDRESS EXT",
  [ATA_CMD_READ_SECTORS]: "READ SECTORS",
  [ATA_CMD_READ_SECTORS_EXT]: "READ SECTORS EXT",
  [ATA_CMD_READ_VERIFY_SECTORS]: "READ VERIFY SECTORS",
  [ATA_CMD_SECURITY_FREEZE_LOCK]: "SECURITY FREEZE LOCK",
  [ATA_CMD_SET_FEATURES]: "SET FEATURES",
  [ATA_CMD_SET_MAX]: "SET MAX",
  [ATA_CMD_SET_MULTIPLE_MODE]: "SET MULTIPLE MODE",
  [ATA_CMD_STANDBY_IMMEDIATE]: "STANDBY IMMEDIATE",
  [ATA_CMD_WRITE_DMA]: "WRITE DMA",
  [ATA_CMD_WRITE_DMA_EXT]: "WRITE DMA EXT",
  [ATA_CMD_WRITE_MULTIPLE]: "WRITE MULTIPLE",
  [ATA_CMD_WRITE_MULTIPLE_EXT]: "WRITE MULTIPLE EXT",
  [ATA_CMD_WRITE_SECTORS]: "WRITE SECTORS",
  [ATA_CMD_WRITE_SECTORS_EXT]: "WRITE SECTORS EXT",
  [ATA_CMD_READ_LOG_EXT]: "READ LOG EXT",
  [ATA_CMD_10h]: "<UNKNOWN 10h>",
  [ATA_CMD_F0h]: "<VENDOR-SPECIFIC F0h>"
}, ATAPI_CMD_GET_CONFIGURATION = 70, ATAPI_CMD_GET_EVENT_STATUS_NOTIFICATION = 74, ATAPI_CMD_INQUIRY = 18, ATAPI_CMD_MECHANISM_STATUS = 189, ATAPI_CMD_MODE_SENSE_6 = 26, ATAPI_CMD_MODE_SENSE_10 = 90, ATAPI_CMD_PAUSE = 69, ATAPI_CMD_PREVENT_ALLOW_MEDIUM_REMOVAL = 30, ATAPI_CMD_READ_10 = 40, ATAPI_CMD_READ_12 = 168, ATAPI_CMD_READ_CAPACITY = 37, ATAPI_CMD_READ_FORMAT_CAPACITIES = 35, ATAPI_CMD_READ_CD = 190, ATAPI_CMD_READ_DISK_INFORMATION = 81, ATAPI_CMD_READ_SUBCHANNEL = 66, ATAPI_CMD_READ_TOC_PMA_ATIP = 67, ATAPI_CMD_READ_TRACK_INFORMATION = 82, ATAPI_CMD_REQUEST_SENSE = 3, ATAPI_CMD_START_STOP_UNIT = 27, ATAPI_CMD_TEST_UNIT_READY = 0, ATAPI_CMD_REPORT_KEY = 164, ATAPI_CMD_READ_DISC_STRUCTURE = 173, ATAPI_CF_NONE = 0, ATAPI_CF_NEEDS_DISK = 1;
var ATAPI_CMD = {
  [ATAPI_CMD_GET_CONFIGURATION]: { name: "GET CONFIGURATION", flags: ATAPI_CF_NONE },
  [ATAPI_CMD_GET_EVENT_STATUS_NOTIFICATION]: { name: "GET EVENT STATUS NOTIFICATION", flags: ATAPI_CF_NONE },
  [ATAPI_CMD_INQUIRY]: { name: "INQUIRY", flags: ATAPI_CF_NONE },
  [ATAPI_CMD_MECHANISM_STATUS]: { name: "MECHANISM STATUS", flags: ATAPI_CF_NONE },
  [ATAPI_CMD_MODE_SENSE_6]: { name: "MODE SENSE (6)", flags: ATAPI_CF_NONE },
  [ATAPI_CMD_MODE_SENSE_10]: { name: "MODE SENSE (10)", flags: ATAPI_CF_NONE },
  [ATAPI_CMD_PAUSE]: { name: "PAUSE", flags: ATAPI_CF_NEEDS_DISK },
  [ATAPI_CMD_PREVENT_ALLOW_MEDIUM_REMOVAL]: { name: "PREVENT ALLOW MEDIUM REMOVAL", flags: ATAPI_CF_NONE },
  [ATAPI_CMD_READ_10]: { name: "READ (10)", flags: ATAPI_CF_NEEDS_DISK },
  [ATAPI_CMD_READ_12]: { name: "READ (12)", flags: ATAPI_CF_NEEDS_DISK },
  [ATAPI_CMD_READ_CAPACITY]: { name: "READ CAPACITY", flags: ATAPI_CF_NEEDS_DISK },
  [ATAPI_CMD_READ_FORMAT_CAPACITIES]: { name: "READ FORMAT CAPACITIES", flags: ATAPI_CF_NEEDS_DISK },
  [ATAPI_CMD_READ_CD]: { name: "READ CD", flags: ATAPI_CF_NEEDS_DISK },
  [ATAPI_CMD_READ_DISK_INFORMATION]: { name: "READ DISK INFORMATION", flags: ATAPI_CF_NEEDS_DISK },
  [ATAPI_CMD_READ_SUBCHANNEL]: { name: "READ SUBCHANNEL", flags: ATAPI_CF_NEEDS_DISK },
  [ATAPI_CMD_READ_TOC_PMA_ATIP]: { name: "READ TOC PMA ATIP", flags: ATAPI_CF_NEEDS_DISK },
  [ATAPI_CMD_READ_TRACK_INFORMATION]: { name: "READ TRACK INFORMATION", flags: ATAPI_CF_NEEDS_DISK },
  [ATAPI_CMD_REQUEST_SENSE]: { name: "REQUEST SENSE", flags: ATAPI_CF_NONE },
  [ATAPI_CMD_START_STOP_UNIT]: { name: "START STOP UNIT", flags: ATAPI_CF_NONE },
  [ATAPI_CMD_TEST_UNIT_READY]: { name: "TEST UNIT READY", flags: ATAPI_CF_NEEDS_DISK },
  [ATAPI_CMD_REPORT_KEY]: { name: "REPORT KEY", flags: ATAPI_CF_NONE },
  [ATAPI_CMD_READ_DISC_STRUCTURE]: { name: "READ DISC STRUCTURE", flags: ATAPI_CF_NEEDS_DISK }
}, ATAPI_SIGNATURE_LO = 20, ATAPI_SIGNATURE_HI = 235;
var ATAPI_SK_NOT_READY = 2;
var ATAPI_SK_ILLEGAL_REQUEST = 5, ATAPI_SK_UNIT_ATTENTION = 6;
var ATAPI_ASC_INV_FIELD_IN_CMD_PACKET = 36, ATAPI_ASC_MEDIUM_MAY_HAVE_CHANGED = 40, ATAPI_ASC_MEDIUM_NOT_PRESENT = 58, MEDIUM_CHANGED_NONE = 0, MEDIUM_CHANGED_UNIT_ATTENTION = 1, MEDIUM_CHANGED_NOT_PRESENT = 2;
var LOG_DETAIL_REG_IO = 1, LOG_DETAIL_IRQ = 2, LOG_DETAIL_RW = 4, LOG_DETAIL_RW_DMA = 8, LOG_DETAIL_CHS = 16;
var LOG_DETAILS = 0;
function IDEController(cpu, bus, ide_config) {
  this.cpu = cpu, this.bus = bus, this.primary = void 0, this.secondary = void 0;
  let has_primary = ide_config && ide_config[0][0], has_secondary = ide_config && ide_config[1][0];
  if (has_primary || has_secondary) {
    has_primary && (this.primary = new IDEChannel(this, 0, ide_config[0], 496, 1014, 14)), has_secondary && (this.secondary = new IDEChannel(this, 1, ide_config[1], 368, 886, 15));
    let vendor_id = 32902, device_id = 28688, class_code = 1, subclass = 1, prog_if = 128, interrupt_line = 0, command_base0 = has_primary ? this.primary.command_base : 0, control_base0 = has_primary ? this.primary.control_base : 0, command_base1 = has_secondary ? this.secondary.command_base : 0, control_base1 = has_secondary ? this.secondary.control_base : 0;
    this.name = "ide", this.pci_id = 240, this.pci_space = [
      vendor_id & 255,
      vendor_id >> 8,
      device_id & 255,
      device_id >> 8,
      5,
      0,
      160,
      2,
      0,
      prog_if,
      subclass,
      class_code,
      0,
      0,
      0,
      0,
      command_base0 & 255 | 1,
      command_base0 >> 8,
      0,
      0,
      control_base0 & 255 | 1,
      control_base0 >> 8,
      0,
      0,
      command_base1 & 255 | 1,
      command_base1 >> 8,
      0,
      0,
      control_base1 & 255 | 1,
      control_base1 >> 8,
      0,
      0,
      BUS_MASTER_BASE & 255 | 1,
      BUS_MASTER_BASE >> 8,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      67,
      16,
      212,
      130,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      interrupt_line,
      1,
      0,
      0,
      // 0x40
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      // 0x80
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ], this.pci_bars = [
      has_primary ? { size: 8 } : void 0,
      // BAR0: Command block register address of primary channel
      has_primary ? { size: 1 } : void 0,
      // BAR1: Control block register address of primary channel
      has_secondary ? { size: 8 } : void 0,
      // BAR2: Command block register address of secondary channel
      has_secondary ? { size: 1 } : void 0,
      // BAR3: Control block register address of secondary channel
      { size: 16 }
      // BAR4: Bus Master I/O register address of both channels (8+8)
    ], cpu.devices.pci.register_device(this);
  }
  Object.seal(this);
}
IDEController.prototype.get_state = function() {
  let state = [];
  return state[0] = this.primary, state[1] = this.secondary, state;
};
IDEController.prototype.set_state = function(state) {
  this.primary && this.primary.set_state(state[0]), this.secondary && this.secondary.set_state(state[1]);
};
function IDEChannel(controller, channel_nr, channel_config, command_base, control_base, irq) {
  this.controller = controller, this.channel_nr = channel_nr, this.cpu = controller.cpu, this.bus = controller.bus, this.command_base = command_base, this.control_base = control_base, this.irq = irq, this.name = "ide" + channel_nr;
  let master_cfg = channel_config ? channel_config[0] : void 0, slave_cfg = channel_config ? channel_config[1] : void 0;
  this.master = new IDEInterface(this, 0, master_cfg?.buffer, master_cfg?.is_cdrom), this.slave = new IDEInterface(this, 1, slave_cfg?.buffer, slave_cfg?.is_cdrom), this.current_interface = this.master, this.device_control_reg = ATA_CR_NIEN, this.prdt_addr = 0, this.dma_status = 0, this.dma_command = 0;
  let cpu = controller.cpu;
  cpu.io.register_read(this.command_base | ATA_REG_DATA, this, function() {
    return this.current_interface.read_data(1);
  }, function() {
    return this.current_interface.read_data(2);
  }, function() {
    return this.current_interface.read_data(4);
  }), cpu.io.register_read(this.command_base | ATA_REG_ERROR, this, function() {
    return LOG_DETAILS & LOG_DETAIL_REG_IO && (this.current_interface.name + "" + h(this.current_interface.error_reg & 255), 32768, void 0), this.current_interface.error_reg & 255;
  }), cpu.io.register_read(this.command_base | ATA_REG_SECTOR, this, function() {
    return LOG_DETAILS & LOG_DETAIL_REG_IO && (this.current_interface.name + "" + h(this.current_interface.sector_count_reg & 255), 32768, void 0), this.current_interface.sector_count_reg & 255;
  }), cpu.io.register_read(this.command_base | ATA_REG_LBA_LOW, this, function() {
    return LOG_DETAILS & LOG_DETAIL_REG_IO && (this.current_interface.name + "" + h(this.current_interface.lba_low_reg & 255), 32768, void 0), this.current_interface.lba_low_reg & 255;
  }), cpu.io.register_read(this.command_base | ATA_REG_LBA_MID, this, function() {
    return LOG_DETAILS & LOG_DETAIL_REG_IO && (this.current_interface.name + "" + h(this.current_interface.lba_mid_reg & 255), 32768, void 0), this.current_interface.lba_mid_reg & 255;
  }), cpu.io.register_read(this.command_base | ATA_REG_LBA_HIGH, this, function() {
    return LOG_DETAILS & LOG_DETAIL_REG_IO && (this.current_interface.name + "" + h(this.current_interface.lba_high_reg & 255), 32768, void 0), this.current_interface.lba_high_reg & 255;
  }), cpu.io.register_read(this.command_base | ATA_REG_DEVICE, this, function() {
    return LOG_DETAILS & LOG_DETAIL_REG_IO && (this.current_interface.name + "", 32768, void 0), this.current_interface.device_reg & 255;
  }), cpu.io.register_read(this.command_base | ATA_REG_STATUS, this, function() {
    let status = this.read_status();
    return LOG_DETAILS & (LOG_DETAIL_REG_IO | LOG_DETAIL_IRQ) && (`${this.current_interface.name}${h(status, 2)}${this.irq}`, 32768, void 0), this.cpu.device_lower_irq(this.irq), status;
  }), cpu.io.register_write(this.command_base | ATA_REG_DATA, this, function(data) {
    this.current_interface.write_data_port8(data);
  }, function(data) {
    this.current_interface.write_data_port16(data);
  }, function(data) {
    this.current_interface.write_data_port32(data);
  }), cpu.io.register_write_copying(this.command_base | ATA_REG_DATA, (need) => {
    this.dma_status & 1 && this.dma_guest_memory(need);
  }), cpu.io.register_write(this.command_base | ATA_REG_FEATURES, this, function(data) {
    LOG_DETAILS & LOG_DETAIL_REG_IO && (this.current_interface.name + "" + h(data), 32768, void 0), this.master.features_reg = (this.master.features_reg << 8 | data) & 65535, this.slave.features_reg = (this.slave.features_reg << 8 | data) & 65535;
  }), cpu.io.register_write(this.command_base | ATA_REG_SECTOR, this, function(data) {
    LOG_DETAILS & LOG_DETAIL_REG_IO && (this.current_interface.name + "" + h(data), 32768, void 0), this.master.sector_count_reg = (this.master.sector_count_reg << 8 | data) & 65535, this.slave.sector_count_reg = (this.slave.sector_count_reg << 8 | data) & 65535;
  }), cpu.io.register_write(this.command_base | ATA_REG_LBA_LOW, this, function(data) {
    LOG_DETAILS & LOG_DETAIL_REG_IO && (this.current_interface.name + "" + h(data), 32768, void 0), this.master.lba_low_reg = (this.master.lba_low_reg << 8 | data) & 65535, this.slave.lba_low_reg = (this.slave.lba_low_reg << 8 | data) & 65535;
  }), cpu.io.register_write(this.command_base | ATA_REG_LBA_MID, this, function(data) {
    LOG_DETAILS & LOG_DETAIL_REG_IO && (this.current_interface.name + "" + h(data), 32768, void 0), this.master.lba_mid_reg = (this.master.lba_mid_reg << 8 | data) & 65535, this.slave.lba_mid_reg = (this.slave.lba_mid_reg << 8 | data) & 65535;
  }), cpu.io.register_write(this.command_base | ATA_REG_LBA_HIGH, this, function(data) {
    LOG_DETAILS & LOG_DETAIL_REG_IO && (this.current_interface.name + "" + h(data), 32768, void 0), this.master.lba_high_reg = (this.master.lba_high_reg << 8 | data) & 65535, this.slave.lba_high_reg = (this.slave.lba_high_reg << 8 | data) & 65535;
  }), cpu.io.register_write(this.command_base | ATA_REG_DEVICE, this, function(data) {
    let select_slave = data & ATA_DR_DEV;
    LOG_DETAILS & LOG_DETAIL_REG_IO && (this.current_interface.name + "" + h(data, 2), 32768, void 0), (select_slave && this.current_interface === this.master || !select_slave && this.current_interface === this.slave) && (select_slave ? (`${this.current_interface.name}`, this.channel_nr, 32768, this.current_interface = this.slave) : (`${this.current_interface.name}`, this.channel_nr, 32768, this.current_interface = this.master)), this.master.device_reg = data, this.slave.device_reg = data, this.master.is_lba = data >> 6 & 1, this.slave.is_lba = data >> 6 & 1, this.master.head = data & 15, this.slave.head = data & 15;
  }), cpu.io.register_write(this.command_base | ATA_REG_COMMAND, this, function(data) {
    LOG_DETAILS & LOG_DETAIL_REG_IO && (this.current_interface.name + "", 32768, void 0), this.current_interface.status_reg &= ~(ATA_SR_ERR | ATA_SR_DF), this.current_interface.ata_command(data), LOG_DETAILS & LOG_DETAIL_IRQ && (this.current_interface.name + "" + this.irq, 32768, void 0), this.cpu.device_lower_irq(this.irq);
  }), cpu.io.register_read(this.control_base | ATA_REG_ALT_STATUS, this, this.read_status), cpu.io.register_write(this.control_base | ATA_REG_CONTROL, this, this.write_control);
  let bus_master_base = BUS_MASTER_BASE + channel_nr * 8;
  cpu.io.register_read(
    bus_master_base | BMI_REG_COMMAND,
    this,
    this.dma_read_command8,
    void 0,
    this.dma_read_command
  ), cpu.io.register_write(
    bus_master_base | BMI_REG_COMMAND,
    this,
    this.dma_write_command8,
    void 0,
    this.dma_write_command
  ), cpu.io.register_write_copying(bus_master_base | BMI_REG_COMMAND, (need) => this.dma_guest_memory(need)), cpu.io.register_read(
    bus_master_base | BMI_REG_STATUS,
    this,
    this.dma_read_status
  ), cpu.io.register_write(
    bus_master_base | BMI_REG_STATUS,
    this,
    this.dma_write_status
  ), cpu.io.register_read(
    bus_master_base | BMI_REG_PRDT,
    this,
    void 0,
    void 0,
    this.dma_read_addr
  ), cpu.io.register_write(
    bus_master_base | BMI_REG_PRDT,
    this,
    void 0,
    void 0,
    this.dma_set_addr
  );
}
IDEChannel.prototype.read_status = function() {
  return this.current_interface.drive_connected ? this.current_interface.status_reg : 0;
};
IDEChannel.prototype.write_control = function(data) {
  LOG_DETAILS & (LOG_DETAIL_REG_IO | LOG_DETAIL_IRQ) && (this.current_interface.name + "" + h(data, 2) + (data & ATA_CR_NIEN ? "disabled" : "enabled"), 32768, void 0), data & ATA_CR_SRST && (`${this.current_interface.name}${this.irq}`, 32768, this.cpu.device_lower_irq(this.irq), this.master.device_reset(), this.slave.device_reset()), this.device_control_reg = data;
};
IDEChannel.prototype.dma_read_addr = function() {
  return LOG_DETAILS & LOG_DETAIL_RW_DMA && (this.current_interface.name + "" + h(this.prdt_addr, 8), 32768, void 0), this.prdt_addr;
};
IDEChannel.prototype.dma_set_addr = function(data) {
  LOG_DETAILS & LOG_DETAIL_RW_DMA && (this.current_interface.name + "" + h(data, 8), 32768, void 0), this.prdt_addr = data;
};
IDEChannel.prototype.dma_read_status = function() {
  return LOG_DETAILS & LOG_DETAIL_RW_DMA && (this.current_interface.name + "" + h(this.dma_status), 32768, void 0), this.dma_status;
};
IDEChannel.prototype.dma_write_status = function(value) {
  LOG_DETAILS & LOG_DETAIL_RW_DMA && (this.current_interface.name + "" + h(value), 32768, void 0), this.dma_status &= ~(value & 6);
};
IDEChannel.prototype.dma_read_command = function() {
  return this.dma_read_command8() | this.dma_read_status() << 16;
};
IDEChannel.prototype.dma_read_command8 = function() {
  return LOG_DETAILS & LOG_DETAIL_RW_DMA && (this.current_interface.name + "" + h(this.dma_command), 32768, void 0), this.dma_command;
};
IDEChannel.prototype.dma_write_command = function(value) {
  LOG_DETAILS & LOG_DETAIL_RW_DMA && (this.current_interface.name + "" + h(value), 32768, void 0), this.dma_write_command8(value & 255), this.dma_write_status(value >> 16 & 255);
};
IDEChannel.prototype.dma_guest_memory = function(need) {
  for (let entry = this.prdt_addr, i = 0; i < 8192; entry += 8, i++)
    if (!need(entry, 8) || (need(this.cpu.read32s(entry), this.cpu.read16(entry + 4) || 65536), this.cpu.read8(entry + 7) & 128))
      return;
};
IDEChannel.prototype.dma_write_command8 = function(value) {
  LOG_DETAILS & LOG_DETAIL_RW_DMA && (this.current_interface.name + "" + h(value), 32768, void 0);
  let old_command = this.dma_command;
  if (this.dma_command = value & 9, (old_command & 1) !== (value & 1)) {
    if ((value & 1) === 0) {
      this.dma_status &= -2;
      return;
    }
    switch (this.dma_status |= 1, this.current_interface.current_command) {
      case ATA_CMD_READ_DMA:
      case ATA_CMD_READ_DMA_EXT:
        this.current_interface.do_ata_read_sectors_dma();
        break;
      case ATA_CMD_WRITE_DMA:
      case ATA_CMD_WRITE_DMA_EXT:
        this.current_interface.do_ata_write_sectors_dma();
        break;
      case ATA_CMD_PACKET:
        this.current_interface.do_atapi_dma();
        break;
      default:
        this.current_interface.name + "" + h(this.current_interface.current_command), 32768, this.current_interface.name + "", 32768, this.dma_status &= -2, this.dma_status |= 2, this.push_irq();
        break;
    }
  }
};
IDEChannel.prototype.push_irq = function() {
  (this.device_control_reg & ATA_CR_NIEN) === 0 && (LOG_DETAILS & LOG_DETAIL_IRQ && (this.current_interface.name + "" + this.irq, 32768, void 0), this.dma_status |= 4, this.cpu.device_raise_irq(this.irq));
};
IDEChannel.prototype.get_state = function() {
  var state = [];
  return state[0] = this.master, state[1] = this.slave, state[2] = this.command_base, state[3] = this.irq, state[5] = this.control_base, state[7] = this.name, state[8] = this.device_control_reg, state[9] = this.prdt_addr, state[10] = this.dma_status, state[11] = this.current_interface === this.master, state[12] = this.dma_command, state;
};
IDEChannel.prototype.set_state = function(state) {
  this.master.set_state(state[0]), this.slave.set_state(state[1]), this.command_base = state[2], this.irq = state[3], this.control_base = state[5], this.name = state[7], this.device_control_reg = state[8], this.prdt_addr = state[9], this.dma_status = state[10], this.current_interface = state[11] ? this.master : this.slave, this.dma_command = state[12];
};
function IDEInterface(channel, interface_nr, buffer, is_cd) {
  this.channel = channel, this.name = channel.name + "." + interface_nr, this.bus = channel.bus, this.channel_nr = channel.channel_nr, this.interface_nr = interface_nr, this.cpu = channel.cpu, this.buffer = null, this.drive_connected = is_cd || !!buffer, this.sector_size = is_cd ? CDROM_SECTOR_SIZE : HD_SECTOR_SIZE, this.is_atapi = is_cd, this.sector_count = 0, this.head_count = this.is_atapi ? 1 : 0, this.sectors_per_track = 0, this.cylinder_count = 0, this.is_lba = 0, this.sector_count_reg = 0, this.lba_low_reg = 0, this.features_reg = 0, this.lba_mid_reg = 0, this.lba_high_reg = 0, this.head = 0, this.device_reg = 0, this.status_reg = ATA_SR_DRDY | ATA_SR_DSC, this.sectors_per_drq = 128, this.error_reg = 0, this.data_pointer = 0, this.data = new Uint8Array(64 * 1024), this.data16 = new Uint16Array(this.data.buffer), this.data32 = new Int32Array(this.data.buffer), this.data_length = 0, this.data_end = 0, this.current_command = -1, this.write_dest = 0, this.last_io_id = 0, this.in_progress_io_ids = /* @__PURE__ */ new Map(), this.cancelled_io_ids = /* @__PURE__ */ new Set(), this.current_atapi_command = -1, this.atapi_sense_key = 0, this.atapi_add_sense = 0, this.medium_changed = MEDIUM_CHANGED_NONE, this.set_disk_buffer(buffer), this.drive_connected && (`${this.name}`, this.is_atapi, 32768, void 0), Object.seal(this);
}
IDEInterface.prototype.has_disk = function() {
  return !!this.buffer;
};
IDEInterface.prototype.eject = function() {
  this.is_atapi && this.buffer && (this.medium_changed = MEDIUM_CHANGED_NOT_PRESENT, this.buffer = null, this.status_reg = ATA_SR_DRDY | ATA_SR_DSC | ATA_SR_DRQ | ATA_SR_COND, this.push_irq());
};
IDEInterface.prototype.set_cdrom = function(buffer) {
  this.is_atapi && buffer && (this.set_disk_buffer(buffer), this.medium_changed = MEDIUM_CHANGED_NOT_PRESENT);
};
var TRANSLATION_NONE = 0, TRANSLATION_LBA = 1, TRANSLATION_LARGE = 2;
IDEInterface.prototype.get_disk_geometry = function() {
  let mbr = this.buffer.byteLength >= 512 ? this.buffer.get_from_cache(0, 512) : void 0, geometry_mbr;
  if (!mbr)
    this.name + "", 32768;
  else if (mbr[510] === 85 && mbr[511] === 170)
    for (let i = 0; i < 4; i++) {
      let offset = 446 + i * 16, end_head = mbr[offset + 5], sectors2 = mbr[offset + 6] & 63;
      if ((mbr[offset + 12] | mbr[offset + 13] << 8 | mbr[offset + 14] << 16 | mbr[offset + 15] << 24) >>> 0 && end_head && sectors2) {
        let heads2 = end_head + 1, cylinders2 = this.sector_count / (heads2 * sectors2) | 0;
        if (cylinders2 >= 1 && cylinders2 <= 16383) {
          geometry_mbr = { cylinders: cylinders2, heads: heads2, sectors: sectors2 };
          break;
        }
      }
    }
  let cylinders, heads, sectors, translation;
  return geometry_mbr && geometry_mbr.heads <= 16 ? ({ cylinders, heads, sectors } = geometry_mbr, translation = TRANSLATION_NONE) : (heads = 16, sectors = 63, cylinders = this.sector_count / (heads * sectors) | 0, cylinders > 16383 ? cylinders = 16383 : cylinders < 2 && (cylinders = 2), !geometry_mbr && cylinders <= 1024 ? translation = TRANSLATION_NONE : geometry_mbr && cylinders * 16 <= 131072 ? translation = TRANSLATION_LARGE : translation = TRANSLATION_LBA), this.name + "" + cylinders + heads + sectors + ["none", "lba", "large"][translation], 32768, { cylinders, heads, sectors, translation };
};
IDEInterface.prototype.set_disk_buffer = function(buffer) {
  if (buffer) {
    if (this.buffer = buffer, this.is_atapi && (this.status_reg = ATA_SR_DRDY | ATA_SR_DSC | ATA_SR_DRQ | ATA_SR_COND, this.error_reg = ATAPI_SK_UNIT_ATTENTION << 4), this.sector_count = this.buffer.byteLength / this.sector_size, this.sector_count !== (this.sector_count | 0) && (this.name + "", 32768, this.sector_count = Math.ceil(this.sector_count)), this.is_atapi)
      this.head_count = 1, this.sectors_per_track = 2048, this.cylinder_count = this.sector_count / this.head_count / this.sectors_per_track, this.cylinder_count !== (this.cylinder_count | 0) && (this.name + "", 32768, this.cylinder_count = Math.floor(this.cylinder_count));
    else {
      let { cylinders, heads, sectors, translation } = this.get_disk_geometry();
      this.cylinder_count = cylinders, this.head_count = heads, this.sectors_per_track = sectors;
      let rtc = this.cpu.devices.rtc, shift = (this.channel_nr * 2 + this.interface_nr) * 2;
      if (rtc.cmos_write(
        CMOS_BIOS_DISKTRANSFLAG,
        rtc.cmos_read(CMOS_BIOS_DISKTRANSFLAG) & ~(3 << shift) | translation << shift
      ), this.channel_nr === 0) {
        let is_drive1 = this.interface_nr === 0;
        rtc.cmos_write(CMOS_DISK_DATA, rtc.cmos_read(CMOS_DISK_DATA) | (is_drive1 ? 240 : 15)), rtc.cmos_write(is_drive1 ? CMOS_DISK_DRIVE1_TYPE : CMOS_DISK_DRIVE2_TYPE, 47);
        let drive_reg = is_drive1 ? CMOS_DISK_DRIVE1_CYL : CMOS_DISK_DRIVE2_CYL;
        rtc.cmos_write(drive_reg + 0, this.cylinder_count & 255), rtc.cmos_write(drive_reg + 1, this.cylinder_count >> 8 & 255), rtc.cmos_write(drive_reg + 2, this.head_count & 255), rtc.cmos_write(drive_reg + 3, 255), rtc.cmos_write(drive_reg + 4, 255), rtc.cmos_write(drive_reg + 5, 192 | (this.head_count > 8 ? 1 : 0) << 3), rtc.cmos_write(drive_reg + 6, this.cylinder_count & 255), rtc.cmos_write(drive_reg + 7, this.cylinder_count >> 8 & 255), rtc.cmos_write(drive_reg + 8, this.sectors_per_track & 255);
      }
    }
    this.channel.cpu && this.push_irq();
  }
};
IDEInterface.prototype.device_reset = function() {
  this.is_atapi ? (this.status_reg = 0, this.sector_count_reg = 1, this.error_reg = 1, this.lba_low_reg = 1, this.lba_mid_reg = ATAPI_SIGNATURE_LO, this.lba_high_reg = ATAPI_SIGNATURE_HI) : (this.status_reg = ATA_SR_DRDY | ATA_SR_DSC | ATA_SR_ERR, this.sector_count_reg = 1, this.error_reg = 1, this.lba_low_reg = 1, this.lba_mid_reg = 0, this.lba_high_reg = 0), this.cancel_io_operations();
};
IDEInterface.prototype.push_irq = function() {
  this.channel.push_irq();
};
IDEInterface.prototype.ata_abort_command = function() {
  this.error_reg = ATA_ER_ABRT, this.status_reg = ATA_SR_DRDY | ATA_SR_ERR, this.push_irq();
};
IDEInterface.prototype.capture_regs = function() {
  return `ST=${h(this.status_reg & 255)} ER=${h(this.error_reg & 255)} SC=${h(this.sector_count_reg & 255)} LL=${h(this.lba_low_reg & 255)} LM=${h(this.lba_mid_reg & 255)} LH=${h(this.lba_high_reg & 255)} FE=${h(this.features_reg & 255)}`;
};
IDEInterface.prototype.ata_command = function(cmd) {
  if (!this.drive_connected && cmd !== ATA_CMD_EXECUTE_DEVICE_DIAGNOSTIC) {
    `${this.name}${ATA_CMD_NAME[cmd]}${h(cmd)}`, 32768;
    return;
  }
  let regs_pre = void 0, do_dbg_log = !1;
  switch (this.current_command = cmd, this.error_reg = 0, cmd) {
    case ATA_CMD_DEVICE_RESET:
      this.data_pointer = 0, this.data_end = 0, this.data_length = 0, this.device_reset(), this.push_irq();
      break;
    case ATA_CMD_10h:
      this.lba_mid_reg = 0, this.status_reg = ATA_SR_DRDY | ATA_SR_DSC, this.push_irq();
      break;
    case ATA_CMD_READ_NATIVE_MAX_ADDRESS:
      var last_sector = this.sector_count - 1;
      this.lba_low_reg = last_sector & 255, this.lba_mid_reg = last_sector >> 8 & 255, this.lba_high_reg = last_sector >> 16 & 255, this.device_reg = this.device_reg & 240 | last_sector >> 24 & 15, this.status_reg = ATA_SR_DRDY | ATA_SR_DSC, this.push_irq();
      break;
    case ATA_CMD_READ_NATIVE_MAX_ADDRESS_EXT:
      var last_sector = this.sector_count - 1;
      this.lba_low_reg = last_sector & 255, this.lba_mid_reg = last_sector >> 8 & 255, this.lba_high_reg = last_sector >> 16 & 255, this.lba_low_reg |= last_sector >> 24 << 8 & 65280, this.status_reg = ATA_SR_DRDY | ATA_SR_DSC, this.push_irq();
      break;
    case ATA_CMD_READ_SECTORS:
      do_dbg_log = !1, this.is_atapi ? (this.lba_mid_reg = ATAPI_SIGNATURE_LO, this.lba_high_reg = ATAPI_SIGNATURE_HI, this.ata_abort_command()) : this.ata_read_sectors(cmd);
      break;
    case ATA_CMD_READ_SECTORS_EXT:
    case ATA_CMD_READ_MULTIPLE:
    case ATA_CMD_READ_MULTIPLE_EXT:
      do_dbg_log = !1, this.is_atapi ? this.ata_abort_command() : this.ata_read_sectors(cmd);
      break;
    case ATA_CMD_WRITE_SECTORS:
    case ATA_CMD_WRITE_SECTORS_EXT:
    case ATA_CMD_WRITE_MULTIPLE:
    case ATA_CMD_WRITE_MULTIPLE_EXT:
      do_dbg_log = !1, this.is_atapi ? this.ata_abort_command() : this.ata_write_sectors(cmd);
      break;
    case ATA_CMD_EXECUTE_DEVICE_DIAGNOSTIC:
      this.channel.master.status_reg = ATA_SR_DRDY | ATA_SR_DSC, this.channel.master.error_reg = 1, this.channel.master.push_irq(), this.channel.slave.drive_connected && (this.channel.slave.status_reg = ATA_SR_DRDY | ATA_SR_DSC, this.channel.slave.error_reg = 1, this.channel.slave.push_irq());
      break;
    case ATA_CMD_INITIALIZE_DEVICE_PARAMETERS:
      this.status_reg = ATA_SR_DRDY | ATA_SR_DSC, this.push_irq();
      break;
    case ATA_CMD_PACKET:
      this.is_atapi ? (do_dbg_log = !1, this.data_allocate(12), this.data_end = 12, this.sector_count_reg = 1, this.status_reg = ATA_SR_DRDY | ATA_SR_DSC | ATA_SR_DRQ) : this.ata_abort_command();
      break;
    case ATA_CMD_IDENTIFY_PACKET_DEVICE:
      this.is_atapi ? (this.create_identify_packet(), this.status_reg = ATA_SR_DRDY | ATA_SR_DSC | ATA_SR_DRQ, this.push_irq()) : this.ata_abort_command();
      break;
    case ATA_CMD_SET_MULTIPLE_MODE:
      this.name + "" + h(this.sector_count_reg & 255), 32768, this.sectors_per_drq = this.sector_count_reg & 255, this.status_reg = ATA_SR_DRDY | ATA_SR_DSC, this.push_irq();
      break;
    case ATA_CMD_READ_LOG_EXT:
      this.ata_abort_command();
      break;
    case ATA_CMD_READ_DMA:
    case ATA_CMD_READ_DMA_EXT:
      do_dbg_log = !1, this.ata_read_sectors_dma(cmd);
      break;
    case ATA_CMD_WRITE_DMA:
    case ATA_CMD_WRITE_DMA_EXT:
      do_dbg_log = !1, this.ata_write_sectors_dma(cmd);
      break;
    case ATA_CMD_READ_VERIFY_SECTORS:
      this.status_reg = ATA_SR_DRDY | ATA_SR_DSC, this.push_irq();
      break;
    case ATA_CMD_GET_MEDIA_STATUS:
      this.is_atapi && (this.buffer || (this.error_reg |= 2), this.medium_changed && (this.error_reg |= 32, this.medium_changed = MEDIUM_CHANGED_NONE), this.error_reg |= 64), this.status_reg = ATA_SR_DRDY | ATA_SR_DSC, this.push_irq();
      break;
    case ATA_CMD_STANDBY_IMMEDIATE:
      this.status_reg = ATA_SR_DRDY | ATA_SR_DSC, this.push_irq();
      break;
    case ATA_CMD_IDLE_IMMEDIATE:
      this.status_reg = ATA_SR_DRDY | ATA_SR_DSC, this.push_irq();
      break;
    case ATA_CMD_FLUSH_CACHE:
      this.status_reg = ATA_SR_DRDY | ATA_SR_DSC, this.push_irq();
      break;
    case ATA_CMD_FLUSH_CACHE_EXT:
      this.status_reg = ATA_SR_DRDY | ATA_SR_DSC, this.push_irq();
      break;
    case ATA_CMD_IDENTIFY_DEVICE:
      this.is_atapi ? (this.lba_mid_reg = ATAPI_SIGNATURE_LO, this.lba_high_reg = ATAPI_SIGNATURE_HI, this.ata_abort_command()) : (this.create_identify_packet(), this.status_reg = ATA_SR_DRDY | ATA_SR_DSC | ATA_SR_DRQ, this.push_irq());
      break;
    case ATA_CMD_SET_FEATURES:
      this.status_reg = ATA_SR_DRDY | ATA_SR_DSC, this.push_irq();
      break;
    case ATA_CMD_MEDIA_LOCK:
      this.status_reg = ATA_SR_DRDY, this.push_irq();
      break;
    case ATA_CMD_SECURITY_FREEZE_LOCK:
      this.status_reg = ATA_SR_DRDY | ATA_SR_DSC, this.push_irq();
      break;
    case ATA_CMD_SET_MAX:
      this.ata_abort_command();
      break;
    case ATA_CMD_NOP:
      this.ata_abort_command();
      break;
    case ATA_CMD_F0h:
      `${this.name}${h(cmd)}${this.capture_regs()}`, 32768, this.ata_abort_command();
      break;
    default:
      `${this.name}${h(cmd)}${this.capture_regs()}`, 32768, this.ata_abort_command();
      break;
  }
};
IDEInterface.prototype.atapi_handle = function() {
  let cmd = this.data[0], cmd_name = ATAPI_CMD[cmd] ? ATAPI_CMD[cmd].name : "<undefined>", cmd_flags = ATAPI_CMD[cmd] ? ATAPI_CMD[cmd].flags : ATAPI_CF_NONE, regs_pre = void 0, do_dbg_log = !1, dbg_log_extra;
  if (this.data_pointer = 0, this.current_atapi_command = cmd, this.medium_changed && this.buffer && cmd !== ATAPI_CMD_REQUEST_SENSE && cmd !== ATAPI_CMD_INQUIRY) {
    this.medium_changed === MEDIUM_CHANGED_NOT_PRESENT ? (this.medium_changed = MEDIUM_CHANGED_UNIT_ATTENTION, this.atapi_check_condition_response(ATAPI_SK_NOT_READY, ATAPI_ASC_MEDIUM_NOT_PRESENT)) : (this.medium_changed = MEDIUM_CHANGED_NONE, this.atapi_check_condition_response(ATAPI_SK_UNIT_ATTENTION, ATAPI_ASC_MEDIUM_MAY_HAVE_CHANGED)), this.push_irq();
    return;
  }
  if (cmd !== ATAPI_CMD_REQUEST_SENSE && (this.atapi_sense_key = 0, this.atapi_add_sense = 0), !this.buffer && cmd_flags & ATAPI_CF_NEEDS_DISK) {
    this.atapi_check_condition_response(ATAPI_SK_NOT_READY, ATAPI_ASC_MEDIUM_NOT_PRESENT), this.push_irq();
    return;
  }
  switch (cmd) {
    case ATAPI_CMD_TEST_UNIT_READY:
      this.buffer ? (this.data_allocate(0), this.data_end = this.data_length, this.status_reg = ATA_SR_DRDY | ATA_SR_DSC) : this.atapi_check_condition_response(ATAPI_SK_NOT_READY, ATAPI_ASC_MEDIUM_NOT_PRESENT);
      break;
    case ATAPI_CMD_REQUEST_SENSE:
      this.data_allocate(this.data[4]), this.data_end = this.data_length, this.status_reg = ATA_SR_DRDY | ATA_SR_DSC | ATA_SR_DRQ, this.data[0] = 240, this.data[2] = this.atapi_sense_key, this.data[7] = 8, this.data[12] = this.atapi_add_sense, this.atapi_sense_key = 0, this.atapi_add_sense = 0;
      break;
    case ATAPI_CMD_INQUIRY:
      var length = this.data[4];
      this.status_reg = ATA_SR_DRDY | ATA_SR_DSC | ATA_SR_DRQ, dbg_log_extra = "lun=" + h(this.data[1], 2) + " length=" + length, this.data.set([
        // 0: Device-type, Removable, ANSI-Version, Response Format
        5,
        128,
        1,
        49,
        // 4: Additional length, Reserved, Reserved, Reserved
        31,
        0,
        0,
        0,
        // 8: Vendor Identification "SONY    "
        83,
        79,
        78,
        89,
        32,
        32,
        32,
        32,
        // 16: Product Identification "CD-ROM CDU-1000 "
        67,
        68,
        45,
        82,
        79,
        77,
        32,
        67,
        68,
        85,
        45,
        49,
        48,
        48,
        48,
        32,
        // 32: Product Revision Level "1.1a"
        49,
        46,
        49,
        97
      ]), this.data_end = this.data_length = Math.min(36, length);
      break;
    case ATAPI_CMD_MODE_SENSE_6:
      this.data_allocate(this.data[4]), this.data_end = this.data_length, this.status_reg = ATA_SR_DRDY | ATA_SR_DSC | ATA_SR_DRQ;
      break;
    case ATAPI_CMD_PREVENT_ALLOW_MEDIUM_REMOVAL:
      this.data_allocate(0), this.data_end = this.data_length, this.status_reg = ATA_SR_DRDY | ATA_SR_DSC;
      break;
    case ATAPI_CMD_READ_CAPACITY:
      var count = this.sector_count - 1;
      this.data_set(new Uint8Array([
        count >> 24 & 255,
        count >> 16 & 255,
        count >> 8 & 255,
        count & 255,
        0,
        0,
        this.sector_size >> 8 & 255,
        this.sector_size & 255
      ])), this.data_end = this.data_length, this.status_reg = ATA_SR_DRDY | ATA_SR_DSC | ATA_SR_DRQ;
      break;
    case ATAPI_CMD_READ_FORMAT_CAPACITIES:
      var count = this.sector_count - 1;
      this.data_set(new Uint8Array([
        0,
        0,
        0,
        8,
        // capacity list length
        count >> 24 & 255,
        count >> 16 & 255,
        count >> 8 & 255,
        count & 255,
        2,
        // formatted
        this.sector_size >> 16 & 255,
        this.sector_size >> 8 & 255,
        this.sector_size & 255
      ])), this.data_end = this.data_length, this.status_reg = ATA_SR_DRDY | ATA_SR_DSC | ATA_SR_DRQ;
      break;
    case ATAPI_CMD_READ_10:
    case ATAPI_CMD_READ_12:
      do_dbg_log = !1, this.features_reg & 1 ? this.atapi_read_dma(this.data) : this.atapi_read(this.data);
      break;
    case ATAPI_CMD_READ_SUBCHANNEL:
      var length = this.data[8];
      dbg_log_extra = "length=" + length, this.data_allocate(Math.min(8, length)), this.data_end = this.data_length, this.status_reg = ATA_SR_DRDY | ATA_SR_DSC | ATA_SR_DRQ;
      break;
    case ATAPI_CMD_READ_TOC_PMA_ATIP:
      var length = this.data[8] | this.data[7] << 8, format = this.data[9] >> 6;
      let toc_msf = (this.data[1] & 2) !== 0;
      if (dbg_log_extra = `${h(format, 2)} length=${length} ${toc_msf} ${h(this.data[6])}`, this.data_allocate(length), this.data_end = this.data_length, format === 0) {
        let addr = (lba) => toc_msf ? [0, (lba + 150) / 4500 | 0, ((lba + 150) / 75 | 0) % 60, (lba + 150) % 75] : [lba >> 24 & 255, lba >> 16 & 255, lba >> 8 & 255, lba & 255], start = addr(0), leadout = addr(this.sector_count);
        this.data.set(new Uint8Array([
          0,
          18,
          // length
          1,
          1,
          // first and last session
          0,
          20,
          1,
          // track number
          0,
          start[0],
          start[1],
          start[2],
          start[3],
          0,
          22,
          170,
          // track number
          0,
          leadout[0],
          leadout[1],
          leadout[2],
          leadout[3]
        ]));
      } else format === 1 ? this.data.set(new Uint8Array([
        0,
        10,
        // length
        1,
        1,
        // first and last session
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        0
      ])) : (this.name + "" + format, void 0);
      this.status_reg = ATA_SR_DRDY | ATA_SR_DSC | ATA_SR_DRQ;
      break;
    case ATAPI_CMD_GET_CONFIGURATION:
      var length = Math.min(this.data[8] | this.data[7] << 8, 32);
      dbg_log_extra = "length=" + length, this.data_allocate(length), this.data_end = this.data_length, this.data[0] = length - 4 >> 24 & 255, this.data[1] = length - 4 >> 16 & 255, this.data[2] = length - 4 >> 8 & 255, this.data[3] = length - 4 & 255, this.data[6] = 8, this.data[10] = 3, this.status_reg = ATA_SR_DRDY | ATA_SR_DSC | ATA_SR_DRQ;
      break;
    case ATAPI_CMD_READ_DISK_INFORMATION:
      this.data_allocate(0), this.data_end = this.data_length, this.status_reg = ATA_SR_DRDY | ATA_SR_DSC;
      break;
    case ATAPI_CMD_READ_TRACK_INFORMATION:
      dbg_log_extra = "unimplemented", this.atapi_check_condition_response(ATAPI_SK_ILLEGAL_REQUEST, ATAPI_ASC_INV_FIELD_IN_CMD_PACKET);
      break;
    case ATAPI_CMD_MODE_SENSE_10:
      var length = this.data[8] | this.data[7] << 8, page_code = this.data[2];
      dbg_log_extra = "page_code=" + h(page_code) + " length=" + length, page_code === 42 && this.data_allocate(Math.min(30, length)), this.data_end = this.data_length, this.status_reg = ATA_SR_DRDY | ATA_SR_DSC | ATA_SR_DRQ;
      break;
    case ATAPI_CMD_MECHANISM_STATUS:
      this.data_allocate(this.data[9] | this.data[8] << 8), this.data_end = this.data_length, this.data[5] = 1, this.status_reg = ATA_SR_DRDY | ATA_SR_DSC | ATA_SR_DRQ;
      break;
    case ATAPI_CMD_START_STOP_UNIT:
      var loej_start = this.data[4] & 3;
      dbg_log_extra = `Immed=${h(this.data[1] & 1)} LoEj/Start=${h(loej_start)}`, this.buffer && loej_start === 2 && (dbg_log_extra += ": disk ejected", this.medium_changed = MEDIUM_CHANGED_NOT_PRESENT, this.buffer = null), this.status_reg = ATA_SR_DRDY | ATA_SR_DSC, this.data_allocate(0), this.data_end = this.data_length;
      break;
    case ATAPI_CMD_PAUSE:
    case ATAPI_CMD_GET_EVENT_STATUS_NOTIFICATION:
    case ATAPI_CMD_REPORT_KEY:
    case ATAPI_CMD_READ_DISC_STRUCTURE:
      dbg_log_extra = "unimplemented", this.atapi_check_condition_response(ATAPI_SK_ILLEGAL_REQUEST, ATAPI_ASC_INV_FIELD_IN_CMD_PACKET);
      break;
    case ATAPI_CMD_READ_CD:
      dbg_log_extra = "unimplemented", this.data_allocate(0), this.data_end = this.data_length, this.status_reg = ATA_SR_DRDY | ATA_SR_DSC;
      break;
    default:
      `${this.name}${h(this.data[0])}`, 32768, this.atapi_check_condition_response(ATAPI_SK_ILLEGAL_REQUEST, ATAPI_ASC_INV_FIELD_IN_CMD_PACKET);
      break;
  }
  this.sector_count_reg = this.sector_count_reg & -8 | 2, (this.status_reg & ATA_SR_BSY) === 0 && this.push_irq(), (this.status_reg & ATA_SR_BSY) === 0 && this.data_length === 0 && (this.sector_count_reg |= 1, this.status_reg &= ~ATA_SR_DRQ);
};
IDEInterface.prototype.atapi_check_condition_response = function(sense_key, additional_sense) {
  this.data_allocate(0), this.data_end = this.data_length, this.status_reg = ATA_SR_DRDY | ATA_SR_COND, this.error_reg = sense_key << 4, this.sector_count_reg = this.sector_count_reg & -8 | 2 | 1, this.atapi_sense_key = sense_key, this.atapi_add_sense = additional_sense;
};
IDEInterface.prototype.do_write = function() {
  this.status_reg = ATA_SR_DRDY | ATA_SR_DSC, this.data_length <= this.data.length;
  var data = this.data.subarray(0, this.data_length);
  this.data_length % 512, this.ata_advance(this.current_command, this.data_length / 512), this.push_irq(), this.buffer.set(this.write_dest, data, function() {
  }), this.report_write(this.data_length);
};
IDEInterface.prototype.atapi_read = function(cmd) {
  var lba = cmd[2] << 24 | cmd[3] << 16 | cmd[4] << 8 | cmd[5], count = cmd[0] === ATAPI_CMD_READ_12 ? cmd[6] << 24 | cmd[7] << 16 | cmd[8] << 8 | cmd[9] : cmd[7] << 8 | cmd[8];
  count >>>= 0;
  var flags = cmd[1], byte_count = count * this.sector_size, start = lba * this.sector_size;
  LOG_DETAILS & LOG_DETAIL_RW && (this.name + "" + h(lba) + h(count) + h(byte_count) + h(flags), 32768, void 0), this.data_length = 0;
  var req_length = this.lba_high_reg << 8 & 65280 | this.lba_mid_reg & 255;
  this.lba_mid_reg = this.lba_high_reg = 0, req_length === 65535 && req_length--, req_length > byte_count && (req_length = byte_count), this.buffer ? start >= this.buffer.byteLength ? (this.name + "" + h(start + byte_count) + h(this.buffer.byteLength), 32768, this.status_reg = 255, this.push_irq()) : byte_count === 0 ? (this.status_reg = ATA_SR_DRDY | ATA_SR_DSC, this.data_pointer = 0) : (byte_count = Math.min(byte_count, this.buffer.byteLength - start), this.status_reg = ATA_SR_DRDY | ATA_SR_DSC | ATA_SR_BSY, this.report_read_start(), this.read_buffer(start, byte_count, (data) => {
    LOG_DETAILS & LOG_DETAIL_RW && (this.name + "", 32768, void 0), this.data_set(data), this.status_reg = ATA_SR_DRDY | ATA_SR_DSC | ATA_SR_DRQ, this.sector_count_reg = this.sector_count_reg & -8 | 2, this.push_irq(), req_length &= -4, this.data_end = req_length, this.data_end > this.data_length && (this.data_end = this.data_length), this.lba_mid_reg = this.data_end & 255, this.lba_high_reg = this.data_end >> 8 & 255, this.report_read_end(byte_count);
  })) : (this.name + "", 32768, this.status_reg = 255, this.error_reg = 65, this.push_irq());
};
IDEInterface.prototype.atapi_read_dma = function(cmd) {
  var lba = cmd[2] << 24 | cmd[3] << 16 | cmd[4] << 8 | cmd[5], count = cmd[0] === ATAPI_CMD_READ_12 ? cmd[6] << 24 | cmd[7] << 16 | cmd[8] << 8 | cmd[9] : cmd[7] << 8 | cmd[8];
  count >>>= 0;
  var flags = cmd[1], byte_count = count * this.sector_size, start = lba * this.sector_size;
  this.name + "" + h(lba) + h(count) + h(byte_count) + h(flags), 32768, start >= this.buffer.byteLength ? (this.name + "" + h(start + byte_count) + h(this.buffer.byteLength), 32768, this.status_reg = 255, this.push_irq()) : (this.status_reg = ATA_SR_DRDY | ATA_SR_DSC | ATA_SR_BSY, this.report_read_start(), this.read_buffer(start, byte_count, (data) => {
    this.name + "", 32768, this.report_read_end(byte_count), this.status_reg = ATA_SR_DRDY | ATA_SR_DSC | ATA_SR_DRQ, this.sector_count_reg = this.sector_count_reg & -8 | 2, this.data_set(data), this.do_atapi_dma();
  }));
};
IDEInterface.prototype.do_atapi_dma = function() {
  if ((this.channel.dma_status & 1) === 0) {
    this.name + "", 32768;
    return;
  }
  if ((this.status_reg & ATA_SR_DRQ) === 0) {
    this.name + "", 32768;
    return;
  }
  LOG_DETAILS & LOG_DETAIL_RW_DMA && (this.name + "" + this.data_length, 32768, void 0);
  var prdt_start = this.channel.prdt_addr, offset = 0, data = this.data;
  do {
    var addr = this.cpu.read32s(prdt_start), count = this.cpu.read16(prdt_start + 4), end = this.cpu.read8(prdt_start + 7) & 128;
    if (count || (count = 65536), LOG_DETAILS & LOG_DETAIL_RW_DMA && (this.name + "" + h(addr) + h(count) + h(this.data_length), 32768, void 0), this.cpu.write_blob(data.subarray(offset, Math.min(offset + count, this.data_length)), addr), offset += count, prdt_start += 8, offset >= this.data_length && !end) {
      LOG_DETAILS & LOG_DETAIL_RW_DMA && (this.name + "" + +end + h(offset) + h(this.data_length) + h(this.current_command), 32768, void 0);
      break;
    }
  } while (!end);
  LOG_DETAILS & LOG_DETAIL_RW_DMA && (this.name + "" + offset, 32768, void 0), this.status_reg = ATA_SR_DRDY | ATA_SR_DSC, this.channel.dma_status &= -2, this.sector_count_reg = this.sector_count_reg & -8 | 3, this.push_irq();
};
IDEInterface.prototype.read_data = function(length) {
  if (this.data_pointer < this.data_end) {
    if (this.data_pointer + length - 1 < this.data_end, this.data_pointer % length, h(this.data_pointer) + "" + length, length === 1)
      var result = this.data[this.data_pointer];
    else if (length === 2)
      var result = this.data16[this.data_pointer >>> 1];
    else
      var result = this.data32[this.data_pointer >>> 2];
    this.data_pointer += length;
    var align = (this.data_end & 4095) === 0 ? 4095 : 255;
    return LOG_DETAILS & LOG_DETAIL_RW && (this.data_pointer & align) === 0 && (this.name + "" + h(this.data[this.data_pointer], 2) + h(this.data_pointer) + h(this.data_length), 32768, void 0), this.data_pointer >= this.data_end && this.read_end(), result;
  } else
    return LOG_DETAILS & LOG_DETAIL_RW && (this.name + "", 32768, void 0), this.data_pointer += length, 0;
};
IDEInterface.prototype.read_end = function() {
  if (LOG_DETAILS & LOG_DETAIL_RW && (this.name + "" + h(this.current_command) + h(this.data_pointer) + h(this.data_end) + h(this.data_length), 32768, void 0), this.current_command === ATA_CMD_PACKET)
    if (this.data_end === this.data_length)
      this.status_reg = ATA_SR_DRDY | ATA_SR_DSC, this.sector_count_reg = this.sector_count_reg & -8 | 3, this.push_irq();
    else {
      this.status_reg = ATA_SR_DRDY | ATA_SR_DSC | ATA_SR_DRQ, this.sector_count_reg = this.sector_count_reg & -8 | 2, this.push_irq();
      var byte_count = this.lba_high_reg << 8 & 65280 | this.lba_mid_reg & 255;
      this.data_end + byte_count > this.data_length ? (this.lba_mid_reg = this.data_length - this.data_end & 255, this.lba_high_reg = this.data_length - this.data_end >> 8 & 255, this.data_end = this.data_length) : this.data_end += byte_count, LOG_DETAILS & LOG_DETAIL_RW && (this.name + "" + h(this.data_end), 32768, void 0);
    }
  else if (this.error_reg = 0, this.data_pointer >= this.data_length)
    this.status_reg = ATA_SR_DRDY | ATA_SR_DSC;
  else {
    if (this.current_command === ATA_CMD_READ_MULTIPLE || this.current_command === ATA_CMD_READ_MULTIPLE_EXT) {
      var sector_count = Math.min(
        this.sectors_per_drq,
        (this.data_length - this.data_end) / 512
      );
      sector_count % 1;
    } else {
      this.current_command === ATA_CMD_READ_SECTORS || this.current_command;
      var sector_count = 1;
    }
    this.ata_advance(this.current_command, sector_count), this.data_end += 512 * sector_count, this.status_reg = ATA_SR_DRDY | ATA_SR_DSC | ATA_SR_DRQ, this.push_irq();
  }
};
IDEInterface.prototype.write_data_port = function(data, length) {
  if (this.data_pointer % length, this.data_pointer >= this.data_end)
    this.name + "" + h(data) + h(this.data_end) + h(this.data_pointer), 32768;
  else {
    var align = (this.data_end & 4095) === 0 ? 4095 : 255;
    LOG_DETAILS & LOG_DETAIL_RW && ((this.data_pointer + length & align) === 0 || this.data_end < 20) && (this.name + "" + h(data >>> 0) + h(this.data_end) + h(this.data_pointer), 32768, void 0), length === 1 ? this.data[this.data_pointer++] = data : length === 2 ? (this.data16[this.data_pointer >>> 1] = data, this.data_pointer += 2) : (this.data32[this.data_pointer >>> 2] = data, this.data_pointer += 4), this.data_pointer <= this.data_end, this.data_pointer === this.data_end && this.write_end();
  }
};
IDEInterface.prototype.write_data_port8 = function(data) {
  this.write_data_port(data, 1);
};
IDEInterface.prototype.write_data_port16 = function(data) {
  this.write_data_port(data, 2);
};
IDEInterface.prototype.write_data_port32 = function(data) {
  this.write_data_port(data, 4);
};
IDEInterface.prototype.write_end = function() {
  this.current_command === ATA_CMD_PACKET ? this.atapi_handle() : (LOG_DETAILS & LOG_DETAIL_RW && (this.name + "" + h(this.data_pointer) + h(this.data_length), 32768, void 0), this.data_pointer >= this.data_length ? this.do_write() : (this.current_command === ATA_CMD_WRITE_SECTORS || this.current_command === ATA_CMD_WRITE_SECTORS_EXT || this.current_command, "" + h(this.current_command), this.status_reg = ATA_SR_DRDY | ATA_SR_DSC | ATA_SR_DRQ, this.data_end += 512, this.push_irq()));
};
IDEInterface.prototype.ata_advance = function(cmd, sectors) {
  if (LOG_DETAILS & LOG_DETAIL_RW && (this.name + "" + sectors + this.sector_count_reg, 32768, void 0), this.sector_count_reg -= sectors, cmd === ATA_CMD_READ_SECTORS_EXT || cmd === ATA_CMD_READ_MULTIPLE || cmd === ATA_CMD_READ_DMA_EXT || cmd === ATA_CMD_WRITE_SECTORS_EXT || cmd === ATA_CMD_WRITE_MULTIPLE || cmd === ATA_CMD_WRITE_DMA_EXT) {
    var new_sector = sectors + this.get_lba48();
    this.lba_low_reg = new_sector & 255 | new_sector >> 16 & 65280, this.lba_mid_reg = new_sector >> 8 & 255, this.lba_high_reg = new_sector >> 16 & 255;
  } else if (this.is_lba) {
    var new_sector = sectors + this.get_lba28();
    this.lba_low_reg = new_sector & 255, this.lba_mid_reg = new_sector >> 8 & 255, this.lba_high_reg = new_sector >> 16 & 255, this.head = this.head & -16 | new_sector & 15;
  } else {
    var new_sector = sectors + this.get_chs(), c = new_sector / (this.head_count * this.sectors_per_track) | 0;
    this.lba_mid_reg = c & 255, this.lba_high_reg = c >> 8 & 255, this.head = (new_sector / this.sectors_per_track | 0) % this.head_count & 15, this.lba_low_reg = new_sector % this.sectors_per_track + 1 & 255, this.get_chs();
  }
};
IDEInterface.prototype.ata_read_sectors = function(cmd) {
  var is_lba48 = cmd === ATA_CMD_READ_SECTORS_EXT || cmd === ATA_CMD_READ_MULTIPLE, count = this.get_count(is_lba48), lba = this.get_lba(is_lba48), is_single = cmd === ATA_CMD_READ_SECTORS || cmd === ATA_CMD_READ_SECTORS_EXT, byte_count = count * this.sector_size, start = lba * this.sector_size;
  LOG_DETAILS & LOG_DETAIL_RW && (this.name + "" + h(cmd) + (this.is_lba ? "lba" : "chs") + h(lba) + h(count) + h(byte_count), 32768, void 0), start + byte_count > this.buffer.byteLength ? (this.name + "", 32768, this.status_reg = 255, this.push_irq()) : (this.status_reg = ATA_SR_DRDY | ATA_SR_BSY, this.report_read_start(), this.read_buffer(start, byte_count, (data) => {
    LOG_DETAILS & LOG_DETAIL_RW && (this.name + "", 32768, void 0), this.data_set(data), this.status_reg = ATA_SR_DRDY | ATA_SR_DSC | ATA_SR_DRQ, this.data_end = is_single ? 512 : Math.min(byte_count, this.sectors_per_drq * 512), this.ata_advance(cmd, is_single ? 1 : Math.min(count, this.sectors_per_track)), this.push_irq(), this.report_read_end(byte_count);
  }));
};
IDEInterface.prototype.ata_read_sectors_dma = function(cmd) {
  var is_lba48 = cmd === ATA_CMD_READ_DMA_EXT, count = this.get_count(is_lba48), lba = this.get_lba(is_lba48), byte_count = count * this.sector_size, start = lba * this.sector_size;
  if (LOG_DETAILS & LOG_DETAIL_RW_DMA && (this.name + "" + h(lba) + h(count) + h(byte_count), 32768, void 0), start + byte_count > this.buffer.byteLength) {
    this.name + "", 32768, this.status_reg = 255, this.push_irq();
    return;
  }
  this.status_reg = ATA_SR_DRDY | ATA_SR_DSC | ATA_SR_DRQ, this.channel.dma_status |= 1;
};
IDEInterface.prototype.do_ata_read_sectors_dma = function() {
  var cmd = this.current_command, is_lba48 = cmd === ATA_CMD_READ_DMA_EXT, count = this.get_count(is_lba48), lba = this.get_lba(is_lba48), byte_count = count * this.sector_size, start = lba * this.sector_size;
  lba < this.buffer.byteLength, this.report_read_start();
  var orig_prdt_start = this.channel.prdt_addr;
  this.read_buffer(start, byte_count, (data) => {
    LOG_DETAILS & LOG_DETAIL_RW_DMA && (this.name + "", 32768, void 0);
    var prdt_start = this.channel.prdt_addr, offset = 0;
    do {
      var prd_addr = this.cpu.read32s(prdt_start), prd_count = this.cpu.read16(prdt_start + 4), end = this.cpu.read8(prdt_start + 7) & 128;
      prd_count || (prd_count = 65536, LOG_DETAILS & LOG_DETAIL_RW_DMA && (this.name + "", 32768, void 0)), LOG_DETAILS & LOG_DETAIL_RW_DMA && (this.name + "" + h(prd_addr) + h(prd_count), 32768, void 0), this.cpu.write_blob(data.subarray(offset, offset + prd_count), prd_addr), offset += prd_count, prdt_start += 8;
    } while (!end);
    this.ata_advance(this.current_command, count), this.status_reg = ATA_SR_DRDY | ATA_SR_DSC, this.channel.dma_status &= -2, this.current_command = -1, this.report_read_end(byte_count), this.push_irq();
  });
};
IDEInterface.prototype.ata_write_sectors = function(cmd) {
  var is_lba48 = cmd === ATA_CMD_WRITE_SECTORS_EXT || cmd === ATA_CMD_WRITE_MULTIPLE, count = this.get_count(is_lba48), lba = this.get_lba(is_lba48), is_single = cmd === ATA_CMD_WRITE_SECTORS || cmd === ATA_CMD_WRITE_SECTORS_EXT, byte_count = count * this.sector_size, start = lba * this.sector_size;
  LOG_DETAILS & LOG_DETAIL_RW && (this.name + "" + h(lba) + (this.is_lba ? "lba" : "chs") + h(count) + h(byte_count), 32768, void 0), start + byte_count > this.buffer.byteLength ? (this.name + "", 32768, this.status_reg = 255, this.push_irq()) : (this.status_reg = ATA_SR_DRDY | ATA_SR_DSC | ATA_SR_DRQ, this.data_allocate_noclear(byte_count), this.data_end = is_single ? 512 : Math.min(byte_count, this.sectors_per_drq * 512), this.write_dest = start);
};
IDEInterface.prototype.ata_write_sectors_dma = function(cmd) {
  var is_lba48 = cmd === ATA_CMD_WRITE_DMA_EXT, count = this.get_count(is_lba48), lba = this.get_lba(is_lba48), byte_count = count * this.sector_size, start = lba * this.sector_size;
  if (LOG_DETAILS & LOG_DETAIL_RW_DMA && (this.name + "" + h(lba) + h(count) + h(byte_count), 32768, void 0), start + byte_count > this.buffer.byteLength) {
    this.name + "", 32768, this.status_reg = 255, this.push_irq();
    return;
  }
  this.status_reg = ATA_SR_DRDY | ATA_SR_DSC | ATA_SR_DRQ, this.channel.dma_status |= 1;
};
IDEInterface.prototype.do_ata_write_sectors_dma = function() {
  var cmd = this.current_command, is_lba48 = cmd === ATA_CMD_WRITE_DMA_EXT, count = this.get_count(is_lba48), lba = this.get_lba(is_lba48), byte_count = count * this.sector_size, start = lba * this.sector_size, prdt_start = this.channel.prdt_addr, offset = 0;
  LOG_DETAILS & LOG_DETAIL_RW_DMA && (this.name + "" + h(prdt_start, 8), 32768, void 0);
  let buffer = new Uint8Array(byte_count);
  do {
    var prd_addr = this.cpu.read32s(prdt_start), prd_count = this.cpu.read16(prdt_start + 4), end = this.cpu.read8(prdt_start + 7) & 128;
    prd_count || (prd_count = 65536, this.name + "", 32768, void 0), LOG_DETAILS & LOG_DETAIL_RW_DMA && (this.name + "" + h(prd_addr) + h(prd_count), 32768, void 0);
    var slice = this.cpu.read_blob(prd_addr, prd_count);
    slice.length, buffer.set(slice, offset), offset += prd_count, prdt_start += 8;
  } while (!end);
  buffer.length, this.buffer.set(start, buffer, () => {
    LOG_DETAILS & LOG_DETAIL_RW_DMA && (this.name + "", 32768, void 0), this.ata_advance(this.current_command, count), this.status_reg = ATA_SR_DRDY | ATA_SR_DSC, this.push_irq(), this.channel.dma_status &= -2, this.current_command = -1;
  }), this.report_write(byte_count);
};
IDEInterface.prototype.get_chs = function() {
  var c = this.lba_mid_reg & 255 | this.lba_high_reg << 8 & 65280, h2 = this.head, s = this.lba_low_reg & 255;
  return LOG_DETAILS & LOG_DETAIL_CHS && (this.name + "" + c + h2 + s, 32768, void 0), (c * this.head_count + h2) * this.sectors_per_track + s - 1;
};
IDEInterface.prototype.get_lba28 = function() {
  return this.lba_low_reg & 255 | this.lba_mid_reg << 8 & 65280 | this.lba_high_reg << 16 & 16711680 | (this.head & 15) << 24;
};
IDEInterface.prototype.get_lba48 = function() {
  return (this.lba_low_reg & 255 | this.lba_mid_reg << 8 & 65280 | this.lba_high_reg << 16 & 16711680 | this.lba_low_reg >> 8 << 24 & 4278190080) >>> 0;
};
IDEInterface.prototype.get_lba = function(is_lba48) {
  return is_lba48 ? this.get_lba48() : this.is_lba ? this.get_lba28() : this.get_chs();
};
IDEInterface.prototype.get_count = function(is_lba48) {
  if (is_lba48) {
    var count = this.sector_count_reg;
    return count === 0 && (count = 65536), count;
  } else {
    var count = this.sector_count_reg & 255;
    return count === 0 && (count = 256), count;
  }
};
IDEInterface.prototype.create_identify_packet = function() {
  let cylinder_count = Math.min(16383, this.cylinder_count), strcpy_be16 = (out_buffer, ofs16, len16, str) => {
    let ofs8 = ofs16 << 1, len8 = len16 << 1, end8 = ofs8 + len8;
    out_buffer.fill(32, ofs8, len8);
    for (let i_str = 0; i_str < str.length && ofs8 < end8; i_str++)
      i_str & 1 ? (out_buffer[ofs8] = str.charCodeAt(i_str), ofs8 += 2) : out_buffer[ofs8 + 1] = str.charCodeAt(i_str);
  }, general_cfg = this.is_atapi ? 34112 : 64, multiword_dma_mode = this.current_command === ATA_CMD_PACKET ? 0 : 1031, major_version = 0, feat_82 = this.is_atapi ? 16928 : 16384, feat_83 = this.is_atapi ? 20480 : 29696, feat_84 = (this.is_atapi, 16384);
  this.data.fill(0, 0, 512), this.data_set([
    // 0: General configuration
    general_cfg & 255,
    general_cfg >> 8 & 255,
    // 1: Number of cylinders
    cylinder_count & 255,
    cylinder_count >> 8 & 255,
    // 2: reserved
    0,
    0,
    // 3: Number of heads
    this.head_count & 255,
    this.head_count >> 8 & 255,
    // 4: Number of unformatted bytes per track
    this.sectors_per_track / 512 & 255,
    this.sectors_per_track / 512 >> 8 & 255,
    // 5: Number of unformatted bytes per sector
    0,
    2,
    // 6: Number of sectors per track
    this.sectors_per_track & 255,
    this.sectors_per_track >> 8 & 255,
    // 7-9: Vendor-unique
    0,
    0,
    0,
    0,
    0,
    0,
    // 10-19: Serial number (20 ASCII characters, filled below)
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    // 20: Buffer type
    3,
    0,
    // 21: Buffer size in 512 byte increments
    0,
    2,
    // 22: Number of ECC bytes avail on read/write long cmds
    4,
    0,
    // 23-26: Firmware revision (8 ASCII characters, filled below)
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    // 27-46: Model number (40 ASCII characters, filled below)
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    // 47: Max. number of sectors per interrupt on read/write multiple commands (1st byte) and Vendor-unique (2nd)
    128,
    0,
    // 48: Indicates whether can perform doubleword I/O (1st byte) [0: no, 1: yes]
    1,
    0,
    // 49: Vendor-unique (1st byte) and Capabilities (2nd) [2: Only LBA, 3: LBA and DMA]
    0,
    2,
    // 50: reserved
    0,
    0,
    // 51: PIO data transfer cycle timing mode
    0,
    2,
    // 52: DMA data transfer cycle timing mode
    0,
    2,
    // 53: Indicates whether fields 54-58 are valid (1st byte) [0: no, 1: yes]
    7,
    0,
    // 54: Number of current cylinders
    cylinder_count & 255,
    cylinder_count >> 8 & 255,
    // 55: Number of current heads
    this.head_count & 255,
    this.head_count >> 8 & 255,
    // 56: Number of current sectors per track
    this.sectors_per_track,
    0,
    // 57-58: Current capacity in sectors
    this.sector_count & 255,
    this.sector_count >> 8 & 255,
    this.sector_count >> 16 & 255,
    this.sector_count >> 24 & 255,
    // 59:  Multiple sector setting
    0,
    0,
    // 60-61: Total number of user addressable sectors (LBA mode only)
    this.sector_count & 255,
    this.sector_count >> 8 & 255,
    this.sector_count >> 16 & 255,
    this.sector_count >> 24 & 255,
    // 62: Single word DMA transfer mode
    0,
    0,
    // 63: Multiword DMA transfer mode (DMA supported mode, DMA selected mode)
    multiword_dma_mode & 255,
    multiword_dma_mode >> 8 & 255,
    // 64: PIO modes supported
    0,
    0,
    // 65-68: fields related to cycle-time
    30,
    0,
    30,
    0,
    30,
    0,
    30,
    0,
    // 69-74: reserved
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    // 75: Queue depth
    0,
    0,
    // 76-79: reserved
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    // 80: Major version number
    major_version & 255,
    major_version >> 8 & 255,
    // 81: Minor version number
    0,
    0,
    // 82: Command set supported
    feat_82 & 255,
    feat_82 >> 8 & 255,
    // 83: Command set supported
    feat_83 & 255,
    feat_83 >> 8 & 255,
    // 84: Command set/feature supported extension
    feat_84 & 255,
    feat_84 >> 8 & 255,
    // 85: Command set/feature enabled (copy of 82)
    feat_82 & 255,
    feat_82 >> 8 & 255,
    // 86: Command set/feature enabled (copy of 83)
    feat_83 & 255,
    feat_83 >> 8 & 255,
    // 87: Command set/feature default (copy of 84)
    feat_84 & 255,
    feat_84 >> 8 & 255,
    // 88: DMA related field
    0,
    0,
    // 89: Time required for security erase unit completion
    0,
    0,
    // 90: Time required for Enhanced security erase completion
    0,
    0,
    // 91: Current advanced power management value
    0,
    0,
    // 92: Master Password Revision Code
    0,
    0,
    // 93: Hardware reset result
    1,
    96,
    // 94: Acoustic management value
    0,
    0,
    // 95-99: reserved
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    // 100-101: Maximum user LBA for 48-bit Address feature set.
    this.sector_count & 255,
    this.sector_count >> 8 & 255,
    this.sector_count >> 16 & 255,
    this.sector_count >> 24 & 255
  ]), strcpy_be16(this.data, 10, 10, `8086-86${this.channel_nr}${this.interface_nr}`), strcpy_be16(this.data, 23, 4, "1.00"), strcpy_be16(this.data, 27, 20, this.is_atapi ? "v86 ATAPI CD-ROM" : "v86 ATA HD"), this.data_length = 512, this.data_end = 512;
};
IDEInterface.prototype.data_allocate = function(len) {
  this.data_allocate_noclear(len), this.data32.fill(0, 0, len + 3 >> 2);
};
IDEInterface.prototype.data_allocate_noclear = function(len) {
  this.data.length < len && (this.data = new Uint8Array(len + 3 & -4), this.data16 = new Uint16Array(this.data.buffer), this.data32 = new Int32Array(this.data.buffer)), this.data_length = len, this.data_pointer = 0;
};
IDEInterface.prototype.data_set = function(data) {
  this.data_allocate_noclear(data.length), this.data.set(data);
};
IDEInterface.prototype.report_read_start = function() {
  this.bus.send("ide-read-start");
};
IDEInterface.prototype.report_read_end = function(byte_count) {
  let sector_count = byte_count / this.sector_size | 0;
  this.bus.send("ide-read-end", [this.channel_nr, byte_count, sector_count]);
};
IDEInterface.prototype.report_write = function(byte_count) {
  let sector_count = byte_count / this.sector_size | 0;
  this.bus.send("ide-write-end", [this.channel_nr, byte_count, sector_count]);
};
IDEInterface.prototype.read_buffer = function(start, length, callback) {
  let id = this.last_io_id++, abort = new AbortController();
  this.in_progress_io_ids.set(id, abort), this.buffer.get(start, length, (data) => {
    if (this.cancelled_io_ids.delete(id)) {
      this.in_progress_io_ids.has(id);
      return;
    }
    let removed = this.in_progress_io_ids.delete(id);
    callback(data);
  }, { signal: abort.signal });
};
IDEInterface.prototype.cancel_io_operations = function() {
  for (let [id, abort] of this.in_progress_io_ids)
    this.cancelled_io_ids.add(id), abort.abort();
  this.in_progress_io_ids.clear();
};
IDEInterface.prototype.get_state = function() {
  var state = [];
  return state[0] = this.sector_count_reg, state[1] = this.cylinder_count, state[2] = this.lba_high_reg, state[3] = this.lba_mid_reg, state[4] = this.data_pointer, state[5] = 0, state[6] = 0, state[7] = 0, state[8] = 0, state[9] = this.device_reg, state[10] = this.error_reg, state[11] = this.head, state[12] = this.head_count, state[13] = this.is_atapi, state[14] = this.is_lba, state[15] = this.features_reg, state[16] = this.data, state[17] = this.data_length, state[18] = this.lba_low_reg, state[19] = this.sector_count, state[20] = this.sector_size, state[21] = this.sectors_per_drq, state[22] = this.sectors_per_track, state[23] = this.status_reg, state[24] = this.write_dest, state[25] = this.current_command, state[26] = this.data_end, state[27] = this.current_atapi_command, state[28] = this.buffer, state;
};
IDEInterface.prototype.set_state = function(state) {
  this.sector_count_reg = state[0], this.cylinder_count = state[1], this.lba_high_reg = state[2], this.lba_mid_reg = state[3], this.data_pointer = state[4], this.device_reg = state[9], this.error_reg = state[10], this.head = state[11], this.head_count = state[12], this.is_atapi = state[13], this.is_lba = state[14], this.features_reg = state[15], this.data = state[16], this.data_length = state[17], this.lba_low_reg = state[18], this.sector_count = state[19], this.sector_size = state[20], this.sectors_per_drq = state[21], this.sectors_per_track = state[22], this.status_reg = state[23], this.write_dest = state[24], this.current_command = state[25], this.data_end = state[26], this.current_atapi_command = state[27], this.data16 = new Uint16Array(this.data.buffer), this.data32 = new Int32Array(this.data.buffer), this.buffer && this.buffer.set_state(state[28]), this.drive_connected = this.is_atapi || this.buffer, this.medium_changed = MEDIUM_CHANGED_NONE;
};

// src/ahci.js
var AHCI_MEM_ADDRESS = 4271898624, AHCI_MEM_SIZE = 131072, PORT_COUNT = 4, SLOT_COUNT = 32, SECTOR_SIZE2 = 512, TRANSFER_PIECE_SIZE = 1048576, HBA_CAP = 0, HBA_GHC = 4, HBA_IS = 8, HBA_PI = 12, HBA_VS = 16, HBA_CAP2 = 36, HBA_PORTS = 256, HBA_PORT_SIZE = 128, CAP = PORT_COUNT - 1 | SLOT_COUNT - 1 << 8 | 1 << 18 | 2 << 20, VERSION_1_3 = 66304, GHC_HR = 1, GHC_IE = 2, GHC_AE = 1 << 31, PORT_CLB = 0, PORT_FB = 8, PORT_IS = 16, PORT_IE = 20, PORT_CMD = 24, PORT_TFD = 32, PORT_SIG = 36, PORT_SSTS = 40, PORT_SCTL = 44, PORT_SERR = 48, PORT_SACT = 52, PORT_CI = 56, CMD_ST = 1, CMD_SUD = 2, CMD_POD = 4, CMD_FRE = 16, CMD_FR = 16384, CMD_CR = 32768, CMD_WRITABLE = CMD_ST | CMD_SUD | CMD_POD | CMD_FRE, IS_DHRS = 1, IS_PSS = 2, IS_TFES = 1 << 30, SIG_ATA = 257, SSTS_PRESENT = 291, ATA_SR_DRDY2 = 64, ATA_SR_DSC2 = 16, ATA_SR_ERR2 = 1, ATA_ER_ABRT2 = 4, ATA_ER_IDNF = 16, FIS_TYPE_REG_H2D = 39, FIS_TYPE_REG_D2H = 52, FIS_TYPE_PIO_SETUP = 95, RFIS_PIO_SETUP = 32, RFIS_D2H = 64, ATA_CMD_READ_DMA2 = 200, ATA_CMD_READ_DMA_EXT2 = 37, ATA_CMD_WRITE_DMA2 = 202, ATA_CMD_WRITE_DMA_EXT2 = 53, ATA_CMD_READ_SECTORS2 = 32, ATA_CMD_READ_SECTORS_EXT2 = 36, ATA_CMD_WRITE_SECTORS2 = 48, ATA_CMD_WRITE_SECTORS_EXT2 = 52, ATA_CMD_FLUSH_CACHE2 = 231, ATA_CMD_FLUSH_CACHE_EXT2 = 234, ATA_CMD_IDENTIFY = 236, ATA_CMD_SET_FEATURES2 = 239, ATA_CMD_READ_VERIFY = 64, ATA_CMD_READ_VERIFY_EXT = 66, ATA_CMD_STANDBY_IMMEDIATE2 = 224, ATA_CMD_IDLE_IMMEDIATE2 = 225, ATA_CMD_CHECK_POWER_MODE = 229, ATA_CMD_INIT_DEVICE_PARAMETERS = 145, ATA_CMD_RECALIBRATE = 16;
function AHCIController(cpu, disks) {
  this.cpu = cpu, this.name = "ahci", disks.length <= PORT_COUNT, this.ghc = GHC_AE, this.interrupt_status = 0, this.ports = [];
  for (let i = 0; i < PORT_COUNT; i++)
    this.ports.push(new AHCIPort(this, i, disks[i]));
  this.pci_id = 248, this.pci_space = [
    // 8086:2922, memory space and bus master enabled
    134,
    128,
    34,
    41,
    6,
    0,
    0,
    0,
    // revision, AHCI 1.0 programming interface, SATA, mass storage
    2,
    1,
    6,
    1,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    // BAR5: the HBA registers
    0,
    0,
    0,
    0,
    AHCI_MEM_ADDRESS & 255,
    AHCI_MEM_ADDRESS >> 8 & 255,
    AHCI_MEM_ADDRESS >> 16 & 255,
    AHCI_MEM_ADDRESS >>> 24,
    0,
    0,
    0,
    0,
    134,
    128,
    34,
    41,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    1,
    0,
    0
  ], this.pci_bars = [void 0, void 0, void 0, void 0, void 0, { size: AHCI_MEM_SIZE }];
  let offset = (addr) => (addr >>> 0) - AHCI_MEM_ADDRESS;
  cpu.io.mmap_register(
    AHCI_MEM_ADDRESS,
    AHCI_MEM_SIZE,
    (addr) => this.read32(offset(addr) & -4) >>> 8 * (addr & 3) & 255,
    (addr, value) => {
      let shift = 8 * (addr & 3), register = offset(addr) & -4;
      this.write32(register, this.read32(register) & ~(255 << shift) | value << shift);
    },
    (addr) => this.read32(offset(addr)),
    (addr, value) => this.write32(offset(addr), value),
    // A write to a register of a port can run the commands that wait (a start of the port,
    // a command that is issued) and can send the guest a FIS (a reset of the link): those
    // read their tables in guest memory and copy data
    (addr) => {
      let port = offset(addr) >= HBA_PORTS && this.ports[offset(addr) - HBA_PORTS >> 7];
      if (!port) return;
      let issues = (offset(addr) & HBA_PORT_SIZE - 1 & -4) === PORT_CI;
      return (need, value) => port.command_guest_memory(need, issues ? value << 8 * (addr & 3) : 0);
    }
  ), cpu.devices.pci.register_device(this);
}
AHCIController.prototype.read32 = function(offset) {
  if (offset >= HBA_PORTS) {
    let port = this.ports[offset - HBA_PORTS >> 7];
    return port ? port.read(offset & HBA_PORT_SIZE - 1) : 0;
  }
  switch (offset) {
    case HBA_CAP:
      return CAP;
    case HBA_GHC:
      return this.ghc;
    case HBA_IS:
      return this.interrupt_status;
    case HBA_PI:
      return (1 << PORT_COUNT) - 1;
    case HBA_VS:
      return VERSION_1_3;
    case HBA_CAP2:
      return 0;
    default:
      return "" + h(offset), 32768, 0;
  }
};
AHCIController.prototype.write32 = function(offset, value) {
  if (offset >= HBA_PORTS) {
    let port = this.ports[offset - HBA_PORTS >> 7];
    port && port.write(offset & HBA_PORT_SIZE - 1, value);
    return;
  }
  switch (offset) {
    case HBA_GHC:
      value & GHC_HR ? (this.ghc = GHC_AE, this.interrupt_status = 0, this.ports.forEach((port) => port.reset())) : this.ghc = GHC_AE | value & GHC_IE, this.update_irq();
      break;
    case HBA_IS:
      this.interrupt_status &= ~value, this.update_irq();
      break;
    default:
      "" + h(offset) + h(value >>> 0), 32768;
  }
};
AHCIController.prototype.update_irq = function() {
  for (let port of this.ports)
    port.interrupt_status & port.interrupt_enable && (this.interrupt_status |= 1 << port.index);
  this.interrupt_status && this.ghc & GHC_IE ? this.cpu.devices.pci.raise_irq(this.pci_id) : this.cpu.devices.pci.lower_irq(this.pci_id);
};
AHCIController.prototype.get_state = function() {
  return [this.ghc, this.interrupt_status, this.ports.map((port) => port.get_state())];
};
AHCIController.prototype.set_state = function(state) {
  this.ghc = state[0], this.interrupt_status = state[1], this.ports.forEach((port, i) => port.set_state(state[2][i]));
};
function AHCIPort(controller, index, disk) {
  this.controller = controller, this.cpu = controller.cpu, this.index = index, this.disk = disk, this.sector_count = disk ? Math.floor(disk.byteLength / SECTOR_SIZE2) : 0, this.running = !1, this.commands_cancelled = 0, this.command_list_base = 0, this.fis_base = 0, this.reset();
}
AHCIPort.prototype.reset = function() {
  this.cancel_commands(), this.interrupt_status = 0, this.interrupt_enable = 0, this.command = CMD_SUD | CMD_POD, this.sata_control = 0, this.sata_error = 0, this.task_file = this.disk ? ATA_SR_DRDY2 | ATA_SR_DSC2 : 127;
};
AHCIPort.prototype.read = function(offset) {
  switch (offset) {
    case PORT_CLB:
      return this.command_list_base;
    case PORT_FB:
      return this.fis_base;
    case PORT_IS:
      return this.interrupt_status;
    case PORT_IE:
      return this.interrupt_enable;
    case PORT_CMD:
      return this.command;
    case PORT_TFD:
      return this.task_file;
    case PORT_SIG:
      return this.disk ? SIG_ATA : -1;
    case PORT_SSTS:
      return this.disk ? SSTS_PRESENT : 0;
    case PORT_SCTL:
      return this.sata_control;
    case PORT_SERR:
      return this.sata_error;
    case PORT_SACT:
      return this.sata_active;
    case PORT_CI:
      return this.command_issue;
    // the upper halves of the 64-bit addresses and the unused registers
    default:
      return 0;
  }
};
AHCIPort.prototype.write = function(offset, value) {
  switch (offset) {
    case PORT_CLB:
      this.command_list_base = value & -1024;
      break;
    case PORT_FB:
      this.fis_base = value & -256;
      break;
    case PORT_IS:
      this.interrupt_status &= ~value, this.controller.update_irq();
      break;
    case PORT_IE:
      this.interrupt_enable = value, this.controller.update_irq();
      break;
    case PORT_CMD:
      this.command & CMD_ST && !(value & CMD_ST) && this.cancel_commands(), this.command = value & CMD_WRITABLE | (value & CMD_ST ? CMD_CR : 0) | (value & CMD_FRE ? CMD_FR : 0), this.run_next_command();
      break;
    case PORT_SCTL:
      (this.sata_control & 15) === 1 && (value & 15) === 0 && this.disk && (this.task_file = ATA_SR_DRDY2 | ATA_SR_DSC2, this.send_d2h_fis(ATA_SR_DRDY2 | ATA_SR_DSC2, 1)), this.sata_control = value;
      break;
    case PORT_SERR:
      this.sata_error &= ~value;
      break;
    case PORT_SACT:
      this.sata_active |= value;
      break;
    case PORT_CI:
      this.command_issue |= value, this.run_next_command();
      break;
  }
};
AHCIPort.prototype.cancel_commands = function() {
  this.commands_cancelled++, this.running = !1, this.command_issue = 0, this.sata_active = 0;
};
AHCIPort.prototype.run_next_command = function() {
  if (this.running || !(this.command & CMD_ST) || !this.command_issue)
    return;
  let slot = Math.clz32(this.command_issue & -this.command_issue) ^ 31, header_addr = this.command_list_base + slot * 32, header = this.cpu.read32s(header_addr), table_addr = this.cpu.read32s(header_addr + 8), fis = this.cpu.read_blob(table_addr, 20), prdt_length = header >>> 16;
  if (this.command = this.command & -7937 | slot << 8, fis[0] !== FIS_TYPE_REG_H2D || !(fis[1] & 128)) {
    this.finish(slot, header_addr, 0, 0);
    return;
  }
  let command = fis[2], is_ext = command === ATA_CMD_READ_DMA_EXT2 || command === ATA_CMD_WRITE_DMA_EXT2 || command === ATA_CMD_READ_SECTORS_EXT2 || command === ATA_CMD_WRITE_SECTORS_EXT2, lba = is_ext ? fis[4] + fis[5] * 256 + fis[6] * 65536 + fis[8] * 16777216 + fis[9] * 4294967296 : fis[4] | fis[5] << 8 | fis[6] << 16 | (fis[7] & 15) << 24, count = is_ext ? fis[12] | fis[13] << 8 || 65536 : fis[12] || 256;
  if ("" + this.index + h(command, 2) + h(lba) + h(count), 32768, !this.disk) {
    this.finish(slot, header_addr, 0, ATA_ER_ABRT2);
    return;
  }
  switch (command) {
    case ATA_CMD_IDENTIFY: {
      let length = this.write_to_prdt(table_addr, prdt_length, this.identify());
      this.send_pio_setup_fis(length), this.finish(slot, header_addr, length, 0);
      break;
    }
    case ATA_CMD_READ_DMA2:
    case ATA_CMD_READ_DMA_EXT2:
    case ATA_CMD_READ_SECTORS2:
    case ATA_CMD_READ_SECTORS_EXT2:
    case ATA_CMD_WRITE_DMA2:
    case ATA_CMD_WRITE_DMA_EXT2:
    case ATA_CMD_WRITE_SECTORS2:
    case ATA_CMD_WRITE_SECTORS_EXT2: {
      let is_write = command === ATA_CMD_WRITE_DMA2 || command === ATA_CMD_WRITE_DMA_EXT2 || command === ATA_CMD_WRITE_SECTORS2 || command === ATA_CMD_WRITE_SECTORS_EXT2, regions = this.prdt_entries(table_addr, prdt_length), byte_count = count * SECTOR_SIZE2;
      lba + count > this.sector_count ? this.finish(slot, header_addr, 0, ATA_ER_IDNF) : regions.reduce((sum, region) => sum + region.length, 0) < byte_count ? this.finish(slot, header_addr, 0, ATA_ER_ABRT2) : this.transfer(slot, header_addr, regions, lba * SECTOR_SIZE2, byte_count, is_write);
      break;
    }
    case ATA_CMD_FLUSH_CACHE2:
    case ATA_CMD_FLUSH_CACHE_EXT2:
    case ATA_CMD_SET_FEATURES2:
    case ATA_CMD_READ_VERIFY:
    case ATA_CMD_READ_VERIFY_EXT:
    case ATA_CMD_STANDBY_IMMEDIATE2:
    case ATA_CMD_IDLE_IMMEDIATE2:
    case ATA_CMD_CHECK_POWER_MODE:
    case ATA_CMD_INIT_DEVICE_PARAMETERS:
    case ATA_CMD_RECALIBRATE:
      this.finish(slot, header_addr, 0, 0);
      break;
    default:
      "" + this.index + h(command, 2), 32768, this.finish(slot, header_addr, 0, ATA_ER_ABRT2);
  }
};
AHCIPort.prototype.transfer = function(slot, header_addr, regions, disk_offset, byte_count, is_write) {
  let cancelled = this.commands_cancelled, done = 0, region = 0, region_offset = 0, for_each_region = (count, f) => {
    for (; count > 0; ) {
      let piece = Math.min(count, regions[region].length - region_offset);
      f(regions[region].addr + region_offset, piece), count -= piece, region_offset += piece, region_offset === regions[region].length && (region++, region_offset = 0);
    }
  }, next = () => {
    if (cancelled !== this.commands_cancelled)
      return;
    if (done === byte_count) {
      this.running = !1, this.finish(slot, header_addr, byte_count, 0);
      return;
    }
    let count = Math.min(TRANSFER_PIECE_SIZE, byte_count - done), offset = disk_offset + done;
    if (done += count, is_write) {
      let data = new Uint8Array(count), at = 0;
      for_each_region(count, (addr, piece) => {
        data.set(this.cpu.read_blob(addr, piece), at), at += piece;
      }), this.disk.set(offset, data, next);
    } else
      this.disk.get(offset, count, (data) => {
        if (cancelled !== this.commands_cancelled)
          return;
        let at = 0;
        for_each_region(count, (addr, piece) => {
          this.cpu.write_blob(data.subarray(at, at + piece), addr), at += piece;
        }), next();
      });
  };
  this.running = !0, next();
};
AHCIPort.prototype.finish = function(slot, header_addr, byte_count, error) {
  this.cpu.write32(header_addr + 4, byte_count), this.task_file = error ? ATA_SR_DRDY2 | ATA_SR_ERR2 | error << 8 : ATA_SR_DRDY2 | ATA_SR_DSC2, this.command_issue &= ~(1 << slot), this.send_d2h_fis(this.task_file & 255, error), error && (this.interrupt_status |= IS_TFES), this.controller.update_irq(), this.run_next_command();
};
AHCIPort.prototype.send_d2h_fis = function(status, error) {
  if (this.command & CMD_FRE) {
    let fis = new Uint8Array(20);
    fis[0] = FIS_TYPE_REG_D2H, fis[1] = 64, fis[2] = status, fis[3] = error, fis[12] = 1, this.cpu.write_blob(fis, this.fis_base + RFIS_D2H);
  }
  this.interrupt_status |= IS_DHRS, this.controller.update_irq();
};
AHCIPort.prototype.send_pio_setup_fis = function(length) {
  if (this.command & CMD_FRE) {
    let fis = new Uint8Array(20);
    fis[0] = FIS_TYPE_PIO_SETUP, fis[1] = 96, fis[2] = ATA_SR_DRDY2 | ATA_SR_DSC2 | 8, fis[15] = ATA_SR_DRDY2 | ATA_SR_DSC2, fis[16] = length & 255, fis[17] = length >> 8, this.cpu.write_blob(fis, this.fis_base + RFIS_PIO_SETUP);
  }
  this.interrupt_status |= IS_PSS;
};
AHCIPort.prototype.command_guest_memory = function(need, issued) {
  need(this.fis_base, 256);
  for (let slots = this.command_issue | issued, slot = 0; slot < 32; slot++) {
    let header_addr = this.command_list_base + slot * 32;
    if (!(slots >>> slot & 1) || !need(header_addr, 32)) continue;
    let table_addr = this.cpu.read32s(header_addr + 8), prdt_length = this.cpu.read32s(header_addr) >>> 16;
    if (need(table_addr, 128 + prdt_length * 16))
      for (let { addr, length } of this.prdt_entries(table_addr, prdt_length))
        need(addr, length);
  }
};
AHCIPort.prototype.prdt_entries = function(table_addr, prdt_length) {
  let entries = [];
  for (let i = 0; i < prdt_length; i++) {
    let entry_addr = table_addr + 128 + i * 16;
    entries.push({
      addr: this.cpu.read32s(entry_addr) >>> 0,
      length: (this.cpu.read32s(entry_addr + 12) & 4194303) + 1
    });
  }
  return entries;
};
AHCIPort.prototype.write_to_prdt = function(table_addr, prdt_length, data) {
  let offset = 0;
  for (let { addr, length } of this.prdt_entries(table_addr, prdt_length)) {
    let count = Math.min(length, data.length - offset);
    if (count <= 0)
      break;
    this.cpu.write_blob(data.subarray(offset, offset + count), addr), offset += count;
  }
  return offset;
};
AHCIPort.prototype.identify = function() {
  let data = new Uint16Array(256), set_string = (word, length, string) => {
    string = string.padEnd(2 * length);
    for (let i = 0; i < length; i++)
      data[word + i] = string.charCodeAt(2 * i) << 8 | string.charCodeAt(2 * i + 1);
  }, cylinders = Math.min(16383, Math.floor(this.sector_count / 1008)), sectors28 = Math.min(this.sector_count, 268435455);
  return data[0] = 64, data[1] = cylinders, data[3] = 16, data[6] = 63, set_string(10, 10, "STRATUM" + this.index), set_string(23, 4, "1.0"), set_string(27, 20, "Stratum SATA Disk"), data[47] = 32768, data[49] = 768, data[50] = 16384, data[53] = 6, data[60] = sectors28 & 65535, data[61] = sectors28 >>> 16, data[63] = 7, data[64] = 3, data[76] = 6, data[80] = 496, data[81] = 41, data[82] = 16384, data[83] = 29696, data[84] = 16384, data[85] = 16384, data[86] = 13312, data[87] = 16384, data[88] = 8255, data[93] = 0, data[100] = this.sector_count & 65535, data[101] = this.sector_count >>> 16 & 65535, data[102] = Math.floor(this.sector_count / 4294967296) & 65535, new Uint8Array(data.buffer);
};
AHCIPort.prototype.get_state = function() {
  return [
    this.command_list_base,
    this.fis_base,
    this.interrupt_status,
    this.interrupt_enable,
    this.command,
    this.sata_control,
    this.sata_error,
    this.sata_active,
    this.command_issue,
    this.task_file
  ];
};
AHCIPort.prototype.set_state = function(state) {
  this.command_list_base = state[0], this.fis_base = state[1], this.interrupt_status = state[2], this.interrupt_enable = state[3], this.command = state[4], this.sata_control = state[5], this.sata_error = state[6], this.sata_active = state[7], this.command_issue = state[8], this.task_file = state[9];
};

// src/virtio_net.js
var MTU_DEFAULT = 1500, VIRTIO_NET_F_MAC = 5, VIRTIO_NET_F_CTRL_VQ = 17, VIRTIO_NET_F_STATUS = 16, VIRTIO_NET_F_MQ = 22, VIRTIO_NET_F_CTRL_MAC_ADDR = 23, VIRTIO_NET_F_MTU = 3, VIRTIO_NET_CTRL_MQ_VQ_PAIRS_SET = 0, VIRTIO_NET_CTRL_MAC_ADDR_SET = 1;
function VirtioNet(cpu, bus, preserve_mac_from_state_image, mtu = MTU_DEFAULT) {
  this.bus = bus, this.id = cpu.devices.net ? 1 : 0, this.pairs = 1, this.status = 1, this.preserve_mac_from_state_image = preserve_mac_from_state_image, this.mac = new Uint8Array([
    0,
    34,
    21,
    Math.random() * 255 | 0,
    Math.random() * 255 | 0,
    Math.random() * 255 | 0
  ]), this.bus.send("net" + this.id + "-mac", format_mac(this.mac));
  let queues = [];
  for (let i = 0; i < this.pairs; ++i)
    queues.push({ size_supported: 1024, notify_offset: 0 }), queues.push({ size_supported: 1024, notify_offset: 1 });
  queues.push({
    size_supported: 16,
    notify_offset: 2
  }), this.virtio = new VirtIO(
    cpu,
    {
      name: "virtio-net",
      pci_id: 80,
      device_id: 4161,
      subsystem_device_id: 1,
      common: {
        initial_port: 51200,
        queues,
        features: [
          VIRTIO_NET_F_MAC,
          VIRTIO_NET_F_STATUS,
          VIRTIO_NET_F_MQ,
          VIRTIO_NET_F_MTU,
          VIRTIO_NET_F_CTRL_VQ,
          VIRTIO_NET_F_CTRL_MAC_ADDR,
          VIRTIO_F_VERSION_1
        ],
        on_driver_ok: () => {
        }
      },
      notification: {
        initial_port: 51456,
        single_handler: !1,
        handlers: [
          (queue_id) => {
          },
          (queue_id) => {
            let queue = this.virtio.queues[queue_id];
            for (; queue.has_request(); ) {
              let bufchain = queue.pop_request(), buffer = new Uint8Array(bufchain.length_readable);
              bufchain.get_next_blob(buffer), this.bus.send("net" + this.id + "-send", buffer.subarray(12)), this.bus.send("eth-transmit-end", [buffer.length - 12]), this.virtio.queues[queue_id].push_reply(bufchain);
            }
            this.virtio.queues[queue_id].flush_replies();
          },
          (queue_id) => {
            if (queue_id !== this.pairs * 2) {
              "" + queue_id;
              return;
            }
            let queue = this.virtio.queues[queue_id];
            for (; queue.has_request(); ) {
              let bufchain = queue.pop_request(), buffer = new Uint8Array(bufchain.length_readable);
              bufchain.get_next_blob(buffer);
              let parts = Unmarshall(["b", "b"], buffer, { offset: 0 }), xclass = parts[0], command = parts[1];
              switch (xclass << 8 | command) {
                case 1024 | VIRTIO_NET_CTRL_MQ_VQ_PAIRS_SET:
                  let data = Unmarshall(["h"], buffer, { offset: 2 });
                  data[0], this.Send(queue_id, bufchain, new Uint8Array([0]));
                  break;
                case 256 | VIRTIO_NET_CTRL_MAC_ADDR_SET:
                  this.mac = buffer.subarray(2, 8), this.Send(queue_id, bufchain, new Uint8Array([0])), this.bus.send("net" + this.id + "-mac", format_mac(this.mac));
                  break;
                default:
                  "" + xclass + command, this.Send(queue_id, bufchain, new Uint8Array([1]));
                  return;
              }
            }
          }
        ]
      },
      isr_status: {
        initial_port: 50944
      },
      device_specific: {
        initial_port: 50688,
        struct: [0, 1, 2, 3, 4, 5].map((v, k) => ({
          bytes: 1,
          name: "mac_" + k,
          read: () => this.mac[k],
          write: (data) => {
          }
        })).concat(
          [
            {
              bytes: 2,
              name: "status",
              read: () => this.status,
              write: (data) => {
              }
            },
            {
              bytes: 2,
              name: "max_pairs",
              read: () => this.pairs,
              write: (data) => {
              }
            },
            {
              bytes: 2,
              name: "mtu",
              read: () => mtu,
              write: (data) => {
              }
            }
          ]
        )
      }
    }
  ), this.bus.register("net" + this.id + "-receive", (data) => {
    this.bus.send("eth-receive-end", [data.length]);
    let with_header = new Uint8Array(12 + data.byteLength);
    new DataView(with_header.buffer, with_header.byteOffset, with_header.byteLength).setInt16(10, 1), with_header.set(data, 12);
    let queue = this.virtio.queues[0];
    if (queue.has_request()) {
      let bufchain = queue.pop_request();
      bufchain.set_next_blob(with_header), this.virtio.queues[0].push_reply(bufchain), this.virtio.queues[0].flush_replies();
    } else
      console.log("No buffer to write into!");
  }, this);
}
VirtioNet.prototype.get_state = function() {
  let state = [];
  return state[0] = this.virtio, state[1] = this.id, state[2] = this.mac, state;
};
VirtioNet.prototype.set_state = function(state) {
  this.virtio.set_state(state[0]), this.id = state[1], this.preserve_mac_from_state_image && (this.mac = state[2], this.bus.send("net" + this.id + "-mac", format_mac(this.mac)));
};
VirtioNet.prototype.reset = function() {
  this.virtio.reset();
};
VirtioNet.prototype.Send = function(queue_id, bufchain, blob) {
  bufchain.set_next_blob(blob), this.virtio.queues[queue_id].push_reply(bufchain), this.virtio.queues[queue_id].flush_replies();
};
VirtioNet.prototype.Ack = function(queue_id, bufchain) {
  this.virtio.queues[queue_id].push_reply(bufchain), this.virtio.queues[queue_id].flush_replies();
};

// src/browser/screen.js
var DEBUG_SCREEN_LAYERS = !1;
function ScreenAdapter(options, screen_fill_buffer) {
  let screen_container = options.container;
  this.screen_fill_buffer = screen_fill_buffer, console.assert(screen_container, "options.container must be provided");
  let MODE_TEXT = 0, MODE_GRAPHICAL = 1, MODE_GRAPHICAL_TEXT = 2, CHARACTER_INDEX = 0, FLAGS_INDEX = 1, BG_COLOR_INDEX = 2, FG_COLOR_INDEX = 3, TEXT_BUF_COMPONENT_SIZE = 4, FLAG_BLINKING = 1, FLAG_FONT_PAGE_B = 2;
  this.FLAG_BLINKING = FLAG_BLINKING, this.FLAG_FONT_PAGE_B = FLAG_FONT_PAGE_B;
  let graphic_screen = screen_container.getElementsByTagName("canvas")[0];
  graphic_screen || (graphic_screen = document.createElement("canvas"), screen_container.appendChild(graphic_screen));
  let graphic_context = graphic_screen.getContext("2d", { alpha: !1 }), text_screen = screen_container.getElementsByTagName("div")[0];
  text_screen || (text_screen = document.createElement("div"), screen_container.appendChild(text_screen));
  let cursor_element = document.createElement("div");
  var cursor_row, cursor_col, scale_x = options.scale !== void 0 ? options.scale : 1, scale_y = options.scale !== void 0 ? options.scale : 1, base_scale = 1, changed_rows, mode, text_mode_data, text_mode_width, text_mode_height, offscreen_context, offscreen_extra_context, font_context, font_image_data, font_is_visible = new Int8Array(8 * 256), font_height, font_width, font_width_9px, font_width_dbl, font_copy_8th_col, font_page_a = 0, font_page_b = 0, blink_visible, tm_last_update = 0, cursor_start, cursor_end, cursor_enabled, charmap = get_charmap(options.encoding), timer_id = 0, paused = !1;
  function number_as_color(n) {
    return n = n.toString(16), "#" + "0".repeat(6 - n.length) + n;
  }
  function render_font_bitmap(vga_bitmap) {
    let bitmap_width = font_width * 256, bitmap_height = font_height * 8, font_canvas = font_context ? font_context.canvas : null;
    (!font_canvas || font_canvas.width !== bitmap_width || font_canvas.height !== bitmap_height) && (font_canvas ? (font_canvas.width = bitmap_width, font_canvas.height = bitmap_height) : (font_canvas = new OffscreenCanvas(bitmap_width, bitmap_height), font_context = font_canvas.getContext("2d")), font_image_data = font_context.createImageData(bitmap_width, bitmap_height));
    let font_bitmap = font_image_data.data, i_dst = 0, is_visible, put_bit = font_width_dbl ? function(value) {
      is_visible = is_visible || value, font_bitmap[i_dst + 3] = value, font_bitmap[i_dst + 7] = value, i_dst += 8;
    } : function(value) {
      is_visible = is_visible || value, font_bitmap[i_dst + 3] = value, i_dst += 4;
    }, vga_inc_chr = 32 - font_height, dst_inc_row = bitmap_width * (font_height - 1) * 4, dst_inc_col = (font_width - bitmap_width * font_height) * 4, dst_inc_line = font_width * 255 * 4;
    for (let i_chr_all = 0, i_vga = 0; i_chr_all < 2048; ++i_chr_all, i_vga += vga_inc_chr, i_dst += dst_inc_col) {
      let i_chr = i_chr_all % 256;
      i_chr_all && !i_chr && (i_dst += dst_inc_row), is_visible = !1;
      for (let i_line = 0; i_line < font_height; ++i_line, ++i_vga, i_dst += dst_inc_line) {
        let line_bits = vga_bitmap[i_vga];
        for (let i_bit = 128; i_bit > 0; i_bit >>= 1)
          put_bit(line_bits & i_bit ? 255 : 0);
        font_width_9px && put_bit(font_copy_8th_col && i_chr >= 192 && i_chr <= 223 && line_bits & 1 ? 255 : 0);
      }
      font_is_visible[i_chr_all] = is_visible ? 1 : 0;
    }
    font_context.putImageData(font_image_data, 0, 0);
  }
  function render_changed_rows() {
    let font_canvas = font_context.canvas, offscreen_extra_canvas = offscreen_extra_context.canvas, txt_row_size = text_mode_width * TEXT_BUF_COMPONENT_SIZE, gfx_width = text_mode_width * font_width, row_extra_1_y = 0, row_extra_2_y = font_height;
    if (gfx_width === 0)
      return 0;
    let n_rows_rendered = 0;
    for (let row_i = 0, row_y = 0, txt_i = 0; row_i < text_mode_height; ++row_i, row_y += font_height) {
      if (!changed_rows[row_i]) {
        txt_i += txt_row_size;
        continue;
      }
      ++n_rows_rendered, offscreen_extra_context.clearRect(0, row_extra_2_y, gfx_width, font_height);
      let fg_rgba, fg_x, bg_rgba, bg_x;
      for (let col_x = 0; col_x < gfx_width; col_x += font_width, txt_i += TEXT_BUF_COMPONENT_SIZE) {
        let chr = text_mode_data[txt_i + CHARACTER_INDEX], chr_flags = text_mode_data[txt_i + FLAGS_INDEX], chr_bg_rgba = text_mode_data[txt_i + BG_COLOR_INDEX], chr_fg_rgba = text_mode_data[txt_i + FG_COLOR_INDEX], chr_font_page = chr_flags & FLAG_FONT_PAGE_B ? font_page_b : font_page_a, chr_visible = (!(chr_flags & FLAG_BLINKING) || blink_visible) && font_is_visible[(chr_font_page << 8) + chr];
        bg_rgba !== chr_bg_rgba && (bg_rgba !== void 0 && (offscreen_context.fillStyle = number_as_color(bg_rgba), offscreen_context.fillRect(bg_x, row_y, col_x - bg_x, font_height)), bg_rgba = chr_bg_rgba, bg_x = col_x), fg_rgba !== chr_fg_rgba && (fg_rgba !== void 0 && (offscreen_extra_context.fillStyle = number_as_color(fg_rgba), offscreen_extra_context.fillRect(fg_x, row_extra_1_y, col_x - fg_x, font_height)), fg_rgba = chr_fg_rgba, fg_x = col_x), chr_visible && offscreen_extra_context.drawImage(
          font_canvas,
          chr * font_width,
          chr_font_page * font_height,
          font_width,
          font_height,
          col_x,
          row_extra_2_y,
          font_width,
          font_height
        );
      }
      offscreen_extra_context.fillStyle = number_as_color(fg_rgba), offscreen_extra_context.fillRect(fg_x, row_extra_1_y, gfx_width - fg_x, font_height), offscreen_extra_context.globalCompositeOperation = "destination-in", offscreen_extra_context.drawImage(
        offscreen_extra_canvas,
        0,
        row_extra_2_y,
        gfx_width,
        font_height,
        0,
        row_extra_1_y,
        gfx_width,
        font_height
      ), offscreen_extra_context.globalCompositeOperation = "source-over", offscreen_context.fillStyle = number_as_color(bg_rgba), offscreen_context.fillRect(bg_x, row_y, gfx_width - bg_x, font_height), offscreen_context.drawImage(
        offscreen_extra_canvas,
        0,
        row_extra_1_y,
        gfx_width,
        font_height,
        0,
        row_y,
        gfx_width,
        font_height
      );
    }
    if (n_rows_rendered) {
      if (blink_visible && cursor_enabled && changed_rows[cursor_row]) {
        let cursor_txt_i = (cursor_row * text_mode_width + cursor_col) * TEXT_BUF_COMPONENT_SIZE, cursor_rgba = text_mode_data[cursor_txt_i + FG_COLOR_INDEX];
        offscreen_context.fillStyle = number_as_color(cursor_rgba), offscreen_context.fillRect(
          cursor_col * font_width,
          cursor_row * font_height + cursor_start,
          font_width,
          cursor_end - cursor_start + 1
        );
      }
      changed_rows.fill(0);
    }
    return n_rows_rendered;
  }
  function mark_blinking_rows_dirty() {
    let txt_row_size = text_mode_width * TEXT_BUF_COMPONENT_SIZE;
    for (let row_i = 0, txt_i = 0; row_i < text_mode_height; ++row_i) {
      if (changed_rows[row_i]) {
        txt_i += txt_row_size;
        continue;
      }
      for (let col_i = 0; col_i < text_mode_width; ++col_i, txt_i += TEXT_BUF_COMPONENT_SIZE)
        if (text_mode_data[txt_i + FLAGS_INDEX] & FLAG_BLINKING) {
          changed_rows[row_i] = 1, txt_i += txt_row_size - col_i * TEXT_BUF_COMPONENT_SIZE;
          break;
        }
    }
  }
  this.init = function() {
    cursor_element.classList.add("cursor"), cursor_element.style.position = "absolute", cursor_element.style.backgroundColor = "#ccc", cursor_element.style.width = "7px", cursor_element.style.display = "inline-block", this.set_mode(!1), this.set_size_text(80, 25), mode === MODE_GRAPHICAL_TEXT && this.set_size_graphical(720, 400, 720, 400), this.set_scale(scale_x, scale_y), this.timer();
  }, this.make_screenshot = function() {
    let image = new Image();
    if (mode === MODE_GRAPHICAL || mode === MODE_GRAPHICAL_TEXT)
      image.src = graphic_screen.toDataURL("image/png");
    else {
      let char_size = [9, 16], canvas = document.createElement("canvas");
      canvas.width = text_mode_width * char_size[0], canvas.height = text_mode_height * char_size[1];
      let context = canvas.getContext("2d");
      context.imageSmoothingEnabled = !1, context.font = window.getComputedStyle(text_screen).font, context.textBaseline = "top";
      for (let y = 0; y < text_mode_height; y++)
        for (let x = 0; x < text_mode_width; x++) {
          let index = (y * text_mode_width + x) * TEXT_BUF_COMPONENT_SIZE, character = text_mode_data[index + CHARACTER_INDEX], bg_color = text_mode_data[index + BG_COLOR_INDEX], fg_color = text_mode_data[index + FG_COLOR_INDEX];
          context.fillStyle = number_as_color(bg_color), context.fillRect(x * char_size[0], y * char_size[1], char_size[0], char_size[1]), context.fillStyle = number_as_color(fg_color), context.fillText(charmap[character], x * char_size[0], y * char_size[1]);
        }
      cursor_element.style.display !== "none" && cursor_row < text_mode_height && cursor_col < text_mode_width && (context.fillStyle = cursor_element.style.backgroundColor, context.fillRect(
        cursor_col * char_size[0],
        cursor_row * char_size[1] + parseInt(cursor_element.style.marginTop, 10),
        parseInt(cursor_element.style.width, 10),
        parseInt(cursor_element.style.height, 10)
      )), image.src = canvas.toDataURL("image/png");
    }
    return image;
  }, this.put_char = function(row, col, chr, flags, bg_color, fg_color) {
    row >= 0 && row < text_mode_height, col >= 0 && col < text_mode_width, chr >= 0 && chr < 256;
    let p = TEXT_BUF_COMPONENT_SIZE * (row * text_mode_width + col);
    text_mode_data[p + CHARACTER_INDEX] = chr, text_mode_data[p + FLAGS_INDEX] = flags, text_mode_data[p + BG_COLOR_INDEX] = bg_color, text_mode_data[p + FG_COLOR_INDEX] = fg_color, changed_rows[row] = 1;
  }, this.timer = function() {
    timer_id = requestAnimationFrame(() => this.update_screen());
  }, this.update_screen = function() {
    paused || (mode === MODE_TEXT ? this.update_text() : mode === MODE_GRAPHICAL ? this.update_graphical() : this.update_graphical_text()), this.timer();
  }, this.update_text = function() {
    for (var i = 0; i < text_mode_height; i++)
      changed_rows[i] && (this.text_update_row(i), changed_rows[i] = 0);
  }, this.update_graphical = function() {
    this.screen_fill_buffer();
  }, this.update_graphical_text = function() {
    if (offscreen_context) {
      let tm_now = performance.now();
      tm_now - tm_last_update > 266 && (blink_visible = !blink_visible, cursor_enabled && (changed_rows[cursor_row] = 1), mark_blinking_rows_dirty(), tm_last_update = tm_now), render_changed_rows() && graphic_context.drawImage(offscreen_context.canvas, 0, 0);
    }
  }, this.destroy = function() {
    timer_id && (cancelAnimationFrame(timer_id), timer_id = 0);
  }, this.pause = function() {
    paused = !0, cursor_element.classList.remove("blinking-cursor");
  }, this.continue = function() {
    paused = !1, cursor_element.classList.add("blinking-cursor");
  }, this.clear_text_state = function() {
    font_width = null, font_height = null, text_mode_width = null, text_mode_height = null, font_page_a = null, font_page_b = null;
  }, this.set_mode = function(graphical) {
    mode = graphical ? MODE_GRAPHICAL : options.use_graphical_text ? MODE_GRAPHICAL_TEXT : MODE_TEXT, mode === MODE_TEXT ? (text_screen.style.display = "block", graphic_screen.style.display = "none") : (text_screen.style.display = "none", graphic_screen.style.display = "block", mode === MODE_GRAPHICAL_TEXT && changed_rows && changed_rows.fill(1));
  }, this.set_font_bitmap = function(height, width_9px, width_dbl, copy_8th_col, vga_bitmap, vga_bitmap_changed) {
    let width = width_dbl ? 16 : width_9px ? 9 : 8;
    if (font_height !== height || font_width !== width || font_width_9px !== width_9px || font_width_dbl !== width_dbl || font_copy_8th_col !== copy_8th_col || vga_bitmap_changed) {
      let size_changed = font_width !== width || font_height !== height;
      font_height = height, font_width = width, font_width_9px = width_9px, font_width_dbl = width_dbl, font_copy_8th_col = copy_8th_col, mode === MODE_GRAPHICAL_TEXT && (render_font_bitmap(vga_bitmap), changed_rows.fill(1), size_changed && this.set_size_graphical_text());
    }
  }, this.set_font_page = function(page_a, page_b) {
    (font_page_a !== page_a || font_page_b !== page_b) && (font_page_a = page_a, font_page_b = page_b, changed_rows.fill(1));
  }, this.clear_screen = function() {
    graphic_context.fillStyle = "#000", graphic_context.fillRect(0, 0, graphic_screen.width, graphic_screen.height);
  }, this.set_size_graphical_text = function() {
    if (!font_context)
      return;
    let gfx_width = font_width * text_mode_width, gfx_height = font_height * text_mode_height, offscreen_extra_height = font_height * 2;
    (!offscreen_context || offscreen_context.canvas.width !== gfx_width || offscreen_context.canvas.height !== gfx_height || offscreen_extra_context.canvas.height !== offscreen_extra_height) && (offscreen_context ? (offscreen_context.canvas.width = gfx_width, offscreen_context.canvas.height = gfx_height, offscreen_extra_context.canvas.width = gfx_width, offscreen_extra_context.canvas.height = offscreen_extra_height) : (offscreen_context = new OffscreenCanvas(gfx_width, gfx_height).getContext("2d", { alpha: !1 }), offscreen_extra_context = new OffscreenCanvas(gfx_width, offscreen_extra_height).getContext("2d")), this.set_size_graphical(gfx_width, gfx_height, gfx_width, gfx_height), changed_rows.fill(1));
  }, this.set_size_text = function(cols, rows) {
    if (!(cols === text_mode_width && rows === text_mode_height))
      if (changed_rows = new Int8Array(rows), changed_rows.fill(1), text_mode_data = new Int32Array(cols * rows * TEXT_BUF_COMPONENT_SIZE), text_mode_width = cols, text_mode_height = rows, mode === MODE_TEXT) {
        for (; text_screen.childNodes.length > rows; )
          text_screen.removeChild(text_screen.firstChild);
        for (; text_screen.childNodes.length < rows; )
          text_screen.appendChild(document.createElement("div"));
        for (var i = 0; i < rows; i++)
          this.text_update_row(i);
        update_scale_text();
      } else mode === MODE_GRAPHICAL_TEXT && this.set_size_graphical_text();
  }, this.set_size_graphical = function(width, height, buffer_width, buffer_height) {
    DEBUG_SCREEN_LAYERS && (width = buffer_width, height = buffer_height), graphic_screen.style.display = "block", graphic_screen.width = width, graphic_screen.height = height, graphic_context.imageSmoothingEnabled = !1, width <= 640 && width * 2 < window.innerWidth * window.devicePixelRatio && height * 2 < window.innerHeight * window.devicePixelRatio ? base_scale = 2 : base_scale = 1, update_scale_graphic();
  }, this.set_scale = function(s_x, s_y) {
    scale_x = s_x, scale_y = s_y, update_scale_text(), update_scale_graphic();
  };
  function update_scale_text() {
    elem_set_scale(text_screen, scale_x, scale_y, !0);
  }
  function update_scale_graphic() {
    elem_set_scale(graphic_screen, scale_x * base_scale, scale_y * base_scale, !1);
  }
  function elem_set_scale(elem, scale_x2, scale_y2, use_scale) {
    if (!(!scale_x2 || !scale_y2)) {
      elem.style.width = "", elem.style.height = "", use_scale && (elem.style.transform = "");
      var rectangle = elem.getBoundingClientRect();
      if (use_scale) {
        var scale_str = "";
        scale_str += scale_x2 === 1 ? "" : " scaleX(" + scale_x2 + ")", scale_str += scale_y2 === 1 ? "" : " scaleY(" + scale_y2 + ")", elem.style.transform = scale_str;
      } else {
        scale_x2 % 1 === 0 && scale_y2 % 1 === 0 ? (graphic_screen.style.imageRendering = "crisp-edges", graphic_screen.style.imageRendering = "pixelated", graphic_screen.style["-ms-interpolation-mode"] = "nearest-neighbor") : (graphic_screen.style.imageRendering = "", graphic_screen.style["-ms-interpolation-mode"] = "");
        var device_pixel_ratio = window.devicePixelRatio || 1;
        device_pixel_ratio % 1 !== 0 && (scale_x2 /= device_pixel_ratio, scale_y2 /= device_pixel_ratio);
      }
      scale_x2 !== 1 && (elem.style.width = rectangle.width * scale_x2 + "px"), scale_y2 !== 1 && (elem.style.height = rectangle.height * scale_y2 + "px");
    }
  }
  this.update_cursor_scanline = function(start, end, enabled) {
    (start !== cursor_start || end !== cursor_end || enabled !== cursor_enabled) && (mode === MODE_TEXT ? enabled ? (cursor_element.style.display = "inline", cursor_element.style.height = end - start + "px", cursor_element.style.marginTop = start + "px") : cursor_element.style.display = "none" : mode === MODE_GRAPHICAL_TEXT && cursor_row < text_mode_height && (changed_rows[cursor_row] = 1), cursor_start = start, cursor_end = end, cursor_enabled = enabled);
  }, this.update_cursor = function(row, col) {
    (row !== cursor_row || col !== cursor_col) && (row < text_mode_height && (changed_rows[row] = 1), cursor_row < text_mode_height && (changed_rows[cursor_row] = 1), cursor_row = row, cursor_col = col);
  }, this.text_update_row = function(row) {
    var offset = TEXT_BUF_COMPONENT_SIZE * row * text_mode_width, row_element, color_element, fragment, blinking, bg_color, fg_color, text;
    row_element = text_screen.childNodes[row], fragment = document.createElement("div");
    for (var i = 0; i < text_mode_width; ) {
      for (color_element = document.createElement("span"), blinking = text_mode_data[offset + FLAGS_INDEX] & FLAG_BLINKING, bg_color = text_mode_data[offset + BG_COLOR_INDEX], fg_color = text_mode_data[offset + FG_COLOR_INDEX], blinking && color_element.classList.add("blink"), color_element.style.backgroundColor = number_as_color(bg_color), color_element.style.color = number_as_color(fg_color), text = ""; i < text_mode_width && (text_mode_data[offset + FLAGS_INDEX] & FLAG_BLINKING) === blinking && text_mode_data[offset + BG_COLOR_INDEX] === bg_color && text_mode_data[offset + FG_COLOR_INDEX] === fg_color; ) {
        let chr = charmap[text_mode_data[offset + CHARACTER_INDEX]];
        if (text += chr, i++, offset += TEXT_BUF_COMPONENT_SIZE, row === cursor_row) {
          if (i === cursor_col)
            break;
          if (i === cursor_col + 1) {
            cursor_element.style.backgroundColor = color_element.style.color, fragment.appendChild(cursor_element);
            break;
          }
        }
      }
      color_element.textContent = text, fragment.appendChild(color_element);
    }
    row_element.parentNode.replaceChild(fragment, row_element);
  }, this.update_buffer = function(layers) {
    if (DEBUG_SCREEN_LAYERS) {
      graphic_context.strokeStyle = "#0F0", graphic_context.lineWidth = 4;
      for (let layer of layers)
        graphic_context.strokeRect(
          layer.buffer_x,
          layer.buffer_y,
          layer.buffer_width,
          layer.buffer_height
        );
      graphic_context.lineWidth = 1;
      return;
    }
    for (let layer of layers)
      graphic_context.putImageData(
        layer.image_data,
        layer.screen_x - layer.buffer_x,
        layer.screen_y - layer.buffer_y,
        layer.buffer_x,
        layer.buffer_y,
        layer.buffer_width,
        layer.buffer_height
      );
  }, this.get_text_screen = function() {
    for (var screen = [], i = 0; i < text_mode_height; i++)
      screen.push(this.get_text_row(i));
    return screen;
  }, this.get_text_row = function(y) {
    let begin = y * text_mode_width * TEXT_BUF_COMPONENT_SIZE + CHARACTER_INDEX, end = begin + text_mode_width * TEXT_BUF_COMPONENT_SIZE, row = "";
    for (let i = begin; i < end; i += TEXT_BUF_COMPONENT_SIZE)
      row += charmap[text_mode_data[i]];
    return row;
  }, this.init();
}

// src/browser/dummy_screen.js
function DummyScreenAdapter(options) {
  var graphic_image_data, cursor_row = 0, cursor_col = 0, graphical_mode_width = 0, graphical_mode_height = 0, is_graphical = !1, text_mode_data, text_mode_width = 0, text_mode_height = 0, charmap = get_charmap(options?.encoding);
  this.put_char = function(row, col, chr, blinking, bg_color, fg_color) {
    row >= 0 && row < text_mode_height, col >= 0 && col < text_mode_width, text_mode_data[row * text_mode_width + col] = chr;
  }, this.destroy = function() {
  }, this.pause = function() {
  }, this.continue = function() {
  }, this.clear_text_state = function() {
    text_mode_width = null, text_mode_height = null;
  }, this.set_mode = function(graphical) {
    is_graphical = graphical;
  }, this.set_font_bitmap = function(height, width_9px, width_dbl, copy_8th_col, bitmap, bitmap_changed) {
  }, this.set_font_page = function(page_a, page_b) {
  }, this.clear_screen = function() {
  }, this.set_size_text = function(cols, rows) {
    cols === text_mode_width && rows === text_mode_height || (text_mode_data = new Uint8Array(cols * rows), text_mode_width = cols, text_mode_height = rows);
  }, this.set_size_graphical = function(width, height) {
    graphical_mode_width = width, graphical_mode_height = height;
  }, this.set_scale = function(s_x, s_y) {
  }, this.update_cursor_scanline = function(start, end, max) {
  }, this.update_cursor = function(row, col) {
    cursor_row = row, cursor_col = col;
  }, this.update_buffer = function(layers) {
  }, this.get_text_screen = function() {
    for (var screen = [], i = 0; i < text_mode_height; i++)
      screen.push(this.get_text_row(i));
    return screen;
  }, this.get_text_row = function(y) {
    let begin = y * text_mode_width, end = begin + text_mode_width;
    return Array.from(text_mode_data.subarray(begin, end), (chr) => charmap[chr]).join("");
  }, this.set_size_text(80, 25);
}

// src/vga.js
var VGA_BANK_SIZE = 64 * 1024, MAX_XRES = 2560, MAX_YRES = 1600, MAX_BPP = 32, VGA_LFB_ADDRESS = 3758096384, VGA_PIXEL_BUFFER_SIZE = 8 * VGA_BANK_SIZE, VGA_MIN_MEMORY_SIZE = 4 * VGA_BANK_SIZE, VGA_MAX_MEMORY_SIZE = 256 * 1024 * 1024, VGA_HOST_MEMORY_SPACE_START = Uint32Array.from([
  655360,
  655360,
  720896,
  753664
]), VGA_HOST_MEMORY_SPACE_SIZE = Uint32Array.from([
  131072,
  // 128K
  65536,
  // 64K
  32768,
  // 32K
  32768
  // 32K
]);
function create_image_data(data, width, height) {
  return typeof ImageData < "u" ? new ImageData(data, width, height) : { data, width, height };
}
function VGAScreen(cpu, bus, screen, vga_memory_size) {
  this.cpu = cpu, this.bus = bus, this.screen = screen, this.vga_memory_size = vga_memory_size, this.cursor_address = 0, this.cursor_scanline_start = 14, this.cursor_scanline_end = 15, this.max_cols = 80, this.max_rows = 25, this.screen_width = 0, this.screen_height = 0, this.virtual_width = 0, this.virtual_height = 0, this.screen_bpp = 0, this.layers = [], this.start_address = 0, this.start_address_latched = 0, this.crtc = new Uint8Array(25), this.crtc_mode = 0, this.horizontal_display_enable_end = 0, this.horizontal_blank_start = 0, this.vertical_display_enable_end = 0, this.vertical_blank_start = 0, this.underline_location_register = 0, this.preset_row_scan = 0, this.offset_register = 0, this.line_compare = 0, this.graphical_mode = !1, this.vga256_palette = new Int32Array(256), this.latch_dword = 0, this.svga_version = 45253, this.svga_width = 0, this.svga_height = 0, this.svga_enabled = !1, this.svga_bpp = 32, this.svga_bank_offset = 0, this.svga_offset = 0, this.svga_offset_x = 0, this.svga_offset_y = 0, this.vga_memory_size === void 0 || this.vga_memory_size < VGA_MIN_MEMORY_SIZE ? this.vga_memory_size = VGA_MIN_MEMORY_SIZE : this.vga_memory_size > VGA_MAX_MEMORY_SIZE ? this.vga_memory_size = VGA_MAX_MEMORY_SIZE : this.vga_memory_size = round_up_to_next_power_of_2(this.vga_memory_size), "" + this.vga_memory_size, 256;
  let pci_revision = 0;
  this.pci_space = [
    52,
    18,
    17,
    17,
    3,
    1,
    0,
    0,
    pci_revision,
    0,
    0,
    3,
    0,
    0,
    0,
    0,
    8,
    VGA_LFB_ADDRESS >>> 8,
    VGA_LFB_ADDRESS >>> 16,
    VGA_LFB_ADDRESS >>> 24,
    0,
    0,
    0,
    0,
    0,
    0,
    191,
    254,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    244,
    26,
    0,
    17,
    0,
    0,
    190,
    254,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0
  ], this.pci_id = 144, this.pci_bars = [
    {
      size: this.vga_memory_size
    }
  ], this.pci_rom_size = 65536, this.pci_rom_address = 4272947200, this.name = "vga", this.index_crtc = 0, this.dac_color_index_write = 0, this.dac_color_index_read = 0, this.dac_state = 0, this.dac_mask = 255, this.dac_map = new Uint8Array(16), this.attribute_controller_index = -1, this.palette_source = 32, this.attribute_mode = 0, this.color_plane_enable = 0, this.horizontal_panning = 0, this.color_select = 0, this.sequencer_index = -1, this.plane_write_bm = 15, this.sequencer_memory_mode = 0, this.clocking_mode = 0, this.graphics_index = -1, this.character_map_select = 0, this.plane_read = 0, this.planar_mode = 0, this.planar_rotate_reg = 0, this.planar_bitmap = 255, this.planar_setreset = 0, this.planar_setreset_enable = 0, this.miscellaneous_graphics_register = 0, this.color_compare = 0, this.color_dont_care = 0, this.max_scan_line = 0, this.miscellaneous_output_register = 255, this.port_3DA_value = 255, this.font_page_ab_enabled = !1;
  var io = cpu.io;
  io.register_write(960, this, this.port3C0_write), io.register_read(960, this, this.port3C0_read, this.port3C0_read16), io.register_read(961, this, this.port3C1_read), io.register_write(962, this, this.port3C2_write), io.register_write_consecutive(964, this, this.port3C4_write, this.port3C5_write), io.register_read(964, this, this.port3C4_read), io.register_read(965, this, this.port3C5_read), io.register_write_consecutive(974, this, this.port3CE_write, this.port3CF_write), io.register_read(974, this, this.port3CE_read), io.register_read(975, this, this.port3CF_read), io.register_read(966, this, this.port3C6_read), io.register_write(966, this, this.port3C6_write), io.register_write(967, this, this.port3C7_write), io.register_read(967, this, this.port3C7_read), io.register_write(968, this, this.port3C8_write, this.port3C8_write16), io.register_read(968, this, this.port3C8_read), io.register_write(969, this, this.port3C9_write), io.register_read(969, this, this.port3C9_read), io.register_read(972, this, this.port3CC_read), io.register_write(980, this, this.port3D4_write, this.port3D4_write16), io.register_write(981, this, this.port3D5_write, this.port3D5_write16), io.register_read(980, this, this.port3D4_read), io.register_read(981, this, this.port3D5_read, this.port3D5_read16), io.register_write(948, this, this.port3D4_write, this.port3D4_write16), io.register_write(949, this, this.port3D5_write, this.port3D5_write16), io.register_read(948, this, this.port3D4_read), io.register_read(949, this, this.port3D5_read, this.port3D5_read16), io.register_read(970, this, function() {
    return 256, 0;
  }), io.register_read(986, this, this.port3DA_read), io.register_read(954, this, this.port3DA_read), this.dispi_index = 0, this.dispi_enable_value = 0, io.register_write(462, this, void 0, this.port1CE_write), io.register_read(462, this, void 0, this.port1CE_read), io.register_write(463, this, void 0, this.port1CF_write), io.register_read(463, this, void 0, this.port1CF_read);
  let vga_offset = cpu.svga_allocate_memory(this.vga_memory_size) >>> 0;
  this.svga_memory = view(Uint8Array, cpu.wasm_memory, vga_offset, this.vga_memory_size), this.diff_addr_min = this.vga_memory_size, this.diff_addr_max = 0, this.diff_plot_min = this.vga_memory_size, this.diff_plot_max = 0, this.image_data = null, this.vga_memory = new Uint8Array(4 * VGA_BANK_SIZE), this.plane0 = new Uint8Array(this.vga_memory.buffer, 0 * VGA_BANK_SIZE, VGA_BANK_SIZE), this.plane1 = new Uint8Array(this.vga_memory.buffer, 1 * VGA_BANK_SIZE, VGA_BANK_SIZE), this.plane2 = new Uint8Array(this.vga_memory.buffer, 2 * VGA_BANK_SIZE, VGA_BANK_SIZE), this.plane3 = new Uint8Array(this.vga_memory.buffer, 3 * VGA_BANK_SIZE, VGA_BANK_SIZE), this.pixel_buffer = new Uint8Array(VGA_PIXEL_BUFFER_SIZE), io.mmap_register(
    655360,
    131072,
    (addr) => this.vga_memory_read(addr),
    (addr, value) => this.vga_memory_write(addr, value)
  ), cpu.devices.pci.register_device(this);
}
VGAScreen.prototype.get_state = function() {
  var state = [];
  return state[0] = this.vga_memory_size, state[1] = this.cursor_address, state[2] = this.cursor_scanline_start, state[3] = this.cursor_scanline_end, state[4] = this.max_cols, state[5] = this.max_rows, state[6] = this.vga_memory, state[7] = this.dac_state, state[8] = this.start_address, state[9] = this.graphical_mode, state[10] = this.vga256_palette, state[11] = this.latch_dword, state[12] = this.color_compare, state[13] = this.color_dont_care, state[14] = this.miscellaneous_graphics_register, state[15] = this.svga_width, state[16] = this.svga_height, state[17] = this.crtc_mode, state[18] = this.svga_enabled, state[19] = this.svga_bpp, state[20] = this.svga_bank_offset, state[21] = this.svga_offset, state[22] = this.index_crtc, state[23] = this.dac_color_index_write, state[24] = this.dac_color_index_read, state[25] = this.dac_map, state[26] = this.sequencer_index, state[27] = this.plane_write_bm, state[28] = this.sequencer_memory_mode, state[29] = this.graphics_index, state[30] = this.plane_read, state[31] = this.planar_mode, state[32] = this.planar_rotate_reg, state[33] = this.planar_bitmap, state[34] = this.max_scan_line, state[35] = this.miscellaneous_output_register, state[36] = this.port_3DA_value, state[37] = this.dispi_index, state[38] = this.dispi_enable_value, state[39] = this.cpu.ram_store ? void 0 : this.svga_memory, state[41] = this.attribute_controller_index, state[42] = this.offset_register, state[43] = this.planar_setreset, state[44] = this.planar_setreset_enable, state[45] = this.start_address_latched, state[46] = this.crtc, state[47] = this.horizontal_display_enable_end, state[48] = this.horizontal_blank_start, state[49] = this.vertical_display_enable_end, state[50] = this.vertical_blank_start, state[51] = this.underline_location_register, state[52] = this.preset_row_scan, state[53] = this.offset_register, state[54] = this.palette_source, state[55] = this.attribute_mode, state[56] = this.color_plane_enable, state[57] = this.horizontal_panning, state[58] = this.color_select, state[59] = this.clocking_mode, state[60] = this.line_compare, state[61] = this.pixel_buffer, state[62] = this.dac_mask, state[63] = this.character_map_select, state[64] = this.font_page_ab_enabled, state;
};
VGAScreen.prototype.set_state = function(state) {
  this.vga_memory_size = state[0], this.cursor_address = state[1], this.cursor_scanline_start = state[2], this.cursor_scanline_end = state[3], this.max_cols = state[4], this.max_rows = state[5], state[6] && this.vga_memory.set(state[6]), this.dac_state = state[7], this.start_address = state[8], this.graphical_mode = state[9], this.vga256_palette = state[10], this.latch_dword = state[11], this.color_compare = state[12], this.color_dont_care = state[13], this.miscellaneous_graphics_register = state[14], this.svga_width = state[15], this.svga_height = state[16], this.crtc_mode = state[17], this.svga_enabled = state[18], this.svga_bpp = state[19], this.svga_bank_offset = state[20], this.svga_offset = state[21], this.index_crtc = state[22], this.dac_color_index_write = state[23], this.dac_color_index_read = state[24], this.dac_map = state[25], this.sequencer_index = state[26], this.plane_write_bm = state[27], this.sequencer_memory_mode = state[28], this.graphics_index = state[29], this.plane_read = state[30], this.planar_mode = state[31], this.planar_rotate_reg = state[32], this.planar_bitmap = state[33], this.max_scan_line = state[34], this.miscellaneous_output_register = state[35], this.port_3DA_value = state[36], this.dispi_index = state[37], this.dispi_enable_value = state[38], state[39] && this.svga_memory.set(state[39]), this.attribute_controller_index = state[41], this.offset_register = state[42], this.planar_setreset = state[43], this.planar_setreset_enable = state[44], this.start_address_latched = state[45], this.crtc.set(state[46]), this.horizontal_display_enable_end = state[47], this.horizontal_blank_start = state[48], this.vertical_display_enable_end = state[49], this.vertical_blank_start = state[50], this.underline_location_register = state[51], this.preset_row_scan = state[52], this.offset_register = state[53], this.palette_source = state[54], this.attribute_mode = state[55], this.color_plane_enable = state[56], this.horizontal_panning = state[57], this.color_select = state[58], this.clocking_mode = state[59], this.line_compare = state[60], state[61] && this.pixel_buffer.set(state[61]), this.dac_mask = state[62] === void 0 ? 255 : state[62], this.character_map_select = state[63] === void 0 ? 0 : state[63], this.font_page_ab_enabled = state[64] === void 0 ? 0 : state[64], this.screen.set_mode(this.graphical_mode), this.screen_width = 0, this.screen_height = 0, this.screen_bpp = 0, this.graphical_mode ? this.svga_enabled ? (this.set_size_graphical(this.svga_width, this.svga_height, this.svga_width, this.svga_height, this.svga_bpp), this.update_layers()) : (this.update_vga_size(), this.update_layers(), this.complete_replot()) : (this.screen.clear_text_state(), this.set_font_bitmap(!0), this.set_size_text(this.max_cols, this.max_rows), this.set_font_page(), this.update_cursor_scanline(), this.update_cursor()), this.complete_redraw();
};
VGAScreen.prototype.vga_memory_read = function(addr) {
  if (this.svga_enabled)
    return this.cpu.read8((addr - 655360 | this.svga_bank_offset) + VGA_LFB_ADDRESS | 0);
  var memory_space_select = this.miscellaneous_graphics_register >> 2 & 3;
  if (addr -= VGA_HOST_MEMORY_SPACE_START[memory_space_select], addr < 0 || addr >= VGA_HOST_MEMORY_SPACE_SIZE[memory_space_select])
    return "" + h(addr >>> 0), 256, 0;
  if (this.latch_dword = this.plane0[addr], this.latch_dword |= this.plane1[addr] << 8, this.latch_dword |= this.plane2[addr] << 16, this.latch_dword |= this.plane3[addr] << 24, this.planar_mode & 8) {
    var reading = 255;
    return this.color_dont_care & 1 && (reading &= this.plane0[addr] ^ ~(this.color_compare & 1 ? 255 : 0)), this.color_dont_care & 2 && (reading &= this.plane1[addr] ^ ~(this.color_compare & 2 ? 255 : 0)), this.color_dont_care & 4 && (reading &= this.plane2[addr] ^ ~(this.color_compare & 4 ? 255 : 0)), this.color_dont_care & 8 && (reading &= this.plane3[addr] ^ ~(this.color_compare & 8 ? 255 : 0)), reading;
  } else {
    var plane = this.plane_read;
    return this.graphical_mode ? this.sequencer_memory_mode & 8 ? (plane = addr & 3, addr &= -4) : this.planar_mode & 16 && (plane = addr & 1, addr &= -2) : plane &= 3, this.vga_memory[plane << 16 | addr];
  }
};
VGAScreen.prototype.vga_memory_write = function(addr, value) {
  if (this.svga_enabled) {
    this.cpu.write8((addr - 655360 | this.svga_bank_offset) + VGA_LFB_ADDRESS | 0, value);
    return;
  }
  var memory_space_select = this.miscellaneous_graphics_register >> 2 & 3;
  if (addr -= VGA_HOST_MEMORY_SPACE_START[memory_space_select], addr < 0 || addr >= VGA_HOST_MEMORY_SPACE_SIZE[memory_space_select]) {
    "" + h(addr >>> 0) + h(value), 256;
    return;
  }
  this.graphical_mode ? this.vga_memory_write_graphical(addr, value) : this.plane_write_bm & 3 ? this.vga_memory_write_text_mode(addr, value) : this.plane_write_bm & 4 && (this.plane2[addr] = value);
};
VGAScreen.prototype.vga_memory_write_graphical = function(addr, value) {
  var plane_dword, write_mode = this.planar_mode & 3, bitmask = this.apply_feed(this.planar_bitmap), setreset_dword = this.apply_expand(this.planar_setreset), setreset_enable_dword = this.apply_expand(this.planar_setreset_enable);
  switch (write_mode) {
    case 0:
      value = this.apply_rotate(value), plane_dword = this.apply_feed(value), plane_dword = this.apply_setreset(plane_dword, setreset_enable_dword), plane_dword = this.apply_logical(plane_dword, this.latch_dword), plane_dword = this.apply_bitmask(plane_dword, bitmask);
      break;
    case 1:
      plane_dword = this.latch_dword;
      break;
    case 2:
      plane_dword = this.apply_expand(value), plane_dword = this.apply_logical(plane_dword, this.latch_dword), plane_dword = this.apply_bitmask(plane_dword, bitmask);
      break;
    case 3:
      value = this.apply_rotate(value), bitmask &= this.apply_feed(value), plane_dword = setreset_dword, plane_dword = this.apply_bitmask(plane_dword, bitmask);
      break;
  }
  var plane_select = 15;
  switch (this.sequencer_memory_mode & 12) {
    // Odd/Even (aka chain 2)
    case 0:
      plane_select = 5 << (addr & 1), addr &= -2;
      break;
    // Chain 4
    // Note: FreeVGA may have mistakenly stated that this bit field is
    // for system read only, yet the IBM Open Source Graphics Programmer's
    // Reference Manual explicitly states "both read and write".
    case 8:
    case 12:
      plane_select = 1 << (addr & 3), addr &= -4;
      break;
  }
  plane_select &= this.plane_write_bm, plane_select & 1 && (this.plane0[addr] = plane_dword >> 0 & 255), plane_select & 2 && (this.plane1[addr] = plane_dword >> 8 & 255), plane_select & 4 && (this.plane2[addr] = plane_dword >> 16 & 255), plane_select & 8 && (this.plane3[addr] = plane_dword >> 24 & 255);
  var pixel_addr = this.vga_addr_to_pixel(addr);
  this.partial_replot(pixel_addr, pixel_addr + 7);
};
VGAScreen.prototype.apply_feed = function(data_byte) {
  var dword = data_byte;
  return dword |= data_byte << 8, dword |= data_byte << 16, dword |= data_byte << 24, dword;
};
VGAScreen.prototype.apply_expand = function(data_byte) {
  var dword = data_byte & 1 ? 255 : 0;
  return dword |= (data_byte & 2 ? 255 : 0) << 8, dword |= (data_byte & 4 ? 255 : 0) << 16, dword |= (data_byte & 8 ? 255 : 0) << 24, dword;
};
VGAScreen.prototype.apply_rotate = function(data_byte) {
  var wrapped = data_byte | data_byte << 8, count = this.planar_rotate_reg & 7, shifted = wrapped >>> count;
  return shifted & 255;
};
VGAScreen.prototype.apply_setreset = function(data_dword, enable_dword) {
  var setreset_dword = this.apply_expand(this.planar_setreset);
  return data_dword |= enable_dword & setreset_dword, data_dword &= ~enable_dword | setreset_dword, data_dword;
};
VGAScreen.prototype.apply_logical = function(data_dword, latch_dword) {
  switch (this.planar_rotate_reg & 24) {
    case 8:
      return data_dword & latch_dword;
    case 16:
      return data_dword | latch_dword;
    case 24:
      return data_dword ^ latch_dword;
  }
  return data_dword;
};
VGAScreen.prototype.apply_bitmask = function(data_dword, bitmask_dword) {
  var plane_dword = bitmask_dword & data_dword;
  return plane_dword |= ~bitmask_dword & this.latch_dword, plane_dword;
};
VGAScreen.prototype.text_mode_redraw = function() {
  let split_screen_row = this.scan_line_to_screen_row(this.line_compare), row_offset = Math.max(0, (this.offset_register * 2 - this.max_cols) * 2), blink_enabled = this.attribute_mode & 8, fg_color_mask = this.font_page_ab_enabled ? 7 : 15, bg_color_mask = blink_enabled ? 7 : 15, FLAG_BLINKING = this.screen.FLAG_BLINKING, FLAG_FONT_PAGE_B = this.screen.FLAG_FONT_PAGE_B, addr = this.start_address << 1;
  for (let row = 0; row < this.max_rows; row++) {
    row === split_screen_row && (addr = 0);
    for (let col = 0; col < this.max_cols; col++) {
      let chr = this.vga_memory[addr], color = this.vga_memory[addr | 1], blinking = blink_enabled && color & 128, font_page_b = this.font_page_ab_enabled && !(color & 8), flags = (blinking ? FLAG_BLINKING : 0) | (font_page_b ? FLAG_FONT_PAGE_B : 0);
      this.bus.send("screen-put-char", [row, col, chr]), this.screen.put_char(
        row,
        col,
        chr,
        flags,
        this.vga256_palette[this.dac_mask & this.dac_map[color >> 4 & bg_color_mask]],
        this.vga256_palette[this.dac_mask & this.dac_map[color & fg_color_mask]]
      ), addr += 2;
    }
    addr += row_offset;
  }
};
VGAScreen.prototype.vga_memory_write_text_mode = function(addr, value) {
  this.vga_memory[addr] = value;
  let max_cols = Math.max(this.max_cols, this.offset_register * 2), row, col;
  if (addr >> 1 >= this.start_address) {
    let memory_start = (addr >> 1) - this.start_address;
    row = memory_start / max_cols | 0, col = memory_start % max_cols;
  } else {
    let memory_start = addr >> 1;
    row = (memory_start / max_cols | 0) + this.scan_line_to_screen_row(this.line_compare), col = memory_start % max_cols;
  }
  if (row >= 0 && col >= 0, col >= this.max_cols || row >= this.max_rows)
    return;
  let chr, color;
  addr & 1 ? (color = value, chr = this.vga_memory[addr & -2]) : (chr = value, color = this.vga_memory[addr | 1]);
  let blink_enabled = this.attribute_mode & 8, blinking = blink_enabled && color & 128, font_page_b = this.font_page_ab_enabled && !(color & 8), flags = (blinking ? this.screen.FLAG_BLINKING : 0) | (font_page_b ? this.screen.FLAG_FONT_PAGE_B : 0), fg_color_mask = this.font_page_ab_enabled ? 7 : 15, bg_color_mask = blink_enabled ? 7 : 15;
  this.bus.send("screen-put-char", [row, col, chr]), this.screen.put_char(
    row,
    col,
    chr,
    flags,
    this.vga256_palette[this.dac_mask & this.dac_map[color >> 4 & bg_color_mask]],
    this.vga256_palette[this.dac_mask & this.dac_map[color & fg_color_mask]]
  );
};
VGAScreen.prototype.update_cursor = function() {
  let max_cols = Math.max(this.max_cols, this.offset_register * 2), row, col;
  this.cursor_address >= this.start_address ? (row = (this.cursor_address - this.start_address) / max_cols | 0, col = (this.cursor_address - this.start_address) % max_cols) : (row = (this.cursor_address / max_cols | 0) + this.scan_line_to_screen_row(this.line_compare), col = this.cursor_address % max_cols), row >= 0 && col >= 0, this.screen.update_cursor(row, col);
};
VGAScreen.prototype.complete_redraw = function() {
  256, this.graphical_mode ? this.svga_enabled ? this.cpu.svga_mark_dirty() : (this.diff_addr_min = 0, this.diff_addr_max = VGA_PIXEL_BUFFER_SIZE) : this.text_mode_redraw();
};
VGAScreen.prototype.complete_replot = function() {
  256, !(!this.graphical_mode || this.svga_enabled) && (this.diff_plot_min = 0, this.diff_plot_max = VGA_PIXEL_BUFFER_SIZE, this.complete_redraw());
};
VGAScreen.prototype.partial_redraw = function(min, max) {
  min < this.diff_addr_min && (this.diff_addr_min = min), max > this.diff_addr_max && (this.diff_addr_max = max);
};
VGAScreen.prototype.partial_replot = function(min, max) {
  min < this.diff_plot_min && (this.diff_plot_min = min), max > this.diff_plot_max && (this.diff_plot_max = max), this.partial_redraw(min, max);
};
VGAScreen.prototype.reset_diffs = function() {
  this.diff_addr_min = this.vga_memory_size, this.diff_addr_max = 0, this.diff_plot_min = this.vga_memory_size, this.diff_plot_max = 0;
};
VGAScreen.prototype.destroy = function() {
};
VGAScreen.prototype.vga_bytes_per_line = function() {
  var bytes_per_line = this.offset_register << 2;
  return this.underline_location_register & 64 ? bytes_per_line <<= 1 : this.crtc_mode & 64 && (bytes_per_line >>>= 1), bytes_per_line;
};
VGAScreen.prototype.vga_addr_shift_count = function() {
  var shift_count = 128;
  return shift_count += ~this.underline_location_register & this.crtc_mode & 64, shift_count -= this.underline_location_register & 64, shift_count -= this.attribute_mode & 64, shift_count >>> 6;
};
VGAScreen.prototype.vga_addr_to_pixel = function(addr) {
  var shift_count = this.vga_addr_shift_count();
  if (~this.crtc_mode & 3) {
    var pixel_addr = addr - this.start_address;
    pixel_addr &= this.crtc_mode << 13 | -24577, pixel_addr <<= shift_count;
    var row = pixel_addr / this.virtual_width | 0, col = pixel_addr % this.virtual_width;
    switch (this.crtc_mode & 3) {
      case 2:
        row = row << 1 | addr >> 13 & 1;
        break;
      case 1:
        row = row << 1 | addr >> 14 & 1;
        break;
      case 0:
        row = row << 2 | addr >> 13 & 3;
        break;
    }
    return row * this.virtual_width + col + (this.start_address << shift_count);
  } else
    return addr << shift_count;
};
VGAScreen.prototype.scan_line_to_screen_row = function(scan_line) {
  this.max_scan_line & 128 && (scan_line >>>= 1);
  var repeat_factor = 1 + (this.max_scan_line & 31);
  return scan_line = Math.ceil(scan_line / repeat_factor), this.crtc_mode & 1 || (scan_line <<= 1), this.crtc_mode & 2 || (scan_line <<= 1), scan_line;
};
VGAScreen.prototype.set_size_text = function(cols_count, rows_count) {
  this.graphical_mode, this.max_cols = cols_count, this.max_rows = rows_count, this.screen.set_size_text(cols_count, rows_count), this.bus.send("screen-set-size", [cols_count, rows_count, 0]);
};
VGAScreen.prototype.set_size_graphical = function(width, height, virtual_width, virtual_height, bpp) {
  if (this.graphical_mode, virtual_width = Math.max(virtual_width, 1), virtual_height = Math.max(virtual_height, 1), this.screen_width !== width || this.screen_height !== height || this.virtual_width !== virtual_width || this.virtual_height !== virtual_height || this.screen_bpp !== bpp) {
    this.screen_width = width, this.screen_height = height, this.virtual_width = virtual_width, this.virtual_height = virtual_height, this.screen_bpp = bpp;
    let size = virtual_width * virtual_height, offset = this.cpu.svga_allocate_dest_buffer(size) >>> 0;
    this.dest_buffet_offset = offset, this.image_data = create_image_data(new Uint8ClampedArray(this.cpu.wasm_memory.buffer, offset, 4 * size), virtual_width, virtual_height), this.cpu.svga_mark_dirty(), this.screen.set_size_graphical(width, height, virtual_width, virtual_height), this.bus.send("screen-set-size", [width, height, bpp]);
  }
};
VGAScreen.prototype.update_vga_size = function() {
  if (!this.svga_enabled) {
    var horizontal_characters = Math.min(
      1 + this.horizontal_display_enable_end,
      this.horizontal_blank_start
    ), vertical_scans = Math.min(
      1 + this.vertical_display_enable_end,
      this.vertical_blank_start
    );
    if (!(!horizontal_characters || !vertical_scans))
      if (this.graphical_mode) {
        var screen_width = horizontal_characters << 3, virtual_width = this.offset_register << 4, bpp = 4;
        this.attribute_mode & 64 ? (screen_width >>>= 1, virtual_width >>>= 1, bpp = 8) : this.attribute_mode & 2 && (bpp = 1);
        var screen_height = this.scan_line_to_screen_row(vertical_scans), available_bytes = VGA_HOST_MEMORY_SPACE_SIZE[0];
        let bytes_per_line = this.vga_bytes_per_line(), virtual_height = bytes_per_line ? Math.ceil(available_bytes / bytes_per_line) : screen_height;
        this.set_size_graphical(screen_width, screen_height, virtual_width, virtual_height, bpp), this.update_vertical_retrace(), this.update_layers();
      } else {
        this.max_scan_line & 128 && (vertical_scans >>>= 1);
        var height = vertical_scans / (1 + (this.max_scan_line & 31)) | 0;
        horizontal_characters && height && this.set_size_text(horizontal_characters, height);
      }
  }
};
VGAScreen.prototype.update_layers = function() {
  if (this.graphical_mode || this.text_mode_redraw(), this.svga_enabled) {
    this.layers = [];
    return;
  }
  if (!(!this.virtual_width || !this.screen_width)) {
    if (!this.palette_source || this.clocking_mode & 32) {
      this.layers = [], this.screen.clear_screen();
      return;
    }
    var start_addr = this.start_address_latched, pixel_panning = this.horizontal_panning;
    this.attribute_mode & 64 && (pixel_panning >>>= 1);
    var byte_panning = this.preset_row_scan >> 5 & 3, pixel_addr_start = this.vga_addr_to_pixel(start_addr + byte_panning), start_buffer_row = pixel_addr_start / this.virtual_width | 0, start_buffer_col = pixel_addr_start % this.virtual_width + pixel_panning, split_screen_row = this.scan_line_to_screen_row(1 + this.line_compare);
    split_screen_row = Math.min(split_screen_row, this.screen_height);
    var split_buffer_height = this.screen_height - split_screen_row;
    this.layers = [];
    for (var x = -start_buffer_col, y = 0; x < this.screen_width; x += this.virtual_width, y++)
      this.layers.push({
        image_data: this.image_data,
        screen_x: x,
        screen_y: 0,
        buffer_x: 0,
        buffer_y: start_buffer_row + y,
        buffer_width: this.virtual_width,
        buffer_height: split_screen_row
      });
    var start_split_col = 0;
    this.attribute_mode & 32 || (start_split_col = this.vga_addr_to_pixel(byte_panning) + pixel_panning);
    for (var x = -start_split_col, y = 0; x < this.screen_width; x += this.virtual_width, y++)
      this.layers.push({
        image_data: this.image_data,
        screen_x: x,
        screen_y: split_screen_row,
        buffer_x: 0,
        buffer_y: y,
        buffer_width: this.virtual_width,
        buffer_height: split_buffer_height
      });
  }
};
VGAScreen.prototype.update_vertical_retrace = function() {
  this.port_3DA_value |= 8, this.start_address_latched !== this.start_address && (this.start_address_latched = this.start_address, this.update_layers());
};
VGAScreen.prototype.update_cursor_scanline = function() {
  let disabled = this.cursor_scanline_start & 32, max = this.max_scan_line & 31, start = Math.min(max, this.cursor_scanline_start & 31), end = Math.min(max, this.cursor_scanline_end & 31), visible = !disabled && start < end;
  this.screen.update_cursor_scanline(start, end, visible);
};
VGAScreen.prototype.port3C0_write = function(value) {
  if (this.attribute_controller_index === -1)
    "" + h(value), 256, this.attribute_controller_index = value & 31, "" + h(this.attribute_controller_index), 256, this.palette_source !== (value & 32) && (this.palette_source = value & 32, this.update_layers());
  else {
    if (this.attribute_controller_index < 16)
      "" + h(this.attribute_controller_index) + h(value), 256, this.dac_map[this.attribute_controller_index] = value, this.attribute_mode & 64 || this.complete_redraw();
    else
      switch (this.attribute_controller_index) {
        case 16:
          if ("" + h(value), 256, this.attribute_mode !== value) {
            var previous_mode = this.attribute_mode;
            this.attribute_mode = value, this.svga_enabled && !(this.dispi_enable_value & 1) && (this.svga_enabled = !1, this.svga_bank_offset = 0);
            let is_graphical = (value & 1) !== 0;
            !this.svga_enabled && this.graphical_mode !== is_graphical && (this.graphical_mode = is_graphical, this.screen.set_mode(this.graphical_mode)), (previous_mode ^ value) & 64 && this.complete_replot(), this.update_vga_size(), this.complete_redraw(), this.set_font_bitmap(!1);
          }
          break;
        case 18:
          "" + h(value), 256, this.color_plane_enable !== value && (this.color_plane_enable = value, this.complete_redraw());
          break;
        case 19:
          "" + h(value), 256, this.horizontal_panning !== value && (this.horizontal_panning = value & 15, this.update_layers());
          break;
        case 20:
          "" + h(value), 256, this.color_select !== value && (this.color_select = value, this.complete_redraw());
          break;
        default:
          "" + h(this.attribute_controller_index) + h(value), 256;
      }
    this.attribute_controller_index = -1;
  }
};
VGAScreen.prototype.port3C0_read = function() {
  return 256, (this.attribute_controller_index | this.palette_source) & 255;
};
VGAScreen.prototype.port3C0_read16 = function() {
  return 256, this.port3C0_read() | this.port3C1_read() << 8 & 65280;
};
VGAScreen.prototype.port3C1_read = function() {
  if (this.attribute_controller_index < 16)
    return "" + h(this.attribute_controller_index) + h(this.dac_map[this.attribute_controller_index]), 256, this.dac_map[this.attribute_controller_index] & 255;
  switch (this.attribute_controller_index) {
    case 16:
      return "" + h(this.attribute_mode), 256, this.attribute_mode;
    case 18:
      return "" + h(this.color_plane_enable), 256, this.color_plane_enable;
    case 19:
      return "" + h(this.horizontal_panning), 256, this.horizontal_panning;
    case 20:
      return "" + h(this.color_select), 256, this.color_select;
    default:
      "" + h(this.attribute_controller_index), 256;
  }
  return 255;
};
VGAScreen.prototype.port3C2_write = function(value) {
  "" + h(value), 256, this.miscellaneous_output_register = value;
};
VGAScreen.prototype.port3C4_write = function(value) {
  this.sequencer_index = value;
};
VGAScreen.prototype.port3C4_read = function() {
  return this.sequencer_index;
};
VGAScreen.prototype.port3C5_write = function(value) {
  switch (this.sequencer_index) {
    case 1:
      "" + h(value), 256;
      var previous_clocking_mode = this.clocking_mode;
      this.clocking_mode = value, (previous_clocking_mode ^ value) & 32 && this.update_layers(), this.set_font_bitmap(!1);
      break;
    case 2:
      "" + h(value), 256;
      var previous_plane_write_bm = this.plane_write_bm;
      this.plane_write_bm = value, !this.graphical_mode && previous_plane_write_bm & 4 && !(this.plane_write_bm & 4) && this.set_font_bitmap(!0);
      break;
    case 3:
      "" + h(value), 256;
      var previous_character_map_select = this.character_map_select;
      this.character_map_select = value, !this.graphical_mode && previous_character_map_select !== value && this.set_font_page();
      break;
    case 4:
      "" + h(value), 256, this.sequencer_memory_mode = value;
      break;
    default:
      "" + h(this.sequencer_index) + h(value), 256;
  }
};
VGAScreen.prototype.port3C5_read = function() {
  switch ("" + h(this.sequencer_index), 256, this.sequencer_index) {
    case 1:
      return this.clocking_mode;
    case 2:
      return this.plane_write_bm;
    case 3:
      return this.character_map_select;
    case 4:
      return this.sequencer_memory_mode;
    case 6:
      return 18;
    default:
  }
  return 0;
};
VGAScreen.prototype.port3C6_write = function(data) {
  this.dac_mask !== data && (this.dac_mask = data, this.complete_redraw());
};
VGAScreen.prototype.port3C6_read = function() {
  return this.dac_mask;
};
VGAScreen.prototype.port3C7_write = function(index) {
  "" + h(index), 256, this.dac_color_index_read = index * 3, this.dac_state &= 0;
};
VGAScreen.prototype.port3C7_read = function() {
  return this.dac_state;
};
VGAScreen.prototype.port3C8_write = function(index) {
  this.dac_color_index_write = (index & 255) * 3, this.dac_state |= 3;
};
VGAScreen.prototype.port3C8_write16 = function(data) {
  this.port3C8_write(data & 255), this.port3C9_write(data >> 8 & 255);
};
VGAScreen.prototype.port3C8_read = function() {
  return this.dac_color_index_write / 3 & 255;
};
VGAScreen.prototype.port3C9_write = function(color_byte) {
  var index = this.dac_color_index_write / 3 & 255, offset = this.dac_color_index_write % 3, color = this.vga256_palette[index];
  if ((this.dispi_enable_value & 32) === 0) {
    color_byte &= 63;
    let b = color_byte & 1;
    color_byte = color_byte << 2 | b << 1 | b;
  }
  offset === 0 ? color = color & -16711681 | color_byte << 16 : offset === 1 ? color = color & -65281 | color_byte << 8 : (color = color & -256 | color_byte, "" + h(index) + h(color), 256, void 0), this.vga256_palette[index] !== color && (this.vga256_palette[index] = color, this.complete_redraw()), this.dac_color_index_write = (this.dac_color_index_write + 1) % (256 * 3);
};
VGAScreen.prototype.port3C9_read = function() {
  256;
  var index = this.dac_color_index_read / 3 & 255, offset = this.dac_color_index_read % 3, color = this.vga256_palette[index], color8 = color >> (2 - offset) * 8 & 255;
  return this.dac_color_index_read = (this.dac_color_index_read + 1) % (256 * 3), this.dispi_enable_value & 32 ? color8 : color8 >> 2;
};
VGAScreen.prototype.port3CC_read = function() {
  return 256, this.miscellaneous_output_register;
};
VGAScreen.prototype.port3CE_write = function(value) {
  this.graphics_index = value;
};
VGAScreen.prototype.port3CE_read = function() {
  return this.graphics_index;
};
VGAScreen.prototype.port3CF_write = function(value) {
  switch (this.graphics_index) {
    case 0:
      this.planar_setreset = value, "" + h(value), 256;
      break;
    case 1:
      this.planar_setreset_enable = value, "" + h(value), 256;
      break;
    case 2:
      this.color_compare = value, "" + h(value), 256;
      break;
    case 3:
      this.planar_rotate_reg = value, "" + h(value), 256;
      break;
    case 4:
      this.plane_read = value, "" + h(value), 256;
      break;
    case 5:
      var previous_planar_mode = this.planar_mode;
      this.planar_mode = value, "" + h(value), 256, (previous_planar_mode ^ value) & 96 && this.complete_replot();
      break;
    case 6:
      "" + h(value), 256, this.miscellaneous_graphics_register !== value && (this.miscellaneous_graphics_register = value, this.update_vga_size());
      break;
    case 7:
      this.color_dont_care = value, "" + h(value), 256;
      break;
    case 8:
      this.planar_bitmap = value, "" + h(value), 256;
      break;
    default:
      "" + h(this.graphics_index) + h(value), 256;
  }
};
VGAScreen.prototype.port3CF_read = function() {
  switch ("" + h(this.graphics_index), 256, this.graphics_index) {
    case 0:
      return this.planar_setreset;
    case 1:
      return this.planar_setreset_enable;
    case 2:
      return this.color_compare;
    case 3:
      return this.planar_rotate_reg;
    case 4:
      return this.plane_read;
    case 5:
      return this.planar_mode;
    case 6:
      return this.miscellaneous_graphics_register;
    case 7:
      return this.color_dont_care;
    case 8:
      return this.planar_bitmap;
    default:
  }
  return 0;
};
VGAScreen.prototype.port3D4_write = function(register) {
  "" + register, 256, this.index_crtc = register;
};
VGAScreen.prototype.port3D4_write16 = function(register) {
  this.port3D4_write(register & 255), this.port3D5_write(register >> 8 & 255);
};
VGAScreen.prototype.port3D4_read = function() {
  return "" + this.index_crtc, 256, this.index_crtc;
};
VGAScreen.prototype.port3D5_write = function(value) {
  switch (this.index_crtc) {
    case 1:
      "" + h(value), 256, this.horizontal_display_enable_end !== value && (this.horizontal_display_enable_end = value, this.update_vga_size());
      break;
    case 2:
      this.horizontal_blank_start !== value && (this.horizontal_blank_start = value, this.update_vga_size());
      break;
    case 7:
      "" + h(value), 256;
      var previous_vertical_display_enable_end = this.vertical_display_enable_end;
      this.vertical_display_enable_end &= 255, this.vertical_display_enable_end |= value << 3 & 512 | value << 7 & 256, previous_vertical_display_enable_end !== this.vertical_display_enable_end && this.update_vga_size(), this.line_compare = this.line_compare & 767 | value << 4 & 256;
      var previous_vertical_blank_start = this.vertical_blank_start;
      this.vertical_blank_start = this.vertical_blank_start & 767 | value << 5 & 256, previous_vertical_blank_start !== this.vertical_blank_start && this.update_vga_size(), this.update_layers();
      break;
    case 8:
      "" + h(value), 256, this.preset_row_scan = value, this.update_layers();
      break;
    case 9:
      "" + h(value), 256;
      var previous_max_scan_line = this.max_scan_line;
      this.max_scan_line = value, this.line_compare = this.line_compare & 511 | value << 3 & 512;
      var previous_vertical_blank_start = this.vertical_blank_start;
      this.vertical_blank_start = this.vertical_blank_start & 511 | value << 4 & 512, ((previous_max_scan_line ^ this.max_scan_line) & 159 || previous_vertical_blank_start !== this.vertical_blank_start) && this.update_vga_size(), this.update_cursor_scanline(), this.update_layers(), this.set_font_bitmap(!1);
      break;
    case 10:
      "" + h(value), 256, this.cursor_scanline_start = value, this.update_cursor_scanline();
      break;
    case 11:
      "" + h(value), 256, this.cursor_scanline_end = value, this.update_cursor_scanline();
      break;
    case 12:
      (this.start_address >> 8 & 255) !== value && (this.start_address = this.start_address & 255 | value << 8, this.update_layers(), ~this.crtc_mode & 3 && this.complete_replot()), "" + h(value) + h(this.start_address, 4), 256;
      break;
    case 13:
      (this.start_address & 255) !== value && (this.start_address = this.start_address & 65280 | value, this.update_layers(), ~this.crtc_mode & 3 && this.complete_replot()), "" + h(value) + h(this.start_address, 4), 256;
      break;
    case 14:
      "" + h(value), 256, this.cursor_address = this.cursor_address & 255 | value << 8, this.update_cursor();
      break;
    case 15:
      "" + h(value), 256, this.cursor_address = this.cursor_address & 65280 | value, this.update_cursor();
      break;
    case 18:
      "" + h(value), 256, (this.vertical_display_enable_end & 255) !== value && (this.vertical_display_enable_end = this.vertical_display_enable_end & 768 | value, this.update_vga_size());
      break;
    case 19:
      "" + h(value), 256, this.offset_register !== value && (this.offset_register = value, this.update_vga_size(), ~this.crtc_mode & 3 && this.complete_replot());
      break;
    case 20:
      if ("" + h(value), 256, this.underline_location_register !== value) {
        var previous_underline = this.underline_location_register;
        this.underline_location_register = value, this.update_vga_size(), (previous_underline ^ value) & 64 && this.complete_replot();
      }
      break;
    case 21:
      "" + h(value), 256, (this.vertical_blank_start & 255) !== value && (this.vertical_blank_start = this.vertical_blank_start & 768 | value, this.update_vga_size());
      break;
    case 23:
      if ("" + h(value), 256, this.crtc_mode !== value) {
        var previous_mode = this.crtc_mode;
        this.crtc_mode = value, this.update_vga_size(), (previous_mode ^ value) & 67 && this.complete_replot();
      }
      break;
    case 24:
      "" + h(value), 256, this.line_compare = this.line_compare & 768 | value, this.update_layers();
      break;
    default:
      this.index_crtc < this.crtc.length && (this.crtc[this.index_crtc] = value), "" + h(this.index_crtc) + h(value), 256;
  }
};
VGAScreen.prototype.port3D5_write16 = function(register) {
  "" + h(register, 4), 256, this.port3D5_write(register & 255);
};
VGAScreen.prototype.port3D5_read = function() {
  switch ("" + h(this.index_crtc), 256, this.index_crtc) {
    case 1:
      return this.horizontal_display_enable_end;
    case 2:
      return this.horizontal_blank_start;
    case 7:
      return this.vertical_display_enable_end >> 7 & 2 | this.vertical_blank_start >> 5 & 8 | this.line_compare >> 4 & 16 | this.vertical_display_enable_end >> 3 & 64;
    case 8:
      return this.preset_row_scan;
    case 9:
      return this.max_scan_line;
    case 10:
      return this.cursor_scanline_start;
    case 11:
      return this.cursor_scanline_end;
    case 12:
      return this.start_address & 255;
    case 13:
      return this.start_address >> 8;
    case 14:
      return this.cursor_address >> 8;
    case 15:
      return this.cursor_address & 255;
    case 18:
      return this.vertical_display_enable_end & 255;
    case 19:
      return this.offset_register;
    case 20:
      return this.underline_location_register;
    case 21:
      return this.vertical_blank_start & 255;
    case 23:
      return this.crtc_mode;
    case 24:
      return this.line_compare & 255;
  }
  return this.index_crtc < this.crtc.length ? this.crtc[this.index_crtc] : 0;
};
VGAScreen.prototype.port3D5_read16 = function() {
  return 256, this.port3D5_read();
};
VGAScreen.prototype.port3DA_read = function() {
  256;
  var value = this.port_3DA_value;
  return this.graphical_mode ? (this.port_3DA_value ^= 1, this.port_3DA_value &= 1) : (this.port_3DA_value & 1 && (this.port_3DA_value ^= 8), this.port_3DA_value ^= 1), this.attribute_controller_index = -1, value;
};
VGAScreen.prototype.port1CE_read = function() {
  return this.dispi_index;
};
VGAScreen.prototype.port1CE_write = function(value) {
  this.dispi_index = value;
};
VGAScreen.prototype.port1CF_write = function(value) {
  "" + h(this.dispi_index) + h(value), 256;
  let was_enabled = this.svga_enabled;
  switch (this.dispi_index) {
    case 0:
      value >= 45248 && value <= 45253 ? this.svga_version = value : ("" + h(value), 256, void 0);
      break;
    case 1:
      this.svga_width = value, this.svga_width > MAX_XRES && ("" + this.svga_width + MAX_XRES, 256, this.svga_width = MAX_XRES);
      break;
    case 2:
      this.svga_height = value, this.svga_height > MAX_YRES && ("" + this.svga_height + MAX_YRES, 256, this.svga_height = MAX_YRES);
      break;
    case 3:
      this.svga_bpp = value;
      break;
    case 4:
      this.dispi_enable_value = value, !(value & 1) && this.svga_enabled && this.cpu.flags[0] & FLAG_VM || (this.svga_enabled = (value & 1) === 1, this.svga_enabled && (value & 128) === 0 && (this.svga_memory.fill(0), this.cpu.video_memory_mark_unsaved()));
      break;
    case 5:
      "" + h(value << 16), 256, this.svga_bank_offset = value << 16;
      break;
    case 8:
      "" + h(value), 256, this.svga_offset_x !== value && (this.svga_offset_x = value, this.svga_offset = this.svga_offset_y * this.svga_width + this.svga_offset_x, this.complete_redraw());
      break;
    case 9:
      "" + h(value * this.svga_width) + h(value), 256, this.svga_offset_y !== value && (this.svga_offset_y = value, this.svga_offset = this.svga_offset_y * this.svga_width + this.svga_offset_x, this.complete_redraw());
      break;
    default:
      "" + h(this.dispi_index), 256;
  }
  if (this.svga_enabled && (!this.svga_width || !this.svga_height) && ("" + this.svga_width + this.svga_height, 256, this.svga_enabled = !1), this.svga_bpp, this.svga_bpp === 4 || this.svga_bpp === 8 || this.svga_bpp === 15 || this.svga_bpp === 16 || this.svga_bpp === 24 || this.svga_bpp, "" + this.svga_bpp, this.svga_enabled ? ("" + this.svga_width + this.svga_height + this.svga_bpp, 256, void 0) : (256, void 0), this.svga_enabled && this.dispi_index === 4 && (was_enabled || (this.svga_offset = 0, this.svga_offset_x = 0, this.svga_offset_y = 0), this.graphical_mode = !0, this.screen.set_mode(this.graphical_mode), this.set_size_graphical(this.svga_width, this.svga_height, this.svga_width, this.svga_height, this.svga_bpp)), was_enabled && !this.svga_enabled) {
    let is_graphical = (this.attribute_mode & 1) !== 0;
    this.graphical_mode = is_graphical, this.screen.set_mode(is_graphical), this.update_vga_size(), this.set_font_bitmap(!1), this.complete_redraw();
  }
  this.svga_enabled || (this.svga_bank_offset = 0), this.update_layers();
};
VGAScreen.prototype.port1CF_read = function() {
  return "" + h(this.dispi_index), 256, this.svga_register_read(this.dispi_index);
};
VGAScreen.prototype.svga_register_read = function(n) {
  switch (n) {
    case 0:
      return this.svga_version;
    case 1:
      return this.dispi_enable_value & 2 ? MAX_XRES : this.svga_width;
    case 2:
      return this.dispi_enable_value & 2 ? MAX_YRES : this.svga_height;
    case 3:
      return this.dispi_enable_value & 2 ? MAX_BPP : this.svga_bpp;
    case 4:
      return this.dispi_enable_value;
    case 5:
      return this.svga_bank_offset >>> 16;
    case 6:
      return this.screen_width ? this.screen_width : 1;
    case 8:
      return this.svga_offset_x;
    case 9:
      return this.svga_offset_y;
    case 10:
      return this.vga_memory_size / VGA_BANK_SIZE | 0;
    default:
      "" + h(this.dispi_index), 256;
  }
  return 255;
};
VGAScreen.prototype.vga_replot = function() {
  for (var start = this.diff_plot_min & -16, end = Math.min(this.diff_plot_max | 15, VGA_PIXEL_BUFFER_SIZE - 1), addr_shift = this.vga_addr_shift_count(), addr_substitution = ~this.crtc_mode & 3, shift_mode = this.planar_mode & 96, pel_width = this.attribute_mode & 64, pixel_addr = start; pixel_addr <= end; ) {
    var addr = pixel_addr >>> addr_shift;
    if (addr_substitution) {
      var row = pixel_addr / this.virtual_width | 0, col = pixel_addr - this.virtual_width * row;
      switch (addr_substitution) {
        case 1:
          addr = (row & 1) << 13, row >>>= 1;
          break;
        case 2:
          addr = (row & 1) << 14, row >>>= 1;
          break;
        case 3:
          addr = (row & 3) << 13, row >>>= 2;
          break;
      }
      addr |= (row * this.virtual_width + col >>> addr_shift) + this.start_address;
    }
    var byte0 = this.plane0[addr], byte1 = this.plane1[addr], byte2 = this.plane2[addr], byte3 = this.plane3[addr], shift_loads = new Uint8Array(8);
    switch (shift_mode) {
      // Planar Shift Mode
      // See http://www.osdever.net/FreeVGA/vga/vgaseq.htm
      case 0:
        byte0 <<= 0, byte1 <<= 1, byte2 <<= 2, byte3 <<= 3;
        for (var i = 7; i >= 0; i--)
          shift_loads[7 - i] = byte0 >> i & 1 | byte1 >> i & 2 | byte2 >> i & 4 | byte3 >> i & 8;
        break;
      // Packed Shift Mode, aka Interleaved Shift Mode
      // Video Modes 4h and 5h
      case 32:
        shift_loads[0] = byte0 >> 6 & 3 | byte2 >> 4 & 12, shift_loads[1] = byte0 >> 4 & 3 | byte2 >> 2 & 12, shift_loads[2] = byte0 >> 2 & 3 | byte2 >> 0 & 12, shift_loads[3] = byte0 >> 0 & 3 | byte2 << 2 & 12, shift_loads[4] = byte1 >> 6 & 3 | byte3 >> 4 & 12, shift_loads[5] = byte1 >> 4 & 3 | byte3 >> 2 & 12, shift_loads[6] = byte1 >> 2 & 3 | byte3 >> 0 & 12, shift_loads[7] = byte1 >> 0 & 3 | byte3 << 2 & 12;
        break;
      // 256-Color Shift Mode
      // Video Modes 13h and unchained 256 color
      case 64:
      case 96:
        shift_loads[0] = byte0 >> 4 & 15, shift_loads[1] = byte0 >> 0 & 15, shift_loads[2] = byte1 >> 4 & 15, shift_loads[3] = byte1 >> 0 & 15, shift_loads[4] = byte2 >> 4 & 15, shift_loads[5] = byte2 >> 0 & 15, shift_loads[6] = byte3 >> 4 & 15, shift_loads[7] = byte3 >> 0 & 15;
        break;
    }
    if (pel_width)
      for (var i = 0, j = 0; i < 4; i++, pixel_addr++, j += 2)
        this.pixel_buffer[pixel_addr] = shift_loads[j] << 4 | shift_loads[j + 1];
    else
      for (var i = 0; i < 8; i++, pixel_addr++)
        this.pixel_buffer[pixel_addr] = shift_loads[i];
  }
};
VGAScreen.prototype.vga_redraw = function() {
  var start = this.diff_addr_min, end = Math.min(this.diff_addr_max, VGA_PIXEL_BUFFER_SIZE - 1);
  let buffer = new Int32Array(this.cpu.wasm_memory.buffer, this.dest_buffet_offset, this.virtual_width * this.virtual_height);
  var mask = 255, colorset = 0;
  if (this.attribute_mode & 128 && (mask &= 207, colorset |= this.color_select << 4 & 48), this.attribute_mode & 64)
    for (var pixel_addr = start; pixel_addr <= end; pixel_addr++) {
      var color256 = this.pixel_buffer[pixel_addr] & mask | colorset, color = this.vga256_palette[color256];
      buffer[pixel_addr] = color & 65280 | color << 16 | color >> 16 | 4278190080;
    }
  else {
    mask &= 63, colorset |= this.color_select << 4 & 192;
    for (var pixel_addr = start; pixel_addr <= end; pixel_addr++) {
      var color16 = this.pixel_buffer[pixel_addr] & this.color_plane_enable, color256 = this.dac_map[color16] & mask | colorset, color = this.vga256_palette[color256];
      buffer[pixel_addr] = color & 65280 | color << 16 | color >> 16 | 4278190080;
    }
  }
};
VGAScreen.prototype.screen_fill_buffer = function() {
  if (!this.graphical_mode) {
    this.update_vertical_retrace();
    return;
  }
  if (this.image_data.data.buffer !== this.cpu.wasm_memory.buffer) {
    let buffer = new Uint8ClampedArray(this.cpu.wasm_memory.buffer, this.dest_buffet_offset, 4 * this.virtual_width * this.virtual_height);
    this.image_data = create_image_data(buffer, this.virtual_width, this.virtual_height), this.update_layers();
  }
  if (this.svga_enabled) {
    let min_y = 0, max_y = this.svga_height;
    if (this.svga_bpp === 8)
      new Int32Array(this.cpu.wasm_memory.buffer, this.cpu.svga_palette_get_ptr(), 256).set(this.vga256_palette), this.cpu.svga_fill_pixel_buffer_8bpp(this.svga_offset, this.screen_width * this.screen_height);
    else {
      this.cpu.svga_fill_pixel_buffer(this.svga_bpp, this.svga_offset);
      let bytes_per_pixel = this.svga_bpp === 15 ? 2 : this.svga_bpp / 8;
      min_y = ((this.cpu.svga_dirty_bitmap_min_offset[0] / bytes_per_pixel | 0) - this.svga_offset) / this.svga_width | 0, max_y = (((this.cpu.svga_dirty_bitmap_max_offset[0] / bytes_per_pixel | 0) - this.svga_offset) / this.svga_width | 0) + 1;
    }
    min_y < max_y && (min_y = Math.max(min_y, 0), max_y = Math.min(max_y, this.svga_height), this.screen.update_buffer([{
      image_data: this.image_data,
      screen_x: 0,
      screen_y: min_y,
      buffer_x: 0,
      buffer_y: min_y,
      buffer_width: this.svga_width,
      buffer_height: max_y - min_y
    }]));
  } else
    this.vga_replot(), this.vga_redraw(), this.screen.update_buffer(this.layers);
  this.reset_diffs(), this.update_vertical_retrace();
};
VGAScreen.prototype.set_font_bitmap = function(font_plane_dirty) {
  let height = this.max_scan_line & 31;
  if (height && !this.graphical_mode) {
    let width_dbl = !!(this.clocking_mode & 8), width_9px = !width_dbl && !(this.clocking_mode & 1), copy_8th_col = !!(this.attribute_mode & 4);
    this.screen.set_font_bitmap(
      height + 1,
      // int height, font height 1..32px
      width_9px,
      // bool width_9px, True: font width 9px, else 8px
      width_dbl,
      // bool width_dbl, True: font width 16px (overrides width_9px)
      copy_8th_col,
      // bool copy_8th_col, True: duplicate 8th into 9th column in ASCII chars 0xC0-0xDF
      this.plane2,
      // Uint8Array font_bitmap[64k], static
      font_plane_dirty
      // bool bitmap_changed, True: content of this.plane2 has changed
    );
  }
};
VGAScreen.prototype.set_font_page = function() {
  let linear_index_map = [0, 2, 4, 6, 1, 3, 5, 7], vga_index_a = (this.character_map_select & 12) >> 2 | (this.character_map_select & 32) >> 3, vga_index_b = this.character_map_select & 3 | (this.character_map_select & 16) >> 2;
  this.font_page_ab_enabled = vga_index_a !== vga_index_b, this.screen.set_font_page(linear_index_map[vga_index_a], linear_index_map[vga_index_b]), this.complete_redraw();
};

// src/virtio_balloon.js
var VIRTIO_BALLOON_F_STATS_VQ = 1;
var VIRTIO_BALLOON_F_FREE_PAGE_HINT = 3, STAT_NAMES = [
  "SWAP_IN",
  "SWAP_OUT",
  "MAJFLT",
  "MINFLT",
  "MEMFREE",
  "MEMTOT",
  "AVAIL",
  "CACHES",
  "HTLB_PGALLOC",
  "HTLB_PGFAIL"
];
function VirtioBalloon(cpu, bus) {
  this.bus = bus, this.num_pages = 0, this.actual = 0, this.fp_cmd = 0, this.zeroed = 0;
  let queues = [
    { size_supported: 32, notify_offset: 0 },
    { size_supported: 32, notify_offset: 0 },
    { size_supported: 2, notify_offset: 1 },
    { size_supported: 64, notify_offset: 2 }
  ];
  this.virtio = new VirtIO(
    cpu,
    {
      name: "virtio-balloon",
      pci_id: 88,
      device_id: 4165,
      subsystem_device_id: 5,
      common: {
        initial_port: 55296,
        queues,
        features: [
          VIRTIO_BALLOON_F_STATS_VQ,
          VIRTIO_BALLOON_F_FREE_PAGE_HINT,
          VIRTIO_F_VERSION_1
        ],
        on_driver_ok: () => {
          2048;
        }
      },
      notification: {
        initial_port: 55552,
        single_handler: !1,
        handlers: [
          (queue_id) => {
            let queue = this.virtio.queues[queue_id];
            for (; queue.has_request(); ) {
              let bufchain = queue.pop_request(), buffer = new Uint8Array(bufchain.length_readable);
              bufchain.get_next_blob(buffer), this.virtio.queues[queue_id].push_reply(bufchain);
              let n = buffer.byteLength / 4;
              this.actual += queue_id === 0 ? n : -n;
            }
            this.virtio.queues[queue_id].flush_replies();
          },
          (queue_id) => {
            let queue = this.virtio.queues[queue_id];
            if (queue.has_request()) {
              let bufchain = queue.pop_request(), buffer = new Uint8Array(bufchain.length_readable);
              bufchain.get_next_blob(buffer);
              let result = {};
              for (let i = 0; i < bufchain.length_readable; i += 10) {
                let [cat, value] = Unmarshall(["h", "d"], buffer, { offset: i });
                result[STAT_NAMES[cat]] = value;
              }
              this.virtio.queues[queue_id].push_reply(bufchain), this.stats_cb && this.stats_cb(result);
            }
          },
          (queue_id) => {
            let queue = this.virtio.queues[queue_id];
            for (; queue.has_request(); ) {
              let bufchain = queue.pop_request();
              if (bufchain.length_readable > 0) {
                let buffer = new Uint8Array(bufchain.length_readable);
                bufchain.get_next_blob(buffer);
                let [cmd] = Unmarshall(["w"], buffer, { offset: 0 });
                cmd === 0 && (this.free_cb && this.free_cb(this.zeroed), this.fp_cmd > 1 && (this.fp_cmd = 1), this.virtio.notify_config_changes());
              }
              if (bufchain.length_writable > 0) {
                let zeros = new Uint8Array(0);
                for (let i = 0; i < bufchain.write_buffers.length; ++i) {
                  let b = bufchain.write_buffers[i];
                  this.zeroed += b.len, this.virtio.cpu.zero_memory(b.addr_low, b.len);
                }
              }
              this.virtio.queues[queue_id].push_reply(bufchain);
            }
            this.virtio.queues[queue_id].flush_replies();
          }
        ]
      },
      isr_status: {
        initial_port: 55040
      },
      device_specific: {
        initial_port: 54784,
        struct: [
          {
            bytes: 4,
            name: "num_pages",
            read: () => this.num_pages,
            write: (data) => {
            }
          },
          {
            bytes: 4,
            name: "actual",
            read: () => this.actual,
            write: (data) => {
            }
          },
          {
            bytes: 4,
            name: "free_page_hint_cmd_id",
            read: () => this.fp_cmd,
            write: (data) => {
            }
          }
        ]
      }
    }
  );
}
VirtioBalloon.prototype.Inflate = function(amount) {
  this.num_pages += amount, this.virtio.notify_config_changes();
};
VirtioBalloon.prototype.Deflate = function(amount) {
  this.num_pages -= amount, this.virtio.notify_config_changes();
};
VirtioBalloon.prototype.Cleanup = function(cb) {
  this.fp_cmd = 2, this.free_cb = cb, this.zeroed = 0, this.virtio.notify_config_changes();
};
VirtioBalloon.prototype.get_state = function() {
  let state = [];
  return state[0] = this.virtio, state[1] = this.num_pages, state[2] = this.actual, state;
};
VirtioBalloon.prototype.set_state = function(state) {
  this.virtio.set_state(state[0]), this.num_pages = state[1], this.actual = state[2];
};
VirtioBalloon.prototype.GetStats = function(data) {
  this.stats_cb = data;
  let queue = this.virtio.queues[2];
  for (; queue.has_request(); ) {
    let bufchain = queue.pop_request();
    this.virtio.queues[2].push_reply(bufchain);
  }
  this.virtio.queues[2].flush_replies();
};
VirtioBalloon.prototype.Reset = function() {
};

// src/browser/filestorage.js
function FileStorageInterface() {
}
FileStorageInterface.prototype.read = function(sha256sum, offset, count, file_size) {
};
FileStorageInterface.prototype.cache = function(sha256sum, data) {
};
FileStorageInterface.prototype.uncache = function(sha256sum) {
};
function MemoryFileStorage() {
  this.filedata = /* @__PURE__ */ new Map();
}
MemoryFileStorage.prototype.read = async function(sha256sum, offset, count) {
  let data = this.filedata.get(sha256sum);
  return data ? data.subarray(offset, offset + count) : null;
};
MemoryFileStorage.prototype.cache = async function(sha256sum, data) {
  this.filedata.set(sha256sum, data);
};
MemoryFileStorage.prototype.uncache = function(sha256sum) {
  this.filedata.delete(sha256sum);
};
function ServerFileStorageWrapper(file_storage, baseurl, zstd_decompress) {
  baseurl.endsWith("/") || (baseurl += "/"), this.storage = file_storage, this.baseurl = baseurl, this.zstd_decompress = zstd_decompress;
}
ServerFileStorageWrapper.prototype.load_from_server = function(sha256sum, file_size) {
  return new Promise((resolve, reject) => {
    load_file(this.baseurl + sha256sum, { done: async (buffer) => {
      let data = new Uint8Array(buffer);
      sha256sum.endsWith(".zst") && (data = new Uint8Array(
        this.zstd_decompress(file_size, data)
      )), await this.cache(sha256sum, data), resolve(data);
    } });
  });
};
ServerFileStorageWrapper.prototype.read = async function(sha256sum, offset, count, file_size) {
  let data = await this.storage.read(sha256sum, offset, count, file_size);
  return data || (await this.load_from_server(sha256sum, file_size)).subarray(offset, offset + count);
};
ServerFileStorageWrapper.prototype.cache = async function(sha256sum, data) {
  return await this.storage.cache(sha256sum, data);
};
ServerFileStorageWrapper.prototype.uncache = function(sha256sum) {
  this.storage.uncache(sha256sum);
};

// lib/filesystem.js
var S_IFMT = 61440, S_IFSOCK = 49152, S_IFLNK = 40960, S_IFREG = 32768;
var S_IFDIR = 16384;
var STATUS_INVALID = -1, STATUS_OK = 0, STATUS_ON_STORAGE = 2, STATUS_UNLINKED = 4, STATUS_FORWARDING = 5, texten2 = new TextEncoder(), JSONFS_VERSION = 3, JSONFS_IDX_NAME = 0, JSONFS_IDX_SIZE = 1, JSONFS_IDX_MTIME = 2, JSONFS_IDX_MODE = 3, JSONFS_IDX_UID = 4, JSONFS_IDX_GID = 5, JSONFS_IDX_TARGET = 6, JSONFS_IDX_SHA256 = 6;
function FS(storage, qidcounter) {
  this.inodes = [], this.storage = storage, this.qidcounter = qidcounter || { last_qidnumber: 0 }, this.inodedata = {}, this.total_size = 256 * 1024 * 1024 * 1024, this.used_size = 0, this.mounts = [], this.CreateDirectory("", -1);
}
FS.prototype.get_state = function() {
  let state = [];
  state[0] = this.inodes, state[1] = this.qidcounter.last_qidnumber, state[2] = [];
  for (let [id, data] of Object.entries(this.inodedata))
    (this.inodes[id].mode & S_IFDIR) === 0 && state[2].push([id, data]);
  return state[3] = this.total_size, state[4] = this.used_size, state = state.concat(this.mounts), state;
};
FS.prototype.set_state = function(state) {
  this.inodes = state[0].map((state2) => {
    let inode = new Inode(0);
    return inode.set_state(state2), inode;
  }), this.qidcounter.last_qidnumber = state[1], this.inodedata = {};
  for (let [key, value] of state[2])
    value.buffer.byteLength !== value.byteLength && (value = value.slice()), this.inodedata[key] = value;
  this.total_size = state[3], this.used_size = state[4], this.mounts = state.slice(5);
};
FS.prototype.load_from_json = function(fs) {
  if (fs.version !== JSONFS_VERSION)
    throw "The filesystem JSON format has changed. Please recreate the filesystem JSON.";
  var fsroot = fs.fsroot;
  this.used_size = fs.size;
  for (var i = 0; i < fsroot.length; i++)
    this.LoadRecursive(fsroot[i], 0);
};
FS.prototype.LoadRecursive = function(data, parentid) {
  var inode = this.CreateInode();
  let name = data[JSONFS_IDX_NAME];
  inode.size = data[JSONFS_IDX_SIZE], inode.mtime = data[JSONFS_IDX_MTIME], inode.ctime = inode.mtime, inode.atime = inode.mtime, inode.mode = data[JSONFS_IDX_MODE], inode.uid = data[JSONFS_IDX_UID], inode.gid = data[JSONFS_IDX_GID];
  var ifmt = inode.mode & S_IFMT;
  ifmt === S_IFDIR ? (this.PushInode(inode, parentid, name), this.LoadDir(this.inodes.length - 1, data[JSONFS_IDX_TARGET])) : ifmt === S_IFREG ? (inode.status = STATUS_ON_STORAGE, inode.sha256sum = data[JSONFS_IDX_SHA256], inode.sha256sum, this.PushInode(inode, parentid, name)) : ifmt === S_IFLNK ? (inode.symlink = data[JSONFS_IDX_TARGET], this.PushInode(inode, parentid, name)) : ifmt === S_IFSOCK || ("" + h(ifmt) + name, 4194304, void 0);
};
FS.prototype.LoadDir = function(parentid, children) {
  for (var i = 0; i < children.length; i++)
    this.LoadRecursive(children[i], parentid);
};
FS.prototype.should_be_linked = function(inode) {
  return !this.is_forwarder(inode) || inode.foreign_id === 0;
};
FS.prototype.link_under_dir = function(parentid, idx, name) {
  let inode = this.inodes[idx], parent_inode = this.inodes[parentid];
  this.is_forwarder(parent_inode), this.IsDirectory(parentid), this.should_be_linked(inode), inode.nlinks >= 0, "" + inode.nlinks, parent_inode.direntries.has(name), "" + name, parent_inode.direntries.set(name, idx), inode.nlinks++, this.IsDirectory(idx) && (inode.direntries.has(".."), inode.direntries.has(".") || inode.nlinks++, inode.direntries.set(".", idx), inode.direntries.set("..", parentid), parent_inode.nlinks++);
};
FS.prototype.unlink_from_dir = function(parentid, name) {
  let idx = this.Search(parentid, name), inode = this.inodes[idx], parent_inode = this.inodes[parentid];
  if (this.is_forwarder(parent_inode), this.IsDirectory(parentid), !parent_inode.direntries.delete(name)) {
    "" + name;
    return;
  }
  inode.nlinks--, this.IsDirectory(idx) && (inode.direntries.get(".."), inode.direntries.delete(".."), parent_inode.nlinks--), inode.nlinks >= 0, "" + inode.nlinks;
};
FS.prototype.PushInode = function(inode, parentid, name) {
  if (parentid !== -1) {
    this.inodes.push(inode), inode.fid = this.inodes.length - 1, this.link_under_dir(parentid, inode.fid, name);
    return;
  } else if (this.inodes.length === 0) {
    this.inodes.push(inode), inode.direntries.set(".", 0), inode.direntries.set("..", 0), inode.nlinks = 2;
    return;
  }
  "" + name;
};
function Inode(qidnumber) {
  this.direntries = /* @__PURE__ */ new Map(), this.status = 0, this.size = 0, this.uid = 0, this.gid = 0, this.fid = 0, this.ctime = 0, this.atime = 0, this.mtime = 0, this.major = 0, this.minor = 0, this.symlink = "", this.mode = 493, this.qid = {
    type: 0,
    version: 0,
    path: qidnumber
  }, this.caps = void 0, this.nlinks = 0, this.sha256sum = "", this.locks = [], this.mount_id = -1, this.foreign_id = -1;
}
Inode.prototype.get_state = function() {
  let state = [];
  return state[0] = this.mode, (this.mode & S_IFMT) === S_IFDIR ? state[1] = [...this.direntries] : (this.mode & S_IFMT) === S_IFREG ? state[1] = this.sha256sum : (this.mode & S_IFMT) === S_IFLNK ? state[1] = this.symlink : (this.mode & S_IFMT) === S_IFSOCK ? state[1] = [this.minor, this.major] : state[1] = null, state[2] = this.locks, state[3] = this.status, state[4] = this.size, state[5] = this.uid, state[6] = this.gid, state[7] = this.fid, state[8] = this.ctime, state[9] = this.atime, state[10] = this.mtime, state[11] = this.qid.version, state[12] = this.qid.path, state[13] = this.nlinks, state;
};
Inode.prototype.set_state = function(state) {
  if (this.mode = state[0], (this.mode & S_IFMT) === S_IFDIR) {
    this.direntries = /* @__PURE__ */ new Map();
    for (let [name, entry] of state[1])
      this.direntries.set(name, entry);
  } else (this.mode & S_IFMT) === S_IFREG ? this.sha256sum = state[1] : (this.mode & S_IFMT) === S_IFLNK ? this.symlink = state[1] : (this.mode & S_IFMT) === S_IFSOCK && ([this.minor, this.major] = state[1]);
  this.locks = [];
  for (let lock_state of state[2]) {
    let lock = new FSLockRegion();
    lock.set_state(lock_state), this.locks.push(lock);
  }
  this.status = state[3], this.size = state[4], this.uid = state[5], this.gid = state[6], this.fid = state[7], this.ctime = state[8], this.atime = state[9], this.mtime = state[10], this.qid.type = (this.mode & S_IFMT) >> 8, this.qid.version = state[11], this.qid.path = state[12], this.nlinks = state[13];
};
FS.prototype.divert = function(parentid, filename) {
  let old_idx = this.Search(parentid, filename), old_inode = this.inodes[old_idx], new_inode = new Inode(-1);
  "" + filename, this.IsDirectory(old_idx) || old_inode.nlinks <= 1, "" + filename + old_inode.nlinks, Object.assign(new_inode, old_inode);
  let idx = this.inodes.length;
  if (this.inodes.push(new_inode), new_inode.fid = idx, this.is_forwarder(old_inode) && this.mounts[old_inode.mount_id].backtrack.set(old_inode.foreign_id, idx), this.should_be_linked(old_inode) && (this.unlink_from_dir(parentid, filename), this.link_under_dir(parentid, idx, filename)), this.IsDirectory(old_idx) && !this.is_forwarder(old_inode))
    for (let [name, child_id] of new_inode.direntries)
      name === "." || name === ".." || this.IsDirectory(child_id) && this.inodes[child_id].direntries.set("..", idx);
  return this.inodedata[idx] = this.inodedata[old_idx], delete this.inodedata[old_idx], old_inode.direntries = /* @__PURE__ */ new Map(), old_inode.nlinks = 0, idx;
};
FS.prototype.copy_inode = function(src_inode, dest_inode) {
  Object.assign(dest_inode, src_inode, {
    fid: dest_inode.fid,
    direntries: dest_inode.direntries,
    nlinks: dest_inode.nlinks
  });
};
FS.prototype.CreateInode = function() {
  let now = Math.round(Date.now() / 1e3), inode = new Inode(++this.qidcounter.last_qidnumber);
  return inode.atime = inode.ctime = inode.mtime = now, inode;
};
FS.prototype.CreateDirectory = function(name, parentid) {
  let parent_inode = this.inodes[parentid];
  if (parentid >= 0 && this.is_forwarder(parent_inode)) {
    let foreign_parentid = parent_inode.foreign_id, foreign_id = this.follow_fs(parent_inode).CreateDirectory(name, foreign_parentid);
    return this.create_forwarder(parent_inode.mount_id, foreign_id);
  }
  var x = this.CreateInode();
  return x.mode = 511 | S_IFDIR, parentid >= 0 && (x.uid = this.inodes[parentid].uid, x.gid = this.inodes[parentid].gid, x.mode = this.inodes[parentid].mode & 511 | S_IFDIR), x.qid.type = S_IFDIR >> 8, this.PushInode(x, parentid, name), this.NotifyListeners(this.inodes.length - 1, "newdir"), this.inodes.length - 1;
};
FS.prototype.CreateFile = function(filename, parentid) {
  let parent_inode = this.inodes[parentid];
  if (this.is_forwarder(parent_inode)) {
    let foreign_parentid = parent_inode.foreign_id, foreign_id = this.follow_fs(parent_inode).CreateFile(filename, foreign_parentid);
    return this.create_forwarder(parent_inode.mount_id, foreign_id);
  }
  var x = this.CreateInode();
  return x.uid = this.inodes[parentid].uid, x.gid = this.inodes[parentid].gid, x.qid.type = S_IFREG >> 8, x.mode = this.inodes[parentid].mode & 438 | S_IFREG, this.PushInode(x, parentid, filename), this.NotifyListeners(this.inodes.length - 1, "newfile"), this.inodes.length - 1;
};
FS.prototype.CreateNode = function(filename, parentid, major, minor) {
  let parent_inode = this.inodes[parentid];
  if (this.is_forwarder(parent_inode)) {
    let foreign_parentid = parent_inode.foreign_id, foreign_id = this.follow_fs(parent_inode).CreateNode(filename, foreign_parentid, major, minor);
    return this.create_forwarder(parent_inode.mount_id, foreign_id);
  }
  var x = this.CreateInode();
  return x.major = major, x.minor = minor, x.uid = this.inodes[parentid].uid, x.gid = this.inodes[parentid].gid, x.qid.type = S_IFSOCK >> 8, x.mode = this.inodes[parentid].mode & 438, this.PushInode(x, parentid, filename), this.inodes.length - 1;
};
FS.prototype.CreateSymlink = function(filename, parentid, symlink) {
  let parent_inode = this.inodes[parentid];
  if (this.is_forwarder(parent_inode)) {
    let foreign_parentid = parent_inode.foreign_id, foreign_id = this.follow_fs(parent_inode).CreateSymlink(filename, foreign_parentid, symlink);
    return this.create_forwarder(parent_inode.mount_id, foreign_id);
  }
  var x = this.CreateInode();
  return x.uid = this.inodes[parentid].uid, x.gid = this.inodes[parentid].gid, x.qid.type = S_IFLNK >> 8, x.symlink = symlink, x.mode = S_IFLNK, this.PushInode(x, parentid, filename), this.inodes.length - 1;
};
FS.prototype.CreateTextFile = async function(filename, parentid, str) {
  let parent_inode = this.inodes[parentid];
  if (this.is_forwarder(parent_inode)) {
    let foreign_parentid = parent_inode.foreign_id, foreign_id = await this.follow_fs(parent_inode).CreateTextFile(filename, foreign_parentid, str);
    return this.create_forwarder(parent_inode.mount_id, foreign_id);
  }
  var id = this.CreateFile(filename, parentid), x = this.inodes[id], data = new Uint8Array(str.length);
  x.size = str.length;
  for (var j = 0; j < str.length; j++)
    data[j] = str.charCodeAt(j);
  return await this.set_data(id, data), id;
};
FS.prototype.CreateBinaryFile = async function(filename, parentid, buffer) {
  let parent_inode = this.inodes[parentid];
  if (this.is_forwarder(parent_inode)) {
    let foreign_parentid = parent_inode.foreign_id, foreign_id = await this.follow_fs(parent_inode).CreateBinaryFile(filename, foreign_parentid, buffer);
    return this.create_forwarder(parent_inode.mount_id, foreign_id);
  }
  var id = this.CreateFile(filename, parentid), x = this.inodes[id], data = new Uint8Array(buffer.length);
  return data.set(buffer), await this.set_data(id, data), x.size = buffer.length, id;
};
FS.prototype.OpenInode = async function(id, mode) {
  var inode = this.inodes[id];
  if (this.is_forwarder(inode))
    return await this.follow_fs(inode).OpenInode(inode.foreign_id, mode);
  (inode.mode & S_IFMT) === S_IFDIR && this.FillDirectory(id);
};
FS.prototype.CloseInode = async function(id) {
  var inode = this.inodes[id];
  if (this.is_forwarder(inode))
    return await this.follow_fs(inode).CloseInode(inode.foreign_id);
  inode.status === STATUS_ON_STORAGE && this.storage.uncache(inode.sha256sum), inode.status === STATUS_UNLINKED && (inode.status = STATUS_INVALID, await this.DeleteData(id));
};
FS.prototype.Rename = async function(olddirid, oldname, newdirid, newname) {
  if (olddirid === newdirid && oldname === newname)
    return 0;
  var oldid = this.Search(olddirid, oldname);
  if (oldid === -1)
    return -ENOENT;
  var oldpath = this.GetFullPath(olddirid) + "/" + oldname, newid = this.Search(newdirid, newname);
  if (newid !== -1) {
    let ret = this.Unlink(newdirid, newname);
    if (ret < 0) return ret;
  }
  var idx = oldid, inode = this.inodes[idx];
  let olddir = this.inodes[olddirid], newdir = this.inodes[newdirid];
  if (!this.is_forwarder(olddir) && !this.is_forwarder(newdir))
    this.unlink_from_dir(olddirid, oldname), this.link_under_dir(newdirid, idx, newname), inode.qid.version++;
  else if (this.is_forwarder(olddir) && olddir.mount_id === newdir.mount_id) {
    let ret = await this.follow_fs(olddir).Rename(olddir.foreign_id, oldname, newdir.foreign_id, newname);
    if (ret < 0) return ret;
  } else {
    if (this.is_a_root(idx))
      return "" + oldname, 4194304, -EPERM;
    if (!this.IsDirectory(idx) && this.GetInode(idx).nlinks > 1)
      return "" + oldname, 4194304, -EPERM;
    {
      let diverted_old_idx = this.divert(olddirid, oldname), old_real_inode = this.GetInode(idx), data = await this.Read(diverted_old_idx, 0, old_real_inode.size);
      if (this.is_forwarder(newdir)) {
        let foreign_fs = this.follow_fs(newdir), foreign_id = this.IsDirectory(diverted_old_idx) ? foreign_fs.CreateDirectory(newname, newdir.foreign_id) : foreign_fs.CreateFile(newname, newdir.foreign_id), new_real_inode = foreign_fs.GetInode(foreign_id);
        this.copy_inode(old_real_inode, new_real_inode), this.set_forwarder(idx, newdir.mount_id, foreign_id);
      } else
        this.delete_forwarder(inode), this.copy_inode(old_real_inode, inode), this.link_under_dir(newdirid, idx, newname);
      if (await this.ChangeSize(idx, old_real_inode.size), data && data.length && await this.Write(idx, 0, data.length, data), this.IsDirectory(idx))
        for (let child_filename of this.GetChildren(diverted_old_idx)) {
          let ret2 = await this.Rename(diverted_old_idx, child_filename, idx, child_filename);
          if (ret2 < 0) return ret2;
        }
      await this.DeleteData(diverted_old_idx);
      let ret = this.Unlink(olddirid, oldname);
      if (ret < 0) return ret;
    }
  }
  return this.NotifyListeners(idx, "rename", { oldpath }), 0;
};
FS.prototype.Write = async function(id, offset, count, buffer) {
  this.NotifyListeners(id, "write");
  var inode = this.inodes[id];
  if (this.is_forwarder(inode)) {
    let foreign_id = inode.foreign_id;
    await this.follow_fs(inode).Write(foreign_id, offset, count, buffer);
    return;
  }
  var data = await this.get_buffer(id);
  !data || data.length < offset + count ? (await this.ChangeSize(id, Math.floor((offset + count) * 3 / 2)), inode.size = offset + count, data = await this.get_buffer(id)) : inode.size < offset + count && (inode.size = offset + count), buffer && data.set(buffer.subarray(0, count), offset), await this.set_data(id, data);
};
FS.prototype.Read = async function(inodeid, offset, count) {
  let inode = this.inodes[inodeid];
  if (this.is_forwarder(inode)) {
    let foreign_id = inode.foreign_id;
    return await this.follow_fs(inode).Read(foreign_id, offset, count);
  }
  return await this.get_data(inodeid, offset, count);
};
FS.prototype.Search = function(parentid, name) {
  let parent_inode = this.inodes[parentid];
  if (this.is_forwarder(parent_inode)) {
    let foreign_parentid = parent_inode.foreign_id, foreign_id = this.follow_fs(parent_inode).Search(foreign_parentid, name);
    return foreign_id === -1 ? -1 : this.get_forwarder(parent_inode.mount_id, foreign_id);
  }
  let childid = parent_inode.direntries.get(name);
  return childid === void 0 ? -1 : childid;
};
FS.prototype.CountUsedInodes = function() {
  let count = this.inodes.length;
  for (let { fs, backtrack } of this.mounts)
    count += fs.CountUsedInodes(), count -= backtrack.size;
  return count;
};
FS.prototype.CountFreeInodes = function() {
  let count = 1048576;
  for (let { fs } of this.mounts)
    count += fs.CountFreeInodes();
  return count;
};
FS.prototype.GetTotalSize = function() {
  let size = this.used_size;
  for (let { fs } of this.mounts)
    size += fs.GetTotalSize();
  return size;
};
FS.prototype.GetSpace = function() {
  let size = this.total_size;
  for (let { fs } of this.mounts)
    size += fs.GetSpace();
  return this.total_size;
};
FS.prototype.GetDirectoryName = function(idx) {
  let parent_inode = this.inodes[this.GetParent(idx)];
  if (this.is_forwarder(parent_inode))
    return this.follow_fs(parent_inode).GetDirectoryName(this.inodes[idx].foreign_id);
  if (!parent_inode) return "";
  for (let [name, childid] of parent_inode.direntries)
    if (childid === idx) return name;
  return "";
};
FS.prototype.GetFullPath = function(idx) {
  this.IsDirectory(idx);
  for (var path = ""; idx !== 0; )
    path = "/" + this.GetDirectoryName(idx) + path, idx = this.GetParent(idx);
  return path.substring(1);
};
FS.prototype.Link = function(parentid, targetid, name) {
  if (this.IsDirectory(targetid))
    return -EPERM;
  let parent_inode = this.inodes[parentid], inode = this.inodes[targetid];
  return this.is_forwarder(parent_inode) ? !this.is_forwarder(inode) || inode.mount_id !== parent_inode.mount_id ? (4194304, -EPERM) : this.follow_fs(parent_inode).Link(parent_inode.foreign_id, inode.foreign_id, name) : this.is_forwarder(inode) ? (4194304, -EPERM) : (this.link_under_dir(parentid, targetid, name), 0);
};
FS.prototype.Unlink = function(parentid, name) {
  if (name === "." || name === "..")
    return -EPERM;
  let idx = this.Search(parentid, name), inode = this.inodes[idx], parent_inode = this.inodes[parentid];
  if (this.is_forwarder(parent_inode)) {
    this.is_forwarder(inode);
    let foreign_parentid = parent_inode.foreign_id;
    return this.follow_fs(parent_inode).Unlink(foreign_parentid, name);
  }
  return this.IsDirectory(idx) && !this.IsEmpty(idx) ? -ENOTEMPTY : (this.unlink_from_dir(parentid, name), inode.nlinks === 0 && (inode.status = STATUS_UNLINKED, this.NotifyListeners(idx, "delete")), 0);
};
FS.prototype.DeleteData = async function(idx) {
  let inode = this.inodes[idx];
  if (this.is_forwarder(inode)) {
    await this.follow_fs(inode).DeleteData(inode.foreign_id);
    return;
  }
  inode.size = 0, delete this.inodedata[idx];
};
FS.prototype.get_buffer = async function(idx) {
  let inode = this.inodes[idx];
  return `${idx}`, this.inodedata[idx] ? this.inodedata[idx] : inode.status === STATUS_ON_STORAGE ? (inode.sha256sum, await this.storage.read(inode.sha256sum, 0, inode.size, inode.size)) : null;
};
FS.prototype.get_data = async function(idx, offset, count) {
  let inode = this.inodes[idx];
  return `${idx}`, this.inodedata[idx] ? this.inodedata[idx].subarray(offset, offset + count) : inode.status === STATUS_ON_STORAGE ? (inode.sha256sum, await this.storage.read(inode.sha256sum, offset, count, inode.size)) : null;
};
FS.prototype.set_data = async function(idx, buffer) {
  this.inodedata[idx] = buffer, this.inodes[idx].status === STATUS_ON_STORAGE && (this.inodes[idx].status = STATUS_OK, this.storage.uncache(this.inodes[idx].sha256sum));
};
FS.prototype.GetInode = function(idx) {
  isNaN(idx), idx >= 0 && idx < this.inodes.length, "" + idx;
  let inode = this.inodes[idx];
  return this.is_forwarder(inode) ? this.follow_fs(inode).GetInode(inode.foreign_id) : inode;
};
FS.prototype.ChangeSize = async function(idx, newsize) {
  var inode = this.GetInode(idx), temp = await this.get_data(idx, 0, inode.size);
  if (newsize !== inode.size) {
    var data = new Uint8Array(newsize);
    if (inode.size = newsize, temp) {
      var size = Math.min(temp.length, inode.size);
      data.set(temp.subarray(0, size), 0);
    }
    await this.set_data(idx, data);
  }
};
FS.prototype.SearchPath = function(path) {
  path = path.replace("//", "/");
  var walk = path.split("/");
  walk.length > 0 && walk[walk.length - 1].length === 0 && walk.pop(), walk.length > 0 && walk[0].length === 0 && walk.shift();
  let n = walk.length;
  var parentid = -1, id = 0;
  let forward_path = null;
  for (var i = 0; i < n; i++)
    if (parentid = id, id = this.Search(parentid, walk[i]), !forward_path && this.is_forwarder(this.inodes[parentid]) && (forward_path = "/" + walk.slice(i).join("/")), id === -1)
      return i < n - 1 ? { id: -1, parentid: -1, name: walk[i], forward_path } : { id: -1, parentid, name: walk[i], forward_path };
  return { id, parentid, name: walk[i], forward_path };
};
FS.prototype.GetRecursiveList = function(dirid, list) {
  if (this.is_forwarder(this.inodes[dirid])) {
    let foreign_fs = this.follow_fs(this.inodes[dirid]), foreign_dirid = this.inodes[dirid].foreign_id, mount_id = this.inodes[dirid].mount_id, foreign_start = list.length;
    foreign_fs.GetRecursiveList(foreign_dirid, list);
    for (let i = foreign_start; i < list.length; i++)
      list[i].parentid = this.get_forwarder(mount_id, list[i].parentid);
    return;
  }
  for (let [name, id] of this.inodes[dirid].direntries)
    name !== "." && name !== ".." && (list.push({ parentid: dirid, name }), this.IsDirectory(id) && this.GetRecursiveList(id, list));
};
FS.prototype.RecursiveDelete = function(path) {
  var to_delete = [], ids = this.SearchPath(path);
  if (ids.id !== -1) {
    this.GetRecursiveList(ids.id, to_delete);
    for (var i = to_delete.length - 1; i >= 0; i--) {
      let ret = this.Unlink(to_delete[i].parentid, to_delete[i].name);
      "" + to_delete[i].parentid + to_delete[i].name + -ret;
    }
  }
};
FS.prototype.DeleteNode = function(path) {
  var ids = this.SearchPath(path);
  if (ids.id !== -1) {
    if ((this.inodes[ids.id].mode & S_IFMT) === S_IFREG) {
      let ret = this.Unlink(ids.parentid, ids.name);
      "" + -ret;
    } else if ((this.inodes[ids.id].mode & S_IFMT) === S_IFDIR) {
      this.RecursiveDelete(path);
      let ret = this.Unlink(ids.parentid, ids.name);
      "" + -ret;
    }
  }
};
FS.prototype.NotifyListeners = function(id, action, info) {
};
FS.prototype.Check = function() {
  for (var i = 1; i < this.inodes.length; i++)
    if (this.inodes[i].status !== STATUS_INVALID) {
      var inode = this.GetInode(i);
      if (inode.nlinks < 0 && ("" + inode.nlinks + i, 4194304, void 0), this.IsDirectory(i)) {
        let inode2 = this.GetInode(i);
        this.IsDirectory(i) && this.GetParent(i) < 0 && ("" + i, 4194304, void 0);
        for (let [name, id] of inode2.direntries) {
          name.length === 0 && ("" + id, 4194304, void 0);
          for (let c of name)
            c < 32 && (4194304, void 0);
        }
      }
    }
};
FS.prototype.FillDirectory = function(dirid) {
  let inode = this.inodes[dirid];
  if (this.is_forwarder(inode)) {
    this.follow_fs(inode).FillDirectory(inode.foreign_id);
    return;
  }
  let size = 0;
  for (let name of inode.direntries.keys())
    size += 24 + texten2.encode(name).length;
  let data = this.inodedata[dirid] = new Uint8Array(size);
  inode.size = size;
  let offset = 0;
  for (let [name, id] of inode.direntries) {
    let child = this.GetInode(id);
    offset += Marshall(
      ["Q", "d", "b", "s"],
      [
        child.qid,
        offset + 13 + 8 + 1 + 2 + texten2.encode(name).length,
        child.mode >> 12,
        name
      ],
      data,
      offset
    );
  }
};
FS.prototype.RoundToDirentry = function(dirid, offset_target) {
  let data = this.inodedata[dirid];
  if (`${dirid}`, data.length, offset_target >= data.length)
    return data.length;
  let offset = 0;
  for (; ; ) {
    let next_offset = Unmarshall(["Q", "d"], data, { offset })[1];
    if (next_offset > offset_target) break;
    offset = next_offset;
  }
  return offset;
};
FS.prototype.IsDirectory = function(idx) {
  let inode = this.inodes[idx];
  return this.is_forwarder(inode) ? this.follow_fs(inode).IsDirectory(inode.foreign_id) : (inode.mode & S_IFMT) === S_IFDIR;
};
FS.prototype.IsEmpty = function(idx) {
  let inode = this.inodes[idx];
  if (this.is_forwarder(inode))
    return this.follow_fs(inode).IsDirectory(inode.foreign_id);
  for (let name of inode.direntries.keys())
    if (name !== "." && name !== "..") return !1;
  return !0;
};
FS.prototype.GetChildren = function(idx) {
  this.IsDirectory(idx);
  let inode = this.inodes[idx];
  if (this.is_forwarder(inode))
    return this.follow_fs(inode).GetChildren(inode.foreign_id);
  let children = [];
  for (let name of inode.direntries.keys())
    name !== "." && name !== ".." && children.push(name);
  return children;
};
FS.prototype.GetParent = function(idx) {
  this.IsDirectory(idx);
  let inode = this.inodes[idx];
  if (this.should_be_linked(inode))
    return inode.direntries.get("..");
  {
    let foreign_dirid = this.follow_fs(inode).GetParent(inode.foreign_id);
    return this.get_forwarder(inode.mount_id, foreign_dirid);
  }
};
FS.prototype.PrepareCAPs = function(id) {
  var inode = this.GetInode(id);
  return inode.caps || (inode.caps = new Uint8Array(20), inode.caps[0] = 0, inode.caps[1] = 0, inode.caps[2] = 0, inode.caps[3] = 2, inode.caps[4] = 255, inode.caps[5] = 255, inode.caps[6] = 255, inode.caps[7] = 255, inode.caps[8] = 255, inode.caps[9] = 255, inode.caps[10] = 255, inode.caps[11] = 255, inode.caps[12] = 63, inode.caps[13] = 0, inode.caps[14] = 0, inode.caps[15] = 0, inode.caps[16] = 63, inode.caps[17] = 0, inode.caps[18] = 0, inode.caps[19] = 0), inode.caps.length;
};
function FSMountInfo(filesystem) {
  this.fs = filesystem, this.backtrack = /* @__PURE__ */ new Map();
}
FSMountInfo.prototype.get_state = function() {
  let state = [];
  return state[0] = this.fs, state[1] = [...this.backtrack], state;
};
FSMountInfo.prototype.set_state = function(state) {
  this.fs = state[0], this.backtrack = new Map(state[1]);
};
FS.prototype.set_forwarder = function(idx, mount_id, foreign_id) {
  let inode = this.inodes[idx];
  inode.nlinks, this.is_forwarder(inode) && this.mounts[inode.mount_id].backtrack.delete(inode.foreign_id), inode.status = STATUS_FORWARDING, inode.mount_id = mount_id, inode.foreign_id = foreign_id, this.mounts[mount_id].backtrack.set(foreign_id, idx);
};
FS.prototype.create_forwarder = function(mount_id, foreign_id) {
  let inode = this.CreateInode(), idx = this.inodes.length;
  return this.inodes.push(inode), inode.fid = idx, this.set_forwarder(idx, mount_id, foreign_id), idx;
};
FS.prototype.is_forwarder = function(inode) {
  return inode.status === STATUS_FORWARDING;
};
FS.prototype.is_a_root = function(idx) {
  return this.GetInode(idx).fid === 0;
};
FS.prototype.get_forwarder = function(mount_id, foreign_id) {
  let mount = this.mounts[mount_id];
  foreign_id >= 0, "" + foreign_id, "" + mount_id;
  let result = mount.backtrack.get(foreign_id);
  return result === void 0 ? this.create_forwarder(mount_id, foreign_id) : result;
};
FS.prototype.delete_forwarder = function(inode) {
  this.is_forwarder(inode), inode.status = STATUS_INVALID, this.mounts[inode.mount_id].backtrack.delete(inode.foreign_id);
};
FS.prototype.follow_fs = function(inode) {
  let mount = this.mounts[inode.mount_id];
  return this.is_forwarder(inode), "" + inode.fid, mount.fs;
};
FS.prototype.Mount = function(path, fs) {
  fs.qidcounter, this.qidcounter;
  let path_infos = this.SearchPath(path);
  if (path_infos.parentid === -1)
    return "" + path, 4194304, -ENOENT;
  if (path_infos.id !== -1)
    return "" + path, 4194304, -EEXIST;
  if (path_infos.forward_path) {
    let parent = this.inodes[path_infos.parentid], ret = this.follow_fs(parent).Mount(path_infos.forward_path, fs);
    return ret < 0 ? ret : this.get_forwarder(parent.mount_id, ret);
  }
  let mount_id = this.mounts.length;
  this.mounts.push(new FSMountInfo(fs));
  let idx = this.create_forwarder(mount_id, 0);
  return this.link_under_dir(path_infos.parentid, idx, path_infos.name), idx;
};
function FSLockRegion() {
  this.type = P9_LOCK_TYPE_UNLCK, this.start = 0, this.length = 1 / 0, this.proc_id = -1, this.client_id = "";
}
FSLockRegion.prototype.get_state = function() {
  let state = [];
  return state[0] = this.type, state[1] = this.start, state[2] = this.length === 1 / 0 ? 0 : this.length, state[3] = this.proc_id, state[4] = this.client_id, state;
};
FSLockRegion.prototype.set_state = function(state) {
  this.type = state[0], this.start = state[1], this.length = state[2] === 0 ? 1 / 0 : state[2], this.proc_id = state[3], this.client_id = state[4];
};
FSLockRegion.prototype.clone = function() {
  let new_region = new FSLockRegion();
  return new_region.set_state(this.get_state()), new_region;
};
FSLockRegion.prototype.conflicts_with = function(region) {
  return !(this.proc_id === region.proc_id && this.client_id === region.client_id || this.type === P9_LOCK_TYPE_UNLCK || region.type === P9_LOCK_TYPE_UNLCK || this.type !== P9_LOCK_TYPE_WRLCK && region.type !== P9_LOCK_TYPE_WRLCK || this.start + this.length <= region.start || region.start + region.length <= this.start);
};
FSLockRegion.prototype.is_alike = function(region) {
  return region.proc_id === this.proc_id && region.client_id === this.client_id && region.type === this.type;
};
FSLockRegion.prototype.may_merge_after = function(region) {
  return this.is_alike(region) && region.start + region.length === this.start;
};
FS.prototype.DescribeLock = function(type, start, length, proc_id, client_id) {
  type === P9_LOCK_TYPE_RDLCK || type === P9_LOCK_TYPE_WRLCK || P9_LOCK_TYPE_UNLCK, "" + type, start >= 0, "" + start, length > 0, "" + length;
  let lock = new FSLockRegion();
  return lock.type = type, lock.start = start, lock.length = length, lock.proc_id = proc_id, lock.client_id = client_id, lock;
};
FS.prototype.GetLock = function(id, request) {
  let inode = this.inodes[id];
  if (this.is_forwarder(inode)) {
    let foreign_id = inode.foreign_id;
    return this.follow_fs(inode).GetLock(foreign_id, request);
  }
  for (let region of inode.locks)
    if (request.conflicts_with(region))
      return region.clone();
  return null;
};
FS.prototype.Lock = function(id, request, flags) {
  let inode = this.inodes[id];
  if (this.is_forwarder(inode)) {
    let foreign_id = inode.foreign_id;
    return this.follow_fs(inode).Lock(foreign_id, request, flags);
  }
  if (request = request.clone(), request.type !== P9_LOCK_TYPE_UNLCK && this.GetLock(id, request))
    return P9_LOCK_BLOCKED;
  for (let i = 0; i < inode.locks.length; i++) {
    let region = inode.locks[i];
    if (region.length > 0, "" + region.length, region.type === P9_LOCK_TYPE_RDLCK || (region.type, P9_LOCK_TYPE_WRLCK), "" + region.type, !inode.locks[i - 1] || inode.locks[i - 1].start <= region.start, region.start + region.length <= request.start) continue;
    if (request.start + request.length <= region.start) break;
    if (region.proc_id !== request.proc_id || region.client_id !== request.client_id) {
      region.conflicts_with(request);
      continue;
    }
    let start1 = region.start, start2 = request.start + request.length, length1 = request.start - start1, length2 = region.start + region.length - start2;
    if (length1 > 0 && length2 > 0 && region.type === request.type)
      return P9_LOCK_SUCCESS;
    if (length1 > 0 && (region.length = length1), length1 <= 0 && length2 > 0)
      region.start = start2, region.length = length2;
    else if (length2 > 0) {
      for (; i < inode.locks.length && inode.locks[i].start < start2; ) i++;
      inode.locks.splice(
        i,
        0,
        this.DescribeLock(region.type, start2, length2, region.proc_id, region.client_id)
      );
    } else length1 <= 0 && (inode.locks.splice(i, 1), i--);
  }
  if (request.type !== P9_LOCK_TYPE_UNLCK) {
    let new_region = request, has_merged = !1, i = 0;
    for (; i < inode.locks.length && (new_region.may_merge_after(inode.locks[i]) && (inode.locks[i].length += request.length, new_region = inode.locks[i], has_merged = !0), !(request.start <= inode.locks[i].start)); i++)
      ;
    for (has_merged || (inode.locks.splice(i, 0, new_region), i++); i < inode.locks.length; i++)
      if (inode.locks[i].is_alike(new_region)) {
        inode.locks[i].may_merge_after(new_region) && (new_region.length += inode.locks[i].length, inode.locks.splice(i, 1));
        break;
      }
  }
  return P9_LOCK_SUCCESS;
};
FS.prototype.read_dir = function(path) {
  let p = this.SearchPath(path);
  if (p.id === -1)
    return;
  let dir = this.GetInode(p.id);
  return Array.from(dir.direntries.keys()).filter((path2) => path2 !== "." && path2 !== "..");
};
FS.prototype.read_file = function(file) {
  let p = this.SearchPath(file);
  if (p.id === -1)
    return Promise.resolve(null);
  let inode = this.GetInode(p.id);
  return this.Read(p.id, 0, inode.size);
};

// lib/9p.js
var TRACK_FILENAMES = !1, VIRTIO_9P_F_MOUNT_TAG = 0, VIRTIO_9P_MAX_TAGLEN = 254, MAX_REPLYBUFFER_SIZE = 16 * 1024 * 1024, EPERM = 1, ENOENT = 2, EEXIST = 17;
var EOPNOTSUPP = 95, ENOTEMPTY = 39;
var P9_SETATTR_MODE = 1, P9_SETATTR_UID = 2, P9_SETATTR_GID = 4, P9_SETATTR_SIZE = 8, P9_SETATTR_ATIME = 16, P9_SETATTR_MTIME = 32, P9_SETATTR_CTIME = 64, P9_SETATTR_ATIME_SET = 128, P9_SETATTR_MTIME_SET = 256;
var P9_LOCK_TYPE_RDLCK = 0, P9_LOCK_TYPE_WRLCK = 1, P9_LOCK_TYPE_UNLCK = 2, P9_LOCK_TYPES = ["shared", "exclusive", "unlock"];
var P9_LOCK_SUCCESS = 0, P9_LOCK_BLOCKED = 1;
var FID_NONE = -1, FID_INODE = 1, FID_XATTR = 2;
function range(size) {
  return Array.from(Array(size).keys());
}
function init_virtio(cpu, configspace_taglen, configspace_tagname, receive) {
  let virtio = new VirtIO(
    cpu,
    {
      name: "virtio-9p",
      pci_id: 48,
      device_id: 4169,
      subsystem_device_id: 9,
      common: {
        initial_port: 43008,
        queues: [
          {
            size_supported: 32,
            notify_offset: 0
          }
        ],
        features: [
          VIRTIO_9P_F_MOUNT_TAG,
          VIRTIO_F_VERSION_1,
          VIRTIO_F_RING_EVENT_IDX,
          VIRTIO_F_RING_INDIRECT_DESC
        ],
        on_driver_ok: () => {
        }
      },
      notification: {
        initial_port: 43264,
        single_handler: !1,
        handlers: [
          (queue_id) => {
            if (queue_id !== 0) {
              "" + queue_id;
              return;
            }
            let virtqueue = virtio.queues[0];
            for (; virtqueue.has_request(); ) {
              let bufchain = virtqueue.pop_request();
              receive(bufchain);
            }
            virtqueue.notify_me_after(0);
          }
        ]
      },
      isr_status: {
        initial_port: 42752
      },
      device_specific: {
        initial_port: 42496,
        struct: [
          {
            bytes: 2,
            name: "mount tag length",
            read: () => configspace_taglen,
            write: (data) => {
            }
          }
        ].concat(range(VIRTIO_9P_MAX_TAGLEN).map(
          (index) => ({
            bytes: 1,
            name: "mount tag name " + index,
            // Note: configspace_tagname may have changed after set_state
            read: () => configspace_tagname[index] || 0,
            write: (data) => {
            }
          })
        ))
      }
    }
  );
  return virtio;
}
function Virtio9p(filesystem, cpu, bus) {
  this.fs = filesystem, this.bus = bus, this.configspace_tagname = [104, 111, 115, 116, 57, 112], this.configspace_taglen = this.configspace_tagname.length, this.virtio = init_virtio(cpu, this.configspace_taglen, this.configspace_tagname, this.ReceiveRequest.bind(this)), this.virtqueue = this.virtio.queues[0], this.VERSION = "9P2000.L", this.BLOCKSIZE = 8192, this.msize = 8192, this.replybuffer = new Uint8Array(this.msize * 2), this.replybuffersize = 0, this.fids = [];
}
Virtio9p.prototype.get_state = function() {
  var state = [];
  return state[0] = this.configspace_tagname, state[1] = this.configspace_taglen, state[2] = this.virtio, state[3] = this.VERSION, state[4] = this.BLOCKSIZE, state[5] = this.msize, state[6] = this.replybuffer, state[7] = this.replybuffersize, state[8] = this.fids.map(function(f) {
    return [f.inodeid, f.type, f.uid, f.dbg_name];
  }), state[9] = this.fs, state;
};
Virtio9p.prototype.set_state = function(state) {
  this.configspace_tagname = state[0], this.configspace_taglen = state[1], this.virtio.set_state(state[2]), this.virtqueue = this.virtio.queues[0], this.VERSION = state[3], this.BLOCKSIZE = state[4], this.msize = state[5], this.replybuffer = state[6], this.replybuffersize = state[7], this.fids = state[8].map(function(f) {
    return { inodeid: f[0], type: f[1], uid: f[2], dbg_name: f[3] };
  }), this.fs.set_state(state[9]);
};
Virtio9p.prototype.Createfid = function(inodeid, type, uid, dbg_name) {
  return { inodeid, type, uid, dbg_name };
};
Virtio9p.prototype.update_dbg_name = function(idx, newname) {
  for (let fid of this.fids)
    fid.inodeid === idx && (fid.dbg_name = newname);
};
Virtio9p.prototype.reset = function() {
  this.fids = [], this.virtio.reset();
};
Virtio9p.prototype.BuildReply = function(id, tag, payloadsize) {
  payloadsize >= 0, Marshall(["w", "b", "h"], [payloadsize + 7, id + 1, tag], this.replybuffer, 0), payloadsize + 7 >= this.replybuffer.length && (4194304, void 0), this.replybuffersize = payloadsize + 7;
};
Virtio9p.prototype.SendError = function(tag, errormsg, errorcode) {
  var size = Marshall(["w"], [errorcode], this.replybuffer, 7);
  this.BuildReply(6, tag, size);
};
Virtio9p.prototype.SendReply = function(bufchain) {
  this.replybuffersize >= 0, bufchain.set_next_blob(this.replybuffer.subarray(0, this.replybuffersize)), this.virtqueue.push_reply(bufchain), this.virtqueue.flush_replies();
};
Virtio9p.prototype.ReceiveRequest = async function(bufchain) {
  let buffer = new Uint8Array(bufchain.length_readable);
  bufchain.get_next_blob(buffer);
  let state = { offset: 0 };
  var header = Unmarshall(["w", "b", "h"], buffer, state), size = header[0], id = header[1], tag = header[2];
  switch (id) {
    case 8:
      size = this.fs.GetTotalSize();
      var space = this.fs.GetSpace(), req = [];
      req[0] = 16914839, req[1] = this.BLOCKSIZE, req[2] = Math.floor(space / req[1]), req[3] = req[2] - Math.floor(size / req[1]), req[4] = req[2] - Math.floor(size / req[1]), req[5] = this.fs.CountUsedInodes(), req[6] = this.fs.CountFreeInodes(), req[7] = 0, req[8] = 256, size = Marshall(["w", "w", "d", "d", "d", "d", "d", "d", "w"], req, this.replybuffer, 7), this.BuildReply(id, tag, size), this.SendReply(bufchain);
      break;
    case 112:
    // topen
    case 12:
      var req = Unmarshall(["w", "w"], buffer, state), fid = req[0], mode = req[1];
      "" + fid + mode, 4194304;
      var idx = this.fids[fid].inodeid, inode = this.fs.GetInode(idx);
      "" + this.fids[fid].dbg_name + tag, 4194304, await this.fs.OpenInode(idx, mode), req = [], req[0] = inode.qid, req[1] = this.msize - 24, Marshall(["Q", "w"], req, this.replybuffer, 7), this.BuildReply(id, tag, 17), this.SendReply(bufchain);
      break;
    case 70:
      var req = Unmarshall(["w", "w", "s"], buffer, state), dfid = req[0], fid = req[1], name = req[2];
      "" + dfid + name, 4194304;
      var ret = this.fs.Link(this.fids[dfid].inodeid, this.fids[fid].inodeid, name);
      if (ret < 0) {
        let error_message = "";
        ret === -EPERM ? error_message = "Operation not permitted" : (error_message = "Unknown error: " + -ret, "" + -ret, void 0), this.SendError(tag, error_message, -ret), this.SendReply(bufchain);
        break;
      }
      this.BuildReply(id, tag, 0), this.SendReply(bufchain);
      break;
    case 16:
      var req = Unmarshall(["w", "s", "s", "w"], buffer, state), fid = req[0], name = req[1], symgt = req[2], gid = req[3];
      "" + fid + name + symgt + gid, 4194304;
      var idx = this.fs.CreateSymlink(name, this.fids[fid].inodeid, symgt), inode = this.fs.GetInode(idx);
      inode.uid = this.fids[fid].uid, inode.gid = gid, Marshall(["Q"], [inode.qid], this.replybuffer, 7), this.BuildReply(id, tag, 13), this.SendReply(bufchain);
      break;
    case 18:
      var req = Unmarshall(["w", "s", "w", "w", "w", "w"], buffer, state), fid = req[0], name = req[1], mode = req[2], major = req[3], minor = req[4], gid = req[5];
      "" + fid + name + major + minor, 4194304;
      var idx = this.fs.CreateNode(name, this.fids[fid].inodeid, major, minor), inode = this.fs.GetInode(idx);
      inode.mode = mode, inode.uid = this.fids[fid].uid, inode.gid = gid, Marshall(["Q"], [inode.qid], this.replybuffer, 7), this.BuildReply(id, tag, 13), this.SendReply(bufchain);
      break;
    case 22:
      var req = Unmarshall(["w"], buffer, state), fid = req[0], inode = this.fs.GetInode(this.fids[fid].inodeid);
      "" + fid + this.fids[fid].dbg_name + inode.symlink, 4194304, size = Marshall(["s"], [inode.symlink], this.replybuffer, 7), this.BuildReply(id, tag, size), this.SendReply(bufchain);
      break;
    case 72:
      var req = Unmarshall(["w", "s", "w", "w"], buffer, state), fid = req[0], name = req[1], mode = req[2], gid = req[3];
      "" + fid + name + mode + gid, 4194304;
      var idx = this.fs.CreateDirectory(name, this.fids[fid].inodeid), inode = this.fs.GetInode(idx);
      inode.mode = mode | S_IFDIR, inode.uid = this.fids[fid].uid, inode.gid = gid, Marshall(["Q"], [inode.qid], this.replybuffer, 7), this.BuildReply(id, tag, 13), this.SendReply(bufchain);
      break;
    case 14:
      var req = Unmarshall(["w", "s", "w", "w", "w"], buffer, state), fid = req[0], name = req[1], flags = req[2], mode = req[3], gid = req[4];
      this.bus.send("9p-create", [name, this.fids[fid].inodeid]), "" + fid + name + flags + mode + gid, 4194304;
      var idx = this.fs.CreateFile(name, this.fids[fid].inodeid);
      this.fids[fid].inodeid = idx, this.fids[fid].type = FID_INODE, this.fids[fid].dbg_name = name;
      var inode = this.fs.GetInode(idx);
      inode.uid = this.fids[fid].uid, inode.gid = gid, inode.mode = mode | S_IFREG, Marshall(["Q", "w"], [inode.qid, this.msize - 24], this.replybuffer, 7), this.BuildReply(id, tag, 17), this.SendReply(bufchain);
      break;
    case 52:
      var req = Unmarshall(["w", "b", "w", "d", "d", "w", "s"], buffer, state), fid = req[0], flags = req[2], lock_length = req[4] === 0 ? 1 / 0 : req[4], lock_request = this.fs.DescribeLock(req[1], req[3], lock_length, req[5], req[6]);
      "" + fid + P9_LOCK_TYPES[lock_request.type] + lock_request.start + lock_request.length + lock_request.proc_id;
      var ret = this.fs.Lock(this.fids[fid].inodeid, lock_request, flags);
      Marshall(["b"], [ret], this.replybuffer, 7), this.BuildReply(id, tag, 1), this.SendReply(bufchain);
      break;
    case 54:
      var req = Unmarshall(["w", "b", "d", "d", "w", "s"], buffer, state), fid = req[0], lock_length = req[3] === 0 ? 1 / 0 : req[3], lock_request = this.fs.DescribeLock(req[1], req[2], lock_length, req[4], req[5]);
      "" + fid + P9_LOCK_TYPES[lock_request.type] + lock_request.start + lock_request.length + lock_request.proc_id;
      var ret = this.fs.GetLock(this.fids[fid].inodeid, lock_request);
      ret || (ret = lock_request, ret.type = P9_LOCK_TYPE_UNLCK);
      var ret_length = ret.length === 1 / 0 ? 0 : ret.length;
      size = Marshall(
        ["b", "d", "d", "w", "s"],
        [ret.type, ret.start, ret_length, ret.proc_id, ret.client_id],
        this.replybuffer,
        7
      ), this.BuildReply(id, tag, size), this.SendReply(bufchain);
      break;
    case 24:
      var req = Unmarshall(["w", "d"], buffer, state), fid = req[0], inode = this.fs.GetInode(this.fids[fid].inodeid);
      if ("" + fid + this.fids[fid].dbg_name + req[1], 4194304, !inode || inode.status === STATUS_UNLINKED) {
        4194304, this.SendError(tag, "No such file or directory", ENOENT), this.SendReply(bufchain);
        break;
      }
      req[0] = req[1], req[1] = inode.qid, req[2] = inode.mode, req[3] = inode.uid, req[4] = inode.gid, req[5] = inode.nlinks, req[6] = inode.major << 8 | inode.minor, req[7] = inode.size, req[8] = this.BLOCKSIZE, req[9] = Math.floor(inode.size / 512 + 1), req[10] = inode.atime, req[11] = 0, req[12] = inode.mtime, req[13] = 0, req[14] = inode.ctime, req[15] = 0, req[16] = 0, req[17] = 0, req[18] = 0, req[19] = 0, Marshall([
        "d",
        "Q",
        "w",
        "w",
        "w",
        "d",
        "d",
        "d",
        "d",
        "d",
        "d",
        "d",
        // atime
        "d",
        "d",
        // mtime
        "d",
        "d",
        // ctime
        "d",
        "d",
        // btime
        "d",
        "d"
      ], req, this.replybuffer, 7), this.BuildReply(id, tag, 153), this.SendReply(bufchain);
      break;
    case 26:
      var req = Unmarshall([
        "w",
        "w",
        "w",
        // mode
        "w",
        "w",
        // uid, gid
        "d",
        // size
        "d",
        "d",
        // atime
        "d",
        "d"
        // mtime
      ], buffer, state), fid = req[0], inode = this.fs.GetInode(this.fids[fid].inodeid);
      "" + fid + req[1] + this.fids[fid].dbg_name, 4194304, req[1] & P9_SETATTR_MODE && (inode.mode = req[2]), req[1] & P9_SETATTR_UID && (inode.uid = req[3]), req[1] & P9_SETATTR_GID && (inode.gid = req[4]), req[1] & P9_SETATTR_ATIME && (inode.atime = Math.floor((/* @__PURE__ */ new Date()).getTime() / 1e3)), req[1] & P9_SETATTR_MTIME && (inode.mtime = Math.floor((/* @__PURE__ */ new Date()).getTime() / 1e3)), req[1] & P9_SETATTR_CTIME && (inode.ctime = Math.floor((/* @__PURE__ */ new Date()).getTime() / 1e3)), req[1] & P9_SETATTR_ATIME_SET && (inode.atime = req[6]), req[1] & P9_SETATTR_MTIME_SET && (inode.mtime = req[8]), req[1] & P9_SETATTR_SIZE && await this.fs.ChangeSize(this.fids[fid].inodeid, req[5]), this.BuildReply(id, tag, 0), this.SendReply(bufchain);
      break;
    case 50:
      var req = Unmarshall(["w", "d"], buffer, state), fid = req[0];
      this.BuildReply(id, tag, 0), this.SendReply(bufchain);
      break;
    case 40:
    // TREADDIR
    case 116:
      var req = Unmarshall(["w", "d", "w"], buffer, state), fid = req[0], offset = req[1], count = req[2], inode = this.fs.GetInode(this.fids[fid].inodeid);
      if (id === 40 && ("" + fid + offset + count, 4194304, void 0), id === 116 && ("" + fid + this.fids[fid].dbg_name + offset + count + this.fids[fid].type, 4194304, void 0), !inode || inode.status === STATUS_UNLINKED) {
        4194304, this.SendError(tag, "No such file or directory", ENOENT), this.SendReply(bufchain);
        break;
      }
      if (this.fids[fid].type === FID_XATTR) {
        inode.caps.length < offset + count && (count = inode.caps.length - offset);
        for (var i = 0; i < count; i++)
          this.replybuffer[11 + i] = inode.caps[offset + i];
        Marshall(["w"], [count], this.replybuffer, 7), this.BuildReply(id, tag, 4 + count), this.SendReply(bufchain);
      } else {
        await this.fs.OpenInode(this.fids[fid].inodeid, void 0);
        let inodeid = this.fids[fid].inodeid;
        count = Math.min(count, this.replybuffer.length - 11), inode.size < offset + count ? count = inode.size - offset : id === 40 && (count = this.fs.RoundToDirentry(inodeid, offset + count) - offset), offset > inode.size && (count = 0), this.bus.send("9p-read-start", [this.fids[fid].dbg_name]);
        let data = await this.fs.Read(inodeid, offset, count);
        this.bus.send("9p-read-end", [this.fids[fid].dbg_name, count]), data && this.replybuffer.set(data, 11), Marshall(["w"], [count], this.replybuffer, 7), this.BuildReply(id, tag, 4 + count), this.SendReply(bufchain);
      }
      break;
    case 118:
      var req = Unmarshall(["w", "d", "w"], buffer, state), fid = req[0], offset = req[1], count = req[2];
      let filename = this.fids[fid].dbg_name;
      if ("" + fid + filename + offset + count + this.fids[fid].type, 4194304, this.fids[fid].type === FID_XATTR) {
        this.SendError(tag, "Setxattr not supported", EOPNOTSUPP), this.SendReply(bufchain);
        break;
      } else
        await this.fs.Write(this.fids[fid].inodeid, offset, count, buffer.subarray(state.offset));
      this.bus.send("9p-write-end", [filename, count]), Marshall(["w"], [count], this.replybuffer, 7), this.BuildReply(id, tag, 4), this.SendReply(bufchain);
      break;
    case 74:
      var req = Unmarshall(["w", "s", "w", "s"], buffer, state), olddirfid = req[0], oldname = req[1], newdirfid = req[2], newname = req[3];
      "" + oldname + newname, 4194304;
      var ret = await this.fs.Rename(this.fids[olddirfid].inodeid, oldname, this.fids[newdirfid].inodeid, newname);
      if (ret < 0) {
        let error_message = "";
        ret === -ENOENT ? error_message = "No such file or directory" : ret === -EPERM ? error_message = "Operation not permitted" : ret === -ENOTEMPTY ? error_message = "Directory not empty" : (error_message = "Unknown error: " + -ret, "" + -ret, void 0), this.SendError(tag, error_message, -ret), this.SendReply(bufchain);
        break;
      }
      if (TRACK_FILENAMES) {
        let newidx = this.fs.Search(this.fids[newdirfid].inodeid, newname);
        this.update_dbg_name(newidx, newname);
      }
      this.BuildReply(id, tag, 0), this.SendReply(bufchain);
      break;
    case 76:
      var req = Unmarshall(["w", "s", "w"], buffer, state), dirfd = req[0], name = req[1], flags = req[2];
      "" + dirfd + name + flags, 4194304;
      var fid = this.fs.Search(this.fids[dirfd].inodeid, name);
      if (fid === -1) {
        this.SendError(tag, "No such file or directory", ENOENT), this.SendReply(bufchain);
        break;
      }
      var ret = this.fs.Unlink(this.fids[dirfd].inodeid, name);
      if (ret < 0) {
        let error_message = "";
        ret === -ENOTEMPTY ? error_message = "Directory not empty" : ret === -EPERM ? error_message = "Operation not permitted" : (error_message = "Unknown error: " + -ret, "" + -ret, void 0), this.SendError(tag, error_message, -ret), this.SendReply(bufchain);
        break;
      }
      this.BuildReply(id, tag, 0), this.SendReply(bufchain);
      break;
    case 100:
      var version = Unmarshall(["w", "s"], buffer, state);
      "" + version[0] + version[1], 4194304, this.msize !== version[0] && (this.msize = version[0], this.replybuffer = new Uint8Array(Math.min(MAX_REPLYBUFFER_SIZE, this.msize * 2))), size = Marshall(["w", "s"], [this.msize, this.VERSION], this.replybuffer, 7), this.BuildReply(id, tag, size), this.SendReply(bufchain);
      break;
    case 104:
      var req = Unmarshall(["w", "w", "s", "s", "w"], buffer, state), fid = req[0], uid = req[4];
      "" + fid + h(req[1]) + req[2] + req[3], 4194304, this.fids[fid] = this.Createfid(0, FID_INODE, uid, "");
      var inode = this.fs.GetInode(this.fids[fid].inodeid);
      Marshall(["Q"], [inode.qid], this.replybuffer, 7), this.BuildReply(id, tag, 13), this.SendReply(bufchain), this.bus.send("9p-attach");
      break;
    case 108:
      var req = Unmarshall(["h"], buffer, state), oldtag = req[0];
      "" + tag, 4194304, this.BuildReply(id, tag, 0), this.SendReply(bufchain);
      break;
    case 110:
      var req = Unmarshall(["w", "w", "h"], buffer, state), fid = req[0], nwfid = req[1], nwname = req[2];
      if ("" + req[0] + req[1] + nwname, 4194304, nwname === 0) {
        this.fids[nwfid] = this.Createfid(this.fids[fid].inodeid, FID_INODE, this.fids[fid].uid, this.fids[fid].dbg_name), Marshall(["h"], [0], this.replybuffer, 7), this.BuildReply(id, tag, 2), this.SendReply(bufchain);
        break;
      }
      for (var wnames = [], i = 0; i < nwname; i++)
        wnames.push("s");
      var walk = Unmarshall(wnames, buffer, state), idx = this.fids[fid].inodeid, offset = 9, nwidx = 0;
      "" + this.fids[fid].dbg_name + walk.toString(), 4194304;
      for (var i = 0; i < nwname; i++) {
        if (idx = this.fs.Search(idx, walk[i]), idx === -1) {
          "" + walk[i], 4194304;
          break;
        }
        offset += Marshall(["Q"], [this.fs.GetInode(idx).qid], this.replybuffer, offset), nwidx++, this.fids[nwfid] = this.Createfid(idx, FID_INODE, this.fids[fid].uid, walk[i]);
      }
      Marshall(["h"], [nwidx], this.replybuffer, 7), this.BuildReply(id, tag, offset - 7), this.SendReply(bufchain);
      break;
    case 120:
      var req = Unmarshall(["w"], buffer, state);
      "" + req[0], 4194304, this.fids[req[0]] && this.fids[req[0]].inodeid >= 0 && (await this.fs.CloseInode(this.fids[req[0]].inodeid), this.fids[req[0]].inodeid = -1, this.fids[req[0]].type = FID_NONE), this.BuildReply(id, tag, 0), this.SendReply(bufchain);
      break;
    case 32:
      var req = Unmarshall(["w", "s", "d", "w"], buffer, state), fid = req[0], name = req[1], attr_size = req[2], flags = req[3];
      "" + fid + name + attr_size + flags, 4194304, this.fids[fid].type = FID_XATTR, this.BuildReply(id, tag, 0), this.SendReply(bufchain);
      break;
    case 30:
      var req = Unmarshall(["w", "w", "s"], buffer, state), fid = req[0], newfid = req[1], name = req[2];
      "" + req[0] + req[1] + req[2], 4194304, this.SendError(tag, "Setxattr not supported", EOPNOTSUPP), this.SendReply(bufchain);
      break;
    default:
      "" + id, 4194304;
      break;
  }
};
function Virtio9pHandler(handle_fn, cpu) {
  this.handle_fn = handle_fn, this.tag_bufchain = /* @__PURE__ */ new Map(), this.configspace_tagname = [104, 111, 115, 116, 57, 112], this.configspace_taglen = this.configspace_tagname.length, this.virtio = init_virtio(
    cpu,
    this.configspace_taglen,
    this.configspace_tagname,
    async (bufchain) => {
      let reqbuf = new Uint8Array(bufchain.length_readable);
      bufchain.get_next_blob(reqbuf);
      var reqheader = Unmarshall(["w", "b", "h"], reqbuf, { offset: 0 }), reqtag = reqheader[2];
      this.tag_bufchain.set(reqtag, bufchain), this.handle_fn(reqbuf, (replybuf) => {
        var replyheader = Unmarshall(["w", "b", "h"], replybuf, { offset: 0 }), replytag = replyheader[2];
        let bufchain2 = this.tag_bufchain.get(replytag);
        if (!bufchain2) {
          console.error("No bufchain found for tag: " + replytag);
          return;
        }
        bufchain2.set_next_blob(replybuf), this.virtqueue.push_reply(bufchain2), this.virtqueue.flush_replies(), this.tag_bufchain.delete(replytag);
      });
    }
  ), this.virtqueue = this.virtio.queues[0];
}
Virtio9pHandler.prototype.get_state = function() {
  var state = [];
  return state[0] = this.configspace_tagname, state[1] = this.configspace_taglen, state[2] = this.virtio, state[3] = this.tag_bufchain, state;
};
Virtio9pHandler.prototype.set_state = function(state) {
  this.configspace_tagname = state[0], this.configspace_taglen = state[1], this.virtio.set_state(state[2]), this.virtqueue = this.virtio.queues[0], this.tag_bufchain = state[3];
};
Virtio9pHandler.prototype.reset = function() {
  this.virtio.reset();
};
function Virtio9pProxy(url, cpu) {
  this.socket = void 0, this.cpu = cpu, this.send_queue = [], this.url = url, this.reconnect_interval = 1e4, this.last_connect_attempt = Date.now() - this.reconnect_interval, this.send_queue_limit = 64, this.destroyed = !1, this.tag_bufchain = /* @__PURE__ */ new Map(), this.configspace_tagname = [104, 111, 115, 116, 57, 112], this.configspace_taglen = this.configspace_tagname.length, this.virtio = init_virtio(
    cpu,
    this.configspace_taglen,
    this.configspace_tagname,
    async (bufchain) => {
      let reqbuf = new Uint8Array(bufchain.length_readable);
      bufchain.get_next_blob(reqbuf);
      let reqtag = Unmarshall(["w", "b", "h"], reqbuf, { offset: 0 })[2];
      this.tag_bufchain.set(reqtag, bufchain), this.send(reqbuf);
    }
  ), this.virtqueue = this.virtio.queues[0];
}
Virtio9pProxy.prototype.get_state = function() {
  var state = [];
  return state[0] = this.configspace_tagname, state[1] = this.configspace_taglen, state[2] = this.virtio, state[3] = this.tag_bufchain, state;
};
Virtio9pProxy.prototype.set_state = function(state) {
  this.configspace_tagname = state[0], this.configspace_taglen = state[1], this.virtio.set_state(state[2]), this.virtqueue = this.virtio.queues[0], this.tag_bufchain = state[3];
};
Virtio9pProxy.prototype.reset = function() {
  this.virtio.reset();
};
Virtio9pProxy.prototype.handle_message = function(e) {
  let replybuf = new Uint8Array(e.data), replytag = Unmarshall(["w", "b", "h"], replybuf, { offset: 0 })[2], bufchain = this.tag_bufchain.get(replytag);
  if (!bufchain) {
    console.error("Virtio9pProxy: No bufchain found for tag: " + replytag);
    return;
  }
  bufchain.set_next_blob(replybuf), this.virtqueue.push_reply(bufchain), this.virtqueue.flush_replies(), this.tag_bufchain.delete(replytag);
};
Virtio9pProxy.prototype.handle_close = function(e) {
  this.destroyed || (this.connect(), setTimeout(this.connect.bind(this), this.reconnect_interval));
};
Virtio9pProxy.prototype.handle_open = function(e) {
  for (var i = 0; i < this.send_queue.length; i++)
    this.send(this.send_queue[i]);
  this.send_queue = [];
};
Virtio9pProxy.prototype.handle_error = function(e) {
};
Virtio9pProxy.prototype.destroy = function() {
  this.destroyed = !0, this.socket && this.socket.close();
};
Virtio9pProxy.prototype.connect = function() {
  if (!(typeof WebSocket > "u")) {
    if (this.socket) {
      var state = this.socket.readyState;
      if (state === 0 || state === 1)
        return;
    }
    var now = Date.now();
    if (!(this.last_connect_attempt + this.reconnect_interval > now)) {
      this.last_connect_attempt = Date.now();
      try {
        this.socket = new WebSocket(this.url);
      } catch (e) {
        console.error(e);
        return;
      }
      this.socket.binaryType = "arraybuffer", this.socket.onopen = this.handle_open.bind(this), this.socket.onmessage = this.handle_message.bind(this), this.socket.onclose = this.handle_close.bind(this), this.socket.onerror = this.handle_error.bind(this);
    }
  }
};
Virtio9pProxy.prototype.send = function(data) {
  !this.socket || this.socket.readyState !== 1 ? (this.send_queue.push(data), this.send_queue.length > 2 * this.send_queue_limit && (this.send_queue = this.send_queue.slice(-this.send_queue_limit)), this.connect()) : this.socket.send(data);
};
Virtio9pProxy.prototype.change_proxy = function(url) {
  this.url = url, this.socket && (this.socket.onclose = function() {
  }, this.socket.onerror = function() {
  }, this.socket.close(), this.socket = void 0);
};

// src/kernel.js
var LINUX_BOOT_HDR_SETUP_SECTS = 497, LINUX_BOOT_HDR_SYSSIZE = 500, LINUX_BOOT_HDR_VIDMODE = 506, LINUX_BOOT_HDR_BOOT_FLAG = 510, LINUX_BOOT_HDR_HEADER = 514, LINUX_BOOT_HDR_VERSION = 518, LINUX_BOOT_HDR_TYPE_OF_LOADER = 528, LINUX_BOOT_HDR_LOADFLAGS = 529, LINUX_BOOT_HDR_CODE32_START = 532, LINUX_BOOT_HDR_RAMDISK_IMAGE = 536, LINUX_BOOT_HDR_RAMDISK_SIZE = 540, LINUX_BOOT_HDR_HEAP_END_PTR = 548, LINUX_BOOT_HDR_CMD_LINE_PTR = 552, LINUX_BOOT_HDR_INITRD_ADDR_MAX = 556, LINUX_BOOT_HDR_KERNEL_ALIGNMENT = 560, LINUX_BOOT_HDR_RELOCATABLE_KERNEL = 564, LINUX_BOOT_HDR_MIN_ALIGNMENT = 565, LINUX_BOOT_HDR_XLOADFLAGS = 566, LINUX_BOOT_HDR_CMDLINE_SIZE = 568, LINUX_BOOT_HDR_PAYLOAD_OFFSET = 584, LINUX_BOOT_HDR_PAYLOAD_LENGTH = 588, LINUX_BOOT_HDR_PREF_ADDRESS = 600, LINUX_BOOT_HDR_INIT_SIZE = 608, LINUX_BOOT_HDR_CHECKSUM1 = 43605, LINUX_BOOT_HDR_CHECKSUM2 = 1400005704, LINUX_BOOT_HDR_TYPE_OF_LOADER_NOT_ASSIGNED = 255, LINUX_BOOT_HDR_LOADFLAGS_LOADED_HIGH = 1, LINUX_BOOT_HDR_LOADFLAGS_QUIET_FLAG = 32, LINUX_BOOT_HDR_LOADFLAGS_KEEP_SEGMENTS = 64, LINUX_BOOT_HDR_LOADFLAGS_CAN_USE_HEAPS = 128;
function load_kernel(cpu, bzimage, initrd, cmdline) {
  "" + bzimage.byteLength;
  let KERNEL_HIGH_ADDRESS = 1048576, INITRD_ADDRESS = 64 << 20, quiet = !1, bzimage8 = new Uint8Array(bzimage), bzimage16 = new Uint16Array(bzimage), bzimage32 = new Uint32Array(bzimage), setup_sects = bzimage8[LINUX_BOOT_HDR_SETUP_SECTS] || 4, syssize = bzimage32[LINUX_BOOT_HDR_SYSSIZE >> 2] << 4, vidmode = bzimage16[LINUX_BOOT_HDR_VIDMODE >> 1], checksum1 = bzimage16[LINUX_BOOT_HDR_BOOT_FLAG >> 1];
  if (checksum1 !== LINUX_BOOT_HDR_CHECKSUM1) {
    "" + h(checksum1);
    return;
  }
  let checksum2 = bzimage16[LINUX_BOOT_HDR_HEADER >> 1] | bzimage16[LINUX_BOOT_HDR_HEADER + 2 >> 1] << 16;
  if (checksum2 !== LINUX_BOOT_HDR_CHECKSUM2) {
    "" + h(checksum2);
    return;
  }
  let protocol = bzimage16[LINUX_BOOT_HDR_VERSION >> 1];
  protocol >= 514;
  let flags = bzimage8[LINUX_BOOT_HDR_LOADFLAGS];
  flags & LINUX_BOOT_HDR_LOADFLAGS_LOADED_HIGH;
  let flags2 = bzimage16[LINUX_BOOT_HDR_XLOADFLAGS >> 1], initrd_addr_max = bzimage32[LINUX_BOOT_HDR_INITRD_ADDR_MAX >> 2], kernel_alignment = bzimage32[LINUX_BOOT_HDR_KERNEL_ALIGNMENT >> 2], relocatable_kernel = bzimage8[LINUX_BOOT_HDR_RELOCATABLE_KERNEL], min_alignment = bzimage8[LINUX_BOOT_HDR_MIN_ALIGNMENT], cmdline_size = protocol >= 518 ? bzimage32[LINUX_BOOT_HDR_CMDLINE_SIZE >> 2] : 255, payload_offset = bzimage32[LINUX_BOOT_HDR_PAYLOAD_OFFSET >> 2], payload_length = bzimage32[LINUX_BOOT_HDR_PAYLOAD_LENGTH >> 2], pref_address = bzimage32[LINUX_BOOT_HDR_PREF_ADDRESS >> 2], pref_address_high = bzimage32[LINUX_BOOT_HDR_PREF_ADDRESS + 4 >> 2], init_size = bzimage32[LINUX_BOOT_HDR_INIT_SIZE >> 2];
  "" + h(protocol), "" + h(flags) + h(flags2), "" + h(bzimage32[LINUX_BOOT_HDR_CODE32_START >> 2]), "" + h(initrd_addr_max), "" + h(kernel_alignment), "" + relocatable_kernel, "" + h(min_alignment), "" + h(cmdline_size), "" + h(payload_offset) + h(payload_length), "" + h(pref_address_high) + h(pref_address), "" + h(init_size);
  let real_mode_segment = 32768, base_ptr = real_mode_segment << 4, heap_end = 57344, heap_end_ptr = heap_end - 512;
  bzimage8[LINUX_BOOT_HDR_TYPE_OF_LOADER] = LINUX_BOOT_HDR_TYPE_OF_LOADER_NOT_ASSIGNED;
  let new_flags = (quiet ? flags | LINUX_BOOT_HDR_LOADFLAGS_QUIET_FLAG : flags & ~LINUX_BOOT_HDR_LOADFLAGS_QUIET_FLAG) & ~LINUX_BOOT_HDR_LOADFLAGS_KEEP_SEGMENTS | LINUX_BOOT_HDR_LOADFLAGS_CAN_USE_HEAPS;
  bzimage8[LINUX_BOOT_HDR_LOADFLAGS] = new_flags, bzimage16[LINUX_BOOT_HDR_HEAP_END_PTR >> 1] = heap_end_ptr, bzimage16[LINUX_BOOT_HDR_VIDMODE >> 1] = 65535, "" + h(heap_end_ptr), cmdline += "\0", cmdline.length < cmdline_size;
  let cmd_line_ptr = base_ptr + heap_end;
  "" + h(cmd_line_ptr), bzimage32[LINUX_BOOT_HDR_CMD_LINE_PTR >> 2] = cmd_line_ptr, cpu.write_blob(Uint8Array.from(cmdline, (c) => c.charCodeAt(0)), cmd_line_ptr);
  let prot_mode_kernel_start = (setup_sects + 1) * 512;
  "" + h(prot_mode_kernel_start);
  let real_mode_kernel = new Uint8Array(bzimage, 0, prot_mode_kernel_start), protected_mode_kernel = new Uint8Array(bzimage, prot_mode_kernel_start), ramdisk_address = 0, ramdisk_size = 0;
  return initrd && (ramdisk_address = INITRD_ADDRESS, ramdisk_size = initrd.byteLength, KERNEL_HIGH_ADDRESS + protected_mode_kernel.length < ramdisk_address, cpu.write_blob(new Uint8Array(initrd), ramdisk_address)), bzimage32[LINUX_BOOT_HDR_RAMDISK_IMAGE >> 2] = ramdisk_address, bzimage32[LINUX_BOOT_HDR_RAMDISK_SIZE >> 2] = ramdisk_size, base_ptr + real_mode_kernel.length < 655360, cpu.write_blob(real_mode_kernel, base_ptr), cpu.write_blob(protected_mode_kernel, KERNEL_HIGH_ADDRESS), {
    name: "genroms/kernel.bin",
    data: make_linux_boot_rom(real_mode_segment, heap_end)
  };
}
function make_linux_boot_rom(real_mode_segment, heap_end) {
  let data8 = new Uint8Array(512), data16 = new Uint16Array(data8.buffer);
  data16[0] = 43605, data8[2] = 512 / 512;
  let i = 3;
  data8[i++] = 250, data8[i++] = 184, data8[i++] = real_mode_segment >> 0, data8[i++] = real_mode_segment >> 8, data8[i++] = 142, data8[i++] = 192, data8[i++] = 142, data8[i++] = 216, data8[i++] = 142, data8[i++] = 224, data8[i++] = 142, data8[i++] = 232, data8[i++] = 142, data8[i++] = 208, data8[i++] = 188, data8[i++] = heap_end >> 0, data8[i++] = heap_end >> 8, data8[i++] = 234, data8[i++] = 0, data8[i++] = 0, data8[i++] = real_mode_segment + 32 >> 0, data8[i++] = real_mode_segment + 32 >> 8, i < 512;
  let checksum_index = i;
  data8[checksum_index] = 0;
  let checksum = 0;
  for (let i2 = 0; i2 < data8.length; i2++)
    checksum += data8[i2];
  return data8[checksum_index] = -checksum, data8;
}

// src/cpu.js
var RAM_PAGE_SIZE = 4096, RAM_PINNED_PAGES = 1048576 / RAM_PAGE_SIZE, VIDEO_CHUNK_SIZE = 65536, RAM_SIZE_MAX = 3758096384, FINALIZE_PENDING = 0, FINALIZE_DONE = 1, FINALIZE_UNAVAILABLE = 2;
function CPU23(bus, wm, stop_idling) {
  this.stop_idling = stop_idling, this.wm = wm, this.wasm_patch(), this.create_jit_imports();
  let memory = this.wm.exports.memory;
  this.wasm_memory = memory, this.memory_size = view(Uint32Array, memory, 812, 1), this.guest_memory_size = 0, this.mem8 = new Uint8Array(0), this.mem32s = new Int32Array(this.mem8.buffer), this.segment_is_null = view(Uint8Array, memory, 724, 8), this.segment_offsets = view(Int32Array, memory, 736, 8), this.segment_limits = view(Uint32Array, memory, 768, 8), this.segment_access_bytes = view(Uint8Array, memory, 512, 8), this.protected_mode = view(Int32Array, memory, 800, 1), this.idtr_size = view(Int32Array, memory, 564, 1), this.idtr_offset = view(Int32Array, memory, 568, 1), this.gdtr_size = view(Int32Array, memory, 572, 1), this.gdtr_offset = view(Int32Array, memory, 576, 1), this.tss_size_32 = view(Int32Array, memory, 1128, 1), this.cr = view(Int32Array, memory, 580, 8), this.cpl = view(Uint8Array, memory, 612, 1), this.is_32 = view(Int32Array, memory, 804, 1), this.stack_size_32 = view(Int32Array, memory, 808, 1), this.in_hlt = view(Uint8Array, memory, 616, 1), this.last_virt_eip = view(Int32Array, memory, 620, 1), this.eip_phys = view(Int32Array, memory, 624, 1), this.sysenter_cs = view(Int32Array, memory, 636, 1), this.sysenter_esp = view(Int32Array, memory, 640, 1), this.sysenter_eip = view(Int32Array, memory, 644, 1), this.prefixes = view(Int32Array, memory, 648, 1), this.flags = view(Int32Array, memory, 120, 1), this.flags_changed = view(Int32Array, memory, 100, 1), this.last_op_size = view(Int32Array, memory, 96, 1), this.last_op1 = view(Int32Array, memory, 104, 1), this.last_result = view(Int32Array, memory, 112, 1), this.current_tsc = view(Uint32Array, memory, 960, 2), this.devices = {}, this.instruction_pointer = view(Int32Array, memory, 556, 1), this.previous_ip = view(Int32Array, memory, 560, 1), this.apic_enabled = view(Uint8Array, memory, 548, 1), this.acpi_enabled = view(Uint8Array, memory, 552, 1), this.memory_map_read8 = [], this.memory_map_write8 = [], this.memory_map_read32 = [], this.memory_map_write32 = [], this.bios = {
    main: null,
    vga: null
  }, this.instruction_counter = view(Uint32Array, memory, 664, 1), this.reg32 = view(Int32Array, memory, 64, 8), this.fpu_st = view(Int32Array, memory, 1152, 32), this.fpu_stack_empty = view(Uint8Array, memory, 816, 1), this.fpu_stack_empty[0] = 255, this.fpu_stack_ptr = view(Uint8Array, memory, 1032, 1), this.fpu_stack_ptr[0] = 0, this.fpu_control_word = view(Uint16Array, memory, 1036, 1), this.fpu_control_word[0] = 895, this.fpu_status_word = view(Uint16Array, memory, 1040, 1), this.fpu_status_word[0] = 0, this.fpu_ip = view(Int32Array, memory, 1048, 1), this.fpu_ip[0] = 0, this.fpu_ip_selector = view(Int32Array, memory, 1052, 1), this.fpu_ip_selector[0] = 0, this.fpu_opcode = view(Int32Array, memory, 1044, 1), this.fpu_opcode[0] = 0, this.fpu_dp = view(Int32Array, memory, 1056, 1), this.fpu_dp[0] = 0, this.fpu_dp_selector = view(Int32Array, memory, 1060, 1), this.fpu_dp_selector[0] = 0, this.reg_xmm32s = view(Int32Array, memory, 832, 32), this.mxcsr = view(Int32Array, memory, 824, 1), this.sreg = view(Uint16Array, memory, 668, 8), this.dreg = view(Int32Array, memory, 684, 8), this.reg_pdpte = view(Int32Array, memory, 968, 8), this.efer = view(Uint32Array, memory, 1280, 2), this.pat = view(Uint32Array, memory, 1288, 2), this.svga_dirty_bitmap_min_offset = view(Uint32Array, memory, 716, 1), this.svga_dirty_bitmap_max_offset = view(Uint32Array, memory, 720, 1), this.fw_value = [], this.fw_pointer = 0, this.option_roms = [], this.io = void 0, this.bus = bus, this.set_tsc(0, 0);
}
CPU23.prototype.mmap_read8 = function(addr) {
  let value = this.memory_map_read8[addr >>> MMAP_BLOCK_BITS](addr);
  return value >= 0 && value <= 255, value;
};
CPU23.prototype.mmap_write8 = function(addr, value) {
  value >= 0 && value <= 255, this.memory_map_write8[addr >>> MMAP_BLOCK_BITS](addr, value);
};
CPU23.prototype.mmap_write16 = function(addr, value) {
  var fn = this.memory_map_write8[addr >>> MMAP_BLOCK_BITS];
  value >= 0 && value <= 65535, fn(addr, value & 255), fn(addr + 1 | 0, value >> 8);
};
CPU23.prototype.mmap_read32 = function(addr) {
  var aligned_addr = addr >>> MMAP_BLOCK_BITS;
  return this.memory_map_read32[aligned_addr](addr);
};
CPU23.prototype.mmap_write32 = function(addr, value) {
  var aligned_addr = addr >>> MMAP_BLOCK_BITS;
  this.memory_map_write32[aligned_addr](addr, value);
};
CPU23.prototype.mmap_write64 = function(addr, value0, value1) {
  var aligned_addr = addr >>> MMAP_BLOCK_BITS;
  addr + 7 >>> MMAP_BLOCK_BITS;
  var write_func32 = this.memory_map_write32[aligned_addr];
  write_func32(addr, value0), write_func32(addr + 4, value1);
};
CPU23.prototype.mmap_write128 = function(addr, value0, value1, value2, value3) {
  var aligned_addr = addr >>> MMAP_BLOCK_BITS;
  addr + 12 >>> MMAP_BLOCK_BITS;
  var write_func32 = this.memory_map_write32[aligned_addr];
  write_func32(addr, value0), write_func32(addr + 4, value1), write_func32(addr + 8, value2), write_func32(addr + 12, value3);
};
CPU23.prototype.for_each_ram_piece = function(addr, length, for_writing, f) {
  for (let done = 0; done < length; ) {
    let piece_addr = addr + done >>> 0, count = Math.min(length - done, RAM_PAGE_SIZE - (piece_addr & RAM_PAGE_SIZE - 1)), host = this.ram_host(piece_addr, for_writing) >>> 0;
    this.in_mapped_range(host) || f(host, done, count), done += count;
  }
};
CPU23.prototype.write_blob = function(blob, addr) {
  blob && blob.length >= 0, this.for_each_ram_piece(addr, blob.length, !0, (host, done, count) => {
    this.jit_dirty_cache(host, host + count), this.mem8.set(count === blob.length ? blob : blob.slice(done, done + count), host);
  });
};
CPU23.prototype.read_blob = function(addr, length) {
  let blob = new Uint8Array(length);
  return this.for_each_ram_piece(addr, length, !1, (host, done, count) => {
    blob.set(this.mem8.subarray(host, host + count), done);
  }), blob;
};
CPU23.prototype.zero_memory = function(addr, length) {
  this.for_each_ram_piece(addr, length, !0, (host, done, count) => {
    this.jit_dirty_cache(host, host + count), this.mem8.fill(0, host, host + count);
  });
};
CPU23.prototype.ram_save_changed = function(store, max_pages) {
  for (let saved = 0; saved < max_pages; ) {
    let count = this.ram_take_dirty(max_pages - saved);
    if (count === 0)
      return !0;
    let list = new Uint32Array(this.wasm_memory.buffer, this.ram_dirty_list(), 2 * count);
    for (let i = 0; i < count; i++)
      store(list[2 * i], this.mem8.subarray(list[2 * i + 1], list[2 * i + 1] + RAM_PAGE_SIZE));
    saved += count;
  }
  return !1;
};
CPU23.prototype.ram_save_low = function(store) {
  for (let page = 0; page < RAM_PINNED_PAGES; page++) {
    let host = page * RAM_PAGE_SIZE;
    this.in_mapped_range(host) || store(page, this.mem8.subarray(host, host + RAM_PAGE_SIZE));
  }
};
CPU23.prototype.ram_restore_from_store = function(stored_pages, filling) {
  let bitmap = new Uint8Array(this.wasm_memory.buffer, this.ram_stored_bitmap(), 131072);
  bitmap.fill(0);
  for (let page of stored_pages)
    bitmap[page >> 3] |= 1 << (page & 7);
  filling && this.ram_set_filling(!0), this.ram_restore(), this.jit_clear_all_funcs();
};
CPU23.prototype.ram_filled = function() {
  this.ram_set_filling(!1);
};
CPU23.prototype.guest_memory_pending = function(copies, value) {
  let store = this.ram_store, filled = store.filled();
  if (!filled || copies === !0)
    return filled;
  let pages = /* @__PURE__ */ new Set();
  return copies((addr, length) => {
    let first = addr >>> 12, last = Math.min((addr >>> 0) + length - 1, 4294967295) >>> 12, present = !0;
    for (let page = first; page <= last; page++)
      store.pending(page) && (pages.add(page), present = !1);
    return present;
  }, value), pages.size ? Promise.all(Array.from(pages, (page) => store.wait(page))) : null;
};
CPU23.prototype.ram_resident_pages = function() {
  return new Uint8Array(this.wasm_memory.buffer, this.ram_resident_bitmap(), 131072);
};
CPU23.prototype.video_memory_unsaved = function() {
  return new Uint16Array(
    this.wasm_memory.buffer,
    this.svga_unsaved_bitmap(),
    this.devices.vga.vga_memory_size / VIDEO_CHUNK_SIZE
  );
};
CPU23.prototype.video_memory_mark_unsaved = function() {
  this.video_memory_unsaved().fill(65535);
};
CPU23.prototype.video_memory_save_changed = function(store, max_chunks) {
  let unsaved = this.video_memory_unsaved(), memory = this.devices.vga.svga_memory, saved = 0;
  for (let chunk = 0; chunk < unsaved.length; chunk++)
    if (unsaved[chunk]) {
      if (saved === max_chunks)
        return !1;
      unsaved[chunk] = 0, store(chunk, memory.subarray(chunk * VIDEO_CHUNK_SIZE, (chunk + 1) * VIDEO_CHUNK_SIZE)), saved++;
    }
  return !0;
};
CPU23.prototype.video_memory_restore = function(load) {
  let unsaved = this.video_memory_unsaved(), memory = this.devices.vga.svga_memory;
  for (let chunk = 0; chunk < unsaved.length; chunk++) {
    let into = memory.subarray(chunk * VIDEO_CHUNK_SIZE, (chunk + 1) * VIDEO_CHUNK_SIZE);
    load(chunk, into) || into.fill(0), unsaved[chunk] = 0;
  }
  this.svga_mark_dirty();
};
CPU23.prototype.ram_get_stats = function() {
  let stats = new Uint32Array(this.wasm_memory.buffer, this.ram_stats(), 10);
  return {
    pool_pages: stats[0],
    free_pages: stats[1],
    dirty_pages: stats[2],
    loads: stats[3],
    zero_fills: stats[4],
    evictions: stats[5],
    evictions_written: stats[6],
    restarts: stats[7],
    tlb_flushes: stats[8],
    evicted_code_pages: stats[9]
  };
};
CPU23.prototype.clear_opstats = function() {
  this.wm.exports.clear_opstats(), this.wm.exports.profiler_init();
};
CPU23.prototype.create_jit_imports = function() {
  let jit_imports = /* @__PURE__ */ Object.create(null);
  jit_imports.m = this.wm.exports.memory;
  for (let name of Object.keys(this.wm.exports))
    name.startsWith("_") || name.startsWith("zstd") || name.endsWith("_js") || (jit_imports[name] = this.wm.exports[name]);
  this.jit_imports = jit_imports, this.jit_host_modules = [];
};
CPU23.prototype.wasm_patch = function() {
  let get_optional_import = (name) => this.wm.exports[name], get_import = (name) => {
    let f = get_optional_import(name);
    return console.assert(f, "Missing import: " + name), f;
  };
  this.reset_cpu = get_import("reset_cpu"), this.getiopl = get_import("getiopl"), this.get_eflags = get_import("get_eflags"), this.handle_irqs = get_import("handle_irqs"), this.main_loop = get_import("main_loop"), this.set_jit_config = get_import("set_jit_config"), this.read8 = get_import("guest_read8"), this.read16 = get_import("guest_read16"), this.read32s = get_import("guest_read32s"), this.write8 = get_import("guest_write8"), this.write16 = get_import("guest_write16"), this.write32 = get_import("guest_write32"), this.in_mapped_range = get_import("in_mapped_range"), this.fpu_load_tag_word = get_import("fpu_load_tag_word"), this.fpu_load_status_word = get_import("fpu_load_status_word"), this.fpu_get_sti_f64 = get_import("fpu_get_sti_f64"), this.translate_address_system_read = get_import("translate_address_system_read_js"), this.get_seg_cs = get_import("get_seg_cs"), this.get_real_eip = get_import("get_real_eip"), this.clear_tlb = get_import("clear_tlb"), this.full_clear_tlb = get_import("full_clear_tlb"), this.update_state_flags = get_import("update_state_flags"), this.set_tsc = get_import("set_tsc"), this.store_current_tsc = get_import("store_current_tsc"), this.set_cpuid_level = get_import("set_cpuid_level"), this.device_raise_irq = get_import("device_raise_irq"), this.device_lower_irq = get_import("device_lower_irq"), this.apic_timer = get_import("apic_timer"), this.smp_init = get_import("smp_init"), this.smp_state_addr = get_import("smp_state_addr"), this.smp_state_size = get_import("smp_state_size"), this.jit_clear_cache = get_import("jit_clear_cache_js"), this.jit_dirty_cache = get_import("jit_dirty_cache"), this.codegen_finalize_finished = get_import("codegen_finalize_finished"), this.jit_unit_description = get_import("jit_unit_description"), this.allocate_memory = get_import("allocate_memory"), this.is_memory_zeroed = get_import("is_memory_zeroed"), this.ram_init = get_import("ram_init"), this.ram_host = get_import("ram_host"), this.ram_restore = get_import("ram_restore"), this.ram_stored_bitmap = get_import("ram_stored_bitmap"), this.ram_take_dirty = get_import("ram_take_dirty"), this.ram_dirty_list = get_import("ram_dirty_list"), this.ram_stats = get_import("ram_stats"), this.ram_writes_synced = get_import("ram_writes_synced"), this.ram_set_filling = get_import("ram_set_filling"), this.ram_resident_bitmap = get_import("ram_resident_bitmap"), this.set_main_loop_work = get_import("set_main_loop_work"), this.clock_begin = get_import("clock_begin"), this.clock_now = get_import("clock_now"), this.clock_end = get_import("clock_end"), this.get_interpreted_work = get_import("get_interpreted_work"), this.get_unavailable_work = get_import("get_unavailable_work"), this.jit_take_ran_work = get_import("jit_take_ran_work"), this.svga_allocate_memory = get_import("svga_allocate_memory"), this.svga_allocate_dest_buffer = get_import("svga_allocate_dest_buffer"), this.svga_fill_pixel_buffer = get_import("svga_fill_pixel_buffer"), this.svga_fill_pixel_buffer_8bpp = get_import("svga_fill_pixel_buffer_8bpp"), this.svga_palette_get_ptr = get_import("svga_palette_get_ptr"), this.svga_mark_dirty = get_import("svga_mark_dirty"), this.svga_unsaved_bitmap = get_import("svga_unsaved_bitmap"), this.get_pic_addr_master = get_import("get_pic_addr_master"), this.get_pic_addr_slave = get_import("get_pic_addr_slave"), this.get_apic_addr = get_import("get_apic_addr"), this.get_ioapic_addr = get_import("get_ioapic_addr"), this.zstd_create_ctx = get_import("zstd_create_ctx"), this.zstd_get_src_ptr = get_import("zstd_get_src_ptr"), this.zstd_free_ctx = get_import("zstd_free_ctx"), this.zstd_read = get_import("zstd_read"), this.zstd_read_free = get_import("zstd_read_free");
};
CPU23.prototype.jit_force_generate = function(addr) {
  if (!this.jit_force_generate_unsafe) {
    return;
  }
  this.jit_force_generate_unsafe(addr);
};
CPU23.prototype.jit_clear_func = function(index) {
  index >= 0 && index < WASM_TABLE_SIZE, this.jit_report_ran_work(index), this.jit_host_modules[index] = void 0, this.wm.wasm_table.set(index + WASM_TABLE_OFFSET, null);
};
CPU23.prototype.jit_report_ran_work = function(index) {
  let module2 = this.jit_host_modules[index];
  if (module2) {
    let instructions = this.jit_take_ran_work(index);
    instructions > 0 && this.jit_modules.ran(module2, instructions);
  }
};
CPU23.prototype.jit_report_all_ran_work = function() {
  for (let i = 0; i < WASM_TABLE_SIZE; i++)
    this.jit_report_ran_work(i);
};
CPU23.prototype.jit_clear_all_funcs = function() {
  let table = this.wm.wasm_table;
  for (let i = 0; i < WASM_TABLE_SIZE; i++)
    this.jit_report_ran_work(i), this.jit_host_modules[i] = void 0, table.set(WASM_TABLE_OFFSET + i, null);
};
CPU23.prototype.get_state = function() {
  var state = [];
  if (state[0] = this.guest_memory_size, state[1] = new Uint8Array([...this.segment_is_null, ...this.segment_access_bytes]), state[2] = this.segment_offsets, state[3] = this.segment_limits, state[4] = this.protected_mode[0], state[5] = this.idtr_offset[0], state[6] = this.idtr_size[0], state[7] = this.gdtr_offset[0], state[8] = this.gdtr_size[0], state[10] = this.cr, state[11] = this.cpl[0], state[13] = this.is_32[0], state[16] = this.stack_size_32[0], state[17] = this.in_hlt[0], state[18] = this.last_virt_eip[0], state[19] = this.eip_phys[0], state[22] = this.sysenter_cs[0], state[23] = this.sysenter_eip[0], state[24] = this.sysenter_esp[0], state[25] = this.prefixes[0], state[26] = this.flags[0], state[27] = this.flags_changed[0], state[28] = this.last_op1[0], state[30] = this.last_op_size[0], state[37] = this.instruction_pointer[0], state[38] = this.previous_ip[0], state[39] = this.reg32, state[40] = this.sreg, state[41] = this.dreg, state[42] = this.reg_pdpte, this.store_current_tsc(), state[43] = this.current_tsc, state[45] = this.devices.virtio_9p, state[46] = this.get_state_apic(), state[47] = this.devices.rtc, state[48] = this.devices.pci, state[49] = this.devices.dma, state[50] = this.devices.acpi, state[52] = this.devices.vga, state[53] = this.devices.ps2, state[54] = this.devices.uart0, state[55] = this.devices.fdc, this.devices.ide.secondary ? state[85] = this.devices.ide : this.devices.ide.primary?.master.is_atapi ? state[56] = this.devices.ide.primary : state[57] = this.devices.ide.primary, state[58] = this.devices.pit, state[59] = this.devices.net, state[60] = this.get_state_pic(), state[61] = this.devices.sb16, state[62] = this.fw_value, state[63] = this.get_state_ioapic(), state[64] = this.tss_size_32[0], state[66] = this.reg_xmm32s, state[67] = this.fpu_st, state[68] = this.fpu_stack_empty[0], state[69] = this.fpu_stack_ptr[0], state[70] = this.fpu_control_word[0], state[71] = this.fpu_ip[0], state[72] = this.fpu_ip_selector[0], state[73] = this.fpu_dp[0], state[74] = this.fpu_dp_selector[0], state[75] = this.fpu_opcode[0], !this.ram_store) {
    let { packed_memory, bitmap } = this.pack_memory();
    state[77] = packed_memory, state[78] = new Uint8Array(bitmap.get_buffer());
  }
  return state[79] = this.devices.uart1, state[80] = this.devices.uart2, state[81] = this.devices.uart3, state[82] = this.devices.virtio_console, state[83] = this.devices.virtio_net, state[84] = this.devices.virtio_balloon, state[86] = this.last_result, state[87] = this.fpu_status_word, state[88] = this.mxcsr, state[89] = this.devices.vmware, state[90] = this.devices.parallel0, state[91] = this.devices.parallel1, state[92] = this.efer, state[93] = this.pat, state[94] = this.devices.ahci, this.cpu_count > 1 && (state[95] = this.get_state_smp()), state;
};
CPU23.prototype.get_state_pic = function() {
  let pic = new Uint8Array(this.wasm_memory.buffer, this.get_pic_addr_master(), 13), pic_slave = new Uint8Array(this.wasm_memory.buffer, this.get_pic_addr_slave(), 13), state = [], state_slave = [];
  return state[0] = pic[0], state[1] = pic[1], state[2] = pic[2], state[3] = pic[3], state[4] = pic[4], state[5] = state_slave, state[6] = pic[6], state[7] = pic[7], state[8] = pic[8], state[9] = pic[9], state[10] = pic[10], state[11] = pic[11], state[12] = pic[12], state_slave[0] = pic_slave[0], state_slave[1] = pic_slave[1], state_slave[2] = pic_slave[2], state_slave[3] = pic_slave[3], state_slave[4] = pic_slave[4], state_slave[5] = null, state_slave[6] = pic_slave[6], state_slave[7] = pic_slave[7], state_slave[8] = pic_slave[8], state_slave[9] = pic_slave[9], state_slave[10] = pic_slave[10], state_slave[11] = pic_slave[11], state_slave[12] = pic_slave[12], state;
};
CPU23.prototype.get_state_apic = function() {
  return new Uint8Array(this.wasm_memory.buffer, this.get_apic_addr(), 184);
};
CPU23.prototype.get_state_smp = function() {
  return [
    new Uint8Array(this.wasm_memory.buffer, this.smp_state_addr(), this.smp_state_size()),
    new Uint8Array(
      this.wasm_memory.buffer,
      this.get_apic_addr() + 184,
      (this.cpu_count - 1) * 184
    )
  ];
};
CPU23.prototype.set_state_smp = function(state) {
  let cpu_count = new DataView(state[0].buffer, state[0].byteOffset).getUint32(0, !0);
  if (cpu_count !== this.cpu_count)
    throw new Error("Cpu count mismatch. we=" + this.cpu_count + " state=" + cpu_count);
  new Uint8Array(this.wasm_memory.buffer, this.smp_state_addr(), this.smp_state_size()).set(state[0]), new Uint8Array(this.wasm_memory.buffer, this.get_apic_addr() + 184, state[1].length).set(state[1]);
};
CPU23.prototype.get_state_ioapic = function() {
  return new Uint8Array(this.wasm_memory.buffer, this.get_ioapic_addr(), 208);
};
CPU23.prototype.set_state = function(state) {
  if (this.guest_memory_size !== state[0])
    throw new Error("Memory size mismatch. we=" + this.guest_memory_size + " state=" + state[0]);
  if (state[1].length === 8 ? (this.segment_is_null.set(state[1]), this.segment_access_bytes.fill(242), this.segment_access_bytes[REG_CS] = 250) : state[1].length === 16 ? (this.segment_is_null.set(state[1].subarray(0, 8)), this.segment_access_bytes.set(state[1].subarray(8, 16))) : ("" + state[1].length, void 0), this.segment_offsets.set(state[2]), this.segment_limits.set(state[3]), this.protected_mode[0] = state[4], this.idtr_offset[0] = state[5], this.idtr_size[0] = state[6], this.gdtr_offset[0] = state[7], this.gdtr_size[0] = state[8], this.cr.set(state[10]), this.cpl[0] = state[11], this.is_32[0] = state[13], this.stack_size_32[0] = state[16], this.in_hlt[0] = state[17], this.last_virt_eip[0] = state[18], this.eip_phys[0] = state[19], this.sysenter_cs[0] = state[22], this.sysenter_eip[0] = state[23], this.sysenter_esp[0] = state[24], this.prefixes[0] = state[25], this.flags[0] = state[26], this.flags_changed[0] = state[27], this.last_op1[0] = state[28], this.last_op_size[0] = state[30], this.instruction_pointer[0] = state[37], this.previous_ip[0] = state[38], this.reg32.set(state[39]), this.sreg.set(state[40]), this.dreg.set(state[41]), state[42] && this.reg_pdpte.set(state[42]), this.pat.set(state[93] || [459782, 459782]), this.efer.fill(0), state[92] && this.efer.set(state[92]), this.set_tsc(state[43][0], state[43][1]), this.devices.virtio_9p && this.devices.virtio_9p.set_state(state[45]), state[46] && this.set_state_apic(state[46]), this.devices.rtc && this.devices.rtc.set_state(state[47]), this.devices.dma && this.devices.dma.set_state(state[49]), this.devices.acpi && this.devices.acpi.set_state(state[50]), this.devices.vga && this.devices.vga.set_state(state[52]), this.devices.ps2 && this.devices.ps2.set_state(state[53]), this.devices.uart0 && this.devices.uart0.set_state(state[54]), this.devices.fdc && this.devices.fdc.set_state(state[55]), state[56] || state[57]) {
    let ide_config = [[void 0, void 0], [void 0, void 0]];
    state[56] ? ide_config[0][0] = { is_cdrom: !0, buffer: this.devices.cdrom.buffer } : ide_config[0][0] = { is_cdrom: !1, buffer: this.devices.ide.primary.master.buffer }, this.devices.ide = new IDEController(this, this.devices.ide.bus, ide_config), this.devices.cdrom = state[56] ? this.devices.ide.primary.master : void 0, this.devices.ide.primary.set_state(state[56] || state[57]);
  } else state[85] && this.devices.ide.set_state(state[85]);
  if (this.devices.pci && this.devices.pci.set_state(state[48]), this.devices.pit && this.devices.pit.set_state(state[58]), this.devices.net && this.devices.net.set_state(state[59]), this.set_state_pic(state[60]), this.devices.sb16 && this.devices.sb16.set_state(state[61]), this.devices.uart1 && this.devices.uart1.set_state(state[79]), this.devices.uart2 && this.devices.uart2.set_state(state[80]), this.devices.uart3 && this.devices.uart3.set_state(state[81]), this.devices.virtio_console && this.devices.virtio_console.set_state(state[82]), this.devices.virtio_net && this.devices.virtio_net.set_state(state[83]), this.devices.virtio_balloon && this.devices.virtio_balloon.set_state(state[84]), this.devices.vmware && state[89] && this.devices.vmware.set_state(state[89]), this.devices.parallel0 && state[90] && this.devices.parallel0.set_state(state[90]), this.devices.parallel1 && state[91] && this.devices.parallel1.set_state(state[91]), this.devices.ahci && state[94] && this.devices.ahci.set_state(state[94]), state[95])
    this.set_state_smp(state[95]);
  else if (this.cpu_count > 1)
    throw new Error("Cpu count mismatch. we=" + this.cpu_count + " state=1");
  if (this.fw_value = state[62], state[63] && this.set_state_ioapic(state[63]), this.tss_size_32[0] = state[64], this.reg_xmm32s.set(state[66]), this.fpu_st.set(state[67]), this.fpu_stack_empty[0] = state[68], this.fpu_stack_ptr[0] = state[69], this.fpu_control_word[0] = state[70], this.fpu_ip[0] = state[71], this.fpu_ip_selector[0] = state[72], this.fpu_dp[0] = state[73], this.fpu_dp_selector[0] = state[74], this.fpu_opcode[0] = state[75], state[86] !== void 0 && (this.last_result = state[86]), state[87] !== void 0 && (this.fpu_status_word = state[87]), state[88] !== void 0 && (this.mxcsr = state[88]), !this.ram_store) {
    let bitmap = new Bitmap(state[78].buffer), packed_memory = state[77];
    this.unpack_memory(bitmap, packed_memory);
  }
  this.update_state_flags(), this.full_clear_tlb(), this.jit_clear_cache();
};
CPU23.prototype.set_state_pic = function(state) {
  let pic = new Uint8Array(this.wasm_memory.buffer, this.get_pic_addr_master(), 13), pic_slave = new Uint8Array(this.wasm_memory.buffer, this.get_pic_addr_slave(), 13);
  pic[0] = state[0], pic[1] = state[1], pic[2] = state[2], pic[3] = state[3], pic[4] = state[4];
  let state_slave = state[5];
  pic[6] = state[6], pic[7] = state[7], pic[8] = state[8], pic[9] = state[9], pic[10] = state[10], pic[11] = state[11], pic[12] = state[12], pic_slave[0] = state_slave[0], pic_slave[1] = state_slave[1], pic_slave[2] = state_slave[2], pic_slave[3] = state_slave[3], pic_slave[4] = state_slave[4], pic_slave[6] = state_slave[6], pic_slave[7] = state_slave[7], pic_slave[8] = state_slave[8], pic_slave[9] = state_slave[9], pic_slave[10] = state_slave[10], pic_slave[11] = state_slave[11], pic_slave[12] = state_slave[12];
};
CPU23.prototype.set_state_apic = function(state) {
  if (state instanceof Array) {
    let apic = new Int32Array(this.wasm_memory.buffer, this.get_apic_addr(), 46);
    apic[0] = state[0], apic[1] = state[1], apic[2] = state[2], apic[3] = state[3], apic[4] = state[4], apic[8] = state[6], apic[9] = state[7], apic[10] = state[8], apic[11] = state[9], apic[12] = state[10], apic[13] = state[11], apic[14] = state[12], apic[15] = state[13], apic.set(state[15], 16), apic.set(state[15], 24), apic.set(state[16], 32), apic[40] = state[17], apic[41] = state[18], apic[42] = state[19], apic[43] = state[20], apic[44] = state[21], apic[45] = state[22] || 65536;
  } else {
    let apic = new Uint8Array(this.wasm_memory.buffer, this.get_apic_addr(), 184);
    state instanceof Uint8Array, state.length, apic.length, apic.set(state);
  }
};
CPU23.prototype.set_state_ioapic = function(state) {
  if (state instanceof Array) {
    state[0].length, state[1].length, state.length;
    let ioapic = new Int32Array(this.wasm_memory.buffer, this.get_ioapic_addr(), 52);
    ioapic.set(state[0], 0), ioapic.set(state[1], 24), ioapic[48] = state[2], ioapic[49] = state[3], ioapic[50] = state[4], ioapic[51] = state[5];
  } else {
    let ioapic = new Uint8Array(this.wasm_memory.buffer, this.get_ioapic_addr(), 208);
    state instanceof Uint8Array, state.length, ioapic.length, ioapic.set(state);
  }
};
CPU23.prototype.pack_memory = function() {
  this.mem8.length & 4095;
  let page_count = this.mem8.length >> 12, nonzero_pages = [];
  for (let page = 0; page < page_count; page++)
    this.is_memory_zeroed(page << 12, 4096) || nonzero_pages.push(page);
  let bitmap = new Bitmap(page_count), packed_memory = new Uint8Array(nonzero_pages.length << 12);
  for (let [i, page] of nonzero_pages.entries()) {
    bitmap.set(page, 1);
    let offset = page << 12, page_contents = this.mem8.subarray(offset, offset + 4096);
    packed_memory.set(page_contents, i << 12);
  }
  return { bitmap, packed_memory };
};
CPU23.prototype.unpack_memory = function(bitmap, packed_memory) {
  this.mem8.fill(0);
  let page_count = this.memory_size[0] >> 12, packed_page = 0;
  for (let page = 0; page < page_count; page++)
    if (bitmap.get(page)) {
      let offset = packed_page << 12, view2 = packed_memory.subarray(offset, offset + 4096);
      this.mem8.set(view2, page << 12), packed_page++;
    }
};
CPU23.prototype.reboot_internal = function() {
  this.reset_cpu(), this.smp_init(this.cpu_count), this.fw_value = [], this.devices.virtio_9p && this.devices.virtio_9p.reset(), this.devices.virtio_console && this.devices.virtio_console.reset(), this.devices.virtio_net && this.devices.virtio_net.reset(), this.devices.ps2 && this.devices.ps2.reset(), this.load_bios();
};
CPU23.prototype.reset_memory = function() {
  this.mem8.fill(0);
};
CPU23.prototype.create_memory = function(size, minimum_size, pool_size) {
  let round_up = (n) => Math.ceil(n / MMAP_BLOCK_SIZE) * MMAP_BLOCK_SIZE;
  if (size < minimum_size ? (size = minimum_size, "" + size, 2, void 0) : size > RAM_SIZE_MAX && (size = RAM_SIZE_MAX, "" + size, 2, void 0), size = round_up(size), pool_size = Math.min(size, round_up(pool_size || size)), pool_size < size && !this.ram_store)
    throw new Error("A memory pool smaller than the memory needs a RAM store");
  if (pool_size >= 2147483648)
    throw new Error("Memory of 2 GB or more needs a smaller memory pool");
  console.assert(this.memory_size[0] === 0, "Expected uninitialised memory"), this.guest_memory_size = size, this.memory_size[0] = pool_size;
  let memory_offset = this.allocate_memory(pool_size);
  this.ram_init(size / RAM_PAGE_SIZE, pool_size / RAM_PAGE_SIZE), this.mem8 = view(Uint8Array, this.wasm_memory, memory_offset, pool_size), this.mem32s = view(Uint32Array, this.wasm_memory, memory_offset, pool_size >> 2);
};
CPU23.prototype.init = function(settings, device_bus) {
  this.ram_store = settings.ram_store, this.jit_modules = settings.jit_modules, this.ram_store && this.ram_store.wait && (this.main_loop = WebAssembly.promising(this.wm.exports.main_loop)), this.create_memory(
    settings.memory_size || 64 * 1024 * 1024,
    settings.initrd ? 64 * 1024 * 1024 : 1024 * 1024,
    settings.memory_pool_size
  ), settings.disable_jit && this.set_jit_config(0, 1), settings.cpuid_level && this.set_cpuid_level(settings.cpuid_level), this.acpi_enabled[0] = +settings.acpi, this.reset_cpu(), this.cpu_count = settings.cpu_count || 1, this.smp_init(this.cpu_count);
  var io = new IO(this);
  if (this.io = io, this.bios.main = settings.bios, this.bios.vga = settings.vga_bios, this.load_bios(), settings.bzimage) {
    let option_rom = load_kernel(this, settings.bzimage, settings.initrd, settings.cmdline || "");
    option_rom && this.option_roms.push(option_rom);
  }
  io.register_read(179, this, function() {
    return 0;
  });
  var a20_byte = 0;
  if (io.register_read(146, this, function() {
    return a20_byte;
  }), io.register_write(146, this, function(out_byte) {
    a20_byte = out_byte;
  }), io.register_read(1297, this, function() {
    return this.fw_pointer < this.fw_value.length ? this.fw_value[this.fw_pointer++] : 0;
  }), io.register_write(1296, this, void 0, function(value) {
    "" + h(value);
    function i32(x) {
      return new Uint8Array(Int32Array.of(x).buffer);
    }
    function i64(low, high) {
      return new Uint8Array(Int32Array.of(low, high).buffer);
    }
    function to_be16(x) {
      return x >> 8 | x << 8 & 65280;
    }
    function to_be32(x) {
      return x << 24 | x << 8 & 16711680 | x >> 8 & 65280 | x >>> 24;
    }
    if (this.fw_pointer = 0, value === FW_CFG_SIGNATURE)
      this.fw_value = i32(FW_CFG_SIGNATURE_QEMU);
    else if (value === FW_CFG_ID)
      this.fw_value = i32(0);
    else if (value === FW_CFG_RAM_SIZE)
      this.fw_value = i64(this.guest_memory_size, 0);
    else if (value === FW_CFG_NB_CPUS)
      this.fw_value = i32(this.cpu_count);
    else if (value === FW_CFG_MAX_CPUS)
      this.fw_value = i32(this.cpu_count);
    else if (value === FW_CFG_BOOT_MENU)
      this.fw_value = i32(+settings.bootmenu);
    else if (value === FW_CFG_NUMA)
      this.fw_value = new Uint8Array(16);
    else if (value === FW_CFG_FILE_DIR) {
      let buffer_size = 4 + 64 * this.option_roms.length, buffer32 = new Int32Array(buffer_size), buffer8 = new Uint8Array(buffer32.buffer);
      buffer32[0] = to_be32(this.option_roms.length);
      for (let i = 0; i < this.option_roms.length; i++) {
        let { name, data } = this.option_roms[i], file_struct_ptr = 4 + 64 * i;
        FW_CFG_FILE_START + i < 65536, buffer32[file_struct_ptr + 0 >> 2] = to_be32(data.length), buffer32[file_struct_ptr + 4 >> 2] = to_be16(FW_CFG_FILE_START + i), name.length < 56;
        for (let j = 0; j < name.length; j++)
          buffer8[file_struct_ptr + 8 + j] = name.charCodeAt(j);
      }
      this.fw_value = buffer8;
    } else if (value >= FW_CFG_CUSTOM_START && value < FW_CFG_FILE_START)
      this.fw_value = i32(0);
    else if (value >= FW_CFG_FILE_START && value - FW_CFG_FILE_START < this.option_roms.length) {
      let i = value - FW_CFG_FILE_START;
      this.fw_value = this.option_roms[i].data;
    } else
      "" + h(value), this.fw_value = i32(0);
  }), this.devices = {}, settings.load_devices) {
    this.devices.pci = new PCI(this), this.acpi_enabled[0] && (this.devices.acpi = new ACPI(this)), this.devices.rtc = new RTC(this), this.fill_cmos(this.devices.rtc, settings), this.devices.dma = new DMA(this), this.devices.vga = new VGAScreen(this, device_bus, settings.screen, settings.vga_memory_size || 8 * 1024 * 1024), this.devices.ps2 = new PS2(this, device_bus), this.devices.vmware = new VMwareMouse(this, device_bus), this.devices.uart0 = new UART(this, 1016, device_bus), this.devices.parallel0 = new ParallelPort(this, 888, 7, 0, device_bus), settings.uart1 && (this.devices.uart1 = new UART(this, 760, device_bus)), settings.uart2 && (this.devices.uart2 = new UART(this, 1e3, device_bus)), settings.uart3 && (this.devices.uart3 = new UART(this, 744, device_bus)), settings.parallel1 && (this.devices.parallel1 = new ParallelPort(this, 632, 5, 1, device_bus)), this.devices.fdc = new FloppyController(this, settings.fda, settings.fdb);
    let ide_config = [[void 0, void 0], [void 0, void 0]];
    settings.hda && (ide_config[0][0] = { buffer: settings.hda }, ide_config[0][1] = { buffer: settings.hdb }), ide_config[1][0] = { is_cdrom: !0, buffer: settings.cdrom }, this.devices.ide = new IDEController(this, device_bus, ide_config), settings.ahci_disks && settings.ahci_disks.length && (this.devices.ahci = new AHCIController(this, settings.ahci_disks)), this.devices.cdrom = this.devices.ide.secondary.master, this.devices.pit = new PIT(this, device_bus), settings.net_device.type === "ne2k" ? this.devices.net = new Ne2k(this, device_bus, settings.preserve_mac_from_state_image, settings.mac_address_translation) : settings.net_device.type === "virtio" && (this.devices.virtio_net = new VirtioNet(this, device_bus, settings.preserve_mac_from_state_image, settings.net_device.mtu)), settings.fs9p ? this.devices.virtio_9p = new Virtio9p(settings.fs9p, this, device_bus) : settings.handle9p ? this.devices.virtio_9p = new Virtio9pHandler(settings.handle9p, this) : settings.proxy9p && (this.devices.virtio_9p = new Virtio9pProxy(settings.proxy9p, this)), settings.virtio_console && (this.devices.virtio_console = new VirtioConsole(this, device_bus)), settings.virtio_balloon && (this.devices.virtio_balloon = new VirtioBalloon(this, device_bus)), this.devices.sb16 = new SB16(this, device_bus);
  }
  if (settings.multiboot) {
    2;
    let option_rom = this.load_multiboot_option_rom(settings.multiboot, settings.initrd, settings.cmdline);
    option_rom && (this.bios.main ? (2, this.option_roms.push(option_rom)) : (2, this.reg32[REG_EAX] = this.io.port_read32(244)));
  }
  this.debug_init();
};
CPU23.prototype.load_multiboot = function(buffer) {
  this.bios.main && void 0, this.load_multiboot_option_rom(buffer, void 0, "") && (2, this.reg32[REG_EAX] = this.io.port_read32(244));
};
CPU23.prototype.load_multiboot_option_rom = function(buffer, initrd, cmdline) {
  "" + buffer.byteLength, 2;
  let ELF_MAGIC2 = 1179403647, MULTIBOOT_HEADER_MAGIC = 464367618, MULTIBOOT_HEADER_MEMORY_INFO = 2, MULTIBOOT_HEADER_ADDRESS = 65536, MULTIBOOT_BOOTLOADER_MAGIC = 732803074, MULTIBOOT_SEARCH_BYTES = 8192, MULTIBOOT_INFO_STRUCT_LEN = 116, MULTIBOOT_INFO_MEMORY = 1, MULTIBOOT_INFO_CMDLINE = 4, MULTIBOOT_INFO_MODS = 8, MULTIBOOT_INFO_MEM_MAP = 64;
  if (buffer.byteLength < MULTIBOOT_SEARCH_BYTES) {
    var buf32 = new Int32Array(MULTIBOOT_SEARCH_BYTES / 4);
    new Uint8Array(buf32.buffer).set(new Uint8Array(buffer));
  } else
    var buf32 = new Int32Array(buffer, 0, MULTIBOOT_SEARCH_BYTES / 4);
  for (var offset = 0; offset < MULTIBOOT_SEARCH_BYTES; offset += 4) {
    if (buf32[offset >> 2] === MULTIBOOT_HEADER_MAGIC) {
      var flags = buf32[offset + 4 >> 2], checksum = buf32[offset + 8 >> 2], total = MULTIBOOT_HEADER_MAGIC + flags + checksum | 0;
      if (total) {
        2;
        continue;
      }
    } else
      continue;
    "" + h(flags >>> 0, 8), 2, flags & ~MULTIBOOT_HEADER_ADDRESS & -4;
    var cpu = this;
    this.io.register_read(244, this, function() {
      return 0;
    }, function() {
      return 0;
    }, function() {
      let multiboot_data = 31744 + MULTIBOOT_INFO_STRUCT_LEN, info = MULTIBOOT_INFO_MEMORY;
      if (cpu.devices.acpi && cpu.devices.acpi.add_s5_to_dsdt(), cpu.write32(31748, 640), cpu.write32(31752, cpu.guest_memory_size - 1048576 >>> 10), cmdline) {
        info |= MULTIBOOT_INFO_CMDLINE, cpu.write32(31760, multiboot_data), cmdline += "\0";
        let cmdline_utf8 = new TextEncoder().encode(cmdline);
        cpu.write_blob(cmdline_utf8, multiboot_data), multiboot_data += cmdline_utf8.length;
      }
      if (flags & MULTIBOOT_HEADER_MEMORY_INFO) {
        info |= MULTIBOOT_INFO_MEM_MAP;
        let multiboot_mmap_count = 0;
        cpu.write32(31788, 0), cpu.write32(31792, multiboot_data);
        let start = 0, was_memory = !1;
        for (let addr = 0; addr < MMAP_MAX; addr += MMAP_BLOCK_SIZE)
          was_memory && cpu.memory_map_read8[addr >>> MMAP_BLOCK_BITS] !== void 0 ? (cpu.write32(multiboot_data, 20), cpu.write32(multiboot_data + 4, start), cpu.write32(multiboot_data + 8, 0), cpu.write32(multiboot_data + 12, addr - start), cpu.write32(multiboot_data + 16, 0), cpu.write32(multiboot_data + 20, 1), multiboot_data += 24, multiboot_mmap_count += 24, was_memory = !1) : !was_memory && cpu.memory_map_read8[addr >>> MMAP_BLOCK_BITS] === void 0 && (start = addr, was_memory = !0);
        cpu.write32(31788, multiboot_mmap_count);
      }
      let entrypoint = 0, top_of_load = 0;
      if (flags & MULTIBOOT_HEADER_ADDRESS) {
        2;
        var header_addr = buf32[offset + 12 >> 2], load_addr = buf32[offset + 16 >> 2], load_end_addr = buf32[offset + 20 >> 2], bss_end_addr = buf32[offset + 24 >> 2], entry_addr = buf32[offset + 28 >> 2];
        "" + h(header_addr, 8) + h(load_addr, 8) + h(load_end_addr, 8) + h(bss_end_addr, 8) + h(entry_addr, 8), load_addr <= header_addr;
        var file_start = offset - (header_addr - load_addr);
        if (load_end_addr === 0)
          var length = void 0;
        else {
          load_end_addr >= load_addr;
          var length = load_end_addr - load_addr;
        }
        let blob = new Uint8Array(buffer, file_start, length);
        cpu.write_blob(blob, load_addr), entrypoint = entry_addr | 0, top_of_load = Math.max(load_end_addr, bss_end_addr);
      } else if (buf32[0] === ELF_MAGIC2) {
        2;
        let elf = read_elf(buffer);
        entrypoint = elf.header.entry;
        for (let program of elf.program_headers)
          if (program.type !== 0)
            if (program.type === 1)
              if (program.filesz <= program.memsz, program.paddr + program.memsz < cpu.guest_memory_size) {
                if (program.filesz) {
                  let blob = new Uint8Array(buffer, program.offset, program.filesz);
                  cpu.write_blob(blob, program.paddr);
                }
                top_of_load = Math.max(top_of_load, program.paddr + program.memsz), "" + program.paddr + (program.paddr + program.memsz), 2, entrypoint === elf.header.entry && program.vaddr <= entrypoint && program.vaddr + program.memsz > entrypoint && (entrypoint = entrypoint - program.vaddr + program.paddr);
              } else
                "" + h(program.paddr) + program.memsz, 2;
            else program.type === 2 || // dynamic
            program.type === 3 || // interp
            program.type === 4 || // note
            program.type === 6 || // phdr
            program.type === 7 || // tls
            program.type === 1685382480 || // gnu_eh_frame
            program.type === 1685382481 || // gnu_stack
            program.type === 1685382482 || // gnu_relro
            program.type === 1685382483 ? ("" + program.type + program.paddr + (program.paddr + program.memsz), 2, void 0) : ("" + h(program.type), void 0);
      }
      if (initrd) {
        info |= MULTIBOOT_INFO_MODS, cpu.write32(31764, 1), cpu.write32(31768, multiboot_data);
        var ramdisk_address = top_of_load;
        (ramdisk_address & 4095) !== 0 && (ramdisk_address = (ramdisk_address & -4096) + 4096), "" + ramdisk_address;
        var ramdisk_top = ramdisk_address + initrd.byteLength;
        cpu.write32(multiboot_data, ramdisk_address), cpu.write32(multiboot_data + 4, ramdisk_top), cpu.write32(multiboot_data + 8, 0), cpu.write32(multiboot_data + 12, 0), multiboot_data += 16, ramdisk_top < cpu.guest_memory_size, cpu.write_blob(new Uint8Array(initrd), ramdisk_address);
      }
      cpu.write32(31744, info), cpu.reg32[REG_EBX] = 31744, cpu.cr[0] = 1, cpu.protected_mode[0] = 1, cpu.flags[0] = FLAGS_DEFAULT, cpu.is_32[0] = 1, cpu.stack_size_32[0] = 1;
      for (var i2 = 0; i2 < 6; i2++)
        cpu.segment_is_null[i2] = 0, cpu.segment_offsets[i2] = 0, cpu.segment_limits[i2] = 4294967295, cpu.sreg[i2] = i2 === REG_CS ? 8 : 16;
      return cpu.instruction_pointer[0] = cpu.get_seg_cs() + entrypoint | 0, cpu.update_state_flags(), 2, cpu.dump_state(), cpu.dump_regs_short(), MULTIBOOT_BOOTLOADER_MAGIC;
    }), this.io.register_write_consecutive(
      244,
      this,
      function(value) {
        throw console.log("Test exited with code " + h(value, 2)), "HALT";
      },
      function() {
      },
      function() {
      },
      function() {
      }
    );
    for (let i2 = 0; i2 <= 15; i2++) {
      let handle_write = function(value) {
        "" + h(i2) + h(value, 2), value ? this.device_raise_irq(i2) : this.device_lower_irq(i2);
      };
      this.io.register_write(8192 + i2, this, handle_write, handle_write, handle_write);
    }
    let SIZE = 512, data8 = new Uint8Array(SIZE), data16 = new Uint16Array(data8.buffer);
    data16[0] = 43605, data8[2] = SIZE / 512;
    let i = 3;
    data8[i++] = 102, data8[i++] = 229, data8[i++] = 244, i < SIZE;
    let checksum_index = i;
    data8[checksum_index] = 0;
    let rom_checksum = 0;
    for (let i2 = 0; i2 < data8.length; i2++)
      rom_checksum += data8[i2];
    return data8[checksum_index] = -rom_checksum, {
      name: "genroms/multiboot.bin",
      data: data8
    };
  }
  2;
};
CPU23.prototype.fill_cmos = function(rtc, settings) {
  var boot_order = settings.boot_order || BOOT_ORDER_CD_FIRST;
  rtc.cmos_write(CMOS_BIOS_BOOTFLAG1, 1 | boot_order >> 4 & 240), rtc.cmos_write(CMOS_BIOS_BOOTFLAG2, boot_order & 255), rtc.cmos_write(CMOS_MEM_BASE_LOW, 128), rtc.cmos_write(CMOS_MEM_BASE_HIGH, 2);
  var memory_above_1m = 0;
  this.guest_memory_size >= 1024 * 1024 && (memory_above_1m = this.guest_memory_size - 1024 * 1024 >>> 10, memory_above_1m = Math.min(memory_above_1m, 65535)), rtc.cmos_write(CMOS_MEM_OLD_EXT_LOW, memory_above_1m & 255), rtc.cmos_write(CMOS_MEM_OLD_EXT_HIGH, memory_above_1m >> 8 & 255), rtc.cmos_write(CMOS_MEM_EXTMEM_LOW, memory_above_1m & 255), rtc.cmos_write(CMOS_MEM_EXTMEM_HIGH, memory_above_1m >> 8 & 255);
  var memory_above_16m = 0;
  this.guest_memory_size >= 16 * 1024 * 1024 && (memory_above_16m = this.guest_memory_size - 16 * 1024 * 1024 >>> 16, memory_above_16m = Math.min(memory_above_16m, 65535)), rtc.cmos_write(CMOS_MEM_EXTMEM2_LOW, memory_above_16m & 255), rtc.cmos_write(CMOS_MEM_EXTMEM2_HIGH, memory_above_16m >> 8 & 255), rtc.cmos_write(CMOS_MEM_HIGHMEM_LOW, 0), rtc.cmos_write(CMOS_MEM_HIGHMEM_MID, 0), rtc.cmos_write(CMOS_MEM_HIGHMEM_HIGH, 0), rtc.cmos_write(CMOS_EQUIPMENT_INFO, 47), rtc.cmos_write(CMOS_BIOS_SMP_COUNT, this.cpu_count - 1), settings.fastboot && rtc.cmos_write(63, 1);
};
CPU23.prototype.load_bios = function() {
  var bios = this.bios.main, vga_bios = this.bios.vga;
  if (!bios) {
    return;
  }
  bios instanceof ArrayBuffer;
  var data = new Uint8Array(bios), start = 1048576 - bios.byteLength;
  if (this.write_blob(data, start), vga_bios) {
    vga_bios instanceof ArrayBuffer;
    var vga_bios8 = new Uint8Array(vga_bios);
    this.write_blob(vga_bios8, 786432), this.io.mmap_register(
      4272947200,
      1048576,
      function(addr) {
        return addr = addr - 4272947200 | 0, addr < vga_bios8.length ? vga_bios8[addr] : 0;
      },
      function(addr, value) {
      }
    );
  }
  this.io.mmap_register(
    4293918720,
    1048576,
    function(addr) {
      return addr &= 1048575, this.mem8[addr];
    }.bind(this),
    function(addr, value) {
      addr &= 1048575, this.jit_dirty_cache(addr, addr + 1), this.mem8[addr] = value;
    }.bind(this)
  );
};
CPU23.prototype.codegen_finalize = function(wasm_table_index, start, state_flags, ptr, len) {
  ptr >>>= 0, len >>>= 0, wasm_table_index >= 0 && wasm_table_index < WASM_TABLE_SIZE;
  let code = new Uint8Array(this.wasm_memory.buffer, ptr, len);
  if (this.jit_modules) {
    let unit = new Uint32Array(this.wasm_memory.buffer, this.jit_unit_description(), 5), entry_points = new Uint16Array(this.wasm_memory.buffer, unit.byteOffset + 20, unit[3]), blocks = new Uint16Array(this.wasm_memory.buffer, unit.byteOffset + 20 + 2 * 4096, unit[4]), module2 = this.jit_modules.find(code, unit[0], unit[1], { entry_points, blocks }, unit[2]);
    if (!module2)
      return FINALIZE_UNAVAILABLE;
    let f = new WebAssembly.Instance(module2, { e: this.jit_imports }).exports.f;
    return this.wm.wasm_table.set(wasm_table_index + WASM_TABLE_OFFSET, f), this.jit_take_ran_work(wasm_table_index), this.jit_host_modules[wasm_table_index] = module2, FINALIZE_DONE;
  }
  let result = WebAssembly.instantiate(code, { e: this.jit_imports }).then((result2) => {
    let f = result2.instance.exports.f;
    this.wm.wasm_table.set(wasm_table_index + WASM_TABLE_OFFSET, f), this.codegen_finalize_finished(wasm_table_index, start, state_flags), this.test_hook_did_finalize_wasm && this.test_hook_did_finalize_wasm(code);
  });
  return FINALIZE_PENDING;
};
CPU23.prototype.log_uncompiled_code = function(start, end) {
};
CPU23.prototype.dump_function_code = function(block_ptr, count) {
};
CPU23.prototype.run_hardware_timers = function(acpi_enabled, now) {
  let pit_time = this.devices.pit.timer(now, !1), rtc_time = this.devices.rtc.timer(now, !1), acpi_time = 100, apic_time = 100;
  return acpi_enabled && (acpi_time = this.devices.acpi.timer(now), apic_time = this.apic_timer(now)), Math.min(pit_time, rtc_time, acpi_time, apic_time);
};
CPU23.prototype.debug_init = function() {
  return;
  if (this.io) {
    var seabios_debug;
    this.io.register_write(1026, this, handle), this.io.register_write(1280, this, handle);
  }
  function handle(out_byte) {
    out_byte === 10 ? (4096, seabios_debug = "") : seabios_debug += String.fromCharCode(out_byte);
  }
};
CPU23.prototype.dump_stack = function(start, end) {
  return;
  for (var esp, i; i > end; i--) {
    var line = "    ";
    i || (line = "=>  "), line += h(i, 2) + " | ", line + h(esp + 4 * i, 8) + "" + h(this.read32s(esp + 4 * i) >>> 0);
  }
};
CPU23.prototype.debug_get_state = function(where) {
  return;
  for (var mode, vm, flags, iopl, cpl, cs_eip, ss_esp, op_size, if_, flag_names, flag_string, i; i < 16; i++)
    flag_names[1 << i] && (flags & 1 << i ? flag_string += flag_names[1 << i] : flag_string += " ");
};
CPU23.prototype.dump_state = function(where) {
};
CPU23.prototype.get_regs_short = function() {
  return;
  for (var r32, r32_names, s, line1, line2, i; i < 4; i++)
    line1 += r32_names[i] + "=" + h(this.reg32[r32[r32_names[i]]] >>> 0, 8) + " ", line2 += r32_names[i + 4] + "=" + h(this.reg32[r32[r32_names[i + 4]]] >>> 0, 8) + " ";
};
CPU23.prototype.dump_regs_short = function() {
  return;
  var lines;
};
CPU23.prototype.dump_gdt_ldt = function() {
  return;
  function dump_table(addr, size) {
    for (var i = 0; i < size; i += 8, addr += 8) {
      var base = this.read16(addr + 2) | this.read8(addr + 4) << 16 | this.read8(addr + 7) << 24, limit = this.read16(addr) | (this.read8(addr + 6) & 15) << 16, access = this.read8(addr + 5), flags = this.read8(addr + 6) >> 4, flags_str = "", dpl = access >> 5 & 3;
      access & 128 ? flags_str += " P " : flags_str += "NP ", access & 16 ? (flags & 4 ? flags_str += "32b " : flags_str += "16b ", access & 8 ? (flags_str += "X ", access & 4 && (flags_str += "C ")) : flags_str += "R ", flags_str += "RW ") : flags_str += "sys: " + h(access & 15), flags & 8 && (limit = limit << 12 | 4095), h(i & -8, 4) + "" + h(base >>> 0, 8) + h(limit >>> 0, 8) + flags_str + dpl + access.toString(2) + flags.toString(2);
    }
  }
};
CPU23.prototype.dump_idt = function() {
  return;
  for (var i; i < this.idtr_size[0]; i += 8) {
    var addr = this.translate_address_system_read(this.idtr_offset[0] + i), base = this.read16(addr) | this.read16(addr + 6) << 16, selector = this.read16(addr + 2), type = this.read8(addr + 5), line, dpl = type >> 5 & 3;
    (type & 31) === 5 ? line = "task gate " : (type & 31) === 14 ? line = "intr gate " : (type & 31) === 15 ? line = "trap gate " : line = "invalid   ", type & 128 ? line += " P" : line += "NP", h(i >> 3, 4) + "" + h(base >>> 0, 8) + h(selector, 4) + line + dpl + type.toString(2);
  }
};
CPU23.prototype.dump_page_structures = function() {
  var pae = !!(this.cr[4] & CR4_PAE);
  if (pae) {
    for (var pdpt_addr = (this.cr[3] & -32) >>> 0, i = 0; i < 4; i++) {
      var addr = pdpt_addr + 8 * i, dword = this.read32s(addr);
      dword & 1 && this.dump_page_directory(dword & 4294963200, !0, i << 30);
    }
  } else
    this.dump_page_directory((this.cr[3] & 4294963200) >>> 0, !1, 0);
};
CPU23.prototype.dump_page_directory = function(pd_addr, pae, start) {
  return;
  function load_page_entry(dword_entry, pae2, is_directory) {
    return;
    var size, address;
  }
  for (var n, entry_size, pd_shift, i; i < n; i++) {
    var addr = pd_addr + i * entry_size, dword = this.read32s(addr), entry = load_page_entry(dword, pae, !0);
    if (entry) {
      var flags = "";
      if (flags += entry.size ? "S " : "  ", flags += entry.accessed ? "A " : "  ", flags += entry.cache_disable ? "Cd " : "  ", flags += entry.user ? "U " : "  ", flags += entry.read_write ? "Rw " : "   ", entry.size) {
        "" + h(start + (i << pd_shift) >>> 0, 8) + h(entry.address >>> 0, 8) + flags;
        continue;
      } else
        "" + h(start + (i << pd_shift) >>> 0, 8) + flags;
      for (var j = 0; j < n; j++) {
        var sub_addr = entry.address + j * entry_size;
        dword = this.read32s(sub_addr);
        var subentry = load_page_entry(dword, pae, !1);
        subentry && (flags = "", flags += subentry.cache_disable ? "Cd " : "   ", flags += subentry.user ? "U " : "  ", flags += subentry.read_write ? "Rw " : "   ", flags += subentry.global ? "G " : "  ", flags += subentry.accessed ? "A " : "  ", flags += subentry.dirty ? "Di " : "   ", "" + h(start + (i << pd_shift | j << 12) >>> 0, 8) + h(subentry.address, 8) + flags + h(sub_addr, 8), void 0);
      }
    }
  }
};
CPU23.prototype.get_memory_dump = function(start, count) {
};
CPU23.prototype.memory_hex_dump = function(addr, length) {
  return;
  for (var line, byt, i; i < length >> 4; i++) {
    line = h(addr + (i << 4), 5) + "   ";
    for (var j = 0; j < 16; j++)
      byt = this.read8(addr + (i << 4) + j), line += h(byt, 2) + " ";
    for (line += "  ", j = 0; j < 16; j++)
      byt = this.read8(addr + (i << 4) + j), line += byt < 33 || byt > 126 ? "." : String.fromCharCode(byt);
  }
};
CPU23.prototype.used_memory_dump = function() {
  return;
  for (var width, height, block_size, row, i; i < height; i++) {
    row = h(i * width * block_size, 8) + " | ";
    for (var j = 0; j < width; j++) {
      var used = this.mem32s[(i * width + j) * block_size] > 0;
      row += used ? "X" : " ";
    }
  }
};
CPU23.prototype.debug_interrupt = function(interrupt_nr) {
};
CPU23.prototype.debug_dump_code = function(is_32, buffer, start) {
};
CPU23.prototype.dump_wasm = function(buffer) {
  return;
  try {
    var module2;
    module2.generateNames(), module2.applyNames();
    let result = module2.toText({ foldExprs: !0, inlineExport: !0 });
  } catch (e) {
    dump_file(buffer, "failed.wasm"), console.log(e.toString());
  } finally {
    module2 && module2.destroy();
  }
};

// src/state.js
var STATE_VERSION = 6, STATE_MAGIC = -2039052682, STATE_INDEX_MAGIC = 0, STATE_INDEX_VERSION = 1, STATE_INDEX_TOTAL_LEN = 2, STATE_INDEX_INFO_LEN = 3, STATE_INFO_BLOCK_START = 16, ZSTD_MAGIC = 4247762216;
function StateLoadError(msg) {
  this.message = msg;
}
StateLoadError.prototype = new Error();
var CONSTRUCTOR_TABLE = {
  Map,
  Uint8Array,
  Int8Array,
  Uint16Array,
  Int16Array,
  Uint32Array,
  Int32Array,
  Float32Array,
  Float64Array
};
function save_object(obj, saved_buffers) {
  if (typeof obj != "object" || obj === null)
    return obj;
  if (Array.isArray(obj))
    return obj.map((x) => save_object(x, saved_buffers));
  if (obj instanceof Map)
    return {
      __state_type__: "Map",
      args: Array.from(obj.entries()).map(([k, v]) => [
        save_object(k, saved_buffers),
        save_object(v, saved_buffers)
      ])
    };
  if (obj.constructor === Object && (console.log(obj), obj.constructor, void 0), obj.BYTES_PER_ELEMENT) {
    var buffer = new Uint8Array(obj.buffer, obj.byteOffset, obj.length * obj.BYTES_PER_ELEMENT);
    let constructor = obj.constructor.name.replace("bound ", "");
    return CONSTRUCTOR_TABLE[constructor], {
      __state_type__: constructor,
      buffer_id: saved_buffers.push(buffer) - 1
    };
  }
  for (var state = obj.get_state(), result = [], i = 0; i < state.length; i++) {
    var value = state[i];
    result[i] = save_object(value, saved_buffers);
  }
  return result;
}
function restore_buffers(obj, buffers) {
  if (typeof obj != "object" || obj === null)
    return obj;
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++)
      obj[i] = restore_buffers(obj[i], buffers);
    return obj;
  }
  let type = obj.__state_type__;
  let constructor = CONSTRUCTOR_TABLE[type];
  if ("" + type, obj.args !== void 0)
    return new constructor(obj.args);
  let buffer = buffers[obj.buffer_id];
  return new constructor(buffer);
}
function save_state(cpu) {
  for (var saved_buffers = [], state = save_object(cpu, saved_buffers), buffer_infos = [], total_buffer_size = 0, i = 0; i < saved_buffers.length; i++) {
    var len = saved_buffers[i].byteLength;
    buffer_infos[i] = {
      offset: total_buffer_size,
      length: len
    }, total_buffer_size += len, total_buffer_size = total_buffer_size + 3 & -4;
  }
  var info_object = JSON.stringify({
    buffer_infos,
    state
  }), info_block = new TextEncoder().encode(info_object), buffer_block_start = STATE_INFO_BLOCK_START + info_block.length;
  buffer_block_start = buffer_block_start + 3 & -4;
  var total_size = buffer_block_start + total_buffer_size, result = new ArrayBuffer(total_size), header_block = new Int32Array(
    result,
    0,
    STATE_INFO_BLOCK_START / 4
  );
  new Uint8Array(result, STATE_INFO_BLOCK_START, info_block.length).set(info_block);
  var buffer_block = new Uint8Array(
    result,
    buffer_block_start
  );
  header_block[STATE_INDEX_MAGIC] = STATE_MAGIC, header_block[STATE_INDEX_VERSION] = STATE_VERSION, header_block[STATE_INDEX_TOTAL_LEN] = total_size, header_block[STATE_INDEX_INFO_LEN] = info_block.length;
  for (var i = 0; i < saved_buffers.length; i++) {
    var buffer = saved_buffers[i];
    buffer.constructor, buffer_block.set(buffer, buffer_infos[i].offset);
  }
  return "" + (info_block.byteLength >> 10), "" + (buffer_block.byteLength >> 10), result;
}
function restore_state(cpu, state) {
  state = new Uint8Array(state);
  function read_state_header(state2, check_length) {
    let len = state2.length;
    if (len < STATE_INFO_BLOCK_START)
      throw new StateLoadError("Invalid length: " + len);
    let header_block = new Int32Array(state2.buffer, state2.byteOffset, 4);
    if (header_block[STATE_INDEX_MAGIC] !== STATE_MAGIC)
      throw new StateLoadError("Invalid header: " + h(header_block[STATE_INDEX_MAGIC] >>> 0));
    if (header_block[STATE_INDEX_VERSION] !== STATE_VERSION)
      throw new StateLoadError(
        "Version mismatch: dump=" + header_block[STATE_INDEX_VERSION] + " we=" + STATE_VERSION
      );
    if (check_length && header_block[STATE_INDEX_TOTAL_LEN] !== len)
      throw new StateLoadError(
        "Length doesn't match header: real=" + len + " header=" + header_block[STATE_INDEX_TOTAL_LEN]
      );
    return header_block[STATE_INDEX_INFO_LEN];
  }
  function read_info_block(info_block_buffer) {
    let info_block = new TextDecoder().decode(info_block_buffer);
    return JSON.parse(info_block);
  }
  if (new Uint32Array(state.buffer, 0, 1)[0] === ZSTD_MAGIC) {
    let ctx = cpu.zstd_create_ctx(state.length);
    new Uint8Array(cpu.wasm_memory.buffer, cpu.zstd_get_src_ptr(ctx) >>> 0, state.length).set(state);
    let ptr = cpu.zstd_read(ctx, 16), header_block = new Uint8Array(cpu.wasm_memory.buffer, ptr >>> 0, 16), info_block_len = read_state_header(header_block, !1);
    cpu.zstd_read_free(ptr, 16), ptr = cpu.zstd_read(ctx, info_block_len);
    let info_block_buffer = new Uint8Array(cpu.wasm_memory.buffer, ptr >>> 0, info_block_len), info_block_obj = read_info_block(info_block_buffer);
    cpu.zstd_read_free(ptr, info_block_len);
    let state_object = info_block_obj.state, buffer_infos = info_block_obj.buffer_infos, buffers = [], position = STATE_INFO_BLOCK_START + info_block_len;
    for (let buffer_info of buffer_infos) {
      let front_padding = (position + 3 & -4) - position, CHUNK_SIZE = 1 * 1024 * 1024;
      if (buffer_info.length > CHUNK_SIZE) {
        let ptr2 = cpu.zstd_read(ctx, front_padding) >>> 0;
        cpu.zstd_read_free(ptr2, front_padding);
        let buffer = new Uint8Array(buffer_info.length);
        buffers.push(buffer.buffer);
        let have = 0;
        for (; have < buffer_info.length; ) {
          let remaining = buffer_info.length - have;
          remaining >= 0;
          let to_read = Math.min(remaining, CHUNK_SIZE), ptr3 = cpu.zstd_read(ctx, to_read);
          buffer.set(new Uint8Array(cpu.wasm_memory.buffer, ptr3 >>> 0, to_read), have), cpu.zstd_read_free(ptr3, to_read), have += to_read;
        }
      } else {
        let ptr2 = cpu.zstd_read(ctx, front_padding + buffer_info.length), offset = (ptr2 >>> 0) + front_padding;
        buffers.push(cpu.wasm_memory.buffer.slice(offset, offset + buffer_info.length)), cpu.zstd_read_free(ptr2, front_padding + buffer_info.length);
      }
      position += front_padding + buffer_info.length;
    }
    state_object = restore_buffers(state_object, buffers), cpu.set_state(state_object), cpu.zstd_free_ctx(ctx);
  } else {
    let info_block_len = read_state_header(state, !0);
    if (info_block_len < 0 || info_block_len + 12 >= state.length)
      throw new StateLoadError("Invalid info block length: " + info_block_len);
    let info_block_buffer = state.subarray(STATE_INFO_BLOCK_START, STATE_INFO_BLOCK_START + info_block_len), info_block_obj = read_info_block(info_block_buffer), state_object = info_block_obj.state, buffer_infos = info_block_obj.buffer_infos, buffer_block_start = STATE_INFO_BLOCK_START + info_block_len;
    buffer_block_start = buffer_block_start + 3 & -4;
    let buffers = buffer_infos.map((buffer_info) => {
      let offset = buffer_block_start + buffer_info.offset;
      return state.buffer.slice(offset, offset + buffer_info.length);
    });
    state_object = restore_buffers(state_object, buffers), cpu.set_state(state_object);
  }
}

// src/main.js
function v86(bus, wasm) {
  this.running = !1, this.stopping = !1, this.idle = !0, this.tick_counter = 0, this.worker = null, this.cpu = new CPU23(bus, wasm, () => {
    this.idle && this.next_tick(0);
  }), this.bus = bus, this.register_yield();
}
v86.prototype.run = function() {
  this.stopping = !1, this.running || (this.running = !0, this.bus.send("emulator-started")), this.next_tick(0);
};
v86.prototype.do_tick = function() {
  if (this.stopping || !this.running) {
    this.stopping = this.running = !1, this.bus.send("emulator-stopped");
    return;
  }
  this.idle = !1;
  let t = this.cpu.main_loop();
  if (typeof t == "number") this.next_tick(t);
  else return t.then((t2) => this.next_tick(t2));
};
v86.prototype.next_tick = function(t) {
  let tick = ++this.tick_counter;
  this.idle = !0, this.yield(t, tick);
};
v86.prototype.yield_callback = function(tick) {
  if (tick === this.tick_counter)
    return this.do_tick();
};
v86.prototype.stop = function() {
  this.running && (this.stopping = !0);
};
v86.prototype.destroy = function() {
  this.unregister_yield();
};
v86.prototype.restart = function() {
  this.cpu.reboot_internal();
};
v86.prototype.init = function(settings) {
  this.cpu.init(settings, this.bus), this.bus.send("emulator-ready");
};
if (typeof process < "u")
  v86.prototype.yield = function(t, tick) {
    t < 1 ? global.setImmediate((tick2) => this.yield_callback(tick2), tick) : setTimeout((tick2) => this.yield_callback(tick2), t, tick);
  }, v86.prototype.register_yield = function() {
  }, v86.prototype.unregister_yield = function() {
  };
else if (globalThis.scheduler && typeof globalThis.scheduler.postTask == "function" && location.href.includes("use-scheduling-api"))
  v86.prototype.yield = function(t, tick) {
    t = Math.max(0, t), globalThis.scheduler.postTask(() => this.yield_callback(tick), { delay: t });
  }, v86.prototype.register_yield = function() {
  }, v86.prototype.unregister_yield = function() {
  };
else if (typeof Worker < "u") {
  let the_worker = function() {
    let timeout;
    globalThis.onmessage = function(e) {
      let t = e.data.t;
      timeout = timeout && clearTimeout(timeout), t < 1 ? postMessage(e.data.tick) : timeout = setTimeout(() => postMessage(e.data.tick), t);
    };
  };
  v86.prototype.register_yield = function() {
    let url = URL.createObjectURL(new Blob(["(" + the_worker.toString() + ")()"], { type: "text/javascript" }));
    this.worker = new Worker(url), this.worker.onmessage = (e) => this.yield_callback(e.data), URL.revokeObjectURL(url);
  }, v86.prototype.yield = function(t, tick) {
    this.worker.postMessage({ t, tick });
  }, v86.prototype.unregister_yield = function() {
    this.worker && this.worker.terminate(), this.worker = null;
  };
} else
  v86.prototype.yield = function(t) {
    setTimeout(() => {
      this.do_tick();
    }, t);
  }, v86.prototype.register_yield = function() {
  }, v86.prototype.unregister_yield = function() {
  };
v86.prototype.save_state = function() {
  return save_state(this.cpu);
};
v86.prototype.restore_state = function(state) {
  return restore_state(this.cpu, state);
};
if (typeof performance == "object" && performance.now)
  v86.microtick = performance.now.bind(performance);
else if (typeof __require == "function") {
  let { performance: performance2 } = __require("perf_hooks");
  v86.microtick = performance2.now.bind(performance2);
} else typeof process == "object" && process.hrtime ? v86.microtick = function() {
  var t = process.hrtime();
  return t[0] * 1e3 + t[1] / 1e6;
} : v86.microtick = Date.now;

// src/browser/print_stats.js
function stats_to_string(cpu) {
  return print_misc_stats(cpu) + print_instruction_counts(cpu);
}
function print_misc_stats(cpu) {
  let text = "", stat_names = [
    "COMPILE",
    "COMPILE_SKIPPED_NO_NEW_ENTRY_POINTS",
    "COMPILE_WRONG_ADDRESS_SPACE",
    "COMPILE_CUT_OFF_AT_END_OF_PAGE",
    "COMPILE_WITH_LOOP_SAFETY",
    "COMPILE_PAGE",
    "COMPILE_PAGE/COMPILE",
    "COMPILE_BASIC_BLOCK",
    "COMPILE_DUPLICATED_BASIC_BLOCK",
    "COMPILE_WASM_BLOCK",
    "COMPILE_WASM_LOOP",
    "COMPILE_DISPATCHER",
    "COMPILE_ENTRY_POINT",
    "COMPILE_WASM_TOTAL_BYTES",
    "COMPILE_WASM_TOTAL_BYTES/COMPILE_PAGE",
    "RUN_INTERPRETED",
    "RUN_INTERPRETED_NEW_PAGE",
    "RUN_INTERPRETED_PAGE_HAS_CODE",
    "RUN_INTERPRETED_PAGE_HAS_ENTRY_AFTER_PAGE_WALK",
    "RUN_INTERPRETED_NEAR_END_OF_PAGE",
    "RUN_INTERPRETED_DIFFERENT_STATE",
    "RUN_INTERPRETED_DIFFERENT_STATE_CPL3",
    "RUN_INTERPRETED_DIFFERENT_STATE_FLAT",
    "RUN_INTERPRETED_DIFFERENT_STATE_IS32",
    "RUN_INTERPRETED_DIFFERENT_STATE_SS32",
    "RUN_INTERPRETED_MISSED_COMPILED_ENTRY_RUN_INTERPRETED",
    "RUN_INTERPRETED_STEPS",
    "RUN_FROM_CACHE",
    "RUN_FROM_CACHE_STEPS",
    "RUN_FROM_CACHE_STEPS/RUN_FROM_CACHE",
    "RUN_FROM_CACHE_STEPS/RUN_INTERPRETED_STEPS",
    "DIRECT_EXIT",
    "INDIRECT_JUMP",
    "INDIRECT_JUMP_NO_ENTRY",
    "NORMAL_PAGE_CHANGE",
    "NORMAL_FALLTHRU",
    "NORMAL_FALLTHRU_WITH_TARGET_BLOCK",
    "NORMAL_BRANCH",
    "NORMAL_BRANCH_WITH_TARGET_BLOCK",
    "CONDITIONAL_JUMP",
    "CONDITIONAL_JUMP_PAGE_CHANGE",
    "CONDITIONAL_JUMP_EXIT",
    "CONDITIONAL_JUMP_FALLTHRU",
    "CONDITIONAL_JUMP_FALLTHRU_WITH_TARGET_BLOCK",
    "CONDITIONAL_JUMP_BRANCH",
    "CONDITIONAL_JUMP_BRANCH_WITH_TARGET_BLOCK",
    "DISPATCHER_SMALL",
    "DISPATCHER_LARGE",
    "LOOP",
    "LOOP_SAFETY",
    "CONDITION_OPTIMISED",
    "CONDITION_UNOPTIMISED",
    "CONDITION_UNOPTIMISED_PF",
    "CONDITION_UNOPTIMISED_UNHANDLED_L",
    "CONDITION_UNOPTIMISED_UNHANDLED_LE",
    "FAILED_PAGE_CHANGE",
    "SAFE_READ_FAST",
    "SAFE_READ_SLOW_PAGE_CROSSED",
    "SAFE_READ_SLOW_NOT_VALID",
    "SAFE_READ_SLOW_NOT_USER",
    "SAFE_READ_SLOW_IN_MAPPED_RANGE",
    "SAFE_WRITE_FAST",
    "SAFE_WRITE_SLOW_PAGE_CROSSED",
    "SAFE_WRITE_SLOW_NOT_VALID",
    "SAFE_WRITE_SLOW_NOT_USER",
    "SAFE_WRITE_SLOW_IN_MAPPED_RANGE",
    "SAFE_WRITE_SLOW_READ_ONLY",
    "SAFE_WRITE_SLOW_HAS_CODE",
    "SAFE_WRITE_APIC_BAIL_INVALIDATE_ENTRY",
    "SAFE_READ_WRITE_FAST",
    "SAFE_READ_WRITE_SLOW_PAGE_CROSSED",
    "SAFE_READ_WRITE_SLOW_NOT_VALID",
    "SAFE_READ_WRITE_SLOW_NOT_USER",
    "SAFE_READ_WRITE_SLOW_IN_MAPPED_RANGE",
    "SAFE_READ_WRITE_SLOW_READ_ONLY",
    "SAFE_READ_WRITE_SLOW_HAS_CODE",
    "PAGE_FAULT",
    "TLB_MISS",
    "MAIN_LOOP",
    "MAIN_LOOP_IDLE",
    "DO_MANY_CYCLES",
    "CYCLE_INTERNAL",
    "INVALIDATE_ALL_MODULES_NO_FREE_WASM_INDICES",
    "INVALIDATE_MODULE_WRITTEN_WHILE_COMPILED",
    "INVALIDATE_MODULE_UNUSED_AFTER_OVERWRITE",
    "INVALIDATE_MODULE_DIRTY_PAGE",
    "INVALIDATE_PAGE_HAD_CODE",
    "INVALIDATE_PAGE_HAD_ENTRY_POINTS",
    "DIRTY_PAGE_DID_NOT_HAVE_CODE",
    "RUN_FROM_CACHE_EXIT_SAME_PAGE",
    "RUN_FROM_CACHE_EXIT_NEAR_END_OF_PAGE",
    "RUN_FROM_CACHE_EXIT_DIFFERENT_PAGE",
    "CLEAR_TLB",
    "FULL_CLEAR_TLB",
    "TLB_FULL",
    "TLB_GLOBAL_FULL",
    "MODRM_SIMPLE_REG",
    "MODRM_SIMPLE_REG_WITH_OFFSET",
    "MODRM_SIMPLE_CONST_OFFSET",
    "MODRM_COMPLEX",
    "SEG_OFFSET_OPTIMISED",
    "SEG_OFFSET_NOT_OPTIMISED",
    "SEG_OFFSET_NOT_OPTIMISED_ES",
    "SEG_OFFSET_NOT_OPTIMISED_FS",
    "SEG_OFFSET_NOT_OPTIMISED_GS",
    "SEG_OFFSET_NOT_OPTIMISED_NOT_FLAT"
  ], j = 0, stat_values = {};
  for (let i = 0; i < stat_names.length; i++) {
    let name = stat_names[i], value;
    if (name.includes("/")) {
      j++;
      let [left, right] = name.split("/");
      value = stat_values[left] / stat_values[right];
    } else {
      let stat = stat_values[name] = cpu.wm.exports.profiler_stat_get(i - j);
      value = stat >= 1e8 ? Math.round(stat / 1e6) + "m" : stat >= 1e5 ? Math.round(stat / 1e3) + "k" : stat;
    }
    text += name + "=" + value + `
`;
  }
  text += `
`;
  let tlb_entries = cpu.wm.exports.get_valid_tlb_entries_count(), global_tlb_entries = cpu.wm.exports.get_valid_global_tlb_entries_count(), nonglobal_tlb_entries = tlb_entries - global_tlb_entries;
  return text += "TLB_ENTRIES=" + tlb_entries + " (" + global_tlb_entries + " global, " + nonglobal_tlb_entries + ` non-global)
`, text += "WASM_TABLE_FREE=" + cpu.wm.exports.jit_get_wasm_table_index_free_list_count() + `
`, text += "JIT_CACHE_SIZE=" + cpu.wm.exports.jit_get_cache_size() + `
`, text += "FLAT_SEGMENTS=" + cpu.wm.exports.has_flat_segmentation() + `
`, text += "wasm memory size: " + (cpu.wasm_memory.buffer.byteLength >> 20) + `m
`, text += `Config:
`, text += "JIT_DISABLED=" + cpu.wm.exports.get_jit_config(0) + `
`, text += "MAX_PAGES=" + cpu.wm.exports.get_jit_config(1) + `
`, text += "JIT_USE_LOOP_SAFETY=" + !!cpu.wm.exports.get_jit_config(2) + `
`, text += "MAX_EXTRA_BASIC_BLOCKS=" + cpu.wm.exports.get_jit_config(3) + `
`, text;
}
function print_instruction_counts(cpu) {
  return [
    print_instruction_counts_offset(cpu, !1, !1, !1, !1),
    print_instruction_counts_offset(cpu, !0, !1, !1, !1),
    print_instruction_counts_offset(cpu, !1, !0, !1, !1),
    print_instruction_counts_offset(cpu, !1, !1, !0, !1),
    print_instruction_counts_offset(cpu, !1, !1, !1, !0)
  ].join(`

`);
}
function print_instruction_counts_offset(cpu, compiled, jit_exit, unguarded_register, wasm_size) {
  let text = "", counts = [], label = compiled ? "compiled" : jit_exit ? "jit exit" : unguarded_register ? "unguarded register" : wasm_size ? "wasm size" : "executed";
  for (let opcode = 0; opcode < 256; opcode++)
    for (let fixed_g = 0; fixed_g < 8; fixed_g++)
      for (let is_mem of [!1, !0]) {
        let count = cpu.wm.exports.get_opstats_buffer(compiled, jit_exit, unguarded_register, wasm_size, opcode, !1, is_mem, fixed_g);
        counts.push({ opcode, count, is_mem, fixed_g });
        let count_0f = cpu.wm.exports.get_opstats_buffer(compiled, jit_exit, unguarded_register, wasm_size, opcode, !0, is_mem, fixed_g);
        counts.push({ opcode: 3840 | opcode, count: count_0f, is_mem, fixed_g });
      }
  let total = 0, prefixes = /* @__PURE__ */ new Set([
    38,
    46,
    54,
    62,
    100,
    101,
    102,
    103,
    240,
    242,
    243
  ]);
  for (let { count, opcode } of counts)
    prefixes.has(opcode) || (total += count);
  if (total === 0)
    return "";
  let per_opcode = new Uint32Array(256), per_opcode0f = new Uint32Array(256);
  for (let { opcode, count } of counts)
    (opcode & 65280) === 3840 ? per_opcode0f[opcode & 255] += count : per_opcode[opcode & 255] += count;
  text += `------------------
`, text += "Total: " + total + `
`;
  let factor = total > 1e7 ? 1e3 : 1, max_count = Math.max.apply(
    Math,
    counts.map(({ count }) => Math.round(count / factor))
  ), pad_length = String(max_count).length;
  text += `Instruction counts ${label} (in ${factor}):
`;
  for (let i = 0; i < 256; i++)
    text += i.toString(16).padStart(2, "0") + ":" + pads(Math.round(per_opcode[i] / factor), pad_length), i % 16 === 15 ? text += `
` : text += " ";
  text += `
`, text += `Instruction counts ${label} (0f, in ${factor}):
`;
  for (let i = 0; i < 256; i++)
    text += (i & 255).toString(16).padStart(2, "0") + ":" + pads(Math.round(per_opcode0f[i] / factor), pad_length), i % 16 === 15 ? text += `
` : text += " ";
  text += `
`;
  let top_counts = counts.filter(({ count }) => count).sort(({ count: count1 }, { count: count2 }) => count2 - count1);
  for (let { opcode, is_mem, fixed_g, count } of top_counts.slice(0, 200)) {
    let opcode_description = opcode.toString(16) + "_" + fixed_g + (is_mem ? "_m" : "_r");
    text += opcode_description + ":" + (count / total * 100).toFixed(2) + " ";
  }
  return text += `
`, text;
}

// src/browser/speaker.js
var DAC_QUEUE_RESERVE = 0.2, AUDIOBUFFER_MINIMUM_SAMPLING_RATE = 8e3;
function SpeakerAdapter(bus) {
  if (!(typeof window > "u")) {
    if (!window.AudioContext && !window.webkitAudioContext) {
      console.warn("Web browser doesn't support Web Audio API");
      return;
    }
    var SpeakerDAC = window.AudioWorklet ? SpeakerWorkletDAC : SpeakerBufferSourceDAC;
    this.bus = bus, this.audio_context = window.AudioContext ? new AudioContext() : new webkitAudioContext(), this.mixer = new SpeakerMixer(bus, this.audio_context), this.pcspeaker = new PCSpeaker(bus, this.audio_context, this.mixer), this.dac = new SpeakerDAC(bus, this.audio_context, this.mixer), this.pcspeaker.start(), bus.register("emulator-stopped", function() {
      this.audio_context.suspend();
    }, this), bus.register("emulator-started", function() {
      this.audio_context.resume();
    }, this), bus.register("speaker-confirm-initialized", function() {
      bus.send("speaker-has-initialized");
    }, this), bus.send("speaker-has-initialized");
  }
}
SpeakerAdapter.prototype.destroy = function() {
  this.audio_context && this.audio_context.close(), this.audio_context = null, this.dac && this.dac.node_processor && this.dac.node_processor.port.close(), this.dac = null;
};
function SpeakerMixer(bus, audio_context) {
  this.audio_context = audio_context, this.sources = /* @__PURE__ */ new Map(), this.volume_both = 1, this.volume_left = 1, this.volume_right = 1, this.gain_left = 1, this.gain_right = 1, this.node_treble_left = this.audio_context.createBiquadFilter(), this.node_treble_right = this.audio_context.createBiquadFilter(), this.node_treble_left.type = "highshelf", this.node_treble_right.type = "highshelf", this.node_treble_left.frequency.setValueAtTime(2e3, this.audio_context.currentTime), this.node_treble_right.frequency.setValueAtTime(2e3, this.audio_context.currentTime), this.node_bass_left = this.audio_context.createBiquadFilter(), this.node_bass_right = this.audio_context.createBiquadFilter(), this.node_bass_left.type = "lowshelf", this.node_bass_right.type = "lowshelf", this.node_bass_left.frequency.setValueAtTime(200, this.audio_context.currentTime), this.node_bass_right.frequency.setValueAtTime(200, this.audio_context.currentTime), this.node_gain_left = this.audio_context.createGain(), this.node_gain_right = this.audio_context.createGain(), this.node_merger = this.audio_context.createChannelMerger(2), this.input_left = this.node_treble_left, this.input_right = this.node_treble_right, this.node_treble_left.connect(this.node_bass_left), this.node_bass_left.connect(this.node_gain_left), this.node_gain_left.connect(this.node_merger, 0, 0), this.node_treble_right.connect(this.node_bass_right), this.node_bass_right.connect(this.node_gain_right), this.node_gain_right.connect(this.node_merger, 0, 1), this.node_merger.connect(this.audio_context.destination), bus.register("mixer-connect", function(data) {
    var source_id = data[0], channel = data[1];
    this.connect_source(source_id, channel);
  }, this), bus.register("mixer-disconnect", function(data) {
    var source_id = data[0], channel = data[1];
    this.disconnect_source(source_id, channel);
  }, this), bus.register("mixer-volume", function(data) {
    var source_id = data[0], channel = data[1], decibels = data[2], gain = Math.pow(10, decibels / 20), source = source_id === MIXER_SRC_MASTER ? this : this.sources.get(source_id);
    if (source === void 0) {
      "" + source_id;
      return;
    }
    source.set_volume(gain, channel);
  }, this), bus.register("mixer-gain-left", function(decibels) {
    this.gain_left = Math.pow(10, decibels / 20), this.update();
  }, this), bus.register("mixer-gain-right", function(decibels) {
    this.gain_right = Math.pow(10, decibels / 20), this.update();
  }, this);
  function create_gain_handler(audio_node) {
    return function(decibels) {
      audio_node.gain.setValueAtTime(decibels, this.audio_context.currentTime);
    };
  }
  bus.register("mixer-treble-left", create_gain_handler(this.node_treble_left), this), bus.register("mixer-treble-right", create_gain_handler(this.node_treble_right), this), bus.register("mixer-bass-left", create_gain_handler(this.node_bass_left), this), bus.register("mixer-bass-right", create_gain_handler(this.node_bass_right), this);
}
SpeakerMixer.prototype.add_source = function(source_node, source_id) {
  var source = new SpeakerMixerSource(
    this.audio_context,
    source_node,
    this.input_left,
    this.input_right
  );
  return this.sources.has(source_id), "" + source_id, this.sources.set(source_id, source), source;
};
SpeakerMixer.prototype.connect_source = function(source_id, channel) {
  var source = this.sources.get(source_id);
  if (source === void 0) {
    "" + source_id;
    return;
  }
  source.connect(channel);
};
SpeakerMixer.prototype.disconnect_source = function(source_id, channel) {
  var source = this.sources.get(source_id);
  if (source === void 0) {
    "" + source_id;
    return;
  }
  source.disconnect(channel);
};
SpeakerMixer.prototype.set_volume = function(value, channel) {
  switch (channel === void 0 && (channel = MIXER_CHANNEL_BOTH), channel) {
    case MIXER_CHANNEL_LEFT:
      this.volume_left = value;
      break;
    case MIXER_CHANNEL_RIGHT:
      this.volume_right = value;
      break;
    case MIXER_CHANNEL_BOTH:
      this.volume_both = value;
      break;
    default:
      "" + channel;
      return;
  }
  this.update();
};
SpeakerMixer.prototype.update = function() {
  var net_gain_left = this.volume_both * this.volume_left * this.gain_left, net_gain_right = this.volume_both * this.volume_right * this.gain_right;
  this.node_gain_left.gain.setValueAtTime(net_gain_left, this.audio_context.currentTime), this.node_gain_right.gain.setValueAtTime(net_gain_right, this.audio_context.currentTime);
};
function SpeakerMixerSource(audio_context, source_node, destination_left, destination_right) {
  this.audio_context = audio_context, this.connected_left = !0, this.connected_right = !0, this.gain_hidden = 1, this.volume_both = 1, this.volume_left = 1, this.volume_right = 1, this.node_splitter = audio_context.createChannelSplitter(2), this.node_gain_left = audio_context.createGain(), this.node_gain_right = audio_context.createGain(), source_node.connect(this.node_splitter), this.node_splitter.connect(this.node_gain_left, 0), this.node_gain_left.connect(destination_left), this.node_splitter.connect(this.node_gain_right, 1), this.node_gain_right.connect(destination_right);
}
SpeakerMixerSource.prototype.update = function() {
  var net_gain_left = this.connected_left * this.gain_hidden * this.volume_both * this.volume_left, net_gain_right = this.connected_right * this.gain_hidden * this.volume_both * this.volume_right;
  this.node_gain_left.gain.setValueAtTime(net_gain_left, this.audio_context.currentTime), this.node_gain_right.gain.setValueAtTime(net_gain_right, this.audio_context.currentTime);
};
SpeakerMixerSource.prototype.connect = function(channel) {
  var both = !channel || channel === MIXER_CHANNEL_BOTH;
  (both || channel === MIXER_CHANNEL_LEFT) && (this.connected_left = !0), (both || channel === MIXER_CHANNEL_RIGHT) && (this.connected_right = !0), this.update();
};
SpeakerMixerSource.prototype.disconnect = function(channel) {
  var both = !channel || channel === MIXER_CHANNEL_BOTH;
  (both || channel === MIXER_CHANNEL_LEFT) && (this.connected_left = !1), (both || channel === MIXER_CHANNEL_RIGHT) && (this.connected_right = !1), this.update();
};
SpeakerMixerSource.prototype.set_volume = function(value, channel) {
  switch (channel === void 0 && (channel = MIXER_CHANNEL_BOTH), channel) {
    case MIXER_CHANNEL_LEFT:
      this.volume_left = value;
      break;
    case MIXER_CHANNEL_RIGHT:
      this.volume_right = value;
      break;
    case MIXER_CHANNEL_BOTH:
      this.volume_both = value;
      break;
    default:
      "" + channel;
      return;
  }
  this.update();
};
SpeakerMixerSource.prototype.set_gain_hidden = function(value) {
  this.gain_hidden = value;
};
function PCSpeaker(bus, audio_context, mixer) {
  this.node_oscillator = audio_context.createOscillator(), this.node_oscillator.type = "square", this.node_oscillator.frequency.setValueAtTime(440, audio_context.currentTime), this.mixer_connection = mixer.add_source(this.node_oscillator, MIXER_SRC_PCSPEAKER), this.mixer_connection.disconnect(), bus.register("pcspeaker-enable", function() {
    mixer.connect_source(MIXER_SRC_PCSPEAKER);
  }, this), bus.register("pcspeaker-disable", function() {
    mixer.disconnect_source(MIXER_SRC_PCSPEAKER);
  }, this), bus.register("pcspeaker-update", function(data) {
    var counter_mode = data[0], counter_reload = data[1], frequency = 0, beep_enabled = counter_mode === 3;
    beep_enabled && (frequency = OSCILLATOR_FREQ * 1e3 / counter_reload, frequency = Math.min(frequency, this.node_oscillator.frequency.maxValue), frequency = Math.max(frequency, 0)), this.node_oscillator.frequency.setValueAtTime(frequency, audio_context.currentTime);
  }, this);
}
PCSpeaker.prototype.start = function() {
  this.node_oscillator.start();
};
function SpeakerWorkletDAC(bus, audio_context, mixer) {
  this.bus = bus, this.audio_context = audio_context, this.enabled = !1, this.sampling_rate = 48e3, this.sent_count = 0;
  function worklet() {
    function sinc(x) {
      return x === 0 ? 1 : (x *= Math.PI, Math.sin(x) / x);
    }
    var EMPTY_BUFFER = [
      new Float32Array(256),
      new Float32Array(256)
    ];
    function DACProcessor() {
      var self2 = Reflect.construct(AudioWorkletProcessor, [], DACProcessor);
      return self2.kernel_size = 3, self2.queue_data = new Array(1024), self2.queue_start = 0, self2.queue_end = 0, self2.queue_length = 0, self2.queue_size = self2.queue_data.length, self2.queued_samples = 0, self2.received_count = 0, self2.source_buffer_previous = EMPTY_BUFFER, self2.source_buffer_current = EMPTY_BUFFER, self2.source_samples_per_destination = 1, self2.source_block_start = 0, self2.source_time = 0, self2.source_offset = 0, self2.port.onmessage = (event) => {
        switch (event.data.type) {
          case "queue":
            self2.queue_push(event.data.value);
            break;
          case "sampling-rate":
            self2.source_samples_per_destination = event.data.value / sampleRate;
            break;
        }
      }, self2;
    }
    Reflect.setPrototypeOf(DACProcessor.prototype, AudioWorkletProcessor.prototype), Reflect.setPrototypeOf(DACProcessor, AudioWorkletProcessor), DACProcessor.prototype.process = DACProcessor.prototype.process = function(inputs, outputs, parameters) {
      for (var i = 0; i < outputs[0][0].length; i++) {
        for (var sum0 = 0, sum1 = 0, start = this.source_offset - this.kernel_size + 1, end = this.source_offset + this.kernel_size, j = start; j <= end; j++) {
          var convolute_index = this.source_block_start + j;
          sum0 += this.get_sample(convolute_index, 0) * this.kernel(this.source_time - j), sum1 += this.get_sample(convolute_index, 1) * this.kernel(this.source_time - j);
        }
        (isNaN(sum0) || isNaN(sum1)) && (sum0 = sum1 = 0, this.dbg_log("ERROR: NaN values! Ignoring for now.")), outputs[0][0][i] = sum0, outputs[0][1][i] = sum1, this.source_time += this.source_samples_per_destination, this.source_offset = Math.floor(this.source_time);
      }
      var samples_needed_per_block = this.source_offset;
      return samples_needed_per_block += this.kernel_size + 2, this.source_time -= this.source_offset, this.source_block_start += this.source_offset, this.source_offset = 0, this.ensure_enough_data(samples_needed_per_block), !0;
    }, DACProcessor.prototype.kernel = function(x) {
      return sinc(x) * sinc(x / this.kernel_size);
    }, DACProcessor.prototype.get_sample = function(index, channel) {
      return index < 0 ? (index += this.source_buffer_previous[0].length, this.source_buffer_previous[channel][index]) : this.source_buffer_current[channel][index];
    }, DACProcessor.prototype.ensure_enough_data = function(needed) {
      var current_length = this.source_buffer_current[0].length, remaining = current_length - this.source_block_start;
      remaining < needed && (this.prepare_next_buffer(), this.source_block_start -= current_length);
    }, DACProcessor.prototype.prepare_next_buffer = function() {
      this.queued_samples < 256 && this.queue_length && this.dbg_log("Not enough samples - should not happen during midway of playback"), this.source_buffer_previous = this.source_buffer_current, this.source_buffer_current = this.queue_shift();
      var sample_count = this.source_buffer_current[0].length;
      if (sample_count < 256) {
        for (var queue_pos = this.queue_start, buffer_count = 0; sample_count < 256 && buffer_count < this.queue_length; )
          sample_count += this.queue_data[queue_pos][0].length, queue_pos = queue_pos + 1 & this.queue_size - 1, buffer_count++;
        var new_big_buffer_size = Math.max(sample_count, 256), new_big_buffer = [
          new Float32Array(new_big_buffer_size),
          new Float32Array(new_big_buffer_size)
        ];
        new_big_buffer[0].set(this.source_buffer_current[0]), new_big_buffer[1].set(this.source_buffer_current[1]);
        for (var new_big_buffer_pos = this.source_buffer_current[0].length, i = 0; i < buffer_count; i++) {
          var small_buffer = this.queue_shift();
          new_big_buffer[0].set(small_buffer[0], new_big_buffer_pos), new_big_buffer[1].set(small_buffer[1], new_big_buffer_pos), new_big_buffer_pos += small_buffer[0].length;
        }
        this.source_buffer_current = new_big_buffer;
      }
      this.pump();
    }, DACProcessor.prototype.pump = function() {
      this.queued_samples / this.source_samples_per_destination < 1024 && this.port.postMessage(
        {
          type: "pump",
          value: this.received_count
        }
      );
    }, DACProcessor.prototype.queue_push = function(item) {
      this.received_count++, this.queue_length < this.queue_size && (this.queue_data[this.queue_end] = item, this.queue_end = this.queue_end + 1 & this.queue_size - 1, this.queue_length++, this.queued_samples += item[0].length, this.pump());
    }, DACProcessor.prototype.queue_shift = function() {
      if (!this.queue_length)
        return EMPTY_BUFFER;
      var item = this.queue_data[this.queue_start];
      return this.queue_data[this.queue_start] = null, this.queue_start = this.queue_start + 1 & this.queue_size - 1, this.queue_length--, this.queued_samples -= item[0].length, item;
    }, DACProcessor.prototype.dbg_log = function(message) {
    }, registerProcessor("dac-processor", DACProcessor);
  }
  var worklet_string = worklet.toString(), worklet_code_start = worklet_string.indexOf("{") + 1, worklet_code_end = worklet_string.lastIndexOf("}"), worklet_code = worklet_string.substring(worklet_code_start, worklet_code_end), worklet_blob = new Blob([worklet_code], { type: "application/javascript" }), worklet_url = URL.createObjectURL(worklet_blob);
  this.node_processor = null, this.node_output = this.audio_context.createGain(), this.audio_context.audioWorklet.addModule(worklet_url).then(() => {
    URL.revokeObjectURL(worklet_url), this.node_processor = new AudioWorkletNode(
      this.audio_context,
      "dac-processor",
      {
        numberOfInputs: 0,
        numberOfOutputs: 1,
        outputChannelCount: [2],
        parameterData: {},
        processorOptions: {}
      }
    ), this.node_processor.port.postMessage(
      {
        type: "sampling-rate",
        value: this.sampling_rate
      }
    ), this.node_processor.port.onmessage = (event) => {
      switch (event.data.type) {
        case "pump":
          this.pump(event.data.value);
          break;
        case "debug-log":
          "" + event.data.value;
          break;
      }
    }, this.node_processor.connect(this.node_output);
  }), this.mixer_connection = mixer.add_source(this.node_output, MIXER_SRC_DAC), this.mixer_connection.set_gain_hidden(3), bus.register("dac-send-data", function(data) {
    this.queue(data);
  }, this), bus.register("dac-enable", function(enabled) {
    this.enabled = !0;
  }, this), bus.register("dac-disable", function() {
    this.enabled = !1;
  }, this), bus.register("dac-tell-sampling-rate", function(rate) {
    rate > 0, this.sampling_rate = rate, this.node_processor && this.node_processor.port.postMessage(
      {
        type: "sampling-rate",
        value: rate
      }
    );
  }, this);
}
SpeakerWorkletDAC.prototype.queue = function(data) {
  this.node_processor && (this.node_processor.port.postMessage(
    {
      type: "queue",
      value: data
    },
    [data[0].buffer, data[1].buffer]
  ), this.sent_count++);
};
SpeakerWorkletDAC.prototype.pump = function(received_count) {
  this.enabled && received_count === this.sent_count && this.bus.send("dac-request-data");
};
function SpeakerBufferSourceDAC(bus, audio_context, mixer) {
  this.bus = bus, this.audio_context = audio_context, this.enabled = !1, this.sampling_rate = 22050, this.buffered_time = 0, this.rate_ratio = 1, this.node_lowpass = this.audio_context.createBiquadFilter(), this.node_lowpass.type = "lowpass", this.node_output = this.node_lowpass, this.mixer_connection = mixer.add_source(this.node_output, MIXER_SRC_DAC), this.mixer_connection.set_gain_hidden(3), bus.register("dac-send-data", function(data) {
    this.queue(data);
  }, this), bus.register("dac-enable", function(enabled) {
    this.enabled = !0, this.pump();
  }, this), bus.register("dac-disable", function() {
    this.enabled = !1;
  }, this), bus.register("dac-tell-sampling-rate", function(rate) {
    rate > 0, this.sampling_rate = rate, this.rate_ratio = Math.ceil(AUDIOBUFFER_MINIMUM_SAMPLING_RATE / rate), this.node_lowpass.frequency.setValueAtTime(rate / 2, this.audio_context.currentTime);
  }, this);
}
SpeakerBufferSourceDAC.prototype.queue = function(data) {
  var sample_count = data[0].length, block_duration = sample_count / this.sampling_rate, buffer;
  if (this.rate_ratio > 1) {
    var new_sample_count = sample_count * this.rate_ratio, new_sampling_rate = this.sampling_rate * this.rate_ratio;
    buffer = this.audio_context.createBuffer(2, new_sample_count, new_sampling_rate);
    for (var buffer_data0 = buffer.getChannelData(0), buffer_data1 = buffer.getChannelData(1), buffer_index = 0, i = 0; i < sample_count; i++)
      for (var j = 0; j < this.rate_ratio; j++, buffer_index++)
        buffer_data0[buffer_index] = data[0][i], buffer_data1[buffer_index] = data[1][i];
  } else
    buffer = this.audio_context.createBuffer(2, sample_count, this.sampling_rate), buffer.copyToChannel ? (buffer.copyToChannel(data[0], 0), buffer.copyToChannel(data[1], 1)) : (buffer.getChannelData(0).set(data[0]), buffer.getChannelData(1).set(data[1]));
  var source = this.audio_context.createBufferSource();
  source.buffer = buffer, source.connect(this.node_lowpass), source.addEventListener("ended", this.pump.bind(this));
  var current_time = this.audio_context.currentTime;
  if (this.buffered_time < current_time) {
    this.buffered_time = current_time;
    for (var target_silence_duration = DAC_QUEUE_RESERVE - block_duration, current_silence_duration = 0; current_silence_duration <= target_silence_duration; )
      current_silence_duration += block_duration, this.buffered_time += block_duration, setTimeout(() => this.pump(), current_silence_duration * 1e3);
  }
  source.start(this.buffered_time), this.buffered_time += block_duration, setTimeout(() => this.pump(), 0);
};
SpeakerBufferSourceDAC.prototype.pump = function() {
  this.enabled && (this.buffered_time - this.audio_context.currentTime > DAC_QUEUE_RESERVE || this.bus.send("dac-request-data"));
};
function SpeakerDACDebugger(audio_context, source_node) {
  this.audio_context = audio_context, this.node_source = source_node, this.node_processor = null, this.node_gain = this.audio_context.createGain(), this.node_gain.gain.setValueAtTime(0, this.audio_context.currentTime), this.node_gain.connect(this.audio_context.destination), this.is_active = !1, this.queued_history = [], this.output_history = [], this.queued = [[], []], this.output = [[], []];
}
SpeakerDACDebugger.prototype.start = function(duration_ms) {
  this.is_active = !0, this.queued = [[], []], this.output = [[], []], this.queued_history.push(this.queued), this.output_history.push(this.output), this.node_processor = this.audio_context.createScriptProcessor(1024, 2, 2), this.node_processor.onaudioprocess = (event) => {
    this.output[0].push(event.inputBuffer.getChannelData(0).slice()), this.output[1].push(event.inputBuffer.getChannelData(1).slice());
  }, this.node_source.connect(this.node_processor), this.node_processor.connect(this.node_gain), setTimeout(() => {
    this.stop();
  }, duration_ms);
};
SpeakerDACDebugger.prototype.stop = function() {
  this.is_active = !1, this.node_source.disconnect(this.node_processor), this.node_processor.disconnect(), this.node_processor = null;
};
SpeakerDACDebugger.prototype.push_queued_data = function(data) {
  this.is_active && (this.queued[0].push(data[0].slice()), this.queued[1].push(data[1].slice()));
};
SpeakerDACDebugger.prototype.download_txt = function(history_id, channel) {
  var txt = this.output_history[history_id][channel].map((v) => v.join(" ")).join(" ");
  dump_file(txt, "dacdata.txt");
};
SpeakerDACDebugger.prototype.download_csv = function(history_id) {
  for (var buffers = this.output_history[history_id], csv_rows = [], buffer_id = 0; buffer_id < buffers[0].length; buffer_id++)
    for (var i = 0; i < buffers[0][buffer_id].length; i++)
      csv_rows.push(`${buffers[0][buffer_id][i]},${buffers[1][buffer_id][i]}`);
  dump_file(csv_rows.join(`
`), "dacdata.csv");
};

// src/browser/network.js
function NetworkAdapter(url, bus, id) {
  this.bus = bus, this.socket = void 0, this.id = id || 0, this.send_queue = [], this.url = url, this.reconnect_interval = 1e4, this.last_connect_attempt = Date.now() - this.reconnect_interval, this.send_queue_limit = 64, this.destroyed = !1, this.bus.register("net" + this.id + "-send", function(data) {
    this.send(data);
  }, this);
}
NetworkAdapter.prototype.handle_message = function(e) {
  this.bus && this.bus.send("net" + this.id + "-receive", new Uint8Array(e.data));
};
NetworkAdapter.prototype.handle_close = function(e) {
  this.destroyed || (this.connect(), setTimeout(this.connect.bind(this), this.reconnect_interval));
};
NetworkAdapter.prototype.handle_open = function(e) {
  for (var i = 0; i < this.send_queue.length; i++)
    this.send(this.send_queue[i]);
  this.send_queue = [];
};
NetworkAdapter.prototype.handle_error = function(e) {
};
NetworkAdapter.prototype.destroy = function() {
  this.destroyed = !0, this.socket && this.socket.close();
};
NetworkAdapter.prototype.connect = function() {
  if (!(typeof WebSocket > "u")) {
    if (this.socket) {
      var state = this.socket.readyState;
      if (state === 0 || state === 1)
        return;
    }
    var now = Date.now();
    if (!(this.last_connect_attempt + this.reconnect_interval > now)) {
      this.last_connect_attempt = Date.now();
      try {
        this.socket = new WebSocket(this.url);
      } catch (e) {
        console.error(e);
        return;
      }
      this.socket.binaryType = "arraybuffer", this.socket.onopen = this.handle_open.bind(this), this.socket.onmessage = this.handle_message.bind(this), this.socket.onclose = this.handle_close.bind(this), this.socket.onerror = this.handle_error.bind(this);
    }
  }
};
NetworkAdapter.prototype.send = function(data) {
  !this.socket || this.socket.readyState !== 1 ? (this.send_queue.push(data), this.send_queue.length > 2 * this.send_queue_limit && (this.send_queue = this.send_queue.slice(-this.send_queue_limit)), this.connect()) : this.socket.send(data);
};
NetworkAdapter.prototype.change_proxy = function(url) {
  this.url = url, this.socket && (this.socket.onclose = function() {
  }, this.socket.onerror = function() {
  }, this.socket.close(), this.socket = void 0);
};

// src/browser/fake_network.js
var fake_network_exports = {};
__export(fake_network_exports, {
  TCPConnection: () => TCPConnection,
  TCP_STATE_CLOSED: () => TCP_STATE_CLOSED,
  TCP_STATE_CLOSE_WAIT: () => TCP_STATE_CLOSE_WAIT,
  TCP_STATE_CLOSING: () => TCP_STATE_CLOSING,
  TCP_STATE_ESTABLISHED: () => TCP_STATE_ESTABLISHED,
  TCP_STATE_FIN_WAIT_1: () => TCP_STATE_FIN_WAIT_1,
  TCP_STATE_FIN_WAIT_2: () => TCP_STATE_FIN_WAIT_2,
  TCP_STATE_LAST_ACK: () => TCP_STATE_LAST_ACK,
  TCP_STATE_SYN_PROBE: () => TCP_STATE_SYN_PROBE,
  TCP_STATE_SYN_RECEIVED: () => TCP_STATE_SYN_RECEIVED,
  TCP_STATE_SYN_SENT: () => TCP_STATE_SYN_SENT,
  create_eth_encoder_buf: () => create_eth_encoder_buf,
  fake_tcp_connect: () => fake_tcp_connect,
  fake_tcp_probe: () => fake_tcp_probe,
  handle_fake_networking: () => handle_fake_networking
});
var ETHERTYPE_IPV4 = 2048, ETHERTYPE_ARP = 2054, ETHERTYPE_IPV6 = 34525, IPV4_PROTO_ICMP = 1, IPV4_PROTO_TCP = 6, IPV4_PROTO_UDP = 17, UNIX_EPOCH = (/* @__PURE__ */ new Date("1970-01-01T00:00:00Z")).getTime(), NTP_EPOCH = (/* @__PURE__ */ new Date("1900-01-01T00:00:00Z")).getTime(), NTP_EPOC_DIFF = UNIX_EPOCH - NTP_EPOCH, TWO_TO_32 = Math.pow(2, 32), DHCP_MAGIC_COOKIE = 1669485411, V86_ASCII = [118, 56, 54], TCP_STATE_CLOSED = "closed", TCP_STATE_SYN_RECEIVED = "syn-received", TCP_STATE_SYN_SENT = "syn-sent", TCP_STATE_SYN_PROBE = "syn-probe", TCP_STATE_ESTABLISHED = "established", TCP_STATE_FIN_WAIT_1 = "fin-wait-1", TCP_STATE_CLOSE_WAIT = "close-wait", TCP_STATE_FIN_WAIT_2 = "fin-wait-2", TCP_STATE_LAST_ACK = "last-ack", TCP_STATE_CLOSING = "closing", TCP_DYNAMIC_PORT_START = 49152, TCP_DYNAMIC_PORT_END = 65535, TCP_DYNAMIC_PORT_RANGE = TCP_DYNAMIC_PORT_END - TCP_DYNAMIC_PORT_START, ETH_HEADER_SIZE = 14, ETH_PAYLOAD_OFFSET = ETH_HEADER_SIZE, MTU_DEFAULT2 = 1500, ETH_TRAILER_SIZE = 4, IPV4_HEADER_SIZE = 20, IPV4_PAYLOAD_OFFSET = ETH_PAYLOAD_OFFSET + IPV4_HEADER_SIZE, UDP_HEADER_SIZE = 8, UDP_PAYLOAD_OFFSET = IPV4_PAYLOAD_OFFSET + UDP_HEADER_SIZE, TCP_HEADER_SIZE = 20, TCP_PAYLOAD_OFFSET = IPV4_PAYLOAD_OFFSET + TCP_HEADER_SIZE, ICMP_HEADER_SIZE = 4, DEFAULT_DOH_SERVER = "cloudflare-dns.com";
function a2ethaddr(bytes) {
  return [0, 1, 2, 3, 4, 5].map((i) => bytes[i].toString(16)).map((x) => x.length === 1 ? "0" + x : x).join(":");
}
function iptolong(parts) {
  return parts[0] << 24 | parts[1] << 16 | parts[2] << 8 | parts[3];
}
var GrowableRingbuffer = class {
  /**
   * @param {number} initial_capacity
   * @param {number} maximum_capacity
   */
  constructor(initial_capacity, maximum_capacity) {
    initial_capacity = Math.min(initial_capacity, 16), this.maximum_capacity = maximum_capacity ? Math.max(maximum_capacity, initial_capacity) : 0, this.tail = 0, this.head = 0, this.length = 0, this.buffer = new Uint8Array(initial_capacity);
  }
  /**
   * @param {Uint8Array} src_array
   */
  write(src_array) {
    let src_length = src_array.length, total_length = this.length + src_length, capacity = this.buffer.length;
    if (capacity < total_length) {
      for (capacity > 0; capacity < total_length; )
        capacity *= 2;
      if (this.maximum_capacity && capacity > this.maximum_capacity)
        throw new Error("stream capacity overflow in GrowableRingbuffer.write(), package dropped");
      let new_buffer = new Uint8Array(capacity);
      this.peek(new_buffer), this.tail = 0, this.head = this.length, this.buffer = new_buffer;
    }
    let buffer = this.buffer, new_head = this.head + src_length;
    if (new_head > capacity) {
      let i_split = capacity - this.head;
      buffer.set(src_array.subarray(0, i_split), this.head), buffer.set(src_array.subarray(i_split));
    } else
      buffer.set(src_array, this.head);
    this.head = new_head % capacity, this.length += src_length;
  }
  /**
   * @param {Uint8Array} dst_array
   */
  peek(dst_array) {
    let length = Math.min(this.length, dst_array.length);
    if (length) {
      let buffer = this.buffer, capacity = buffer.length, new_tail = this.tail + length;
      if (new_tail > capacity) {
        let buf_len_left = new_tail % capacity, buf_len_right = capacity - this.tail;
        dst_array.set(buffer.subarray(this.tail)), dst_array.set(buffer.subarray(0, buf_len_left), buf_len_right);
      } else
        dst_array.set(buffer.subarray(this.tail, new_tail));
    }
    return length;
  }
  /**
   * @param {number} length
   */
  remove(length) {
    return length > this.length && (length = this.length), length && (this.tail = (this.tail + length) % this.buffer.length, this.length -= length), length;
  }
};
function create_eth_encoder_buf(mtu = MTU_DEFAULT2) {
  let ETH_FRAME_SIZE = ETH_HEADER_SIZE + mtu + ETH_TRAILER_SIZE, IPV4_PAYLOAD_SIZE = mtu - IPV4_HEADER_SIZE, UDP_PAYLOAD_SIZE = IPV4_PAYLOAD_SIZE - UDP_HEADER_SIZE, eth_frame = new Uint8Array(ETH_FRAME_SIZE), buffer = eth_frame.buffer, offset = eth_frame.byteOffset;
  return {
    eth_frame,
    eth_frame_view: new DataView(buffer),
    eth_payload_view: new DataView(buffer, offset + ETH_PAYLOAD_OFFSET, mtu),
    ipv4_payload_view: new DataView(buffer, offset + IPV4_PAYLOAD_OFFSET, IPV4_PAYLOAD_SIZE),
    udp_payload_view: new DataView(buffer, offset + UDP_PAYLOAD_OFFSET, UDP_PAYLOAD_SIZE),
    text_encoder: new TextEncoder()
  };
}
function view_set_array(offset, data, view2, out) {
  return out.eth_frame.set(data, view2.byteOffset + offset), data.length;
}
function view_set_zeros(offset, length, view2, out) {
  out.eth_frame.fill(0, view2.byteOffset + offset, view2.byteOffset + offset + length);
}
function view_set_string(offset, str, view2, out) {
  return out.text_encoder.encodeInto(str, out.eth_frame.subarray(view2.byteOffset + offset)).written;
}
function calc_inet_checksum(length, checksum, view2, out) {
  let uint16_end = view2.byteOffset + (length & -2), eth_frame = out.eth_frame;
  for (let i = view2.byteOffset; i < uint16_end; i += 2)
    checksum += eth_frame[i] << 8 | eth_frame[i + 1];
  for (length & 1 && (checksum += eth_frame[uint16_end] << 8); checksum >>> 16; )
    checksum = (checksum & 65535) + (checksum >>> 16);
  return ~checksum & 65535;
}
function make_packet(out, spec) {
  return spec.eth, out.eth_frame.fill(0), out.eth_frame.subarray(0, write_eth(spec, out));
}
function handle_fake_tcp(packet, adapter) {
  let tuple = `${packet.ipv4.src.join(".")}:${packet.tcp.sport}:${packet.ipv4.dest.join(".")}:${packet.tcp.dport}`;
  if (packet.tcp.syn && !packet.tcp.ack) {
    adapter.tcp_conn[tuple] && (16777216, delete adapter.tcp_conn[tuple]);
    let conn = new TCPConnection(adapter);
    if (conn.state = TCP_STATE_SYN_RECEIVED, conn.tuple = tuple, conn.last = packet, conn.hsrc = new Uint8Array(packet.eth.dest), conn.psrc = new Uint8Array(packet.ipv4.dest), conn.sport = packet.tcp.dport, conn.hdest = new Uint8Array(packet.eth.src), conn.dport = packet.tcp.sport, conn.pdest = new Uint8Array(packet.ipv4.src), adapter.bus.pair.send("tcp-connection", conn), adapter.on_tcp_connection && adapter.on_tcp_connection(conn, packet), adapter.tcp_conn[tuple]) return;
  }
  if (!adapter.tcp_conn[tuple]) {
    `${tuple}`, 16777216;
    let bop = packet.tcp.ackn;
    (packet.tcp.fin || packet.tcp.syn) && (bop += 1);
    let reply = {};
    return reply.eth = { ethertype: ETHERTYPE_IPV4, src: adapter.router_mac, dest: packet.eth.src }, reply.ipv4 = {
      proto: IPV4_PROTO_TCP,
      src: packet.ipv4.dest,
      dest: packet.ipv4.src
    }, reply.tcp = {
      sport: packet.tcp.dport,
      dport: packet.tcp.sport,
      seq: bop,
      ackn: packet.tcp.seq + (packet.tcp.syn ? 1 : 0),
      winsize: packet.tcp.winsize,
      rst: !0,
      ack: packet.tcp.syn
    }, adapter.receive(make_packet(adapter.eth_encoder_buf, reply)), !0;
  }
  adapter.tcp_conn[tuple].process(packet);
}
function handle_fake_dns_static(packet, adapter) {
  let reply = {};
  reply.eth = { ethertype: ETHERTYPE_IPV4, src: adapter.router_mac, dest: packet.eth.src }, reply.ipv4 = {
    proto: IPV4_PROTO_UDP,
    src: adapter.router_ip,
    dest: packet.ipv4.src
  }, reply.udp = { sport: 53, dport: packet.udp.sport };
  let answers = [], flags = 32768;
  flags |= 384;
  for (let i = 0; i < packet.dns.questions.length; ++i) {
    let q = packet.dns.questions[i];
    switch (q.type) {
      case 1:
        answers.push({
          name: q.name,
          type: q.type,
          class: q.class,
          ttl: 600,
          data: [192, 168, 87, 1]
        });
        break;
      default:
    }
  }
  return reply.dns = {
    id: packet.dns.id,
    flags,
    questions: packet.dns.questions,
    answers
  }, adapter.receive(make_packet(adapter.eth_encoder_buf, reply)), !0;
}
function handle_fake_dns_doh(packet, adapter) {
  let fetch_url = `https://${adapter.doh_server || DEFAULT_DOH_SERVER}/dns-query`, fetch_opts = {
    method: "POST",
    headers: [["content-type", "application/dns-message"]],
    body: packet.udp.data
  };
  return fetch(fetch_url, fetch_opts).then(async (resp) => {
    let reply = {
      eth: {
        ethertype: ETHERTYPE_IPV4,
        src: adapter.router_mac,
        dest: packet.eth.src
      },
      ipv4: {
        proto: IPV4_PROTO_UDP,
        src: adapter.router_ip,
        dest: packet.ipv4.src
      },
      udp: {
        sport: 53,
        dport: packet.udp.sport,
        data: new Uint8Array(await resp.arrayBuffer())
      }
    };
    adapter.receive(make_packet(adapter.eth_encoder_buf, reply));
  }), !0;
}
function handle_fake_dns(packet, adapter) {
  return adapter.dns_method === "static" ? handle_fake_dns_static(packet, adapter) : handle_fake_dns_doh(packet, adapter);
}
function handle_fake_ntp(packet, adapter) {
  let now_n = Date.now() + NTP_EPOC_DIFF, now_n_f = TWO_TO_32 * (now_n % 1e3 / 1e3), reply = {};
  reply.eth = { ethertype: ETHERTYPE_IPV4, src: adapter.router_mac, dest: packet.eth.src }, reply.ipv4 = {
    proto: IPV4_PROTO_UDP,
    src: packet.ipv4.dest,
    dest: packet.ipv4.src
  }, reply.udp = { sport: 123, dport: packet.udp.sport };
  let flags = 36;
  return reply.ntp = Object.assign({}, packet.ntp), reply.ntp.flags = flags, reply.ntp.poll = 10, reply.ntp.ori_ts_i = packet.ntp.trans_ts_i, reply.ntp.ori_ts_f = packet.ntp.trans_ts_f, reply.ntp.rec_ts_i = now_n / 1e3, reply.ntp.rec_ts_f = now_n_f, reply.ntp.trans_ts_i = now_n / 1e3, reply.ntp.trans_ts_f = now_n_f, reply.ntp.stratum = 2, adapter.receive(make_packet(adapter.eth_encoder_buf, reply)), !0;
}
function handle_fake_dhcp(packet, adapter) {
  let reply = {};
  reply.eth = { ethertype: ETHERTYPE_IPV4, src: adapter.router_mac, dest: packet.eth.src }, reply.ipv4 = {
    proto: IPV4_PROTO_UDP,
    src: adapter.router_ip,
    dest: adapter.vm_ip
  }, reply.udp = { sport: 67, dport: 68 }, reply.dhcp = {
    htype: 1,
    hlen: 6,
    hops: 0,
    xid: packet.dhcp.xid,
    secs: 0,
    flags: 0,
    ciaddr: 0,
    yiaddr: iptolong(adapter.vm_ip),
    siaddr: iptolong(adapter.router_ip),
    giaddr: iptolong(adapter.router_ip),
    chaddr: packet.dhcp.chaddr
  };
  let options = [], fix = packet.dhcp.options.find(function(x) {
    return x[0] === 53;
  });
  fix && fix[2] === 3 && (packet.dhcp.op = 3), packet.dhcp.op === 1 && (reply.dhcp.op = 2, options.push(new Uint8Array([53, 1, 2]))), packet.dhcp.op === 3 && (reply.dhcp.op = 2, options.push(new Uint8Array([53, 1, 5])), options.push(new Uint8Array([51, 4, 8, 0, 0, 0])));
  let router_ip = [adapter.router_ip[0], adapter.router_ip[1], adapter.router_ip[2], adapter.router_ip[3]];
  options.push(new Uint8Array([1, 4, 255, 255, 255, 0])), adapter.masquerade && (options.push(new Uint8Array([3, 4].concat(router_ip))), options.push(new Uint8Array([6, 4].concat(router_ip)))), options.push(new Uint8Array([54, 4].concat(router_ip))), options.push(new Uint8Array([60, 3].concat(V86_ASCII))), options.push(new Uint8Array([255, 0])), reply.dhcp.options = options, adapter.receive(make_packet(adapter.eth_encoder_buf, reply));
}
function handle_fake_networking(data, adapter) {
  let packet = {};
  parse_eth(data, packet), packet.ipv4 ? packet.tcp ? handle_fake_tcp(packet, adapter) : packet.udp ? packet.dns ? handle_fake_dns(packet, adapter) : packet.dhcp ? handle_fake_dhcp(packet, adapter) : packet.ntp ? handle_fake_ntp(packet, adapter) : packet.udp.dport === 8 && handle_udp_echo(packet, adapter) : packet.icmp && packet.icmp.type === 8 && handle_fake_ping(packet, adapter) : packet.arp && packet.arp.oper === 1 && packet.arp.ptype === ETHERTYPE_IPV4 && arp_whohas(packet, adapter);
}
function parse_eth(data, o) {
  let ethertype = new DataView(data.buffer, data.byteOffset, data.byteLength).getUint16(12), eth = {
    ethertype,
    dest: data.subarray(0, 6),
    dest_s: a2ethaddr(data.subarray(0, 6)),
    src: data.subarray(6, 12),
    src_s: a2ethaddr(data.subarray(6, 12))
  };
  o.eth = eth;
  let payload = data.subarray(ETH_HEADER_SIZE, data.length);
  ethertype === ETHERTYPE_IPV4 ? parse_ipv4(payload, o) : ethertype === ETHERTYPE_ARP ? parse_arp(payload, o) : ethertype === ETHERTYPE_IPV6 ? void 0 : ("" + h(ethertype), 16777216, void 0);
}
function write_eth(spec, out) {
  let view2 = out.eth_frame_view;
  view_set_array(0, spec.eth.dest, view2, out), view_set_array(6, spec.eth.src, view2, out), view2.setUint16(12, spec.eth.ethertype);
  let len = ETH_HEADER_SIZE;
  return spec.arp ? len += write_arp(spec, out) : spec.ipv4 && (len += write_ipv4(spec, out)), len;
}
function parse_arp(data, o) {
  let view2 = new DataView(data.buffer, data.byteOffset, data.byteLength), hlen = data[4], plen = data[5], arp = {
    htype: view2.getUint16(0),
    ptype: view2.getUint16(2),
    oper: view2.getUint16(6),
    sha: data.subarray(8, 14),
    spa: data.subarray(14, 18),
    tha: data.subarray(18, 24),
    tpa: data.subarray(24, 28)
  };
  o.arp = arp;
}
function write_arp(spec, out) {
  let view2 = out.eth_payload_view;
  return view2.setUint16(0, spec.arp.htype), view2.setUint16(2, spec.arp.ptype), view2.setUint8(4, spec.arp.sha.length), view2.setUint8(5, spec.arp.spa.length), view2.setUint16(6, spec.arp.oper), view_set_array(8, spec.arp.sha, view2, out), view_set_array(14, spec.arp.spa, view2, out), view_set_array(18, spec.arp.tha, view2, out), view_set_array(24, spec.arp.tpa, view2, out), 28;
}
function parse_ipv4(data, o) {
  let view2 = new DataView(data.buffer, data.byteOffset, data.byteLength), version = data[0] >> 4 & 15, ihl = data[0] & 15, tos = view2.getUint8(1), len = view2.getUint16(2), ttl = view2.getUint8(8), proto = view2.getUint8(9), ip_checksum = view2.getUint16(10), ipv4 = {
    version,
    ihl,
    tos,
    len,
    ttl,
    proto,
    ip_checksum,
    src: data.subarray(12, 16),
    dest: data.subarray(16, 20)
  };
  Math.max(len, 46) !== data.length && (`${len}${data.length}`, 16777216, void 0), o.ipv4 = ipv4;
  let ipdata = data.subarray(ihl * 4, len);
  proto === IPV4_PROTO_ICMP ? parse_icmp(ipdata, o) : proto === IPV4_PROTO_TCP ? parse_tcp(ipdata, o) : proto === IPV4_PROTO_UDP && parse_udp(ipdata, o);
}
function write_ipv4(spec, out) {
  let view2 = out.eth_payload_view, ihl = IPV4_HEADER_SIZE >> 2, version = 4, len = IPV4_HEADER_SIZE;
  return spec.icmp ? len += write_icmp(spec, out) : spec.udp ? len += write_udp(spec, out) : spec.tcp && (len += write_tcp(spec, out)), view2.setUint8(0, version << 4 | ihl & 15), view2.setUint8(1, spec.ipv4.tos || 0), view2.setUint16(2, len), view2.setUint16(4, spec.ipv4.id || 0), view2.setUint8(6, 64), view2.setUint8(8, spec.ipv4.ttl || 32), view2.setUint8(9, spec.ipv4.proto), view2.setUint16(10, 0), view_set_array(12, spec.ipv4.src, view2, out), view_set_array(16, spec.ipv4.dest, view2, out), view2.setUint16(10, calc_inet_checksum(IPV4_HEADER_SIZE, 0, view2, out)), len;
}
function parse_icmp(data, o) {
  let view2 = new DataView(data.buffer, data.byteOffset, data.byteLength), icmp = {
    type: view2.getUint8(0),
    code: view2.getUint8(1),
    checksum: view2.getUint16(2),
    data: data.subarray(4)
  };
  o.icmp = icmp;
}
function write_icmp(spec, out) {
  let view2 = out.ipv4_payload_view;
  view2.setUint8(0, spec.icmp.type), view2.setUint8(1, spec.icmp.code), view2.setUint16(2, 0);
  let data_length = view_set_array(ICMP_HEADER_SIZE, spec.icmp.data, view2, out), total_length = ICMP_HEADER_SIZE + data_length;
  return view2.setUint16(2, calc_inet_checksum(total_length, 0, view2, out)), total_length;
}
function parse_udp(data, o) {
  let view2 = new DataView(data.buffer, data.byteOffset, data.byteLength), udp = {
    sport: view2.getUint16(0),
    dport: view2.getUint16(2),
    len: view2.getUint16(4),
    checksum: view2.getUint16(6),
    data: data.subarray(8),
    data_s: new TextDecoder().decode(data.subarray(8))
  };
  udp.dport === 67 || udp.sport === 67 ? parse_dhcp(data.subarray(8), o) : udp.dport === 53 || udp.sport === 53 ? parse_dns(data.subarray(8), o) : udp.dport === 123 && parse_ntp(data.subarray(8), o), o.udp = udp;
}
function write_udp(spec, out) {
  let view2 = out.ipv4_payload_view, total_length = UDP_HEADER_SIZE;
  spec.dhcp ? total_length += write_dhcp(spec, out) : spec.dns ? total_length += write_dns(spec, out) : spec.ntp ? total_length += write_ntp(spec, out) : total_length += view_set_array(0, spec.udp.data, out.udp_payload_view, out), view2.setUint16(0, spec.udp.sport), view2.setUint16(2, spec.udp.dport), view2.setUint16(4, total_length), view2.setUint16(6, 0);
  let pseudo_header = (spec.ipv4.src[0] << 8 | spec.ipv4.src[1]) + (spec.ipv4.src[2] << 8 | spec.ipv4.src[3]) + (spec.ipv4.dest[0] << 8 | spec.ipv4.dest[1]) + (spec.ipv4.dest[2] << 8 | spec.ipv4.dest[3]) + IPV4_PROTO_UDP + total_length;
  return view2.setUint16(6, calc_inet_checksum(total_length, pseudo_header, view2, out)), total_length;
}
function parse_dns(data, o) {
  let view2 = new DataView(data.buffer, data.byteOffset, data.byteLength), dns = {
    id: view2.getUint16(0),
    flags: view2.getUint16(2),
    questions: [],
    answers: []
  }, qdcount = view2.getUint16(4), ancount = view2.getUint16(6), nscount = view2.getUint16(8), arcount = view2.getUint16(10), offset = 12;
  function read_dstr() {
    let o2 = [], len;
    do
      len = view2.getUint8(offset), o2.push(new TextDecoder().decode(data.subarray(offset + 1, offset + 1 + len))), offset += len + 1;
    while (len > 0);
    return o2;
  }
  for (let i = 0; i < qdcount; i++)
    dns.questions.push({
      name: read_dstr(),
      type: view2.getInt16(offset),
      class: view2.getInt16(offset + 2)
    }), offset += 4;
  for (let i = 0; i < ancount; i++) {
    let ans = {
      name: read_dstr(),
      type: view2.getInt16(offset),
      class: view2.getUint16(offset + 2),
      ttl: view2.getUint32(offset + 4)
    };
    offset += 8;
    let rdlen = view2.getUint16(offset);
    offset += 2, ans.data = data.subarray(offset, offset + rdlen), offset += rdlen, dns.answers.push(ans);
  }
  o.dns = dns;
}
function write_dns(spec, out) {
  let view2 = out.udp_payload_view;
  view2.setUint16(0, spec.dns.id), view2.setUint16(2, spec.dns.flags), view2.setUint16(4, spec.dns.questions.length), view2.setUint16(6, spec.dns.answers.length);
  let offset = 12;
  for (let i = 0; i < spec.dns.questions.length; ++i) {
    let q = spec.dns.questions[i];
    for (let s of q.name) {
      let n_written = view_set_string(offset + 1, s, view2, out);
      view2.setUint8(offset, n_written), offset += 1 + n_written;
    }
    view2.setUint16(offset, q.type), offset += 2, view2.setUint16(offset, q.class), offset += 2;
  }
  function write_reply(a) {
    for (let s of a.name) {
      let n_written = view_set_string(offset + 1, s, view2, out);
      view2.setUint8(offset, n_written), offset += 1 + n_written;
    }
    view2.setUint16(offset, a.type), offset += 2, view2.setUint16(offset, a.class), offset += 2, view2.setUint32(offset, a.ttl), offset += 4, view2.setUint16(offset, a.data.length), offset += 2, offset += view_set_array(offset, a.data, view2, out);
  }
  for (let i = 0; i < spec.dns.answers.length; ++i) {
    let a = spec.dns.answers[i];
    write_reply(a);
  }
  return offset;
}
function parse_dhcp(data, o) {
  let view2 = new DataView(data.buffer, data.byteOffset, data.byteLength), bootpo = data.subarray(44, 236), dhcp = {
    op: view2.getUint8(0),
    htype: view2.getUint8(1),
    hlen: view2.getUint8(2),
    hops: view2.getUint8(3),
    xid: view2.getUint32(4),
    secs: view2.getUint16(8),
    flags: view2.getUint16(10),
    ciaddr: view2.getUint32(12),
    yiaddr: view2.getUint32(16),
    siaddr: view2.getUint32(20),
    giaddr: view2.getUint32(24),
    chaddr: data.subarray(28, 44),
    magic: view2.getUint32(236),
    options: []
  }, options = data.subarray(240);
  for (let i = 0; i < options.length; ++i) {
    let start = i;
    if (options[i] === 0) continue;
    ++i;
    let len = options[i];
    i += len, dhcp.options.push(options.subarray(start, start + len + 2));
  }
  o.dhcp = dhcp, o.dhcp_options = dhcp.options;
}
function write_dhcp(spec, out) {
  let view2 = out.udp_payload_view;
  view2.setUint8(0, spec.dhcp.op), view2.setUint8(1, spec.dhcp.htype), view2.setUint8(2, spec.dhcp.hlen), view2.setUint8(3, spec.dhcp.hops), view2.setUint32(4, spec.dhcp.xid), view2.setUint16(8, spec.dhcp.secs), view2.setUint16(10, spec.dhcp.flags), view2.setUint32(12, spec.dhcp.ciaddr), view2.setUint32(16, spec.dhcp.yiaddr), view2.setUint32(20, spec.dhcp.siaddr), view2.setUint32(24, spec.dhcp.giaddr), view_set_array(28, spec.dhcp.chaddr, view2, out), view2.setUint32(236, DHCP_MAGIC_COOKIE);
  let offset = 240;
  for (let o of spec.dhcp.options)
    offset += view_set_array(offset, o, view2, out);
  return offset;
}
function parse_ntp(data, o) {
  let view2 = new DataView(data.buffer, data.byteOffset, data.byteLength);
  o.ntp = {
    flags: view2.getUint8(0),
    stratum: view2.getUint8(1),
    poll: view2.getUint8(2),
    precision: view2.getUint8(3),
    root_delay: view2.getUint32(4),
    root_disp: view2.getUint32(8),
    ref_id: view2.getUint32(12),
    ref_ts_i: view2.getUint32(16),
    ref_ts_f: view2.getUint32(20),
    ori_ts_i: view2.getUint32(24),
    ori_ts_f: view2.getUint32(28),
    rec_ts_i: view2.getUint32(32),
    rec_ts_f: view2.getUint32(36),
    trans_ts_i: view2.getUint32(40),
    trans_ts_f: view2.getUint32(44)
  };
}
function write_ntp(spec, out) {
  let view2 = out.udp_payload_view;
  return view2.setUint8(0, spec.ntp.flags), view2.setUint8(1, spec.ntp.stratum), view2.setUint8(2, spec.ntp.poll), view2.setUint8(3, spec.ntp.precision), view2.setUint32(4, spec.ntp.root_delay), view2.setUint32(8, spec.ntp.root_disp), view2.setUint32(12, spec.ntp.ref_id), view2.setUint32(16, spec.ntp.ref_ts_i), view2.setUint32(20, spec.ntp.ref_ts_f), view2.setUint32(24, spec.ntp.ori_ts_i), view2.setUint32(28, spec.ntp.ori_ts_f), view2.setUint32(32, spec.ntp.rec_ts_i), view2.setUint32(36, spec.ntp.rec_ts_f), view2.setUint32(40, spec.ntp.trans_ts_i), view2.setUint32(44, spec.ntp.trans_ts_f), 48;
}
function parse_tcp(data, o) {
  let view2 = new DataView(data.buffer, data.byteOffset, data.byteLength), tcp = {
    sport: view2.getUint16(0),
    dport: view2.getUint16(2),
    seq: view2.getUint32(4),
    ackn: view2.getUint32(8),
    doff: view2.getUint8(12) >> 4,
    winsize: view2.getUint16(14),
    checksum: view2.getUint16(16),
    urgent: view2.getUint16(18)
  }, flags = view2.getUint8(13);
  tcp.fin = !!(flags & 1), tcp.syn = !!(flags & 2), tcp.rst = !!(flags & 4), tcp.psh = !!(flags & 8), tcp.ack = !!(flags & 16), tcp.urg = !!(flags & 32), tcp.ece = !!(flags & 64), tcp.cwr = !!(flags & 128), o.tcp = tcp;
  let offset = tcp.doff * 4;
  o.tcp_data = data.subarray(offset);
}
function write_tcp(spec, out) {
  let view2 = out.ipv4_payload_view, flags = 0, tcp = spec.tcp;
  tcp.fin && (flags |= 1), tcp.syn && (flags |= 2), tcp.rst && (flags |= 4), tcp.psh && (flags |= 8), tcp.ack && (flags |= 16), tcp.urg && (flags |= 32), tcp.ece && (flags |= 64), tcp.cwr && (flags |= 128);
  let doff = TCP_HEADER_SIZE;
  tcp.options && tcp.options.mss && (view2.setUint8(doff, 2), view2.setUint8(doff + 1, 4), view2.setUint16(doff + 2, tcp.options.mss), doff += 4);
  let total_length = Math.ceil(doff / 4) * 4;
  tcp.options && total_length - doff > 0 && view_set_zeros(doff, total_length - doff, view2, out), view2.setUint16(0, tcp.sport), view2.setUint16(2, tcp.dport), view2.setUint32(4, tcp.seq), view2.setUint32(8, tcp.ackn), view2.setUint8(12, total_length >> 2 << 4), view2.setUint8(13, flags), view2.setUint16(14, tcp.winsize), view2.setUint16(16, 0), view2.setUint16(18, tcp.urgent || 0), spec.tcp_data && (total_length += view_set_array(TCP_HEADER_SIZE, spec.tcp_data, view2, out));
  let pseudo_header = (spec.ipv4.src[0] << 8 | spec.ipv4.src[1]) + (spec.ipv4.src[2] << 8 | spec.ipv4.src[3]) + (spec.ipv4.dest[0] << 8 | spec.ipv4.dest[1]) + (spec.ipv4.dest[2] << 8 | spec.ipv4.dest[3]) + IPV4_PROTO_TCP + total_length;
  return view2.setUint16(16, calc_inet_checksum(total_length, pseudo_header, view2, out)), total_length;
}
function fake_tcp_connect(dport, adapter) {
  let vm_ip_str = adapter.vm_ip.join("."), router_ip_str = adapter.router_ip.join("."), sport_0 = Math.random() * TCP_DYNAMIC_PORT_RANGE | 0, sport, tuple, sport_i = 0;
  do
    sport = TCP_DYNAMIC_PORT_START + (sport_0 + sport_i) % TCP_DYNAMIC_PORT_RANGE, tuple = `${vm_ip_str}:${dport}:${router_ip_str}:${sport}`;
  while (++sport_i < TCP_DYNAMIC_PORT_RANGE && adapter.tcp_conn[tuple]);
  if (adapter.tcp_conn[tuple])
    throw new Error("pool of dynamic TCP port numbers exhausted, connection aborted");
  let conn = new TCPConnection(adapter);
  return conn.tuple = tuple, conn.hsrc = adapter.router_mac, conn.psrc = adapter.router_ip, conn.sport = sport, conn.hdest = adapter.vm_mac, conn.dport = dport, conn.pdest = adapter.vm_ip, adapter.tcp_conn[tuple] = conn, conn.connect(), conn;
}
function fake_tcp_probe(dport, adapter) {
  return new Promise((res, rej) => {
    let handle = fake_tcp_connect(dport, adapter);
    handle.state = TCP_STATE_SYN_PROBE, handle.on("probe", res);
  });
}
function TCPConnection(adapter) {
  this.mtu = adapter.mtu || MTU_DEFAULT2;
  let TCP_PAYLOAD_SIZE = this.mtu - IPV4_HEADER_SIZE - TCP_HEADER_SIZE;
  this.state = TCP_STATE_CLOSED, this.net = adapter, this.send_buffer = new GrowableRingbuffer(2048, 0), this.send_chunk_buf = new Uint8Array(TCP_PAYLOAD_SIZE), this.in_active_close = !1, this.delayed_send_fin = !1, this.delayed_state = void 0, this.events_handlers = {};
}
TCPConnection.prototype.on = function(event, handler) {
  this.events_handlers[event] = handler;
};
TCPConnection.prototype.emit = function(event, ...args) {
  this.events_handlers[event] && this.events_handlers[event].apply(this, args);
};
TCPConnection.prototype.ipv4_reply = function() {
  let reply = {};
  return reply.eth = { ethertype: ETHERTYPE_IPV4, src: this.hsrc, dest: this.hdest }, reply.ipv4 = {
    proto: IPV4_PROTO_TCP,
    src: this.psrc,
    dest: this.pdest
  }, reply.tcp = {
    sport: this.sport,
    dport: this.dport,
    winsize: this.winsize,
    ackn: this.ack,
    seq: this.seq,
    ack: !0
  }, reply;
};
TCPConnection.prototype.packet_reply = function(packet, tcp_options) {
  let reply_tcp = {
    sport: packet.tcp.dport,
    dport: packet.tcp.sport,
    winsize: packet.tcp.winsize,
    ackn: this.ack,
    seq: this.seq
  };
  if (tcp_options)
    for (let opt in tcp_options)
      reply_tcp[opt] = tcp_options[opt];
  let reply = this.ipv4_reply();
  return reply.tcp = reply_tcp, reply;
};
TCPConnection.prototype.connect = function() {
  this.seq = 1338, this.ack = 1, this.start_seq = 0, this.winsize = 64240, this.state !== TCP_STATE_SYN_PROBE && (this.state = TCP_STATE_SYN_SENT);
  let reply = this.ipv4_reply();
  reply.ipv4.id = 2345, reply.tcp = {
    sport: this.sport,
    dport: this.dport,
    seq: 1337,
    ackn: 0,
    winsize: 0,
    syn: !0
  }, this.net.receive(make_packet(this.net.eth_encoder_buf, reply));
};
TCPConnection.prototype.accept = function(packet = void 0) {
  packet = packet || this.last, this.net.tcp_conn[this.tuple] = this, this.seq = 1338, this.ack = packet.tcp.seq + 1, this.start_seq = packet.tcp.seq, this.winsize = packet.tcp.winsize;
  let reply = this.ipv4_reply();
  reply.tcp = {
    sport: this.sport,
    dport: this.dport,
    seq: 1337,
    ackn: this.ack,
    winsize: packet.tcp.winsize,
    syn: !0,
    ack: !0,
    options: {
      mss: this.mtu - TCP_HEADER_SIZE - IPV4_HEADER_SIZE
    }
  }, this.state = TCP_STATE_ESTABLISHED, this.net.receive(make_packet(this.net.eth_encoder_buf, reply));
};
TCPConnection.prototype.process = function(packet) {
  if (this.last = packet, this.state === TCP_STATE_CLOSED) {
    let reply = this.packet_reply(packet, { rst: !0 });
    this.net.receive(make_packet(this.net.eth_encoder_buf, reply));
    return;
  } else if (packet.tcp.rst) {
    if (this.state === TCP_STATE_SYN_PROBE) {
      this.emit("probe", !1), this.release();
      return;
    }
    this.on_close(), this.release();
    return;
  } else if (packet.tcp.syn) {
    if (this.state === TCP_STATE_SYN_SENT && packet.tcp.ack) {
      this.ack = packet.tcp.seq + 1, this.start_seq = packet.tcp.seq, this.last_received_ackn = packet.tcp.ackn;
      let reply = this.ipv4_reply();
      this.net.receive(make_packet(this.net.eth_encoder_buf, reply)), this.state = TCP_STATE_ESTABLISHED, this.emit("connect");
    } else if (this.state === TCP_STATE_SYN_PROBE && packet.tcp.ack) {
      this.emit("probe", !0);
      let reply = this.packet_reply(packet, { rst: !0 });
      this.net.receive(make_packet(this.net.eth_encoder_buf, reply)), this.release();
    } else
      `${this.tuple}`, 16777216;
    packet.tcp_data.length && (`${this.tuple}${packet.tcp_data.length}`, 16777216, void 0);
    return;
  }
  if (packet.tcp.ack) {
    if (this.state === TCP_STATE_SYN_RECEIVED)
      this.state = TCP_STATE_ESTABLISHED;
    else if (this.state === TCP_STATE_FIN_WAIT_1)
      packet.tcp.fin || (this.state = TCP_STATE_FIN_WAIT_2);
    else if (this.state === TCP_STATE_CLOSING || this.state === TCP_STATE_LAST_ACK) {
      this.release();
      return;
    }
  }
  if (this.last_received_ackn === void 0)
    this.last_received_ackn = packet.tcp.ackn;
  else {
    let n_ack = packet.tcp.ackn - this.last_received_ackn;
    if (n_ack > 0) {
      if (this.last_received_ackn = packet.tcp.ackn, this.send_buffer.remove(n_ack), this.seq += n_ack, this.pending = !1, this.delayed_send_fin && !this.send_buffer.length) {
        this.delayed_send_fin = !1, this.state = this.delayed_state;
        let reply = this.ipv4_reply();
        reply.tcp.fin = !0, this.net.receive(make_packet(this.net.eth_encoder_buf, reply));
        return;
      }
    } else if (n_ack < 0) {
      `${this.tuple}${packet.tcp.ackn}${this.last_received_ackn}`, 16777216;
      let reply = this.packet_reply(packet, { rst: !0 });
      this.net.receive(make_packet(this.net.eth_encoder_buf, reply)), this.on_close(), this.release();
      return;
    }
  }
  if (packet.tcp.fin) {
    this.ack !== packet.tcp.seq && (`${this.tuple}${this.state}${this.ack}${packet.tcp.seq}`, 16777216, void 0), ++this.ack;
    let reply = this.packet_reply(packet, {});
    this.state === TCP_STATE_ESTABLISHED ? (reply.tcp.ack = !0, this.state = TCP_STATE_CLOSE_WAIT, this.on_shutdown()) : this.state === TCP_STATE_FIN_WAIT_1 ? (packet.tcp.ack ? this.release() : this.state = TCP_STATE_CLOSING, reply.tcp.ack = !0) : this.state === TCP_STATE_FIN_WAIT_2 ? (this.release(), reply.tcp.ack = !0) : (this.release(), this.on_close(), reply.tcp.rst = !0), this.net.receive(make_packet(this.net.eth_encoder_buf, reply));
  } else if (this.ack !== packet.tcp.seq) {
    this.ack !== packet.tcp.seq + 1 && (`${this.ack}`, this.ack - this.start_seq, `${packet.tcp.seq}`, this.start_seq - packet.tcp.seq, this.ack - packet.tcp.seq, `${this.name}`, 16777216, void 0);
    let reply = this.packet_reply(packet, { ack: !0 });
    this.net.receive(make_packet(this.net.eth_encoder_buf, reply));
  } else if (packet.tcp.ack && packet.tcp_data.length > 0) {
    this.ack += packet.tcp_data.length;
    let reply = this.ipv4_reply();
    this.net.receive(make_packet(this.net.eth_encoder_buf, reply)), this.emit("data", packet.tcp_data);
  }
  this.pump();
};
TCPConnection.prototype.write = function(data) {
  this.in_active_close || this.send_buffer.write(data), this.pump();
};
TCPConnection.prototype.writev = function(data_array) {
  if (!this.in_active_close)
    for (let data of data_array)
      this.send_buffer.write(data);
  this.pump();
};
TCPConnection.prototype.close = function() {
  if (!this.in_active_close) {
    this.in_active_close = !0;
    let next_state;
    if (this.state === TCP_STATE_ESTABLISHED || this.state === TCP_STATE_SYN_RECEIVED)
      next_state = TCP_STATE_FIN_WAIT_1;
    else if (this.state === TCP_STATE_CLOSE_WAIT)
      next_state = TCP_STATE_LAST_ACK;
    else {
      this.state !== TCP_STATE_SYN_SENT && (`${this.tuple}${this.state}`, 16777216, void 0), this.release();
      return;
    }
    if (this.send_buffer.length || this.pending)
      this.delayed_send_fin = !0, this.delayed_state = next_state;
    else {
      this.state = next_state;
      let reply = this.ipv4_reply();
      reply.tcp.fin = !0, this.net.receive(make_packet(this.net.eth_encoder_buf, reply));
    }
  }
  this.pump();
};
TCPConnection.prototype.on_shutdown = function() {
  this.emit("shutdown");
};
TCPConnection.prototype.on_close = function() {
  this.emit("close");
};
TCPConnection.prototype.release = function() {
  this.net.tcp_conn[this.tuple] && (this.state = TCP_STATE_CLOSED, delete this.net.tcp_conn[this.tuple]);
};
TCPConnection.prototype.pump = function() {
  if (this.send_buffer.length && !this.pending) {
    let data = this.send_chunk_buf, n_ready = this.send_buffer.peek(data), reply = this.ipv4_reply();
    reply.tcp.psh = !0, reply.tcp_data = data.subarray(0, n_ready), this.net.receive(make_packet(this.net.eth_encoder_buf, reply)), this.pending = !0;
  }
};
function arp_whohas(packet, adapter) {
  let packet_subnet = iptolong(packet.arp.tpa) & 4294967040, router_subnet = iptolong(adapter.router_ip) & 4294967040;
  if (!adapter.masquerade && packet_subnet !== router_subnet || packet_subnet === router_subnet && packet.arp.tpa[3] > 99)
    return;
  let reply = {};
  reply.eth = { ethertype: ETHERTYPE_ARP, src: adapter.router_mac, dest: packet.eth.src }, reply.arp = {
    htype: 1,
    ptype: ETHERTYPE_IPV4,
    oper: 2,
    sha: adapter.router_mac,
    spa: packet.arp.tpa,
    tha: packet.eth.src,
    tpa: packet.arp.spa
  }, adapter.receive(make_packet(adapter.eth_encoder_buf, reply));
}
function handle_fake_ping(packet, adapter) {
  let reply = {};
  reply.eth = { ethertype: ETHERTYPE_IPV4, src: adapter.router_mac, dest: packet.eth.src }, reply.ipv4 = {
    proto: IPV4_PROTO_ICMP,
    src: packet.ipv4.dest,
    dest: packet.ipv4.src
  }, reply.icmp = {
    type: 0,
    code: packet.icmp.code,
    data: packet.icmp.data
  }, adapter.receive(make_packet(adapter.eth_encoder_buf, reply));
}
function handle_udp_echo(packet, adapter) {
  let reply = {};
  reply.eth = { ethertype: ETHERTYPE_IPV4, src: adapter.router_mac, dest: packet.eth.src }, reply.ipv4 = {
    proto: IPV4_PROTO_UDP,
    src: packet.ipv4.dest,
    dest: packet.ipv4.src
  }, reply.udp = {
    sport: packet.udp.dport,
    dport: packet.udp.sport,
    data: new TextEncoder().encode(packet.udp.data_s)
  }, adapter.receive(make_packet(adapter.eth_encoder_buf, reply));
}

// src/browser/fetch_network.js
var CR = 13, LF = 10;
function find_crlfcrlf(haystack) {
  for (let i = 0; i + 3 < haystack.length; i++)
    if (haystack[i] === CR && haystack[i + 1] === LF && haystack[i + 2] === CR && haystack[i + 3] === LF)
      return i;
  return -1;
}
function FetchNetworkAdapter(bus, config) {
  config = config || {}, this.bus = bus, this.id = config.id || 0, this.router_mac = new Uint8Array((config.router_mac || "52:54:0:1:2:3").split(":").map(function(x) {
    return parseInt(x, 16);
  })), this.router_ip = new Uint8Array((config.router_ip || "192.168.86.1").split(".").map(function(x) {
    return parseInt(x, 10);
  })), this.vm_ip = new Uint8Array((config.vm_ip || "192.168.86.100").split(".").map(function(x) {
    return parseInt(x, 10);
  })), this.masquerade = config.masquerade === void 0 || !!config.masquerade, this.vm_mac = new Uint8Array(6), this.dns_method = config.dns_method || "static", this.doh_server = config.doh_server, this.tcp_conn = {}, this.mtu = config.mtu, this.eth_encoder_buf = create_eth_encoder_buf(this.mtu), this.fetch = (...args) => fetch(...args), this.cors_proxy = config.cors_proxy, this.bus.register("net" + this.id + "-mac", function(mac) {
    this.vm_mac = new Uint8Array(mac.split(":").map(function(x) {
      return parseInt(x, 16);
    }));
  }, this), this.bus.register("net" + this.id + "-send", function(data) {
    this.send(data);
  }, this), this.bus.register("tcp-connection", (conn) => {
    conn.sport === 80 && (conn.on("data", on_data_http), conn.accept());
  }, this);
}
FetchNetworkAdapter.prototype.destroy = function() {
};
FetchNetworkAdapter.prototype.connect = function(port) {
  return fake_tcp_connect(port, this);
};
FetchNetworkAdapter.prototype.tcp_probe = function(port) {
  return fake_tcp_probe(port, this);
};
async function on_data_http(data) {
  if (this.pendingBody) {
    let chunk2 = data instanceof Uint8Array ? data : new Uint8Array(data), combined = new Uint8Array(this.pendingBody.buf.length + chunk2.length);
    if (combined.set(this.pendingBody.buf), combined.set(chunk2, this.pendingBody.buf.length), this.pendingBody.buf = combined, this.pendingBody.buf.length >= this.pendingBody.cl) {
      let body = this.pendingBody.buf, done = this.pendingBody.done;
      this.pendingBody = null, done(body);
    }
    return;
  }
  let chunk = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (this.rawBuffer) {
    let combined = new Uint8Array(this.rawBuffer.length + chunk.length);
    combined.set(this.rawBuffer), combined.set(chunk, this.rawBuffer.length), this.rawBuffer = combined;
  } else
    this.rawBuffer = chunk;
  let sep_index = find_crlfcrlf(this.rawBuffer);
  if (sep_index === -1) return;
  let header_bytes = this.rawBuffer.slice(0, sep_index), body_bytes = this.rawBuffer.slice(sep_index + 4);
  this.rawBuffer = null;
  let header_lines = new TextDecoder().decode(header_bytes).split(/\r\n/), first_line = header_lines[0].split(" "), target;
  /^https?:/.test(first_line[1]) ? target = new URL(first_line[1]) : target = new URL("http://host" + first_line[1]), typeof window < "u" && target.protocol === "http:" && window.location.protocol === "https:" && (target.protocol = "https:");
  let req_headers = new Headers();
  for (let i = 1; i < header_lines.length; ++i) {
    let header = this.net.parse_http_header(header_lines[i]);
    if (!header) {
      console.warn('The request contains an invalid header: "%s"', header_lines[i]), this.net.respond_text_and_close(this, 400, "Bad Request", `Invalid header in request: ${header_lines[i]}`);
      return;
    }
    header.key.toLowerCase() === "host" ? target.host = header.value : req_headers.append(header.key, header.value);
  }
  if (!this.net.cors_proxy && /^\d+\.external$/.test(target.hostname)) {
    "" + target.href, 16777216;
    let localport = parseInt(target.hostname.split(".")[0], 10);
    if (!isNaN(localport) && localport > 0 && localport < 65536)
      target.protocol = "http:", target.hostname = "localhost", target.port = localport.toString(10);
    else {
      console.warn('Unknown port for localhost: "%s"', target.href), this.net.respond_text_and_close(this, 400, "Bad Request", `Unknown port for localhost: ${target.href}`);
      return;
    }
  }
  "" + target.href, 16777216, this.name = target.href;
  let opts = {
    method: first_line[0],
    headers: req_headers
  }, fetch_url = this.net.cors_proxy ? this.net.cors_proxy + encodeURIComponent(target.href) : target.href;
  if (["put", "post"].indexOf(opts.method.toLowerCase()) !== -1) {
    let content_length = parseInt(req_headers.get("content-length") || "0", 10);
    if (content_length > 0 && body_bytes.length < content_length) {
      this.pendingBody = {
        buf: body_bytes,
        cl: content_length,
        done: (body) => {
          opts.body = body, dispatch_fetch(this, fetch_url, opts);
        }
      };
      return;
    }
    opts.body = body_bytes;
  }
  dispatch_fetch(this, fetch_url, opts);
}
function dispatch_fetch(conn, fetch_url, opts) {
  let response_started = !1, handler = (resp) => {
    let resp_headers = new Headers(resp.headers);
    if (resp_headers.delete("content-encoding"), resp_headers.delete("keep-alive"), resp_headers.delete("content-length"), resp_headers.delete("transfer-encoding"), resp_headers.set("x-was-fetch-redirected", `${!!resp.redirected}`), resp_headers.set("x-fetch-resp-url", resp.url), resp_headers.set("connection", "close"), conn.write(conn.net.form_response_head(resp.status, resp.statusText, resp_headers)), response_started = !0, resp.body && resp.body.getReader) {
      let resp_reader = resp.body.getReader(), pump = ({ value, done }) => {
        if (value && conn.write(value), done)
          conn.close();
        else
          return resp_reader.read().then(pump);
      };
      resp_reader.read().then(pump);
    } else
      resp.arrayBuffer().then((buffer) => {
        conn.write(new Uint8Array(buffer)), conn.close();
      });
  };
  conn.net.fetch(fetch_url, opts).then(handler).catch((e) => {
    console.warn("Fetch Failed: " + fetch_url + `
` + e), response_started || conn.net.respond_text_and_close(conn, 502, "Fetch Error", `Fetch ${fetch_url} failed:

${e.stack || e.message}`), conn.close();
  });
}
FetchNetworkAdapter.prototype.fetch = async function(url, options) {
  this.cors_proxy && (url = this.cors_proxy + encodeURIComponent(url));
  try {
    let resp = await fetch(url, options), ab = await resp.arrayBuffer();
    return [resp, ab];
  } catch (e) {
    return console.warn("Fetch Failed: " + url + `
` + e), [
      {
        status: 502,
        statusText: "Fetch Error",
        headers: new Headers({ "Content-Type": "text/plain" })
      },
      new TextEncoder().encode(`Fetch ${url} failed:

${e.stack}`).buffer
    ];
  }
};
FetchNetworkAdapter.prototype.form_response_head = function(status_code, status_text, headers) {
  let lines = [
    `HTTP/1.1 ${status_code} ${status_text}`
  ];
  for (let [key, value] of headers.entries())
    lines.push(`${key}: ${value}`);
  return new TextEncoder().encode(lines.join(`\r
`) + `\r
\r
`);
};
FetchNetworkAdapter.prototype.respond_text_and_close = function(conn, status_code, status_text, body) {
  let headers = new Headers({
    "content-type": "text/plain",
    "content-length": body.length.toString(10),
    connection: "close"
  });
  conn.writev([this.form_response_head(status_code, status_text, headers), new TextEncoder().encode(body)]), conn.close();
};
FetchNetworkAdapter.prototype.parse_http_header = function(header) {
  let parts = header.match(/^([^:]*):(.*)$/);
  if (!parts) {
    16777216;
    return;
  }
  let key = parts[1], value = parts[2].trim();
  if (key.length === 0) {
    16777216;
    return;
  }
  if (value.length === 0) {
    16777216;
    return;
  }
  if (!/^[\w-]+$/.test(key)) {
    16777216;
    return;
  }
  if (!/^[\x20-\x7E]+$/.test(value)) {
    16777216;
    return;
  }
  return { key, value };
};
FetchNetworkAdapter.prototype.send = function(data) {
  handle_fake_networking(data, this);
};
FetchNetworkAdapter.prototype.receive = function(data) {
  this.bus.send("net" + this.id + "-receive", new Uint8Array(data));
};

// src/browser/wisp_network.js
function WispNetworkAdapter(wisp_url, bus, config) {
  this.register_ws(wisp_url), this.last_stream = 1, this.connections = { 0: { congestion: 0 } }, this.congested_buffer = [], config = config || {}, this.bus = bus, this.id = config.id || 0, this.router_mac = new Uint8Array((config.router_mac || "52:54:0:1:2:3").split(":").map(function(x) {
    return parseInt(x, 16);
  })), this.router_ip = new Uint8Array((config.router_ip || "192.168.86.1").split(".").map(function(x) {
    return parseInt(x, 10);
  })), this.vm_ip = new Uint8Array((config.vm_ip || "192.168.86.100").split(".").map(function(x) {
    return parseInt(x, 10);
  })), this.masquerade = config.masquerade === void 0 || !!config.masquerade, this.vm_mac = new Uint8Array(6), this.dns_method = config.dns_method || "doh", this.doh_server = config.doh_server, this.tcp_conn = {}, this.mtu = config.mtu, this.eth_encoder_buf = create_eth_encoder_buf(this.mtu), this.bus.register("net" + this.id + "-mac", function(mac) {
    this.vm_mac = new Uint8Array(mac.split(":").map(function(x) {
      return parseInt(x, 16);
    }));
  }, this), this.bus.register("net" + this.id + "-send", function(data) {
    this.send(data);
  }, this);
}
WispNetworkAdapter.prototype.register_ws = function(wisp_url) {
  this.wispws = new WebSocket(wisp_url.replace("wisp://", "ws://").replace("wisps://", "wss://")), this.wispws.binaryType = "arraybuffer", this.wispws.onmessage = (event) => {
    this.process_incoming_wisp_frame(new Uint8Array(event.data));
  }, this.wispws.onclose = () => {
    setTimeout(() => {
      this.register_ws(wisp_url);
    }, 1e4);
  };
};
WispNetworkAdapter.prototype.send_packet = function(data, type, stream_id) {
  this.connections[stream_id] && (this.connections[stream_id].congestion > 0 ? (type === "DATA" && this.connections[stream_id].congestion--, this.wispws.send(data)) : (this.connections[stream_id].congested = !0, this.congested_buffer.push({ data, type })));
};
WispNetworkAdapter.prototype.process_incoming_wisp_frame = function(frame) {
  let view2 = new DataView(frame.buffer), stream_id = view2.getUint32(1, !0);
  switch (frame[0]) {
    case 1:
      1048576;
      break;
    case 2:
      if (this.connections[stream_id])
        this.connections[stream_id].data_callback(frame.slice(5));
      else
        throw new Error("Got a DATA packet but stream not registered. ID: " + stream_id);
      break;
    case 3:
      if (this.connections[stream_id] && (this.connections[stream_id].congestion = view2.getUint32(5, !0)), this.connections[stream_id].congested) {
        let buffer = this.congested_buffer.slice(0);
        this.congested_buffer.length = 0, this.connections[stream_id].congested = !1;
        for (let packet of buffer)
          this.send_packet(packet.data, packet.type, stream_id);
      }
      break;
    case 4:
      this.connections[stream_id] && this.connections[stream_id].close_callback(view2.getUint8(5)), delete this.connections[stream_id];
      break;
    case 5:
      1048576;
      break;
    default:
      "" + frame[0], 1048576;
  }
};
WispNetworkAdapter.prototype.send_wisp_frame = function(frame_obj) {
  let full_packet, view2;
  switch (frame_obj.type) {
    case "CONNECT":
      let hostname_buffer = new TextEncoder().encode(frame_obj.hostname);
      full_packet = new Uint8Array(8 + hostname_buffer.length), view2 = new DataView(full_packet.buffer), view2.setUint8(0, 1), view2.setUint32(1, frame_obj.stream_id, !0), view2.setUint8(5, 1), view2.setUint16(6, frame_obj.port, !0), full_packet.set(hostname_buffer, 8), this.connections[frame_obj.stream_id] = {
        data_callback: frame_obj.data_callback,
        close_callback: frame_obj.close_callback,
        congestion: this.connections[0].congestion
      };
      break;
    case "DATA":
      full_packet = new Uint8Array(5 + frame_obj.data.length), view2 = new DataView(full_packet.buffer), view2.setUint8(0, 2), view2.setUint32(1, frame_obj.stream_id, !0), full_packet.set(frame_obj.data, 5);
      break;
    case "CLOSE":
      full_packet = new Uint8Array(6), view2 = new DataView(full_packet.buffer), view2.setUint8(0, 4), view2.setUint32(1, frame_obj.stream_id, !0), view2.setUint8(5, frame_obj.reason);
      break;
    default:
      "" + frame_obj.type, 1048576;
  }
  this.send_packet(full_packet, frame_obj.type, frame_obj.stream_id);
};
WispNetworkAdapter.prototype.destroy = function() {
  this.wispws && (this.wispws.onmessage = null, this.wispws.onclose = null, this.wispws.close(), this.wispws = null);
};
WispNetworkAdapter.prototype.on_tcp_connection = function(conn, packet) {
  return conn.stream_id = this.last_stream++, conn.on("data", (data) => {
    data.length !== 0 && this.send_wisp_frame({
      type: "DATA",
      stream_id: conn.stream_id,
      data
    });
  }), conn.on_close = () => {
    this.send_wisp_frame({
      type: "CLOSE",
      stream_id: conn.stream_id,
      reason: 2
      // 0x02: Voluntary stream closure
    });
  }, conn.on_shutdown = conn.on_close, this.send_wisp_frame({
    type: "CONNECT",
    stream_id: conn.stream_id,
    hostname: packet.ipv4.dest.join("."),
    port: conn.sport,
    data_callback: (data) => {
      conn.write(data);
    },
    close_callback: (data) => {
      conn.close();
    }
  }), conn.accept(), !0;
};
WispNetworkAdapter.prototype.send = function(data) {
  handle_fake_networking(data, this);
};
WispNetworkAdapter.prototype.receive = function(data) {
  this.bus.send("net" + this.id + "-receive", new Uint8Array(data));
};

// src/browser/keyboard.js
var SHIFT_SCAN_CODE = 42, SCAN_CODE_RELEASE = 128, PLATFOM_WINDOWS = typeof window < "u" && window.navigator.platform.toString().toLowerCase().search("win") >= 0;
function KeyboardAdapter(bus) {
  var keys_pressed = {}, deferred_event = null, deferred_keydown = !1, deferred_timeout_id = 0, keyboard = this;
  this.emu_enabled = !0;
  let charmap = new Uint16Array([
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    // 0x08: backspace, tab, enter
    14,
    15,
    0,
    0,
    0,
    28,
    0,
    0,
    // 0x10: shift, ctrl, alt, pause, caps lock
    42,
    29,
    56,
    0,
    58,
    0,
    0,
    0,
    // 0x18: escape
    0,
    0,
    0,
    1,
    0,
    0,
    0,
    0,
    // 0x20: spacebar, page down/up, end, home, arrow keys, ins, del
    57,
    57417,
    57425,
    57423,
    57415,
    57419,
    57416,
    57421,
    80,
    0,
    0,
    0,
    0,
    82,
    83,
    0,
    // 0x30: numbers
    11,
    2,
    3,
    4,
    5,
    6,
    7,
    8,
    9,
    10,
    // 0x3B: ;= (firefox only)
    0,
    39,
    0,
    13,
    0,
    0,
    // 0x40
    0,
    // 0x41: letters
    30,
    48,
    46,
    32,
    18,
    33,
    34,
    35,
    23,
    36,
    37,
    38,
    50,
    49,
    24,
    25,
    16,
    19,
    31,
    20,
    22,
    47,
    17,
    45,
    21,
    44,
    // 0x5B: Left Win, Right Win, Menu
    57435,
    57436,
    57437,
    0,
    0,
    // 0x60: keypad
    82,
    79,
    80,
    81,
    75,
    76,
    77,
    71,
    72,
    73,
    0,
    0,
    0,
    0,
    0,
    0,
    // 0x70: F1 to F12
    59,
    60,
    61,
    62,
    63,
    64,
    65,
    66,
    67,
    68,
    87,
    88,
    0,
    0,
    0,
    0,
    // 0x80
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    // 0x90: Numlock
    69,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    // 0xA0: - (firefox only)
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    12,
    0,
    0,
    // 0xB0
    // ,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    39,
    13,
    51,
    12,
    52,
    53,
    // 0xC0
    // `
    41,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    // 0xD0
    // [']\
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    26,
    43,
    27,
    40,
    0,
    // 0xE0
    // Apple key on Gecko, Right alt
    57435,
    57400,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0
  ]), asciimap = { 8: 8, 10: 13, 32: 32, 39: 222, 44: 188, 45: 189, 46: 190, 47: 191, 48: 48, 49: 49, 50: 50, 51: 51, 52: 52, 53: 53, 54: 54, 55: 55, 56: 56, 57: 57, 59: 186, 61: 187, 91: 219, 92: 220, 93: 221, 96: 192, 97: 65, 98: 66, 99: 67, 100: 68, 101: 69, 102: 70, 103: 71, 104: 72, 105: 73, 106: 74, 107: 75, 108: 76, 109: 77, 110: 78, 111: 79, 112: 80, 113: 81, 114: 82, 115: 83, 116: 84, 117: 85, 118: 86, 119: 87, 120: 88, 121: 89, 122: 90 }, asciimap_shift = { 33: 49, 34: 222, 35: 51, 36: 52, 37: 53, 38: 55, 40: 57, 41: 48, 42: 56, 43: 187, 58: 186, 60: 188, 62: 190, 63: 191, 64: 50, 65: 65, 66: 66, 67: 67, 68: 68, 69: 69, 70: 70, 71: 71, 72: 72, 73: 73, 74: 74, 75: 75, 76: 76, 77: 77, 78: 78, 79: 79, 80: 80, 81: 81, 82: 82, 83: 83, 84: 84, 85: 85, 86: 86, 87: 87, 88: 88, 89: 89, 90: 90, 94: 54, 95: 189, 123: 219, 124: 220, 125: 221, 126: 192 };
  var codemap = {
    Escape: 1,
    Digit1: 2,
    Digit2: 3,
    Digit3: 4,
    Digit4: 5,
    Digit5: 6,
    Digit6: 7,
    Digit7: 8,
    Digit8: 9,
    Digit9: 10,
    Digit0: 11,
    Minus: 12,
    Equal: 13,
    Backspace: 14,
    Tab: 15,
    KeyQ: 16,
    KeyW: 17,
    KeyE: 18,
    KeyR: 19,
    KeyT: 20,
    KeyY: 21,
    KeyU: 22,
    KeyI: 23,
    KeyO: 24,
    KeyP: 25,
    BracketLeft: 26,
    BracketRight: 27,
    Enter: 28,
    ControlLeft: 29,
    KeyA: 30,
    KeyS: 31,
    KeyD: 32,
    KeyF: 33,
    KeyG: 34,
    KeyH: 35,
    KeyJ: 36,
    KeyK: 37,
    KeyL: 38,
    Semicolon: 39,
    Quote: 40,
    Backquote: 41,
    ShiftLeft: 42,
    Backslash: 43,
    KeyZ: 44,
    KeyX: 45,
    KeyC: 46,
    KeyV: 47,
    KeyB: 48,
    KeyN: 49,
    KeyM: 50,
    Comma: 51,
    Period: 52,
    Slash: 53,
    IntlRo: 53,
    ShiftRight: 54,
    NumpadMultiply: 55,
    AltLeft: 56,
    Space: 57,
    CapsLock: 58,
    F1: 59,
    F2: 60,
    F3: 61,
    F4: 62,
    F5: 63,
    F6: 64,
    F7: 65,
    F8: 66,
    F9: 67,
    F10: 68,
    NumLock: 69,
    ScrollLock: 70,
    Numpad7: 71,
    Numpad8: 72,
    Numpad9: 73,
    NumpadSubtract: 74,
    Numpad4: 75,
    Numpad5: 76,
    Numpad6: 77,
    NumpadAdd: 78,
    Numpad1: 79,
    Numpad2: 80,
    Numpad3: 81,
    Numpad0: 82,
    NumpadDecimal: 83,
    IntlBackslash: 86,
    F11: 87,
    F12: 88,
    NumpadEnter: 57372,
    ControlRight: 57373,
    NumpadDivide: 57397,
    //"PrintScreen": 0x0063,
    AltRight: 57400,
    Home: 57415,
    ArrowUp: 57416,
    PageUp: 57417,
    ArrowLeft: 57419,
    ArrowRight: 57421,
    End: 57423,
    ArrowDown: 57424,
    PageDown: 57425,
    Insert: 57426,
    Delete: 57427,
    MetaLeft: 57435,
    OSLeft: 57435,
    MetaRight: 57436,
    OSRight: 57436,
    ContextMenu: 57437
  };
  this.bus = bus, this.destroy = function() {
    typeof window < "u" && (window.removeEventListener("keyup", keyup_handler, !1), window.removeEventListener("keydown", keydown_handler, !1), window.removeEventListener("blur", blur_handler, !1), window.removeEventListener("input", input_handler, !1));
  }, this.init = function() {
    typeof window > "u" || (this.destroy(), window.addEventListener("keyup", keyup_handler, !1), window.addEventListener("keydown", keydown_handler, !1), window.addEventListener("blur", blur_handler, !1), window.addEventListener("input", input_handler, !1));
  }, this.init(), this.simulate_press = function(code) {
    var ev = { keyCode: code };
    handler(ev, !0), handler(ev, !1);
  }, this.simulate_char = function(chr) {
    var code = chr.charCodeAt(0);
    code in asciimap ? this.simulate_press(asciimap[code]) : code in asciimap_shift ? (send_to_controller(SHIFT_SCAN_CODE), this.simulate_press(asciimap_shift[code]), send_to_controller(SHIFT_SCAN_CODE | SCAN_CODE_RELEASE)) : console.log("ascii -> keyCode not found: ", code, chr);
  };
  function may_handle(e) {
    return e.shiftKey && e.ctrlKey && (e.keyCode === 73 || e.keyCode === 74 || e.keyCode === 75) || !keyboard.emu_enabled ? !1 : e.target ? e.target.classList.contains("phone_keyboard") || e.target.nodeName !== "INPUT" && e.target.nodeName !== "TEXTAREA" : !0;
  }
  function translate(e) {
    if (e.code !== void 0) {
      var code = codemap[e.code];
      if (code !== void 0)
        return code;
    }
    return charmap[e.keyCode];
  }
  function keyup_handler(e) {
    return !e.altKey && keys_pressed[56] && handle_code(56, !1), handler(e, !1);
  }
  function keydown_handler(e) {
    return !e.altKey && keys_pressed[56] && handle_code(56, !1), handler(e, !0);
  }
  function blur_handler(e) {
    for (var keys = Object.keys(keys_pressed), key, i = 0; i < keys.length; i++)
      key = +keys[i], keys_pressed[key] && handle_code(key, !1);
    keys_pressed = {};
  }
  function input_handler(e) {
    if (keyboard.bus && may_handle(e))
      switch (e.inputType) {
        case "insertText":
          for (var i = 0; i < e.data.length; i++)
            keyboard.simulate_char(e.data[i]);
          break;
        case "insertLineBreak":
          keyboard.simulate_press(13);
          break;
        case "deleteContentBackward":
          keyboard.simulate_press(8);
          break;
      }
  }
  function handler(e, keydown) {
    if (keyboard.bus && may_handle(e) && !(e.code === "" || e.key === "Process" || e.key === "Unidentified" || e.keyCode === 229))
      return e.preventDefault && e.preventDefault(), PLATFOM_WINDOWS && (deferred_event && (clearTimeout(deferred_timeout_id), e.getModifierState && e.getModifierState("AltGraph") && deferred_keydown === keydown && deferred_event.code === "ControlLeft" && e.code === "AltRight" || handle_event(deferred_event, deferred_keydown), deferred_event = null), e.code === "ControlLeft") ? (deferred_event = e, deferred_keydown = keydown, deferred_timeout_id = setTimeout(() => {
        handle_event(deferred_event, deferred_keydown), deferred_event = null;
      }, 10), !1) : (handle_event(e, keydown), !1);
  }
  function handle_event(e, keydown) {
    var code = translate(e);
    if (!code) {
      console.log("Missing char in map: keyCode=" + (e.keyCode || -1).toString(16) + " code=" + e.code);
      return;
    }
    handle_code(code, keydown, e.repeat);
  }
  function handle_code(code, keydown, is_repeat) {
    if (keydown)
      keys_pressed[code] && !is_repeat && handle_code(code, !1);
    else if (!keys_pressed[code])
      return;
    keys_pressed[code] = keydown, keydown || (code |= 128), code > 255 ? (send_to_controller(code >> 8), send_to_controller(code & 255)) : send_to_controller(code);
  }
  function send_to_controller(code) {
    keyboard.bus.send("keyboard-code", code);
  }
}

// src/browser/mouse.js
function MouseAdapter(bus, screen_container) {
  var left_down = !1, right_down = !1, middle_down = !1, last_x = 0, last_y = 0, mouse = this;
  this.enabled = !1, this.emu_enabled = !0, this.absolute_mouse = !1, this.bus = bus, this.bus.register("mouse-enable", function(enabled) {
    this.enabled = enabled, this.update_cursor();
  }, this), this.bus.register("vmware-absolute-mouse", function(enabled) {
    this.absolute_mouse = enabled, this.update_cursor();
  }, this), this.is_running = !1, this.bus.register("emulator-stopped", function() {
    this.is_running = !1;
  }, this), this.bus.register("emulator-started", function() {
    this.is_running = !0;
  }, this), this.update_cursor = function() {
    if (screen_container) {
      let hide = this.absolute_mouse && this.enabled && this.emu_enabled;
      screen_container.style.cursor = hide ? "none" : "";
    }
  }, this.destroy = function() {
    typeof window > "u" || (window.removeEventListener("touchstart", touch_start_handler, !1), window.removeEventListener("touchend", touch_end_handler, !1), window.removeEventListener("touchmove", mousemove_handler, !1), window.removeEventListener("mousemove", mousemove_handler, !1), window.removeEventListener("mousedown", mousedown_handler, !1), window.removeEventListener("mouseup", mouseup_handler, !1), window.removeEventListener("wheel", mousewheel_handler, { passive: !1 }), window.removeEventListener("contextmenu", contextmenu_handler, !1), document.removeEventListener("pointerlockchange", pointerlockchange_handler, !1));
  }, this.init = function() {
    typeof window > "u" || (this.destroy(), window.addEventListener("touchstart", touch_start_handler, !1), window.addEventListener("touchend", touch_end_handler, !1), window.addEventListener("touchmove", mousemove_handler, !1), window.addEventListener("mousemove", mousemove_handler, !1), window.addEventListener("mousedown", mousedown_handler, !1), window.addEventListener("mouseup", mouseup_handler, !1), window.addEventListener("wheel", mousewheel_handler, { passive: !1 }), window.addEventListener("contextmenu", contextmenu_handler, !1), document.addEventListener("pointerlockchange", pointerlockchange_handler, !1));
  }, this.init();
  function pointerlockchange_handler() {
    mouse.bus.send("mouse-pointer-lock", !!document.pointerLockElement);
  }
  function contextmenu_handler(e) {
    may_handle(e) && e.preventDefault();
  }
  function is_child(child, parent) {
    for (; child.parentNode; ) {
      if (child === parent)
        return !0;
      child = child.parentNode;
    }
    return !1;
  }
  function may_handle(e) {
    if (!mouse.enabled || !mouse.emu_enabled)
      return !1;
    if (!0) {
      var parent = screen_container || document.body;
      return document.pointerLockElement || is_child(e.target, parent);
    } else
      return e.type === "mousemove" || e.type === "touchmove" ? !0 : e.type === "mousewheel" || e.type === "DOMMouseScroll" ? is_child(e.target, parent) : !e.target || e.target.nodeName !== "INPUT" && e.target.nodeName !== "TEXTAREA";
  }
  function touch_start_handler(e) {
    if (may_handle(e)) {
      var touches = e.changedTouches;
      if (touches && touches.length) {
        var touch = touches[touches.length - 1];
        last_x = touch.clientX, last_y = touch.clientY;
      }
    }
  }
  function touch_end_handler(e) {
    (left_down || middle_down || right_down) && (mouse.bus.send("mouse-click", [!1, !1, !1]), left_down = middle_down = right_down = !1);
  }
  function mousemove_handler(e) {
    if (mouse.bus && may_handle(e) && mouse.is_running) {
      var delta_x = 0, delta_y = 0, touches = e.changedTouches;
      if (touches) {
        if (touches.length) {
          var touch = touches[touches.length - 1];
          delta_x = touch.clientX - last_x, delta_y = touch.clientY - last_y, last_x = touch.clientX, last_y = touch.clientY, e.preventDefault();
        }
      } else
        typeof e.movementX == "number" ? (delta_x = e.movementX, delta_y = e.movementY) : typeof e.webkitMovementX == "number" ? (delta_x = e.webkitMovementX, delta_y = e.webkitMovementY) : typeof e.mozMovementX == "number" ? (delta_x = e.mozMovementX, delta_y = e.mozMovementY) : (delta_x = e.clientX - last_x, delta_y = e.clientY - last_y, last_x = e.clientX, last_y = e.clientY);
      if (delta_x *= 1, delta_y *= 1, delta_y = -delta_y, mouse.bus.send("mouse-delta", [delta_x, delta_y]), screen_container && !document.pointerLockElement) {
        let rect = screen_container.getBoundingClientRect();
        mouse.bus.send("mouse-absolute", [
          e.clientX - rect.left,
          e.clientY - rect.top,
          rect.width,
          rect.height
        ]);
      }
    }
  }
  function mousedown_handler(e) {
    may_handle(e) && click_event(e, !0);
  }
  function mouseup_handler(e) {
    may_handle(e) && click_event(e, !1);
  }
  function click_event(e, down) {
    mouse.bus && (e.which === 1 ? left_down = down : e.which === 2 ? middle_down = down : e.which === 3 ? right_down = down : ("" + e.which, void 0), mouse.bus.send("mouse-click", [left_down, middle_down, right_down]), e.preventDefault(), down && window.focus());
  }
  function mousewheel_handler(e) {
    if (may_handle(e)) {
      var delta_x = e.wheelDelta || -e.detail, delta_y = 0;
      delta_x < 0 ? delta_x = -1 : delta_x > 0 && (delta_x = 1), mouse.bus.send("mouse-wheel", [delta_x, delta_y]), e.preventDefault();
    }
  }
}

// src/browser/ansi_screen.js
function ANSIScreenAdapter(options) {
  let ANSI_RESET = "\x1B[0m";
  var graphic_image_data, cursor_row = 0, cursor_col = 0, graphical_mode_width = 0, graphical_mode_height = 0, is_graphical = !1, text_mode_data, text_mode_width = 0, text_mode_height = 0, charmap = get_charmap(options?.encoding);
  function hex_to_ansi_truecolor(color) {
    let RED = (color & 16711680) >> 16, GREEN = (color & 65280) >> 8, BLUE = color & 255;
    return `2;${RED};${GREEN};${BLUE}`;
  }
  this.put_char = function(row, col, chr, blinking, bg_color, fg_color) {
    row >= 0 && row < text_mode_height, col >= 0 && col < text_mode_width, chr >= 0 && chr < 256;
    let p = 3 * (row * text_mode_width + col);
    text_mode_data[p + 0] = chr, text_mode_data[p + 1] = bg_color, text_mode_data[p + 2] = fg_color;
  }, this.destroy = function() {
  }, this.pause = function() {
  }, this.continue = function() {
  }, this.set_mode = function(graphical) {
    is_graphical = graphical;
  }, this.set_font_bitmap = function(height, width_9px, width_dbl, copy_8th_col, bitmap, bitmap_changed) {
  }, this.set_font_page = function(page_a, page_b) {
  }, this.clear_screen = function() {
  }, this.set_size_text = function(cols, rows) {
    cols === text_mode_width && rows === text_mode_height || (text_mode_data = new Int32Array(cols * rows * 3), text_mode_width = cols, text_mode_height = rows);
  }, this.set_size_graphical = function(width, height) {
    graphical_mode_width = width, graphical_mode_height = height;
  }, this.set_scale = function(s_x, s_y) {
  }, this.update_cursor_scanline = function(start, end, max) {
  }, this.update_cursor = function(row, col) {
    cursor_row = row, cursor_col = col;
  }, this.update_buffer = function(layers) {
  }, this.get_text_screen = function() {
    for (var screen = [], i = 0; i < text_mode_height; i++)
      screen.push(this.get_text_row(i));
    return screen;
  }, this.get_text_row = function(y) {
    let begin = y * text_mode_width * 3 + 0, end = begin + text_mode_width * 3, previous_bg = null, previous_fg = null, row = "";
    for (var i = begin; i < end; i += 3) {
      let chr = charmap[text_mode_data[i]], bg_color = text_mode_data[i + 1], fg_color = text_mode_data[i + 2], ansi_code = "";
      previous_bg !== bg_color && (ansi_code += `\x1B[48;${hex_to_ansi_truecolor(bg_color)}m`, previous_bg = bg_color), previous_fg !== fg_color && (ansi_code += `\x1B[38;${hex_to_ansi_truecolor(fg_color)}m`, previous_fg = fg_color), row += ansi_code + chr;
    }
    return row + ANSI_RESET;
  }, this.set_size_text(80, 25);
}

// src/browser/serial.js
function TextAreaAdapter(element) {
  var serial = this;
  this.enabled = !0, this.text = "", this.text_new_line = !1, this.last_update = 0, this.destroy = function() {
    this.enabled = !1, element.removeEventListener("keypress", keypress_handler, !1), element.removeEventListener("keydown", keydown_handler, !1), element.removeEventListener("paste", paste_handler, !1), window.removeEventListener("mousedown", window_click_handler, !1);
  }, this.init = function() {
    this.destroy(), this.enabled = !0, element.style.display = "block", element.addEventListener("keypress", keypress_handler, !1), element.addEventListener("keydown", keydown_handler, !1), element.addEventListener("paste", paste_handler, !1), window.addEventListener("mousedown", window_click_handler, !1);
  }, this.init(), this.show_char = function(chr) {
    chr === "\b" ? (this.text = this.text.slice(0, -1), this.update()) : chr === "\r" || (this.text += chr, chr === `
` && (this.text_new_line = !0), this.update());
  }, this.update = function() {
    var now = Date.now(), delta = now - this.last_update;
    delta < 16 ? this.update_timer === void 0 && (this.update_timer = setTimeout(() => {
      this.update_timer = void 0;
      var now2 = Date.now();
      now2 - this.last_update >= 15, this.last_update = now2, this.render();
    }, 16 - delta)) : (this.update_timer !== void 0 && (clearTimeout(this.update_timer), this.update_timer = void 0), this.last_update = now, this.render());
  }, this.render = function() {
    element.value = this.text, this.text_new_line && (this.text_new_line = !1, element.scrollTop = 1e9);
  }, this.send_char = function(chr_code) {
  };
  function may_handle(e) {
    return !!serial.enabled;
  }
  function keypress_handler(e) {
    if (may_handle(e)) {
      var chr = e.which;
      serial.send_char(chr), e.preventDefault();
    }
  }
  function keydown_handler(e) {
    var chr = e.which;
    chr === 8 ? (serial.send_char(127), e.preventDefault()) : chr === 9 && (serial.send_char(9), e.preventDefault());
  }
  function paste_handler(e) {
    if (may_handle(e)) {
      for (var data = e.clipboardData.getData("text/plain"), i = 0; i < data.length; i++)
        serial.send_char(data.charCodeAt(i));
      e.preventDefault();
    }
  }
  function window_click_handler(e) {
    e.target !== element && element.blur();
  }
}
function SerialAdapter(element, bus) {
  var adapter = Reflect.construct(TextAreaAdapter, [element], SerialAdapter);
  return adapter.send_char = function(chr_code) {
    bus.send("serial0-input", chr_code);
  }, bus.register("serial0-output-byte", function(byte) {
    var chr = String.fromCharCode(byte);
    adapter.show_char && adapter.show_char(chr);
  }, adapter), adapter;
}
Reflect.setPrototypeOf(SerialAdapter.prototype, TextAreaAdapter.prototype);
Reflect.setPrototypeOf(SerialAdapter, TextAreaAdapter);
function VirtioConsoleAdapter(element, bus) {
  var adapter = Reflect.construct(TextAreaAdapter, [element], VirtioConsoleAdapter);
  adapter.send_char = function(chr_code) {
    bus.send("virtio-console0-input-bytes", new Uint8Array([chr_code]));
  };
  let decoder = new TextDecoder();
  return bus.register("virtio-console0-output-bytes", function(bytes) {
    for (let chr of decoder.decode(bytes))
      adapter.show_char && adapter.show_char(chr);
  }, adapter), adapter;
}
Reflect.setPrototypeOf(VirtioConsoleAdapter.prototype, TextAreaAdapter.prototype);
Reflect.setPrototypeOf(VirtioConsoleAdapter, TextAreaAdapter);
function XtermJSAdapter(element, xterm_lib) {
  this.element = element;
  var term = this.term = new xterm_lib({
    logLevel: "off",
    convertEol: "true"
  });
  this.destroy = function() {
    this.on_data_disposable && this.on_data_disposable.dispose(), term.dispose();
  };
}
XtermJSAdapter.prototype.show = function() {
  this.term && this.term.open(this.element);
};
function SerialAdapterXtermJS(element, bus, xterm_lib) {
  if (!xterm_lib)
    return;
  var adapter = Reflect.construct(XtermJSAdapter, [element, xterm_lib], SerialAdapterXtermJS);
  bus.register("serial0-output-byte", function(utf8_byte) {
    adapter.term.write(Uint8Array.of(utf8_byte));
  }, adapter);
  let utf8_encoder = new TextEncoder();
  return adapter.on_data_disposable = adapter.term.onData(function(data_str) {
    for (let utf8_byte of utf8_encoder.encode(data_str))
      bus.send("serial0-input", utf8_byte);
  }), adapter;
}
Reflect.setPrototypeOf(SerialAdapterXtermJS.prototype, XtermJSAdapter.prototype);
Reflect.setPrototypeOf(SerialAdapterXtermJS, XtermJSAdapter);
function VirtioConsoleAdapterXtermJS(element, bus, xterm_lib) {
  if (!xterm_lib)
    return;
  var adapter = Reflect.construct(XtermJSAdapter, [element, xterm_lib], VirtioConsoleAdapterXtermJS);
  bus.register("virtio-console0-output-bytes", function(utf8_bytes) {
    adapter.term.write(utf8_bytes);
  }, adapter);
  let utf8_encoder = new TextEncoder();
  return adapter.on_data_disposable = adapter.term.onData(function(data_str) {
    bus.send("virtio-console0-input-bytes", utf8_encoder.encode(data_str));
  }), adapter;
}
Reflect.setPrototypeOf(VirtioConsoleAdapterXtermJS.prototype, XtermJSAdapter.prototype);
Reflect.setPrototypeOf(VirtioConsoleAdapterXtermJS, XtermJSAdapter);

// src/browser/inbrowser_network.js
function InBrowserNetworkAdapter(bus, config) {
  let id = config.id || 0;
  this.bus = bus, this.bus_send_msgid = `net${id}-send`, this.bus_recv_msgid = `net${id}-receive`, this.channel = new BroadcastChannel(`v86-inbrowser-${id}`), this.is_open = !0, this.nic_to_hub_fn = (eth_frame) => {
    this.channel.postMessage(eth_frame);
  }, this.bus.register(this.bus_send_msgid, this.nic_to_hub_fn, this), this.hub_to_nic_fn = (ev) => {
    this.bus.send(this.bus_recv_msgid, ev.data);
  }, this.channel.addEventListener("message", this.hub_to_nic_fn);
}
InBrowserNetworkAdapter.prototype.destroy = function() {
  this.is_open && (this.bus.unregister(this.bus_send_msgid, this.nic_to_hub_fn), this.channel.removeEventListener("message", this.hub_to_nic_fn), this.channel.close(), this.is_open = !1);
};

// src/browser/modem.js
var ASCII_BEL = 7, ASCII_WS = 32, ASCII_ZERO = 48, AT_COMMANDS = {
  A: [],
  // [V250] 6.3.5 Answer
  D: "custom",
  // [V250] 6.3.1 Dial
  E: [0, 1, 1],
  // [V250] 6.2.4 Command echo
  H: [0, 0, 0],
  // [V250] 6.3.6 Hook control
  I: [3, 3],
  // [V250] 6.1.3 Request identification information
  L: [0, 3, 1],
  // [V250] 6.3.13 Monitor speaker loudness
  M: [0, 2, 1],
  // [V250] 6.3.14 Monitor speaker mode
  O: [0, 0, 0],
  // [V250] 6.3.7 Return to online data state
  P: [],
  // [V250] 6.3.3 Select pulse dialling
  Q: [0, 1, 0],
  // [V250] 6.2.5 Result code suppression
  S: [0, 5],
  // [V250] see Modem.reset() below
  T: [],
  // [V250] 6.3.2 Select tone dialling
  V: [0, 1, 0],
  // [V250] 6.2.6 DCE response format
  X: [0, 4, 0],
  // [V250] 6.2.7 Result code selection
  Z: [0, 0, 0],
  // [V250] 6.1.1 Reset to default configuration
  "&C": [0, 1, 1],
  // [V250] 6.2.8 Received line signal (DCD) detector behaviour
  "&D": [0, 2, 2],
  // [V250] 6.2.9 Data terminal ready (DTR) behaviour
  "&F": [0, 0, 0],
  // [V250] 6.1.2 Set to factory-defined configuration
  "&K": [0, 6, 3]
  // [TELIT] 3.5.3.2.9 Flow Control
}, AT_RESP_OK = 0, AT_RESP_CONNECT = 1, AT_RESP_RING = 2, AT_RESP_NO_CARRIER = 3, AT_RESP_ERROR = 4, AT_RESP_NAME = {
  [AT_RESP_OK]: "OK",
  [AT_RESP_CONNECT]: "CONNECT",
  [AT_RESP_RING]: "RING",
  [AT_RESP_NO_CARRIER]: "NO CARRIER",
  [AT_RESP_ERROR]: "ERROR"
}, SREG_AUTOANSWER_CNT = 0, SREG_RING_CNT = 1, SREG_ESC = 2, SREG_CR = 3, SREG_LF = 4, SREG_BS = 5;
var DTR_LOW_KEEP_CONN = 1, DTR_LOW_DROP_CONN = 2, ESC_MIN_PAUSE_MS = 1e3, ESC_MAX_DELAY_MS = 200, CMDLINE_BUF_SIZE = 256, SEND_BUF_SIZE = 512, SEND_BUF_MAX_IDLE_TIME_MS = 5, RE_WS_ADDR = /^ws[s]?:\/\//i, text_encoder = new TextEncoder(), text_decoder = new TextDecoder();
function Modem(bus, options) {
  this.bus = bus, this.uart = options.uart, this.cli_buffer = new Uint8Array(CMDLINE_BUF_SIZE), this.destroyed = !1, this.dtr_state = !1, this.rts_state = !1, this.sreg = new Uint8Array(6), this.in_data_mode = !1, this.data_mode_send_buffer = new Uint8Array(SEND_BUF_SIZE), this.data_mode_send_cursor = 0, this.data_mode_send_timer = null, this.data_mode_esc_timer = null, this.phonebook = options.phonebook || {}, this.socket = null, this.reset(), this.bus.register(`serial${this.uart}-data-terminal-ready-output`, this.uart_dtr_changed, this), this.bus.register(`serial${this.uart}-request-to-send-output`, this.uart_rts_changed, this), this.bus.register(`serial${this.uart}-output-byte`, this.uart_byte_received, this);
}
Modem.prototype.initialize = function() {
  this.uart_set_dsr(!0), this.uart_set_cts(!0), this.uart_set_ring(!1), this.uart_set_dcd(!1), `${this.uart}`, 33554432;
};
Modem.prototype.destroy = function() {
  this.destroyed = !0, this.bus.unregister(`serial${this.uart}-data-terminal-ready-output`, this.uart_dtr_changed), this.bus.unregister(`serial${this.uart}-request-to-send-output`, this.uart_rts_changed), this.bus.unregister(`serial${this.uart}-output-byte`, this.uart_byte_received), this.cancel_data_mode_send_timer(), this.cancel_data_mode_esc_timer(), this.socket && this.socket.close();
};
Modem.prototype.cancel_data_mode_send_timer = function() {
  this.data_mode_send_timer !== null && (clearTimeout(this.data_mode_send_timer), this.data_mode_send_timer = null);
};
Modem.prototype.cancel_data_mode_esc_timer = function() {
  this.data_mode_esc_timer !== null && (clearTimeout(this.data_mode_esc_timer), this.data_mode_esc_timer = null);
};
Modem.prototype.reset = function() {
  this.do_echo = !0, this.cli_cursor = 0, this.cli_overflow = !1, this.resp_suppress = !1, this.resp_verbose = !0, this.use_rtscts_flowctrl = !0, this.use_tone_dialling = !1, this.dcd_always_on = !1, this.dtr_low_behaviour = DTR_LOW_DROP_CONN, this.uart_recv_tm = 0, this.data_mode_esc_count = 0, this.reset_on_disconnect = !1, this.sreg[SREG_AUTOANSWER_CNT] = 0, this.sreg[SREG_RING_CNT] = 0, this.sreg[SREG_ESC] = 43, this.sreg[SREG_CR] = 13, this.sreg[SREG_LF] = 10, this.sreg[SREG_BS] = 8;
};
Modem.prototype.uart_set_dcd = function(dcd_state) {
  `${dcd_state}`, 33554432, this.bus.send(`serial${this.uart}-carrier-detect-input`, dcd_state);
};
Modem.prototype.uart_set_ring = function(ring_state) {
  `${ring_state}`, 33554432, this.bus.send(`serial${this.uart}-ring-indicator-input`, ring_state);
};
Modem.prototype.uart_set_dsr = function(dsr_state) {
  `${dsr_state}`, 33554432, this.bus.send(`serial${this.uart}-data-set-ready-input`, dsr_state);
};
Modem.prototype.uart_set_cts = function(cts_state) {
  `${cts_state}`, 33554432, this.bus.send(`serial${this.uart}-clear-to-send-input`, cts_state);
};
Modem.prototype.uart_write_byte = function(data) {
  this.bus.send(`serial${this.uart}-input`, data);
};
Modem.prototype.uart_write = function(str) {
  for (let ch of text_encoder.encode(str))
    this.uart_write_byte(ch);
};
Modem.prototype.uart_dtr_changed = function(dtr_state) {
  dtr_state = !!dtr_state, this.dtr_state !== dtr_state && (`${dtr_state}`, 33554432, this.dtr_state = dtr_state, this.socket && !dtr_state && (this.dtr_low_behaviour === DTR_LOW_KEEP_CONN ? (this.enter_cli_mode(), this.cli_write_response_code(AT_RESP_OK)) : this.dtr_low_behaviour === DTR_LOW_DROP_CONN && this.socket.close()));
};
Modem.prototype.uart_rts_changed = function(rts_state) {
  rts_state = !!rts_state, this.rts_state !== rts_state && (`${rts_state}`, 33554432, this.rts_state = rts_state);
};
Modem.prototype.uart_byte_received = function(data) {
  this.cancel_data_mode_esc_timer(), this.in_data_mode ? this.data_mode_uart_recv(data) : this.cli_mode_uart_recv(data);
};
Modem.prototype.enter_cli_mode = function() {
  this.in_data_mode && (33554432, this.in_data_mode = !1, this.cancel_data_mode_esc_timer(), this.cancel_data_mode_send_timer(), this.data_mode_flush(), this.uart_set_dsr(!0), this.uart_set_cts(!0), this.uart_set_ring(!1), this.dcd_always_on || this.uart_set_dcd(this.socket !== null));
};
Modem.prototype.enter_data_mode = function() {
  this.in_data_mode || (33554432, this.in_data_mode = !0, this.data_mode_send_cursor = 0, this.uart_set_ring(!1), this.dcd_always_on || this.uart_set_dcd(!0));
};
Modem.prototype.flush_escape_buffer = function() {
  for (; this.data_mode_esc_count > 0; this.data_mode_esc_count--)
    this.in_data_mode ? this.data_mode_send(this.sreg[SREG_ESC]) : this.uart_write_byte(this.sreg[SREG_ESC]);
};
Modem.prototype.data_mode_send = function(data) {
  this.socket && (this.cancel_data_mode_send_timer(), this.data_mode_send_buffer[this.data_mode_send_cursor++] = data, this.data_mode_send_cursor === this.data_mode_send_buffer.byteLength ? this.data_mode_flush() : this.data_mode_send_timer = setTimeout(() => {
    this.data_mode_flush();
  }, SEND_BUF_MAX_IDLE_TIME_MS));
};
Modem.prototype.data_mode_flush = function() {
  this.data_mode_send_cursor && this.socket && this.socket.readyState === WebSocket.OPEN && (this.data_mode_send_cursor === this.data_mode_send_buffer.byteLength ? this.socket.send(this.data_mode_send_buffer) : this.socket.send(this.data_mode_send_buffer.subarray(0, this.data_mode_send_cursor))), this.data_mode_send_cursor = 0;
};
Modem.prototype.data_mode_uart_recv = function(uart_byte) {
  uart_byte === this.sreg[SREG_ESC] && this.data_mode_esc_count < 3 && (this.data_mode_esc_count > 0 || performance.now() - this.uart_recv_tm > ESC_MIN_PAUSE_MS) ? ++this.data_mode_esc_count < 3 ? this.data_mode_esc_timer = setTimeout(() => {
    this.data_mode_esc_timer = null, this.flush_escape_buffer();
  }, ESC_MAX_DELAY_MS) : this.data_mode_esc_timer = setTimeout(() => {
    this.data_mode_esc_timer = null, this.enter_cli_mode(), this.flush_escape_buffer(), this.cli_write_response_code(AT_RESP_OK);
  }, ESC_MIN_PAUSE_MS) : (this.uart_recv_tm = performance.now(), this.flush_escape_buffer(), this.data_mode_send(uart_byte));
};
Modem.prototype.cli_mode_uart_recv = function(uart_byte) {
  switch (this.do_echo && (this.uart_write_byte(uart_byte), uart_byte === this.sreg[SREG_BS] && (this.uart_write_byte(ASCII_WS), this.uart_write_byte(this.sreg[SREG_BS]))), uart_byte) {
    case this.sreg[SREG_BS]:
      this.cli_cursor > 0 && this.cli_cursor--;
      break;
    case this.sreg[SREG_CR]:
      if (this.cli_overflow) {
        let data = text_decoder.decode(this.cli_buffer.buffer);
        `${data}`, 33554432, this.cli_overflow = !1;
      } else
        this.cli_exec(text_decoder.decode(this.cli_buffer.slice(0, this.cli_cursor)).replace(/\s/g, ""));
      this.cli_cursor = 0;
      break;
    case this.sreg[SREG_LF]:
      break;
    default:
      this.cli_cursor < this.cli_buffer.length ? this.cli_buffer[this.cli_cursor++] = uart_byte : (this.cli_overflow = !0, this.uart_write_byte(ASCII_BEL));
      break;
  }
};
Modem.prototype.cli_decode_arg = function(cmd_spec, arg) {
  if (arg === void 0) {
    if (cmd_spec.length)
      return cmd_spec.length > 2 ? cmd_spec[2] : !1;
  } else if (cmd_spec.length < 2 || arg < cmd_spec[0] || arg > cmd_spec[1])
    return !1;
  return arg;
};
Modem.prototype.cli_translate_dial_address = function(dial_address, use_wss_protocol) {
  let ws_address;
  if (dial_address in this.phonebook)
    ws_address = this.phonebook[dial_address];
  else if (dial_address.length) {
    let m = dial_address.match(/(\d{1,3})[^\d]*(\d{1,3})[^\d]*(\d{1,3})[^\d]*(\d{1,3})[^\d]*(\d{0,5})/);
    if (m) {
      let num = (index, limit) => {
        if (m[index].length) {
          let n = Number(m[index]);
          return n < limit ? n : -1;
        }
      }, n1 = num(1, 256), n2 = num(2, 256), n3 = num(3, 256), n4 = num(4, 256), n5 = num(5, 65536);
      n1 >= 0 && n2 >= 0 && n3 >= 0 && n4 >= 0 && (n5 === void 0 || n5 >= 0) && (ws_address = n5 === void 0 ? `${n1}.${n2}.${n3}.${n4}` : `${n1}.${n2}.${n3}.${n4}:${n5}`);
    }
    ws_address === void 0 && (ws_address = dial_address), RE_WS_ADDR.test(ws_address) || (ws_address = (use_wss_protocol ? "wss://" : "ws://") + ws_address);
  }
  return ws_address;
};
Modem.prototype.cli_exec_dial = function(dial_address, offset) {
  let enter_data_mode = !0, use_wss_protocol = this.use_tone_dialling, index_semi = dial_address.lastIndexOf(";");
  if (index_semi >= 0 && (enter_data_mode = !1, dial_address = dial_address.substring(0, index_semi)), offset < dial_address.length) {
    let dial_method = dial_address[offset].toUpperCase();
    (dial_method === "T" || dial_method === "P") && (offset++, use_wss_protocol = dial_method === "T");
  }
  if (offset < dial_address.length && dial_address[offset] === '"') {
    offset++;
    let index_quot = dial_address.indexOf('"', offset);
    index_quot >= 0 && (dial_address = dial_address.substring(0, index_quot));
  }
  dial_address = dial_address.substring(offset);
  let ws_address = this.cli_translate_dial_address(dial_address, use_wss_protocol);
  if (ws_address === void 0) {
    `${dial_address}`, 33554432, this.cli_write_response_code(AT_RESP_ERROR);
    return;
  }
  `${ws_address}`, 33554432;
  try {
    this.socket = new WebSocket(ws_address);
  } catch {
    `${ws_address}`, 33554432, this.cli_write_response_code(AT_RESP_ERROR);
    return;
  }
  this.socket.binaryType = "arraybuffer", this.socket.addEventListener("open", (event) => {
    enter_data_mode ? (this.enter_data_mode(), this.cli_write_response_code(AT_RESP_CONNECT)) : this.cli_write_response_code(AT_RESP_OK);
  }), this.socket.addEventListener("message", (event) => {
    if (this.in_data_mode && (!this.use_rtscts_flowctrl || this.rts_state)) {
      let bytes = new Uint8Array(event.data);
      for (let i = 0; i < event.data.byteLength; i++)
        this.uart_write_byte(bytes[i]);
    }
  }), this.socket.addEventListener("close", (event) => {
    this.socket = null, this.destroyed || (this.enter_cli_mode(), this.reset_on_disconnect && (this.reset(), this.reset_on_disconnect = !1), this.cli_write_response_code(AT_RESP_NO_CARRIER));
  });
};
Modem.prototype.cli_exec = function(cmdline) {
  let length = cmdline.length;
  if (length === 0) {
    33554432, this.socket && this.socket.readyState === WebSocket.CONNECTING ? this.socket.close() : this.cli_write_response_code(AT_RESP_OK);
    return;
  }
  let offset = cmdline.search(/(at|AT)/);
  if (offset < 0) {
    `${cmdline}`, 33554432;
    return;
  }
  offset += 2;
  let decode_uint = () => {
    let start_offset = offset, acc = 0;
    for (; offset < length; ) {
      let digit = cmdline.charCodeAt(offset) - ASCII_ZERO;
      if (digit < 0 || digit > 9)
        break;
      acc = acc * 10 + digit, offset++;
    }
    return offset === start_offset ? void 0 : acc;
  };
  `${cmdline}`, 33554432;
  let response_code = !0;
  for (; offset < length && response_code === !0; ) {
    let cmd = cmdline[offset++].toUpperCase();
    if (offset < length && cmd === "&" && (cmd += cmdline[offset++].toUpperCase()), !(cmd in AT_COMMANDS)) {
      `${cmd}`, 33554432, response_code = AT_RESP_ERROR;
      break;
    }
    let cmd_spec = AT_COMMANDS[cmd], arg;
    if (cmd_spec !== "custom" && (arg = this.cli_decode_arg(cmd_spec, decode_uint()), arg === !1)) {
      `${cmd}`, 33554432, response_code = AT_RESP_ERROR;
      break;
    }
    switch (arg !== void 0 ? (`${cmd}${arg}`, 33554432, void 0) : (`${cmd}`, 33554432, void 0), cmd) {
      case "D":
        this.socket ? response_code = AT_RESP_ERROR : (this.cli_exec_dial(cmdline, offset), response_code = !1);
        break;
      case "E":
        this.do_echo = arg === 1;
        break;
      case "H":
        this.socket ? (this.socket.close(), response_code = !1) : response_code = AT_RESP_ERROR;
        break;
      case "I":
        this.cli_write_info_text("V86 Modem Emulation");
        break;
      case "L":
        break;
      case "M":
        break;
      case "O":
        this.socket ? (this.enter_data_mode(), response_code = AT_RESP_CONNECT) : response_code = AT_RESP_ERROR;
        break;
      case "P":
        this.use_tone_dialling = !1;
        break;
      case "Q":
        this.resp_suppress = arg === 1;
        break;
      case "S":
        if (offset < length && cmdline[offset] === "?")
          offset++, this.cli_write_info_text(this.sreg[arg].toString().padStart(3, "0"));
        else if (offset < length && cmdline[offset] === "=") {
          offset++;
          let val = decode_uint();
          val !== void 0 && val < 256 ? this.sreg[arg] = val : response_code = AT_RESP_ERROR;
        } else
          response_code = AT_RESP_ERROR;
        break;
      case "T":
        this.use_tone_dialling = !0;
        break;
      case "V":
        this.resp_verbose = arg === 1;
        break;
      case "X":
        break;
      case "Z":
      // Z[0]: Reset to default configuration
      case "&F":
        this.socket ? (this.reset_on_disconnect = !0, this.socket.close(), response_code = !1) : this.reset();
        break;
      case "&C":
        this.dcd_always_on = arg === 0, this.dcd_always_on ? this.uart_set_dcd(!0) : this.uart_set_dcd(this.socket !== null);
        break;
      case "&D":
        this.dtr_low_behaviour = arg;
        break;
      case "&K":
        arg === 0 || arg === 3 ? this.use_rtscts_flowctrl = arg === 3 : response_code = AT_RESP_ERROR;
        break;
      default:
        `${cmd}`, 33554432, response_code = AT_RESP_ERROR;
        break;
    }
  }
  response_code === !0 ? this.cli_write_response_code(AT_RESP_OK) : typeof response_code == "number" && this.cli_write_response_code(response_code);
};
Modem.prototype.cli_write_info_text = function(text) {
  `${text}`, 33554432, this.resp_verbose && (this.uart_write_byte(this.sreg[SREG_CR]), this.uart_write_byte(this.sreg[SREG_LF])), this.uart_write(text), this.uart_write_byte(this.sreg[SREG_CR]), this.uart_write_byte(this.sreg[SREG_LF]);
};
Modem.prototype.cli_write_response_code = function(code) {
  if (!this.resp_suppress) {
    let text = AT_RESP_NAME[code in AT_RESP_NAME ? code : AT_RESP_ERROR];
    this.resp_verbose ? (`${text}`, 33554432, this.uart_write_byte(this.sreg[SREG_CR]), this.uart_write_byte(this.sreg[SREG_LF]), this.uart_write(text), this.uart_write_byte(this.sreg[SREG_CR]), this.uart_write_byte(this.sreg[SREG_LF])) : (`${code}${text}`, 33554432, this.uart_write(code.toString()), this.uart_write_byte(this.sreg[SREG_CR]));
  }
};

// src/browser/starter.js
function V86(options) {
  typeof options.log_level == "number" && set_log_level(options.log_level), this.cpu_is_running = !1, this.cpu_exception_hook = function(n) {
  }, options.microtick && (v86.microtick = options.microtick);
  let bus = Bus.create();
  this.bus = bus[0], this.emulator_bus = bus[1];
  var cpu, wasm_memory;
  let wasm_table = new WebAssembly.Table({ element: "anyfunc", initial: WASM_TABLE_SIZE + WASM_TABLE_OFFSET }), waits_for_ram = !!(options.ram_store && options.ram_store.wait), suspending = (f) => waits_for_ram ? new WebAssembly.Suspending(f) : f, when_ready = (copies, value, write) => {
    let pending = copies ? cpu.guest_memory_pending(copies, value) : null;
    return pending ? pending.then(() => when_ready(copies, value, write)) : write();
  }, port_write = (write) => suspending(waits_for_ram ? (addr, value) => when_ready(cpu.io.ports[addr].copies_guest_memory, value, () => write(addr, value)) : write), mmap_write = (write) => suspending(waits_for_ram ? (addr, ...value) => when_ready(cpu.io.mmap_copies_guest_memory(addr), value[0], () => write(addr, ...value)) : write), wasm_shared_funcs = {
    cpu_exception_hook: (n) => this.cpu_exception_hook(n),
    run_hardware_timers: function(a, t) {
      return cpu.run_hardware_timers(a, t);
    },
    cpu_event_halt: () => {
      this.emulator_bus.send("cpu-event-halt");
    },
    abort: function() {
    },
    microtick: v86.microtick,
    get_rand_int: function() {
      return get_rand_int();
    },
    stop_idling: function() {
      return cpu.stop_idling();
    },
    io_port_read8: function(addr) {
      return cpu.io.port_read8(addr);
    },
    io_port_read16: function(addr) {
      return cpu.io.port_read16(addr);
    },
    io_port_read32: function(addr) {
      return cpu.io.port_read32(addr);
    },
    io_port_write8: port_write((addr, value) => {
      cpu.io.port_write8(addr, value);
    }),
    io_port_write16: port_write((addr, value) => {
      cpu.io.port_write16(addr, value);
    }),
    io_port_write32: port_write((addr, value) => {
      cpu.io.port_write32(addr, value);
    }),
    mmap_read8: function(addr) {
      return cpu.mmap_read8(addr);
    },
    mmap_read32: function(addr) {
      return cpu.mmap_read32(addr);
    },
    mmap_write8: mmap_write((addr, value) => {
      cpu.mmap_write8(addr, value);
    }),
    mmap_write16: mmap_write((addr, value) => {
      cpu.mmap_write16(addr, value);
    }),
    mmap_write32: mmap_write((addr, value) => {
      cpu.mmap_write32(addr, value);
    }),
    mmap_write64: mmap_write((addr, value0, value1) => {
      cpu.mmap_write64(addr, value0, value1);
    }),
    mmap_write128: mmap_write((addr, value0, value1, value2, value3) => {
      cpu.mmap_write128(addr, value0, value1, value2, value3);
    }),
    // Paged guest RAM (options.ram_store, see src/rust/cpu/ram.rs)
    ram_load: (page, ptr) => +options.ram_store.load(page, new Uint8Array(wasm_memory.buffer, ptr, 4096)),
    ram_store: (page, ptr) => options.ram_store.store(page, new Uint8Array(wasm_memory.buffer, ptr, 4096)),
    // A store that is filled while the guest runs (options.ram_store.pending and wait):
    // guest execution waits for a page with its WebAssembly stack suspended
    ram_pending: (page) => +options.ram_store.pending(page),
    ram_await: suspending((page) => {
      if (!waits_for_ram) throw new Error("This host cannot wait for guest memory");
      return options.ram_store.wait(page);
    }),
    ram_unavailable: (page) => {
      throw new Error("Page " + page + " of guest memory was needed by a device before the store had it");
    },
    log_from_wasm: function(offset, len) {
      let str = read_sized_string_from_mem(wasm_memory, offset, len);
      2;
    },
    console_log_from_wasm: function(offset, len) {
      let str = read_sized_string_from_mem(wasm_memory, offset, len);
      console.error(str);
    },
    dbg_trace_from_wasm: function() {
      2;
    },
    codegen_finalize: (wasm_table_index, start, state_flags, ptr, len) => cpu.codegen_finalize(wasm_table_index, start, state_flags, ptr, len),
    // The entry points and the blocks of the module that the host has for a page: how
    // many of each, the entry points in the high half, and the offsets themselves at
    // `out` if `max` of them fit there
    jit_known_unit: (key_low, key_high, out, max) => {
      let known = options.jit_modules && options.jit_modules.known_unit(key_low >>> 0, key_high >>> 0);
      if (!known)
        return 0;
      let { entry_points, blocks } = known;
      if (entry_points.length + blocks.length <= max) {
        let offsets = new Uint16Array(wasm_memory.buffer, out, entry_points.length + blocks.length);
        offsets.set(entry_points), offsets.set(blocks, entry_points.length);
      }
      return entry_points.length << 16 | blocks.length;
    },
    jit_clear_func: (wasm_table_index) => cpu.jit_clear_func(wasm_table_index),
    jit_clear_all_funcs: () => cpu.jit_clear_all_funcs(),
    __indirect_function_table: wasm_table
  }, wasm_fn = options.wasm_fn;
  wasm_fn || (wasm_fn = (env) => new Promise((resolve) => {
    let v86_bin = "v86.wasm", v86_bin_fallback = "v86-fallback.wasm";
    options.wasm_path ? (v86_bin = options.wasm_path, v86_bin_fallback = v86_bin.replace("v86.wasm", "v86-fallback.wasm")) : typeof window > "u" && typeof __dirname == "string" ? (v86_bin = __dirname + "/" + v86_bin, v86_bin_fallback = __dirname + "/" + v86_bin_fallback) : (v86_bin = "build/" + v86_bin, v86_bin_fallback = "build/" + v86_bin_fallback), load_file(v86_bin, {
      done: async (bytes) => {
        try {
          let { instance } = await WebAssembly.instantiate(bytes, env);
          this.wasm_source = bytes, resolve(instance.exports);
        } catch {
          load_file(v86_bin_fallback, {
            done: async (bytes2) => {
              let { instance } = await WebAssembly.instantiate(bytes2, env);
              this.wasm_source = bytes2, resolve(instance.exports);
            }
          });
        }
      },
      progress: (e) => {
        this.emulator_bus.send("download-progress", {
          file_index: 0,
          file_count: 1,
          file_name: v86_bin,
          lengthComputable: e.lengthComputable,
          total: e.total,
          loaded: e.loaded
        });
      }
    });
  })), wasm_fn({ env: wasm_shared_funcs }).then((exports) => {
    wasm_memory = exports.memory, exports.rust_init();
    let emulator = this.v86 = new v86(this.emulator_bus, { exports, wasm_table });
    return cpu = emulator.cpu, options.yield && (emulator.yield = (t, tick) => options.yield(t, () => emulator.yield_callback(tick))), options.yield || this.bus.register("acpi-power-off", () => this.stop(), this), this.continue_init(emulator, options);
  }).catch((error) => this.load_failed(error)), this.zstd_worker = null, this.zstd_worker_request_id = 0;
}
V86.prototype.load_failed = function(error) {
  this.emulator_bus.send("emulator-load-failed", error);
};
V86.prototype.continue_init = async function(emulator, options) {
  this.bus.register("emulator-stopped", function() {
    this.cpu_is_running = !1, this.screen_adapter.pause();
  }, this), this.bus.register("emulator-started", function() {
    this.cpu_is_running = !0, this.screen_adapter.continue();
  }, this);
  var settings = {};
  let boot_order = options.boot_order ? options.boot_order : options.fda ? BOOT_ORDER_FD_FIRST : options.hda ? BOOT_ORDER_HD_FIRST : BOOT_ORDER_CD_FIRST;
  if (options.modem)
    switch (settings.modem = options.modem, options.modem.uart) {
      case 1:
        options.uart1 = !0;
        break;
      case 2:
        options.uart2 = !0;
        break;
      case 3:
        options.uart3 = !0;
        break;
    }
  settings.acpi = options.acpi, settings.disable_jit = options.disable_jit, settings.jit_modules = options.jit_modules, settings.load_devices = !0, settings.memory_size = options.memory_size || 64 * 1024 * 1024, settings.memory_pool_size = options.memory_pool_size, settings.ram_store = options.ram_store, settings.cpu_count = options.cpu_count || 1, settings.vga_memory_size = options.vga_memory_size || 8 * 1024 * 1024, settings.boot_order = boot_order, settings.fastboot = options.fastboot || !1, settings.bootmenu = options.bootmenu || !1, settings.fda = void 0, settings.fdb = void 0, settings.uart1 = options.uart1, settings.uart2 = options.uart2, settings.uart3 = options.uart3, settings.parallel1 = options.parallel1, settings.cmdline = options.cmdline, settings.preserve_mac_from_state_image = options.preserve_mac_from_state_image, settings.mac_address_translation = options.mac_address_translation, settings.cpuid_level = options.cpuid_level, settings.virtio_balloon = options.virtio_balloon, settings.virtio_console = !!options.virtio_console;
  let relay_url = options.network_relay_url || options.net_device && options.net_device.relay_url;
  options.network_adapter ? this.network_adapter = options.network_adapter(this.bus) : relay_url && (relay_url === "fetch" ? this.network_adapter = new FetchNetworkAdapter(this.bus, options.net_device) : relay_url === "inbrowser" ? this.network_adapter = new InBrowserNetworkAdapter(this.bus, options.net_device) : relay_url.startsWith("wisp://") || relay_url.startsWith("wisps://") ? this.network_adapter = new WispNetworkAdapter(relay_url, this.bus, options.net_device) : this.network_adapter = new NetworkAdapter(relay_url, this.bus)), settings.net_device = Object.assign({ type: "ne2k" }, options.net_device);
  let screen_options = options.screen || {};
  options.screen_container && (screen_options.container = options.screen_container), options.disable_keyboard || (this.keyboard_adapter = new KeyboardAdapter(this.bus)), options.disable_mouse || (this.mouse_adapter = new MouseAdapter(this.bus, screen_options.container)), this.absolute_pointer_enabled = !1, this.bus.register("vmware-absolute-mouse", function(enabled) {
    enabled && !this.absolute_pointer_enabled && typeof document < "u" && document.pointerLockElement && document.exitPointerLock(), this.absolute_pointer_enabled = enabled;
  }, this);
  let fill_screen_buffer = () => this.v86.cpu.devices.vga && this.v86.cpu.devices.vga.screen_fill_buffer();
  if (options.screen_adapter ? this.screen_adapter = options.screen_adapter(fill_screen_buffer) : screen_options.container ? this.screen_adapter = new ScreenAdapter(screen_options, () => this.v86.cpu.devices.vga && this.v86.cpu.devices.vga.screen_fill_buffer()) : screen_options.ansi ? this.screen_adapter = new ANSIScreenAdapter(screen_options) : this.screen_adapter = new DummyScreenAdapter(screen_options), settings.screen = this.screen_adapter, settings.screen_options = screen_options, settings.serial_console = options.serial_console || { type: "none" }, options.serial_container_xtermjs ? (settings.serial_console.type = "xtermjs", settings.serial_console.container = options.serial_container_xtermjs) : options.serial_container && (settings.serial_console.type = "textarea", settings.serial_console.container = options.serial_container), settings.serial_console?.type === "xtermjs") {
    let xterm_lib = settings.serial_console.xterm_lib || window.Terminal;
    this.serial_adapter = new SerialAdapterXtermJS(settings.serial_console.container, this.bus, xterm_lib);
  } else settings.serial_console?.type === "textarea" && (this.serial_adapter = new SerialAdapter(settings.serial_console.container, this.bus));
  let virtio_console_settings = options.virtio_console && typeof options.virtio_console == "boolean" ? { type: "none" } : options.virtio_console;
  if (virtio_console_settings?.type === "xtermjs") {
    let xterm_lib = virtio_console_settings.xterm_lib || window.Terminal;
    this.virtio_console_adapter = new VirtioConsoleAdapterXtermJS(virtio_console_settings.container, this.bus, xterm_lib);
  } else virtio_console_settings?.type === "textarea" && (this.virtio_console_adapter = new VirtioConsoleAdapter(virtio_console_settings.container, this.bus));
  settings.modem && (this.modem = new Modem(this.bus, settings.modem)), options.disable_speaker || (this.speaker_adapter = new SpeakerAdapter(this.bus));
  function put_on_settings(name, buffer) {
    switch (name) {
      case "hda":
        settings.hda = buffer;
        break;
      case "hdb":
        settings.hdb = buffer;
        break;
      case "cdrom":
        settings.cdrom = buffer;
        break;
      case "fda":
        settings.fda = buffer;
        break;
      case "fdb":
        settings.fdb = buffer;
        break;
      case "multiboot":
        settings.multiboot = buffer.buffer;
        break;
      case "bzimage":
        settings.bzimage = buffer.buffer;
        break;
      case "initrd":
        settings.initrd = buffer.buffer;
        break;
      case "bios":
        settings.bios = buffer.buffer;
        break;
      case "vga_bios":
        settings.vga_bios = buffer.buffer;
        break;
      case "initial_state":
        settings.initial_state = buffer.buffer;
        break;
      case "fs9p_json":
        settings.fs9p_json = buffer;
        break;
      case "ahci0":
      case "ahci1":
      case "ahci2":
      case "ahci3":
        settings.ahci_disks[+name[4]] = buffer;
        break;
      default:
    }
  }
  var files_to_load = [];
  let add_file = (name, file) => {
    if (file) {
      if (file.get && file.set && file.load) {
        files_to_load.push({
          name,
          loadable: file
        });
        return;
      }
      (name === "bios" || name === "vga_bios" || name === "initial_state" || name === "multiboot" || name === "bzimage" || name === "initrd") && (file.async = !1), (name === "fda" || name === "fdb") && (file.async = !1), file.url && !file.async ? files_to_load.push({
        name,
        url: file.url,
        size: file.size
      }) : files_to_load.push({
        name,
        loadable: buffer_from_object(file, this.zstd_decompress_worker.bind(this))
      });
    }
  };
  if (options.state && console.warn("Warning: Unknown option 'state'. Did you mean 'initial_state'?"), add_file("bios", options.bios), add_file("vga_bios", options.vga_bios), add_file("cdrom", options.cdrom), add_file("hda", options.hda), add_file("hdb", options.hdb), add_file("fda", options.fda), add_file("fdb", options.fdb), add_file("initial_state", options.initial_state), add_file("multiboot", options.multiboot), add_file("bzimage", options.bzimage), add_file("initrd", options.initrd), settings.ahci_disks = [], (options.ahci || []).forEach((disk, port) => add_file("ahci" + port, disk)), options.filesystem && options.filesystem.handle9p)
    settings.handle9p = options.filesystem.handle9p;
  else if (options.filesystem && options.filesystem.proxy_url)
    settings.proxy9p = options.filesystem.proxy_url;
  else if (options.filesystem) {
    var fs_url = options.filesystem.basefs, base_url = options.filesystem.baseurl;
    let file_storage = new MemoryFileStorage();
    if (base_url && (file_storage = new ServerFileStorageWrapper(file_storage, base_url, this.zstd_decompress.bind(this))), settings.fs9p = this.fs9p = new FS(file_storage), fs_url) {
      var size;
      typeof fs_url == "object" && (size = fs_url.size, fs_url = fs_url.url), files_to_load.push({
        name: "fs9p_json",
        url: fs_url,
        size,
        as_json: !0
      });
    }
  }
  var starter = this, total = files_to_load.length, cont = function(index) {
    if (index === total) {
      setTimeout(() => done.call(this).catch((error) => this.load_failed(error)), 0);
      return;
    }
    var f = files_to_load[index];
    f.loadable ? (f.loadable.onload = function(e) {
      put_on_settings.call(this, f.name, f.loadable), cont(index + 1);
    }.bind(this), f.loadable.load()) : load_file(f.url, {
      done: function(result) {
        f.url.endsWith(".zst") && f.name !== "initial_state" && (f.size, result = this.zstd_decompress(f.size, new Uint8Array(result))), put_on_settings.call(this, f.name, f.as_json ? result : new SyncBuffer(result)), cont(index + 1);
      }.bind(this),
      progress: function(e) {
        e.target.status === 200 ? starter.emulator_bus.send("download-progress", {
          file_index: index,
          file_count: total,
          file_name: f.url,
          lengthComputable: e.lengthComputable,
          total: e.total || f.size,
          loaded: e.loaded
        }) : starter.emulator_bus.send("download-error", {
          file_index: index,
          file_count: total,
          file_name: f.url,
          request: e.target
        });
      },
      as_json: f.as_json
    });
  }.bind(this);
  cont(0);
  async function done() {
    if (settings.fs9p && settings.fs9p_json) {
      if (settings.initial_state)
        ;
      else if (settings.fs9p.load_from_json(settings.fs9p_json), options.bzimage_initrd_from_filesystem) {
        let { bzimage_path, initrd_path } = this.get_bzimage_initrd_from_filesystem(settings.fs9p);
        "" + bzimage_path + initrd_path;
        let [initrd, bzimage] = await Promise.all([
          settings.fs9p.read_file(initrd_path),
          settings.fs9p.read_file(bzimage_path)
        ]);
        put_on_settings.call(this, "initrd", new SyncBuffer(initrd.buffer)), put_on_settings.call(this, "bzimage", new SyncBuffer(bzimage.buffer));
      }
    } else
      !options.bzimage_initrd_from_filesystem || settings.initial_state;
    this.serial_adapter && this.serial_adapter.show && this.serial_adapter.show(), this.virtio_console_adapter && this.virtio_console_adapter.show && this.virtio_console_adapter.show(), settings.initial_state || (settings.hda && await new Promise((resolve) => settings.hda.get_and_cache(0, 512, resolve)), settings.hdb && await new Promise((resolve) => settings.hdb.get_and_cache(0, 512, resolve))), this.v86.init(settings), this.modem && this.modem.initialize(), settings.initial_state && (emulator.restore_state(settings.initial_state), settings.initial_state = void 0), options.autostart && this.v86.run(), this.emulator_bus.send("emulator-loaded");
  }
};
V86.prototype.zstd_decompress = function(decompressed_size, src) {
  let cpu = this.v86.cpu;
  this.zstd_context, this.zstd_context = cpu.zstd_create_ctx(src.length), new Uint8Array(cpu.wasm_memory.buffer).set(src, cpu.zstd_get_src_ptr(this.zstd_context));
  let ptr = cpu.zstd_read(this.zstd_context, decompressed_size), result = cpu.wasm_memory.buffer.slice(ptr, ptr + decompressed_size);
  return cpu.zstd_read_free(ptr, decompressed_size), cpu.zstd_free_ctx(this.zstd_context), this.zstd_context = null, result;
};
V86.prototype.zstd_decompress_worker = async function(decompressed_size, src) {
  if (!this.zstd_worker) {
    let the_worker = function() {
      let wasm;
      globalThis.onmessage = function(e) {
        if (!wasm) {
          let env = Object.fromEntries([
            "cpu_exception_hook",
            "run_hardware_timers",
            "cpu_event_halt",
            "microtick",
            "get_rand_int",
            "stop_idling",
            "io_port_read8",
            "io_port_read16",
            "io_port_read32",
            "io_port_write8",
            "io_port_write16",
            "io_port_write32",
            "mmap_read8",
            "mmap_read32",
            "mmap_write8",
            "mmap_write16",
            "mmap_write32",
            "mmap_write64",
            "mmap_write128",
            "codegen_finalize",
            "jit_clear_func",
            "jit_clear_all_funcs"
          ].map((f) => [f, () => console.error("zstd worker unexpectedly called " + f)]));
          env.__indirect_function_table = new WebAssembly.Table({ element: "anyfunc", initial: 1024 }), env.abort = () => {
            throw new Error("zstd worker aborted");
          }, env.log_from_wasm = env.console_log_from_wasm = (off, len) => {
            console.log(read_sized_string_from_mem(wasm.exports.memory.buffer, off, len));
          }, env.dbg_trace_from_wasm = () => console.trace(), wasm = new WebAssembly.Instance(new WebAssembly.Module(e.data), { env });
          return;
        }
        let { src: src2, decompressed_size: decompressed_size2, id } = e.data, exports = wasm.exports, zstd_context = exports.zstd_create_ctx(src2.length);
        new Uint8Array(exports.memory.buffer).set(src2, exports.zstd_get_src_ptr(zstd_context));
        let ptr = exports.zstd_read(zstd_context, decompressed_size2), result = exports.memory.buffer.slice(ptr, ptr + decompressed_size2);
        exports.zstd_read_free(ptr, decompressed_size2), exports.zstd_free_ctx(zstd_context), postMessage({ result, id }, [result]);
      };
    }, url = URL.createObjectURL(new Blob(["(" + the_worker.toString() + ")()"], { type: "text/javascript" }));
    this.zstd_worker = new Worker(url), URL.revokeObjectURL(url), this.zstd_worker.postMessage(this.wasm_source, [this.wasm_source]);
  }
  return new Promise((resolve) => {
    let id = this.zstd_worker_request_id++, done = async (e) => {
      e.data.id === id && (this.zstd_worker.removeEventListener("message", done), e.data.result.byteLength, resolve(e.data.result));
    };
    this.zstd_worker.addEventListener("message", done), this.zstd_worker.postMessage({ src, decompressed_size, id }, [src.buffer]);
  });
};
V86.prototype.get_bzimage_initrd_from_filesystem = function(filesystem) {
  let root = (filesystem.read_dir("/") || []).map((x) => "/" + x), boot = (filesystem.read_dir("/boot/") || []).map((x) => "/boot/" + x), initrd_path, bzimage_path;
  for (let f of [].concat(root, boot)) {
    let old = /old/i.test(f) || /fallback/i.test(f), is_bzimage = /vmlinuz/i.test(f) || /bzimage/i.test(f), is_initrd = /initrd/i.test(f) || /initramfs/i.test(f);
    is_bzimage && (!bzimage_path || !old) && (bzimage_path = f), is_initrd && (!initrd_path || !old) && (initrd_path = f);
  }
  return (!initrd_path || !bzimage_path) && (console.log("Failed to find bzimage or initrd in filesystem. Files:"), console.log(root.join(" ")), console.log(boot.join(" "))), { initrd_path, bzimage_path };
};
V86.prototype.run = async function() {
  this.v86.run();
};
V86.prototype.stop = async function() {
  this.cpu_is_running && await new Promise((resolve) => {
    let listener = () => {
      this.remove_listener("emulator-stopped", listener), resolve();
    };
    this.add_listener("emulator-stopped", listener), this.v86.stop();
  });
};
V86.prototype.destroy = async function() {
  await this.stop(), this.v86.destroy(), this.keyboard_adapter && this.keyboard_adapter.destroy(), this.network_adapter && this.network_adapter.destroy(), this.mouse_adapter && this.mouse_adapter.destroy(), this.screen_adapter && this.screen_adapter.destroy(), this.serial_adapter && this.serial_adapter.destroy(), this.speaker_adapter && this.speaker_adapter.destroy(), this.virtio_console_adapter && this.virtio_console_adapter.destroy(), this.modem && this.modem.destroy();
};
V86.prototype.restart = function() {
  this.v86.restart();
};
V86.prototype.add_listener = function(event, listener) {
  this.bus.register(event, listener, this);
};
V86.prototype.remove_listener = function(event, listener) {
  this.bus.unregister(event, listener);
};
V86.prototype.restore_state = async function(state) {
  arguments.length, this.v86.restore_state(state);
};
V86.prototype.save_state = async function() {
  return arguments.length, this.v86.save_state();
};
V86.prototype.get_instruction_counter = function() {
  return this.v86 ? this.v86.cpu.instruction_counter[0] >>> 0 : 0;
};
V86.prototype.is_running = function() {
  return this.cpu_is_running;
};
V86.prototype.set_fda = async function(file) {
  let fda = this.v86.cpu.devices.fdc.drives[0];
  if (file.url && !file.async)
    await new Promise((resolve) => {
      load_file(file.url, {
        done: (result) => {
          fda.insert_disk(new SyncBuffer(result)), resolve();
        }
      });
    });
  else {
    let image = buffer_from_object(file, this.zstd_decompress_worker.bind(this));
    image.onload = () => {
      fda.insert_disk(image);
    }, await image.load();
  }
};
V86.prototype.set_fdb = async function(file) {
  let fdb = this.v86.cpu.devices.fdc.drives[1];
  if (file.url && !file.async)
    await new Promise((resolve) => {
      load_file(file.url, {
        done: (result) => {
          fdb.insert_disk(new SyncBuffer(result)), resolve();
        }
      });
    });
  else {
    let image = buffer_from_object(file, this.zstd_decompress_worker.bind(this));
    image.onload = () => {
      fdb.insert_disk(image);
    }, await image.load();
  }
};
V86.prototype.eject_fda = function() {
  this.v86.cpu.devices.fdc.drives[0].eject_disk();
};
V86.prototype.eject_fdb = function() {
  this.v86.cpu.devices.fdc.drives[1].eject_disk();
};
V86.prototype.get_disk_fda = function() {
  return this.v86.cpu.devices.fdc.drives[0].get_buffer();
};
V86.prototype.get_disk_fdb = function() {
  return this.v86.cpu.devices.fdc.drives[1].get_buffer();
};
V86.prototype.set_cdrom = async function(file) {
  if (file.url && !file.async)
    load_file(file.url, {
      done: (result) => {
        this.v86.cpu.devices.cdrom.set_cdrom(new SyncBuffer(result));
      }
    });
  else {
    let image = buffer_from_object(file, this.zstd_decompress_worker.bind(this));
    image.onload = () => {
      this.v86.cpu.devices.cdrom.set_cdrom(image);
    }, await image.load();
  }
};
V86.prototype.eject_cdrom = function() {
  this.v86.cpu.devices.cdrom.eject();
};
V86.prototype.keyboard_send_scancodes = async function(codes, delay) {
  for (var i = 0; i < codes.length; i++)
    this.bus.send("keyboard-code", codes[i]), delay && await new Promise((resolve) => setTimeout(resolve, delay));
};
V86.prototype.keyboard_send_keys = async function(codes, delay) {
  for (var i = 0; i < codes.length; i++)
    this.keyboard_adapter.simulate_press(codes[i]), delay && await new Promise((resolve) => setTimeout(resolve, delay));
};
V86.prototype.keyboard_send_text = async function(string, delay) {
  for (var i = 0; i < string.length; i++)
    this.keyboard_adapter.simulate_char(string[i]), delay && await new Promise((resolve) => setTimeout(resolve, delay));
};
V86.prototype.screen_make_screenshot = function() {
  return this.screen_adapter ? this.screen_adapter.make_screenshot() : null;
};
V86.prototype.screen_set_scale = function(sx, sy) {
  this.screen_adapter && this.screen_adapter.set_scale(sx, sy);
};
V86.prototype.screen_go_fullscreen = function() {
  if (this.screen_adapter) {
    var elem = document.getElementById("screen_container");
    if (elem) {
      var fn = elem.requestFullScreen || elem.webkitRequestFullscreen || elem.mozRequestFullScreen || elem.msRequestFullScreen;
      if (fn) {
        fn.call(elem);
        var focus_element = document.getElementsByClassName("phone_keyboard")[0];
        focus_element && focus_element.focus();
      }
      try {
        navigator.keyboard.lock();
      } catch {
      }
      this.lock_mouse();
    }
  }
};
V86.prototype.lock_mouse = async function() {
  let elem = document.body;
  try {
    await elem.requestPointerLock({
      unadjustedMovement: !0
    });
  } catch {
    await elem.requestPointerLock();
  }
};
V86.prototype.mouse_set_enabled = function(enabled) {
  this.mouse_adapter && (this.mouse_adapter.emu_enabled = enabled, this.mouse_adapter.update_cursor());
};
V86.prototype.mouse_set_status = V86.prototype.mouse_set_enabled;
V86.prototype.keyboard_set_enabled = function(enabled) {
  this.keyboard_adapter && (this.keyboard_adapter.emu_enabled = enabled);
};
V86.prototype.keyboard_set_status = V86.prototype.keyboard_set_enabled;
V86.prototype.serial0_send = function(data) {
  for (var i = 0; i < data.length; i++)
    this.bus.send("serial0-input", data.charCodeAt(i));
};
V86.prototype.serial_send_bytes = function(serial, data) {
  for (var i = 0; i < data.length; i++)
    this.bus.send("serial" + serial + "-input", data[i]);
};
V86.prototype.serial_set_carrier_detect = function(serial, status) {
  this.bus.send("serial" + serial + "-carrier-detect-input", status);
};
V86.prototype.serial_set_ring_indicator = function(serial, status) {
  this.bus.send("serial" + serial + "-ring-indicator-input", status);
};
V86.prototype.serial_set_data_set_ready = function(serial, status) {
  this.bus.send("serial" + serial + "-data-set-ready-input", status);
};
V86.prototype.serial_set_clear_to_send = function(serial, status) {
  this.bus.send("serial" + serial + "-clear-to-send-input", status);
};
V86.prototype.create_file = async function(file, data) {
  arguments.length;
  var fs = this.fs9p;
  if (fs) {
    var parts = file.split("/"), filename = parts[parts.length - 1], path_infos = fs.SearchPath(file), parent_id = path_infos.parentid, not_found = filename === "" || parent_id === -1;
    if (!not_found)
      await fs.CreateBinaryFile(filename, parent_id, data);
    else
      return Promise.reject(new FileNotFoundError());
  }
};
V86.prototype.read_file = async function(file) {
  arguments.length;
  var fs = this.fs9p;
  if (!fs)
    return;
  let result = await fs.read_file(file);
  return result || Promise.reject(new FileNotFoundError());
};
V86.prototype.automatically = function(steps) {
  let run = (steps2) => {
    let step = steps2[0];
    if (!step)
      return;
    let remaining_steps = steps2.slice(1);
    if (step.sleep) {
      setTimeout(() => run(remaining_steps), step.sleep * 1e3);
      return;
    }
    if (step.vga_text) {
      this.wait_until_vga_screen_contains(step.vga_text).then(() => run(remaining_steps));
      return;
    }
    if (step.keyboard_send) {
      Array.isArray(step.keyboard_send) ? this.keyboard_send_scancodes(step.keyboard_send) : (step.keyboard_send, this.keyboard_send_text(step.keyboard_send)), run(remaining_steps);
      return;
    }
    if (step.call) {
      step.call(), run(remaining_steps);
      return;
    }
  };
  run(steps);
};
V86.prototype.wait_until_vga_screen_contains = async function(expected, options) {
  let match_multi = Array.isArray(expected), timeout_msec = options?.timeout_msec || 0, changed_rows = /* @__PURE__ */ new Set(), screen_put_char = (args) => changed_rows.add(args[0]), contains_expected = (screen_line, pattern) => pattern.test ? pattern.test(screen_line) : screen_line.startsWith(pattern), screen_lines = [];
  this.add_listener("screen-put-char", screen_put_char);
  for (let screen_line of this.screen_adapter.get_text_screen())
    if (match_multi)
      screen_lines.push(screen_line.trimRight());
    else if (contains_expected(screen_line, expected))
      return this.remove_listener("screen-put-char", screen_put_char), !0;
  let succeeded = !1, end = timeout_msec ? performance.now() + timeout_msec : 0;
  loop: for (; !end || performance.now() < end; ) {
    if (match_multi) {
      let screen_height = screen_lines.length;
      for (; screen_height > 0 && screen_lines[screen_height - 1] === ""; )
        screen_height--;
      let screen_offset = screen_height - expected.length;
      if (screen_offset >= 0) {
        let matches = !0;
        for (let i = 0; i < expected.length && matches; i++)
          matches = contains_expected(screen_lines[screen_offset + i], expected[i]);
        if (matches) {
          succeeded = !0;
          break;
        }
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
    for (let row of changed_rows) {
      let screen_line = this.screen_adapter.get_text_row(row);
      if (match_multi)
        screen_lines[row] = screen_line.trimRight();
      else if (contains_expected(screen_line, expected)) {
        succeeded = !0;
        break loop;
      }
    }
    changed_rows.clear();
  }
  return this.remove_listener("screen-put-char", screen_put_char), succeeded;
};
V86.prototype.read_memory = function(offset, length) {
  return this.v86.cpu.read_blob(offset, length);
};
V86.prototype.write_memory = function(blob, offset) {
  this.v86.cpu.write_blob(blob, offset);
};
V86.prototype.set_serial_container_xtermjs = function(element, xterm_lib = window.Terminal) {
  this.serial_adapter && this.serial_adapter.destroy && this.serial_adapter.destroy(), this.serial_adapter = new SerialAdapterXtermJS(element, this.bus, xterm_lib), this.serial_adapter.show();
};
V86.prototype.set_virtio_console_container_xtermjs = function(element, xterm_lib = window.Terminal) {
  this.virtio_console_adapter && this.virtio_console_adapter.destroy && this.virtio_console_adapter.destroy(), this.virtio_console_adapter = new VirtioConsoleAdapterXtermJS(element, this.bus, xterm_lib), this.virtio_console_adapter.show();
};
V86.prototype.get_instruction_stats = function() {
  return stats_to_string(this.v86.cpu);
};
function FileExistsError(message) {
  this.message = message || "File already exists";
}
FileExistsError.prototype = Error.prototype;
function FileNotFoundError(message) {
  this.message = message || "File not found";
}
FileNotFoundError.prototype = Error.prototype;
typeof module < "u" && typeof module.exports < "u" ? (module.exports.V86 = V86, module.exports.STATE_VERSION = STATE_VERSION) : typeof window < "u" ? window.V86 = V86 : typeof importScripts == "function" && (self.V86 = V86);
export {
  FetchNetworkAdapter,
  STATE_VERSION,
  V86,
  fake_network_exports as fake_network
};
//# sourceMappingURL=libv86.mjs.map
