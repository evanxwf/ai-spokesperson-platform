# AI 口播短视频批量生成平台

> 项目代号：AI Spokesperson Platform

面向中小商家、销售团队、电商商家和短视频运营团队的 AI 数字人口播批量生成平台。

用户输入商品、门店、活动、文档或 Excel 数据后，系统自动生成口播脚本、标题、封面文案、配音、数字人口播视频、字幕和竖屏短视频，并支持批量出片与下载。

## 技术栈

- React 19 + TypeScript + Vite
- Tailwind CSS v3.4.19 + shadcn/ui
- Framer Motion + GSAP (动画)
- react-countup + react-dropzone
- Recharts (图表)

## 文档

- [初始 PRD](docs/PRD.md)

## 页面

| 页面 | 路由 | 说明 |
|------|------|------|
| 落地页 | `/` | 产品展示、功能介绍、定价方案 |
| 工作台 | `/#/dashboard` | 数据统计、快捷操作、任务列表 |
| AI脚本工作室 | `/#/script-studio` | AI脚本生成、模板库 |
| 视频制作向导 | `/#/video-creation` | 5步向导式视频制作 |
| 批量生成 | `/#/batch-jobs` | Excel/CSV批量视频生成 |
| 素材库 | `/#/assets` | 素材上传与管理 |
