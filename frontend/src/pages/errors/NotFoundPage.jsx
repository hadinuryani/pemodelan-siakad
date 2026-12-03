import React from 'react';
import Button from '../../components/ui/Button';
import logoImg from '../../assets/logo/logo.png';
import { HomeIcon } from '../../assets/icon/IconSvg';

export default function NotFoundPage() {
  const navigate = (path) => {
    window.history.pushState({}, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  return (
    <div className="h-screen w-full flex flex-col justify-between bg-[#F4FAFD] text-[#23364A] p-6 font-sans">
      <header className="flex items-center justify-between max-w-5xl mx-auto w-full">
        <div className="flex items-center gap-2.5">
          <img src={logoImg} alt="SIAKAD" className="w-8 h-8 object-contain" />
          <span className="font-heading font-extrabold text-[#0878C9]">SIAKAD</span>
        </div>
        <Button variant="ghost" size="sm" onClick={() => navigate('/')}>
          Beranda
        </Button>
      </header>

      <main className="text-center max-w-md mx-auto my-auto space-y-4">
        <div className="text-8xl font-heading font-black text-slate-300">
          404
        </div>
        <h2 className="text-2xl font-heading font-bold text-[#23364A]">
          Halaman Tidak Ditemukan
        </h2>
        <p className="text-sm text-slate-500">
          Rute yang Anda tuju tidak terdaftar di sistem akademik atau telah dipindahkan.
        </p>
        <div className="pt-2">
          <Button variant="primary" icon={<HomeIcon className="w-4 h-4" />} onClick={() => navigate('/')}>
            Kembali ke Beranda
          </Button>
        </div>
      </main>

      <footer className="text-center text-xs text-slate-400">
        &copy; {new Date().getFullYear()} SIAKAD — Sistem Informasi Akademik
      </footer>
    </div>
  );
}
