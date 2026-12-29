const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parseBanks, pickBanksByCode } = require('../scripts/parse.js');

const root = path.join(__dirname, '..');
const banks = parseBanks();
const readJson = (...parts) => JSON.parse(fs.readFileSync(path.join(root, ...parts), 'utf-8'));

test('semua baris bank di sumber terbaca dan BIC-nya unik', () => {
  const source = fs.readFileSync(path.join(root, 'sandi-bank-bi.md'), 'utf-8').replace(/<br>/g, '\n');
  const rows = source.split('\n').filter((line) => /^\s*\d+\s+[A-Z0-9]{8}\s/.test(line));
  assert.ok(rows.length > 0);
  assert.equal(banks.length, rows.length);
  assert.equal(new Set(banks.map((b) => b.sandi_bic)).size, banks.length);
});

test('bank induk dipilih apa pun urutan datanya', () => {
  const parent = { code: '022', sandi_bic: 'BNIAIDJA', name_singkat: 'BANK CIMB' };
  const unit = { code: '022', sandi_bic: 'SYNAIDJ1', name_singkat: 'BANK CIMB NIAGA UUS' };
  assert.equal(pickBanksByCode([parent, unit]).get('022'), parent);
  assert.equal(pickBanksByCode([unit, parent]).get('022'), parent);
});

test('dua bank induk dengan kode sama ditolak', () => {
  assert.throws(() => pickBanksByCode([
    { code: '999', sandi_bic: 'AAAAIDJA', name_singkat: 'BANK A' },
    { code: '999', sandi_bic: 'BBBBIDJA', name_singkat: 'BANK B' }
  ]), /ambigu/);
});

for (const dir of ['public', 'dist']) {
  test(`${dir}: lookup kode mengembalikan bank induk`, () => {
    const expected = {
      '011': 'BDINIDJA', '013': 'BBBAIDJA', '014': 'CENAIDJA', '016': 'IBBKIDJA', '022': 'BNIAIDJA',
      '028': 'NISPIDJA', '111': 'BDKIIDJ1', '112': 'PDYKIDJ1', '113': 'PDJGIDJ1', '114': 'PDJTIDJ1',
      '115': 'PDJMIDJ1', '117': 'PDSUIDJ1', '118': 'PDSBIDJ1', '120': 'BSSPIDSP', '122': 'PDKSIDJ1',
      '123': 'PDKBIDJ1', '124': 'PDKTIDJ1', '126': 'PDWSIDJ1', '542': 'JAGBIDJA'
    };
    for (const [code, bic] of Object.entries(expected)) {
      assert.equal(readJson(dir, 'api', 'banks', 'code', `${code}.json`).sandi_bic, bic, `kode ${code}`);
    }
  });

  test(`${dir}: file API sesuai dengan sumber`, () => {
    assert.deepEqual(readJson(dir, 'api', 'banks.json'), banks);
    const byCode = pickBanksByCode(banks);
    for (const [code, bank] of byCode) {
      assert.deepEqual(readJson(dir, 'api', 'banks', 'code', `${code}.json`), bank);
    }
    for (const bank of banks) {
      assert.deepEqual(readJson(dir, 'api', 'banks', 'bic', `${bank.sandi_bic}.json`), bank);
    }
    assert.equal(fs.readdirSync(path.join(root, dir, 'api', 'banks', 'code')).length, byCode.size);
    assert.equal(fs.readdirSync(path.join(root, dir, 'api', 'banks', 'bic')).length, banks.length);
  });
}
