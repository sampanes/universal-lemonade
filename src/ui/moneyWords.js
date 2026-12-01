const small = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const scales = ['', 'thousand', 'million', 'billion', 'trillion'];
const shortScales = { T: 'trillion', Qa: 'quadrillion', Qi: 'quintillion', Sx: 'sextillion',
  Sp: 'septillion', Oc: 'octillion', No: 'nonillion', Dc: 'decillion' };

function underThousand(n) {
  if (n < 20) return small[n];
  if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? '-' + small[n % 10] : '');
  return small[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + underThousand(n % 100) : '');
}

function wholeWords(n) {
  const groups = [];
  for (let i = 0; n > 0; i++, n = Math.floor(n / 1000)) {
    if (n % 1000) groups.unshift([underThousand(n % 1000), scales[i]].filter(Boolean).join(' '));
  }
  return groups.join(', ') || 'zero';
}

// Start with the cash pill's rounded digits so the child sees and hears the same amount.
export function moneyWords(display) {
  if (display.startsWith('-')) return 'minus ' + moneyWords(display.slice(1));
  const [number, scale] = display.replaceAll(',', '').split(' ');
  const [coefficient, exponent] = number.split('e');
  const [whole, fraction = ''] = coefficient.split('.');
  const dollars = Number(whole);
  if (scale || exponent) {
    const digits = fraction.replace(/0+$/, '');
    const decimal = digits ? ' point ' + [...digits].map(d => small[Number(d)]).join(' ') : '';
    const magnitude = exponent ? 'times ten to the power of ' + wholeWords(Number(exponent)) : shortScales[scale];
    return `about ${wholeWords(dollars)}${decimal} ${magnitude} dollars`;
  }
  const cents = Number(fraction.padEnd(2, '0'));
  const parts = [];
  if (dollars || !cents) parts.push(wholeWords(dollars) + (dollars === 1 ? ' dollar' : ' dollars'));
  if (cents) parts.push(underThousand(cents) + (cents === 1 ? ' cent' : ' cents'));
  return parts.join(' and ');
}
