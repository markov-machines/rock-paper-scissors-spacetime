import type { Credit } from "./types";

const gcd = (a: number, b: number): number => {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const next = x % y;
    x = y;
    y = next;
  }
  return x || 1;
};

export const credit = (numerator: number, denominator = 1): Credit => {
  if (!Number.isInteger(numerator) || !Number.isInteger(denominator)) {
    throw new Error("Credits must use integer numerator and denominator.");
  }
  if (denominator === 0) {
    throw new Error("Credit denominator cannot be zero.");
  }
  const sign = denominator < 0 ? -1 : 1;
  const divisor = gcd(numerator, denominator);
  return {
    numerator: (numerator / divisor) * sign,
    denominator: Math.abs(denominator / divisor),
  };
};

export const zeroCredit = credit(0);

export const addCredits = (left: Credit, right: Credit): Credit =>
  credit(
    left.numerator * right.denominator + right.numerator * left.denominator,
    left.denominator * right.denominator,
  );

export const subtractCredits = (left: Credit, right: Credit): Credit =>
  credit(
    left.numerator * right.denominator - right.numerator * left.denominator,
    left.denominator * right.denominator,
  );

export const compareCredits = (left: Credit, right: Credit): number =>
  left.numerator * right.denominator - right.numerator * left.denominator;

export const canAfford = (balance: Credit, cost: Credit): boolean =>
  compareCredits(balance, cost) >= 0;

export const sumCredits = (credits: Credit[]): Credit =>
  credits.reduce((total, value) => addCredits(total, value), zeroCredit);

export const formatCredit = (value: Credit): string => {
  if (value.denominator === 1) {
    return String(value.numerator);
  }
  if (Math.abs(value.numerator) > value.denominator) {
    const whole = Math.trunc(value.numerator / value.denominator);
    const remainder = Math.abs(value.numerator % value.denominator);
    return remainder === 0 ? String(whole) : `${whole} ${remainder}/${value.denominator}`;
  }
  return `${value.numerator}/${value.denominator}`;
};
