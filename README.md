# Ôn tập Tiếng Việt Thực Hành

Website ôn tập môn **Tiếng Việt Thực Hành** (giao diện tĩnh HTML/CSS/JS thuần kết hợp GSAP 3 + Flip), gồm đủ 3 phần:

- **Câu sai** (`50` câu): xác định loại lỗi và sửa câu hoàn chỉnh.
- **Liên kết câu** (`50` câu): nhận diện phép liên kết và các từ ngữ liên kết trong đoạn văn/thơ.
- **Đoạn văn nghị luận** (`6` đề tài): dàn ý chi tiết 3 phần, đoạn văn mẫu tham khảo, và khung viết bài tự động chấm theo thang điểm 10 (`Cấu trúc 3đ · Nội dung 4đ · Trình bày 3đ`) chỉ rõ từng ý còn thiếu và lỗi trình bày.

## Tính năng chính

- **Hai chế độ ôn tập**:
  - **Xem đáp án**: mở/đóng đáp án từng câu hoặc tất cả câu; tự động tô sáng các từ ngữ liên kết theo hiệu ứng quét trái sang phải.
  - **Tự nhập đáp án**: nhập trực tiếp *Lỗi sai là gì? / Câu đã sửa như thế nào?* (phần Câu sai) hoặc *Phép liên kết là gì? / Từ ngữ liên kết là gì?* (phần Liên kết câu), kèm bộ chấm & dự đoán đáp án gần đúng theo tiếng Việt (chấp nhận không dấu, viết tắt phổ biến, nhóm lớn, biến thể `i/y`, lỗi chính tả nhẹ, sửa phần trọng tâm…).
- **Tìm kiếm & lọc**: tìm kiếm không dấu tiếng Việt, lọc theo từng loại lỗi / phép liên kết, trộn câu mượt bằng **GSAP Flip**.
- **Lưu trữ & trải nghiệm**: lưu tiến độ đã xem và bài làm vào `localStorage`, chế độ sáng/tối (`dark mode`), hỗ trợ đầy đủ bàn phím (`←/→`, `Home/End`, `Enter`, `Escape`) và tôn trọng `prefers-reduced-motion`.

## Chạy cục bộ

Vì trình duyệt chặn `fetch()` JSON khi mở trực tiếp bằng `file://`, hãy chạy một máy chủ tĩnh từ thư mục gốc dự án:

```bash
python -m http.server 5500
```

Sau đó mở `http://localhost:5500`.

## GitHub Pages

Khi bật GitHub Pages cho nhánh `main` (thư mục `/`), trang hoạt động trực tiếp tại: `https://kit646.github.io/TVTH/`.
