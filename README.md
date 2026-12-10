# Não bỏng ngô (Focus 360)

Trò chơi web (PWA) tự đánh giá "não bỏng ngô" và thử thách 21 ngày. Dự án KHKT.

## Cấu trúc

```
app/                  Ứng dụng (Vercel root directory)
  src/
    App.jsx, main.jsx Điều hướng màn hình
    screens/          Mỗi màn hình một tệp
    components/       Thành phần giao diện dùng chung
    lib/              Logic thuần + test (*.test.js): scoring, research, challenge, progress, coach, content...
  api/                Hàm serverless Vercel (/api/coach)
  apps-script/        Google Apps Script lưu kết quả vào Sheet (triển khai tay)
  public/             Icon, ảnh PWA
docs/
  specs/              Đặc tả, yêu cầu thiết kế, công nghệ
  design/             Canvas thiết kế (*.dc.html) + mockup/ bản nháp cũ
  handout/            Tài liệu phát tay (HTML + PDF)
materials/            (chỉ local, gitignore) báo cáo, poster, dữ liệu khảo sát, ảnh
```

## Chạy

```bash
cd app && npm ci && npm run dev
```

Test: `npm test` · Build: `npm run build` · Biến môi trường: xem `app/.env.example`.
