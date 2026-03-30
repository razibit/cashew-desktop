const CURRENCIES = {
  'USD': { symbol: '$', name: 'US Dollar' },
  'EUR': { symbol: '€', name: 'Euro' },
  'GBP': { symbol: '£', name: 'British Pound' },
  'JPY': { symbol: '¥', name: 'Japanese Yen' },
  'CAD': { symbol: 'CA$', name: 'Canadian Dollar' },
  'AUD': { symbol: 'A$', name: 'Australian Dollar' },
  'CHF': { symbol: 'Fr', name: 'Swiss Franc' },
  'CNY': { symbol: '¥', name: 'Chinese Yuan' },
  'INR': { symbol: '₹', name: 'Indian Rupee' },
  'BRL': { symbol: 'R$', name: 'Brazilian Real' },
  'KRW': { symbol: '₩', name: 'South Korean Won' },
  'MXN': { symbol: 'MX$', name: 'Mexican Peso' },
  'SGD': { symbol: 'S$', name: 'Singapore Dollar' },
  'HKD': { symbol: 'HK$', name: 'Hong Kong Dollar' },
  'NOK': { symbol: 'kr', name: 'Norwegian Krone' },
  'SEK': { symbol: 'kr', name: 'Swedish Krona' },
  'DKK': { symbol: 'kr', name: 'Danish Krone' },
  'NZD': { symbol: 'NZ$', name: 'New Zealand Dollar' },
  'ZAR': { symbol: 'R', name: 'South African Rand' },
  'RUB': { symbol: '₽', name: 'Russian Ruble' },
  'TRY': { symbol: '₺', name: 'Turkish Lira' },
  'PLN': { symbol: 'zł', name: 'Polish Zloty' },
  'THB': { symbol: '฿', name: 'Thai Baht' },
  'IDR': { symbol: 'Rp', name: 'Indonesian Rupiah' },
  'PHP': { symbol: '₱', name: 'Philippine Peso' },
  'CZK': { symbol: 'Kč', name: 'Czech Koruna' },
  'TWD': { symbol: 'NT$', name: 'New Taiwan Dollar' },
  'BDT': { symbol: '৳', name: 'Bangladeshi Taka' },
  'PKR': { symbol: '₨', name: 'Pakistani Rupee' },
  'EGP': { symbol: 'E£', name: 'Egyptian Pound' },
};

function getCurrencySymbol(code) {
  return (CURRENCIES[code] || { symbol: code }).symbol;
}

function getCurrencyName(code) {
  return (CURRENCIES[code] || { name: code }).name;
}

function renderCurrencyOptions(selected) {
  return Object.entries(CURRENCIES).map(([code, info]) =>
    `<option value="${code}" ${code === selected ? 'selected' : ''}>${code} - ${info.name} (${info.symbol})</option>`
  ).join('');
}
