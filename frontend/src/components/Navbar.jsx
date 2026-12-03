import React, { useState, useEffect } from 'react';
import { authApi } from '../service/authApi';
import {
  MenuIcon,
  BellIcon,
  ChevronDownIcon,
  UserIcon,
  LogoutIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
  ClockIcon,
} from '../assets/icon/IconSvg';

/**
 * Navbar Component — SIAKAD Integrated Header Navigation
 * Menyediakan judul halaman, toggle sidebar, notifikasi live dari Engine Otomasi BPMN, serta menu profil.
 */
export default function Navbar({
  title = 'SIAKAD',
  mobileTitle,
  onToggleSidebar,
  notifications = [],
  user = {
    name: 'Civitas Akademika',
    role: 'Pengguna SIAKAD',
  },
}) {
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    let lastScrollY = window.scrollY;
    let ticking = false;

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const currentScrollY = window.scrollY;
          if (currentScrollY <= 60) {
            setIsVisible(true);
          } else if (currentScrollY > lastScrollY && currentScrollY - lastScrollY > 8) {
            setIsVisible(false);
          } else if (currentScrollY < lastScrollY && lastScrollY - currentScrollY > 8) {
            setIsVisible(true);
          }
          lastScrollY = currentScrollY;
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const resolvedMobileTitle = mobileTitle || title;

  const getInitials = (name) => {
    if (!name) return 'U';
    const parts = name.split(' ').filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name.slice(0, 2).toUpperCase();
  };

  const hasUrgentNotif = notifications.some((n) => n.type === 'danger' || n.type === 'warning');

  const navigate = (path) => {
    window.history.pushState({}, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  return (
    <header
      className={`sticky top-0 z-30 transition-transform duration-300 ease-in-out ${
        isVisible ? 'translate-y-0' : '-translate-y-full lg:translate-y-0'
      }`}
    >
      <div className="px-4 sm:px-6 lg:px-8 py-3">
        <div className="bg-white/90 backdrop-blur-md border border-slate-200/80 shadow-xs rounded-2xl h-16 px-4 sm:px-5 flex items-center justify-between gap-3 select-none">
          {/* KIRI: Hamburger Button + Title */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onToggleSidebar}
              className="w-10 h-10 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:ring-2 focus-visible:ring-[#0878C9]/30"
              aria-label="Toggle Sidebar Menu"
            >
              <MenuIcon className="w-5 h-5" />
            </button>

            <div className="min-w-0">
              <span className="block lg:hidden font-heading font-bold text-sm sm:text-base text-[#23364A] truncate">
                {resolvedMobileTitle}
              </span>
              <h2 className="hidden lg:block font-heading font-bold text-base sm:text-lg text-[#23364A] truncate">
                {title}
              </h2>
            </div>
          </div>

          {/* KANAN: Actions + Profile Menu */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Notification Bell + Live BPMN Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowNotifMenu(!showNotifMenu);
                  setShowProfileMenu(false);
                }}
                className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-slate-50 text-slate-600 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Notifikasi Status Proses"
              >
                <BellIcon className="w-4 h-4 sm:w-5 sm:h-5 text-slate-600" />
                {notifications.length > 0 && (
                  <span
                    className={`absolute top-2 right-2 w-2 h-2 rounded-full ${
                      hasUrgentNotif ? 'bg-rose-500 animate-pulse' : 'bg-[#20B5A0]'
                    }`}
                  />
                )}
              </button>

              {showNotifMenu && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setShowNotifMenu(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 mt-3 w-80 bg-white rounded-2xl border border-slate-200/90 shadow-xl p-2 z-50 animate-fade-in">
                    <div className="px-3 py-2 border-b border-slate-100 flex items-center justify-between">
                      <span className="font-heading font-bold text-xs text-[#23364A]">
                        Notifikasi Engine SIAKAD
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-[#0878C9]">
                        {notifications.length} Info
                      </span>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                      {notifications.length === 0 ? (
                        <div className="p-4 text-center text-xs text-slate-400">
                          Semua tahapan KRS berjalan normal dan terkendali.
                        </div>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              setShowNotifMenu(false);
                              if (n.path) navigate(n.path);
                            }}
                            className="w-full text-left p-3 hover:bg-[#F4FAFD] transition-colors flex items-start gap-2.5 cursor-pointer rounded-xl"
                          >
                            <div className="mt-0.5 shrink-0">
                              {n.type === 'danger' ? (
                                <ClockIcon className="w-4 h-4 text-rose-500" />
                              ) : n.type === 'warning' ? (
                                <AlertTriangleIcon className="w-4 h-4 text-amber-500" />
                              ) : (
                                <CheckCircleIcon className="w-4 h-4 text-[#20B5A0]" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-xs text-[#23364A] leading-snug">{n.title}</div>
                              <div className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">{n.desc}</div>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* User Profile Dropdown Pill */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu(!showProfileMenu);
                  setShowNotifMenu(false);
                }}
                className="flex items-center gap-2.5 p-1 sm:pr-2.5 rounded-xl hover:bg-slate-100/80 transition-colors cursor-pointer"
              >
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-[#0878C9] to-[#20B5A0] text-white flex items-center justify-center font-heading font-bold text-xs sm:text-sm shrink-0 shadow-xs">
                  {getInitials(user?.name)}
                </div>

                <div className="hidden sm:block text-left leading-tight min-w-0 max-w-[180px]">
                  <span className="block font-heading font-bold text-xs text-[#23364A] truncate">
                    {user?.name || 'Civitas'}
                  </span>
                  <span className="block text-[11px] text-slate-400 truncate">
                    {user?.role || 'SIAKAD'}
                  </span>
                </div>

                <ChevronDownIcon className="w-3.5 h-3.5 text-slate-400 hidden sm:block shrink-0" />
              </button>

              {showProfileMenu && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setShowProfileMenu(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 mt-3 w-56 bg-white rounded-2xl border border-slate-200/90 shadow-xl p-1.5 z-50 animate-fade-in">
                    <div className="px-3 py-2.5 border-b border-slate-100 flex items-center gap-2.5">
                      <UserIcon className="w-4 h-4 text-[#0878C9] shrink-0" />
                      <div className="min-w-0">
                        <span className="block font-bold text-xs text-[#23364A] truncate">{user?.name}</span>
                        <span className="block text-[10px] text-slate-400 truncate">{user?.role}</span>
                      </div>
                    </div>

                    <div className="my-1" />

                    <button
                      type="button"
                      onClick={() => {
                        setShowProfileMenu(false);
                        authApi.logout();
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <LogoutIcon className="w-4 h-4 text-rose-500" />
                      <span>Keluar dari Portal</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
