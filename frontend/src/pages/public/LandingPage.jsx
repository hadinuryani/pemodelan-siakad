import React from 'react';
import Button from '../../components/ui/Button';
import logoImg from '../../assets/logo/logo.png';
import {
  UsersIcon,
  BookOpenIcon,
  BuildingOfficeIcon,
  ShieldCheckIcon,
  CheckIcon,
} from '../../assets/icon/IconSvg';

export default function LandingPage() {
  const navigate = (path) => {
    window.history.pushState({}, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  const roles = [
    {
      id: 'mahasiswa',
      title: 'Portal Mahasiswa',
      desc: 'Pengisian & pembatalan KRS/KPRS, validasi otomatis prasyarat/SKS/jadwal, antrean kelas penuh, revisi KRS, serta unduh dokumen KRS sah.',
      icon: <UsersIcon className="w-6 h-6 text-[#0878C9]" />,
      path: '/mahasiswa',
    },
    {
      id: 'dosen',
      title: 'Portal Dosen DPA',
      desc: 'Pengaturan jadwal perwalian tersinkronisasi SIAKAD, evaluasi riwayat IPS tiap semester, dan validasi KRS selama masa KRS & KPRS.',
      icon: <BookOpenIcon className="w-6 h-6 text-[#20B5A0]" />,
      path: '/dosen',
    },
    {
      id: 'kaprodi',
      title: 'Ketua Program Studi',
      desc: 'Penetapan mata kuliah & kuota kelas, plotting dosen & ruang, pembukaan kelas baru, serta pengambilalihan validasi KRS pasca-KPRS.',
      icon: <BuildingOfficeIcon className="w-6 h-6 text-[#0878C9]" />,
      path: '/kaprodi',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F4FAFD] text-[#23364A] font-sans flex flex-col justify-between">
      {/* Navbar */}
      <header className="bg-white/90 backdrop-blur-md border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 flex items-center justify-center shrink-0">
              <img src={logoImg} alt="Universitas Trunojoyo Madura" className="w-full h-full object-contain drop-shadow-xs" />
            </div>
            <div>
              <span className="font-heading font-extrabold text-lg text-[#0878C9] tracking-tight block leading-tight">
                SIAKAD UTM
              </span>
              <span className="text-[10px] text-slate-500 font-medium uppercase tracking-wider block">
                Sistem KRS & KPRS Terintegrasi
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => navigate('/login')}>
              Masuk Portal
            </Button>
            <Button variant="primary" size="sm" onClick={() => navigate('/login')}>
              Login ke SIAKAD
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#DDF7F0] text-[#0878C9] text-xs font-bold uppercase tracking-wider border border-[#20B5A0]/30 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-[#20B5A0] animate-pulse" />
            Universitas Trunojoyo Madura • Alur KRS & KPRS (BPMN To-Be)
          </div>
          <h1 className="text-3xl sm:text-5xl font-heading font-extrabold text-[#23364A] tracking-tight leading-tight">
            Pengelolaan Rencana Studi yang Terstruktur & Terotomasi
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl mx-auto">
            Portal terpadu yang menghubungkan Kaprodi, Dosen Pembimbing Akademik, Mahasiswa, dan Engine Otomasi SIAKAD mulai dari persiapan penawaran kelas hingga penerbitan Dokumen KRS Sah.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button variant="primary" size="lg" onClick={() => navigate('/login')}>
              Login ke Portal SIAKAD &rarr;
            </Button>
          </div>
        </div>

        {/* 3 BPMN Role Showcase Grid */}
        <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-6">
          {roles.map((r) => (
            <div
              key={r.id}
              onClick={() => navigate(r.path)}
              className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-xs hover:shadow-md hover:border-[#0878C9]/40 transition-all cursor-pointer group flex flex-col justify-between"
            >
              <div>
                <div className="w-12 h-12 rounded-xl bg-slate-50 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  {r.icon}
                </div>
                <h3 className="font-heading font-bold text-base text-[#23364A] group-hover:text-[#0878C9] transition-colors">
                  {r.title}
                </h3>
                <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                  {r.desc}
                </p>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-[#0878C9]">
                <span>Masuk ke Portal</span>
                <span className="group-hover:translate-x-1 transition-transform">&rarr;</span>
              </div>
            </div>
          ))}
        </div>

        {/* Feature Highlights — Murni sesuai Engine Otomasi BPMN */}
        <div className="mt-14 p-6 bg-white rounded-2xl border border-slate-200 flex flex-wrap items-center justify-around gap-4 text-xs font-semibold text-slate-600">
          <div className="flex items-center gap-2">
            <CheckIcon className="w-4 h-4 text-[#20B5A0]" />
            <span>Validasi Prasyarat, SKS & Jadwal Otomatis</span>
          </div>
          <div className="flex items-center gap-2">
            <ShieldCheckIcon className="w-4 h-4 text-[#0878C9]" />
            <span>Antrean Kelas Penuh & Auto-Enrollment</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckIcon className="w-4 h-4 text-[#20B5A0]" />
            <span>Wajib Perwalian Dosen Wali & Riwayat IPS</span>
          </div>
          <div className="flex items-center gap-2">
            <ShieldCheckIcon className="w-4 h-4 text-[#0878C9]" />
            <span>Validasi Perwalian &amp; Pengalihan Otoritas Kaprodi Pasca-KPRS</span>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-6 text-center text-xs text-slate-500">
        &copy; {new Date().getFullYear()} SIAKAD UTM — Portal Rencana Studi Terintegrasi (To-Be Redesign).
      </footer>
    </div>
  );
}
