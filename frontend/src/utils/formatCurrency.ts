export const formatCurrency = (amount: number | string | undefined | null): string => {
  if (amount === null || amount === undefined) return "Rs. 0.00";

  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (isNaN(num)) return "Rs. 0.00";

  return `Rs. ${Number(num).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
};
