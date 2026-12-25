var swig = require('../../lib/swig'),
  runtime = require('../../lib/runtime'),
  twig = require('../../packages/swig-twig'),
  jinja2 = require('../../packages/swig-jinja2'),
  dateformatter = require('../../packages/swig-core/lib/dateformatter'),
  djangoFilters = require('../../packages/swig-django/lib/filters'),
  expect = require('../lib/expect.js');

/*!
 * An offset of 0 given to the date filter means UTC, whatever the default
 * offset is. The filter read it as no offset, so a template could not ask for
 * UTC once setDefaultTZOffset() held something else.
 *
 * A variable that is missing or null arrives in the filter as an empty string,
 * so "no offset" is more than undefined and null: those cases keep the default.
 *
 * swig-django's templates pass a filter one argument, its format, so an offset
 * reaches its date and time filters only from code that calls them.
 *
 * Each test sets TZ and restores it with the default offset. 13:05 UTC on
 * 10 December 2026 is 08:05 in New York, which is GMT-5 (300 minutes) then.
 */
var AT = Date.UTC(2026, 11, 10, 13, 5),
  NIGHT = Date.UTC(2026, 11, 10, 2, 0),
  engines = [
    { name: 'swig', engine: swig },
    { name: 'swig-twig', engine: twig },
    { name: 'swig-jinja2', engine: jinja2 }
  ],
  catalogs = [
    { name: 'swig', filters: require('../../lib/filters') },
    { name: 'swig-twig', filters: require('../../packages/swig-twig/lib/filters') },
    { name: 'swig-jinja2', filters: require('../../packages/swig-jinja2/lib/filters') },
    { name: 'swig-django', filters: djangoFilters }
  ],
  defaults = [
    { offset: 240, prints: '09:05' },
    { offset: 'local', prints: '08:05' },
    { offset: 0, prints: '13:05' }
  ];

function withDefault(offset, fn) {
  var savedTZ = process.env.TZ,
    savedOffset = dateformatter.tzOffset;

  process.env.TZ = 'America/New_York';
  try {
    expect(new Date(AT).getTimezoneOffset()).to.equal(300);
    swig.setDefaultTZOffset(offset);
    fn();
  } finally {
    dateformatter.tzOffset = savedOffset;
    if (savedTZ === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = savedTZ;
    }
  }
}

function render(engine, source, locals) {
  locals.v = locals.v || AT;
  return engine.render(source, { locals: locals });
}

describe('An offset of 0 in the date filter', function () {
  defaults.forEach(function (def) {
    describe('with a default offset of ' + def.offset, function () {
      engines.forEach(function (e) {
        it(e.name + ': 0 prints the UTC time', function () {
          withDefault(def.offset, function () {
            expect(render(e.engine, '{{ v|date("H:i", 0) }}', {})).to.equal('13:05');
          });
        });

        it(e.name + ': a variable that holds 0 prints the UTC time', function () {
          withDefault(def.offset, function () {
            expect(render(e.engine, '{{ v|date("H:i", o) }}', { o: 0 })).to.equal('13:05');
          });
        });

        it(e.name + ': no offset prints ' + def.prints, function () {
          withDefault(def.offset, function () {
            expect(render(e.engine, '{{ v|date("H:i") }}', {})).to.equal(def.prints);
          });
        });

        it(e.name + ': an offset that is missing, null or empty prints ' + def.prints, function () {
          withDefault(def.offset, function () {
            expect(render(e.engine, '{{ v|date("H:i", o) }}', {})).to.equal(def.prints);
            expect(render(e.engine, '{{ v|date("H:i", o.p) }}', { o: {} })).to.equal(def.prints);
            expect(render(e.engine, '{{ v|date("H:i", o) }}', { o: null })).to.equal(def.prints);
            expect(render(e.engine, '{{ v|date("H:i", o) }}', { o: '' })).to.equal(def.prints);
            expect(render(e.engine, '{{ v|date("H:i", "") }}', {})).to.equal(def.prints);
          });
        });

        it(e.name + ': another number prints the time at that offset', function () {
          withDefault(def.offset, function () {
            expect(render(e.engine, '{{ v|date("H:i", -60) }}', {})).to.equal('14:05');
            expect(render(e.engine, '{{ v|date("H:i", o) }}', { o: 480 })).to.equal('05:05');
          });
        });
      });

      catalogs.forEach(function (c) {
        it(c.name + ': the filter function takes 0 as an offset', function () {
          withDefault(def.offset, function () {
            expect(c.filters.date(AT, 'H:i', 0)).to.equal('13:05');
          });
        });

        it(c.name + ': the filter function takes nothing else as 0', function () {
          withDefault(def.offset, function () {
            [undefined, null, '', false, NaN].forEach(function (offset) {
              expect(c.filters.date(AT, 'H:i', offset)).to.equal(def.prints);
            });
          });
        });
      });

      it('swig-django: the time filter function takes 0 as an offset', function () {
        withDefault(def.offset, function () {
          expect(djangoFilters.time(AT, 'H:i', 0)).to.equal('13:05');
          expect(djangoFilters.time(AT, '', 0)).to.equal('1:05 PM');
        });
      });
    });
  });

  it('gives the UTC day and its number in the year', function () {
    withDefault(240, function () {
      expect(render(swig, '{{ v|date("Y-m-d z") }}', { v: NIGHT })).to.equal('2026-12-09 342');
      expect(render(swig, '{{ v|date("Y-m-d z", 0) }}', { v: NIGHT })).to.equal('2026-12-10 343');
    });
  });

  it('gives O and Z the offset 0', function () {
    withDefault(240, function () {
      expect(render(swig, '{{ v|date("O Z", 0) }}', {})).to.equal('+0000 0');
    });
  });

  it('is taken by the runtime-only build', function () {
    withDefault(240, function () {
      var tpl = swig.precompile('{{ v|date("H:i", 0) }} {{ v|date("H:i") }}').tpl;
      expect(runtime.run(tpl, { v: AT })).to.equal('13:05 09:05');
    });
  });
});
