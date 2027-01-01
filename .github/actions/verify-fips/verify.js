// Assert the image operates in FIPS mode: approved algorithms work, others fail.
const crypto = require('crypto');

const failures = [];

if (crypto.getFips() !== 1) {
    failures.push(`crypto.getFips() returned ${crypto.getFips()}, expected 1`);
} else {
    console.log('crypto.getFips(): 1 (expected)');
}

try {
    crypto.createHash('sha256').update('flagsmith').digest('hex');
    console.log('node sha256: allowed (expected)');
} catch (error) {
    failures.push(`node sha256 should be approved but threw ${error.code || error.message}`);
}

try {
    crypto.createHash('md5').update('flagsmith').digest('hex');
    failures.push('node md5 was allowed; the image is not in FIPS mode');
} catch (error) {
    console.log(`node md5: blocked (expected, ${error.code || error.message})`);
}

failures.forEach((failure) => console.error(`FAIL: ${failure}`));
process.exit(failures.length ? 1 : 0);
