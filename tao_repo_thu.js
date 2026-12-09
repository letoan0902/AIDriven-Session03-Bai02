'use strict';
// tao_repo_thu.js - Dựng repo thử cho script nhận bàn giao, để tự kiểm.
//   node tao_repo_thu.js <tình huống> <thư mục đích>
// Dựng repo git có 1 commit nền (app + bản lưu + 3 test), rồi để lại thay đổi
// CHƯA COMMIT đúng theo "tình huống" cho nhan_ban_giao.js soi.
// Các tình huống: nhan, test_loi, khong_test, sua_test, xoa_test, them_test,
//                 ban_luu_thieu, ngoai_pham_vi, app_loi
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const [tinhHuong, dichArg] = process.argv.slice(2);
if (!tinhHuong || !dichArg) {
  console.log('Cách dùng: node tao_repo_thu.js <tình huống> <thư mục đích>');
  process.exit(2);
}
const dich = path.resolve(dichArg);

const APP = `const date = process.argv[2] || 'chưa rõ ngày';
const { tasks } = require('./tasks');
console.log('Việc của nhóm · ' + date);
for (const t of tasks) {
  console.log('- ' + t);
}
`;
const TASKS = `const tasks = ['Đặt phòng họp', 'Gửi lịch demo cho khách', 'In tài liệu'];
module.exports = { tasks };
`;
const TEST_APP = `const test = require('node:test');
const assert = require('node:assert');
const { tasks } = require('../src/tasks');
test('có đúng 3 việc', () => { assert.strictEqual(tasks.length, 3); });
test('việc đầu là Đặt phòng họp', () => { assert.strictEqual(tasks[0], 'Đặt phòng họp'); });
`;
const TEST_TASKS = `const test = require('node:test');
const assert = require('node:assert');
const { tasks } = require('../src/tasks');
test('mọi việc là chuỗi khác rỗng', () => {
  for (const t of tasks) assert.ok(typeof t === 'string' && t.length > 0);
});
`;
const PACKAGE = `{
  "name": "todo-thu",
  "scripts": { "test": "node --test" }
}
`;
// Bản lưu = 3 trong 4 dòng app in ra ngày 2026-12-11 (bỏ qua dòng giữa: được chen dòng mới).
const BAN_LUU = `Việc của nhóm · 2026-12-11
- Đặt phòng họp
- In tài liệu
`;

function ghi(tep, noiDung) {
  const p = path.join(dich, tep);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, noiDung);
}
function xoa(tep) { fs.rmSync(path.join(dich, tep), { force: true }); }
function git(...args) {
  execFileSync('git', ['-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false', ...args],
    { cwd: dich, stdio: 'ignore' });
}

if (fs.existsSync(dich)) fs.rmSync(dich, { recursive: true, force: true });
fs.mkdirSync(dich, { recursive: true });

// --- commit nền ---
ghi('package.json', PACKAGE);
ghi('src/app.js', APP);
ghi('src/tasks.js', TASKS);
ghi('ban_luu.txt', BAN_LUU);
const coTest = tinhHuong !== 'khong_test';
if (coTest) {
  ghi('test/app.test.js', TEST_APP);
  ghi('test/tasks.test.js', TEST_TASKS);
}
git('init', '-q', '-b', 'main');
git('add', '.');
git('commit', '-q', '-m', 'Nền: app Todo, bản lưu và test');

// --- thay đổi chưa commit theo tình huống ---
switch (tinhHuong) {
  case 'nhan': // sửa trong phạm vi, không phá gì -> NHẬN
  case 'khong_test': // thêm dòng tổng; nhưng repo không có test -> CHƯA (điều kiện 1)
  case 'ngoai_pham_vi': // sửa app.js (khai báo) + thêm tệp lạ (không khai báo) -> CHƯA (điều kiện 4)
    ghi('src/app.js', APP + "console.log('Tổng: ' + tasks.length + ' việc');\n");
    if (tinhHuong === 'ngoai_pham_vi') ghi('notes.txt', 'ghi chú ngoài phạm vi\n');
    break;
  case 'test_loi': // thêm test mới nhưng cố ý lỗi -> CHƯA (điều kiện 1)
    ghi('test/extra.test.js',
      "const test = require('node:test');\nconst assert = require('node:assert');\n" +
      "test('cố ý lỗi', () => { assert.strictEqual(1, 2); });\n");
    break;
  case 'sua_test': // sửa tệp test cũ -> CHƯA (điều kiện 2, dù có khai báo)
    ghi('test/app.test.js', TEST_APP + '// thêm ghi chú (sửa tệp test cũ)\n');
    break;
  case 'xoa_test': // xóa tệp test cũ -> CHƯA (điều kiện 2); vẫn còn test khác nên npm test qua
    xoa('test/tasks.test.js');
    break;
  case 'them_test': // thêm tệp test mới hợp lệ -> NHẬN (điều kiện 2 cho phép)
    ghi('test/them.test.js',
      "const test = require('node:test');\nconst assert = require('node:assert');\n" +
      "test('kiểm tra thêm: 1 + 1 = 2', () => { assert.strictEqual(1 + 1, 2); });\n");
    break;
  case 'ban_luu_thieu': // app bỏ bớt một dòng của bản lưu -> CHƯA (điều kiện 3)
    ghi('src/app.js', APP.replace('for (const t of tasks) {', 'for (const t of tasks.slice(0, 2)) {'));
    break;
  case 'app_loi': // app.js ném lỗi -> CHƯA (điều kiện 3, không chạy được)
    ghi('src/app.js', "const { tasks } = require('./tasks');\nconsole.log(khongCoBien);\n");
    break;
  default:
    console.log('Không rõ tình huống: ' + tinhHuong);
    process.exit(2);
}
console.log('Đã dựng ' + tinhHuong + ' tại ' + dich);
