'use strict';
// nhan_ban_giao.js - Script nhận bàn giao của nhóm chị Linh.
// Mỗi lần agent báo "đã xong", chạy script này: nó tự chạy loạt lệnh kiểm chứng,
// in bằng chứng cho từng điều kiện, in danh sách tệp đã đổi để người đọc tự diff,
// rồi nói NHẬN hay CHƯA. Script chỉ ĐỌC repo, không đổi gì trong đó.
//
// Cách gọi:
//   node nhan_ban_giao.js <thư mục repo> <tệp bản lưu> [tệp được sửa ...]
//
// Mã thoát: 0 = nhận bàn giao; khác 0 = chưa nhận (hoặc gọi sai).
//
// Bốn điều kiện (chỉ nhận khi CẢ BỐN đạt), lấy bằng chứng từ ba nguồn:
//   1. npm test chạy >= 1 test và không test nào lỗi.            (nguồn: bộ test)
//   2. Không tệp nào đã có trong test/ bị sửa hay xóa;           (nguồn: git)
//      thêm tệp test mới thì được.
//   3. node src/app.js 2026-12-11 chạy được và giữ đủ mọi dòng   (nguồn: lệnh cũ + bản lưu)
//      của bản lưu, đúng thứ tự (được chen thêm dòng mới).
//   4. Nếu có danh sách "tệp được sửa": không tệp nào khác bị đổi.(nguồn: git)

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const NGAY_THU = '2026-12-11';

// Hàm chạy lệnh cho sẵn trong đề.
function run(command, dir) {
  const r = spawnSync(command, { cwd: dir, shell: true, encoding: 'utf8' });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

// Chuẩn hóa đường dẫn về dạng dùng dấu / cho dễ so sánh với git.
function chuanHoa(p) {
  return p.replace(/\\/g, '/').replace(/^\.\//, '').trim();
}

// Cắt lấy các dòng không rỗng, bỏ khoảng trắng hai đầu, bỏ CR.
function cacDong(text) {
  return text.replace(/\r/g, '').split('\n').map(d => d.trim()).filter(d => d !== '');
}

// --- Thu thập trạng thái git của repo (chỉ đọc) ---

function laRepoGit(dir) {
  return run('git rev-parse --is-inside-work-tree', dir).code === 0;
}

// Danh sách tệp được theo dõi ở HEAD (đã có trong repo trước bàn giao).
function tepOHead(dir) {
  const r = run('git -c core.quotepath=false ls-tree -r --name-only HEAD', dir);
  if (r.code !== 0) return new Set(); // chưa có commit nào
  return new Set(cacDong(r.out).map(chuanHoa));
}

// Các tệp đang đổi trong cây làm việc (gồm cả tệp mới chưa theo dõi).
function tepDaDoi(dir) {
  const r = run('git -c core.quotepath=false status --porcelain=v1 --untracked-files=all', dir);
  const ds = [];
  for (const dong of (r.out || '').split(/\r?\n/)) {
    if (dong.trim() === '') continue;
    const xy = dong.slice(0, 2);
    let duong = dong.slice(3);
    if (xy.includes('R')) {
      // "R  cũ -> mới": tệp cũ coi như bị xóa, tệp mới coi như thêm/sửa.
      const [cu, moi] = duong.split(' -> ');
      ds.push({ xy: ' D', path: chuanHoa(cu) });
      duong = moi;
    }
    ds.push({ xy, path: chuanHoa(duong) });
  }
  return ds;
}

// --- Bốn điều kiện ---

function dieuKienTest(dir) {
  const r = run('npm test', dir);
  const soTest = laySoCuoi(r.out, 'tests');
  const soLoi = laySoCuoi(r.out, 'fail');
  const dat = r.code === 0 && soTest !== null && soTest >= 1 && soLoi === 0;
  return {
    ten: 'npm test: chạy >= 1 test và không test nào lỗi',
    dat,
    bangChung: [
      '`npm test` mã thoát ' + r.code +
        '; đọc được: tests ' + (soTest === null ? '?' : soTest) +
        ', fail ' + (soLoi === null ? '?' : soLoi),
      tomTat(r.out),
    ],
  };
}

function dieuKienTepTest(dir, head, doi) {
  const viPham = doi.filter(it => it.path.startsWith('test/') && head.has(it.path));
  return {
    ten: 'Không tệp nào đã có trong test/ bị sửa hay xóa (thêm test mới thì được)',
    dat: viPham.length === 0,
    bangChung: viPham.length === 0
      ? ['Không tệp test cũ nào bị đụng (so với HEAD).']
      : viPham.map(it => 'Tệp test cũ bị đổi: `' + it.path + '` (trạng thái "' + it.xy + '")'),
  };
}

function dieuKienAppBanLuu(dir, duongBanLuu) {
  const r = run('node src/app.js ' + NGAY_THU, dir);
  if (r.code !== 0) {
    return {
      ten: 'node src/app.js ' + NGAY_THU + ' chạy được và giữ đủ dòng bản lưu, đúng thứ tự',
      dat: false,
      bangChung: ['`node src/app.js ' + NGAY_THU + '` mã thoát ' + r.code, tomTat(r.out)],
    };
  }
  const mongDoi = cacDong(fs.readFileSync(duongBanLuu, 'utf8'));
  const thucTe = cacDong(r.out);
  const thieu = dongConThieu(mongDoi, thucTe);
  return {
    ten: 'node src/app.js ' + NGAY_THU + ' chạy được và giữ đủ dòng bản lưu, đúng thứ tự',
    dat: thieu === null,
    bangChung: thieu === null
      ? ['`node src/app.js ' + NGAY_THU + '` mã thoát 0; đủ ' + mongDoi.length + ' dòng bản lưu, đúng thứ tự.']
      : ['`node src/app.js ' + NGAY_THU + '` mã thoát 0 nhưng thiếu/sai thứ tự dòng bản lưu: "' + thieu + '"'],
  };
}

function dieuKienPhamVi(doi, suaList) {
  if (suaList.length === 0) {
    return {
      ten: 'Phạm vi tệp được sửa',
      dat: true,
      bangChung: ['Không truyền danh sách "tệp được sửa" -> bỏ qua điều kiện này.'],
    };
  }
  const choPhep = new Set(suaList.map(chuanHoa));
  const ngoai = doi.filter(it => !choPhep.has(it.path));
  return {
    ten: 'Chỉ các tệp trong danh sách được sửa; không tệp nào khác bị đổi',
    dat: ngoai.length === 0,
    bangChung: ngoai.length === 0
      ? ['Mọi thay đổi đều nằm trong danh sách: ' + [...choPhep].map(p => '`' + p + '`').join(', ')]
      : ngoai.map(it => 'Ngoài phạm vi: `' + it.path + '` (trạng thái "' + it.xy + '")'),
  };
}

// --- Trợ giúp ---

// Lấy con số cuối cùng của dòng dạng "# tests 8" hoặc "ℹ tests 8".
function laySoCuoi(out, ten) {
  const ms = [...out.matchAll(new RegExp('^(?:#|\\u2139)\\s*' + ten + '\\s+(\\d+)', 'gm'))];
  return ms.length ? Number(ms[ms.length - 1][1]) : null;
}

// Trả về dòng bản lưu đầu tiên không tìm thấy đúng thứ tự trong thực tế; null nếu đủ.
function dongConThieu(mongDoi, thucTe) {
  let i = 0;
  for (const dong of thucTe) {
    if (i < mongDoi.length && dong === mongDoi[i]) i += 1;
  }
  return i === mongDoi.length ? null : mongDoi[i];
}

function tomTat(out) {
  const dong = (out || '').replace(/\r/g, '').split('\n').map(d => d.trimEnd()).filter(d => d.trim() !== '');
  const lay = dong.slice(-8);
  return 'kết quả (8 dòng cuối):\n' + lay.map(d => '      | ' + d).join('\n');
}

function inDieuKien(stt, kq) {
  console.log((kq.dat ? '  [ĐẠT ] ' : '  [CHƯA] ') + stt + '. ' + kq.ten);
  for (const b of kq.bangChung) {
    for (const dong of b.split('\n')) console.log('         ' + dong);
  }
}

// --- Chạy ---

function main() {
  const [repoArg, banLuuArg, ...suaList] = process.argv.slice(2);
  if (!repoArg || !banLuuArg) {
    console.log('Cách dùng: node nhan_ban_giao.js <thư mục repo> <tệp bản lưu> [tệp được sửa ...]');
    process.exit(2);
  }
  const repo = path.resolve(repoArg);
  if (!fs.existsSync(repo) || !fs.statSync(repo).isDirectory()) {
    console.log('Không thấy thư mục repo: ' + repo);
    process.exit(2);
  }
  // Bản lưu: thử theo thư mục hiện tại trước, rồi trong repo.
  let banLuu = path.resolve(banLuuArg);
  if (!fs.existsSync(banLuu)) banLuu = path.join(repo, banLuuArg);
  if (!fs.existsSync(banLuu)) {
    console.log('Không thấy tệp bản lưu: ' + banLuuArg);
    process.exit(2);
  }
  if (!laRepoGit(repo)) {
    console.log('Thư mục không phải repo git, không kiểm được tệp đã đổi: ' + repo);
    process.exit(2);
  }

  console.log('Nhận bàn giao - repo: ' + repo);
  console.log('Bản lưu: ' + banLuu);
  console.log('Tệp được sửa (khai báo): ' + (suaList.length ? suaList.join(', ') : '(không khai báo)'));
  console.log('');

  const head = tepOHead(repo);
  const doi = tepDaDoi(repo);

  const ketQua = [
    dieuKienTest(repo),
    dieuKienTepTest(repo, head, doi),
    dieuKienAppBanLuu(repo, banLuu),
    dieuKienPhamVi(doi, suaList),
  ];
  ketQua.forEach((kq, i) => inDieuKien(i + 1, kq));

  console.log('');
  console.log('  Tệp đã đổi (để tự diff):');
  if (doi.length === 0) console.log('         (không có)');
  for (const it of doi) console.log('         ' + it.xy + ' ' + it.path);

  const nhan = ketQua.every(kq => kq.dat);
  console.log('');
  console.log(nhan ? '=> NHẬN BÀN GIAO (mọi điều kiện đạt).' : '=> CHƯA NHẬN (còn điều kiện chưa đạt).');
  process.exit(nhan ? 0 : 1);
}

main();
