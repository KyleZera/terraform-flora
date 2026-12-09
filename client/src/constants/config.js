// Dev (Vite :5173) gọi thẳng FastAPI (:8000); Production (sau Nginx Reverse Proxy) gọi Same-Origin ("")
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL !== undefined
    ? import.meta.env.VITE_API_BASE_URL
    : (import.meta.env.DEV ? "http://127.0.0.1:8000" : "");
export const MASTER_ADMIN_EMAIL = "thanhdt.243@gmail.com";
export const CURRENT_YEAR = new Date().getFullYear();
export const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000; // 30 phút không có bất kỳ thao tác nào sẽ tự động đăng xuất

export const DEFAULT_MASTER_BIO_VI = "Quản trị viên tối cao hệ thống AgriTech OS. Giám sát dữ liệu nông nghiệp thông minh và điều phối mô hình chẩn đoán AI bệnh lá lúa.";
export const DEFAULT_MASTER_BIO_EN = "Master Administrator of the AgriTech OS ecosystem. Supervising smart agricultural data and orchestrating Rice Leaf AI diagnostic models.";
export const DEFAULT_FARMER_BIO_VI = "Bà con nông dân chuyên canh tác lúa chất lượng cao theo quy trình 1 phải 5 giảm.";
export const DEFAULT_FARMER_BIO_EN = "Farmer specialized in high-yield Rice cultivation with smart pest & disease management.";

export const getLocalizedBio = (bio, currentLang) => {
  if (!bio) {
    return currentLang === 'en'
      ? "No biography provided yet. Click 'Edit Profile' to add your Bio, Pronouns, and Display Name."
      : "Chưa có thông tin giới thiệu bản thân. Hãy nhấn nút 'Edit Profile' để thêm Bio, danh xưng (Pronouns) và tên hiển thị (Display Name) của bạn.";
  }
  if (currentLang === 'en') {
    if (bio === DEFAULT_MASTER_BIO_VI || bio.includes("Quản trị viên tối cao")) return DEFAULT_MASTER_BIO_EN;
    if (bio === DEFAULT_FARMER_BIO_VI || bio.includes("Bà con nông dân")) return DEFAULT_FARMER_BIO_EN;
  }
  return bio;
};
