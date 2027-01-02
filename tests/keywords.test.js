// Numeric FITS keywords: D exponents, strings, units, unreadable values
const assert = require("assert");
const warnings = [];
console.warningln = s => warnings.push(s);
const m = require(__dirname + "/build/module.js");

// numericValue is what PixInsight converted; absent for string keywords
const num = (name, text, value) => ({ name: name, strippedValue: text, isNumeric: true, numericValue: value });
const str = (name, text) => ({ name: name, strippedValue: text, isNumeric: false, numericValue: 0 });
const read = (...keywords) => m.readFITSKeywordsFromWindow({ keywords: keywords });

// D exponents are read whether or not PixInsight converted them
assert.strictEqual(read(num("EXPTIME", "3.0D+02", 3)).exptime, 300);
let r = read(num("EXPTIME", "3.0D+02", 300), num("CCD-TEMP", "-1.25D+01", -12.5), num("GAIN", "0", 0));
assert.strictEqual(r.exptime, 300);
assert.strictEqual(r.ccdTemp, -12.5);
assert.strictEqual(r.gain, 0);

// Numbers stored as strings, with every exponent letter, and with a unit
for (const [text, value] of [["100", 100], ["3.0D+02", 300], ["3d2", 300], ["-1.25e1", -12.5],
                             [".5", 0.5], ["+7.", 7], ["300 s", 300], ["-10.0 C", -10]])
   assert.strictEqual(read(str("EXPTIME", text)).exptime, value, text);

// EXPOSURE only stands in for a missing EXPTIME
assert.strictEqual(read(num("EXPTIME", "300", 300), num("EXPOSURE", "5", 5)).exptime, 300);
assert.strictEqual(read(num("EXPOSURE", "5", 5)).exptime, 5);

// A number PixInsight understands and we do not
assert.strictEqual(read(num("GAIN", "0x10", 16)).gain, 16);

// An empty value is absent, not an error
assert.strictEqual(read(str("SET-TEMP", "")).setTemp, null);
assert.strictEqual(warnings.length, 0);

// An unreadable value is reported, never truncated
for (const text of ["3.0X+02", "high", "3.0D", "1e999"])
   assert.strictEqual(read(str("OFFSET", text)).offset, null, text);
assert.strictEqual(warnings.length, 4);
assert.ok(warnings[0].includes("OFFSET") && warnings[0].includes("3.0X+02"));
