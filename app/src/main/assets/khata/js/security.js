/**
 * Smart Khata Pro - Security & PIN Lock Module
 * Uses Web Crypto PBKDF2-SHA256 with per-user random 16-byte salt (no plain-text or reversible Base64 storage).
 * Automatically upgrades legacy khata_v1 Base64 PIN hashes to PBKDF2-SHA256 upon successful unlock.
 * Supports optional Android BiometricPrompt bridge when running in Hybrid WebView wrapper.
 */
(function (root) {
  'use strict';

  function bufToHex(buffer) {
    return Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  function hexToBuf(hex) {
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
    }
    return bytes;
  }

  function legacyHashPin(pin) {
    try {
      return btoa(unescape(encodeURIComponent('khata' + pin)));
    } catch (e) {
      return '';
    }
  }

  /**
   * Hashes a 4-6 digit PIN using PBKDF2 (100,000 iterations, SHA-256) or SHA-256 fallback if PBKDF2 unavailable.
   */
  async function hashPin(pin, existingSaltHex) {
    const salt = existingSaltHex ? hexToBuf(existingSaltHex) : crypto.getRandomValues(new Uint8Array(16));
    const saltHex = bufToHex(salt);
    const enc = new TextEncoder();

    if (window.crypto && crypto.subtle) {
      try {
        const keyMaterial = await crypto.subtle.importKey(
          'raw',
          enc.encode(pin),
          { name: 'PBKDF2' },
          false,
          ['deriveBits']
        );
        const derived = await crypto.subtle.deriveBits(
          { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
          keyMaterial,
          256
        );
        return {
          mode: 'pbkdf2_sha256',
          salt: saltHex,
          hash: bufToHex(derived),
          length: pin.length
        };
      } catch (e) {
        // Fallback to salted SHA-256 via subtle if PBKDF2 fails on older WebView
        const combined = enc.encode(saltHex + ':' + pin);
        const digest = await crypto.subtle.digest('SHA-256', combined);
        return {
          mode: 'sha256',
          salt: saltHex,
          hash: bufToHex(digest),
          length: pin.length
        };
      }
    }

    // Pure JS SHA-256 fallback if running on insecure HTTP context without crypto.subtle
    return {
      mode: 'js_sha256',
      salt: saltHex,
      hash: pureSha256(saltHex + ':' + pin),
      length: pin.length
    };
  }

  async function verifyPin(pin, pinSecurity) {
    if (!pinSecurity) return { ok: false, upgrade: false };
    if (pinSecurity.mode === 'legacy_b64') {
      const ok = legacyHashPin(pin) === pinSecurity.hash;
      return { ok, upgrade: ok };
    }
    if (pinSecurity.mode === 'js_sha256') {
      return { ok: pureSha256(pinSecurity.salt + ':' + pin) === pinSecurity.hash, upgrade: false };
    }
    const candidate = await hashPin(pin, pinSecurity.salt);
    return { ok: candidate.hash === pinSecurity.hash && candidate.mode === pinSecurity.mode, upgrade: false };
  }

  function isValidPinFormat(pin) {
    return /^\d{4,6}$/.test(String(pin || ''));
  }

  function isBiometricAvailable() {
    try {
      return !!(window.KhataBridge && typeof window.KhataBridge.isBiometricAvailable === 'function' && window.KhataBridge.isBiometricAvailable());
    } catch (e) {
      return false;
    }
  }

  function requestBiometricUnlock(title, subtitle) {
    return new Promise((resolve) => {
      if (!isBiometricAvailable()) {
        resolve(false);
        return;
      }
      window.__khataBiometricCallback = (success) => {
        delete window.__khataBiometricCallback;
        resolve(!!success);
      };
      try {
        window.KhataBridge.authenticateBiometric(title || 'আয়-ব্যয় খাতা আনলক', subtitle || 'বায়োমেট্রিক দিয়ে প্রবেশ করুন');
      } catch (e) {
        delete window.__khataBiometricCallback;
        resolve(false);
      }
    });
  }

  // Minimal deterministic pure-JS SHA-256 for non-secure HTTP contexts
  function pureSha256(ascii) {
    function rightRotate(value, amount) { return (value >>> amount) | (value << (32 - amount)); }
    const mathPow = Math.pow, maxWord = mathPow(2, 32);
    let result = '', words = [], asciiBitLength = ascii.length * 8;
    const hash = [], k = [];
    let primeCounter = 0;
    const isComposite = {};
    for (let candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (mathPow(candidate, .5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }
    ascii += '\x80';
    while (ascii.length % 64 - 56) ascii += '\x00';
    for (let i = 0; i < ascii.length; i++) {
      const j = ascii.charCodeAt(i);
      words[i >> 2] |= j << ((3 - i) % 4) * 8;
    }
    words[words.length] = ((asciiBitLength / maxWord) | 0);
    words[words.length] = (asciiBitLength);
    for (let j = 0; j < words.length;) {
      const w = words.slice(j, j += 16);
      const oldHash = hash.slice(0);
      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2];
        const a = hash[0], e = hash[4];
        const temp1 = hash[7] + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) + ((e & hash[5]) ^ ((~e) & hash[6])) + k[i] + (w[i] = (i < 16) ? w[i] : (w[i - 16] + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) | 0);
        const temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash.unshift((temp1 + temp2) | 0);
        hash[4] = (hash[4] + temp1) | 0;
        hash.pop();
      }
      for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    for (let i = 0; i < 8; i++) {
      for (let j = 3; j + 1; j--) {
        const b = (hash[i] >> (j * 8)) & 255;
        result += ((b < 16) ? 0 : '') + b.toString(16);
      }
    }
    return result;
  }

  root.KhataSecurity = {
    hashPin,
    verifyPin,
    isValidPinFormat,
    isBiometricAvailable,
    requestBiometricUnlock
  };
})(window);
