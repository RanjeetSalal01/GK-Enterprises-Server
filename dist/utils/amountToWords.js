const ones = [
    '',
    'One',
    'Two',
    'Three',
    'Four',
    'Five',
    'Six',
    'Seven',
    'Eight',
    'Nine',
    'Ten',
    'Eleven',
    'Twelve',
    'Thirteen',
    'Fourteen',
    'Fifteen',
    'Sixteen',
    'Seventeen',
    'Eighteen',
    'Nineteen',
];
const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const scales = ['', 'Thousand', 'Lakh', 'Crore', 'Arab', 'Kharab'];
function underOneThousand(value) {
    const words = [];
    const hundreds = Math.floor(value / 100);
    const remainder = value % 100;
    if (hundreds > 0) {
        words.push(`${ones[hundreds]} Hundred`);
    }
    if (remainder > 0 && remainder < 20) {
        words.push(ones[remainder]);
    }
    else if (remainder >= 20) {
        const remainderWords = [tens[Math.floor(remainder / 10)], ones[remainder % 10]].filter(Boolean);
        words.push(remainderWords.join(' '));
    }
    return words.join(' ');
}
export function amountToWords(amount) {
    let remaining = BigInt(amount);
    if (remaining === 0n) {
        return 'Zero Only';
    }
    const groups = [];
    let groupIndex = 0;
    const firstGroup = Number(remaining % 1000n);
    if (firstGroup > 0) {
        groups.unshift(underOneThousand(firstGroup));
    }
    remaining /= 1000n;
    groupIndex++;
    while (remaining > 0n) {
        const group = Number(remaining % 100n);
        if (group > 0) {
            const scale = scales[groupIndex] ?? `10^${groupIndex * 2 + 1}`;
            groups.unshift(`${underOneThousand(group)} ${scale}`.trim());
        }
        remaining /= 100n;
        groupIndex++;
    }
    return `${groups.join(' ')} Only`;
}
