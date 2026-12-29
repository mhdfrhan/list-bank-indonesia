const fs = require('fs');
const path = require('path');

// Paths
const mdPath = path.join(__dirname, '..', 'sandi-bank-bi.md');
const ewalletsSourcePath = path.join(__dirname, 'ewallets.json');
const distDir = path.join(__dirname, '..', 'dist');
const publicDir = path.join(__dirname, '..', 'public');
const apiDir = path.join(publicDir, 'api');
const codeDir = path.join(apiDir, 'banks', 'code');
const bicDir = path.join(apiDir, 'banks', 'bic');
const ewalletDir = path.join(apiDir, 'ewallets');

const BASE_URL = 'https://list-bank-indonesia.vercel.app';

// Short name starting prefixes
const shortNamePrefixes = [
  "BANK", "BPD", "BCA", "BI", "BRI", "BSI", "BTMU", "BTN", "BUKOPIN",
  "CHINA", "CITIBANK", "CTBC", "DBS", "DEUTSCHE", "JPMORGAN", "MNC",
  "PANIN", "STANDCHARD", "UOB", "KROM", "SUPER", "ANZ", "BAG", "ALLO",
  "BOC", "BBA", "BOA"
];

// Manual overrides keyed by sandi_bic for exact official/short names
const overrides = {
  ALOBIDJA: { name: "ALLO BANK INDONESIA TBK", name_singkat: "ALLO BANK INDONESIA" },
  BBLUIDJA: { name: "BANK DIGITAL BCA", name_singkat: "BCA DIGITAL" },
  BBUKIDJA: { name: "BANK KB INDONESIA Tbk", name_singkat: "KB INDONESIA" },
  BDKIIDJ1: { name: "BANK DKI (BANK JAKARTA)", name_singkat: "BANK JAKARTA" },
  BNPAIDJA: { name: "BANK BNP PARIBAS INDONESIA", name_singkat: "BNP PARIBAS" },
  BOTKIDJX: { name: "MUFG BANK, LTD", name_singkat: "MUFG" },
  BSYAIDJA: { name: "BANK BCA SYARIAH", name_singkat: "BANK BCA SYARIAH" },
  HBNIIDJA: { name: "BANK HIBANK INDONESIA", name_singkat: "HIBANK" },
  JSABIDJ1: { name: "BANK SAQU INDONESIA", name_singkat: "BANK SAQU" },
  MASDIDJ1: { name: "BANK KASIKORN INDONESIA Tbk", name_singkat: "KBANK INDONESIA" },
  NANOIDJ1: { name: "BANK NANO SYARIAH", name_singkat: "NANO BANK" },
  PDBBIDJ1: { name: "BANK PEMBANGUNAN DAERAH BANTEN", name_singkat: "BANK BANTEN" },
  PDJBIDJA: { name: "BANK PEMBANGUNAN DAERAH JABAR DAN BANTEN", name_singkat: "BANK BJB" },
  PDKTIDJ1: { name: "BANK PEMBANGUNAN DAERAH KALTIM DAN KALTARA", name_singkat: "BANK KALTIMTARA" },
  PDMLIDJ1: { name: "BANK PEMBANGUNAN DAERAH MALUKU DAN MALUKU UTARA", name_singkat: "BANK MALUKU MALUT" },
  PDNBIDJ1: { name: "BANK PEMBANGUNAN DAERAH NUSA TENGGARA BARAT SYARIAH", name_singkat: "BANK NTB SYARIAH" },
  PDRIIDJA: { name: "BANK PEMBANGUNAN DAERAH RIAU KEPRI SYARIAH", name_singkat: "BANK RIAU KEPRI SYARIAH" },
  PDSBIDJ1: { name: "BANK NAGARI (BPD SUMATERA BARAT)", name_singkat: "BANK NAGARI" },
  PDWUIDJ1: { name: "BANK PEMBANGUNAN DAERAH SULUTGO", name_singkat: "BPD SULUTGO" },
  SCBLIDJX: { name: "STANDARD CHARTERED BANK", name_singkat: "STANDCHARD" },
  SDOBIDJ1: { name: "BANK KB BUKOPIN SYARIAH", name_singkat: "KB BANK SYARIAH" },
  SSPIIDJA: { name: "BANK SEABANK INDONESIA", name_singkat: "SEABANK" },
  SWAGIDJ1: { name: "BANK SYARIAH NASIONAL", name_singkat: "BSN" },
  SYDKIDJ1: { name: "BANK DKI UNIT USAHA SYARIAH", name_singkat: "BANK JAKARTA UUS" }
};

// Main Parsing Function
function parseBanks() {
  console.log('Reading bank codes from sandi-bank-bi.md...');
  if (!fs.existsSync(mdPath)) {
    console.error(`Error: Source file not found at ${mdPath}`);
    process.exit(1);
  }

  const content = fs.readFileSync(mdPath, 'utf-8');
  // Normalize line endings: replace <br> with newlines, then split by \n
  const normalizedContent = content.replace(/<br>/g, '\n');
  const lines = normalizedContent.split('\n');

  // Regex matches: NO, BIC, MIDDLE_TEXT, CODE, OFFICE_CODE
  const bankRegex = /^(\d+)\s+([A-Z0-9]{8})\s+(.+?)\s+(\d{3})\s+(\d{4})\r?$/;
  const parsedBanks = [];

  lines.forEach((line) => {
    const trimmed = line.trim();
    if (/^\d+/.test(trimmed)) {
      const match = trimmed.match(bankRegex);
      if (match) {
        const no = parseInt(match[1], 10);
        const bic = match[2];
        const middleText = match[3].trim();
        const code = match[4];
        const officeCode = match[5];

        let fullName = middleText;
        let shortName = middleText;

        if (overrides[bic]) {
          fullName = overrides[bic].name;
          shortName = overrides[bic].name_singkat;
        } else {
          const words = middleText.split(/\s+/);
          let shortNameIndex = -1;

          // Scan from right to left to find the first prefix
          for (let i = words.length - 1; i >= 0; i--) {
            const cleanedWord = words[i].toUpperCase().replace(/[^A-Z]/g, '');
            if (shortNamePrefixes.includes(cleanedWord)) {
              shortNameIndex = i;
              // Continue left if the previous word is also a prefix
              while (i > 0) {
                const prevCleaned = words[i - 1].toUpperCase().replace(/[^A-Z]/g, '');
                if (shortNamePrefixes.includes(prevCleaned)) {
                  shortNameIndex = i - 1;
                  i--;
                } else {
                  break;
                }
              }
              break;
            }
          }

          if (shortNameIndex !== -1 && shortNameIndex > 0) {
            fullName = words.slice(0, shortNameIndex).join(' ');
            shortName = words.slice(shortNameIndex).join(' ');
          }
        }

        // Clean up leading "PT" (with optional dot/space)
        fullName = fullName.replace(/^PT\b\.?\s*/i, '').trim();
        shortName = shortName.replace(/^PT\b\.?\s*/i, '').trim();

        // Clean up trailing commas
        fullName = fullName.replace(/,$/, '').trim();

        parsedBanks.push({
          no,
          sandi_bic: bic,
          name: fullName,
          name_singkat: shortName,
          code,
          kode_kantor: officeCode,
          logo: `${BASE_URL}/logos/${bic}.png`
        });
      }
    }
  });

  return parsedBanks;
}

function isSyariahUnit(bank) {
  return /\bUUS$/.test(bank.name_singkat);
}

// A syariah unit (UUS) shares its transfer code with the parent bank.
// The code lookup returns the parent; the unit stays reachable by BIC.
function pickBanksByCode(banks) {
  const byCode = new Map();
  banks.forEach((bank) => {
    const current = byCode.get(bank.code);
    if (!current || (isSyariahUnit(current) && !isSyariahUnit(bank))) {
      byCode.set(bank.code, bank);
    } else if (isSyariahUnit(current) === isSyariahUnit(bank)) {
      throw new Error(`Kode ${bank.code} ambigu: ${current.sandi_bic} dan ${bank.sandi_bic}`);
    }
  });
  return byCode;
}

// Helper to ensure directory exists
function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

// Remove stale files in a directory before regenerating
function cleanDir(dir) {
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  fs.mkdirSync(dir, { recursive: true });
}

// Copy public assets to dist
function copyPublicAssets() {
  console.log('Copying public assets to dist...');
  if (!fs.existsSync(publicDir)) {
    console.log('Public folder does not exist yet. Skipping asset copying.');
    return;
  }

  cleanDir(distDir);
  copyDirRecursive(publicDir, distDir);
}

function copyDirRecursive(src, dest) {
  const exists = fs.existsSync(src);
  const stats = exists && fs.statSync(src);
  const isDirectory = exists && stats.isDirectory();

  if (isDirectory) {
    ensureDir(dest);
    fs.readdirSync(src).forEach((childItemName) => {
      copyDirRecursive(
        path.join(src, childItemName),
        path.join(dest, childItemName)
      );
    });
  } else {
    fs.copyFileSync(src, dest);
  }
}

function parseEwallets() {
  if (!fs.existsSync(ewalletsSourcePath)) {
    return [];
  }
  const raw = JSON.parse(fs.readFileSync(ewalletsSourcePath, 'utf-8'));
  return raw.map((item) => ({
    ...item,
    logo: `${BASE_URL}/logos/ewallets/${item.code}.png`
  }));
}

// Main Runner
function main() {
  const banks = parseBanks();
  const byCode = pickBanksByCode(banks);
  const ewallets = parseEwallets();
  console.log(`Successfully parsed ${banks.length} banks and ${ewallets.length} e-wallets.`);

  // Clean and recreate API output directories so deprecated BICs/codes don't linger
  ensureDir(apiDir);
  cleanDir(codeDir);
  cleanDir(bicDir);
  cleanDir(ewalletDir);

  // Write all banks
  const allBanksPath = path.join(apiDir, 'banks.json');
  fs.writeFileSync(allBanksPath, JSON.stringify(banks, null, 2), 'utf-8');
  console.log(`Wrote all banks list to ${allBanksPath}`);

  // Write individual bank by code and BIC
  byCode.forEach((bank, code) => {
    const singleCodePath = path.join(codeDir, `${code}.json`);
    fs.writeFileSync(singleCodePath, JSON.stringify(bank, null, 2), 'utf-8');
  });
  banks.forEach((bank) => {
    const singleBicPath = path.join(bicDir, `${bank.sandi_bic}.json`);
    fs.writeFileSync(singleBicPath, JSON.stringify(bank, null, 2), 'utf-8');
  });
  console.log(`Wrote ${byCode.size} bank code files and ${banks.length} BIC files.`);

  // Write all e-wallets & individual e-wallet files
  const allEwalletsPath = path.join(apiDir, 'ewallets.json');
  fs.writeFileSync(allEwalletsPath, JSON.stringify(ewallets, null, 2), 'utf-8');
  ewallets.forEach((ew) => {
    const singleEwPath = path.join(ewalletDir, `${ew.code}.json`);
    fs.writeFileSync(singleEwPath, JSON.stringify(ew, null, 2), 'utf-8');
  });
  console.log(`Wrote ${ewallets.length} e-wallet files to ${ewalletDir}`);

  // Copy frontend + logos + API to dist
  copyPublicAssets();
  console.log('Build completed successfully!');
}

if (require.main === module) {
  main();
}

module.exports = { parseBanks, pickBanksByCode };
