/// Content identifiers (SPEC.md §4): CIDv1, raw codec, sha2-256, base32lower — computed locally, no network.
/// The same bytes give the same CID as kubo/ipfs, so the anchor doubles as an IPFS address.
library;

import 'dart:typed_data';

import 'package:crypto/crypto.dart';

const _alphabet = 'abcdefghijklmnopqrstuvwxyz234567';

/// The CIDv1(raw, sha2-256) string of [bytes]: 'b' + base32lower, 59 characters.
String cidV1RawSha256(List<int> bytes) {
  final digest = sha256.convert(bytes).bytes;
  return 'b${_base32Encode([0x01, 0x55, 0x12, 0x20, ...digest])}';
}

/// Decodes a CIDv1(raw, sha2-256) string to its 36 bytes; throws [FormatException] for anything else.
Uint8List decodeCidV1(String cid) {
  if (!cid.startsWith('b')) {
    throw const FormatException('Expected base32lower CID (leading "b")');
  }
  final bytes = _base32Decode(cid.substring(1));
  if (bytes.length != 36 ||
      bytes[0] != 0x01 ||
      bytes[1] != 0x55 ||
      bytes[2] != 0x12 ||
      bytes[3] != 0x20) {
    throw const FormatException('Not a CIDv1(raw, sha2-256)');
  }
  return bytes;
}

/// True when [s] is a well-formed CIDv1(raw, sha2-256) anchor.
bool looksLikeCid(String s) {
  try {
    decodeCidV1(s);
    return true;
  } on FormatException {
    return false;
  }
}

String _base32Encode(List<int> data) {
  final out = StringBuffer();
  var buffer = 0, bits = 0;
  for (final byte in data) {
    buffer = ((buffer << 8) | byte) & 0xffff;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out.write(_alphabet[(buffer >> bits) & 0x1f]);
    }
  }
  if (bits > 0) out.write(_alphabet[(buffer << (5 - bits)) & 0x1f]);
  return out.toString();
}

Uint8List _base32Decode(String input) {
  final out = <int>[];
  var buffer = 0, bits = 0;
  for (final ch in input.split('')) {
    final v = _alphabet.indexOf(ch);
    if (v < 0) throw FormatException('Invalid base32 character: $ch');
    buffer = ((buffer << 5) | v) & 0xffff;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      out.add((buffer >> bits) & 0xff);
    }
  }
  return Uint8List.fromList(out);
}
