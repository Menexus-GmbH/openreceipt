/// Canonical JSON (SPEC.md §3): the same receipt must always produce the same bytes in every language.
/// Keys sort by UTF-16 code units (Dart's String.compareTo), no whitespace, JSON.stringify string escaping
/// (lone surrogates escaped), safe integers only, UTF-8 output.
library;

import 'dart:convert';
import 'dart:typed_data';

const _maxSafeInteger = 9007199254740991;

/// Canonical JSON bytes (UTF-8) of [value]. Throws [ArgumentError] on floats, unsafe integers or non-JSON values.
Uint8List canonicalJsonBytes(Object? value) =>
    Uint8List.fromList(utf8.encode(canonicalJsonString(value)));

/// Canonical JSON text of [value]. Prefer [canonicalJsonBytes] for hashing.
String canonicalJsonString(Object? value) {
  final out = StringBuffer();
  _write(value, out);
  return out.toString();
}

void _write(Object? value, StringBuffer out) {
  switch (value) {
    case null:
      out.write('null');
    case bool b:
      out.write(b ? 'true' : 'false');
    case num n:
      // A double with an integral value is the same JSON number as the int (JavaScript has one number type).
      if (n is double && (!n.isFinite || n != n.truncateToDouble())) {
        throw ArgumentError(
          'Non-integer numbers are not canonical — encode amounts as strings',
        );
      }
      final i = n.toInt();
      if (i.abs() > _maxSafeInteger) {
        throw ArgumentError('Integer outside the safe range: $n');
      }
      out.write(i);
    case String s:
      _string(s, out);
    case List<Object?> list:
      out.write('[');
      for (var i = 0; i < list.length; i++) {
        if (i > 0) out.write(',');
        _write(list[i], out);
      }
      out.write(']');
    case Map<Object?, Object?> map:
      final keys =
          map.keys
              .map(
                (k) => k is String
                    ? k
                    : throw ArgumentError('Object keys must be strings'),
              )
              .toList()
            ..sort();
      out.write('{');
      for (var i = 0; i < keys.length; i++) {
        if (i > 0) out.write(',');
        _string(keys[i], out);
        out.write(':');
        _write(map[keys[i]], out);
      }
      out.write('}');
    default:
      throw ArgumentError('Not a JSON value: ${value.runtimeType}');
  }
}

/// JSON.stringify's escaping (ES2019 well-formed): quote, backslash and control characters escaped, short forms
/// for \b \f \n \r \t, lone surrogates as lowercase \uXXXX, everything else (including "/") raw.
void _string(String s, StringBuffer out) {
  out.write('"');
  final units = s.codeUnits;
  for (var i = 0; i < units.length; i++) {
    final c = units[i];
    if (c == 0x22) {
      out.write(r'\"');
    } else if (c == 0x5c) {
      out.write(r'\\');
    } else if (c == 0x08) {
      out.write(r'\b');
    } else if (c == 0x0c) {
      out.write(r'\f');
    } else if (c == 0x0a) {
      out.write(r'\n');
    } else if (c == 0x0d) {
      out.write(r'\r');
    } else if (c == 0x09) {
      out.write(r'\t');
    } else if (c < 0x20) {
      out.write(_u(c));
    } else if (c >= 0xd800 && c <= 0xdbff) {
      if (i + 1 < units.length &&
          units[i + 1] >= 0xdc00 &&
          units[i + 1] <= 0xdfff) {
        out.writeCharCode(c);
        out.writeCharCode(units[++i]);
      } else {
        out.write(_u(c));
      }
    } else if (c >= 0xdc00 && c <= 0xdfff) {
      out.write(_u(c));
    } else {
      out.writeCharCode(c);
    }
  }
  out.write('"');
}

String _u(int c) => '\\u${c.toRadixString(16).padLeft(4, '0')}';
