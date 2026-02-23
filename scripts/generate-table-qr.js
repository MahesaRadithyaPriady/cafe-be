'use strict';

require('dotenv').config();

const QRCode = require('qrcode');

const db = require('../models');
const { table: Table } = db;

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://192.168.1.2:5173';

function parseArgs(argv) {
  const args = { all: false, tableId: null, cafeId: null, frontendUrl: null };

  const tokens = argv.slice(2);
  for (const t of tokens) {
    if (t === '--all') {
      args.all = true;
    } else if (t.startsWith('--table=')) {
      args.tableId = t.split('=')[1];
    } else if (t.startsWith('--cafe=')) {
      args.cafeId = t.split('=')[1];
    } else if (t.startsWith('--frontend=')) {
      args.frontendUrl = t.split('=')[1];
    } else if (!t.startsWith('--') && !args.tableId) {
      args.tableId = t;
    }
  }

  return args;
}

async function generateForTable(row, frontendUrl) {
  const targetUrl = `${frontendUrl}/user?id_cafe=${encodeURIComponent(String(row.id_cafe))}&tables=${encodeURIComponent(String(row.id))}`;
  const pngDataUrl = await QRCode.toDataURL(targetUrl, {
    type: 'image/png',
    errorCorrectionLevel: 'M',
    margin: 2,
    scale: 8
  });

  await row.update({ qr_code_png: pngDataUrl });
  return { id: row.id, id_cafe: row.id_cafe, nomor_meja: row.nomor_meja, qr_url: targetUrl };
}

async function main() {
  const args = parseArgs(process.argv);
  const frontendUrl = args.frontendUrl || FRONTEND_URL;

  if (!args.all && !args.tableId) {
    console.log('Usage:');
    console.log('  node scripts/generate-table-qr.js --table=<id_table>');
    console.log('  node scripts/generate-table-qr.js <id_table>');
    console.log('  node scripts/generate-table-qr.js --all [--cafe=<id_cafe>]');
    console.log('  node scripts/generate-table-qr.js --table=<id_table> --frontend=http://192.168.1.2:5173');
    process.exitCode = 1;
    return;
  }

  try {
    await db.sequelize.authenticate();

    if (args.all) {
      const where = {};
      if (args.cafeId) where.id_cafe = args.cafeId;

      const rows = await Table.findAll({ where, order: [['id', 'ASC']] });
      const results = [];
      for (const row of rows) {
        const r = await generateForTable(row, frontendUrl);
        results.push(r);
      }

      console.log(JSON.stringify({ success: true, count: results.length, data: results }, null, 2));
      return;
    }

    const row = await Table.findByPk(args.tableId);
    if (!row) {
      console.error('Meja tidak ditemukan');
      process.exitCode = 1;
      return;
    }

    const r = await generateForTable(row, frontendUrl);
    console.log(JSON.stringify({ success: true, data: r }, null, 2));
  } catch (err) {
    console.error('Error:', err && err.message ? err.message : err);
    process.exitCode = 1;
  } finally {
    try {
      await db.sequelize.close();
    } catch (e) {
      void e;
    }
  }
}

main();
