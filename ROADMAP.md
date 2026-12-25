# Roadmap

Planned work for `@rhinostone/swig`. Updated each release.

For bug reports and feature requests, file an issue at [gina-io/swig](https://github.com/gina-io/swig/issues).

---

## Next

Nothing is scheduled for the next release yet.

## Future (post-2.0)

| Status | Item |
| --- | --- |
| Planned | Async parse path for the remaining dynamic targets — runtime-resolved `{% import %}` / `{% from %}` paths on the async-codegen branch. Static-target async dispatch shipped in 2.2.0; dynamic `{% extends %}` shipped in 2.5.2 (native + Twig + Jinja2) and dynamic `{% include %}` paths already resolve (the include path has always been an expression). Dynamic `import` / `from` are on hold pending consumer demand. |
| Planned | Modern browser-test harness. The legacy phantomjs runner was removed; a replacement (e.g. Playwright or JSDOM) has not yet landed. In the interim, CI builds the four browser bundles and renders a template set through each in a Node vm context, comparing the output with the Node library. (The `mocha` → `node:test` runner migration, the `expect.js` → in-repo assertion-shim swap, and the `blanket` → `node:test` built-in coverage migration have all shipped.) |
| On demand | Ahead-of-time browser support for the Twig, Jinja2, and Django frontends, in two parts that ship together. Runtime-only bundles: the shared runtime factory already supports them, and each flavor needs its own bundle entry and build target, since filter catalogs are per-flavor. A flavor-aware compile step: `swig compile --register` compiles with the native parser only, so flavor templates are precompiled programmatically until it lands. The native `dist/swig.runtime.min.js` shipped in 2.8.0; the flavor pieces land when a consumer needs them. |
| On demand | Remaining edges around custom tags and imports: in the fragments a custom tag receives, a filter after a bracket after a string or number literal (`"abc"[j]|upper`) fails to compile, and a member called through a bracket, such as `o["hasOwnProperty"]("a")`, throws « Cannot convert undefined or null to object »; and the sync `{% from %}` of a name the imported file does not export throws in swig-twig and swig-jinja2, where the async render path binds nothing. |
| On demand | Remaining native parser edges: `{#}`, where the comment open and close overlap, is read as a comment in all four flavors when it stands alone or directly between two tags (beside text it stays text), where Django renders it as text; a native `{% for %}` over a numeric subscript in parentheses, such as `arr[(0)]`, still fails to compile; and the `{% autoescape %}` tag takes only `"html"` or `"js"` as a string, while the `autoescape` option passes any string to the `e` filter. |
| On demand | Remaining edges in variable reads and macro scope. In native swig, swig-twig and swig-jinja2 an include inside a macro, on the sync render path, sees only the macro's parameters named like a standard JavaScript global, a name the compiled code uses, an `Object.prototype` member, a word that only strict-mode JavaScript reserves or `await`, where Jinja2 shows it every parameter; a context key that holds null and is named like another JavaScript global, such as `setTimeout`, still lets that global through; and a `{% set %}` of a macro parameter with another name stays in the context after the call, where Jinja2 drops it. In swig-jinja2 a macro default that reads an earlier parameter with another name reads a context key of that name when the context holds one, where Jinja2 reads the parameter; a parameter without a default after one with a default takes that default, where Jinja2 refuses the macro; and a null or undefined loop item reads a macro parameter of the loop variable's name. swig-django renders a variable whose name starts with an underscore, where Django refuses it at compile. |
| On demand | Rendering a parent block's content with swig-jinja2 `{{ super() }}` and swig-twig `{{ parent() }}`, which fail at compile with a clear error since 2.12.4. |
| On demand | Remaining edges in the `date` formats, in all four flavors: `O` and `Z` print the opposite sign of PHP's, and `O` misprints half-hour and ten-hour offsets; and on a host whose own time zone has a clock change, a date formatted with a fixed offset, the default `0` included, can print an hour off near that change. |
| On demand | Macros on the async render path whose body holds an `{% include %}`, `{% import %}`, `{% from %}` or `{% block %}`. Since 2.9.4, calling such a macro there throws a clear error, and a template that only defines it renders. |

---

## Completed

### v2.13.0 (December 2026)

- `setDefaultTZOffset()` accepts `'local'`, in all four flavors and the runtime-only build: a date filter given no offset formats each date with the offset that date has in the process's own time zone, so summer and winter dates both print the right hour in a zone with a clock change. The default stays 0.
- The `date` filter uses an offset of `0` in swig, swig-twig and swig-jinja2, so a template can ask for UTC when the default offset is another one.
- The `date` format `h` prints `12` at noon and at midnight, in all four flavors.
- All five packages released in lockstep at `2.13.0`.

### v2.12.6 (November 2026)

- A template function compiled with `codegenMode: 'async'` and registered with `register()`, `registerBundle()` or `run(tpl, locals, path)` no longer prints `[object Promise]` when a sync render reaches it, in all four flavors and the runtime-only build: a sync `{% include %}` of it now fails with an error that names the template.
- On the async render path, the check for an await in compiled code blanks string literals in one pass, in all four flavors, so a long line of a custom tag's code holding an unclosed quote and many escaped quotes no longer takes seconds to compile; the check's answers are unchanged.
- All five packages released in lockstep at `2.12.6`.

### v2.12.5 (November 2026)

- A `{% for %}` loop, in all four flavors, and a swig-django `{% cycle %}` tag no longer fail to compile when `Math.random()` returns a value under 1e-6, about one draw in a million.
- A template function compiled with `codegenMode: 'async'` and registered with `register()`, `registerBundle()` or `run(tpl, locals, path)` is used on the async render path in all four flavors, before the loader; a sync-compiled registration is still used by the sync calls only.
- swig-django: a `{% cycle %}` tag keeps its position for one render of its template, as Django keeps it: an included template's cycle starts again at each include, and a cycle inside a `{% with %}` body carries on across the iterations of an enclosing loop.
- Recompile precompiled swig-django templates that hold a `{% cycle %}` tag with 2.12.5: a template compiled by 2.12.4 keeps its old cycle positions until it is recompiled.
- All five packages released in lockstep at `2.12.5`.

### v2.12.4 (November 2026)

- In native swig, swig-twig and swig-jinja2 a variable named with a JavaScript reserved word, such as `{{ class }}`, renders its value from the context, where it failed to compile, and a loop variable or a macro parameter named like a name the compiled code uses, such as `_output` or `_ext`, no longer hides that name.
- A name an object gets only from `Object.prototype`, such as `{{ toString }}` or `{{ obj.toString }}`, reads as missing in all four flavors, and a context key that holds null or undefined and is named like a standard JavaScript global or a name the compiled code uses, such as `Math` or `_output`, no longer lets that global or name through.
- A call of a method that a value gets only from `Object.prototype`, such as `o.hasOwnProperty("a")` or `o.toString()` on a plain object, renders an empty string in native swig, swig-twig and swig-jinja2: test for a key with `"a" in o` (native swig) or `o.a is defined` (swig-twig and swig-jinja2), and print the value with `{{ o }}`.
- swig-jinja2 `{{ super() }}` and swig-twig `{{ parent() }}` fail at compile with a clear error, since neither flavor renders a parent block's content.
- On the async render path a macro that holds the word `await` in its text, in a string or as a name no longer throws the error meant for a macro that holds an include, import, from import or block.
- Recompile precompiled templates with 2.12.4: a template compiled by 2.12.3 or earlier keeps its old behaviour for these fixes, except swig-django's reading of functions from `Object.prototype`, which its runtime decides.
- All five packages released in lockstep at `2.12.4`.

### v2.12.3 (November 2026)

- Native swig's `{% autoescape %}` tag fails at compile with no argument or with a string other than `"html"` or `"js"`, where it turned escaping off or gave HTML escaping, and the end of a nested region restores the enclosing region instead of the template default.
- In native swig an `autoescape` option set to undefined reads as true, per call and in the instance options, where it turned escaping off.
- Native swig keeps text that is not a whole comment, such as text that ends with `#}` or an unclosed `{#`, where it rendered nothing.
- Native swig refuses a second `{% else %}`, or an `{% elseif %}` after the else branch, with a clear compile error; a native `{% for %}` loops over a numeric subscript such as `arr[0]`; and native `groupBy` leaves out a null or undefined item instead of failing.
- Recompile precompiled templates with 2.12.3: a template compiled by 2.12.2 keeps its old output for the native autoescape and comment fixes.
- All five packages released in lockstep at `2.12.3`.

### v2.12.2 (November 2026)

- A key from the template data that an object gets only from `Object.prototype`, such as `__defineGetter__` or `hasOwnProperty`, now reads as missing in a subscript, in a call on one and in swig-jinja2's attribute reader of `groupby`, `sum` and `attr`, and native `in` no longer finds those members.
- A key in the data, a template name or a block name that is also the name of an `Object.prototype` member is read as an own key: loops, macro calls and includes no longer fail on a key named `hasOwnProperty`, the grouping filters group such values, copies of an object keep a `"__proto__"` key as an own key, and the memory loader no longer serves an inherited member as template source.
- Names every object gets from `Object.prototype` no longer reach a template through an async `{% from %}` in swig-twig and swig-jinja2, a native block named `__proto__` fails to compile, and an object-literal key `"__proto__"` is an own key.
- Recompile precompiled templates with 2.12.2: code compiled by an earlier release keeps its old answer for native `in` and for an object-literal key `"__proto__"`, and a template compiled by 2.12.2 needs the 2.12.2 runtime.
- All five packages released in lockstep at `2.12.2`.

### v2.12.1 (November 2026)

- Security: a key from the template data that names `__proto__`, `constructor` or `prototype` now reads as missing in a subscript, in a call on one, in the bracket fragments a tag registered with `setTag` receives and in the attribute argument of swig-jinja2's `groupby` and `sum`, and a native `{% set %}` target given such a key throws when the template runs. Recompile precompiled templates with 2.12.1 to pick this up. See the [security advisories](https://github.com/gina-io/swig/security/advisories).
- All five packages released in lockstep at `2.12.1`.

### v2.12.0 (November 2026)

- swig-jinja2 gains Jinja2's filters `attr`, `filesizeformat`, `forceescape`, `items`, `string` and `urlize`, which 2.11.0 rejected as unknown filters.
- swig-django: `pluralize` reads a string count as Django does, with Python's `float()`.
- All five packages released in lockstep at `2.12.0`.

### v2.11.0 (November 2026)

- swig-jinja2 and swig-django: `==` and `!=` compare as Python does, where they were JavaScript's loose operators, and `in` compares the items of a list with that equality. Recompile precompiled templates to pick this up. Native `@rhinostone/swig` and swig-twig do not change.
- swig-jinja2 gains Jinja2's comparison tests (`eq`, `equalto`, `ne`, `lt`, `lessthan`, `le`, `gt`, `greaterthan`, `ge`), and its tests that take one argument fail when reached with none or with two, as in Jinja2.
- All five packages released in lockstep at `2.11.0`.

### v2.10.0 (November 2026)

- A filter or test name the instance does not hold now fails as in each reference engine: a compile error wherever it stands in swig-twig and swig-django; in swig-jinja2 a compile error too, except directly inside an `if` or an inline-if, where the same error is thrown when the expression is reached. Register custom filters and tests before the compile that uses them. Native `@rhinostone/swig` does not change.
- swig-jinja2 gains the tests `is integer` and `is float` and the guards `"name" is filter` and `"name" is test`.
- Expression errors in swig-twig, swig-jinja2 and swig-django name their line and file, and in swig-twig and swig-jinja2 an error names the right line after a `-%}` or `-}}` that strips line breaks.
- All five packages released in lockstep at `2.10.0`.

### v2.9.13 (October 2026)

- A filter whose input is `undefined` or `null` no longer fails or prints `[object Object]`, in all four flavors: a filter after a filter or a call that found nothing renders an empty string; swig-django's string filters read None as the text None, as Django does; swig-twig `date` gives the current date for a missing value, as Twig does.
- A filter or call result that is `undefined` or `null` reads as an empty string at an arithmetic, `~` or unary operand, as a variable holding one does.
- The async render path keeps compiled templates in the instance's cache: a template, an included partial and an extends parent are loaded and compiled once, and an edited template needs `invalidateCache()`, as on the sync path.
- `renderFile` on the async render path calls its callback once when the callback throws.
- swig-django `add` gives an empty string for operands Python cannot add, as Django does.
- All five packages released in lockstep at `2.9.13`.

### v2.9.12 (October 2026)

- Blocks nested in blocks follow one chain of definitions per block name, on the sync and async render paths, in all four flavors: native `{% parent %}` in a nested block, or in a block nested in an override, renders the next definition of its name, a block rendered through `{% parent %}` keeps the overrides of the blocks nested in it, and a block nested in any block of an extending template is a definition of its name.
- A block that renders itself through a nested block or `{% parent %}` fails with an error naming the block.
- The 2.9.11 notes corrected: the filter binding change also holds in `{% set %}`, `{% elseif %}` and `{% for %}` arguments.
- All five packages released in lockstep at `2.9.12`.

### v2.9.11 (October 2026)

- Native swig: an output whose variable is followed by a filter of its own renders an empty string when the last filter returns `undefined` or `null`, and outputs under a string escape strategy or inside an `{% autoescape %}` region follow the 2.9.10 rule for missing subscripts and calls.
- Native swig: a filter in a `{% set %}`, `{% if %}`, `{% elseif %}`, `{% for %}`, `{% include %}` or `{% filter %}` argument applies to its own operand, as it does in an output, and a filter after a literal in an output applies to that literal.
- All five packages released in lockstep at `2.9.11`.

### v2.9.10 (October 2026)

- swig, swig-twig and swig-jinja2: a subscript or member of a missing value renders an empty string instead of the text `undefined` or a `Cannot read properties of undefined` error, and reads as an empty string where it enters a filter or an arithmetic, `~` or unary operand.
- swig and swig-twig: an output that comes out `undefined` or `null` renders an empty string, as it already did in swig-jinja2.
- All five packages released in lockstep at `2.9.10`.

### v2.9.9 (October 2026)

- swig-django: a variable that fails to resolve reaches its filters as `""`, as in Django; `{% for %}` reads a mapping's own `items`, `keys` or `values` key before the dict method, binds one loop variable over `.items` to key-value pairs, and runs no item for those names over a value that is not a mapping; `not`, `in` and the comparisons bind at Django's levels; `{% cycle %}` escapes with a string autoescape strategy.
- swig-jinja2: `true`, `false` and `none`, each also capitalised, are constants, with the tests `true` and `false`.
- All four flavors: `and`, `or`, `not`, `in` and `not in` read as operators when `(` follows them with no space.
- swig-jinja2 `{% else %}` and swig-django `{% else %}` and `{% empty %}` reject arguments when the template compiles.
- swig-twig, swig-jinja2 and swig-django: a key named `_ext`, `_utils` or `Math` in the template context no longer replaces the engine helpers.
- All five packages released in lockstep at `2.9.9`.

### v2.9.8 (October 2026)

- On the async render path a call of an imported macro puts in place only the names of the imported template that its macros can reach, instead of every name the template bound, so a page making many calls into an import renders faster (about five times for 2000 calls into a 20-macro import, against 2.9.7).
- On the async render path, code that comes into an imported macro from the importing side no longer sees the imported template's names that the imported macros cannot reach, as on the sync render path.
- All five packages released in lockstep at `2.9.8`.

### v2.9.7 (October 2026)

- Native swig, swig-twig and swig-jinja2 on the sync render path: `{% import %}` and `{% from %}` run the imported file's own imports and macros in a scope of the import instead of rewriting their code by name, so the templates that rewrite broke render as on the async render path: macros named `k` or `sa` or with a `$` in the name, parameters, set targets and aliases named like a macro of the same file, an import under the importer's own alias, and, in swig-twig and swig-jinja2, `{% from %}` macros that call a macro of their file the `from` does not name.
- On the sync render path an imported file's own imports are no longer reachable through the importer's alias, as on the async render path.
- All five packages released in lockstep at `2.9.7`.

### v2.9.6 (October 2026)

- Security: with the default memory cache, the locals given in the options of `render`, `compile` or `compileFile` no longer reach later calls for the same file.
- Security: a render without call-time locals, and `run` without locals, work on a copy of the instance's default locals instead of writing into them.
- Security: a render works on a copy of the locals object the caller passes, so a later or concurrent render given the same object no longer sees the names it set; an include still shares its includer's context.
- Native swig on the async render path: `{% parent %}` renders the parent block's content.
- Native swig, swig-twig and swig-jinja2 on the async render path: an imported template's own macros, sets and imports stay local to it, as on the sync path.
- All five packages released in lockstep at `2.9.6`.

### v2.9.5 (October 2026)

- Security: on the async render path, a template that includes, imports or extends itself, directly or through other templates, no longer loads templates until the process runs out of memory. An extends cycle fails with the sync path's error, and a render fails when it would load a template while 1000 are in progress.
- Security: with the default memory cache, a page's override of a block nested inside another block, an `if` or a `for` loop no longer shows on other pages that extend the same layout, and native `{% parent %}` in a middle template that was in the compile cache no longer renders its block twice.
- All five packages released in lockstep at `2.9.5`.

### v2.9.4 (October 2026)

- An `{% import %}` or `{% from %}` on the sync render path no longer discards what the template rendered before it (native swig, swig-twig, swig-jinja2): a doctype line, the parent output before a block of an extends child, and the output of a for loop or a macro body that holds the tag now render.
- On the async render path, an `{% include %}`, `{% import %}`, `{% from %}` or `{% block %}` inside a for loop, a with, a filter or apply tag, a set block or a Django spaceless block renders as on the sync path, in all four flavors; before, such a template failed to compile. A macro holding one of those tags throws a clear error when it is called there.
- swig-jinja2 loop filters (`{% for x in xs if cond %}`) work as in Jinja2.
- All five packages released in lockstep at `2.9.4`.

### v2.9.3 (October 2026)

- swig-jinja2 and swig-django for-loops bind their variables as Jinja2 and Django do: one loop variable over a mapping binds each key, where it bound each value, and two loop variables over a list unpack each item, where they bound the index and the item, so `{% for k, v in d|dictsort %}` (swig-jinja2) and `{% for k, v in pairs %}` (swig-django) bind the key and the value. Two loop variables over a mapping still bind the key and the value.
- All five packages released in lockstep at `2.9.3`.

### v2.9.2 (October 2026)

- Security: swig-twig ranges (`a..b`) and `batch`, and swig-jinja2 `slice` and `batch`, stop at 1,000,000 elements. They built an array from a number in the template data, so a large number could exhaust the heap and abort the process, and a swig-twig range whose values reach 2^53 never ended. A longer range or slice is now empty, and a larger batch size leaves the last chunk unpadded.
- All five packages released in lockstep at `2.9.2`.

### v2.9.1 (October 2026)

- Security: `striptags` in every flavor, `trim` in swig-twig and swig-jinja2, swig-jinja2 `format`, and swig-django `truncatewords`, `pluralize`, `slugify` and `floatformat` run in linear time with the same output. Their regexes took time quadratic in the input length on some inputs, so a template that applied one of them to request data could be made to block the event loop.
- The Express example no longer has its catch-all route, which rendered any `.html` file a URL named as a template.
- All five packages released in lockstep at `2.9.1`.

### v2.9.0 (October 2026)

- `in` tests membership in swig-twig, swig-jinja2 and swig-django, as Twig, Jinja2 and Django do: a list holds an item, a string a substring, and a mapping a key (Jinja2, Django) or a value (Twig). Native swig keeps the JavaScript `in`, which tests an object's keys or an array's indices.
- `not in` in swig-twig, swig-jinja2 and swig-django.
- An OpenSSF Scorecard badge on the README of each package.
- All five packages released in lockstep at `2.9.0`.

### v2.8.4 (October 2026)

- Fixed the `autoescape` option of `@rhinostone/swig` set to an escape strategy name: `'js'` and `'html'` work as documented. The value was written into the compiled template as code, so these failed with a ReferenceError and an option built from untrusted input could run as code; a value holding a double quote or a line break is now rejected with an error.
- Fixed a `filename` option that is not a string, such as a number, which 2.8.3 no longer compiled with `import`, `from` and `extends` on the async render path; `include` now compiles with a number too. All four frontends.
- All five packages released in lockstep at `2.8.4`.

### v2.8.3 (October 2026)

- Security: the template compiler escapes the including template's filename before writing it into the compiled function body, so a double quote in a `filename` option can no longer break out of the generated string literal (GHSA-q89c). Escaping is centralized in the code generator, which also fixes a latent broken-JS bug for backslash paths through `import`, `from` and `extends`.
- All five packages released in lockstep at `2.8.3`.

### v2.8.2 (October 2026)

- Fixed two hangs that request data can reach. swig-jinja2's `wordwrap` with a width below 1, as a number or as a string such as `"0"`, ran for four to six seconds and took more than 2 GB of memory before a RangeError; it now returns the input unchanged, and a width between 0 and 1 breaks one character at a time. swig-twig's `a..b` with an infinite bound, which plain JSON produces for a number such as `1e999`, looped until the array overflowed; the range is now empty.
- Fixed parenthesized sub-expressions in every flavor. Since 2.0.0-alpha.2 a group whose operator binds more loosely than the operator outside it, a comparison grouped inside a comparison and a subscript on a `+` group were evaluated without their parentheses, and `-(-x)` failed to compile.
- Fixed swig-jinja2 expression precedence to follow Jinja2 (a unary minus before the filters and `**`, `**` read from the left, tests bound at the filter level and taking a bare argument, `not` below the comparisons) and its `lower`, `upper`, `odd` and `number` tests.
- Fixed swig-jinja2 and swig-django filters that diverged from the reference engines: Jinja2 `first`, `last`, `reverse`, `unique`, `min`, `max`, `slice`, `batch`, `sort`, `replace`, `format` and `wordwrap`, and Django `join`, `pluralize`, `truncatechars` and `truncatewords`.
- Fixed the shared engine in all four frontends: an async-mode compile has its own cache entry, a compile error is reported when no options object is passed, and the control options must be strings.
- The prototype-chain guards' error messages end with `(prototype-chain guard)` instead of `(CVE-2023-25345)`, which is the loader's directory-traversal CVE, and every package exports its `version`.
- All five packages released in lockstep at `2.8.2`.

### v2.8.0 (August 2026)

- Added ahead-of-time template registration: `swig.register(path, fn)` and `swig.registerBundle(map)` place pre-compiled template functions into the template cache under loader-normalized keys, so `include`, `compileFile`, and `renderFile` resolve them without a compiler. Available on all four frontends (native, Twig, Jinja2, Django). `swig compile --recursive --register` emits a bundle that registers itself on load and also exports the template map, so a page needs no per-template wiring.
- Added a runtime-only browser build — `dist/swig.runtime.js` and `dist/swig.runtime.min.js` (22 KB minified, roughly a quarter of the full bundle). It executes pre-compiled bundles with the full filter catalog but ships no lexer, parser, or code generator, and therefore contains no `new Function`: pages served under a strict Content-Security-Policy without `unsafe-eval` can render AOT-compiled templates. Every compiling entry point throws a clear error naming the CLI workflow instead of failing obscurely. Also available to Node as `require('@rhinostone/swig/runtime')`.
- Fixed several template-cache paths that failed silently. A registered template no longer shadows a loadable `{% extends %}` parent — the parent's source is still read through the loader, where previously registering a layout could make a child that rendered correctly start rendering an empty string with no error. The memory loader rejects a climbing path when a `basepath` is set rather than resolving it to a different template than the one requested. Passing a filepath to `run` now caches an entry a later `include` can actually use. The memory cache no longer treats inherited object members as cache hits. `register` reports a disabled cache for every falsy `cache` value, and `registerBundle` validates a whole bundle before committing any of it, so a malformed map cannot leave the registry half-populated.
- Fixed browser integration for the new bundles: a self-registering bundle finds the engine whether it is a bare global or a property of the global object (under AMD there is no bare binding, so every template previously went unregistered in silence) and warns when no engine is present; loading a runtime bundle twice, or after the full build, no longer discards existing registrations or replaces a compiler-capable instance; and the runtime entry no longer assumes `window`, so it loads in a worker. Both minified bundles now reference the source map filename that is actually written.
- All five packages (`@rhinostone/swig`, `@rhinostone/swig-core`, `@rhinostone/swig-twig`, `@rhinostone/swig-jinja2`, `@rhinostone/swig-django`) released in lockstep at `2.8.0`. Lockstep is now required rather than conventional: the frontends reference modules inside `@rhinostone/swig-core` that exist only from this version forward.

### v2.7.3 (June 2026)

- Fixed a filter-chain argument leak in the expression parsers: the per-filter argument accumulator was function-scoped and never reset between iterations, so an arg-bearing filter earlier in a chain leaked its arguments onto a later no-arg filter (e.g. `x|default("y")|upper` lowered `upper` with the leaked `["y"]`). Affected nested and parenthesized chains in the shared core parser and all filter chains in the Twig and Jinja2 frontends; the Django frontend already shipped the per-iteration reset. Runtime impact ranged from harmless (filters that ignore extra positional arguments) to wrong output (a no-arg filter consuming a leaked positional argument).
- All five packages (`@rhinostone/swig`, `@rhinostone/swig-core`, `@rhinostone/swig-twig`, `@rhinostone/swig-jinja2`, `@rhinostone/swig-django`) released in lockstep at `2.7.3`.

### v2.7.2 (June 2026)

- Fixed a regression in the v2.7.1 CVE-2023-25345 hardening: a **relative** `basepath` (e.g. `swig.loaders.fs('templates')`) wrongly rejected *every* in-root `include` / `extends` / `import` path. The root check compared each resolved template path (always absolute) against a `basepath` that had only been normalized, so a relative root matched nothing and threw `resolves outside the loader root` for legitimate templates. The `basepath` is now resolved to an absolute path before the check; absolute basepaths, the no-`basepath` default, and the directory-traversal rejections are all unchanged. The fix lives in `@rhinostone/swig-core`, so the native, Twig, Jinja2, and Django frontends all inherit it.
- All five packages (`@rhinostone/swig`, `@rhinostone/swig-core`, `@rhinostone/swig-twig`, `@rhinostone/swig-jinja2`, `@rhinostone/swig-django`) released in lockstep at `2.7.2`.

### v2.7.1 (June 2026)

- Hardened the filesystem loader against directory traversal / arbitrary local file read (CVE-2023-25345). When a `basepath` is configured, `include` / `extends` / `import` paths that resolve outside that root are now rejected — including paths supplied by an untrusted runtime variable such as `{% include userVar %}`, which could otherwise be steered to read files anywhere on disk (`{% include "../../../etc/passwd" %}`). A new third argument, `swig.loaders.fs(basepath, encoding, allowOutsideRoot)`, opts out for templates that intentionally read files from outside the root. In-root paths — including relative paths that stay within the configured root — are unaffected; only paths that escape the root are rejected, and the no-`basepath` default is unchanged. The fix lives in `@rhinostone/swig-core`, so the native, Twig, Jinja2, and Django frontends all inherit it.
- All five packages (`@rhinostone/swig`, `@rhinostone/swig-core`, `@rhinostone/swig-twig`, `@rhinostone/swig-jinja2`, `@rhinostone/swig-django`) released in lockstep at `2.7.1`. The functional change is confined to the `@rhinostone/swig-core` filesystem loader.

### v2.7.0 (June 2026)

- Added `@rhinostone/swig-django`, a Django Template Language frontend on the shared `@rhinostone/swig-core` engine — the fourth dialect in the multi-flavor family alongside native swig, `@rhinostone/swig-twig`, and `@rhinostone/swig-jinja2`. It renders real Django templates: 15 tags (`if` / `elif` / `else`, `for` / `empty` with `forloop`, `block`, `extends`, `include`, `with`, `autoescape`, `spaceless`, `comment`, `verbatim`, `cycle`, `firstof`), 42 built-in filters with Django's colon-argument syntax (`{{ value|date:"Y-m-d" }}`), and a Django-faithful variable resolver — callable attributes are auto-called (honoring `alters_data` / `do_not_call_in_templates`), numeric indexing works (`{{ list.0 }}`), and dicts iterate via `.keys` / `.values` / `.items`. Async loader support via `renderFileAsync` / `compileFileAsync` and `renderFile(path, locals, cb)` against an async loader. Autoescape and the CVE-2023-25345 guards are inherited from `@rhinostone/swig-core`. Every tag and filter was cross-checked against Django 5.2; the behavioural differences and explicit non-goals (no `{% load %}` / custom tag libraries, no `{% url %}` / `{% static %}` / `{% csrf_token %}` / `{% trans %}` / `{% blocktrans %}` framework infrastructure, no whitespace-control, no `is` tests) are documented in the Django templating guide.
- All five packages (`@rhinostone/swig`, `@rhinostone/swig-core`, `@rhinostone/swig-twig`, `@rhinostone/swig-jinja2`, `@rhinostone/swig-django`) released in lockstep at `2.7.0`. `@rhinostone/swig-core` gained an additive opt-in loop-context flag and a variable-resolver primitive (`_utils.resolve`) consumed by the Django frontend; native swig, Twig, and Jinja2 are functionally unchanged (proven byte-identical compiled output).
- Documentation housekeeping: de-linked the dead `paularmstrong/swig` issue and pull-request references in `HISTORY.md` (the upstream issue tracker is disabled), preserving every reference as plain text.

### v2.6.0 (June 2026)

- The native `json` / `json_encode` filters now HTML-escape their output (`<`, `>`, `&`, and `'` are emitted as `\u00XX` escapes) and are marked safe, so `{{ data|json }}` renders valid JSON that can be embedded directly inside a `<script>` block instead of `&quot;`-escaped text. `url_encode` is now marked safe as well — its output never contains HTML-significant characters. `url_decode` is deliberately unchanged: its output stays autoescaped, since decoded content can contain HTML. Only the native `@rhinostone/swig` flavor changes here — `@rhinostone/swig-twig` keeps `json_encode` / `url_encode` unescaped (Twig-faithful), and `@rhinostone/swig-jinja2` keeps its `tojson` (safe) / `urlencode` (not safe) split (Jinja2-faithful).
- Replaced the `expect.js` test-assertion dev dependency with a small in-repo shim, with verified behavioral parity. Dev-only — the published packages are unaffected (their only runtime dependency remains `@rhinostone/swig-core`), and the full test suite plus the CVE-2023-25345 regressions pass unchanged.
- All four packages (`@rhinostone/swig`, `@rhinostone/swig-core`, `@rhinostone/swig-twig`, `@rhinostone/swig-jinja2`) released in lockstep at `2.6.0`. The functional change is confined to native `@rhinostone/swig`'s filters; the `@rhinostone/swig-core`, `@rhinostone/swig-twig`, and `@rhinostone/swig-jinja2` runtimes are functionally identical to `2.5.3`.

### v2.5.3 (June 2026)

- Dynamic `{% extends %}` on the synchronous render path now throws a clear error pointing to the async render path (`renderFile` with `loader.async === true`), instead of a generic "template not found" / "no filename" error. Dynamic extends has always required the async render path; this only improves the diagnostic. Applies to all flavors via the shared engine.
- All four packages (`@rhinostone/swig`, `@rhinostone/swig-core`, `@rhinostone/swig-twig`, `@rhinostone/swig-jinja2`) released in lockstep at `2.5.3`.

### v2.5.2 (June 2026)

- Dynamic `{% extends %}` paths now resolve on the async render path (`renderFile(path, locals, cb)` against a loader with `loader.async === true`) across all three frontends — native `@rhinostone/swig`, `@rhinostone/swig-twig`, and `@rhinostone/swig-jinja2`. A dynamic parent (e.g. `{% extends layout_var %}`) is lowered to a deferred IR expression and resolved at render time, matching real Twig and Jinja2; previously a dynamic parent path was rejected at parse time (Twig / Jinja2) or produced a garbage template lookup (native). Static string-literal `{% extends %}` and the synchronous render path are unchanged — on the sync path a dynamic parent still requires a string literal (dispatch the chosen parent in the caller).
- All four packages (`@rhinostone/swig`, `@rhinostone/swig-core`, `@rhinostone/swig-twig`, `@rhinostone/swig-jinja2`) released in lockstep at `2.5.2`.

### v2.5.1 (May 2026)

- Restored JSDoc on the top-level `@rhinostone/swig` public API methods (`setFilter`, `setTag`, `setExtension`, `precompile`, `compile`, `compileFile`, `render`, `renderFile`, `run`, `invalidateCache`). The blocks were inadvertently stripped from `lib/swig.js` when the Swig constructor body was carved into `@rhinostone/swig-core` during the `2.0.0-alpha.1` cycle; `make build-docs` and IDE hover tooling read from `lib/swig.js`, so the documented surface for all ten methods had been missing since the carve. Doc-only restoration; `renderFile`'s block also documents the `v2.2.0` async-codegen dispatch (set `loader.async === true` on the loader to opt in).
- Cleaned two stale internal-process tracker references from `lib/tags/set.js` source comments; the explanatory content is preserved and only the dead reference tokens were dropped.
- Dev-tooling modernization riding the same release: retired the unmaintained `phantomjs` browser-test toolchain (also dropped the vulnerable `form-data` from the dev tree); bumped the example/development `express` dependency from `~3` to `^4` (also dropped the vulnerable `morgan` and `minimist` from the dev tree); bumped the test-utility `lodash` dependency from `~1.3.1` to `^4` (cleared five `lodash` advisories from the dev tree); migrated the test toolchain from `mocha` 1.12.0 to the Node built-in `node:test` runner with built-in line coverage (cleared the six remaining dev-tree audit findings, taking `npm audit` to zero); migrated the ESLint dev dependency from 8.x to 9.x with the new flat-config (`.eslintrc.json` → `eslint.config.js`), clearing the six "deprecated by maintainer" Socket Low alerts on the repo scan. None of this affects the published runtime — only the dev/CI toolchain.
- All four packages (`@rhinostone/swig`, `@rhinostone/swig-core`, `@rhinostone/swig-twig`, `@rhinostone/swig-jinja2`) released in lockstep at `2.5.1`. The runtime in `@rhinostone/swig-core` / `@rhinostone/swig-twig` / `@rhinostone/swig-jinja2` is functionally identical to `2.5.0`; only `@rhinostone/swig`'s `lib/swig.js` and `lib/tags/set.js` carry source-comment changes.

### v2.5.0 (May 2026)

- Added `@rhinostone/swig-jinja2`, a Python Jinja2-syntax frontend on the shared `@rhinostone/swig-core` engine — the third dialect in the multi-flavor family alongside native swig and `@rhinostone/swig-twig`. Ships 13 tags (`set`, `if` / `elif` / `else`, `for` with `else`, `block`, `extends`, `include`, `macro`, `import`, `from`, `raw`, `filter`, `with`, `autoescape`), 39 filters, and 16 `is` tests, plus the `**` / `//` / `~` operators, inline-if, Python slicing, and `{{- … -}}` whitespace control. Async loader support via `renderFileAsync` / `compileFileAsync`. Autoescape and the CVE-2023-25345 guards are inherited from `@rhinostone/swig-core`. Every filter and is-test was cross-checked against Python Jinja2 3.x; the behavioural differences (where the JavaScript runtime diverges from CPython) and the explicit non-goals (no sandboxed rendering, `{% call %}` / `{% do %}` / `{% trans %}`, the `map` / `select` filter family, macro kwargs) are documented in the Jinja2 templating guide.
- All four packages (`@rhinostone/swig`, `@rhinostone/swig-core`, `@rhinostone/swig-twig`, `@rhinostone/swig-jinja2`) released in lockstep at `2.5.0`. `@rhinostone/swig-core` gained additive `slice` and `coerceOutput` runtime helpers consumed by the Jinja2 frontend; native swig and Twig are functionally unchanged.

### v2.4.3 (May 2026)

- Fixed native `import` leaking an imported file's own import aliases into the importing template's scope. The `{% import %}` carry-through added in `2.4.1` emitted those nested imports bare into the caller's context, where the leaked alias could clobber a same-named caller variable, corrupt a macro when the caller later reassigned that name (macros read the live context at call time), or cascade across import depth. The nested imports are now re-homed under the importing alias and kept local to the file that declares them — matching `@rhinostone/swig-twig`'s scoping and the Jinja2/Twig import contract. Macros still resolve their own file's imports at call time.

### v2.4.2 (May 2026)

- Fixed the same empty-render bug in `@rhinostone/swig-twig`: a macro that calls a macro imported at the top of its own defining file — via either `{% import %}` or `{% from %}` — now resolves at call time instead of rendering empty. The imported file's own imports stay local to the template that declares them (they are not leaked bare into the importing template's scope), matching Twig's macro/import scoping rule. Resolves recursively across import depth.

### v2.4.1 (May 2026)

- Fixed macros rendering empty when they call a macro that was imported at the top of their own defining file. The `import` tag now carries the imported file's own `{% import %}` statements through, so those macros resolve at call time. Resolves recursively across import depth.

### v2.4.0 (May 2026)

- Native ternary (`a ? b : c`) and Elvis (`a ?: b`) operator support across `@rhinostone/swig` template expressions. Usable in `{{ }}` output and in tag arguments such as `{% if %}`, `{% set %}`, and `{% for %}`. The ternary's `else` branch is required — `{{ x ? "a" }}` throws `Expected colon in ternary expression`. Backend support already existed via `IRConditional` (exercised by `@rhinostone/swig-twig`); this release wires the native parser to produce it.
- Fixed `swig compile -o <dir>` re-throwing `EEXIST` when the output directory already exists. The mkdir guard matched the legacy numeric `errno 47`, which no longer identifies `EEXIST` on modern Node; the guard now matches `e.code === 'EEXIST'`, the stable cross-version identifier.
- Fixed `make coverage cov-reporter=travis-cov` silently no-opping the 95% line-coverage gate on Node >= 18. The `coverage:` target invoked the broken `node_modules/.bin/mocha` shim (which exits 0 with no output regardless of pass/fail); it now invokes mocha directly via `node node_modules/mocha/bin/_mocha`, matching the `test:` target.

### v2.3.0 (May 2026)

- Reduced `@rhinostone/swig`'s production dependency footprint to a single package. `yargs` and `terser` were CLI-only — the library entry point never loaded them — but sat in production `dependencies`, so every library install pulled in their full dependency trees. The CLI's argument parsing is now handled by a small built-in zero-dependency parser; `terser` (used only by `swig compile --minify`) is loaded lazily and ships as a `devDependency`, with `--minify` printing an install hint instead of crashing if it is absent. A library install of `@rhinostone/swig` now pulls in only `@rhinostone/swig-core`. No change to the CLI surface or rendering behavior.

### v2.2.0 (May 2026)

- `renderFile(path, locals, cb)` and `compileFile(path, options, cb)` now automatically route to the async-codegen path when the configured loader signals async support via `loader.async === true`. The async path defers template resolution from parse time to render time via a new `_swig.getTemplate(path, options)` runtime helper that returns `Promise<TemplateFn>`; `extends`, `include`, `import`, and `from` emit deferred IR shapes and the shared backend wraps the compiled body in an `AsyncFunction`. Block overrides thread through the inheritance chain via a sixth `_blocks` positional argument; macro imports pick up exports via a `Promise<{output, exports}>` template-fn return shape. Both `@rhinostone/swig` and `@rhinostone/swig-twig` flavors — parity across the two surfaces. Static template targets (string literals in `extends` / `include` / `import` / `from`) work end-to-end against async loaders; dynamic targets surface a clear runtime error and are tracked as a follow-up. The sync render path is unchanged — loaders without `loader.async === true` continue to use the established sync `_swig.compileFile(...)` resolution, including the built-in `loaders.fs` and `loaders.memory` which remain dual-mode.
- `renderFileAsync(path, locals, cb)` and `compileFileAsync(path, options, cb)` on both `@rhinostone/swig` and `@rhinostone/swig-twig` are soft-deprecated via JSDoc only — no runtime warning. Use `renderFile` / `compileFile` with an async loader (`loader.async === true`) instead; the dispatch is automatic. The legacy pre-walker entry points remain fully functional in 2.x and will be removed in 3.0.
- Performance improvement to the `escape` / `e` filter in both flavors. The HTML default branch switched from a five-replace chain to an entity-preserving two-pass form (entity-aware first pass that preserves already-escaped sequences, followed by a single character-class regex with a lookup function). A scalar fast-path skips the array/object iteration when input is null, undefined, or a non-object. Output is byte-identical to the previous behavior on every input. Measured against `benchmarks/render.js` (medians of 5 runs, autoescape on, Node 25): simple-var-output `+57%` (flipping the bench verdict from `nunjucks 1.32x faster` to `swig 1.18x faster`); filter chain `+37%`; for-loop (5 items) `+54%`; if/else branch `+71%`; nested for+if+filter `+56%`.

### v2.1.0 (May 2026)

- Async loader support via `renderFileAsync(path, locals, cb)` and `compileFileAsync(path, options, cb)` on `@rhinostone/swig` and `@rhinostone/swig-twig`. The implementation pre-walks the template dependency graph through the user loader's cb-shape arm, builds an in-memory map keyed by resolved path, then runs the existing sync render against an in-memory wrapper for the duration of the call. Supports `extends`, `include`, `import`, and Twig `from import` with string-literal paths; dynamic paths surface a `Pre-walked map missing path` error at render time. Existing sync `renderFile` / `compileFile` consumers are unaffected.
- Internal scaffolding for a future async parse path: new deferred-resolution IR shapes (`IRExtendsDeferred`, `IRIncludeDeferred`, `IRImportDeferred`, `IRFromImportDeferred`) and matching `AsyncFunction`-wrapped backend emit branches land on `@rhinostone/swig-core`, all gated behind `options.codegenMode === 'async'` (default sync, no behavior change for existing consumers). The frontend tag wiring and public API dispatch that would activate this path are not yet shipped.
- Internal cleanup: simplified `IRVarRef` emit shape into a single-evaluation ternary (smaller compiled bodies, same runtime semantics); added a runnable render-throughput benchmark suite at `benchmarks/render.js` (excluded from the published tarball); README clarifications surfaced the prototype-pollution hardening across CVE-2023-25345 and CVE-2021-44906.

### v2.0.1 (May 2026)

- Fixed bracket-access expressions failing on unspaced binary arithmetic in `@rhinostone/swig` and `@rhinostone/swig-twig`. The lexer's NUMBER rule was greedy-eating leading `+` / `-` operators inside bracket expressions like `arr[arr.length-1]` and `arr[idx-1]`, causing the parser to bail with "Unexpected closing square bracket". Dropped the optional sign prefix from the NUMBER rule; signed-literal paths continue to work via the existing unary-operator wrapping.
- Fixed `varStrip` / `tagStrip` regexes in `lib/parser.js` greedy-eating the leading `-` of negative-number expressions. `{{ -5 }}` and `{{ -1.5 }}` were rendering as `"5"` / `"1.5"` because the strip patterns matched the sign before the lexer saw it. Whitespace-control markers (`{{-`, `-}}`, `{%-`, `-%}`) now fire only when `-` is immediately adjacent to the open / close marker, matching the standard Twig/Jinja2 contract.
- Fixed missing whitespace-control parity in `@rhinostone/swig-twig`. `{{- … -}}` and `{%- … -%}` markers now strip surrounding whitespace at chunk boundaries, matching the native swig surface and the upstream Twig spec. Same one-level-deep limitation as native — a `{%- endif %}` strips the trailing whitespace of the immediately enclosing tag's last child only, not deeper.

### v2.0.0 (May 2026)

- Multi-flavor template-engine workspace shipped: `@rhinostone/swig` (native syntax, drop-in for `1.x`), `@rhinostone/swig-twig` (Twig syntax), `@rhinostone/swig-core` (shared IR backend). Production-ready cut of the changeset introduced across `2.0.0-alpha.1` through `2.0.0-alpha.5`. No functional or API changes since `2.0.0-alpha.5`. IR ABI is stable from this release onward; cross-package dependencies pin exact versions and frontends + core release in lockstep.
- README messaging refreshed across all three packages to reflect production-ready status; package descriptions cleaned of historical internal-tracking references; stale documentation URLs refreshed.
- Repository unforked from `paularmstrong/swig` on GitHub once the multi-flavor track stabilised — gina-io/swig is now a standalone project rather than a fork. Attribution preserved via `LICENSE` and `package.json.author`.

### v2.0.0-alpha.8 (April 2026)

- Remove the soft-deprecated `exports.parse(source, options)` wrapper (Path B) from `@rhinostone/swig-twig`. Soft-deprecated since `2.0.0-alpha.4`; removed now so any remaining consumer surfaces during the alpha.8 bake window before `2.0.0` stable. Migrate to the per-instance API installed by `engine.install`: `new twig.Twig(opts)` (or the default instance `exports.precompile` / `exports.compile` / `exports.render` / `exports.renderFile`). Internal plumbing (`exports.parser.parse`, `exports.parseFile`) is unaffected.

### v2.0.0-alpha.5 (April 2026)

- Twig render-path polish — fix `~` string-concat SyntaxError in the shared backend; route literal LHS (STRING/NUMBER/BOOL) through `parsePostfix` so `{{ "hi"|upper }}` works; land a 19-fixture render corpus under `tests/swig-twig/cases/`.
- Scope-closing Twig expression sugar: `..` range via `_utils.range`; `??` undefined-fallback via new `IRVarRefExists` IR node; `is <test>` routed through `_ext._test_<name>` with seven built-in tests (`defined`, `null`, `empty`, `iterable`, `odd`, `even`, `divisibleby`).

### v2.0.0-alpha.4 (April 2026)

- Wire `@rhinostone/swig-twig` for Path A render via `engine.install(self, frontend)`; isolate per-instance tags and filters; soft-deprecate the Path B `exports.parse` wrapper with a one-shot `console.warn`.

### v2.0.0-alpha.3 (April 2026)

- Ship `@rhinostone/swig-twig` parser surface — Twig lexer, Pratt parser, 8 built-in tags (`apply`, `verbatim`, `set/endset`, `with/endwith`, `from import`, plus native parity), 5 Twig-specific tags, 24 filter parity. Lockstep cut of `swig-core` + `swig` + `swig-twig` fixes the broken `alpha.2` missing-dep regression.

### v2.0.0-alpha.2 (April 2026)

- Port the native Swig frontend to emit IR instead of JS directly. All built-in tags and TokenParser expression codegen now route through `@rhinostone/swig-core`'s IR → backend pipeline. Test gate: byte-identical compiled output for existing suites.

### v2.0.0-alpha.1 (April 2026)

- Carve `@rhinostone/swig-core` — extract IR stubs, backend (JS codegen), runtime (cache, loader, filter infra, `_dangerousProps` guards), lexer token-type enum, and TokenParser into a standalone workspace package. `@rhinostone/swig` becomes the native-syntax frontend plus a core re-export. Phase 1 of the multi-flavor architecture.
- Replace `browserify@~2` with `esbuild@^0.28` in the browser build. Resolves the long-standing inability of browserify@2 (2013) to resolve scoped packages through `node_modules`, and unblocks the Phase 2 port of the native frontend to IR emission. `lib/**/*.js` shims now require `@rhinostone/swig-core` by scoped name.

### v1.6.0 (April 2026)

- AOT compile target: `swig compile --recursive <dir>` walks a directory and emits a single CommonJS module mapping relative template paths to compiled functions. New `--ext` filter flag. Conflicts with `--method-name` / `--wrap-start` / `--wrap-end` / positional file arguments.

### v1.5.0 (April 2026)

- Full security audit — template compilation pipeline, `bin/swig.js` argv flow, and all `eval` / `new Function` usage paths
- Fix five CVE-2023-25345 coverage gaps: bracket-notation access in `parser.js`, bracket-notation assignment in `set.js`, loop variable names in `for.js`, macro names in `macro.js`, import aliases in `import.js`
- Document the security model (template source trusted, context untrusted), runtime bracket-access limitation, and complete `eval` / `new Function` inventory
- Fold user-facing documentation into the Gina Docusaurus site at `/swig/`; retire the legacy `make docs` / `make build-docs` / `make gh-pages` pipeline

### v1.4.7 (April 2026)

- Upgrade `yargs` from 3.x to 17.x, replacing unmaintained transitive dependencies with actively maintained equivalents
- Update `engines` field to `node >= 12` (reflects actual minimum required by runtime dependencies)
- Fix private IP address in JSDoc example for template loaders

### v1.4.6 (April 2026)

- Replace `uglify-js` with `terser` in CLI (`--minify` flag), removing the last Snyk-flagged runtime dependency
- Exclude `.github/` from npm tarball

### v1.4.5 (April 2026)

- Replace `optimist` with `yargs` in CLI, removing `minimist` from the production dependency tree entirely (CVE-2021-44906 fully resolved)
- Clean up legacy `paularmstrong` references in documentation
- GitHub Actions CI workflow (lint + test on PRs and pushes)
- Public roadmap (`ROADMAP.md`)

### v1.4.4 (April 2026)

- Block `__proto__`/`constructor`/`prototype` in templates (CVE-2023-25345)
- Replace `nodelint` with ESLint v8
- Fix pre-commit hook (exit-code gates, mocha failure detection)
- Fix mocha `.bin` shim (silent on Node >= 18)
- Loosen `tests/bin/bin.test.js` fixtures for modern V8
- Replace `uglify-js` with `terser` in the Makefile build target
- Update install/require references to `@rhinostone/swig`

### v1.4.3 (April 2026)

- Pin `minimist` to `^1.2.8` via npm `overrides` (CVE-2021-44906)
