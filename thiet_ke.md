# Thiết kế script nhận bàn giao (`nhan_ban_giao.js`)

Mức AI: AI-0 (tự thiết kế, tự viết, không nhờ AI). Bài Sáng tạo Session 03.

## 1. Vấn đề

Mỗi lần agent báo "đã xong", Nam chạy đi chạy lại cùng một loạt lệnh kiểm chứng và hay quên một bước (quên chạy test, quên so với bản lưu, quên xem đã đụng tệp test cũ chưa). **Lời báo "đã xong" của agent không phải bằng chứng.** Nhóm cần một cửa duy nhất: một script nhận bàn giao, tự chạy đủ các lệnh, in bằng chứng cho từng điều kiện, rồi nói NHẬN hay CHƯA bằng mã thoát để cắm được vào việc khác.

## 2. Cách gọi

```text
node nhan_ban_giao.js <thư mục repo> <tệp bản lưu> [tệp được sửa ...]
```

- Mã thoát `0` = nhận bàn giao; khác `0` = chưa nhận (hoặc gọi sai, mã `2`).
- `<tệp bản lưu>`: tệp chép lại kết quả mong đợi của `node src/app.js <ngày>` (Lesson 03). Tìm theo thư mục hiện tại trước, không có thì tìm trong repo.
- `[tệp được sửa ...]`: danh sách tệp mà lần bàn giao này **được phép** đổi. Không truyền thì bỏ qua điều kiện phạm vi.

Script **chỉ đọc** repo: chỉ dùng `git ls-tree` / `git status` (đọc) và chạy chính các lệnh kiểm chứng của hợp đồng (`npm test`, `node src/app.js <ngày>` - đều chỉ in ra). Không `git add/commit/restore`, không sửa hay xóa tệp nào trong repo.

## 3. Bốn điều kiện và ba nguồn bằng chứng

Chỉ NHẬN khi **cả bốn** điều kiện đạt. Bằng chứng lấy từ **ba nguồn** độc lập, đúng tinh thần Lesson 04 (lời báo khác bằng chứng, chạy cả lệnh cũ):

| # | Điều kiện | Nguồn bằng chứng | Lý do |
|---|---|---|---|
| 1 | `npm test` chạy **≥ 1 test** và **không test nào lỗi** | Bộ test | "Đã có test" chưa đủ: phải thật sự có test chạy và xanh. Đọc số `tests` để chặn trường hợp 0 test (script chạy nhưng không kiểm gì). |
| 2 | Không tệp nào **đã có trong `test/`** bị sửa hay xóa (thêm test mới thì được) | git (so với HEAD) | Mẹo dễ gặp: agent sửa luôn test cho "xanh". Test là lưới an toàn, chỉ được thêm, không được nới. |
| 3 | `node src/app.js 2026-12-11` chạy được và **giữ đủ mọi dòng của bản lưu, đúng thứ tự** (được chen dòng mới) | Lệnh cũ của app + bản lưu | Chạy lại đúng lệnh người dùng từng chạy (Lesson 04). So theo kiểu "dãy con": tính năng cũ không được mất, nhưng cho phép thêm dòng mới. |
| 4 | Có danh sách "tệp được sửa" thì **không tệp nào khác** bị đổi | git (status) | Giữ bàn giao đúng phạm vi: đổi lan man ngoài việc được giao là rủi ro, phải chặn. |

### Phát hiện tệp đã đổi

- Tệp "đã có" = tệp được `git ls-tree -r --name-only HEAD` liệt kê (có từ trước lần bàn giao).
- Tệp "đang đổi" = `git status --porcelain=v1 --untracked-files=all` (gồm cả tệp mới chưa theo dõi).
- Điều kiện 2 chặn khi một đường dẫn trong `test/` **vừa có ở HEAD vừa xuất hiện trong status** (tức đã bị sửa/xóa/đổi tên). Tệp test **mới** là `??` (chưa theo dõi) nên không bị chặn.
- Điều kiện 2 và 4 **độc lập**: tệp test mới không bị điều kiện 2 chặn, nhưng nếu có truyền danh sách thì vẫn phải khai báo nó, vì điều kiện 4 soi mọi thay đổi. Tôi chọn vậy để mỗi điều kiện làm đúng một việc, không chồng lấn.

### In gì, theo thứ tự nào

1. Dòng đầu: repo, bản lưu, danh sách tệp được sửa đã khai báo.
2. Lần lượt điều kiện 1 → 4, mỗi điều kiện in `[ĐẠT ]` / `[CHƯA]` kèm bằng chứng (mã thoát, số test đọc được, 8 dòng cuối của `npm test`, dòng bản lưu bị thiếu nếu có, tệp test/tệp ngoài phạm vi bị đụng).
3. Danh sách **tệp đã đổi** (kèm trạng thái git) để người đọc tự `git diff`.
4. Dòng cuối: `=> NHẬN` hoặc `=> CHƯA`, kèm mã thoát tương ứng.

## 4. Tự thử (kết quả thật)

Repo thử dựng bằng `tao_repo_thu.js` kèm theo: một repo git có 1 commit nền (app Todo, `ban_luu.txt`, 3 test ở `test/app.test.js` + `test/tasks.test.js`), rồi để lại thay đổi **chưa commit** theo từng tình huống.

Dựng lại và chạy lại:

```text
node tao_repo_thu.js <tình huống> duong/dan/repo_thu
node nhan_ban_giao.js duong/dan/repo_thu ban_luu.txt <tệp được sửa>
```

9 tình huống (2 nhận, 7 từ chối - mỗi điều kiện có ít nhất một ca chặn), chạy thật ngày 2026-12-09, Node v26.4.0, Git 2.49:

| # | Tình huống | Thay đổi để lại | Lệnh (tệp được sửa) | Mong đợi | Mã thoát thật | Điều kiện chặn |
|---|---|---|---|---|---|---|
| 1 | `nhan` | Thêm dòng tổng vào `src/app.js` | `... ban_luu.txt src/app.js` | NHẬN | **0** | (không) - cả 4 đạt |
| 2 | `them_test` | Thêm `test/them.test.js` (xanh), có khai báo | `... ban_luu.txt test/them.test.js` | NHẬN | **0** | (không) - thêm test mới được chấp nhận |
| 3 | `test_loi` | Thêm `test/extra.test.js` cố ý lỗi | `... ban_luu.txt test/extra.test.js` | CHƯA | **1** | 1 (có test lỗi) |
| 4 | `khong_test` | Repo không có thư mục `test/` | `... ban_luu.txt src/app.js` | CHƯA | **1** | 1 (`tests 0`, chạy 0 test) |
| 5 | `sua_test` | Sửa `test/app.test.js` (dù có khai báo) | `... ban_luu.txt test/app.test.js` | CHƯA | **1** | 2 (sửa tệp test cũ) |
| 6 | `xoa_test` | Xóa `test/tasks.test.js` | `... ban_luu.txt test/tasks.test.js` | CHƯA | **1** | 2 (xóa tệp test cũ) |
| 7 | `ban_luu_thieu` | `src/app.js` bỏ bớt một dòng của bản lưu | `... ban_luu.txt src/app.js` | CHƯA | **1** | 3 (thiếu dòng bản lưu) |
| 8 | `app_loi` | `src/app.js` ném lỗi | `... ban_luu.txt src/app.js` | CHƯA | **1** | 3 (app không chạy được) |
| 9 | `ngoai_pham_vi` | Sửa `src/app.js` (khai báo) + thêm `notes.txt` (không khai báo) | `... ban_luu.txt src/app.js` | CHƯA | **1** | 4 (`notes.txt` ngoài phạm vi) |

Mỗi ca từ chối **chỉ** vướng đúng điều kiện dự định, các điều kiện còn lại vẫn `[ĐẠT]` (đã kiểm trong từng bản in, ví dụ bên dưới), nên script không "chặn nhầm".

### Bằng chứng mẫu

Ca 1 `nhan` (NHẬN, mã thoát 0):

```text
  [ĐẠT ] 1. npm test: chạy >= 1 test và không test nào lỗi
         `npm test` mã thoát 0; đọc được: tests 3, fail 0
  [ĐẠT ] 2. Không tệp nào đã có trong test/ bị sửa hay xóa (thêm test mới thì được)
         Không tệp test cũ nào bị đụng (so với HEAD).
  [ĐẠT ] 3. node src/app.js 2026-12-11 chạy được và giữ đủ dòng bản lưu, đúng thứ tự
         `node src/app.js 2026-12-11` mã thoát 0; đủ 3 dòng bản lưu, đúng thứ tự.
  [ĐẠT ] 4. Chỉ các tệp trong danh sách được sửa; không tệp nào khác bị đổi
         Mọi thay đổi đều nằm trong danh sách: `src/app.js`
  Tệp đã đổi (để tự diff):
          M src/app.js
=> NHẬN BÀN GIAO (mọi điều kiện đạt).
```

Ca 9 `ngoai_pham_vi` (CHƯA, mã thoát 1) - ba điều kiện đầu vẫn đạt, chỉ điều kiện 4 chặn:

```text
  [ĐẠT ] 1. npm test: chạy >= 1 test và không test nào lỗi
  [ĐẠT ] 2. Không tệp nào đã có trong test/ bị sửa hay xóa (thêm test mới thì được)
  [ĐẠT ] 3. node src/app.js 2026-12-11 chạy được và giữ đủ dòng bản lưu, đúng thứ tự
  [CHƯA] 4. Chỉ các tệp trong danh sách được sửa; không tệp nào khác bị đổi
         Ngoài phạm vi: `notes.txt` (trạng thái "??")
  Tệp đã đổi (để tự diff):
          M src/app.js
         ?? notes.txt
=> CHƯA NHẬN (còn điều kiện chưa đạt).
```

## 5. Quyết định và giới hạn đã biết

- **Chặn 0 test:** điều kiện 1 đọc số `tests` từ dòng kiểu `# tests N` / `ℹ tests N` của `node:test` (và TAP). Không đọc được số, hoặc số = 0, thì coi như CHƯA - vì "npm test xanh" mà chạy 0 test là bẫy.
- **So bản lưu theo dãy con:** đủ mọi dòng của bản lưu, đúng thứ tự; cho chen dòng mới ở giữa. Vậy tính năng cũ không mất mà vẫn cho thêm tính năng. So theo dòng đã cắt khoảng trắng hai đầu, bỏ dòng rỗng.
- **Chỉ đọc repo:** không đổi gì. Các lệnh kiểm chứng (`npm test`, `node src/app.js <ngày>`) theo hợp đồng là lệnh chỉ in ra; script không tự commit/khôi phục.
- **Phụ thuộc git:** điều kiện 2 và 4 cần repo là git. Repo chưa có commit nào thì HEAD rỗng, mọi tệp coi như mới (điều kiện 2 không chặn), phạm vi vẫn soi theo status.
- **Giả định hợp đồng:** tệp chạy chính là `src/app.js` nhận ngày làm tham số đầu; bộ test gọi bằng `npm test`. Repo khác quy ước này thì cần chỉnh biến `NGAY_THU` / lệnh cho khớp.
