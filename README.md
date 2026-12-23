# KiloNote Studio

Ứng dụng web ghi chú phong cách **Kilonotes** chạy hoàn toàn trên trình duyệt (React + TypeScript + Vite + Tailwind CSS + HTML5 Canvas + IndexedDB), tối ưu cho cả máy tính và tablet dùng bút cảm ứng.

## Tính năng chính
- **Kệ sổ tay & tổ chức:** Thư mục, 10 mẫu bìa sổ, yêu thích, gắn thẻ (`#tag`), tìm kiếm toàn cục (`Ctrl+K`).
- **Viết tay & vẽ mượt:** 7 mẫu giấy (Trắng trơn, Kẻ ngang, Kẻ ngang thưa, Caro, Chấm Dot, Cornell, Checklist), 5 màu giấy, 4 kiểu bút (Bi, Máy, Lông, Chì), Bút nhớ (`Highlighter`), Tẩy cả nét & tẩy từng phần, Lasso, 7 hình khối, Undo/Redo.
- **Tối ưu cho tablet:** Chế độ **Chỉ bút (chống tì tay / Palm Rejection)**, hỗ trợ cuộn 1 ngón & chụm 2 ngón zoom, sửa lỗi viết dấu chấm ngắn (`isDotStroke` + `pointercancel`), chế độ **Toàn màn hình** gọn nhẹ.
- **Thước kẻ tương tác & Khóa thu phóng:** Kéo/xoay thước tự hút `0°/45°/90°`, vẽ thẳng bám sát mép thước; nút ổ khóa cố định zoom và vị trí trang giấy.
- **Chèn đối tượng & PDF:** Hộp văn bản tiếng Việt, chèn/dán ảnh (`Ctrl+V`), 28 Sticker SVG tích hợp; nhập PDF (`pdfjs-dist` worker offline) và xuất trang PNG / toàn bộ sổ PDF (`jspdf`).
- **Hỗ trợ học tập:** Băng che ôn bài (`Study Tape`) và Flashcards lật thẻ 3D.
- **Lưu trữ & Sao lưu:** Tự động lưu cục bộ bằng IndexedDB, xuất/khôi phục file `.kilonote.json` (gộp hoặc thay thế).

## Chạy cục bộ
```bash
npm install
npm run dev
```
*(Trên Windows PowerShell bị chặn `npm.ps1`, dùng `npm.cmd run dev`.)*

## Kiểm thử & Build
```bash
npm test
npm run build
```

## Triển khai GitHub Pages
Trang web được phục vụ trực tiếp từ nhánh `gh-pages`. Khi cập nhật code trên máy, build lại với `VITE_BASE_PATH=/kilonote-studio/` rồi đẩy thư mục `dist/` lên nhánh `gh-pages`.

## Build file Android APK (Capacitor)
Dự án Android đã được đóng gói sẵn trong thư mục `android/` (kèm plugin `@capacitor/app`, `@capacitor/status-bar`, `@capacitor/filesystem`, `@capacitor/share`).

### Cách 1: Build APK tự động trên GitHub Actions (không cần cài Android Studio)
1. Cấp quyền `workflow` cho GitHub CLI (hoặc copy thủ công file `docs/build-android-apk.yml` vào `.github/workflows/build-android-apk.yml` trên giao diện web GitHub):
   ```bash
   gh auth refresh -h github.com -s workflow
   ```
2. Đẩy file workflow lên nhánh `main` và mở tab **Actions** trên GitHub -> chọn **Build KiloNote Studio Android APK** -> tải artifact **`KiloNote-Studio-debug-apk`** (chứa file `app-debug.apk` cài trực tiếp lên tablet Android).

### Cách 2: Build trên máy bằng Android Studio
```bash
npm run cap:sync
```
Mở thư mục `android/` bằng **Android Studio**, chờ Gradle đồng bộ xong rồi chọn **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
