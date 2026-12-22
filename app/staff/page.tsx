import type { Metadata } from 'next';
import { StaffApp } from '@/components/staff/app';
import './staff.css';

export const metadata: Metadata = { title: 'Staff', robots: { index: false, follow: false }, appleWebApp: { capable: true, title: 'Snug Staff', statusBarStyle: 'black' }, icons: { icon: '/favicon.png', apple: '/img/staff-icon.png' }, other: { 'apple-mobile-web-app-capable': 'yes' } };
export default function StaffPage() { return <StaffApp />; }
