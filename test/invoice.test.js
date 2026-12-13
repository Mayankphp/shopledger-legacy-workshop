const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

test('order #1001 uses each HSN rate and matches checkout', () => {
  const order = {
    id: 1001,
    items: [
      { name: 'Chai', hsn: '0902', price: 140, qty: 2 },
      { name: 'Toor Dal', hsn: '0713', price: 165, qty: 2 }
    ],
    coupon: '',
    total: 676.90
  };
  const figures = invoice.computeInvoiceFigures(order);
  const checkout = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(figures.rows.map(row => row.gstPercent), [18, 5]);
  assert.deepEqual(figures.rows.map(row => row.lineTax), [50.40, 16.50]);
  assert.equal(figures.tax, 66.90);
  assert.equal(figures.total, order.total);
  assert.equal(figures.total, checkout.total);
  assert.doesNotMatch(invoice.render(order), /Accountant Reconciliation Notice/);
});

test('explicit GST rates take precedence over HSN, including zero', () => {
  const items = [0, 12, 0.12].map(gstRate => ({
    hsn: '0713', gstRate, price: 100, qty: 1
  }));
  const figures = invoice.computeInvoiceFigures({ items });
  assert.deepEqual(figures.rows.map(row => row.lineTax), [0, 12, 12]);
});

test('an unknown HSN with no explicit rate uses the default GST', () => {
  const items = [{ hsn: 'unknown', price: 100, qty: 1 }];
  assert.equal(invoice.computeInvoiceFigures({ items }).tax, 18);
});

// Fixed examples keep the expected figures independent of the live order file.
function item(hsn, price, qty = 1) {
  return { hsn, price, qty };
}

const couponOrders = [
  {
    id: 1002, coupon: 'SAVE10', items: [item('1006', 640), item('1512', 190, 2)],
    discount: 102, lineTaxes: [28.80, 17.10], tax: 45.90, total: 963.90
  },
  {
    id: 1003, coupon: 'FLAT50', items: [item('0405', 260), item('0902', 140)],
    discount: 50, lineTaxes: [27.30, 22.05], tax: 49.35, total: 399.35
  },
  {
    id: 1004, coupon: 'SAVE10', items: [item('1508', 1120, 2)],
    discount: 150, lineTaxes: [104.50], tax: 104.50, total: 2194.50
  },
  {
    id: 1005, coupon: 'FLAT50', items: [item('1006', 640), item('2106', 180, 2)],
    discount: 50, lineTaxes: [30.40, 61.56], tax: 91.96, total: 1041.96
  },
  {
    id: 1006, coupon: 'WELCOME', items: [item('0405', 450, 2), item('0901', 310)],
    discount: 60.50, lineTaxes: [102.60, 53.01], tax: 155.61, total: 1305.11
  }
];

for (const { id, coupon, items, discount, lineTaxes, tax, total } of couponOrders) {
  test(`invoice #${id} applies ${coupon} before per-line GST`, () => {
    const figures = invoice.computeInvoiceFigures({ id, coupon, items });
    assert.equal(figures.discount, discount);
    assert.deepEqual(figures.rows.map(row => row.lineTax), lineTaxes);
    assert.equal(figures.tax, tax);
    assert.equal(figures.total, total);
  });
}
