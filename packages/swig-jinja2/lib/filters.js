var utils = require('@rhinostone/swig-core/lib/utils'),
  dateFormatter = require('@rhinostone/swig-core/lib/dateformatter'),
  iterateFilter = require('@rhinostone/swig-core/lib/filters').iterateFilter,
  asText = require('@rhinostone/swig-core/lib/filters').asText,
  dangerousProps = require('@rhinostone/swig-core/lib/security').dangerousProps;

/**
 * Jinja2 filter catalog.
 *
 * Per-flavor map consumed by `engine.install(self, frontend)` as both the
 * `_filters` runtime map in the compiled template function and the
 * mutation target for `setFilter`. The `.safe = true` convention is
 * inherited from swig-core — filters marked `.safe` suppress the
 * autoescape `e` tail injected in the parser's `parseVariable`.
 *
 * Filter names route through `_filters["<name>"]` at runtime (bracket
 * access on the engine's own filter map), never through the `_ctx`
 * prototype chain, so CVE-2023-25345 guards don't apply at this layer.
 * Filter arg expressions inherit the expression parser's `_dangerousProps`
 * guards.
 *
 * This is the bootstrap set (escape / safe + a couple of basics) that the
 * render pipeline needs to function. The full Jinja2 catalog lands in
 * subsequent commits.
 */

/**
 * Uppercase the input. Recurses into arrays / objects.
 *
 * @example
 * {{ "swig"|upper }}
 * // => SWIG
 *
 * @param  {*} input
 * @return {*}
 */
exports.upper = function (input) {
  var out = iterateFilter.apply(exports.upper, arguments);
  if (out !== undefined) {
    return out;
  }
  return input.toString().toUpperCase();
};

/**
 * Lowercase the input. Recurses into arrays / objects.
 *
 * @example
 * {{ "SWIG"|lower }}
 * // => swig
 *
 * @param  {*} input
 * @return {*}
 */
exports.lower = function (input) {
  var out = iterateFilter.apply(exports.lower, arguments);
  if (out !== undefined) {
    return out;
  }
  return input.toString().toLowerCase();
};

/**
 * Mark the input as safe, bypassing autoescape. Jinja2 calls this filter
 * `safe`; the value passes through untouched.
 *
 * @example
 * {{ "<b>bold</b>"|safe }}
 * // => <b>bold</b>
 *
 * @param  {*} input
 * @return {*}
 */
exports.safe = function (input) {
  return input;
};
exports.safe.safe = true;

/**
 * HTML-escape (default) or JS-escape the input. `e` is the shortcut alias
 * applied by autoescape. The HTML branch preserves already-escaped
 * entities (`&amp;`, `&lt;`, …) so the autoescape tail is idempotent.
 *
 * @example
 * {{ "<b>"|escape }}
 * // => &lt;b&gt;
 *
 * @example
 * {{ "<b>"|e("js") }}
 * // => <b>
 *
 * @param  {*}      input
 * @param  {string} [type='html']  Pass `'js'` for JavaScript-safe escaping.
 * @return {string}
 */
function escapeHtmlRest(ch) {
  return ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '"' ? '&quot;' : '&#39;';
}

exports.escape = function (input, type) {
  var t, inp, out, i, code;

  if (input === null || input === undefined) {
    return input;
  }

  t = typeof input;

  if (t !== 'string') {
    if (t === 'object') {
      out = iterateFilter.apply(exports.escape, arguments);
      if (out !== undefined) {
        return out;
      }
    }
    return input;
  }

  if (type === 'js') {
    inp = input.replace(/\\/g, '\\u005C');
    out = '';
    for (i = 0; i < inp.length; i += 1) {
      code = inp.charCodeAt(i);
      if (code < 32) {
        code = code.toString(16).toUpperCase();
        code = (code.length < 2) ? '0' + code : code;
        out += '\\u00' + code;
      } else {
        out += inp[i];
      }
    }
    return out.replace(/&/g, '\\u0026')
      .replace(/</g, '\\u003C')
      .replace(/>/g, '\\u003E')
      .replace(/\'/g, '\\u0027')
      .replace(/"/g, '\\u0022')
      .replace(/\=/g, '\\u003D')
      .replace(/-/g, '\\u002D')
      .replace(/;/g, '\\u003B');
  }

  return input.replace(/&(?!amp;|lt;|gt;|quot;|#39;)/g, '&amp;')
    .replace(/[<>"']/g, escapeHtmlRest);
};
exports.e = exports.escape;

/**
 * Return the number of items in a sequence (array, string) or the number
 * of keys in a mapping (object). `count` is an alias.
 *
 * @example
 * {{ "Tacos"|length }}
 * // => 5
 *
 * @param  {*} input
 * @return {number|string} The length; 0 for undefined, null and an empty string; "" when the input has none.
 */
exports.length = function (input) {
  if (input === undefined || input === null || input === '') {
    return 0;
  }

  if (typeof input === 'object' && input !== null && !utils.isArray(input)) {
    return utils.keys(input).length;
  }
  if (input && input.hasOwnProperty('length')) {
    return input.length;
  }
  return '';
};

/**
 * Alias of `length`.
 *
 * @example
 * {{ items|count }}
 * // => 3
 *
 * @param  {*} input
 * @return {number|string}
 */
exports.count = exports.length;

/**
 * Return the first item of an array, the first character of a string, or
 * the first key of a mapping (Jinja2 iterates a mapping's keys).
 *
 * @example
 * {{ ["a", "b", "c"]|first }}
 * // => a
 *
 * @param  {*} input
 * @return {*}
 */
exports.first = function (input) {
  if (typeof input === 'object' && input !== null && !utils.isArray(input)) {
    return utils.keys(input)[0];
  }
  if (typeof input === 'string') {
    return input.substr(0, 1);
  }
  if (utils.isArray(input)) {
    return input[0];
  }
  return input;
};

/**
 * Return the last item of an array, the last character of a string, or
 * the last key of a mapping (Jinja2 iterates a mapping's keys).
 *
 * @example
 * {{ ["a", "b", "c"]|last }}
 * // => c
 *
 * @param  {*} input
 * @return {*}
 */
exports.last = function (input) {
  if (typeof input === 'object' && input !== null && !utils.isArray(input)) {
    var keys = utils.keys(input);
    return keys[keys.length - 1];
  }
  if (typeof input === 'string') {
    return input.charAt(input.length - 1);
  }
  if (utils.isArray(input)) {
    return input[input.length - 1];
  }
  return input;
};

/**
 * Join a sequence with a string glue. The default glue is the empty
 * string (Jinja2 default), not a comma. A mapping joins its keys.
 *
 * @example
 * {{ ["foo", "bar", "baz"]|join(", ") }}
 * // => foo, bar, baz
 *
 * @example
 * {{ [1, 2, 3]|join }}
 * // => 123
 *
 * @param  {*}      input
 * @param  {string} [glue='']
 * @return {string}
 */
exports.join = function (input, glue) {
  if (glue === undefined) { glue = ''; }
  if (utils.isArray(input)) {
    return input.join(glue);
  }
  if (input && typeof input === 'object') {
    return utils.keys(input).join(glue);
  }
  return input;
};

/**
 * Reverse an array or string. Does not sort — items come out in reverse
 * input order. A mapping gives its keys in reverse order.
 *
 * @example
 * {{ [1, 2, 3]|reverse|join(",") }}
 * // => 3,2,1
 *
 * @param  {array|string|object} input
 * @return {array|string}
 */
exports.reverse = function (input) {
  if (utils.isArray(input)) {
    return utils.extend([], input).reverse();
  }
  if (typeof input === 'string') {
    return input.split('').reverse().join('');
  }
  if (input && typeof input === 'object') {
    return utils.keys(input).reverse();
  }
  return input;
};

/**
 * Sort an array ascending, returning a copy (does not mutate the input).
 * Numbers sort numerically; everything else compares case-insensitively.
 * A string gives its characters as a sorted list, as in Jinja2; a mapping
 * gives its sorted keys. Pass a truthy first argument to sort descending.
 *
 * @example
 * {{ [3, 1, 2]|sort|join(",") }}
 * // => 1,2,3
 *
 * @example
 * {{ [3, 1, 2]|sort(true)|join(",") }}
 * // => 3,2,1
 *
 * @param  {*}       input
 * @param  {boolean} [reverse=false]  Sort descending when truthy.
 * @return {*}
 */
exports.sort = function (input, reverse) {
  var arr;
  if (utils.isArray(input)) {
    arr = utils.extend([], input);
  } else if (typeof input === 'string') {
    arr = input.split('');
  } else if (input && typeof input === 'object') {
    arr = utils.keys(input);
  } else {
    return input;
  }
  arr.sort(function (a, b) {
    if (typeof a === 'number' && typeof b === 'number') { return a - b; }
    var sa = String(a).toLowerCase(), sb = String(b).toLowerCase();
    return sa < sb ? -1 : sa > sb ? 1 : 0;
  });
  if (reverse) { arr.reverse(); }
  return arr;
};

/*!
 * Split a string into code points, keeping a surrogate pair together as
 * Python's `str` iteration does. @private
 */
function codePoints(s) {
  return s.match(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\s\S]/g) || [];
}

/*!
 * Resolve a possibly-dotted attribute path against an object. Returns
 * undefined if any segment is missing, or names the prototype chain: the
 * path can come from the data (`groupby(k)`, `sum(k)`), and such a segment
 * reached a constructor or Object.prototype. @private
 */
function resolveAttr(obj, path) {
  var segs = String(path).split('.'), cur = obj, i;
  for (i = 0; i < segs.length; i += 1) {
    if (cur === null || cur === undefined) { return undefined; }
    if (dangerousProps.indexOf(segs[i]) !== -1 || utils.protoMember(cur, segs[i])) { return undefined; }
    cur = cur[segs[i]];
  }
  return cur;
}

/**
 * Return the input, or a default value when the input is undefined, null,
 * or the empty string. (A missing variable arrives here as "" because the
 * engine coerces undefined variable lookups, so the empty string counts as
 * "needs a default".) Real falsy values 0 and false are preserved. Pass a
 * truthy second-after argument to fall back on any falsy value instead.
 * `d` is an alias.
 *
 * @example
 * {{ missing|default("anonymous") }}
 * // => anonymous
 *
 * @example
 * {{ 0|default("n/a", true) }}
 * // => n/a
 *
 * @param  {*}       input
 * @param  {*}       [def='']
 * @param  {boolean} [bool=false]  Fall back on any falsy value when truthy.
 * @return {*}
 */
exports['default'] = function (input, def, bool) {
  if (def === undefined) { def = ''; }
  if (bool) {
    return input ? input : def;
  }
  return (input === undefined || input === null || input === '') ? def : input;
};
exports.d = exports['default'];

/**
 * Absolute value of a number.
 *
 * @example
 * {{ -42|abs }}
 * // => 42
 *
 * @param  {number} input
 * @return {number}
 */
exports.abs = function (input) {
  var n = Number(input);
  return isNaN(n) ? input : Math.abs(n);
};

/**
 * Round a number to a given precision. Method is `"common"` (round half
 * away from zero, the default), `"ceil"`, or `"floor"`.
 *
 * @example
 * {{ 42.55|round(1) }}
 * // => 42.6
 *
 * @example
 * {{ 42.55|round(1, "floor") }}
 * // => 42.5
 *
 * @param  {number} input
 * @param  {number} [precision=0]
 * @param  {string} [method='common']
 * @return {number}
 */
exports.round = function (input, precision, method) {
  var n = Number(input);
  if (isNaN(n)) { return input; }
  var factor = Math.pow(10, precision || 0);
  n = n * factor;
  if (method === 'ceil') {
    n = Math.ceil(n);
  } else if (method === 'floor') {
    n = Math.floor(n);
  } else {
    n = (n < 0) ? -Math.round(-n) : Math.round(n);
  }
  return n / factor;
};

/**
 * Convert the input to an integer, returning a default (0) when the
 * conversion fails. A non-decimal base may be given as the third argument.
 *
 * @example
 * {{ "42.7"|int }}
 * // => 42
 *
 * @param  {*}      input
 * @param  {number} [def=0]
 * @param  {number} [base=10]
 * @return {number}
 */
exports.int = function (input, def, base) {
  if (def === undefined) { def = 0; }
  var n = parseInt(input, base || 10);
  return isNaN(n) ? def : n;
};

/**
 * Convert the input to a floating-point number, returning a default (0)
 * when the conversion fails.
 *
 * @example
 * {{ "42.5"|float }}
 * // => 42.5
 *
 * @param  {*}      input
 * @param  {number} [def=0]
 * @return {number}
 */
exports.float = function (input, def) {
  if (def === undefined) { def = 0; }
  var n = parseFloat(input);
  return isNaN(n) ? def : n;
};

/**
 * Truncate a string to a length, appending an ellipsis when cut. By
 * default the cut falls back to the last word boundary; pass a truthy
 * third argument to cut mid-word. Strings within `leeway` characters of
 * the limit are left whole.
 *
 * @example
 * {{ "foo bar baz qux"|truncate(9) }}
 * // => foo...
 *
 * @param  {*}       input
 * @param  {number}  [length=255]
 * @param  {boolean} [killwords=false]
 * @param  {string}  [end='...']
 * @param  {number}  [leeway=5]
 * @return {string}
 */
exports.truncate = function (input, length, killwords, end, leeway) {
  input = asText(input);
  length = length || 255;
  if (end === undefined) { end = '...'; }
  if (leeway === undefined) { leeway = 5; }
  if (input.length <= length + leeway) {
    return input;
  }
  var truncated = input.substr(0, length - end.length);
  if (!killwords) {
    var lastSpace = truncated.lastIndexOf(' ');
    if (lastSpace !== -1) {
      truncated = truncated.substr(0, lastSpace);
    }
  }
  return truncated + end;
};

/**
 * Serialize the input to a JSON string, escaping the HTML-significant
 * characters (`<`, `>`, `&`, `'`) so the result is safe to embed in a
 * page. Marked `.safe`, so the autoescape tail does not double-escape it.
 *
 * @example
 * {{ {"a": 1}|tojson }}
 * // => {"a":1}
 *
 * @param  {*}      input
 * @param  {number} [indent]  Spaces of indentation for pretty output.
 * @return {string}
 */
exports.tojson = function (input, indent) {
  var json = JSON.stringify(input, null, indent || undefined);
  if (json === undefined) {
    return '';
  }
  return json
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/'/g, '\\u0027');
};
exports.tojson.safe = true;

/**
 * Group a sequence of objects by a (possibly dotted) attribute, returning
 * a list of `{ grouper, list }` records sorted by grouper.
 *
 * @example
 * {% for g in users|groupby("dept") %}{{ g.grouper }}:{{ g.list|length }} {% endfor %}
 *
 * @param  {Array}  input
 * @param  {string} attribute
 * @return {Array}  List of `{ grouper, list }`.
 */
exports.groupby = function (input, attribute) {
  if (!utils.isArray(input)) {
    return input;
  }
  var groups = Object.create(null), order = [];
  utils.each(input, function (item) {
    var key = resolveAttr(item, attribute);
    if (!Object.prototype.hasOwnProperty.call(groups, key)) {
      groups[key] = [];
      order.push(key);
    }
    groups[key].push(item);
  });
  order.sort();
  return utils.map(order, function (key) {
    return { grouper: key, list: groups[key] };
  });
};

/**
 * Title-case the input: every word starts with an uppercase letter and the
 * rest are lowercased. Word boundaries are whitespace and any of
 * `- ( [ { <` (matching Jinja2's `title`), so `foo-bar` becomes `Foo-Bar`
 * but an apostrophe does not split a word (`don't` => `Don't`). Recurses
 * into arrays / objects.
 *
 * @example
 * {{ "hello world"|title }}
 * // => Hello World
 *
 * @param  {*} input
 * @return {*}
 */
exports.title = function (input) {
  var out = iterateFilter.apply(exports.title, arguments),
    parts,
    res,
    item,
    i;
  if (out !== undefined) {
    return out;
  }
  parts = String(input).split(/([-\s(\[{<]+)/);
  res = '';
  for (i = 0; i < parts.length; i += 1) {
    item = parts[i];
    if (!item) {
      continue;
    }
    res += item.charAt(0).toUpperCase() + item.substr(1).toLowerCase();
  }
  return res;
};

/**
 * Capitalize the input: uppercase the first character, lowercase the rest.
 * Recurses into arrays / objects.
 *
 * @example
 * {{ "hello WORLD"|capitalize }}
 * // => Hello world
 *
 * @param  {*} input
 * @return {*}
 */
exports.capitalize = function (input) {
  var out = iterateFilter.apply(exports.capitalize, arguments);
  if (out !== undefined) {
    return out;
  }
  input = input.toString();
  return input.charAt(0).toUpperCase() + input.substr(1).toLowerCase();
};

/**
 * Strip SGML/XML tags (and HTML comments) from the input, then collapse
 * runs of whitespace to a single space and trim the ends — matching
 * Jinja2's `striptags`. Recurses into arrays / objects.
 *
 * @example
 * {{ "<p>hello   world</p>"|striptags }}
 * // => hello world
 *
 * @param  {*} input
 * @return {*}
 */
exports.striptags = function (input) {
  var out = iterateFilter.apply(exports.striptags, arguments);
  if (out !== undefined) {
    return out;
  }
  // The comment and tag regexes take time quadratic in the input length on
  // many <!-- or < with no --> or > after them, and the trailing \s+$ on a
  // long run of whitespace; the swig-core helpers give the same output in
  // linear time.
  // return String(input)
  //   .replace(/<!--[\s\S]*?-->/g, '')
  //   .replace(/<[^>]*>/g, '')
  //   .replace(/\s+/g, ' ')
  //   .replace(/^\s+|\s+$/g, '');
  return utils.strip(utils.stripTags(utils.stripComments(String(input)), true).replace(/\s+/g, ' '));
};

/**
 * Strip leading and trailing characters from a string. With no argument
 * the stripped set is whitespace; pass a string of characters to strip
 * those instead (Jinja2's `trim`). Both ends are always stripped.
 *
 * @example
 * {{ "  hello  "|trim }}
 * // => hello
 *
 * @example
 * {{ "xxhixx"|trim("x") }}
 * // => hi
 *
 * @param  {*}      input
 * @param  {string} [chars]  Characters to strip; defaults to whitespace.
 * @return {*}
 */
exports.trim = function (input, chars) {
  var pattern;
  if (typeof input !== 'string') {
    return input;
  }
  if (chars === undefined || chars === null || chars === '') {
    pattern = '\\s';
  } else {
    pattern = '[' + String(chars).replace(/[\\\[\]\^\-]/g, '\\$&') + ']';
  }
  // A pattern + '+$' regex takes quadratic time on a long run of trimmed
  // characters inside the string; trimEnd removes the same code units in
  // linear time.
  // return input
  //   .replace(new RegExp('^' + pattern + '+'), '')
  //   .replace(new RegExp(pattern + '+$'), '');
  return utils.trimEnd(input.replace(new RegExp('^' + pattern + '+'), ''), pattern === '\\s' ? undefined : String(chars));
};

/**
 * Replace occurrences of a literal substring with another. Unlike the
 * native swig `replace` (regex) and the Twig `replace` (mapping), Jinja2's
 * `replace` is a plain left-to-right literal substitution. An optional
 * count limits how many occurrences are replaced. As in Python, an empty
 * search string inserts the replacement before each character and at the
 * end, a negative count replaces every occurrence, and a number input is
 * converted to a string first.
 *
 * @example
 * {{ "Hello World"|replace("Hello", "Goodbye") }}
 * // => Goodbye World
 *
 * @example
 * {{ "aaa"|replace("a", "b", 2) }}
 * // => bba
 *
 * @param  {*}      input
 * @param  {string} old        The substring to find.
 * @param  {string} [neu='']   The replacement.
 * @param  {number} [count]    Cap on the number of replacements.
 * @return {*}
 */
exports.replace = function (input, old, neu, count) {
  var max, out, chars, i, n;
  if (typeof input === 'number') {
    input = String(input);
  }
  if (typeof input !== 'string') {
    return input;
  }
  old = String(old);
  neu = (neu === undefined || neu === null) ? '' : String(neu);
  max = (count !== undefined && count !== null) ? Number(count) : Infinity;
  if (max < 0) {
    max = Infinity;
  }
  out = '';
  n = 0;
  if (old === '') {
    chars = codePoints(input);
    for (i = 0; i < chars.length; i += 1) {
      if (n < max) {
        out += neu;
        n += 1;
      }
      out += chars[i];
    }
    if (n < max) {
      out += neu;
    }
    return out;
  }
  i = 0;
  while (i < input.length) {
    if (n < max && input.substr(i, old.length) === old) {
      out += neu;
      i += old.length;
      n += 1;
    } else {
      out += input.charAt(i);
      i += 1;
    }
  }
  return out;
};

/*!
 * Pad the exponent of a JavaScript exponential string to at least two
 * digits, as Python's `%e` prints it (`1e+4` becomes `1e+04`). @private
 */
function padExponent(s) {
  return s.replace(/e([+-])(\d)$/, function (m, sign, digit) {
    return 'e' + sign + '0' + digit;
  });
}

/*!
 * Python's `%g` for a non-negative number: precision `prec` (0 counts as
 * 1) significant digits, fixed notation when the decimal exponent X of
 * the rounded value satisfies -4 <= X < precision and exponential
 * notation otherwise, then trailing zeros and a bare point removed from
 * the fractional part. @private
 */
function formatGeneral(num, prec) {
  var p = (prec === 0) ? 1 : prec, digits = Math.min(p - 1, 100), exp, parts;
  // toExponential and toFixed take at most 100 digits; for most numbers the
  // digits past those are zeros, which are stripped below anyway.
  exp = parseInt(num.toExponential(digits).split('e')[1], 10);
  parts = ((exp >= -4 && exp < p) ? num.toFixed(Math.min(p - 1 - exp, 100)) : num.toExponential(digits)).split('e');
  if (parts[0].indexOf('.') !== -1) {
    parts[0] = parts[0].replace(/0+$/, '').replace(/\.$/, '');
  }
  return (parts.length > 1) ? padExponent(parts[0] + 'e' + parts[1]) : parts[0];
}

/*!
 * printf-style format expansion backing the `format` filter. Supports the
 * common conversions (s d i u f F e E g G x X o c %) with optional flags
 * (`-` `+` space `0`), width, and `.precision`. @private
 */
function sprintf(fmt, args) {
  var idx = 0;
  // The flags and the width both take zeros, so on a % followed by a long run
  // of zeros and no conversion this regex backtracked over every split,
  // taking quadratic time. Each lookahead below captures its run once and
  // the backreference consumes it, so nothing backtracks; the matches are
  // the same, except that an absent width is "" instead of undefined, which
  // the callback reads the same way.
  // return fmt.replace(/%([-+ 0]*)(\d+)?(?:\.(\d+))?([sdiufFeEgGxXoc%])/g, function (m, flags, width, prec, conv) {
  return fmt.replace(/%(?=([-+ 0]*))\1(?=(\d*))\2(?:\.(?=(\d+))\3)?([sdiufFeEgGxXoc%])/g, function (m, flags, width, prec, conv) {
    var arg, hasPrec, sign, s, num, pad;

    function withSign(value) {
      if (value < 0) { sign = '-'; return -value; }
      if (flags.indexOf('+') !== -1) { sign = '+'; } else if (flags.indexOf(' ') !== -1) { sign = ' '; }
      return value;
    }

    if (conv === '%') {
      return '%';
    }
    arg = args[idx];
    idx += 1;
    flags = flags || '';
    hasPrec = (prec !== undefined && prec !== '');
    width = width ? parseInt(width, 10) : 0;
    prec = hasPrec ? parseInt(prec, 10) : undefined;
    sign = '';

    switch (conv) {
    case 's':
      s = String(arg);
      if (hasPrec) { s = s.substring(0, prec); }
      break;
    case 'd':
    case 'i':
    case 'u':
      num = parseInt(arg, 10);
      if (isNaN(num)) { num = 0; }
      s = String(withSign(num));
      break;
    case 'f':
    case 'F':
      num = parseFloat(arg);
      if (isNaN(num)) { num = 0; }
      s = withSign(num).toFixed(hasPrec ? prec : 6);
      break;
    case 'e':
    case 'E':
      num = parseFloat(arg);
      if (isNaN(num)) { num = 0; }
      s = padExponent(withSign(num).toExponential(hasPrec ? prec : 6));
      if (conv === 'E') { s = s.toUpperCase(); }
      break;
    case 'g':
    case 'G':
      num = parseFloat(arg);
      if (isNaN(num)) { num = 0; }
      s = formatGeneral(withSign(num), hasPrec ? prec : 6);
      if (conv === 'G') { s = s.toUpperCase(); }
      break;
    case 'x':
      s = (parseInt(arg, 10) >>> 0).toString(16);
      break;
    case 'X':
      s = (parseInt(arg, 10) >>> 0).toString(16).toUpperCase();
      break;
    case 'o':
      s = (parseInt(arg, 10) >>> 0).toString(8);
      break;
    case 'c':
      s = String.fromCharCode(parseInt(arg, 10));
      break;
    default:
      return m;
    }

    pad = width - (sign.length + s.length);
    if (pad > 0) {
      if (flags.indexOf('-') !== -1) {
        s = sign + s + new Array(pad + 1).join(' ');
      } else if (flags.indexOf('0') !== -1 && conv !== 's') {
        s = sign + new Array(pad + 1).join('0') + s;
      } else {
        s = new Array(pad + 1).join(' ') + sign + s;
      }
    } else {
      s = sign + s;
    }
    return s;
  });
}

/**
 * printf-style string formatting (Jinja2's `format`). The `%` placeholders
 * in the format string are filled from the filter arguments in order.
 * Supports conversions `s d i u f F e E g G x X o c` and `%%`, with
 * optional flags (`-` `+` space `0`), a width, and a `.precision`. Use
 * `%%` for a literal percent sign.
 *
 * @example
 * {{ "%s is %d"|format("age", 42) }}
 * // => age is 42
 *
 * @example
 * {{ "%.2f"|format(3.14159) }}
 * // => 3.14
 *
 * @param  {string} input  The format string.
 * @return {*}
 */
exports.format = function (input) {
  if (typeof input !== 'string') {
    return input;
  }
  return sprintf(input, Array.prototype.slice.call(arguments, 1));
};

/**
 * Count the words in a string. Words are runs of word characters
 * (`[A-Za-z0-9_]`), matching Jinja2's `wordcount`.
 *
 * @example
 * {{ "one, two; three!"|wordcount }}
 * // => 3
 *
 * @param  {*} input
 * @return {number}
 */
exports.wordcount = function (input) {
  var m = asText(input).match(/\w+/g);
  return m ? m.length : 0;
};

/**
 * Word-wrap a string to a given line width (Jinja2's `wordwrap`). Words are
 * packed greedily; a word longer than the width is split when
 * `breakLongWords` is truthy (the default). Lines are joined with
 * `wrapstring` (default newline). A width of 0 or less returns the input
 * unchanged (Jinja2 raises), and a width between 0 and 1 breaks one
 * character at a time, as Python's textwrap does.
 *
 * @example
 * {{ "the quick brown fox"|wordwrap(10) }}
 * // => the quick\nbrown fox
 *
 * @param  {*}       input
 * @param  {number}  [width=79]
 * @param  {boolean} [breakLongWords=true]
 * @param  {string}  [wrapstring='\n']
 * @return {*}
 */
exports.wordwrap = function (input, width, breakLongWords, wrapstring) {
  var words, lines, cur, i, word, space, head;
  if (typeof input !== 'string') {
    return input;
  }
  if (width === undefined || width === null) { width = 79; }
  if (width <= 0) {
    return input;
  }
  if (width < 1) {
    width = 1;
  }
  if (breakLongWords === undefined) { breakLongWords = true; }
  if (wrapstring === undefined || wrapstring === null) { wrapstring = '\n'; }
  words = input.split(/\s+/);
  lines = [];
  cur = '';
  for (i = 0; i < words.length; i += 1) {
    word = words[i];
    if (word === '') { continue; }
    while (breakLongWords && word.length > width) {
      space = (cur === '') ? width : width - cur.length - 1;
      if (space <= 0) {
        // Python's textwrap keeps the separating space when the line is
        // exactly full.
        lines.push(space === 0 ? cur + ' ' : cur);
        cur = '';
        space = width;
      }
      head = word.substr(0, space);
      cur = (cur === '') ? head : cur + ' ' + head;
      lines.push(cur);
      cur = '';
      word = word.substr(space);
    }
    if (word === '') { continue; }
    if (cur === '') {
      cur = word;
    } else if (cur.length + 1 + word.length <= width) {
      cur += ' ' + word;
    } else {
      lines.push(cur);
      cur = word;
    }
  }
  if (cur !== '') { lines.push(cur); }
  return lines.join(wrapstring);
};

/**
 * Indent every line of a string by `width` spaces (or a literal string).
 * The first line and blank lines are not indented by default — pass a
 * truthy `first` to indent the first line and a truthy `blank` to indent
 * blank lines (Jinja2's `indent`).
 *
 * @example
 * {{ "line1\nline2"|indent(4) }}
 * // => line1\n    line2
 *
 * @param  {*}             input
 * @param  {number|string} [width=4]
 * @param  {boolean}       [first=false]
 * @param  {boolean}       [blank=false]
 * @return {*}
 */
exports.indent = function (input, width, first, blank) {
  var indent, lines, rv, head;
  if (width === undefined || width === null) { width = 4; }
  indent = (typeof width === 'number') ? new Array(width + 1).join(' ') : String(width);
  lines = (asText(input) + '\n').split('\n');
  if (lines.length && lines[lines.length - 1] === '') {
    lines.pop();
  }
  if (blank) {
    rv = lines.join('\n' + indent);
  } else {
    head = lines.shift();
    rv = (head === undefined) ? '' : head;
    if (lines.length) {
      rv += '\n' + utils.map(lines, function (line) {
        return line ? indent + line : line;
      }).join('\n');
    }
  }
  if (first) {
    rv = indent + rv;
  }
  return rv;
};

/**
 * Center a string in a field of the given width using spaces (Jinja2's
 * `center`, which defers to Python `str.center`). When an odd number of
 * pad characters is needed the extra space goes on the right.
 *
 * @example
 * {{ "foo"|center(9) }}
 * // => "   foo   "
 *
 * @param  {*}      input
 * @param  {number} [width=80]
 * @return {*}
 */
exports.center = function (input, width) {
  var marg, left, right;
  input = asText(input);
  if (width === undefined || width === null) { width = 80; }
  marg = width - input.length;
  if (marg <= 0) {
    return input;
  }
  left = Math.floor(marg / 2) + (marg & width & 1);
  right = marg - left;
  return new Array(left + 1).join(' ') + input + new Array(right + 1).join(' ');
};

/**
 * Convert the input into a list (Jinja2's `list`). A string becomes a list
 * of its characters, an array is copied, and a mapping yields its keys. A
 * scalar is wrapped in a single-element list (Jinja2 would raise; this
 * degrades gracefully); null / undefined yields an empty list.
 *
 * @example
 * {{ "abc"|list|join("-") }}
 * // => a-b-c
 *
 * @param  {*} input
 * @return {Array}
 */
exports.list = function (input) {
  if (typeof input === 'string') {
    return input.split('');
  }
  if (utils.isArray(input)) {
    return utils.extend([], input);
  }
  if (input && typeof input === 'object') {
    return utils.keys(input);
  }
  return (input === null || input === undefined) ? [] : [input];
};

/**
 * Return the unique items of a sequence, preserving first-seen order
 * (Jinja2's `unique`). String comparison is case-insensitive by default;
 * pass a truthy `caseSensitive` to compare exactly. A mapping gives its
 * unique keys.
 *
 * @example
 * {{ [1, 2, 2, 3, 1]|unique|join(",") }}
 * // => 1,2,3
 *
 * @param  {*}       input
 * @param  {boolean} [caseSensitive=false]
 * @return {*}
 */
exports.unique = function (input, caseSensitive) {
  var seen = [], out = [];
  if (typeof input === 'string') {
    input = input.split('');
  } else if (input && typeof input === 'object' && !utils.isArray(input)) {
    input = utils.keys(input);
  } else if (!utils.isArray(input)) {
    return input;
  }
  utils.each(input, function (item) {
    var key = (!caseSensitive && typeof item === 'string') ? item.toLowerCase() : item;
    if (seen.indexOf(key) === -1) {
      seen.push(key);
      out.push(item);
    }
  });
  return out;
};

/**
 * Batch items into rows of `size` (Jinja2's `batch`). A new row starts
 * when the current one holds exactly `size` items, so the last row holds
 * the remainder; an optional `fill` pads the last row up to `size`. A
 * string batches its characters and a mapping its keys; any other input
 * that is not a list gives an empty list. As in Jinja2, a size of 0 gives
 * an empty first row, and a size that no row length can equal (negative,
 * fractional or not a number) gives a single row. A size above swig-core's
 * `utils.maxSize` (1,000,000) leaves the last row unpadded.
 *
 * @example
 * {% for row in [1,2,3,4,5]|batch(2) %}[{{ row|join(",") }}]{% endfor %}
 * // => [1,2][3,4][5]
 *
 * @param  {*}      input
 * @param  {number} size
 * @param  {*}      [fill]  Pad the last row up to `size` with this value; `none`
 *                          (null) pads nothing, as in Jinja2.
 * @return {Array}
 */
exports.batch = function (input, size, fill) {
  var items, out = [], tmp = [], i;
  if (utils.isArray(input)) {
    items = input;
  } else if (typeof input === 'string') {
    items = codePoints(input);
  } else if (input && typeof input === 'object') {
    items = utils.keys(input);
  } else {
    return [];
  }
  for (i = 0; i < items.length; i += 1) {
    if (tmp.length === size) {
      out.push(tmp);
      tmp = [];
    }
    tmp.push(items[i]);
  }
  if (tmp.length) {
    // Pad only up to a finite numeric size, since a non-finite one would
    // never end the loop (Jinja2 raises unless the size is an integer), and
    // only up to utils.maxSize: padding up to a large size from the data
    // could exhaust the heap and abort the process (a size of 1e8 does under
    // a 256 MB heap).
    // if (fill !== undefined && typeof size === 'number' && isFinite(size)) {
    if (fill != null && typeof size === 'number' && isFinite(size) && size <= utils.maxSize) {
      while (tmp.length < size) {
        tmp.push(fill);
      }
    }
    out.push(tmp);
  }
  return out;
};

/**
 * Distribute items across `slices` columns (Jinja2's `slice` filter — the
 * inverse of `batch`, and distinct from the `seq[start:stop:step]`
 * subscript). The first columns receive the extra items when the count
 * does not divide evenly; an optional `fill` pads the shorter columns. A
 * string distributes its characters and a mapping its keys. A count that
 * is not finite, or above swig-core's `utils.maxSize` (1,000,000), gives
 * an empty list.
 *
 * @example
 * {% for col in [1,2,3,4,5,6,7,8,9,10]|slice(3) %}[{{ col|join(",") }}]{% endfor %}
 * // => [1,2,3,4][5,6,7][8,9,10]
 *
 * @param  {*}      input
 * @param  {number} slices  Number of columns.
 * @param  {*}      [fill]  Pad the shorter columns with this value; `none`
 *                          (null) pads nothing, as in Jinja2.
 * @return {Array}
 */
exports.slice = function (input, slices, fill) {
  var seq, length, perSlice, withExtra, out, offset, n, start, end, tmp, i;
  if (utils.isArray(input)) {
    seq = input;
  } else if (typeof input === 'string') {
    seq = input.split('');
  } else if (input && typeof input === 'object') {
    seq = utils.keys(input);
  } else {
    return [];
  }
  n = Number(slices);
  if (!isFinite(n) || n <= 0) {
    return [];
  }
  n = Math.ceil(n);
  // One column per count built an array until the heap ran out for a large
  // count from the data (1e7 aborted the process under a 256 MB heap); more
  // columns than utils.maxSize give an empty list, as an infinite count does.
  if (n > utils.maxSize) {
    return [];
  }
  length = seq.length;
  perSlice = Math.floor(length / n);
  withExtra = length % n;
  out = [];
  offset = 0;
  for (i = 0; i < n; i += 1) {
    start = offset + i * perSlice;
    if (i < withExtra) {
      offset += 1;
    }
    end = offset + (i + 1) * perSlice;
    tmp = seq.slice(start, end);
    if (fill != null && i >= withExtra) {
      tmp.push(fill);
    }
    out.push(tmp);
  }
  return out;
};

/**
 * Sort a mapping and return a list of `[key, value]` pairs (Jinja2's
 * `dictsort`). Sorts by key by default; pass `by='value'` to sort by value.
 * String comparison is case-insensitive unless `caseSensitive` is truthy,
 * and `reverse` flips the order.
 *
 * @example
 * {% for k, v in {"b":2,"a":1}|dictsort %}{{ k }}={{ v }};{% endfor %}
 * // => a=1;b=2;
 *
 * @param  {object}  input
 * @param  {boolean} [caseSensitive=false]
 * @param  {string}  [by='key']  `'key'` or `'value'`.
 * @param  {boolean} [reverse=false]
 * @return {Array}   List of `[key, value]` pairs.
 */
exports.dictsort = function (input, caseSensitive, by, reverse) {
  var pairs, idx;
  if (!input || typeof input !== 'object' || utils.isArray(input)) {
    return input;
  }
  idx = (by === 'value') ? 1 : 0;
  pairs = utils.map(utils.keys(input), function (k) {
    return [k, input[k]];
  });
  pairs.sort(function (a, b) {
    var x = a[idx], y = b[idx];
    if (!caseSensitive && typeof x === 'string') { x = x.toLowerCase(); }
    if (!caseSensitive && typeof y === 'string') { y = y.toLowerCase(); }
    if (typeof x === 'number' && typeof y === 'number') {
      return x - y;
    }
    x = String(x);
    y = String(y);
    return (x < y) ? -1 : (x > y) ? 1 : 0;
  });
  if (reverse) {
    pairs.reverse();
  }
  return pairs;
};

/**
 * Sum the items of a sequence (Jinja2's `sum`). An optional `attribute`
 * (dotted path) sums that attribute of each item; an optional `start` is
 * added to the total. To pass a start without an attribute, use an empty
 * attribute string: `sum("", 10)`. (Keyword-calling — `sum(start=10)` — is
 * not supported, matching the family-wide keyword-argument non-goal.)
 *
 * @example
 * {{ [1, 2, 3]|sum }}
 * // => 6
 *
 * @example
 * {{ items|sum("price") }}
 * // sums each item's price
 *
 * @param  {*}      input
 * @param  {string} [attribute]  Dotted path to sum on each item.
 * @param  {number} [start=0]
 * @return {number}
 */
exports.sum = function (input, attribute, start) {
  var total, vals;
  total = (start === undefined || start === null) ? 0 : Number(start);
  if (isNaN(total)) { total = 0; }
  if (!utils.isArray(input)) {
    if (input && typeof input === 'object') {
      vals = [];
      utils.each(input, function (v) { vals.push(v); });
      input = vals;
    } else {
      return total;
    }
  }
  utils.each(input, function (item) {
    var v = (attribute === undefined || attribute === null || attribute === '') ? item : resolveAttr(item, attribute),
      n = Number(v);
    total += isNaN(n) ? 0 : n;
  });
  return total;
};

/*!
 * Shared comparison core for the `min` / `max` filters. String comparison
 * is case-insensitive unless `caseSensitive` is truthy; numbers compare
 * numerically. @private
 */
function minmax(input, caseSensitive, want) {
  var best, found = false;
  if (typeof input === 'string') {
    input = input.split('');
  } else if (input && typeof input === 'object' && !utils.isArray(input)) {
    input = utils.keys(input);
  } else if (!utils.isArray(input)) {
    return input;
  }
  utils.each(input, function (item) {
    var a, b, cmp;
    if (!found) { best = item; found = true; return; }
    a = item;
    b = best;
    if (!caseSensitive) {
      if (typeof a === 'string') { a = a.toLowerCase(); }
      if (typeof b === 'string') { b = b.toLowerCase(); }
    }
    if (typeof a === 'number' && typeof b === 'number') {
      cmp = a - b;
    } else {
      a = String(a);
      b = String(b);
      cmp = (a < b) ? -1 : (a > b) ? 1 : 0;
    }
    if (want === 'min' ? cmp < 0 : cmp > 0) { best = item; }
  });
  return found ? best : undefined;
}

/**
 * Return the smallest item of a sequence (Jinja2's `min`). String
 * comparison is case-insensitive unless `caseSensitive` is truthy. A
 * mapping compares its keys.
 *
 * @example
 * {{ [3, 1, 2]|min }}
 * // => 1
 *
 * @param  {*}       input
 * @param  {boolean} [caseSensitive=false]
 * @return {*}
 */
exports.min = function (input, caseSensitive) {
  return minmax(input, caseSensitive, 'min');
};

/**
 * Return the largest item of a sequence (Jinja2's `max`). String
 * comparison is case-insensitive unless `caseSensitive` is truthy. A
 * mapping compares its keys.
 *
 * @example
 * {{ [3, 1, 2]|max }}
 * // => 3
 *
 * @param  {*}       input
 * @param  {boolean} [caseSensitive=false]
 * @return {*}
 */
exports.max = function (input, caseSensitive) {
  return minmax(input, caseSensitive, 'max');
};

/*!
 * Percent-encode a string for use in a URL. Outside query-string context
 * `/` is preserved; in query-string context (`forQs`) every reserved
 * character is encoded and spaces become `+`. @private
 */
function urlQuote(s, forQs) {
  var out = encodeURIComponent(String(s)).replace(/[!*'()]/g, function (c) {
    return '%' + c.charCodeAt(0).toString(16).toUpperCase();
  });
  if (!forQs) {
    out = out.replace(/%2F/g, '/');
  } else {
    out = out.replace(/%20/g, '+');
  }
  return out;
}

/**
 * URL-encode the input (Jinja2's `urlencode`). A string is percent-encoded
 * for a URL path, preserving the `/` separator. A mapping or a list of
 * `[key, value]` pairs is encoded as a query string, with spaces becoming
 * `+`. Not marked safe — under autoescape the `&` separators are escaped
 * on output, matching Jinja2.
 *
 * @example
 * {{ "a b/c"|urlencode }}
 * // => a%20b/c
 *
 * @example
 * {{ {"q": "a b"}|urlencode }}
 * // => q=a+b
 *
 * @param  {*} input
 * @return {string} An empty string for undefined or null.
 */
exports.urlencode = function (input) {
  if (input === undefined || input === null) {
    return '';
  }
  if (typeof input === 'string') {
    return urlQuote(input, false);
  }
  if (utils.isArray(input)) {
    return utils.map(input, function (pair) {
      return urlQuote(pair[0], true) + '=' + urlQuote(pair[1], true);
    }).join('&');
  }
  if (input && typeof input === 'object') {
    return utils.map(utils.keys(input), function (k) {
      return urlQuote(k, true) + '=' + urlQuote(input[k], true);
    }).join('&');
  }
  return urlQuote(input, false);
};

/**
 * Return a random item from a sequence (Jinja2's `random`). A string is
 * treated as a sequence of characters. Non-deterministic — uses
 * `Math.random()`.
 *
 * @example
 * {{ [1, 2, 3]|random }}
 * // => one of 1, 2, 3
 *
 * @param  {*} input
 * @return {*}
 */
exports.random = function (input) {
  var seq = input;
  if (typeof input === 'string') {
    seq = input.split('');
  } else if (!utils.isArray(input)) {
    return input;
  }
  if (!seq.length) {
    return undefined;
  }
  return seq[Math.floor(Math.random() * seq.length)];
};

/**
 * Format a date with PHP-style `date()` tokens via the swig-core date
 * formatter. Jinja2 core has no `date` filter; this is a swig-family
 * extension shared with the native and Twig flavors. A backslash escapes a
 * literal character; `offset` shifts the timezone (minutes from GMT) and
 * `abbr` sets the output-only timezone abbreviation.
 *
 * @example
 * {{ published|date("F jS, Y") }}
 * // => September 23rd, 2011
 *
 * @param  {?(Date|string|number)} input
 * @param  {string} format
 * @param  {number} [offset]  Timezone offset in minutes from GMT.
 * @param  {string} [abbr]    Output timezone abbreviation.
 * @return {string}           Formatted date string, or an empty string when the input is undefined, null or no date.
 */
exports.date = function (input, format, offset, abbr) {
  var l = format.length,
    date = new dateFormatter.DateZ(input),
    cur,
    i = 0,
    out = '';

  if (input === null || isNaN(date.dateZ.getTime())) {
    return '';
  }

  // 0 is an offset too (UTC, whatever the default is). A variable that is
  // missing arrives as an empty string and keeps the default.
  if (offset || offset === 0) {
    date.setTimezoneOffset(offset, abbr);
  }

  for (i; i < l; i += 1) {
    cur = format.charAt(i);
    if (cur === '\\') {
      i += 1;
      out += (i < l) ? format.charAt(i) : cur;
    } else if (dateFormatter.hasOwnProperty(cur)) {
      out += dateFormatter[cur](date, offset, abbr);
    } else {
      out += cur;
    }
  }
  return out;
};

/*!
 * Python's whitespace as a pattern source: the 29 code points
 * `str.isspace()` accepts, which `\s` matches in a Python str pattern and
 * `str.split()` splits on. @private
 */
var PY_SPACE = '\\t\\n\\v\\f\\r\\x1c-\\x20\\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000',
  // A split on it keeps the whitespace runs, as Python's re.split(r"(\s+)").
  PY_SPACE_RUN = new RegExp('([' + PY_SPACE + ']+)');

/*!
 * Patterns for `urlize` and `filesizeformat`, read as Python's `re` module
 * reads Jinja2's: `\w` is a letter, a number or `_`, `\d` a decimal digit,
 * and the case-insensitive `[a-z]`, `i` and `s` also match the letters
 * Python adds to them (U+0130, U+0131, U+017F and U+212A). Built in a
 * try/catch because an engine without Unicode property escapes (ES2018)
 * throws on them; it gets ASCII classes instead, where a digit has a class
 * form (`0-9`) and an atom form (`[0-9]`), and non-ASCII digits are not
 * read as numbers. @private
 */
var pyRe = (function () {
  function build(unicode) {
    var word = unicode ? '\\p{L}\\p{N}_' : 'A-Za-z0-9_',
      digits = unicode ? '\\p{Nd}' : '0-9',
      digit = unicode ? '\\p{Nd}' : '[0-9]',
      flag = unicode ? 'u' : '',
      notSpace = '[^' + PY_SPACE + ']',
      letter = '[a-z\\u0130\\u0131\\u017f\\u212a]',
      i = '[i\\u0130\\u0131]',
      http = 'http[s\\u017f]?://';
    return {
      url: new RegExp('^(?:(?:' + http + '|www\\.)(?:[' + word + '%-]+\\.)*(?:' + letter + '{2,63}|xn--[' + word + '%]{2,59})' +
        '|(?:[' + word + '%-]{2,63}\\.)+(?:com|net|' + i + 'nt|edu|gov|org|' + i + 'nfo|m' + i + 'l)' +
        '|' + http + '(?:' + digit + '{1,3}(?:\\.' + digit + '{1,3}){3}|\\[(?:[' + digits + 'a-f]{0,4}:){2}(?:[' + digits + 'a-f]{0,4}:?){1,6}\\]))' +
        '(?::' + digit + '{1,5})?(?:[/?#]' + notSpace + '*)?$', 'i' + flag),
      email: new RegExp('^' + notSpace + '+@[' + word + '][' + word + '.-]*\\.[' + word + ']+$', flag),
      scheme: new RegExp('^[' + word + '.+-]{2,}:/{0,2}$', flag),
      decimal: unicode ? new RegExp('\\p{Nd}', 'u') : null,
      nonAscii: unicode ? new RegExp('[^\\x00-\\x7f]', 'gu') : null
    };
  }
  try {
    return build(true);
  } catch (e) {
    return build(false);
  }
}());

/**
 * Convert the input to a string (Jinja2's `string`): undefined and null
 * give the empty string, any other value its JavaScript text.
 *
 * @example
 * {{ 12345|string|length }}
 * // => 5
 *
 * @param  {*} input
 * @return {string}
 */
exports.string = function (input) {
  return asText(input);
};

/**
 * The `[key, value]` pairs of a mapping (Jinja2's `items`), in the order of
 * its keys. Any other value gives an empty list: Jinja2 gives one for an
 * undefined value and raises for a value that is not a mapping.
 *
 * @example
 * {% for k, v in {"a": 1, "b": 2}|items %}{{ k }}={{ v }};{% endfor %}
 * // => a=1;b=2;
 *
 * @param  {*} input
 * @return {Array}  List of `[key, value]` pairs.
 */
exports.items = function (input) {
  if (!input || typeof input !== 'object' || utils.isArray(input)) {
    return [];
  }
  return utils.map(utils.keys(input), function (k) {
    return [k, input[k]];
  });
};

/**
 * Read an attribute of a value (Jinja2's `attr`) as `value.name` reads it:
 * a key of a mapping or a property of a JavaScript value. Gives undefined
 * for an undefined or null value, for a name that is not a string, and for
 * `__proto__`, `constructor` and `prototype`: the name can come from data,
 * so the filter applies, when it runs, the prototype-chain guard that
 * `value.name` gets when the template compiles.
 *
 * @example
 * {{ user|attr("name") }}
 * // => Ada
 *
 * @param  {*}      input
 * @param  {string} name  Attribute name.
 * @return {*}
 */
exports.attr = function (input, name) {
  if (input === undefined || input === null || typeof name !== 'string' || dangerousProps.indexOf(name) !== -1 || utils.protoMember(input, name)) {
    return undefined;
  }
  return input[name];
};

/*!
 * The whitespace Python's `float()` strips around a number: the ASCII
 * whitespace of C's `isspace`, and Python's whitespace above U+007F. The
 * separators U+001C to U+001F are whitespace to `str.isspace()`, but make
 * `float()` raise. @private
 */
var FLOAT_SPACE = new RegExp('[\\t\\n\\v\\f\\r \\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]'),
  PY_FLOAT = /^[+-]?(?:(?:\d(?:_?\d)*(?:\.(?:\d(?:_?\d)*)?)?|\.\d(?:_?\d)*)(?:e[+-]?\d(?:_?\d)*)?|inf(?:inity)?|nan)$/i;

/*!
 * The ASCII digit for a non-ASCII decimal digit, which Python's `float()`
 * reads as its value (Unicode encodes decimal digits in runs of ten, from 0
 * to 9). Any other character is kept, and makes the number invalid.
 * @private
 */
function decimalValue(ch) {
  var cp = ch.codePointAt(0), zero = cp;
  if (!pyRe.decimal.test(ch)) {
    return ch;
  }
  while (pyRe.decimal.test(String.fromCodePoint(zero - 1))) {
    zero -= 1;
  }
  return String((cp - zero) % 10);
}

/*!
 * Read a value as Python's `float()` does: a number as it is, a boolean as
 * 0 or 1, and a string of digits (single underscores allowed between them)
 * with an optional sign, fraction and exponent, or inf, infinity or nan in
 * any case, inside optional whitespace. Returns undefined where Python
 * raises. @private
 */
function pyFloat(value) {
  var start = 0, end, s;
  if (typeof value === 'number') {
    return value;
  }
  if (typeof value === 'boolean') {
    return value ? 1 : 0;
  }
  if (typeof value !== 'string') {
    return undefined;
  }
  if (pyRe.decimal) {
    value = value.replace(pyRe.nonAscii, decimalValue);
  }
  // A pattern such as [\s]+$ takes quadratic time on a long run of
  // whitespace inside the value, so the ends are trimmed with a loop.
  end = value.length;
  while (start < end && FLOAT_SPACE.test(value.charAt(start))) {
    start += 1;
  }
  while (end > start && FLOAT_SPACE.test(value.charAt(end - 1))) {
    end -= 1;
  }
  s = value.slice(start, end);
  if (!PY_FLOAT.test(s)) {
    return undefined;
  }
  s = s.replace(/_/g, '').toLowerCase();
  if (s.indexOf('inf') !== -1) {
    return (s.charAt(0) === '-') ? -Infinity : Infinity;
  }
  if (s.indexOf('nan') !== -1) {
    return NaN;
  }
  return Number(s);
}

/* global BigInt */
/*!
 * Python's text of an integral number: every digit, where JavaScript writes
 * 1e+21 and above in exponent form. An engine without BigInt keeps
 * JavaScript's text. @private
 */
function intText(x) {
  return (Math.abs(x) >= 1e21 && typeof BigInt === 'function') ? BigInt(x).toString() : String(x);
}

/*!
 * Python's `'%.1f' % x` for the positive sizes `filesizeformat` divides
 * out: a value exactly halfway between two tenths rounds to the even one,
 * where `toFixed` rounds up (1.25 gives 1.2, 1.75 gives 1.8). @private
 */
function fixed1(x) {
  var whole;
  if (isNaN(x)) {
    return 'nan';
  }
  if (x === Infinity) {
    return 'inf';
  }
  if (x >= 1e21) {
    return intText(x) + '.0';
  }
  if (Number.isInteger(x * 4) && (x * 4) % 2 !== 0) {
    whole = Math.floor(x);
    return String(whole) + ((x - whole === 0.25) ? '.2' : '.8');
  }
  return x.toFixed(1);
}

/*!
 * filesizeformat's units: 1000 or 1024 to the powers 2 to 9, as doubles.
 * Python compares a size with the exact integer, and the double 1e24 lies
 * just below 10 ** 24, so a size equal to it is still in ZB (1e27 lies
 * above 10 ** 27, where `<` already gives Python's answer). @private
 */
var SIZE_UNITS = (function () {
  var binary = [], unit = 1024, i;
  for (i = 0; i < 8; i += 1) {
    unit *= 1024;
    binary.push(unit);
  }
  return {
    decimal: { sizes: [1e6, 1e9, 1e12, 1e15, 1e18, 1e21, 1e24, 1e27], names: ['kB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'] },
    binary: { sizes: binary, names: ['KiB', 'MiB', 'GiB', 'TiB', 'PiB', 'EiB', 'ZiB', 'YiB'] }
  };
}());

/**
 * Format a number of bytes as a human-readable file size (Jinja2's
 * `filesizeformat`): `13 kB`, `4.1 MB`, `102 Bytes`. Decimal units by
 * default; a truthy second argument gives binary units (KiB, MiB, ...).
 * The input is read as Python's `float()` reads it: a number, a boolean, or
 * a numeric string such as `"1_000"` or `" 12 "`. A value it cannot read
 * is returned unchanged, where Jinja2 raises.
 *
 * @example
 * {{ 1234567|filesizeformat }}
 * // => 1.2 MB
 *
 * @example
 * {{ 1536|filesizeformat(true) }}
 * // => 1.5 KiB
 *
 * @param  {*}       input
 * @param  {boolean} [binary=false]  Use binary (1024-based) units.
 * @return {*}       The formatted size, or the input when it is not a number.
 */
exports.filesizeformat = function (input, binary) {
  var bytes = pyFloat(input),
    base = binary ? 1024 : 1000,
    units = binary ? SIZE_UNITS.binary : SIZE_UNITS.decimal,
    i,
    unit;

  if (bytes === undefined) {
    return input;
  }
  if (bytes === 1) {
    return '1 Byte';
  }
  if (bytes < base) {
    // Python's int() raises on -inf.
    return (bytes === -Infinity) ? input : intText(Math.trunc(bytes)) + ' Bytes';
  }
  for (i = 0; i < units.sizes.length; i += 1) {
    unit = units.sizes[i];
    if (bytes < unit || (!binary && i === 6 && bytes === unit)) {
      return fixed1(base * bytes / unit) + ' ' + units.names[i];
    }
  }
  return fixed1(base * bytes / unit) + ' ' + units.names[units.names.length - 1];
};

/*!
 * Escape every `&`, `<`, `>`, `"` and `'`, with the bytes `escape` writes
 * (`&quot;`, `&#39;`), so a later `escape` keeps the result as it is.
 * Unlike `escape`, an `&` that starts an entity is escaped too. @private
 */
function escapeAll(s) {
  return s.replace(/[&<>"']/g, function (ch) {
    return (ch === '&') ? '&amp;' : escapeHtmlRest(ch);
  });
}

/**
 * HTML-escape the input even when it is already escaped (Jinja2's
 * `forceescape`): every `&` becomes `&amp;`. The output is marked safe. A
 * double quote is written `&quot;`, as `escape` writes it, where Jinja2
 * writes `&#34;`.
 *
 * @example
 * {{ "<b>&amp;</b>"|forceescape }}
 * // => &lt;b&gt;&amp;amp;&lt;/b&gt;
 *
 * @param  {*} input
 * @return {string}
 */
exports.forceescape = function (input) {
  return escapeAll(asText(input));
};
exports.forceescape.safe = true;

/*!
 * urlize's patterns: the opening run a word may start with, and the pairs
 * whose closing characters move back from the trailing run into a link
 * that opens more of them than it closes. @private
 */
var URL_LEAD = /^(?:[(<]|&lt;)+/,
  URL_PAIRS = [['(', ')'], ['<', '>'], ['&lt;', '&gt;']];

/*!
 * Where the trailing punctuation of a word starts: the longest run of `)`,
 * `>`, `.`, `,`, a newline and `&gt;` at its end. The run splits one way
 * only, so scanning it from the end finds the start Jinja2's
 * `([)>.,\n]|&gt;)+$` finds, in linear time. @private
 */
function trailingStart(s) {
  var j = s.length;
  for (;;) {
    if (j >= 4 && s.slice(j - 4, j) === '&gt;') {
      j -= 4;
    } else if (j >= 1 && ')>.,\n'.indexOf(s.charAt(j - 1)) !== -1) {
      j -= 1;
    } else {
      return j;
    }
  }
}

/*!
 * How many times `sub` occurs in `s`, without overlap (Python's
 * `str.count`). @private
 */
function occurrences(s, sub) {
  return s.split(sub).length - 1;
}

/*!
 * The rel attribute urlize writes: the words of `rel`, `nofollow` when
 * asked, and `noopener`, each once, sorted. @private
 */
function relValue(rel, nofollow) {
  var parts = (typeof rel === 'string') ? rel.split(PY_SPACE_RUN) : [],
    words = [],
    i;
  // The split keeps the whitespace runs at the odd indexes.
  for (i = 0; i < parts.length; i += 2) {
    if (parts[i] && words.indexOf(parts[i]) === -1) {
      words.push(parts[i]);
    }
  }
  if (nofollow && words.indexOf('nofollow') === -1) {
    words.push('nofollow');
  }
  if (words.indexOf('noopener') === -1) {
    words.push('noopener');
  }
  return words.sort().join(' ');
}

/*!
 * A URL as urlize shows it: cut to `limit` characters (a Python slice, so a
 * negative limit drops characters from the end) and followed by `...` when
 * it is longer. A limit that is not an integer leaves it whole. @private
 */
function trimUrl(url, limit) {
  var cps;
  if (!Number.isInteger(limit)) {
    return url;
  }
  cps = codePoints(url);
  return (cps.length > limit) ? cps.slice(0, limit).join('') + '...' : url;
}

/**
 * Turn the URLs and email addresses in a text into links (Jinja2's
 * `urlize`), with Jinja2 3.1.6's rules: `http://`, `https://` and `www.`
 * links, bare domains under com, net, int, edu, gov, org, info and mil,
 * IPv4 and IPv6 hosts, `mailto:` and plain email addresses. A leading `(`
 * and a trailing `.`, `,` or `)` stay outside the link, unless a `)`
 * closes a `(` inside it. The text is HTML-escaped first (a double quote
 * as `&quot;`, where Jinja2 writes `&#34;`) and the output is marked safe.
 * Links get `rel="noopener"`.
 *
 * Arguments are positional: `urlize(trim_url_limit, nofollow, target, rel,
 * extra_schemes)`; pass `none` for one to leave unset. An argument Jinja2
 * rejects is ignored: a limit that is not an integer, an extra scheme that
 * is not a scheme prefix.
 *
 * @example
 * {{ "see www.example.com."|urlize }}
 * // => see <a href="https://www.example.com" rel="noopener">www.example.com</a>.
 *
 * @example
 * {{ "http://example.com/very/long/path"|urlize(18) }}
 * // => <a href="http://example.com/very/long/path" rel="noopener">http://example.com...</a>
 *
 * @param  {*}       input
 * @param  {number}  [trimUrlLimit]   Show a URL cut to this many characters, followed by `...`.
 * @param  {boolean} [nofollow=false] Add `nofollow` to the rel attribute.
 * @param  {string}  [target]         Value of a target attribute.
 * @param  {string}  [rel]            Words added to the rel attribute.
 * @param  {Array}   [extraSchemes]   Prefixes such as `"tel:"` or `"ftp://"` that also start a link.
 * @return {string}
 */
exports.urlize = function (input, trimUrlLimit, nofollow, target, rel, extraSchemes) {
  var relAttr = ' rel="' + escapeAll(relValue(rel, nofollow)) + '"',
    targetAttr = target ? ' target="' + escapeAll(asText(target)) + '"' : '',
    limit = (typeof trimUrlLimit === 'boolean') ? +trimUrlLimit : trimUrlLimit,
    schemes = utils.isArray(extraSchemes) ? extraSchemes.filter(function (s) {
      return typeof s === 'string' && pyRe.scheme.test(s);
    }) : [],
    words = escapeAll(asText(input)).split(PY_SPACE_RUN),
    head, middle, tail, lead, end, pair, moves, at, i, p, n;

  for (i = 0; i < words.length; i += 1) {
    head = '';
    middle = words[i];
    lead = URL_LEAD.exec(middle);
    if (lead) {
      head = lead[0];
      middle = middle.slice(head.length);
    }
    end = trailingStart(middle);
    tail = middle.slice(end);
    middle = middle.slice(0, end);
    // A link that opens more than it closes takes back as many closing
    // characters from the tail as it opens, with what lies before them.
    for (p = 0; p < URL_PAIRS.length; p += 1) {
      pair = URL_PAIRS[p];
      if (occurrences(middle, pair[0]) > occurrences(middle, pair[1])) {
        moves = Math.min(occurrences(middle, pair[0]), occurrences(tail, pair[1]));
        for (n = 0, at = 0; n < moves; n += 1) {
          at = tail.indexOf(pair[1], at) + pair[1].length;
        }
        middle += tail.slice(0, at);
        tail = tail.slice(at);
      }
    }
    if (pyRe.url.test(middle)) {
      middle = '<a href="' + ((middle.indexOf('https://') === 0 || middle.indexOf('http://') === 0) ? '' : 'https://') + middle + '"' +
        relAttr + targetAttr + '>' + trimUrl(middle, limit) + '</a>';
    } else if (middle.indexOf('mailto:') === 0 && pyRe.email.test(middle.slice(7))) {
      middle = '<a href="' + middle + '">' + middle.slice(7) + '</a>';
    } else if (middle.indexOf('@') !== -1 && middle.indexOf('www.') !== 0 && middle.charAt(0) !== '@' && middle.indexOf(':') === -1 && pyRe.email.test(middle)) {
      middle = '<a href="mailto:' + middle + '">' + middle + '</a>';
    } else {
      for (n = 0; n < schemes.length; n += 1) {
        if (middle !== schemes[n] && middle.indexOf(schemes[n]) === 0) {
          middle = '<a href="' + middle + '"' + relAttr + targetAttr + '>' + middle + '</a>';
        }
      }
    }
    words[i] = head + middle + tail;
  }
  return words.join('');
};
exports.urlize.safe = true;
