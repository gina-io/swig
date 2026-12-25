var swig = require('../../lib/swig'),
  runtime = require('../../lib/runtime'),
  twig = require('../../packages/swig-twig'),
  jinja2 = require('../../packages/swig-jinja2'),
  django = require('../../packages/swig-django'),
  expect = require('../lib/expect.js');

/*!
 * The date format h is the hour on a 12-hour clock with a leading zero, 01
 * through 12: noon and midnight are 12. It printed 0 at noon and 00 at
 * midnight, while g, the same hour without the zero, was right.
 *
 * `hours` is what Django 5.2.18 prints for h over one day. The dates are in
 * UTC, the default offset, on a day with no clock change.
 */
var hours = ['12', '01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11',
    '12', '01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11'],
  flavors = [
    { name: 'swig', engine: swig, arg: function (f) { return '{{ v|date("' + f + '") }}'; } },
    { name: 'swig-twig', engine: twig, arg: function (f) { return '{{ v|date("' + f + '") }}'; } },
    { name: 'swig-jinja2', engine: jinja2, arg: function (f) { return '{{ v|date("' + f + '") }}'; } },
    { name: 'swig-django', engine: django, arg: function (f) { return '{{ v|date:"' + f + '" }}'; } },
    { name: 'swig-django time', engine: django, arg: function (f) { return '{{ v|time:"' + f + '" }}'; } }
  ];

function overTheDay(print) {
  return hours.map(function (x, hour) {
    return print(new Date(Date.UTC(2026, 6, 10, hour, 5)));
  });
}

describe('The date format h', function () {
  flavors.forEach(function (flavor) {
    function print(format) {
      return overTheDay(function (v) {
        return flavor.engine.render(flavor.arg(format), { locals: { v: v }});
      });
    }

    it(flavor.name + ': prints 01 through 12 over the 24 hours', function () {
      expect(print('h')).to.eql(hours);
    });

    it(flavor.name + ': prints 12 at noon and at midnight', function () {
      expect(print('h:i A')[0]).to.equal('12:05 AM');
      expect(print('h:i A')[12]).to.equal('12:05 PM');
    });

    it(flavor.name + ': g prints the same hour without the leading zero', function () {
      expect(print('g')).to.eql(hours.map(function (h) { return String(Number(h)); }));
    });
  });

  it('is the same in the runtime-only build', function () {
    var tpl = swig.precompile('{{ v|date("h") }}').tpl;
    expect(overTheDay(function (v) { return runtime.run(tpl, { v: v }); })).to.eql(hours);
  });

  it('follows the offset given in the template', function () {
    var v = new Date(Date.UTC(2026, 6, 10, 10, 5));
    expect(swig.render('{{ v|date("h:i a", -120) }}', { locals: { v: v }})).to.equal('12:05 pm');
    expect(swig.render('{{ v|date("h:i a", 600) }}', { locals: { v: v }})).to.equal('12:05 am');
    expect(swig.render('{{ v|date("h:i a", -180) }}', { locals: { v: v }})).to.equal('01:05 pm');
  });
});
