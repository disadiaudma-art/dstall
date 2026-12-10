import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { Student } from './models/Student.js';
import { Admin } from './models/Admin.js';
import { Product } from './models/Product.js';
import { Order } from './models/Order.js';
import { Transaction } from './models/Transaction.js';
import { Settings, DEFAULT_SECTIONS } from './models/Settings.js';

const svg = (emoji, title, bg) => {
  const safe = title.replace(/[<>&"']/g, '');
  const s = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="280" viewBox="0 0 400 280"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg}"/><stop offset="100%" stop-color="#D8E2DC"/></linearGradient></defs><rect width="400" height="280" rx="24" fill="url(#g)"/><circle cx="320" cy="60" r="70" fill="#FAF8F5" fill-opacity="0.22"/><text x="200" y="135" font-size="78" text-anchor="middle" dominant-baseline="middle">${emoji}</text><text x="200" y="225" font-family="sans-serif" font-weight="700" font-size="18" fill="#2D3A3A" text-anchor="middle">${safe}</text></svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(s);
};

// 10 products taken from the D STALL catalogue; the last one is deliberately out of stock to demo the "Sold out" stamp.
const PRODUCTS = [
  ['Imili', 1, 50, '🍬', '#E07A5F'],
  ['Choki Choki', 2, 40, '🍫', '#B55D47'],
  ['Pudding', 5, 25, '🍮', '#C97A2B'],
  ['Mama Noodles', 2, 35, '🍜', '#6B8A7A'],
  ['Boost', 5, 30, '⚡', '#B55D47'],
  ["Haldiram's", 5, 25, '🥨', '#4A6B5D'],
  ['Munch', 5, 40, '🍫', '#2D3A3A'],
  ['Gulab Jamun', 1.5, 40, '🟤', '#B55D47'],
  ['Peanut Chikki', 2, 6, '🥜', '#C97A2B'],
  ['Mini Peda', 2, 0, '⚪', '#E07A5F']
];

const FIRST = ['Aarav', 'Diya', 'Rohan', 'Ananya', 'Karthik', 'Meera', 'Arjun', 'Sneha', 'Vikram', 'Nandini', 'Aditya', 'Pooja', 'Siddharth', 'Kavya', 'Rahul', 'Priya', 'Nikhil', 'Lakshmi', 'Varun', 'Devika'];
const LAST = ['Menon', 'Nair', 'Sharma', 'Pillai'];

async function main() {
  await connectDB();
  if (process.argv.includes('--fresh') || process.argv.includes('--reset')) {
    await mongoose.connection.dropDatabase();
    console.log('[seed] database dropped');
  }
  await Promise.all([Student.deleteMany({}), Admin.deleteMany({}), Product.deleteMany({}), Order.deleteMany({}), Transaction.deleteMany({}), Settings.deleteMany({})]);

  await Settings.create({ key: 'main', sections: DEFAULT_SECTIONS });

  await Admin.create({ username: env.adminUser, name: 'Store Admin', passwordHash: await bcrypt.hash(env.adminPassword, 10) });

  await Product.insertMany(PRODUCTS.map(([name, price, stock, emoji, bg]) => ({ name, price, stock, image: svg(emoji, name, bg) })));

  const students = [];
  for (let i = 1; i <= 20; i++) {
    students.push({
      admissionNo: `ADM${1000 + i}`,
      name: `${FIRST[i - 1]} ${LAST[Math.floor((i - 1) / 5)]}`,
      section: DEFAULT_SECTIONS[(i - 1) % DEFAULT_SECTIONS.length], // spreads 20 students across all 6 sections
      passwordHash: await bcrypt.hash(`pass${1000 + i}`, 10),
      walletBalance: 150 + ((i * 25) % 200),
      dues: 0
    });
  }
  await Student.insertMany(students);

  console.log('\n[seed] done');
  console.log(`  admin    -> username: ${env.adminUser}   password: ${env.adminPassword}`);
  console.log('  students -> ADM1001..ADM1020, password: pass1001..pass1020 (e.g. ADM1001 / pass1001)');
  console.log(`  products: ${PRODUCTS.length}, students: ${students.length}, sections: ${DEFAULT_SECTIONS.join(', ')}\n`);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
