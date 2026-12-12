// Safe arithmetic for the bulk-billing calculator. No eval(): a small recursive-descent parser.
// Grammar: expr := term (('+'|'-') term)* ; term := factor (('*'|'/') factor)* ; factor := '-' factor | number | '(' expr ')'

const norm = (s) => s.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/\s+/g, '');

export function evaluate(input) {
  const s = norm(input || '');
  if (!s) return null;
  let i = 0;
  const peek = () => s[i];

  function number() {
    const start = i;
    while (i < s.length && /[0-9.]/.test(s[i])) i++;
    const t = s.slice(start, i);
    if (!t || (t.match(/\./g) || []).length > 1 || t === '.') throw new Error('number');
    return parseFloat(t);
  }
  function factor() {
    if (peek() === '-') { i++; return -factor(); }
    if (peek() === '(') {
      i++;
      const v = expr();
      if (peek() !== ')') throw new Error('paren');
      i++;
      return v;
    }
    return number();
  }
  function term() {
    let v = factor();
    while (peek() === '*' || peek() === '/') {
      const op = s[i++];
      const r = factor();
      if (op === '/' && r === 0) throw new Error('div0');
      v = op === '*' ? v * r : v / r;
    }
    return v;
  }
  function expr() {
    let v = term();
    while (peek() === '+' || peek() === '-') {
      const op = s[i++];
      const r = term();
      v = op === '+' ? v + r : v - r;
    }
    return v;
  }
  try {
    const v = expr();
    if (i !== s.length || !Number.isFinite(v)) return null;
    return Math.round((v + Number.EPSILON) * 100) / 100;
  } catch {
    return null;
  }
}

const OPS = '+−×÷';

/** Append a key to the expression, keeping it well-formed as far as typing goes. */
export function pressKey(expr, key) {
  if (key === 'C') return '';
  if (key === '⌫') return expr.slice(0, -1);
  if (expr.length >= 60) return expr;
  const last = expr.slice(-1);
  if (OPS.includes(key)) {
    if (!expr) return key === '−' ? '−' : expr; // only a leading minus is allowed on an empty expression
    if (OPS.includes(last)) return expr.slice(0, -1) + key; // replace the previous operator
    if (last === '(') return key === '−' ? expr + key : expr;
    return expr + key;
  }
  if (key === '.') {
    const cur = expr.split(/[+−×÷()]/).pop();
    if (cur.includes('.')) return expr;
    return expr + (cur === '' ? '0.' : '.');
  }
  if (key === '(') return expr + (last && !OPS.includes(last) && last !== '(' ? '×(' : '(');
  if (key === ')') {
    const open = (expr.match(/\(/g) || []).length;
    const close = (expr.match(/\)/g) || []).length;
    return open > close && !OPS.includes(last) && last !== '(' ? expr + ')' : expr;
  }
  // digit
  return expr + key;
}

export const KEY_FROM_EVENT = { '*': '×', '/': '÷', '-': '−', Backspace: '⌫', Escape: 'C' };
