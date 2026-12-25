var swig = require('../../lib/swig'),
  runtime = require('../../lib/runtime'),
  twig = require('../../packages/swig-twig'),
  jinja2 = require('../../packages/swig-jinja2'),
  django = require('../../packages/swig-django'),
  dateformatter = require('../../packages/swig-core/lib/dateformatter'),
  expect = require('../lib/expect.js');

/*!
 * setDefaultTZOffset('local') formats each date with the offset it has in the
 * process's own time zone. One number for every date cannot: in a zone with a
 * clock change, a date of the other season prints an hour off, and a local
 * midnight can print the day before.
 *
 * CI runs in UTC, where both read alike, so each test sets TZ itself, checks
 * that the zone took effect, and restores TZ and the default offset. The
 * offsets below are minutes west of GMT in 2026; `changes` holds the instants
 * of the clock changes of that year; `oneNumber` is what 14:05 in December
 * prints when July's offset is the default for every date.
 */
var zones = [
  { tz: 'Europe/Paris', july: -120, december: -60, oneNumber: '15:05', changes: [Date.UTC(2026, 2, 29, 1), Date.UTC(2026, 9, 25, 1)] },
  { tz: 'Europe/London', july: -60, december: 0, oneNumber: '15:05', changes: [Date.UTC(2026, 2, 29, 1), Date.UTC(2026, 9, 25, 1)] },
  { tz: 'America/New_York', july: 240, december: 300, oneNumber: '15:05', changes: [Date.UTC(2026, 2, 8, 7), Date.UTC(2026, 10, 1, 6)] },
  { tz: 'Australia/Lord_Howe', july: -630, december: -660, oneNumber: '13:35', changes: [Date.UTC(2026, 3, 4, 15), Date.UTC(2026, 9, 3, 15, 30)] },
  { tz: 'Africa/Douala', july: -60, december: -60, oneNumber: '14:05', changes: [] }
];

function inZone(tz, fn) {
  var savedTZ = process.env.TZ,
    savedOffset = dateformatter.tzOffset;

  process.env.TZ = tz;
  try {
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

function render(format, v) {
  return swig.render('{{ v|date("' + format + '") }}', { locals: { v: v }});
}

function pad(n) {
  return (n < 10 ? '0' : '') + n;
}

function nativeParts(d) {
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

describe('setDefaultTZOffset("local")', function () {
  zones.forEach(function (zone) {
    describe(zone.tz, function () {
      it('is the zone the process reads', function () {
        inZone(zone.tz, function () {
          expect(new Date(2026, 6, 10).getTimezoneOffset()).to.equal(zone.july);
          expect(new Date(2026, 11, 10).getTimezoneOffset()).to.equal(zone.december);
        });
      });

      it('prints the local hour in July and in December', function () {
        inZone(zone.tz, function () {
          swig.setDefaultTZOffset('local');
          expect(render('Y-m-d H:i', new Date(2026, 6, 10, 14, 5))).to.equal('2026-07-10 14:05');
          expect(render('Y-m-d H:i', new Date(2026, 11, 10, 14, 5))).to.equal('2026-12-10 14:05');
        });
      });

      it('one number for every date prints ' + zone.oneNumber + ' for 14:05 in December', function () {
        inZone(zone.tz, function () {
          swig.setDefaultTZOffset(zone.july);
          expect(render('H:i', new Date(2026, 6, 10, 14, 5))).to.equal('14:05');
          expect(render('H:i', new Date(2026, 11, 10, 14, 5))).to.equal(zone.oneNumber);
        });
      });

      it('keeps a local midnight on its day', function () {
        inZone(zone.tz, function () {
          swig.setDefaultTZOffset('local');
          expect(render('Y-m-d', new Date(2026, 6, 10))).to.equal('2026-07-10');
          expect(render('Y-m-d', new Date(2026, 11, 10))).to.equal('2026-12-10');
        });
      });

      zone.changes.forEach(function (change) {
        it('prints what the native getters read, minute by minute, around ' + new Date(change).toISOString(), function () {
          inZone(zone.tz, function () {
            var tpl = swig.compile('{{ v|date("Y-m-d H:i") }}'),
              wrong = [],
              i,
              d;

            swig.setDefaultTZOffset('local');
            // The window holds the clock change, or it would prove nothing.
            expect(new Date(change - 60000).getTimezoneOffset()).to.not.equal(new Date(change).getTimezoneOffset());
            for (i = -150; i <= 150; i += 1) {
              d = new Date(change + i * 60000);
              if (tpl({ v: d }) !== nativeParts(d)) {
                wrong.push(d.toISOString());
              }
            }
            expect(wrong).to.eql([]);
          });
        });
      });
    });
  });

  it('jumps and repeats the hour with the clock (Europe/Paris)', function () {
    inZone('Europe/Paris', function () {
      swig.setDefaultTZOffset('local');
      expect(render('H:i', new Date(Date.UTC(2026, 2, 29, 0, 59)))).to.equal('01:59');
      expect(render('H:i', new Date(Date.UTC(2026, 2, 29, 1, 0)))).to.equal('03:00');
      expect(render('H:i', new Date(Date.UTC(2026, 9, 25, 0, 59)))).to.equal('02:59');
      expect(render('H:i', new Date(Date.UTC(2026, 9, 25, 1, 0)))).to.equal('02:00');
    });
  });

  it('reads a timestamp and a date string as it reads a Date', function () {
    inZone('Europe/Paris', function () {
      swig.setDefaultTZOffset('local');
      expect(render('H:i', Date.UTC(2026, 11, 10, 13, 5))).to.equal('14:05');
      expect(render('H:i', '2026-07-10T14:05:00')).to.equal('14:05');
      expect(render('H:i', '2026-07-10T12:05:00Z')).to.equal('14:05');
    });
  });

  it('an offset given in the template wins', function () {
    inZone('America/New_York', function () {
      swig.setDefaultTZOffset('local');
      var v = new Date(Date.UTC(2026, 11, 10, 13, 5));
      expect(swig.render('{{ v|date("H:i") }}', { locals: { v: v }})).to.equal('08:05');
      expect(swig.render('{{ v|date("H:i", -120) }}', { locals: { v: v }})).to.equal('15:05');
    });
  });

  it('gives O and Z the offset of each date', function () {
    inZone('Europe/Paris', function () {
      var july = new Date(2026, 6, 10, 14, 5),
        december = new Date(2026, 11, 10, 14, 5);

      swig.setDefaultTZOffset('local');
      expect(render('O Z', july)).to.equal(swig.render('{{ v|date("O Z", -120) }}', { locals: { v: july }}));
      expect(render('O Z', december)).to.equal(swig.render('{{ v|date("O Z", -60) }}', { locals: { v: december }}));
      expect(render('O Z', july)).to.not.equal(render('O Z', december));
    });
  });

  it('gives the week, its year and the day of the year of the local day', function () {
    inZone('Europe/Paris', function () {
      swig.setDefaultTZOffset('local');
      expect(render('D W o', new Date(2026, 11, 28))).to.equal('Mon 53 2026');
      expect(render('D W o', new Date(2026, 11, 27, 23, 30))).to.equal('Sun 52 2026');
      expect(render('z', new Date(2026, 6, 10))).to.equal('190');
      expect(render('z', new Date(2026, 11, 10))).to.equal('343');
    });
  });

  it('leaves c, r and U as they are', function () {
    inZone('Europe/Paris', function () {
      var v = new Date(Date.UTC(2026, 6, 10, 12, 5));
      swig.setDefaultTZOffset('local');
      expect(render('c', v)).to.equal('2026-07-10T12:05:00.000Z');
      expect(render('r', v)).to.equal('Fri, 10 Jul 2026 12:05:00 GMT');
      expect(render('U', v)).to.equal('1783685100');
    });
  });

  it('gives an empty string for a value that is missing or no date', function () {
    inZone('Europe/Paris', function () {
      swig.setDefaultTZOffset('local');
      expect(render('Y', undefined)).to.equal('');
      expect(render('Y', null)).to.equal('');
      expect(render('Y', 'nope')).to.equal('');
    });
  });

  it('a number set after it applies to every date again', function () {
    inZone('Europe/Paris', function () {
      var v = new Date(Date.UTC(2026, 6, 10, 12, 5));
      swig.setDefaultTZOffset('local');
      expect(render('H:i', v)).to.equal('14:05');
      swig.setDefaultTZOffset(0);
      expect(render('H:i', v)).to.equal('12:05');
      swig.setDefaultTZOffset(240);
      expect(render('H:i', v)).to.equal('08:05');
    });
  });

  describe('is accepted by', function () {
    function bothSeasons(engine, source) {
      return [new Date(2026, 6, 10, 14, 5), new Date(2026, 11, 10, 14, 5)].map(function (v) {
        return engine.render(source, { locals: { v: v }});
      }).join(' ');
    }

    it('swig-twig', function () {
      inZone('Europe/Paris', function () {
        twig.setDefaultTZOffset('local');
        expect(bothSeasons(twig, '{{ v|date("H:i") }}')).to.equal('14:05 14:05');
      });
    });

    it('swig-jinja2', function () {
      inZone('Europe/Paris', function () {
        jinja2.setDefaultTZOffset('local');
        expect(bothSeasons(jinja2, '{{ v|date("H:i") }}')).to.equal('14:05 14:05');
      });
    });

    it('swig-django, in date and in time', function () {
      inZone('Europe/Paris', function () {
        django.setDefaultTZOffset('local');
        expect(bothSeasons(django, '{{ v|date:"H:i" }}')).to.equal('14:05 14:05');
        expect(bothSeasons(django, '{{ v|time:"H:i" }}')).to.equal('14:05 14:05');
        expect(bothSeasons(django, '{{ v|time }}')).to.equal('2:05 PM 2:05 PM');
      });
    });

    it('the runtime-only build', function () {
      inZone('Europe/Paris', function () {
        var tpl = swig.precompile('{{ v|date("H:i") }}').tpl;
        runtime.setDefaultTZOffset('local');
        expect(runtime.run(tpl, { v: new Date(2026, 6, 10, 14, 5) })).to.equal('14:05');
        expect(runtime.run(tpl, { v: new Date(2026, 11, 10, 14, 5) })).to.equal('14:05');
      });
    });
  });
});
