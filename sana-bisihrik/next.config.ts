import type { NextConfig } from "next";

// عنوان سيرفر المودل (Python / FastAPI) كما يشوفه سيرفر Next نفسه.
// البورت 8001 لأن 8000 مستخدم من سيرفر ACDKD.
const MODEL_SERVER = process.env.MODEL_SERVER_URL ?? "http://127.0.0.1:8001";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  env: {
    // المتصفح يرسل الطلب لنفس عنوان الواجهة (/api-maqam/...)، وNext يحوّله للسيرفر.
    // هيج ما أكو CORS، والواجهة تشتغل سواء فتحتها بـ localhost أو بـ IP الشبكة أو أي بورت.
    // حتى ترجع للوضع التجريبي (mock): NEXT_PUBLIC_API_URL= فارغ بـ .env.local
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL ?? "/api-maqam",
  },
  async rewrites() {
    return [{ source: "/api-maqam/:path*", destination: `${MODEL_SERVER}/:path*` }];
  },
  experimental: {
    // التحليل على CPU ياخذ دقيقة أو أكثر؛ الافتراضي 30 ثانية يقطع الطلب
    proxyTimeout: 10 * 60 * 1000,
  },
};

export default nextConfig;
